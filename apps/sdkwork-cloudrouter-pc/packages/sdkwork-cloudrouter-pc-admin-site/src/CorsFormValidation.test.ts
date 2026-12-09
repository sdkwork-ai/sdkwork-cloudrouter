import { describe, expect, it } from 'vitest';
import { validateCorsForm, type CorsFormValidationInput } from './CorsFormValidation';

function input(overrides: Partial<CorsFormValidationInput> = {}): CorsFormValidationInput {
  return {
    allowAllOrigins: false,
    productionLike: false,
    origins: ['https://app.example.com'],
    invalidEntries: 0,
    invalidMethods: 0,
    invalidHeaders: 0,
    maxAgeSeconds: undefined,
    ...overrides,
  };
}

describe('validateCorsForm', () => {
  it('accepts a complete form', () => {
    expect(validateCorsForm(input())).toBeNull();
    expect(validateCorsForm(input({ allowAllOrigins: true }))).toBeNull();
    expect(validateCorsForm(input({ maxAgeSeconds: 600 }))).toBeNull();
  });

  it('reports invalid origin entries before anything else', () => {
    expect(validateCorsForm(input({ invalidEntries: 2 }))).toBe('invalidOrigins');
  });

  it('requires at least one origin unless allow-all is on', () => {
    expect(validateCorsForm(input({ origins: [] }))).toBe('originsRequired');
    expect(validateCorsForm(input({ origins: [], allowAllOrigins: true }))).toBeNull();
  });

  it('refuses allow-all in a production-like environment', () => {
    expect(
      validateCorsForm(input({ allowAllOrigins: true, productionLike: true })),
    ).toBe('productionAllowAll');
  });

  it('reports invalid methods and headers', () => {
    expect(validateCorsForm(input({ invalidMethods: 1 }))).toBe('invalidMethods');
    expect(validateCorsForm(input({ invalidHeaders: 1 }))).toBe('invalidHeaders');
  });

  it('reports a non-numeric or out-of-range preflight max-age', () => {
    expect(validateCorsForm(input({ maxAgeSeconds: Number.NaN }))).toBe('invalidMaxAge');
  });

  it('treats an empty max-age as "use the edge default"', () => {
    expect(validateCorsForm(input({ maxAgeSeconds: undefined }))).toBeNull();
  });
});
