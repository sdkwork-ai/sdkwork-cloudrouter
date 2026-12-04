import type {
  UpstreamAccountGroupResourcePrice,
  UpstreamAccountGroupResourcePriceInput,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';

/** 分组价格配置的编辑态；与后端 `UpstreamAccountGroupResourcePriceInput` 对齐。 */
export type GroupPriceMode = 'multiplier' | 'markup' | 'unit_price' | 'free';

/**
 * One peak window as the wire shape carries it.
 *
 * Mirrors `UpstreamAccountGroupBillingPeakWindow`: ISO weekdays, `HH:mm:ss`
 * wall-clock strings and an explicit cross-midnight flag. Keeping the wire shape
 * here (instead of a UI-only shape) means a row's schedule round-trips through
 * the input payload without a translation step that could drop a field.
 */
export interface GroupPriceScheduleWindow {
  windowCode: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  endDayOffset: 0 | 1;
  holidayOnly?: boolean;
}

/** The optional per-row peak/off-peak override of one price row. */
export interface GroupPriceSchedule {
  timeZone: string;
  peakWindows: GroupPriceScheduleWindow[];
  holidayDates: string[];
}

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
  /**
   * Per-row schedule override; `undefined` inherits the account group default.
   * A row-level override exists so one model can follow its vendor's regional
   * peak hours without re-pricing the whole group.
   */
  billingSchedule?: GroupPriceSchedule;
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
    ...(price.billingSchedule
      ? { billingSchedule: normalizeSchedule(price.billingSchedule) }
      : {}),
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
    ...(draft.billingSchedule ? { billingSchedule: draft.billingSchedule } : {}),
  };
}

/**
 * Copies a schedule into the editable shape, dropping values the API rejects.
 *
 * A stored row normally round-trips unchanged; this guard only matters for data
 * written before the columns existed or by another client, and it keeps the
 * editor from re-submitting an object the backend would 40001 on.
 */
export function normalizeSchedule(
  schedule: NonNullable<UpstreamAccountGroupResourcePrice['billingSchedule']>,
): GroupPriceSchedule {
  return {
    timeZone: typeof schedule.timeZone === 'string' ? schedule.timeZone : '',
    peakWindows: (Array.isArray(schedule.peakWindows) ? schedule.peakWindows : []).map((window) => ({
      windowCode: window.windowCode,
      daysOfWeek: [...window.daysOfWeek].sort((left, right) => left - right),
      startTime: window.startTime,
      endTime: window.endTime,
      endDayOffset: window.endDayOffset === 1 ? 1 : 0,
      ...(window.holidayOnly ? { holidayOnly: true } : {}),
    })),
    holidayDates: Array.isArray(schedule.holidayDates) ? [...schedule.holidayDates] : [],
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
