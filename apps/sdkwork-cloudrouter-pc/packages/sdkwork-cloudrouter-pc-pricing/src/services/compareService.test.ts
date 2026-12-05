import { describe, expect, it } from 'vitest';
import type { OfficialPricingRate } from '../types/pricing';
import { buildCompareModels } from './compareService';

function pricingRate(patch: Partial<OfficialPricingRate>): OfficialPricingRate {
  return {
    rateCode: `${patch.meterCode ?? 'llm_input_token'}-${patch.rateVariant ?? 'standard'}`,
    vendorCode: 'openai',
    resourceCode: 'openai/gpt-5',
    productDisplayName: 'GPT-5',
    productCode: 'gpt-5',
    providerCode: 'openai',
    regionCode: 'cn',
    currencyCode: 'CNY',
    meterCode: 'llm_input_token',
    meterDisplayName: 'LLM input tokens',
    unitCode: 'token',
    unitSize: '1000000',
    unitPrice: '9.000000',
    billability: 'chargeable',
    chargeTiming: 'successful_result',
    calculationMode: 'per_unit',
    quantityKind: 'token',
    tiers: [],
    conditions: [],
    groupCodes: ['llm'],
    effectiveFrom: '2026-01-01',
    sourceUrl: 'https://example.com/pricing',
    ...patch,
  } as OfficialPricingRate;
}

describe('compare model price rows', () => {
  it('keys price rows on the stable meter code, never the localized display name', () => {
    const [model] = buildCompareModels([pricingRate({})]);
    expect(model?.prices).toHaveLength(1);
    expect(model?.prices[0]?.billingMeter).toBe('llm_input_token');
    expect(model?.prices[0]?.meterDisplayName).toBe('LLM input tokens');
  });

  it('does not split one meter into two rows when a sibling rate carries a catalog display name', () => {
    const [model] = buildCompareModels([
      pricingRate({ rateCode: 'a', meterCode: 'llm_input_token', meterDisplayName: 'LLM input tokens' }),
      // Same meter, same region/currency/variant, but no catalog display name.
      pricingRate({ rateCode: 'b', meterCode: 'llm_input_token', meterDisplayName: '' }),
    ]);
    expect(model?.prices).toHaveLength(1);
    expect(model?.prices[0]?.billingMeter).toBe('llm_input_token');
  });

  it('keeps distinct meters and time-window variants as separate rows', () => {
    const [model] = buildCompareModels([
      pricingRate({ rateCode: 'in', meterCode: 'llm_input_token' }),
      pricingRate({ rateCode: 'out', meterCode: 'llm_output_token', unitPrice: '54.000000' }),
      pricingRate({ rateCode: 'peak', meterCode: 'llm_input_token', rateVariant: 'time_window', unitPrice: '15.000000' }),
    ]);
    expect(model?.prices.map((price) => `${price.billingMeter}:${price.variant}`)).toEqual([
      'llm_input_token:standard',
      'llm_output_token:standard',
      'llm_input_token:time_window',
    ]);
  });
});
