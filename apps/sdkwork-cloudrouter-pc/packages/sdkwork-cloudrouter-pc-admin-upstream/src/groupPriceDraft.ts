import type {
  UpstreamAccountGroupResourcePrice,
  UpstreamAccountGroupResourcePriceInput,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';

/** 分组价格配置的编辑态；与后端 `UpstreamAccountGroupResourcePriceInput` 对齐。 */
export type GroupPriceMode = 'multiplier' | 'markup' | 'unit_price' | 'free';

export interface GroupPriceDraft {
  /** 已有行 id；新建行为 undefined。 */
  id?: string;
  /** 资源类型；读取已有行时必须原样保留，避免把图片/视频价格改写成模型价格。 */
  resourceType: string;
  catalogKey: string;
  operationCode: string;
  meterCode: string;
  regionCode: string;
  providerCode: string;
  priceMode: GroupPriceMode;
  multiplier: string;
  markupAmount: string;
  unitPriceOverride: string;
  currencyCode: string;
  effectiveFrom: string;
  effectiveTo: string;
}

export const GROUP_PRICE_MODES: GroupPriceMode[] = ['multiplier', 'markup', 'unit_price', 'free'];

export function emptyGroupPriceDraft(patch: Partial<GroupPriceDraft> = {}): GroupPriceDraft {
  return {
    resourceType: 'model',
    catalogKey: '',
    operationCode: '',
    meterCode: '',
    regionCode: '',
    providerCode: '',
    priceMode: 'multiplier',
    multiplier: '1',
    markupAmount: '0',
    unitPriceOverride: '',
    currencyCode: 'CNY',
    effectiveFrom: new Date().toISOString(),
    effectiveTo: '',
    ...patch,
  };
}

export function groupPriceDraftFrom(price: UpstreamAccountGroupResourcePrice): GroupPriceDraft {
  return {
    id: price.id,
    resourceType: price.resourceType?.trim() || 'model',
    catalogKey: price.catalogKey,
    operationCode: price.operationCode,
    meterCode: price.meterCode,
    regionCode: price.regionCode,
    providerCode: price.providerCode,
    priceMode: GROUP_PRICE_MODES.includes(price.priceMode as GroupPriceMode)
      ? price.priceMode as GroupPriceMode
      : 'multiplier',
    multiplier: price.multiplier,
    markupAmount: price.markupAmount,
    unitPriceOverride: price.unitPriceOverride ?? '',
    currencyCode: price.currencyCode,
    effectiveFrom: price.effectiveFrom,
    effectiveTo: price.effectiveTo ?? '',
  };
}

export function groupPriceDraftToInput(draft: GroupPriceDraft): UpstreamAccountGroupResourcePriceInput {
  return {
    ...(draft.id ? { id: draft.id } : {}),
    resourceType: draft.resourceType.trim() || 'model',
    catalogKey: draft.catalogKey.trim(),
    operationCode: draft.operationCode.trim(),
    meterCode: draft.meterCode.trim(),
    regionCode: draft.regionCode.trim(),
    providerCode: draft.providerCode.trim(),
    priceMode: draft.priceMode,
    ...(draft.priceMode === 'multiplier' ? { multiplier: draft.multiplier.trim() || '1' } : {}),
    ...(draft.priceMode === 'markup' ? { markupAmount: draft.markupAmount.trim() || '0' } : {}),
    ...(draft.priceMode === 'unit_price' ? { unitPriceOverride: draft.unitPriceOverride.trim() } : {}),
    currencyCode: draft.currencyCode.trim() || 'CNY',
    effectiveFrom: draft.effectiveFrom.trim() || new Date().toISOString(),
    ...(draft.effectiveTo.trim() ? { effectiveTo: draft.effectiveTo.trim() } : {}),
  };
}

/** 校验隐藏字段里的价格 JSON；任一条目不合法则整批丢弃，避免半套价格落库。 */
export function parseGroupPriceDrafts(raw: unknown): UpstreamAccountGroupResourcePriceInput[] {
  if (typeof raw !== 'string' || raw.trim() === '') return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const items: UpstreamAccountGroupResourcePriceInput[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') return [];
    const item = entry as Record<string, unknown>;
    const catalogKey = typeof item.catalogKey === 'string' ? item.catalogKey.trim() : '';
    const meterCode = typeof item.meterCode === 'string' ? item.meterCode.trim() : '';
    const priceMode = typeof item.priceMode === 'string' ? item.priceMode : '';
    if (!catalogKey || !meterCode || !GROUP_PRICE_MODES.includes(priceMode as GroupPriceMode)) return [];
    items.push(entry as UpstreamAccountGroupResourcePriceInput);
  }
  return items;
}
