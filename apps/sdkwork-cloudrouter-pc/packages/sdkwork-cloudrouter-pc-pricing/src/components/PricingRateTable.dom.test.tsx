// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OfficialPricingRate } from '../types/pricing';
import type { PricingGroupOption } from '../types/pricingGroup';
import type { PricingSchedule } from '../types/pricingVariant';

vi.mock('react-i18next', async () => {
  const { pricingMessages } = await import('../i18n');
  const dictionary: Record<string, string> = pricingMessages.en;
  const translate = (key: string, options?: Record<string, unknown>) => {
    const template = dictionary[key] ?? key;
    return template.replace(/\{\{(\w+)\}\}/gu, (match, name: string) =>
      options && options[name] !== undefined ? String(options[name]) : match,
    );
  };
  return {
    useTranslation: () => ({ t: translate, i18n: { language: 'en-US' } }),
  };
});

const { PricingRateTable } = await import('./PricingRateTable');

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

function rate(overrides: Partial<OfficialPricingRate> = {}): OfficialPricingRate {
  return {
    rateCode: 'r1',
    vendorCode: 'deepseek',
    resourceCode: 'deepseek-v4-pro',
    productDisplayName: 'DeepSeek chat',
    productCode: 'deepseek-v4-pro',
    providerCode: 'deepseek',
    regionCode: 'global',
    currencyCode: 'USD',
    meterCode: 'llm_input_token',
    meterDisplayName: 'LLM input tokens',
    operationCode: 'inference.generate',
    operationDisplayName: 'inference generate',
    unitCode: 'token',
    unitSize: '1000000',
    unitPrice: '1.32',
    billability: 'chargeable',
    chargeTiming: 'successful_result',
    calculationMode: 'per_unit',
    quantityKind: 'token',
    tiers: [],
    conditions: [],
    groupCodes: ['all', 'llm'],
    catalogKey: 'deepseek/deepseek-v4-pro',
    effectiveFrom: '2026-01-01T00:00:00Z',
    sourceUrl: 'https://example.com/pricing',
    rateVariant: 'standard',
    schedule: null,
    ...overrides,
  } as OfficialPricingRate;
}

const rates: OfficialPricingRate[] = [
  rate({ rateCode: 'global-peak-input', rateVariant: 'time_window', schedule: peakSchedule }),
  rate({ rateCode: 'global-peak-output', meterCode: 'llm_output_token', unitPrice: '3.96', rateVariant: 'time_window', schedule: peakSchedule }),
  rate({ rateCode: 'global-offpeak-input', unitPrice: '0.66', rateVariant: 'time_window', schedule: offPeakSchedule }),
  rate({ rateCode: 'cn-peak-input', regionCode: 'cn', unitPrice: '0.88', rateVariant: 'time_window', schedule: peakSchedule }),
  rate({ rateCode: 'cn-offpeak-input', regionCode: 'cn', unitPrice: '0.44', rateVariant: 'time_window', schedule: offPeakSchedule }),
];

const servingGroup: PricingGroupOption = {
  code: 'group-a',
  name: 'Group A',
  tags: [],
  saleMultiplier: '0.8',
  vendorCode: '',
  modalities: [],
  supportedVendors: [],
  supportedModels: {},
};

function renderTable() {
  return render(
    <PricingRateTable
      items={rates}
      selectedKeys={new Set<string>()}
      onToggleSelection={() => {}}
      groupsByModel={new Map([['deepseek:deepseek-v4-pro', [servingGroup]]])}
    />,
  );
}

function pressed(name: RegExp): string | null {
  return screen.getByRole('button', { name }).getAttribute('aria-pressed');
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('pricing model card multi-spec tags', () => {
  it('shows region and time-period tags, defaulting to the active period', () => {
    // Monday 10:00 in Asia/Shanghai is inside the peak window.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-21T02:00:00Z'));
    renderTable();

    expect(screen.getByRole('group', { name: 'Region' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Time period' })).toBeTruthy();
    expect(pressed(/^Global/)).toBe('true');
    expect(pressed(/^China \(Mainland\)/)).toBe('false');
    expect(pressed(/Peak hours/)).toBe('true');
    expect(pressed(/Off-peak hours/)).toBe('false');

    // Only the selected (global, peak) combination is expanded.
    expect(screen.getByText('1.32')).toBeTruthy();
    expect(screen.getByText('1.056')).toBeTruthy();
    expect(screen.queryByText('0.66')).toBeNull();
    expect(screen.queryByText('0.88')).toBeNull();

    const schedule = screen.getByText('Schedule rules').closest('details');
    expect(schedule?.open).toBe(false);
  });

  it('switches the visible price rows when region and time-period tags are selected', () => {
    // Monday 20:00 in Asia/Shanghai is inside the off-peak window.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-21T12:00:00Z'));
    renderTable();

    expect(pressed(/Off-peak hours/)).toBe('true');
    expect(screen.getByText('0.66')).toBeTruthy();
    expect(screen.queryByText('1.32')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /^China \(Mainland\)/ }));
    expect(pressed(/^China \(Mainland\)/)).toBe('true');
    // The chosen time period is kept when the new region supports it.
    expect(pressed(/Off-peak hours/)).toBe('true');
    expect(screen.getByText('0.44')).toBeTruthy();
    expect(screen.queryByText('0.66')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Peak hours/ }));
    expect(pressed(/Peak hours/)).toBe('true');
    expect(screen.getByText('0.88')).toBeTruthy();
    expect(screen.queryByText('0.44')).toBeNull();
  });

  it('localizes the official group subtitle and the catalog operation label', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-21T02:00:00Z'));
    renderTable();

    expect(screen.getByText('Default')).toBeTruthy();
    expect(screen.queryByText('default')).toBeNull();
    expect(screen.getAllByText(/Inference generate · USD \/ 1M tokens/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/inference generate · USD/)).toBeNull();
  });
});
