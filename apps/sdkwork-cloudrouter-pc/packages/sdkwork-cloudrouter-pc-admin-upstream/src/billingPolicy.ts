/**
 * 账号分组/供应商的峰谷计费策略与计费试算引擎。
 *
 * 这一层只做**纯计算**：输入官方/计划解析出的基础单价、分组定价覆盖和峰谷策略，
 * 输出逐层拆解后的单价与总价。它不读取 React、不访问网络，也不依赖后端 DTO，
 * 因此既能被「计费测试」弹窗直接调用，也能被单测穷举时段与倍率组合。
 *
 * 计费优先级（与后端 `PricingResolver` 的客户价分层保持一致）：
 *   1. 基础单价：官方参考价，或定价计划/规则解析后的最终单价。
 *   2. 分组覆盖：命中 (资源, 操作, 计量, 地域, 供应商) 的分组定价行会**替换**
 *      分组的 `saleMultiplier`；未命中则乘分组 `saleMultiplier`。
 *   3. 峰谷倍率：`uniform_peak` 在任意时刻都使用高峰倍率；`time_window`
 *      按高峰窗口判定，命中高峰用高峰倍率，否则用空闲倍率。
 *   4. 计量：总价 = 最终单价 × 数量 / 计量单位数量（如每百万 token）。
 *
 * 十进制全部用 12 位定点整数运算，避免 JS 浮点在金额上出现 0.1 + 0.2 类误差。
 */

export type BillingWindowKey = 'peak' | 'off_peak';

/** 倍率计费方式：统一按高峰，还是按峰谷时段自由取倍率。 */
export type BillingPolicyMode = 'uniform_peak' | 'time_window';

/** 高峰窗口（仅 `time_window` 模式使用；不在窗口内即为空闲时段）。 */
export interface BillingPeakWindow {
  windowCode: string;
  /** ISO 星期：1=周一 … 7=周日。 */
  daysOfWeek: number[];
  /** HH:mm:ss */
  startTime: string;
  /** HH:mm:ss */
  endTime: string;
  /** 1 表示窗口跨过午夜，结束时间落在次日。 */
  endDayOffset: 0 | 1;
  /** 仅法定节假日生效的窗口；缺省 = 每个匹配星期都生效。 */
  holidayOnly?: boolean;
}

export interface BillingPolicy {
  mode: BillingPolicyMode;
  /** 高峰时段倍率（> 0）。 */
  peakMultiplier: string;
  /** 空闲时段倍率（> 0）。 */
  offPeakMultiplier: string;
  /** IANA 时区，默认 Asia/Shanghai。 */
  timeZone: string;
  /** 高峰窗口；为空表示没有高峰时段（`time_window` 下永远空闲）。 */
  peakWindows: BillingPeakWindow[];
  /** 法定节假日（YYYY-MM-DD）：全天按空闲时段计价。 */
  holidayDates: string[];
}

/** 平台默认高峰时段：北京时间工作日 09:00–12:00、14:00–18:00。 */
export const DEFAULT_PEAK_WINDOWS: BillingPeakWindow[] = [
  {
    windowCode: 'peak_weekday_morning',
    daysOfWeek: [1, 2, 3, 4, 5],
    startTime: '09:00:00',
    endTime: '12:00:00',
    endDayOffset: 0,
  },
  {
    windowCode: 'peak_weekday_afternoon',
    daysOfWeek: [1, 2, 3, 4, 5],
    startTime: '14:00:00',
    endTime: '18:00:00',
    endDayOffset: 0,
  },
];

export const PLATFORM_BILLING_TIME_ZONE = 'Asia/Shanghai';

/** 默认策略：峰谷自由倍率，高峰 1、空闲 0.5（空闲价为高峰价的一半）。 */
export function defaultBillingPolicy(): BillingPolicy {
  return {
    mode: 'time_window',
    peakMultiplier: '1',
    offPeakMultiplier: '0.5',
    timeZone: PLATFORM_BILLING_TIME_ZONE,
    peakWindows: DEFAULT_PEAK_WINDOWS.map((window) => ({ ...window, daysOfWeek: [...window.daysOfWeek] })),
    holidayDates: [],
  };
}

/**
 * 把后端/历史数据里的策略合并到当前默认结构。
 *
 * 旧分组没有策略或字段不完整时，缺失部分回落默认值（巅峰 1 / 空闲 0.5、平台
 * 工作日窗口），而不是生成一个无法计费的半套配置。
 */
export function normalizeBillingPolicy(value: BillingPolicy | null | undefined): BillingPolicy {
  const base = defaultBillingPolicy();
  if (!value) return base;
  return {
    mode: value.mode === 'uniform_peak' ? 'uniform_peak' : 'time_window',
    peakMultiplier: value.peakMultiplier?.trim() || base.peakMultiplier,
    offPeakMultiplier: value.offPeakMultiplier?.trim() || base.offPeakMultiplier,
    timeZone: value.timeZone?.trim() || base.timeZone,
    peakWindows: Array.isArray(value.peakWindows) && value.peakWindows.length > 0
      ? value.peakWindows.map((window) => ({
        windowCode: window.windowCode,
        daysOfWeek: [...window.daysOfWeek],
        startTime: window.startTime,
        endTime: window.endTime,
        endDayOffset: window.endDayOffset === 1 ? 1 : 0,
        // 保留「仅节假日生效」标记：丢弃它会把一个只在节假日触发的窗口
        // 悄悄变成每周都触发，等于改了运营的计费口径。
        ...(window.holidayOnly ? { holidayOnly: true } : {}),
      }))
      : base.peakWindows,
    holidayDates: Array.isArray(value.holidayDates) ? [...value.holidayDates] : [],
  };
}

/** 计费策略非法时抛出，便于 UI 直接把原因显示给运营。 */
export class BillingPolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BillingPolicyError';
  }
}

const SCALE_DIGITS = 12;
const SCALE = 10n ** BigInt(SCALE_DIGITS);
const DECIMAL_PATTERN = /^\d+(?:\.\d{1,24})?$/u;
const CLOCK_PATTERN = /^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/u;

function scaled(value: string, label: string): bigint {
  const text = value.trim();
  if (!DECIMAL_PATTERN.test(text)) {
    throw new BillingPolicyError(`${label}必须是大于等于 0 的十进制数`);
  }
  const [whole = '0', fraction = ''] = text.split('.');
  return BigInt(whole) * SCALE + BigInt(fraction.slice(0, SCALE_DIGITS).padEnd(SCALE_DIGITS, '0'));
}

function scaledToString(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / SCALE;
  const fraction = (absolute % SCALE).toString().padStart(SCALE_DIGITS, '0').replace(/0+$/u, '');
  return `${negative ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
}

/** 12 位定点乘法，结果四舍五入回 12 位。 */
function multiply(left: bigint, right: bigint): bigint {
  return (left * right + SCALE / 2n) / SCALE;
}

/** 金额展示：最多保留 6 位小数，四舍五入，去尾零。 */
export function formatBillingAmount(value: string, digits = 6): string {
  const units = scaled(value, '金额');
  const factor = 10n ** BigInt(SCALE_DIGITS - digits);
  const rounded = (units + factor / 2n) / factor;
  const text = scaledToString(rounded * factor);
  return text.includes('.') ? text.replace(/\.?0+$/u, '') : text;
}

export interface BillingWindowResolution {
  window: BillingWindowKey;
  /** 生效的峰谷倍率。 */
  multiplier: string;
  /** 命中的高峰窗口代码；统一高峰或空闲时段为空。 */
  matchedWindowCode: string | null;
  holiday: boolean;
  /** 策略时区下的本地日期 YYYY-MM-DD。 */
  localDate: string;
  /** 策略时区下的本地时间 HH:mm:ss。 */
  localTime: string;
  /** ISO 星期 1–7。 */
  weekday: number;
}

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function zonedParts(at: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const values = new Map<string, string>();
  for (const part of formatter.formatToParts(at)) {
    if (part.type !== 'literal') values.set(part.type, part.value);
  }
  return {
    year: Number(values.get('year') ?? '1970'),
    month: Number(values.get('month') ?? '01'),
    day: Number(values.get('day') ?? '01'),
    hour: Number(values.get('hour') ?? '0'),
    minute: Number(values.get('minute') ?? '0'),
    second: Number(values.get('second') ?? '0'),
  };
}

function clockSeconds(value: string): number {
  const match = CLOCK_PATTERN.exec(value.trim());
  if (!match) throw new BillingPolicyError(`时段 ${value} 必须使用 HH:mm:ss`);
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

function isoWeekday(year: number, month: number, day: number): number {
  const jsDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * 解析某一时刻命中的峰谷时段。
 *
 * `uniform_peak` 是“全天都按高峰倍率”的保守策略；`time_window` 才读取高峰窗口。
 * 法定节假日永远按空闲时段计价，即使它落在周一至周五的高峰窗口内。
 */
export function resolveBillingWindow(policy: BillingPolicy, at: Date): BillingWindowResolution {
  if (!(at instanceof Date) || Number.isNaN(at.getTime())) {
    throw new BillingPolicyError('计费时间无效');
  }
  let parts: ZonedParts;
  try {
    parts = zonedParts(at, policy.timeZone || PLATFORM_BILLING_TIME_ZONE);
  } catch {
    throw new BillingPolicyError(`时区 ${policy.timeZone} 无效`);
  }
  const localDate = `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
  const localTime = `${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`;
  const weekday = isoWeekday(parts.year, parts.month, parts.day);
  const peakMultiplier = scaled(policy.peakMultiplier, '高峰倍率');
  const offPeakMultiplier = scaled(policy.offPeakMultiplier, '空闲倍率');
  if (peakMultiplier <= 0n) throw new BillingPolicyError('高峰倍率必须大于 0');
  if (offPeakMultiplier <= 0n) throw new BillingPolicyError('空闲倍率必须大于 0');
  const holiday = new Set(policy.holidayDates).has(localDate);

  if (policy.mode === 'uniform_peak') {
    return {
      window: 'peak',
      multiplier: scaledToString(peakMultiplier),
      matchedWindowCode: null,
      holiday,
      localDate,
      localTime,
      weekday,
    };
  }

  const seconds = parts.hour * 3600 + parts.minute * 60 + parts.second;
  if (!holiday) {
    for (const window of policy.peakWindows) {
      const start = clockSeconds(window.startTime);
      const end = clockSeconds(window.endTime);
      if (window.endDayOffset === 1) {
        const previousWeekday = weekday === 1 ? 7 : weekday - 1;
        const startsToday = window.daysOfWeek.includes(weekday) && seconds >= start;
        const startedYesterday = window.daysOfWeek.includes(previousWeekday) && seconds < end;
        if (startsToday || startedYesterday) {
          return {
            window: 'peak',
            multiplier: scaledToString(peakMultiplier),
            matchedWindowCode: window.windowCode,
            holiday: false,
            localDate,
            localTime,
            weekday,
          };
        }
        continue;
      }
      if (!window.daysOfWeek.includes(weekday)) continue;
      if (end > start && seconds >= start && seconds < end) {
        return {
          window: 'peak',
          multiplier: scaledToString(peakMultiplier),
          matchedWindowCode: window.windowCode,
          holiday: false,
          localDate,
          localTime,
          weekday,
        };
      }
    }
  }

  return {
    window: 'off_peak',
    multiplier: scaledToString(offPeakMultiplier),
    matchedWindowCode: null,
    holiday,
    localDate,
    localTime,
    weekday,
  };
}

export type BillingOverrideMode = 'multiplier' | 'markup' | 'unit_price' | 'free';

/** 命中分组资源定价行时的覆盖规则；未命中时使用分组销售倍率。 */
export interface BillingPriceOverride {
  priceMode: BillingOverrideMode;
  multiplier?: string | null;
  markupAmount?: string | null;
  unitPriceOverride?: string | null;
}

export interface BillingQuoteInput {
  /** 官方参考价或定价计划解析后的单价。 */
  baseUnitPrice: string;
  /** 一个计量步包含的数量（如每百万 token = 1000000）。 */
  unitSize?: string;
  quantity: string;
  currencyCode: string;
  groupSaleMultiplier: string;
  override?: BillingPriceOverride | null;
  policy: BillingPolicy;
  occurredAt: Date;
}

export interface BillingQuoteStep {
  code: 'reference' | 'group_override' | 'group_multiplier' | 'window' | 'quantity' | 'free';
  /** 该步之后的单价（free 为 0）。 */
  unitPrice: string;
  /** 该步使用的倍率/加价说明，纯展示。 */
  factor?: string;
}

export interface BillingQuote {
  currencyCode: string;
  occurredAt: string;
  window: BillingWindowResolution;
  baseUnitPrice: string;
  /** 峰谷倍率应用前的价格（分组覆盖/倍率之后）。 */
  groupUnitPrice: string;
  finalUnitPrice: string;
  unitSize: string;
  quantity: string;
  billableQuantity: string;
  total: string;
  overrideMode: BillingOverrideMode | 'sale_multiplier';
  steps: BillingQuoteStep[];
}

/**
 * 计算一次计费的逐层结果。
 *
 * `groupSaleMultiplier` 只在没有命中分组定价行时生效，与后端 `CustomerPriceLayer`
 * 语义一致：分组资源价会**替换**分组倍率，而不是叠加。
 */
export function calculateBillingQuote(input: BillingQuoteInput): BillingQuote {
  const base = scaled(input.baseUnitPrice, '基础单价');
  const unitSize = scaled(input.unitSize?.trim() || '1', '计量单位');
  if (unitSize <= 0n) throw new BillingPolicyError('计量单位必须大于 0');
  const quantity = scaled(input.quantity, '数量');
  const window = resolveBillingWindow(input.policy, input.occurredAt);
  const windowMultiplier = scaled(window.multiplier, '峰谷倍率');

  let groupUnit = 0n;
  let overrideMode: BillingQuote['overrideMode'] = 'sale_multiplier';
  const override = input.override;
  if (!override) {
    groupUnit = multiply(base, scaled(input.groupSaleMultiplier, '分组销售倍率'));
  } else if (override.priceMode === 'free') {
    groupUnit = 0n;
    overrideMode = 'free';
  } else if (override.priceMode === 'unit_price') {
    groupUnit = scaled(override.unitPriceOverride?.trim() || '0', '指定单价');
    overrideMode = 'unit_price';
  } else if (override.priceMode === 'markup') {
    groupUnit = base + scaled(override.markupAmount?.trim() || '0', '加价金额');
    overrideMode = 'markup';
  } else {
    groupUnit = multiply(base, scaled(override.multiplier?.trim() || '1', '定价倍率'));
    overrideMode = 'multiplier';
  }

  const finalUnit = groupUnit === 0n ? 0n : multiply(groupUnit, windowMultiplier);
  const billableQuantity = (quantity * SCALE) / unitSize;
  const total = multiply(finalUnit, billableQuantity);

  const steps: BillingQuoteStep[] = [
    { code: 'reference', unitPrice: scaledToString(base) },
  ];
  if (overrideMode === 'free') {
    steps.push({ code: 'free', unitPrice: '0' });
  } else if (overrideMode === 'sale_multiplier') {
    steps.push({ code: 'group_multiplier', unitPrice: scaledToString(groupUnit), factor: input.groupSaleMultiplier });
  } else {
    steps.push({ code: 'group_override', unitPrice: scaledToString(groupUnit), factor: overrideMode });
  }
  if (overrideMode !== 'free') {
    steps.push({ code: 'window', unitPrice: scaledToString(finalUnit), factor: window.multiplier });
  }
  steps.push({ code: 'quantity', unitPrice: scaledToString(finalUnit), factor: `${formatBillingAmount(scaledToString(quantity))} / ${formatBillingAmount(scaledToString(unitSize))}` });

  return {
    currencyCode: input.currencyCode,
    occurredAt: input.occurredAt.toISOString(),
    window,
    baseUnitPrice: scaledToString(base),
    groupUnitPrice: scaledToString(groupUnit),
    finalUnitPrice: scaledToString(finalUnit),
    unitSize: scaledToString(unitSize),
    quantity: scaledToString(quantity),
    billableQuantity: scaledToString(billableQuantity),
    total: scaledToString(total),
    overrideMode,
    steps,
  };
}

export interface BillingScenarioRow {
  key: 'uniform_peak' | 'time_window';
  window: BillingWindowKey;
  matchedWindowCode: string | null;
  multiplier: string;
  unitPrice: string;
  total: string;
}

export interface BillingComparisonInput extends BillingQuoteInput {
  /** 统一高峰口径使用的基础单价（通常是峰时官方费率）；缺省沿用 baseUnitPrice。 */
  uniformBaseUnitPrice?: string;
  /** 峰谷自由口径使用的基础单价（当前时段的官方费率）；缺省沿用 baseUnitPrice。 */
  windowBaseUnitPrice?: string;
}

/**
 * 同一笔用量在两种倍率方式下的对比：统一高峰 vs 峰谷自由（按给定时刻）。
 * 两种口径可能锚定不同的官方峰/谷费率，因此允许分别传入基础单价；
 * 计费测试用它直接说明“两种口径差多少钱”。
 */
export function compareBillingScenarios(input: BillingComparisonInput): BillingScenarioRow[] {
  const uniformPolicy: BillingPolicy = { ...input.policy, mode: 'uniform_peak' };
  const windowPolicy: BillingPolicy = { ...input.policy, mode: 'time_window' };
  const uniformBase = input.uniformBaseUnitPrice ?? input.baseUnitPrice;
  const windowBase = input.windowBaseUnitPrice ?? input.baseUnitPrice;
  return [
    scenarioRow('uniform_peak', calculateBillingQuote({ ...input, baseUnitPrice: uniformBase, policy: uniformPolicy })),
    scenarioRow('time_window', calculateBillingQuote({ ...input, baseUnitPrice: windowBase, policy: windowPolicy })),
  ];
}

function scenarioRow(key: BillingScenarioRow['key'], quote: BillingQuote): BillingScenarioRow {
  return {
    key,
    window: quote.window.window,
    matchedWindowCode: quote.window.matchedWindowCode,
    multiplier: quote.window.multiplier,
    unitPrice: quote.finalUnitPrice,
    total: quote.total,
  };
}

/** 把峰谷时段解释成中文标签，供列表/弹窗复用。 */
export function billingWindowLabel(resolution: Pick<BillingWindowResolution, 'window' | 'holiday' | 'localTime'>): string {
  if (resolution.holiday) return '法定节假日（空闲价）';
  return resolution.window === 'peak' ? `高峰时段 ${resolution.localTime}` : `空闲时段 ${resolution.localTime}`;
}

/** 高峰窗口的紧凑展示，例如 "09:00-12:00、14:00-18:00"。 */
export function billingPolicyWindowSummary(policy: BillingPolicy): string {
  return policy.peakWindows
    .map((window) => `${window.startTime.slice(0, 5)}-${window.endTime.slice(0, 5)}`)
    .join('、');
}
