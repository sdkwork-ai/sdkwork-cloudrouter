import { describe, expect, it } from 'vitest';
import {
  buildDecimalFacetOptions,
  EMPTY_MULTIPLIER_RANGE,
  hasMultiplierFilter,
  matchesDecimalFacet,
  matchesMultiplierRange,
  normalizeDecimalValue,
} from './decimalFacet';

/**
 * 通用十进制 facet 的行为契约。
 *
 * 分组销售倍率等维度以十进制字符串下发，同一个值可能写成 "1"、"1.0" 或 "1.000000"。
 * 选项必须按数值合并、点击后按数值精确匹配，否则清单会出现重复项，
 * 且点击后筛不出实际配置为同值的条目。
 */
describe('decimal facet options', () => {
  it('normalizes decimal strings to a comparable value', () => {
    expect(normalizeDecimalValue('1.000000')).toBe('1');
    expect(normalizeDecimalValue('1.50')).toBe('1.5');
    expect(normalizeDecimalValue('0.300000')).toBe('0.3');
    expect(normalizeDecimalValue(' 2 ')).toBe('2');
    expect(normalizeDecimalValue('01.5')).toBe('1.5');
    expect(normalizeDecimalValue('')).toBe('');
    expect(normalizeDecimalValue('abc')).toBe('');
  });

  it('lists each configured value once with its item count, sorted numerically', () => {
    const options = buildDecimalFacetOptions(
      [
        { saleMultiplier: '1.000000' },
        { saleMultiplier: '1' },
        { saleMultiplier: '0.300000' },
        { saleMultiplier: '1.5' },
        { saleMultiplier: '0.400000' },
      ],
      (group) => group.saleMultiplier,
    );

    expect(options).toEqual([
      { value: '0.3', count: 1 },
      { value: '0.4', count: 1 },
      { value: '1', count: 2 },
      { value: '1.5', count: 1 },
    ]);
  });

  it('matches only entries configured with the exact value', () => {
    expect(matchesDecimalFacet('1.000000', '1')).toBe(true);
    expect(matchesDecimalFacet('1.5', '1')).toBe(false);
    expect(matchesDecimalFacet('1.5', '1.50')).toBe(true);
    expect(matchesDecimalFacet('0.3', '0.300000')).toBe(true);
  });

  it('treats an empty selection as no restriction', () => {
    expect(matchesDecimalFacet('2', '')).toBe(true);
  });

  it('detects and applies sale multiplier ranges', () => {
    expect(hasMultiplierFilter(EMPTY_MULTIPLIER_RANGE)).toBe(false);
    expect(hasMultiplierFilter({ saleMin: '1', saleMax: '' })).toBe(true);
    expect(hasMultiplierFilter({ saleMin: '', saleMax: '2' })).toBe(true);
    expect(matchesMultiplierRange({ saleMultiplier: '1.5' }, { saleMin: '1', saleMax: '2' })).toBe(true);
    expect(matchesMultiplierRange({ saleMultiplier: '0.5' }, { saleMin: '1', saleMax: '2' })).toBe(false);
    expect(matchesMultiplierRange({ saleMultiplier: '2.5' }, { saleMin: '1', saleMax: '2' })).toBe(false);
    expect(matchesMultiplierRange({ saleMultiplier: '2' }, { saleMin: '', saleMax: '1.5' })).toBe(false);
    expect(matchesMultiplierRange({ saleMultiplier: '2' }, { saleMin: '1', saleMax: '' })).toBe(true);
    expect(matchesMultiplierRange({ saleMultiplier: '2' }, EMPTY_MULTIPLIER_RANGE)).toBe(true);
  });
});
