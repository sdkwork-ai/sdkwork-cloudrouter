import { describe, expect, it } from 'vitest';
import {
  buildPricingGroupRateMatcher,
  buildPricingGroupTagFacets,
  buildPricingGroupTypeFacets,
  buildPricingGroupsByModel,
  buildPricingGroupsByModelFromMembership,
  EMPTY_PRICING_GROUP_SELECTION,
  filterPricingGroups,
  hasPricingGroupSelection,
  pricingGroupHasTags,
  pricingGroupMatchesRate,
  pricingGroupMatchesType,
  pricingGroupMultiplier,
  pricingGroupType,
  pricingGroupsServingRates,
  resolveSelectedPricingGroups,
  toggleSelectionValue,
  type PricingGroupOption,
} from './pricingGroup';
import type { OfficialPricingRate } from './pricing';

function group(overrides: Partial<PricingGroupOption> = {}): PricingGroupOption {
  return {
    code: 'openai.text',
    name: 'OpenAI Text',
    tags: ['stable'],
    vendorCode: 'openai',
    modalities: ['text'],
    supportedVendors: [],
    supportedModels: {},
    ...overrides,
  };
}

function rate(groupCodes: string[], overrides: Partial<OfficialPricingRate> = {}): OfficialPricingRate {
  return { groupCodes, vendorCode: 'openai', resourceCode: 'gpt-5', ...overrides } as OfficialPricingRate;
}

describe('pricing group tag filters', () => {
  it('counts groups per tag and orders facets by count', () => {
    const facets = buildPricingGroupTagFacets([
      group({ code: 'a', tags: ['stable', 'hot'] }),
      group({ code: 'b', tags: ['stable'] }),
      group({ code: 'c', tags: ['stable', 'hot'] }),
    ]);
    expect(facets).toEqual([
      { code: 'stable', count: 3 },
      { code: 'hot', count: 2 },
    ]);
  });

  it('matches groups by every selected tag (AND semantics)', () => {
    expect(pricingGroupHasTags({ tags: ['stable', 'hot'] }, ['stable'])).toBe(true);
    expect(pricingGroupHasTags({ tags: ['stable'] }, ['stable', 'hot'])).toBe(false);
    expect(pricingGroupHasTags({ tags: [] }, [])).toBe(true);
  });

  it('filters groups by tags and free-text query over name, code and tags', () => {
    const groups = [
      group({ code: 'openai.text', name: 'OpenAI 文本', tags: ['stable'] }),
      group({ code: 'openai.image', name: 'OpenAI 图片', tags: ['beta'] }),
    ];
    expect(filterPricingGroups(groups, { query: '', tags: ['stable'], types: [] }).map((item) => item.code))
      .toEqual(['openai.text']);
    expect(filterPricingGroups(groups, { query: '图片', tags: [], types: [] }).map((item) => item.code))
      .toEqual(['openai.image']);
    expect(filterPricingGroups(groups, { query: 'beta', tags: [], types: [] }).map((item) => item.code))
      .toEqual(['openai.image']);
  });

  it('narrows the group list by group type before tags and query', () => {
    const groups = [
      group({ code: 'openai.text', name: 'OpenAI 文本', modalities: ['text'] }),
      group({ code: 'acme.video', name: 'Acme 视频', modalities: ['video'], vendorCode: 'acme' }),
      group({ code: 'acme.mixed', name: 'Acme 混合', modalities: ['text', 'image'], vendorCode: 'acme' }),
    ];
    expect(filterPricingGroups(groups, { query: '', tags: [], types: ['video'] }).map((item) => item.code))
      .toEqual(['acme.video']);
    expect(filterPricingGroups(groups, { query: '', tags: [], types: ['mixed'] }).map((item) => item.code))
      .toEqual(['acme.mixed']);
    expect(filterPricingGroups(groups, { query: '', tags: [], types: ['llm'] }).map((item) => item.code))
      .toEqual(['openai.text']);
  });

  it('narrows tagged groups by explicit group codes', () => {
    const groups = [
      group({ code: 'a', tags: ['stable'] }),
      group({ code: 'b', tags: ['stable'] }),
      group({ code: 'c', tags: ['beta'] }),
    ];
    expect(resolveSelectedPricingGroups(groups, { types: [], tags: [], groupCodes: [] })).toHaveLength(3);
    expect(resolveSelectedPricingGroups(groups, { types: [], tags: ['stable'], groupCodes: [] })).toHaveLength(2);
    expect(resolveSelectedPricingGroups(groups, { types: [], tags: ['stable'], groupCodes: ['b', 'c'] })).toEqual([
      groups[1],
    ]);
  });

  it('toggles multi-select values immutably', () => {
    expect(toggleSelectionValue(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleSelectionValue(['a', 'b'], 'a')).toEqual(['b']);
    const source = ['a'];
    toggleSelectionValue(source, 'b');
    expect(source).toEqual(['a']);
  });
});

describe('pricing group rate matching', () => {
  it('matches by vendor and modality-derived price category', () => {
    const openaiText = group();
    expect(pricingGroupMatchesRate(openaiText, rate(['all', 'llm']))).toBe(true);
    expect(pricingGroupMatchesRate(openaiText, rate(['all', 'embedding']))).toBe(true);
    expect(pricingGroupMatchesRate(openaiText, rate(['all', 'image']))).toBe(false);
    expect(pricingGroupMatchesRate(openaiText, rate(['all', 'llm'], { vendorCode: 'anthropic' }))).toBe(false);
  });

  it('treats unrestricted groups as matching every rate', () => {
    const unrestricted = group({ vendorCode: '', modalities: [] });
    expect(pricingGroupMatchesRate(unrestricted, rate(['all', 'image'], { vendorCode: 'anthropic' }))).toBe(true);
  });

  it('does not leak text groups onto the catch-all other category (cosyvoice regression)', () => {
    // 截图回归：cosyvoice-v2 的费率主分类是兜底的 `other`（TTS 字符计量），
    // 阿里云文本分组与未声明厂商的 DeepSeek 文本分组都不得出现在其模型行下。
    // 此前 `text` 模态映射包含 `other`，文本分组因此命中全部 `other` 模型。
    const cosyvoice = rate(['all', 'other'], {
      vendorCode: 'alibaba',
      resourceCode: 'cosyvoice-v2',
      catalogKey: 'alibaba/cosyvoice-v2',
    });
    const alibabaText = group({
      code: 'alibaba.text',
      vendorCode: 'alibaba',
      modalities: ['text'],
      supportedVendors: ['alibaba'],
    });
    expect(pricingGroupMatchesRate(alibabaText, cosyvoice)).toBe(false);

    const deepseekPeak = group({
      code: 'deepseek-peak',
      vendorCode: '',
      modalities: ['text'],
      supportedVendors: [],
      supportedModels: {},
    });
    expect(pricingGroupMatchesRate(deepseekPeak, cosyvoice)).toBe(false);
  });

  it('keeps every rate when no group filter is selected', () => {
    const matcher = buildPricingGroupRateMatcher([group()], EMPTY_PRICING_GROUP_SELECTION);
    expect(hasPricingGroupSelection(EMPTY_PRICING_GROUP_SELECTION)).toBe(false);
    expect(matcher(rate(['all', 'image']))).toBe(true);
  });

  it('filters rates by tag-selected groups and returns an empty match when nothing fits', () => {
    const groups = [
      group({ code: 'openai.text', tags: ['stable'] }),
      group({ code: 'anthropic.text', tags: ['beta'], vendorCode: 'anthropic' }),
    ];
    const stableMatcher = buildPricingGroupRateMatcher(groups, { types: [], tags: ['stable'], groupCodes: [] });
    expect(stableMatcher(rate(['all', 'llm']))).toBe(true);
    expect(stableMatcher(rate(['all', 'llm'], { vendorCode: 'anthropic' }))).toBe(false);

    const emptyMatcher = buildPricingGroupRateMatcher(groups, { types: [], tags: ['promotion'], groupCodes: [] });
    expect(emptyMatcher(rate(['all', 'llm']))).toBe(false);
  });

  it('scopes rates by group type without requiring an explicit group selection', () => {
    const groups = [
      group({ code: 'openai.text', modalities: ['text'] }),
      group({ code: 'acme.video', modalities: ['video'], vendorCode: 'acme' }),
    ];
    const videoMatcher = buildPricingGroupRateMatcher(groups, { types: ['video'], tags: [], groupCodes: [] });
    expect(videoMatcher(rate(['all', 'video'], { vendorCode: 'acme' }))).toBe(true);
    expect(videoMatcher(rate(['all', 'llm'], { vendorCode: 'acme' }))).toBe(false);

    const imageMatcher = buildPricingGroupRateMatcher(groups, { types: ['image'], tags: [], groupCodes: [] });
    expect(imageMatcher(rate(['all', 'llm']))).toBe(false);
  });
});

describe('pricing group types', () => {
  it('classifies a single declared modality into its group type', () => {
    expect(pricingGroupType({ modalities: ['text'] })).toBe('llm');
    expect(pricingGroupType({ modalities: ['image'] })).toBe('image');
    expect(pricingGroupType({ modalities: ['video'] })).toBe('video');
    expect(pricingGroupType({ modalities: ['music'] })).toBe('music');
    expect(pricingGroupType({ modalities: ['audio'] })).toBe('voice');
    expect(pricingGroupType({ modalities: [' Text '] })).toBe('llm');
  });

  it('treats multi-modality, unrestricted, and unknown-modality groups as mixed', () => {
    expect(pricingGroupType({ modalities: ['text', 'image'] })).toBe('mixed');
    expect(pricingGroupType({ modalities: [] })).toBe('mixed');
    expect(pricingGroupType({ modalities: null })).toBe('mixed');
    expect(pricingGroupType({ modalities: ['embedding'] })).toBe('mixed');
  });

  it('matches a group against the selected type scope', () => {
    expect(pricingGroupMatchesType({ modalities: ['video'] }, [])).toBe(true);
    expect(pricingGroupMatchesType({ modalities: ['video'] }, ['video'])).toBe(true);
    expect(pricingGroupMatchesType({ modalities: ['text'] }, ['video'])).toBe(false);
  });

  it('counts available groups per type in declaration order', () => {
    const facets = buildPricingGroupTypeFacets([
      group({ code: 'a', modalities: ['text'] }),
      group({ code: 'b', modalities: ['text'] }),
      group({ code: 'c', modalities: ['video'] }),
      group({ code: 'd', modalities: ['text', 'image'] }),
    ]);
    expect(facets).toEqual([
      { code: 'llm', count: 2 },
      { code: 'video', count: 1 },
      { code: 'mixed', count: 1 },
    ]);
  });
});

describe('pricing group price columns', () => {
  it('defaults a missing sale multiplier to 1.0', () => {
    expect(pricingGroupMultiplier(group({ saleMultiplier: undefined }))).toBe('1');
    expect(pricingGroupMultiplier(group({ saleMultiplier: '  ' }))).toBe('1');
    expect(pricingGroupMultiplier(group({ saleMultiplier: '0.08' }))).toBe('0.08');
  });

  it('lists only groups serving the model, ordered by multiplier then name', () => {
    const groups = [
      group({ code: 'full', name: 'Full price', saleMultiplier: '1' }),
      group({ code: 'promo', name: 'Promo', saleMultiplier: '0.5' }),
      group({ code: 'premium', name: 'Premium', saleMultiplier: '1.5' }),
      group({ code: 'foreign', name: 'Foreign', vendorCode: 'anthropic' }),
      group({ code: 'image-only', name: 'Image only', modalities: ['image'] }),
    ];
    expect(pricingGroupsServingRates(groups, [rate(['all', 'llm'])]).map((item) => item.code)).toEqual([
      'promo',
      'full',
      'premium',
    ]);
  });

  it('returns no columns when no group serves the rates', () => {
    const groups = [group({ code: 'image-only', modalities: ['image'] })];
    expect(pricingGroupsServingRates(groups, [rate(['all', 'llm'])])).toEqual([]);
  });
});

describe('pricing group supply scope (vendor -> model -> group)', () => {
  it('excludes groups that do not declare the rate vendor', () => {
    const openaiOnly = group({ code: 'openai', supportedVendors: ['openai'] });
    expect(pricingGroupMatchesRate(openaiOnly, rate(['all', 'llm'], { vendorCode: 'openai' }))).toBe(true);
    expect(pricingGroupMatchesRate(openaiOnly, rate(['all', 'llm'], { vendorCode: 'anthropic' }))).toBe(false);
  });

  it('serves every model of a declared vendor when no model list is given', () => {
    const wholeVendor = group({ code: 'v', supportedVendors: ['openai'], supportedModels: {} });
    expect(pricingGroupMatchesRate(wholeVendor, rate(['all', 'llm'], { catalogKey: 'openai/gpt-5' }))).toBe(true);
    expect(pricingGroupMatchesRate(wholeVendor, rate(['all', 'llm'], { catalogKey: 'openai/o3' }))).toBe(true);
  });

  it('serves every model of a vendor whose support entry lists no models', () => {
    const entry = group({ code: 'v', supportedVendors: [], supportedModels: { openai: [] } });
    expect(pricingGroupMatchesRate(entry, rate(['all', 'llm'], { catalogKey: 'openai/anything' }))).toBe(true);
    expect(pricingGroupMatchesRate(entry, rate(['all', 'llm'], { vendorCode: 'anthropic' }))).toBe(false);
  });

  it('restricts a group to the models listed under its vendor', () => {
    const narrowed = group({
      code: 'v',
      supportedVendors: ['openai'],
      supportedModels: { openai: ['openai/gpt-5'] },
    });
    expect(pricingGroupMatchesRate(narrowed, rate(['all', 'llm'], { catalogKey: 'openai/gpt-5' }))).toBe(true);
    expect(pricingGroupMatchesRate(narrowed, rate(['all', 'llm'], { catalogKey: 'openai/o3' }))).toBe(false);
  });

  it('matches a bare model id against a catalog-key declaration and vice versa', () => {
    const bare = group({ code: 'a', supportedModels: { openai: ['gpt-5'] } });
    expect(pricingGroupMatchesRate(bare, rate(['all', 'llm'], { catalogKey: 'openai/gpt-5' }))).toBe(true);
    const catalog = group({ code: 'b', supportedModels: { openai: ['openai/gpt-5'] } });
    expect(pricingGroupMatchesRate(catalog, rate(['all', 'llm'], { catalogKey: null, resourceCode: 'gpt-5' }))).toBe(true);
  });

  it('keeps unconstrained groups matching every rate', () => {
    const unconstrained = group({
      code: 'c',
      vendorCode: '',
      modalities: [],
      supportedVendors: [],
      supportedModels: {},
    });
    expect(pricingGroupMatchesRate(unconstrained, rate(['all', 'image'], { vendorCode: 'google' }))).toBe(true);
  });

  it('lists only the groups that stock the model in each model row', () => {
    // The reported defect: two OpenAI groups, only one of which stocks gpt-5.
    const groups = [
      group({ code: 'all-openai', name: 'All OpenAI', supportedVendors: ['openai'], supportedModels: {} }),
      group({
        code: 'gpt5-only',
        name: 'GPT-5 only',
        supportedVendors: ['openai'],
        supportedModels: { openai: ['openai/gpt-5'] },
      }),
    ];
    const gpt5 = rate(['all', 'llm'], { catalogKey: 'openai/gpt-5' });
    const o3 = rate(['all', 'llm'], { catalogKey: 'openai/o3' });
    expect(pricingGroupsServingRates(groups, [gpt5]).map((item) => item.code)).toEqual(['all-openai', 'gpt5-only']);
    expect(pricingGroupsServingRates(groups, [o3]).map((item) => item.code)).toEqual(['all-openai']);
  });

  it('filters the group filter by the selected groups declared model list', () => {
    const groups = [
      group({
        code: 'gpt5-only',
        vendorCode: '',
        supportedVendors: ['openai'],
        supportedModels: { openai: ['gpt-5'] },
      }),
    ];
    const matcher = buildPricingGroupRateMatcher(groups, { types: [], tags: [], groupCodes: ['gpt5-only'] });
    expect(matcher(rate(['all', 'llm'], { catalogKey: 'openai/gpt-5' }))).toBe(true);
    expect(matcher(rate(['all', 'llm'], { catalogKey: 'openai/o3' }))).toBe(false);
  });
});

describe('pricing groups by model (indexed per-model query)', () => {
  const groups = [
    group({
      code: 'gpt5-only',
      name: 'GPT-5 only',
      saleMultiplier: '0.5',
      vendorCode: '',
      supportedVendors: ['openai'],
      supportedModels: { openai: ['openai/gpt-5'] },
    }),
    group({
      code: 'all-openai',
      name: 'All OpenAI',
      saleMultiplier: '1',
      vendorCode: '',
      supportedVendors: ['openai'],
      supportedModels: {},
    }),
    group({
      code: 'gpt5-image',
      name: 'GPT-5 image',
      vendorCode: '',
      modalities: ['image'],
      supportedVendors: ['openai'],
      supportedModels: { openai: ['openai/gpt-5'] },
    }),
    group({
      code: 'claude-only',
      name: 'Claude only',
      saleMultiplier: '0.8',
      vendorCode: 'anthropic',
      supportedVendors: [],
      supportedModels: { anthropic: ['claude-sonnet-4'] },
    }),
  ];

  it('assigns each model only the groups declaring support for it, ordered by multiplier', () => {
    const byModel = buildPricingGroupsByModel(groups, [
      { key: 'openai:gpt-5', vendorCode: 'openai', models: ['openai/gpt-5'], categories: ['llm'] },
      { key: 'openai:o3', vendorCode: 'openai', models: ['openai/o3'], categories: ['llm'] },
      { key: 'anthropic:claude-sonnet-4', vendorCode: 'anthropic', models: ['anthropic/claude-sonnet-4'], categories: ['llm'] },
    ]);
    expect(byModel.get('openai:gpt-5')?.map((item) => item.code)).toEqual(['gpt5-only', 'all-openai']);
    expect(byModel.get('openai:o3')?.map((item) => item.code)).toEqual(['all-openai']);
    expect(byModel.get('anthropic:claude-sonnet-4')?.map((item) => item.code)).toEqual(['claude-only']);
  });

  it('returns an empty group list when no group supports the model', () => {
    const byModel = buildPricingGroupsByModel(groups, [
      { key: 'google:gemini-2.5-pro', vendorCode: 'google', models: ['google/gemini-2.5-pro'], categories: ['llm'] },
    ]);
    expect(byModel.get('google:gemini-2.5-pro')).toEqual([]);
  });

  it('queries groups by model id from the authoritative membership, not declarations', () => {
    // 按模型 ID 查询的成员关系是唯一依据：未声明任何支持范围的 DeepSeek 文本
    // 分组只要不在 cosyvoice 的成员名单里就不出现，与声明口径无关。
    const membershipGroups = [
      group({ code: 'deepseek-peak-0.3', name: 'DeepSeek peak 0.3', saleMultiplier: '0.3', vendorCode: '', modalities: ['text'], supportedVendors: [], supportedModels: {} }),
      group({ code: 'alibaba.text', name: 'Alibaba Text', saleMultiplier: '1', vendorCode: 'alibaba', modalities: ['text'], supportedVendors: ['alibaba'], supportedModels: {} }),
      group({ code: 'alibaba.audio', name: 'Alibaba Audio', saleMultiplier: '0.8', vendorCode: 'alibaba', modalities: ['audio'], supportedVendors: ['alibaba'], supportedModels: {} }),
      group({ code: 'default-group', name: 'Default', saleMultiplier: '1', vendorCode: '', modalities: [], supportedVendors: [], supportedModels: {} }),
    ];
    const membership = new Map<string, string[]>([
      ['alibaba/cosyvoice-v2', ['alibaba.audio', 'default-group']],
      ['cosyvoice-v2', ['alibaba.audio', 'default-group']],
      ['deepseek/deepseek-chat', ['deepseek-peak-0.3', 'default-group']],
      ['deepseek-chat', ['deepseek-peak-0.3', 'default-group']],
    ]);
    const byModel = buildPricingGroupsByModelFromMembership(membershipGroups, [
      { key: 'alibaba:cosyvoice-v2', vendorCode: 'alibaba', models: ['alibaba/cosyvoice-v2'], categories: ['other'] },
      { key: 'deepseek:deepseek-chat', vendorCode: 'deepseek', models: ['deepseek/deepseek-chat'], categories: ['llm'] },
      { key: 'google:gemini-2.5-pro', vendorCode: 'google', models: ['google/gemini-2.5-pro'], categories: ['llm'] },
    ], membership);
    expect(byModel.get('alibaba:cosyvoice-v2')?.map((item) => item.code)).toEqual([
      'alibaba.audio',
      'default-group',
    ]);
    expect(byModel.get('deepseek:deepseek-chat')?.map((item) => item.code)).toEqual([
      'deepseek-peak-0.3',
      'default-group',
    ]);
    expect(byModel.get('google:gemini-2.5-pro')).toEqual([]);
  });

  it('matches bare model spellings against catalog-key declarations and vice versa', () => {
    const byModel = buildPricingGroupsByModel(groups, [
      { key: 'openai:gpt-5', vendorCode: 'openai', models: ['gpt-5'], categories: ['llm'] },
    ]);
    expect(byModel.get('openai:gpt-5')?.map((item) => item.code)).toEqual(['gpt5-only', 'all-openai']);
  });

  it('returns empty lists for every model when there are no groups at all', () => {
    const byModel = buildPricingGroupsByModel([], [
      { key: 'openai:gpt-5', vendorCode: 'openai', models: ['openai/gpt-5'], categories: ['llm'] },
    ]);
    expect(byModel.get('openai:gpt-5')).toEqual([]);
  });
});
