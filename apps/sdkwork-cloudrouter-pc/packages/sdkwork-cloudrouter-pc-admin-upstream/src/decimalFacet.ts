/**
 * 通用十进制维度筛选项（账号分组销售倍率、成本倍率、单价等）。
 *
 * 十进制值以字符串下发（"1"、"1.0"、"1.000000"），同一数值存在多种写法。
 * 选项必须按数值归一化后去重计数、精确匹配：否则同一维度值会被拆成多个选项，
 * 点击某个选项也筛不出用不同小数位写法配置的同一数值。
 */

export interface DecimalFacetOption {
  /** 归一化后的值，用于精确匹配与展示（如 "1.5"） */
  value: string;
  /** 使用该值的条目数量 */
  count: number;
}

/** 归一化后的十进制值（去尾零、去前导零）；非法或空值返回空字符串 */
export function normalizeDecimalValue(value: string): string {
  const text = value.trim();
  if (!/^\d+(?:\.\d+)?$/u.test(text)) return '';
  const [whole = '0', fraction = ''] = text.split('.');
  const normalizedWhole = whole.replace(/^0+(?=\d)/u, '');
  const trimmedFraction = fraction.replace(/0+$/u, '');
  return trimmedFraction ? `${normalizedWhole}.${trimmedFraction}` : normalizedWhole;
}

/** 从条目列表收集去重后的十进制选项，按数值升序 */
export function buildDecimalFacetOptions<T>(
  items: readonly T[],
  readValue: (item: T) => string,
): DecimalFacetOption[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const value = normalizeDecimalValue(readValue(item));
    if (value === '') continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((left, right) => Number(left.value) - Number(right.value));
}

/** 精确匹配：归一化后逐字比较；空选择值表示不限制 */
export function matchesDecimalFacet(value: string, selectedValue: string): boolean {
  const expected = normalizeDecimalValue(selectedValue);
  if (expected === '') return true;
  return normalizeDecimalValue(value) === expected;
}

/** 倍率范围过滤值：空字符串表示该边界不限制 */
export interface MultiplierRangeValue {
  saleMin: string;
  saleMax: string;
}

export const EMPTY_MULTIPLIER_RANGE: MultiplierRangeValue = { saleMin: '', saleMax: '' };

export function hasMultiplierFilter(range: MultiplierRangeValue): boolean {
  return [range.saleMin, range.saleMax].some((value) => value.trim() !== '');
}

export function matchesMultiplierRange(group: { saleMultiplier: string }, range: MultiplierRangeValue): boolean {
  const within = (value: number, min: string, max: string): boolean => {
    if (min.trim() !== '') {
      const minValue = parseFloat(min);
      if (!Number.isNaN(minValue) && value < minValue) return false;
    }
    if (max.trim() !== '') {
      const maxValue = parseFloat(max);
      if (!Number.isNaN(maxValue) && value > maxValue) return false;
    }
    return true;
  };
  return within(parseFloat(group.saleMultiplier), range.saleMin, range.saleMax);
}
