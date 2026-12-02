import { describe, expect, it } from 'vitest';
import { convertCashToPoints, multiplyDecimalUnits, pointsRatePerUnit } from './tokenBankPoints';

const settings = {
  baseCurrencyCode: 'CNY',
  basePointsPerCny: '10',
  currencyToCnyRates: { CNY: '1', USD: '7.5' },
};

describe('pointsRatePerUnit', () => {
  it('uses the base rate for the base currency and folds the FX rate for others', () => {
    expect(pointsRatePerUnit(settings, 'CNY')).toBe('10');
    expect(pointsRatePerUnit(settings, 'usd')).toBe('75');
    expect(multiplyDecimalUnits('10', '7.5')).toBe('75');
  });

  it('returns null when the currency rate or base rate is missing or invalid', () => {
    expect(pointsRatePerUnit(settings, 'EUR')).toBeNull();
    expect(pointsRatePerUnit({ ...settings, basePointsPerCny: '0' }, 'CNY')).toBeNull();
    expect(pointsRatePerUnit({ ...settings, basePointsPerCny: 'abc' }, 'CNY')).toBeNull();
    expect(pointsRatePerUnit({ ...settings, currencyToCnyRates: { CNY: '1', USD: '0' } }, 'USD')).toBeNull();
  });
});

describe('convertCashToPoints', () => {
  it('converts a base-currency amount into micro-points', () => {
    expect(convertCashToPoints('1.2', settings, 'CNY')).toEqual({
      ratePerUnit: '10',
      microPoints: '12000000',
    });
  });

  it('converts a foreign-currency amount through the FX rate', () => {
    expect(convertCashToPoints('1', settings, 'USD')).toEqual({
      ratePerUnit: '75',
      microPoints: '75000000',
    });
    expect(convertCashToPoints('0.333', settings, 'USD')?.microPoints).toBe('24975000');
  });

  it('returns null instead of inventing zero when the rate is unconfigured', () => {
    expect(convertCashToPoints('1', settings, 'EUR')).toBeNull();
    expect(convertCashToPoints('1', null, 'CNY')).toBeNull();
  });
});
