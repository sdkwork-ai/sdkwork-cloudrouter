import { describe, expect, it } from 'vitest';
import { buildPricingGroupsByModelFromMembership } from '../types/pricingGroup';
import { normalizePricingGroups, normalizePricingModelGroupMembership } from './pricingGroupService';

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

  it('keeps only enabled groups, dropping missing or unknown statuses', () => {
    const groups = normalizePricingGroups([
      { groupCode: 'on', groupName: 'On', status: 'enabled' },
      { groupCode: 'on-padded', groupName: 'On padded', status: ' ENABLED ' },
      { groupCode: 'off', groupName: 'Off', status: 'disabled' },
      { groupCode: 'no-status', groupName: 'No status' },
      { groupCode: 'blank', groupName: 'Blank', status: '  ' },
      { groupCode: 'paused', groupName: 'Paused', status: 'paused' },
    ]);
    expect(groups.map((group) => group.code)).toEqual(['on', 'on-padded']);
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

  it('keeps per-model group cards to the membership queried by model id (regression)', () => {
    // End-to-end anchor for the reported defect "every model lists every
    // group": per-model cards come only from the membership queried by model
    // id (model-group catalog), never from group declarations. gpt5-pool is
    // in gpt-5's membership only, so o3 gets no groups even though both
    // pools declare openai support; an empty membership yields no groups.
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
    const membership = normalizePricingModelGroupMembership({
      modalities: [
        {
          modality: 'text',
          vendors: [
            {
              vendorCode: 'openai',
              models: [
                { model: 'gpt-5', catalogKey: 'openai/gpt-5', vendorCode: 'openai', groups: [{ groupCode: 'gpt5-pool' }] },
              ],
            },
            {
              vendorCode: 'anthropic',
              models: [
                { model: 'claude-sonnet-4', catalogKey: 'anthropic/claude-sonnet-4', vendorCode: 'anthropic', groups: [{ groupCode: 'claude-pool' }] },
              ],
            },
          ],
        },
      ],
    });
    const byModel = buildPricingGroupsByModelFromMembership(groups, [
      { key: 'openai:gpt-5', vendorCode: 'openai', models: ['openai/gpt-5'] },
      { key: 'openai:o3', vendorCode: 'openai', models: ['openai/o3'] },
      { key: 'anthropic:claude-sonnet-4', vendorCode: 'anthropic', models: ['anthropic/claude-sonnet-4'] },
    ], membership);
    expect(byModel.get('openai:gpt-5')?.map((item) => item.code)).toEqual(['gpt5-pool']);
    expect(byModel.get('openai:o3')).toEqual([]);
    expect(byModel.get('anthropic:claude-sonnet-4')?.map((item) => item.code)).toEqual(['claude-pool']);

    const unqueried = buildPricingGroupsByModelFromMembership(groups, [
      { key: 'openai:gpt-5', vendorCode: 'openai', models: ['openai/gpt-5'] },
    ], new Map());
    expect(unqueried.get('openai:gpt-5')).toEqual([]);
  });

  it('normalizes the model group catalog into a per-model membership map', () => {
    const membership = normalizePricingModelGroupMembership({
      modalities: [
        {
          modality: 'audio',
          vendors: [
            {
              vendorCode: 'alibaba',
              vendorName: 'Alibaba',
              models: [
                {
                  model: 'cosyvoice-v2',
                  catalogKey: 'alibaba/cosyvoice-v2',
                  vendorCode: 'alibaba',
                  groups: [
                    { groupCode: 'alibaba.audio' },
                    { groupCode: 'default-group' },
                    { groupCode: 'alibaba.audio' },
                  ],
                },
              ],
            },
          ],
        },
        {
          modality: 'text',
          vendors: [
            {
              vendorCode: 'deepseek',
              models: [
                { model: 'deepseek-chat', catalogKey: 'deepseek/deepseek-chat', vendorCode: 'deepseek', groups: [{ groupCode: 'deepseek.text' }] },
                { model: 'no-groups', catalogKey: 'deepseek/no-groups', vendorCode: 'deepseek', groups: [] },
              ],
            },
          ],
        },
      ],
    });
    // catalog key 与裸模型 id 两种拼写都能查到同一组分组（去重后）。
    expect(membership.get('alibaba/cosyvoice-v2')).toEqual(['alibaba.audio', 'default-group']);
    expect(membership.get('cosyvoice-v2')).toEqual(['alibaba.audio', 'default-group']);
    expect(membership.get('deepseek/deepseek-chat')).toEqual(['deepseek.text']);
    // 没有任何分组的模型不建条目，查询端得到空数组。
    expect(membership.has('deepseek/no-groups')).toBe(false);
  });

  it('tolerates malformed model group catalog payloads', () => {
    expect(normalizePricingModelGroupMembership(null).size).toBe(0);
    expect(normalizePricingModelGroupMembership({}).size).toBe(0);
    expect(normalizePricingModelGroupMembership({ modalities: 'broken' }).size).toBe(0);
    expect(
      normalizePricingModelGroupMembership({
        modalities: [{ vendors: [{ models: [{ groups: [{ groupCode: 'x' }] }] }] }],
      }).size,
    ).toBe(0);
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
