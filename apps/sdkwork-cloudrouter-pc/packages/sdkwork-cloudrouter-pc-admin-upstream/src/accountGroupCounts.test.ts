import { describe, expect, it } from 'vitest';

import { groupMemberCounts, parseMemberCount } from './accountGroupCounts';

describe('account group sidebar counts', () => {
  it('reads the int64 wire string of memberCount', () => {
    expect(parseMemberCount('1')).toBe(1);
    expect(parseMemberCount('0')).toBe(0);
    expect(parseMemberCount(' 12 ')).toBe(12);
  });

  it('keeps large counts exact instead of rounding through floating point math', () => {
    // 计数在展示上只需安全整数范围内精确；超出时也不能变成 NaN
    expect(parseMemberCount(String(Number.MAX_SAFE_INTEGER))).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('treats a missing or empty count as zero', () => {
    expect(parseMemberCount(undefined)).toBe(0);
    expect(parseMemberCount(null)).toBe(0);
    expect(parseMemberCount('')).toBe(0);
    expect(parseMemberCount('   ')).toBe(0);
  });

  it('never surfaces a contract-drifted value as NaN or a negative number', () => {
    expect(parseMemberCount('not-a-number')).toBe(0);
    expect(parseMemberCount(-1)).toBe(0);
    expect(parseMemberCount('-5')).toBe(0);
    expect(parseMemberCount('Infinity')).toBe(0);
  });

  it('maps every group of the list to its own count', () => {
    expect(groupMemberCounts([
      { id: 'g1', memberCount: '1' },
      { id: 'g2', memberCount: '0' },
      { id: 'g3', memberCount: '42' },
    ])).toEqual({ g1: 1, g2: 0, g3: 42 });
  });

  it('reports zero for a group that predates the field instead of dropping it', () => {
    expect(groupMemberCounts([{ id: 'legacy' }])).toEqual({ legacy: 0 });
  });
});
