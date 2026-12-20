import type { OfficialPricingRate } from './pricing';
import {
  groupRatesByRegionAndVariant,
  pricingRateIsActiveAt,
  pricingRateVariantKey,
  type PricingRateVariantKey,
} from './pricingVariant';

/**
 * 一个模型卡片当前选中的「区域 × 时段」多规格组合。
 * 卡片只展开这个组合下的计量行，其余组合通过规格 tags 切换。
 */
export interface PricingSkuSelection {
  regionCode: string;
  variant: PricingRateVariantKey;
}

/**
 * 解析当前应展示的规格组合：
 * - 区域按费率首见顺序取首个，传入的区域不存在时回退到首个区域；
 * - 时段只在该区域实际存在的变体里选择，传入的时段不存在时回退；
 * - 未指定时段（或回退）时优先当前生效的时段，其次按固定顺序取首个。
 */
export function resolvePricingSkuSelection(
  rates: readonly OfficialPricingRate[],
  requested: Partial<PricingSkuSelection> = {},
  now = Date.now(),
): PricingSkuSelection | null {
  const regionGroups = groupRatesByRegionAndVariant(rates);
  if (regionGroups.length === 0) return null;
  const [regionCode, variantGroups] = regionGroups.find(([code]) => code === requested.regionCode) ?? regionGroups[0];
  if (variantGroups.length === 0) return null;
  const requestedGroup = requested.variant
    ? variantGroups.find((group) => group.variant === requested.variant)
    : undefined;
  const activeGroup = variantGroups.find((group) =>
    group.rates.some((rate) => pricingRateIsActiveAt(rate, now)),
  );
  return { regionCode, variant: (requestedGroup ?? activeGroup ?? variantGroups[0]).variant };
}

/** 取当前规格组合下的全部费率（同一计量可能有多个操作/条件行，全部保留）。 */
export function pricingSkuRates(
  rates: readonly OfficialPricingRate[],
  selection: PricingSkuSelection,
): OfficialPricingRate[] {
  return rates.filter(
    (rate) => rate.regionCode === selection.regionCode && pricingRateVariantKey(rate) === selection.variant,
  );
}

/** 指定区域/时段当前是否处于生效时间窗（用于 tags 上的「当前」标记）。 */
export function pricingSkuVariantIsActiveAt(
  rates: readonly OfficialPricingRate[],
  selection: PricingSkuSelection,
  now = Date.now(),
): boolean {
  return pricingSkuRates(rates, selection).some((rate) => pricingRateIsActiveAt(rate, now));
}
