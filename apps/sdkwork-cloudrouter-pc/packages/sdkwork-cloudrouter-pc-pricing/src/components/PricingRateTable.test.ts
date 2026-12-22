import { describe, expect, it } from 'vitest';
import type { OfficialPricingRate } from '../types/pricing';
import { groupRatesByRegionAndVariant } from '../types/pricingVariant';
import {
  aggregateModelCardAttributes,
  formatCompactTokens,
  formatDecimal,
  formatPricingFormulaSummary,
  formatPricingTierRange,
  formatUnitSize,
  isPricingFormula,
} from './PricingRateTable';

function rate(overrides: Partial<OfficialPricingRate> = {}): OfficialPricingRate {
  return {
    regionCode: 'global',
    rateCode: 'r1',
    rateVariant: 'standard',
    schedule: null,
    tiers: [],
    billability: 'chargeable',
    effectiveFrom: '2026-01-01T00:00:00Z',
    sourceUrl: 'https://example.com/pricing',
    productCode: 'gpt-5',
    catalogKey: 'openai/gpt-5',
    ...overrides,
  } as OfficialPricingRate;
}

const peakSchedule = {
  timeZone: 'Asia/Shanghai',
  weeklyWindows: [
    { windowCode: 'peak_weekday_morning', daysOfWeek: [1, 2, 3, 4, 5], startTime: '09:00:00', endTime: '12:00:00', endDayOffset: 0, holidayOnly: false },
  ],
  includeDates: [],
  excludeDates: [],
  holidayDates: [],
} as OfficialPricingRate['schedule'];

describe('pricing presentation helpers', () => {
  it('preserves decimal precision while removing display-only trailing zeros', () => {
    expect(formatDecimal('0.000001000000')).toBe('0.000001');
    expect(formatDecimal('1000000.000000')).toBe('1000000');
  });

  it('compacts token counts into readable magnitudes', () => {
    expect(formatCompactTokens('200000')).toBe('200K');
    expect(formatCompactTokens('64000')).toBe('64K');
    expect(formatCompactTokens('1000000')).toBe('1M');
    expect(formatCompactTokens('1500000')).toBe('1.5M');
    expect(formatCompactTokens('999')).toBe('999');
  });

  it('formats unit sizes with locale-aware compact notation', () => {
    expect(formatUnitSize('1000000', 'en-US')).toBe('1M');
    expect(formatUnitSize('1000000', 'zh-CN')).toBe('100万');
    expect(formatUnitSize('1000', 'en-US')).toBe('1K');
    expect(formatUnitSize('0.001', 'zh-CN')).toBe('0.001');
  });

  it('only accepts structured pricing formulas', () => {
    expect(isPricingFormula({ formulaCode: 'duration', terms: [] })).toBe(true);
    expect(isPricingFormula(null)).toBe(false);
  });
});

describe('model card region/variant grouping', () => {
  it('groups every rate by region then variant, standard first and peak before off-peak', () => {
    const grouped = groupRatesByRegionAndVariant([
      rate({ rateCode: 'offpeak', rateVariant: 'time_window', schedule: {
        ...(peakSchedule as object),
        weeklyWindows: [{ ...(peakSchedule!.weeklyWindows[0]), windowCode: 'off_peak_night' }],
      } as OfficialPricingRate['schedule'] }),
      rate({ rateCode: 'peak', rateVariant: 'time_window', schedule: peakSchedule }),
      rate({ rateCode: 'standard' }),
      rate({ rateCode: 'cn-standard', regionCode: 'cn' }),
      rate({ rateCode: 'cn-peak', regionCode: 'cn', rateVariant: 'time_window', schedule: peakSchedule }),
    ]);
    expect(grouped.map(([region]) => region)).toEqual(['global', 'cn']);
    expect(grouped[0][1].map((group) => group.variant)).toEqual(['standard', 'peak', 'off_peak']);
    expect(grouped[0][1].flatMap((group) => group.rates.map((entry) => entry.rateCode))).toEqual([
      'standard',
      'peak',
      'offpeak',
    ]);
    expect(grouped[1][1].map((group) => group.variant)).toEqual(['standard', 'peak']);
    // No rate is dropped: every input row appears exactly once.
    expect(grouped.flatMap(([, groups]) => groups.flatMap((group) => group.rates))).toHaveLength(5);
  });

  it('formats tier ranges and formula summaries for full price display', () => {
    expect(formatPricingTierRange({
      tierCode: 'tier-1',
      lowerBound: '0',
      upperBound: '1000000',
      unitPrice: '1',
      unitSize: '1000000',
      currencyCode: 'USD',
      flatAmount: '0',
    })).toBe('tier-1 0–1000000');
    expect(formatPricingTierRange({
      tierCode: 'tier-2',
      lowerBound: '1000000',
      upperBound: null,
      unitPrice: '0.5',
      unitSize: '1000000',
      currencyCode: 'USD',
      flatAmount: '2.50',
    })).toBe('tier-2 1000000–∞ + 2.5');
    expect(formatPricingFormulaSummary({
      formulaCode: 'duration',
      formulaVersion: '1',
      quantityCoefficient: '1',
      constantUnits: '0',
      minimumUnits: '1',
      maximumUnits: null,
      terms: [{ termCode: 'seconds', coefficient: '2', dimensionCode: 'duration_seconds' }],
    })).toContain('duration');
    expect(formatPricingFormulaSummary({
      formulaCode: 'duration',
      formulaVersion: '1',
      quantityCoefficient: '1',
      constantUnits: '0',
      terms: [{ termCode: 'seconds', coefficient: '2.0', dimensionCode: 'duration_seconds' }],
    })).toBe('duration · seconds 2@duration_seconds');
  });
});

describe('aggregateModelCardAttributes', () => {
  it('unions attributes across all rate rows instead of reading only the first row', () => {
    const attributes = aggregateModelCardAttributes([
      rate({
        inputModalities: ['text'],
        outputModalities: ['text'],
        contextTokens: '128000',
        supportsStreaming: true,
        usageScopes: ['chat'],
      }),
      rate({
        rateCode: 'r2',
        regionCode: 'cn',
        inputModalities: ['text', 'image'],
        outputModalities: ['image'],
        contextTokens: '256000',
        maxOutputTokens: '64000',
        supportsTools: true,
        billability: 'free',
        effectiveFrom: '2026-02-01T00:00:00Z',
        sourceUrl: 'https://example.com/cn-pricing',
        productCode: 'gpt-5-cn',
      }),
    ]);
    expect(attributes.inputModalities).toEqual(['text', 'image']);
    expect(attributes.outputModalities).toEqual(['text', 'image']);
    expect(attributes.contextTokens).toEqual(['128000', '256000']);
    expect(attributes.maxOutputTokens).toEqual(['64000']);
    expect(attributes.supportsStreaming).toBe(true);
    expect(attributes.supportsTools).toBe(true);
    expect(attributes.supportsJsonSchema).toBe(false);
    expect(attributes.billabilities).toEqual(['chargeable', 'free']);
    expect(attributes.effectiveFroms).toEqual(['2026-01-01T00:00:00Z', '2026-02-01T00:00:00Z']);
    expect(attributes.sourceUrls).toEqual(['https://example.com/pricing', 'https://example.com/cn-pricing']);
    expect(attributes.catalogKeys).toEqual(['openai/gpt-5']);
    expect(attributes.productCodes).toEqual(['gpt-5', 'gpt-5-cn']);
  });

  it('returns empty attributes for a model without capability data', () => {
    const attributes = aggregateModelCardAttributes([rate()]);
    expect(attributes.inputModalities).toEqual([]);
    expect(attributes.contextTokens).toEqual([]);
    expect(attributes.supportsStreaming).toBe(false);
  });
});
