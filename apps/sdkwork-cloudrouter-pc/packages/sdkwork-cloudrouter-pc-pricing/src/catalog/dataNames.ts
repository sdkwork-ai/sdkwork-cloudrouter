/**
 * Localized display names for pricing catalog data. The catalog API only
 * carries stable codes (vendor/region/operation/meter), so display names are
 * resolved here with locale-aware dictionaries and a humanized-code fallback.
 * Authored display-name copy lives in the en-US/zh-CN i18n fragments; this
 * module only combines them and applies the fallback logic.
 */
import { vendorDisplayNames as vendorDisplayNamesEn } from '../i18n/en-US/commerce/dataNames/vendor';
import { vendorDisplayNames as vendorDisplayNamesZh } from '../i18n/zh-CN/commerce/dataNames/vendor';
import { regionDisplayNames as regionDisplayNamesEn } from '../i18n/en-US/commerce/dataNames/region';
import { regionDisplayNames as regionDisplayNamesZh } from '../i18n/zh-CN/commerce/dataNames/region';

type LocalizedName = { en: string; zh: string };

function combineLocales(
  en: Record<string, string>,
  zh: Record<string, string>,
): Record<string, LocalizedName> {
  const result: Record<string, LocalizedName> = {};
  for (const code of Object.keys(en)) {
    result[code] = { en: en[code], zh: zh[code] ?? en[code] };
  }
  return result;
}

const VENDOR_DISPLAY_NAMES: Record<string, LocalizedName> = combineLocales(
  vendorDisplayNamesEn,
  vendorDisplayNamesZh,
);
const REGION_DISPLAY_NAMES: Record<string, LocalizedName> = combineLocales(
  regionDisplayNamesEn,
  regionDisplayNamesZh,
);

/** Maps any app language tag to the dictionary locale used by this module. */
export function dataNameLocale(language: string): 'en' | 'zh' {
  return language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function localizedName(
  dictionaries: Record<string, LocalizedName>,
  code: string,
  locale: 'en' | 'zh',
  fallback: string,
): string {
  return dictionaries[code]?.[locale] ?? fallback;
}

export function vendorDisplayName(vendorCode: string, language: string): string {
  const code = vendorCode.trim();
  if (!code) return code;
  return localizedName(VENDOR_DISPLAY_NAMES, code, dataNameLocale(language), humanizeCode(code));
}

export function regionDisplayName(regionCode: string, language: string): string {
  const code = regionCode.trim();
  if (!code) return code;
  return localizedName(REGION_DISPLAY_NAMES, code, dataNameLocale(language), humanizeCode(code));
}

export function humanizeCode(value: string): string {
  return value.replace(/[._-]+/gu, ' ').replace(/\b\w/gu, (letter) => letter.toUpperCase());
}

/**
 * 稳定计量 code 的最小解析接口（与 i18next `TFunction` 兼容）。
 * 文案 key 由计量词表决定，不依赖任何具体翻译库实现。
 */
export interface MeterNameTranslator {
  (key: string): string;
}

/**
 * 计费计量（meter）的本地化展示名。
 *
 * 计量词表来自模型目录的 `meterCode` / `meterDisplayName`：`meterDisplayName`
 * 是目录侧的英文展示名（如 `LLM input tokens`），直接渲染会让中文界面漏出英文。
 * 因此价格页统一按以下顺序解析：`pricing.meter.<code>` 文案 → 目录展示名 → 人类可读
 * 的 code 降级，任何情况下都不再把英文目录展示名当作最终文案。
 */
export function pricingMeterDisplayName(
  meter: { meterCode?: string | null; meterDisplayName?: string | null },
  t: MeterNameTranslator,
): string {
  const code = (meter.meterCode ?? '').trim();
  if (code.length === 0) {
    const display = (meter.meterDisplayName ?? '').trim();
    return display;
  }
  const key = `pricing.meter.${code.toLowerCase()}`;
  const translated = t(key);
  if (translated && translated !== key) {
    return translated;
  }
  return humanizeCode(code);
}

/**
 * 计费操作（operation）的本地化展示名。
 *
 * 目录侧 `operationDisplayName` 只是 `operationCode.replace('.', ' ')` 得到的
 * 英文串（如 `inference generate`），直接渲染会让中文界面漏出英文。价格页按
 * `pricing.operation.<code>`（点/空格/连字符归一为下划线）取文案，其次用目录
 * 展示名再试一次，最后才退回展示名或人类可读 code。
 */
export function pricingOperationDisplayName(
  operation: { operationCode?: string | null; operationDisplayName?: string | null },
  t: MeterNameTranslator,
): string {
  const code = (operation.operationCode ?? '').trim();
  const display = (operation.operationDisplayName ?? '').trim();
  for (const candidate of [code, display]) {
    if (candidate.length === 0) continue;
    const normalized = candidate
      .toLowerCase()
      .replace(/[^a-z0-9]+/gu, '_')
      .replace(/^_+|_+$/gu, '');
    if (normalized.length === 0) continue;
    const key = `pricing.operation.${normalized}`;
    const translated = t(key);
    if (translated && translated !== key) {
      return translated;
    }
  }
  return display || humanizeCode(code);
}
