import { describe, expect, it } from 'vitest';
import type { OfficialPricingRate } from './pricing';
import { groupRatesByRegionAndVariant, type PricingSchedule } from './pricingVariant';
import {
  pricingSkuRates,
  pricingSkuVariantIsActiveAt,
  resolvePricingSkuSelection,
} from './pricingSku';

const peakSchedule: PricingSchedule = {
  timeZone: 'Asia/Shanghai',
  weeklyWindows: [
    { windowCode: 'peak_weekday_morning', daysOfWeek: [1, 2, 3, 4, 5], startTime: '09:00:00', endTime: '12:00:00', endDayOffset: 0, holidayOnly: false },
  ],
  includeDates: [],
  excludeDates: [],
  holidayDates: [],
};
const offPeakSchedule: PricingSchedule = {
  timeZone: 'Asia/Shanghai',
  weeklyWindows: [
    { windowCode: 'off_peak_weekday_night', daysOfWeek: [1, 2, 3, 4, 5], startTime: '18:00:00', endTime: '23:59:59', endDayOffset: 0, holidayOnly: false },
  ],
  includeDates: [],
  excludeDates: [],
  holidayDates: [],
};

function rate(code: string, overrides: Partial<OfficialPricingRate> = {}): OfficialPricingRate {
  return {
    rateCode: code,
    regionCode: 'global',
    rateVariant: 'standard',
    schedule: null,
    tiers: [],
    ...overrides,
  } as OfficialPricingRate;
}

// 2026-12-21 is a Monday in Asia/Shanghai.
const monday10am = Date.parse('2026-12-21T02:00:00Z');
const monday1pm = Date.parse('2026-12-21T05:00:00Z');
const monday8pm = Date.parse('2026-12-21T12:00:00Z');

describe('pricing sku selection', () => {
  const rates = [
    rate('global-peak-output', { rateVariant: 'time_window', schedule: peakSchedule }),
    rate('global-peak-input', { rateVariant: 'time_window', schedule: peakSchedule }),
    rate('global-offpeak-output', { rateVariant: 'time_window', schedule: offPeakSchedule }),
    rate('cn-peak-output', { regionCode: 'cn', rateVariant: 'time_window', schedule: peakSchedule }),
  ];

  it('defaults to the first region and the time period active now', () => {
    expect(resolvePricingSkuSelection(rates, {}, monday10am)).toEqual({ regionCode: 'global', variant: 'peak' });
    expect(resolvePricingSkuSelection(rates, {}, monday8pm)).toEqual({ regionCode: 'global', variant: 'off_peak' });
  });

  it('falls back to the first time period when none is active', () => {
    expect(resolvePricingSkuSelection(rates, {}, monday1pm)).toEqual({ regionCode: 'global', variant: 'peak' });
  });

  it('keeps a requested region/variant when available and falls back when not', () => {
    expect(resolvePricingSkuSelection(rates, { regionCode: 'cn' }, monday8pm)).toEqual({
      regionCode: 'cn',
      variant: 'peak',
    });
    expect(resolvePricingSkuSelection(rates, { regionCode: 'cn', variant: 'peak' }, monday8pm)).toEqual({
      regionCode: 'cn',
      variant: 'peak',
    });
    expect(resolvePricingSkuSelection(rates, { regionCode: 'cn', variant: 'off_peak' }, monday8pm)).toEqual({
      regionCode: 'cn',
      variant: 'peak',
    });
    expect(resolvePricingSkuSelection(rates, { regionCode: 'mars', variant: 'peak' }, monday8pm)).toEqual({
      regionCode: 'global',
      variant: 'peak',
    });
  });

  it('returns only the rates of the selected combination', () => {
    expect(pricingSkuRates(rates, { regionCode: 'global', variant: 'peak' }).map((entry) => entry.rateCode)).toEqual([
      'global-peak-output',
      'global-peak-input',
    ]);
    expect(pricingSkuRates(rates, { regionCode: 'cn', variant: 'peak' }).map((entry) => entry.rateCode)).toEqual([
      'cn-peak-output',
    ]);
    expect(pricingSkuRates(rates, { regionCode: 'global', variant: 'standard' })).toEqual([]);
  });

  it('keeps every rate reachable through its region/time tags', () => {
    const reachable = groupRatesByRegionAndVariant(rates).flatMap(([regionCode, variantGroups]) =>
      variantGroups.flatMap(({ variant }) =>
        pricingSkuRates(rates, { regionCode, variant }).map((entry) => entry.rateCode),
      ),
    );
    expect(reachable.sort()).toEqual(rates.map((entry) => entry.rateCode).sort());
  });

  it('only marks the combination whose time window is active', () => {
    expect(pricingSkuVariantIsActiveAt(rates, { regionCode: 'global', variant: 'peak' }, monday10am)).toBe(true);
    expect(pricingSkuVariantIsActiveAt(rates, { regionCode: 'global', variant: 'off_peak' }, monday10am)).toBe(false);
    expect(pricingSkuVariantIsActiveAt(rates, { regionCode: 'global', variant: 'off_peak' }, monday8pm)).toBe(true);
    expect(pricingSkuVariantIsActiveAt(rates, { regionCode: 'global', variant: 'peak' }, monday8pm)).toBe(false);
  });

  it('returns null when there are no rates to select from', () => {
    expect(resolvePricingSkuSelection([])).toBeNull();
  });
});
