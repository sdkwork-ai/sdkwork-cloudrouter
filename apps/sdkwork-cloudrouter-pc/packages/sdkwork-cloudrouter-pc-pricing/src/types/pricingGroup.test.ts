import { describe, expect, it } from 'vitest';
import {
  buildPricingGroupTagFacets,
  buildPricingGroupTypeFacets,
  buildPricingGroupsByModelFromMembership,
  filterPricingGroups,
  pricingGroupHasTags,
  pricingGroupMatchesType,
  pricingGroupMultiplier,
  pricingGroupType,
  resolveSelectedPricingGroups,
  toggleSelectionValue,
  type PricingGroupOption,
} from './pricingGroup';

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
});

describe('pricing groups by model (from model membership)', () => {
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

  it('queries groups by model id from the authoritative membership, not declarations', () => {
    // 按模型 ID 查询的成员关系是唯一依据：未声明任何支持范围的 DeepSeek 文本
    // 分组只要不在 cosyvoice 的成员名单里就不出现，与声明口径无关（截图回归）。
    const byModel = buildPricingGroupsByModelFromMembership(membershipGroups, [
      { key: 'alibaba:cosyvoice-v2', vendorCode: 'alibaba', models: ['alibaba/cosyvoice-v2'] },
      { key: 'deepseek:deepseek-chat', vendorCode: 'deepseek', models: ['deepseek/deepseek-chat'] },
      { key: 'google:gemini-2.5-pro', vendorCode: 'google', models: ['google/gemini-2.5-pro'] },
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

  it('returns no groups when the membership was not queried (no fallback)', () => {
    // 成员关系查不到（含加载中/匿名/失败）就是空：不按分组声明兜底出分组。
    const byModel = buildPricingGroupsByModelFromMembership(membershipGroups, [
      { key: 'alibaba:cosyvoice-v2', vendorCode: 'alibaba', models: ['alibaba/cosyvoice-v2'] },
      { key: 'deepseek:deepseek-chat', vendorCode: 'deepseek', models: ['deepseek/deepseek-chat'] },
    ], new Map());
    expect(byModel.get('alibaba:cosyvoice-v2')).toEqual([]);
    expect(byModel.get('deepseek:deepseek-chat')).toEqual([]);
  });

  it('matches bare model spellings against catalog-key membership keys', () => {
    const byModel = buildPricingGroupsByModelFromMembership(membershipGroups, [
      { key: 'alibaba:cosyvoice-v2', vendorCode: 'alibaba', models: ['cosyvoice-v2'] },
    ], membership);
    expect(byModel.get('alibaba:cosyvoice-v2')?.map((item) => item.code)).toEqual([
      'alibaba.audio',
      'default-group',
    ]);
  });
});
