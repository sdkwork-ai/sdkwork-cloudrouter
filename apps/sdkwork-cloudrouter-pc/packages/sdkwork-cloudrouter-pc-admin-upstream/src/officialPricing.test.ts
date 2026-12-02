import { describe, expect, it } from 'vitest';
import type { OfficialPricingRateItem } from './upstreamService';
import {
  buildOfficialModelOptions,
  classifyOfficialRateVariant,
  groupPriceMatches,
  selectOfficialRate,
} from './officialPricing';

function rate(patch: Partial<OfficialPricingRateItem> & { catalogKey?: string; meterCode?: string; regionCode?: string; unitPrice?: string }): OfficialPricingRateItem {
  return {
    rateCode: `${patch.catalogKey ?? 'gpt-5'}-${patch.meterCode ?? 'llm_input_token'}-${patch.rateVariant ?? 'standard'}-${patch.unitPrice ?? '2'}`,
    catalogKey: 'gpt-5',
    productDisplayName: 'GPT-5',
    resourceType: 'model',
    resourceCode: 'gpt-5',
    vendorCode: 'openai',
    meterCode: 'llm_input_token',
    meterDisplayName: '输入 Token',
    regionCode: 'cn',
    currencyCode: 'CNY',
    unitCode: 'token',
    unitSize: '1000000',
    unitPrice: '2',
    rateVariant: 'standard',
    schedule: null,
    ...patch,
  } as unknown as OfficialPricingRateItem;
}

const peakSchedule = {
  timeZone: 'Asia/Shanghai',
  weeklyWindows: [{ windowCode: 'peak_weekday_morning', daysOfWeek: [1, 2, 3, 4, 5], startTime: '09:00:00', endTime: '12:00:00', endDayOffset: 0 as const, holidayOnly: false }],
  includeDates: [],
  excludeDates: [],
  holidayDates: [],
};
const offPeakSchedule = {
  timeZone: 'Asia/Shanghai',
  weeklyWindows: [{ windowCode: 'off_peak_weekend', daysOfWeek: [6, 7], startTime: '00:00:00', endTime: '23:59:59', endDayOffset: 0 as const, holidayOnly: false }],
  includeDates: [],
  excludeDates: [],
  holidayDates: [],
};

describe('classifyOfficialRateVariant', () => {
  it('classifies standard, peak, off-peak, batch, and unclassified windows', () => {
    expect(classifyOfficialRateVariant(rate({ rateVariant: 'standard', schedule: null }))).toBe('standard');
    expect(classifyOfficialRateVariant(rate({ rateVariant: 'time_window', schedule: peakSchedule }))).toBe('peak');
    expect(classifyOfficialRateVariant(rate({ rateVariant: 'time_window', schedule: offPeakSchedule }))).toBe('off_peak');
    expect(classifyOfficialRateVariant(rate({ rateVariant: 'batch', schedule: null }))).toBe('batch');
    expect(classifyOfficialRateVariant(rate({
      rateVariant: 'time_window',
      schedule: { ...peakSchedule, weeklyWindows: [{ ...peakSchedule.weeklyWindows[0], windowCode: 'lunch' }] },
    }))).toBe('time_window');
  });
});

describe('buildOfficialModelOptions', () => {
  it('merges peak/off-peak rows into one meter option while keeping rate codes', () => {
    const options = buildOfficialModelOptions([
      rate({ unitPrice: '2' }),
      rate({ rateVariant: 'time_window', schedule: peakSchedule, unitPrice: '4' }),
      rate({ rateVariant: 'time_window', schedule: offPeakSchedule, unitPrice: '1' }),
      rate({ catalogKey: 'claude', productDisplayName: 'Claude', vendorCode: 'anthropic', unitPrice: '3' }),
    ]);
    expect(options.map((option) => option.catalogKey).sort()).toEqual(['claude', 'gpt-5']);
    const gpt5 = options.find((option) => option.catalogKey === 'gpt-5');
    expect(gpt5?.meters).toHaveLength(1);
    expect(gpt5?.meters[0]).toMatchObject({
      standardUnitPrice: '2',
      peakUnitPrice: '4',
      offPeakUnitPrice: '1',
    });
    expect(gpt5?.meters[0].rateCodes).toEqual({
      standard: 'gpt-5-llm_input_token-standard-2',
      peak: 'gpt-5-llm_input_token-time_window-4',
      offPeak: 'gpt-5-llm_input_token-time_window-1',
    });
  });

  it('filters by the group supported vendors when present', () => {
    const options = buildOfficialModelOptions([
      rate({ unitPrice: '2' }),
      rate({ catalogKey: 'claude', vendorCode: 'anthropic', unitPrice: '3' }),
    ], ['openai']);
    expect(options.map((option) => option.catalogKey)).toEqual(['gpt-5']);
  });
});

describe('selectOfficialRate', () => {
  const rates = [
    rate({ unitPrice: '2' }),
    rate({ rateVariant: 'time_window', schedule: peakSchedule, unitPrice: '4' }),
    rate({ rateVariant: 'time_window', schedule: offPeakSchedule, unitPrice: '1' }),
  ];

  it('picks the variant matching the requested window and falls back to standard', () => {
    expect(selectOfficialRate(rates, 'gpt-5', 'llm_input_token', 'cn', 'peak')?.unitPrice).toBe('4');
    expect(selectOfficialRate(rates, 'gpt-5', 'llm_input_token', 'cn', 'off_peak')?.unitPrice).toBe('1');
    const standardOnly = [rate({ unitPrice: '2' })];
    expect(selectOfficialRate(standardOnly, 'gpt-5', 'llm_input_token', 'cn', 'peak')?.unitPrice).toBe('2');
    expect(selectOfficialRate(rates, 'missing', 'llm_input_token', 'cn', 'peak')).toBeNull();
  });
});

describe('groupPriceMatches', () => {
  it('treats empty operation/meter/region/provider as wildcards', () => {
    const row = { catalogKey: 'gpt-5', operationCode: '', meterCode: 'llm_input_token', regionCode: '', providerCode: '' };
    expect(groupPriceMatches(row, { catalogKey: 'GPT-5', meterCode: 'llm_input_token', regionCode: 'cn' })).toBe(true);
    expect(groupPriceMatches(row, { catalogKey: 'GPT-5', meterCode: 'llm_output_token', regionCode: 'cn' })).toBe(false);
    expect(groupPriceMatches(
      { ...row, operationCode: 'chat', providerCode: 'openai' },
      { catalogKey: 'gpt-5', operationCode: 'chat', meterCode: 'llm_input_token', regionCode: 'cn', providerCode: 'openai' },
    )).toBe(true);
  });
});
