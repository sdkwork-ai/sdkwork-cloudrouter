import type { OfficialPricingRateItem } from './upstreamService';

/** 官方费率的峰谷变体分类。 */
export type OfficialRateVariant = 'standard' | 'peak' | 'off_peak' | 'batch' | 'time_window';

/**
 * 判定一条官方费率属于标准价、峰时价、谷时价还是其它时段价。
 *
 * 判定依据与目录约定一致：`time_window` 费率的 `schedule` 里窗口代码统一以
 * `peak_` / `off_peak_` 开头；无法归类的时段保持 `time_window`，不硬塞进峰谷。
 */
export function classifyOfficialRateVariant(rate: OfficialPricingRateItem): OfficialRateVariant {
  if (rate.rateVariant === 'batch') return 'batch';
  const schedule = rate.schedule;
  if (!schedule) return rate.rateVariant === 'time_window' ? 'time_window' : 'standard';
  const codes = schedule.weeklyWindows.map((window) => window.windowCode.toLowerCase());
  if (codes.length > 0 && codes.every((code) => code.startsWith('peak'))) return 'peak';
  if (codes.length > 0 && codes.every((code) => code.startsWith('off_peak') || code.startsWith('offpeak'))) return 'off_peak';
  return 'time_window';
}

export interface OfficialModelOption {
  catalogKey: string;
  label: string;
  /** 该模型在目录里的计量组合（meter + region），用于测试选择。 */
  meters: OfficialMeterOption[];
}

export interface OfficialMeterOption {
  meterCode: string;
  meterDisplayName: string;
  regionCode: string;
  unitCode: string;
  unitSize: string;
  currencyCode: string;
  /** 标准参考单价（无时段变体时的兜底展示）。 */
  standardUnitPrice: string;
  peakUnitPrice: string | null;
  offPeakUnitPrice: string | null;
  rateCodes: { standard: string | null; peak: string | null; offPeak: string | null };
  schedule: OfficialPricingRateItem['schedule'];
}

/**
 * 把官方费率整理成「模型 → 计量 → 区域」的选项树。
 *
 * 只收 `catalogKey` 非空的模型价；同一计量/区域可能出现标准、峰时、谷时三行，
 * 因此这里合并成一条选项并保留三档费率代码，供测试按策略挑选。
 */
export function buildOfficialModelOptions(
  rates: readonly OfficialPricingRateItem[],
  supportedVendors: readonly string[] = [],
): OfficialModelOption[] {
  const vendors = new Set(supportedVendors.map((vendor) => vendor.toLowerCase()));
  const models = new Map<string, OfficialModelOption>();
  for (const rate of rates) {
    const catalogKey = (rate.catalogKey ?? '').trim();
    if (!catalogKey) continue;
    if (vendors.size > 0 && rate.vendorCode && !vendors.has(rate.vendorCode.toLowerCase())) continue;
    const modelKey = catalogKey.toUpperCase();
    const variant = classifyOfficialRateVariant(rate);
    const model = models.get(modelKey) ?? {
      catalogKey,
      label: rate.productDisplayName?.trim() || catalogKey,
      meters: [],
    };
    const meterKey = `${rate.meterCode.toUpperCase()}::${rate.regionCode.toUpperCase()}`;
    let meter = model.meters.find((entry) => `${entry.meterCode.toUpperCase()}::${entry.regionCode.toUpperCase()}` === meterKey);
    if (!meter) {
      meter = {
        meterCode: rate.meterCode,
        meterDisplayName: rate.meterDisplayName || rate.meterCode,
        regionCode: rate.regionCode,
        unitCode: rate.unitCode,
        unitSize: rate.unitSize,
        currencyCode: rate.currencyCode,
        standardUnitPrice: '',
        peakUnitPrice: null,
        offPeakUnitPrice: null,
        rateCodes: { standard: null, peak: null, offPeak: null },
        schedule: rate.schedule ?? null,
      };
      model.meters.push(meter);
    }
    if (variant === 'peak') {
      meter.peakUnitPrice = rate.unitPrice;
      meter.rateCodes.peak = rate.rateCode;
      meter.schedule = rate.schedule ?? meter.schedule;
    } else if (variant === 'off_peak') {
      meter.offPeakUnitPrice = rate.unitPrice;
      meter.rateCodes.offPeak = rate.rateCode;
    } else if (variant === 'standard') {
      meter.standardUnitPrice = rate.unitPrice;
      meter.rateCodes.standard = rate.rateCode;
    }
    models.set(modelKey, model);
  }
  return [...models.values()]
    .map((model) => ({
      ...model,
      meters: model.meters.sort((left, right) => left.meterCode.localeCompare(right.meterCode) || left.regionCode.localeCompare(right.regionCode)),
    }))
    .sort((left, right) => left.label.localeCompare(right.label));
}

/**
 * 按峰谷口径选择一条官方费率：
 * - `uniform_peak` 永远选峰时价（没有峰时价时退回标准价）；
 * - `time_window` 按命中时段选峰时/谷时，缺失时依次退回标准价/另一档。
 */
export function selectOfficialRate(
  rates: readonly OfficialPricingRateItem[],
  model: string,
  meterCode: string,
  regionCode: string,
  variant: 'peak' | 'off_peak',
): OfficialPricingRateItem | null {
  const candidates = rates.filter((rate) =>
    (rate.catalogKey ?? '').toUpperCase() === model.toUpperCase()
    && rate.meterCode === meterCode
    && rate.regionCode === regionCode);
  if (candidates.length === 0) return null;
  const byVariant = (wanted: OfficialRateVariant) => candidates.find((rate) => classifyOfficialRateVariant(rate) === wanted) ?? null;
  const primary = variant === 'peak' ? byVariant('peak') : byVariant('off_peak');
  if (primary) return primary;
  const fallback = variant === 'peak' ? byVariant('off_peak') : byVariant('peak');
  return byVariant('standard') ?? fallback ?? candidates[0] ?? null;
}

/** 分组资源价行与一次试算的匹配（catalogKey/operation/meter/region，provider 留空通配）。 */
export interface GroupPriceMatchInput {
  catalogKey: string;
  operationCode?: string | null;
  meterCode: string;
  regionCode: string;
  providerCode?: string | null;
}

export function groupPriceMatches(
  price: { catalogKey: string; operationCode: string; meterCode: string; regionCode: string; providerCode: string },
  input: GroupPriceMatchInput,
): boolean {
  if (price.catalogKey.trim().toUpperCase() !== input.catalogKey.trim().toUpperCase()) return false;
  if (price.operationCode.trim() !== '' && price.operationCode.trim() !== (input.operationCode ?? '').trim()) return false;
  if (price.meterCode.trim() !== '' && price.meterCode.trim() !== input.meterCode.trim()) return false;
  if (price.regionCode.trim() !== '' && price.regionCode.trim().toUpperCase() !== input.regionCode.trim().toUpperCase()) return false;
  if (price.providerCode.trim() !== '' && price.providerCode.trim() !== (input.providerCode ?? '').trim()) return false;
  return true;
}
