import { describe, expect, it } from 'vitest';
import { buildPricingGroupsByModel } from '../types/pricingGroup';
import { normalizePricingGroups } from './pricingGroupService';

describe('normalizePricingGroups', () => {
  it('keeps enabled groups with tags, modalities and multipliers', () => {
    const groups = normalizePricingGroups([
      {
        groupCode: 'openai.text',
        groupName: 'OpenAI 文本',
        status: 'enabled',
        tags: ['stable', 'hot'],
        modalities: ['text'],
        vendorCode: 'OpenAI',
        saleMultiplier: '1.50',
      },
    ]);
    expect(groups).toEqual([
      {
        code: 'openai.text',
        name: 'OpenAI 文本',
        tags: ['stable', 'hot'],
        saleMultiplier: '1.50',
        vendorCode: 'openai',
        modalities: ['text'],
        supportedVendors: [],
        supportedModels: {},
      },
    ]);
  });

  it('drops disabled, code-less and duplicate groups and trims dirty values', () => {
    const groups = normalizePricingGroups([
      { groupCode: 'a', groupName: 'A', status: 'disabled' },
      { groupCode: '  ', groupName: 'No code', status: 'enabled' },
      { groupCode: 'b', status: 'enabled', tags: [' stable ', '', 'stable'], modalities: [' Text '], vendorCode: null, saleMultiplier: '   ' },
      { groupCode: 'b', groupName: 'Duplicate B', status: 'enabled' },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      code: 'b',
      name: 'b',
      tags: ['stable'],
      vendorCode: '',
      modalities: ['text'],
    });
    expect(groups[0].saleMultiplier).toBeUndefined();
  });

  it('sorts by display name and then code so the filter list is stable', () => {
    const groups = normalizePricingGroups([
      { groupCode: 'z.text', groupName: 'Zeta', status: 'enabled' },
      { groupCode: 'a.text', groupName: 'Alpha', status: 'enabled' },
      { groupCode: 'a2.text', groupName: 'Alpha', status: 'enabled' },
    ]);
    expect(groups.map((group) => group.code)).toEqual(['a.text', 'a2.text', 'z.text']);
  });

  it('tolerates an empty or malformed payload', () => {
    expect(normalizePricingGroups([])).toEqual([]);
    expect(normalizePricingGroups([{}])).toEqual([]);
  });

  it('reads the group supply scope (vendors + per-vendor model lists)', () => {
    const [group] = normalizePricingGroups([
      {
        groupCode: 'scoped',
        groupName: 'Scoped',
        status: 'enabled',
        supportedVendors: ['OpenAI', 'openai', ' Anthropic '],
        supportedModels: [
          { vendorCode: 'OpenAI', models: ['openai/gpt-5', 'GPT-5', ' '] },
          { vendorCode: 'anthropic', models: [] },
          { vendorCode: '  ', models: ['ignored'] },
        ],
      },
    ]);
    expect(group?.supportedVendors).toEqual(['openai', 'anthropic']);
    // Duplicate spellings collapse; a blank vendor entry is dropped; and an
    // empty model list survives because it means "the whole vendor".
    expect(group?.supportedModels).toEqual({
      openai: ['openai/gpt-5', 'gpt-5'],
      anthropic: [],
    });
  });

  it('defaults a group without a supply declaration to unconstrained', () => {
    const [group] = normalizePricingGroups([{ groupCode: 'plain', status: 'enabled' }]);
    expect(group?.supportedVendors).toEqual([]);
    expect(group?.supportedModels).toEqual({});
  });

  it('keeps per-model group cards filtered to each group declared models (regression)', () => {
    // End-to-end anchor for the reported defect "every model lists every
    // group": the AppRoutingAccountGroup wire shape (supportedVendors +
    // supportedModels entries) must survive normalization and drive the
    // per-model filtering, so a group declaring only gpt-5 never appears on
    // the o3 row, and a model no group declares gets an empty list.
    const groups = normalizePricingGroups([
      {
        groupCode: 'gpt5-pool',
        groupName: 'GPT-5 pool',
        status: 'enabled',
        modalities: ['text'],
        vendorCode: null,
        saleMultiplier: '0.5',
        supportedVendors: ['openai'],
        supportedModels: [{ vendorCode: 'openai', models: ['gpt-5'] }],
      },
      {
        groupCode: 'claude-pool',
        groupName: 'Claude pool',
        status: 'enabled',
        modalities: ['text'],
        vendorCode: null,
        supportedVendors: ['anthropic'],
        supportedModels: [{ vendorCode: 'anthropic', models: [] }],
      },
    ]);
    const byModel = buildPricingGroupsByModel(groups, [
      { key: 'openai:gpt-5', vendorCode: 'openai', models: ['openai/gpt-5'], categories: ['llm'] },
      { key: 'openai:o3', vendorCode: 'openai', models: ['openai/o3'], categories: ['llm'] },
      { key: 'anthropic:claude-sonnet-4', vendorCode: 'anthropic', models: ['anthropic/claude-sonnet-4'], categories: ['llm'] },
    ]);
    expect(byModel.get('openai:gpt-5')?.map((item) => item.code)).toEqual(['gpt5-pool']);
    expect(byModel.get('openai:o3')).toEqual([]);
    expect(byModel.get('anthropic:claude-sonnet-4')?.map((item) => item.code)).toEqual(['claude-pool']);
  });

  it('unions the model lists of repeated rows for one vendor', () => {
    const [group] = normalizePricingGroups([
      {
        groupCode: 'mixed-rows',
        status: 'enabled',
        supportedModels: [
          { vendorCode: 'openai', models: ['gpt-5'] },
          { vendorCode: 'OpenAI', models: ['o3'] },
        ],
      },
    ]);
    expect(group?.supportedModels).toEqual({ openai: ['gpt-5', 'o3'] });
  });
});
