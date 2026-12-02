import { describe, expect, it } from 'vitest';
import {
  BillingPolicyError,
  calculateBillingQuote,
  compareBillingScenarios,
  defaultBillingPolicy,
  formatBillingAmount,
  resolveBillingWindow,
  type BillingPolicy,
} from './billingPolicy';

/** 2026-10-19 是周一；以下时刻以 UTC 书写，北京时间 = UTC+8。 */
const MONDAY_10_00 = new Date('2026-10-19T02:00:00Z');
const MONDAY_13_00 = new Date('2026-10-19T05:00:00Z');
const MONDAY_17_59_59 = new Date('2026-10-19T09:59:59Z');
const MONDAY_18_00 = new Date('2026-10-19T10:00:00Z');
const SUNDAY_10_00 = new Date('2026-10-18T02:00:00Z');

function policy(patch: Partial<BillingPolicy> = {}): BillingPolicy {
  return { ...defaultBillingPolicy(), ...patch };
}

describe('resolveBillingWindow', () => {
  it('matches the weekday morning and afternoon peak windows in Beijing time', () => {
    expect(resolveBillingWindow(policy(), MONDAY_10_00)).toMatchObject({
      window: 'peak',
      matchedWindowCode: 'peak_weekday_morning',
      multiplier: '1',
      localDate: '2026-10-19',
      localTime: '10:00:00',
      weekday: 1,
    });
    expect(resolveBillingWindow(policy(), MONDAY_17_59_59).window).toBe('peak');
    // 18:00 是窗口右开边界，已进入空闲时段。
    expect(resolveBillingWindow(policy(), MONDAY_18_00)).toMatchObject({
      window: 'off_peak',
      matchedWindowCode: null,
      multiplier: '0.5',
      localTime: '18:00:00',
    });
    expect(resolveBillingWindow(policy(), MONDAY_13_00).window).toBe('off_peak');
    expect(resolveBillingWindow(policy(), SUNDAY_10_00).window).toBe('off_peak');
  });

  it('treats statutory holidays as off-peak even inside a weekday window', () => {
    const holiday = new Date('2026-10-01T02:00:00Z'); // 周四 10:00，国庆节
    expect(resolveBillingWindow(policy({ holidayDates: ['2026-10-01'] }), holiday)).toMatchObject({
      window: 'off_peak',
      holiday: true,
      localDate: '2026-10-01',
      multiplier: '0.5',
    });
  });

  it('handles a peak window that crosses midnight', () => {
    const overnight = policy({
      peakWindows: [
        { windowCode: 'night', daysOfWeek: [1], startTime: '22:00:00', endTime: '02:00:00', endDayOffset: 1 },
      ],
    });
    expect(resolveBillingWindow(overnight, new Date('2026-10-19T15:00:00Z')).window).toBe('peak'); // 周一 23:00
    expect(resolveBillingWindow(overnight, new Date('2026-10-19T17:00:00Z')).window).toBe('peak'); // 周二 01:00，窗口从前一天开始
    expect(resolveBillingWindow(overnight, new Date('2026-10-19T19:00:00Z')).window).toBe('off_peak'); // 周二 03:00
  });

  it('uniform_peak applies the peak multiplier at every hour', () => {
    const resolution = resolveBillingWindow(policy({ mode: 'uniform_peak' }), MONDAY_13_00);
    expect(resolution).toMatchObject({ window: 'peak', multiplier: '1', matchedWindowCode: null });
  });

  it('rejects invalid policy values instead of silently billing zero', () => {
    expect(() => resolveBillingWindow(policy({ peakMultiplier: '0' }), MONDAY_10_00)).toThrow(BillingPolicyError);
    expect(() => resolveBillingWindow(policy({ timeZone: 'Not/AZone' }), MONDAY_10_00)).toThrow(BillingPolicyError);
    expect(() => resolveBillingWindow(policy({ mode: 'time_window', peakWindows: [] }), MONDAY_10_00)).not.toThrow();
  });
});

describe('calculateBillingQuote', () => {
  const base = {
    baseUnitPrice: '2',
    unitSize: '1000000',
    quantity: '1000000',
    currencyCode: 'CNY',
    groupSaleMultiplier: '1.5',
    policy: policy(),
    occurredAt: MONDAY_10_00,
  };

  it('applies the group sale multiplier and then the peak window multiplier', () => {
    const quote = calculateBillingQuote(base);
    expect(quote.overrideMode).toBe('sale_multiplier');
    expect(quote.groupUnitPrice).toBe('3');
    expect(quote.finalUnitPrice).toBe('3');
    expect(quote.total).toBe('3');
    expect(quote.steps.map((step) => step.code)).toEqual(['reference', 'group_multiplier', 'window', 'quantity']);
  });

  it('uses the off-peak multiplier outside peak windows', () => {
    const quote = calculateBillingQuote({ ...base, occurredAt: MONDAY_13_00 });
    expect(quote.window.window).toBe('off_peak');
    expect(quote.finalUnitPrice).toBe('1.5');
    expect(quote.total).toBe('1.5');
  });

  it('lets a matching group resource price replace the group sale multiplier', () => {
    const multiplier = calculateBillingQuote({ ...base, override: { priceMode: 'multiplier', multiplier: '0.8' } });
    expect(multiplier.overrideMode).toBe('multiplier');
    expect(multiplier.groupUnitPrice).toBe('1.6');
    expect(multiplier.total).toBe('1.6');

    const markup = calculateBillingQuote({ ...base, override: { priceMode: 'markup', markupAmount: '0.2' } });
    expect(markup.groupUnitPrice).toBe('2.2');

    const unitPrice = calculateBillingQuote({ ...base, override: { priceMode: 'unit_price', unitPriceOverride: '0.5' } });
    expect(unitPrice.finalUnitPrice).toBe('0.5');
    expect(unitPrice.total).toBe('0.5');

    const free = calculateBillingQuote({ ...base, override: { priceMode: 'free' } });
    expect(free.finalUnitPrice).toBe('0');
    expect(free.total).toBe('0');
    expect(free.steps.map((step) => step.code)).toEqual(['reference', 'free', 'quantity']);
  });

  it('divides by the metering unit size before totaling', () => {
    const quote = calculateBillingQuote({ ...base, quantity: '500000' });
    expect(quote.billableQuantity).toBe('0.5');
    expect(quote.total).toBe('1.5');
  });

  it('keeps twelve-digit intermediate precision and 6-digit display rounding', () => {
    const quote = calculateBillingQuote({
      ...base,
      baseUnitPrice: '0.0000003',
      quantity: '1',
      unitSize: '1',
      groupSaleMultiplier: '1',
      policy: policy({ mode: 'uniform_peak' }),
    });
    expect(quote.total).toBe('0.0000003');
    expect(formatBillingAmount(quote.total)).toBe('0');
    expect(formatBillingAmount('1.23456789')).toBe('1.234568');
    expect(formatBillingAmount('1.200000')).toBe('1.2');
  });

  it('compares uniform peak with time-window billing for the same moment', () => {
    const rows = compareBillingScenarios({ ...base, occurredAt: MONDAY_13_00 });
    expect(rows.map((row) => row.key)).toEqual(['uniform_peak', 'time_window']);
    expect(rows.map((row) => row.total)).toEqual(['3', '1.5']);
    expect(rows.map((row) => row.multiplier)).toEqual(['1', '0.5']);
  });

  it('supports custom peak/off-peak multipliers', () => {
    const quote = calculateBillingQuote({
      ...base,
      policy: policy({ peakMultiplier: '1.2', offPeakMultiplier: '0.6' }),
      occurredAt: MONDAY_13_00,
    });
    expect(quote.finalUnitPrice).toBe('1.8');
    expect(quote.total).toBe('1.8');
  });
});
