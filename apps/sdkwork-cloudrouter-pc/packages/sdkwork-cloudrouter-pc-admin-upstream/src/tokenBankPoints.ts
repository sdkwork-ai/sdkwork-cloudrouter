import { pointsForConvertedCashAmount } from '@sdkwork/cloudroutes-pc-commons/runtime';

/**
 * Token Bank 算力积分换算。
 *
 * 平台只会保存「基准币种每单位多少积分」（`basePointsPerCny`）与各币种兑基准
 * 币种的汇率（`currencyToCnyRates`）。计费测试里的金额可能是 USD/EUR，展示积分
 * 时必须先折回基准币种再乘积分单价，不能直接拿美元金额乘人民币积分。
 *
 * 计算与后端一致：`microPoints = ceil(amount × ratePerUnit × 1e6)`，
 * 这里复用共享的 `pointsForConvertedCashAmount`，避免双份取整逻辑。
 */
export interface TokenBankPointsSettings {
  /** 基准币种（通常是 CNY）。 */
  baseCurrencyCode: string;
  /** 每 1 单位基准币种对应的算力积分。 */
  basePointsPerCny: string;
  /** 币种 → 基准币种汇率（1 单位该币种 = N 单位基准币种）。 */
  currencyToCnyRates: Record<string, string>;
}

export interface TokenBankPointsConversion {
  /** 该计价币种每 1 单位对应的积分（已折算汇率）。 */
  ratePerUnit: string;
  /** 后端口径的 micro-point 字符串（1 积分 = 1e6 micro）。 */
  microPoints: string;
}

const DECIMAL_PATTERN = /^\d+(?:\.\d{1,12})?$/u;
const SCALE_DIGITS = 12;
const SCALE = 10n ** BigInt(SCALE_DIGITS);

function decimalUnits(value: string): bigint | null {
  const text = value.trim();
  if (!DECIMAL_PATTERN.test(text)) return null;
  const [whole = '0', fraction = ''] = text.split('.');
  return BigInt(whole) * SCALE + BigInt(fraction.padEnd(SCALE_DIGITS, '0').slice(0, SCALE_DIGITS));
}

function unitsToDecimal(value: bigint): string {
  const whole = value / SCALE;
  const fraction = (value % SCALE).toString().padStart(SCALE_DIGITS, '0').replace(/0+$/u, '');
  return fraction ? `${whole}.${fraction}` : `${whole}`;
}

/** 12 位定点乘法，四舍五入回 12 位；任一输入非法返回 null。 */
export function multiplyDecimalUnits(left: string, right: string): string | null {
  const leftUnits = decimalUnits(left);
  const rightUnits = decimalUnits(right);
  if (leftUnits === null || rightUnits === null) return null;
  return unitsToDecimal((leftUnits * rightUnits + SCALE / 2n) / SCALE);
}

function rateMap(settings: TokenBankPointsSettings): Map<string, string> {
  const map = new Map<string, string>();
  for (const [currency, rate] of Object.entries(settings.currencyToCnyRates)) {
    map.set(currency.trim().toUpperCase(), rate);
  }
  return map;
}

/**
 * 计价币种每 1 单位对应的算力积分。
 *
 * 基准币种直接用 `basePointsPerCny`；其它币种乘 `currencyToCnyRates`。
 * 汇率未配置或数值非法返回 null，由调用方显示「未配置」，而不是编造一个 0。
 */
export function pointsRatePerUnit(
  settings: TokenBankPointsSettings,
  currencyCode: string,
): string | null {
  const currency = currencyCode.trim().toUpperCase();
  const baseCurrency = settings.baseCurrencyCode.trim().toUpperCase();
  const basePoints = settings.basePointsPerCny.trim();
  const baseUnits = decimalUnits(basePoints);
  if (baseUnits === null || baseUnits <= 0n) return null;
  if (currency === baseCurrency) return unitsToDecimal(baseUnits);
  const rateToBase = rateMap(settings).get(currency);
  if (!rateToBase) return null;
  const rateUnits = decimalUnits(rateToBase);
  if (rateUnits === null || rateUnits <= 0n) return null;
  return multiplyDecimalUnits(basePoints, rateToBase);
}

/** 金额 → micro-points；未配置汇率时返回 null。 */
export function convertCashToPoints(
  amount: string,
  settings: TokenBankPointsSettings | null,
  currencyCode: string,
): TokenBankPointsConversion | null {
  if (!settings) return null;
  const ratePerUnit = pointsRatePerUnit(settings, currencyCode);
  if (!ratePerUnit) return null;
  return {
    ratePerUnit,
    microPoints: pointsForConvertedCashAmount(amount, ratePerUnit),
  };
}
