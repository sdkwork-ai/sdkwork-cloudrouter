import { describe, expect, it } from 'vitest';
import type { UpstreamAccountGroupResourcePrice } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import {
  emptyGroupPriceDraft,
  groupPriceDraftFrom,
  groupPriceDraftToInput,
  normalizeSchedule,
  parseGroupPriceDrafts,
} from './groupPriceDraft';

const price: UpstreamAccountGroupResourcePrice = {
  id: 'price-1',
  uuid: 'price-1',
  accountGroupId: '10',
  accountGroupCodeSnapshot: 'group-a',
  resourceType: 'image',
  catalogKey: 'bfl/flux-2-pro',
  operationCode: 'image_generation',
  meterCode: 'image_result',
  regionCode: 'cn',
  providerCode: '',
  priceMode: 'multiplier',
  multiplier: '0.8',
  markupAmount: '0',
  unitPriceOverride: null,
  currencyCode: 'CNY',
  effectiveFrom: '2026-01-01T00:00:00Z',
  effectiveTo: null,
  status: 1,
};

describe('groupPriceDraft', () => {
  it('preserves the resource type when reading and writing an existing row', () => {
    const draft = groupPriceDraftFrom(price);
    expect(draft.resourceType).toBe('image');
    expect(groupPriceDraftToInput(draft)).toMatchObject({
      id: 'price-1',
      resourceType: 'image',
      catalogKey: 'bfl/flux-2-pro',
      meterCode: 'image_result',
      priceMode: 'multiplier',
      multiplier: '0.8',
    });
  });

  it('creates a model-scoped draft by default and only sends the active price field', () => {
    const draft = emptyGroupPriceDraft({ catalogKey: 'gpt-5', meterCode: 'llm_input_token' });
    expect(draft.resourceType).toBe('model');
    expect(groupPriceDraftToInput(draft)).toMatchObject({
      resourceType: 'model',
      catalogKey: 'gpt-5',
      meterCode: 'llm_input_token',
      priceMode: 'multiplier',
      multiplier: '1',
    });
    const free = groupPriceDraftToInput({ ...draft, priceMode: 'free' });
    expect(free).not.toHaveProperty('multiplier');
    expect(free).not.toHaveProperty('markupAmount');
    expect(free).not.toHaveProperty('unitPriceOverride');
  });

  it('rejects malformed hidden-field payloads instead of persisting a partial price set', () => {
    expect(parseGroupPriceDrafts('not-json')).toEqual([]);
    expect(parseGroupPriceDrafts('{}')).toEqual([]);
    expect(parseGroupPriceDrafts(JSON.stringify([{ catalogKey: 'gpt-5', meterCode: '', priceMode: 'multiplier' }]))).toEqual([]);
    expect(parseGroupPriceDrafts(JSON.stringify([{ catalogKey: 'gpt-5', meterCode: 'llm_input_token', priceMode: 'nope' }]))).toEqual([]);
    const valid = [{ catalogKey: 'gpt-5', meterCode: 'llm_input_token', regionCode: 'cn', priceMode: 'multiplier', multiplier: '1' }];
    expect(parseGroupPriceDrafts(JSON.stringify(valid))).toEqual(valid);
  });

  it('keeps a row that inherits the group schedule free of a billingSchedule field', () => {
    const draft = groupPriceDraftFrom(price);
    expect(draft.billingSchedule).toBeUndefined();
    // 继承状态下不得写出空对象：后端把「缺省」表达为继承，写成空对象等于
    // 覆盖成一份没有时区、没有窗口的排程。
    expect(groupPriceDraftToInput(draft)).not.toHaveProperty('billingSchedule');
  });

  it('round-trips a per-row schedule override unchanged', () => {
    const schedule = {
      timeZone: 'America/Los_Angeles',
      peakWindows: [{
        windowCode: 'peak_pacific',
        daysOfWeek: [1, 2, 3, 4, 5],
        startTime: '09:00:00',
        endTime: '17:00:00',
        endDayOffset: 0 as const,
      }],
      holidayDates: ['2026-11-26'],
    };
    const draft = groupPriceDraftFrom({ ...price, billingSchedule: schedule });
    expect(groupPriceDraftToInput(draft).billingSchedule).toEqual(schedule);
  });

  it('normalizes a stored schedule into the editable shape', () => {
    const normalized = normalizeSchedule({
      timeZone: 'Asia/Shanghai',
      peakWindows: [{
        windowCode: 'overnight',
        daysOfWeek: [5, 1, 3],
        startTime: '22:00:00',
        endTime: '02:00:00',
        endDayOffset: 1,
        holidayOnly: true,
      }],
      holidayDates: ['2026-10-01'],
    });
    // 星期按 ISO 排序，跨零点与「仅节假日」标记都必须保留：丢掉任何一个都会
    // 静默改变计费口径。
    expect(normalized.peakWindows[0].daysOfWeek).toEqual([1, 3, 5]);
    expect(normalized.peakWindows[0].endDayOffset).toBe(1);
    expect(normalized.peakWindows[0].holidayOnly).toBe(true);
    expect(normalized.timeZone).toBe('Asia/Shanghai');
  });
});
