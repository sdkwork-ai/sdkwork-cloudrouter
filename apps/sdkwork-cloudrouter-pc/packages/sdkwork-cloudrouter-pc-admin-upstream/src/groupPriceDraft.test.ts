import { describe, expect, it } from 'vitest';
import type { UpstreamAccountGroupResourcePrice } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import {
  emptyGroupPriceDraft,
  groupPriceDraftFrom,
  groupPriceDraftToInput,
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
});
