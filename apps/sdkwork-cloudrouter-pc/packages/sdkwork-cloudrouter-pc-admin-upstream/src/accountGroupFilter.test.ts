import { describe, expect, it } from 'vitest';
import { EMPTY_MULTIPLIER_RANGE } from './decimalFacet';
import { filterAccountGroups, matchesAccountGroupQuery } from './accountGroupFilter';

interface TestGroup {
  id: string;
  groupCode: string;
  groupName: string;
  groupNameI18n?: string | null;
  saleMultiplier: string;
  tags?: string[];
}

function group(overrides: Partial<TestGroup> & { id: string }): TestGroup {
  return {
    groupCode: overrides.id,
    groupName: overrides.id,
    saleMultiplier: '1',
    tags: [],
    ...overrides,
  };
}

function displayName(item: TestGroup): string {
  if (!item.groupNameI18n) return item.groupName;
  try {
    const parsed = JSON.parse(item.groupNameI18n) as Record<string, string>;
    return parsed['en-US'] ?? item.groupName;
  } catch {
    return item.groupName;
  }
}

describe('account group manage filters', () => {
  it('matches the query against localized name, default name, code and tags', () => {
    const item = group({
      id: 'g1',
      groupCode: 'bytedance.audio',
      groupName: '字节跳动 音频分组',
      groupNameI18n: JSON.stringify({ 'en-US': 'ByteDance Audio' }),
      tags: ['stable', 'promotion'],
    });

    expect(matchesAccountGroupQuery(item, '  audio ', displayName(item))).toBe(true);
    expect(matchesAccountGroupQuery(item, '字节', displayName(item))).toBe(true);
    expect(matchesAccountGroupQuery(item, 'bytedance', displayName(item))).toBe(true);
    expect(matchesAccountGroupQuery(item, 'promotion', displayName(item))).toBe(true);
    expect(matchesAccountGroupQuery(item, 'missing', displayName(item))).toBe(false);
    expect(matchesAccountGroupQuery(item, '   ', displayName(item))).toBe(true);
  });

  it('filters by the normalized configured multiplier value', () => {
    const groups = [
      group({ id: 'g1', saleMultiplier: '1.000000' }),
      group({ id: 'g2', saleMultiplier: '1.5' }),
      group({ id: 'g3', saleMultiplier: '1.0' }),
      group({ id: 'g4', saleMultiplier: '2' }),
    ];

    expect(filterAccountGroups(groups, {
      query: '',
      displayName,
      multiplierValue: '1',
      multiplierRange: EMPTY_MULTIPLIER_RANGE,
    }).map((item) => item.id)).toEqual(['g1', 'g3']);
  });

  it('filters by sale multiplier range when no exact value is selected', () => {
    const groups = [
      group({ id: 'g1', saleMultiplier: '0.5' }),
      group({ id: 'g2', saleMultiplier: '1.2' }),
      group({ id: 'g3', saleMultiplier: '2' }),
    ];

    expect(filterAccountGroups(groups, {
      query: '',
      displayName,
      multiplierValue: '',
      multiplierRange: { saleMin: '1', saleMax: '2' },
    }).map((item) => item.id)).toEqual(['g2', 'g3']);

    expect(filterAccountGroups(groups, {
      query: '',
      displayName,
      multiplierValue: '',
      multiplierRange: { saleMin: '', saleMax: '1.5' },
    }).map((item) => item.id)).toEqual(['g1', 'g2']);
  });

  it('applies the exact multiplier before the range and combines with text search', () => {
    const groups = [
      group({ id: 'g1', groupCode: 'bytedance.audio', saleMultiplier: '1.000000' }),
      group({ id: 'g2', groupCode: 'bytedance.video', saleMultiplier: '1.5' }),
      group({ id: 'g3', groupCode: 'minimax.music', saleMultiplier: '1.0', tags: ['promotion'] }),
    ];

    expect(filterAccountGroups(groups, {
      query: 'audio',
      displayName,
      multiplierValue: '1',
      multiplierRange: { saleMin: '1.2', saleMax: '2' },
    }).map((item) => item.id)).toEqual(['g1']);

    expect(filterAccountGroups(groups, {
      query: 'promotion',
      displayName,
      multiplierValue: '',
      multiplierRange: EMPTY_MULTIPLIER_RANGE,
    }).map((item) => item.id)).toEqual(['g3']);
  });
});
