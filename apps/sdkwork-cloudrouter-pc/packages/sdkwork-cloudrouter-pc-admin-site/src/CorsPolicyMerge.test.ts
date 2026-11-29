import { describe, expect, it } from 'vitest';
import {
  flagToToggle,
  mergeCorsLayers,
  toLayerPayload,
  toggleToFlag,
  validateCorsOrigin,
} from './CorsPolicyMerge';

describe('validateCorsOrigin', () => {
  it('accepts exact origins and both host wildcard depths', () => {
    expect(validateCorsOrigin('https://mall.sdkwork.com')).toBeNull();
    expect(validateCorsOrigin('https://mall.sdkwork.com:8443')).toBeNull();
    expect(validateCorsOrigin('https://*.sdkwork.com')).toBeNull();
    expect(validateCorsOrigin('https://**.birdcoder.com')).toBeNull();
    // Registered desktop/mini-program schemes are inherited from deployment
    // configuration; the console never types one into an editable layer.
    expect(validateCorsOrigin('app://dsh')).toBe('bad-scheme');
  });

  it('rejects the shapes the server rejects', () => {
    expect(validateCorsOrigin('')).toBe('empty');
    expect(validateCorsOrigin('*')).toBe('bad-wildcard');
    expect(validateCorsOrigin('https://**.com')).toBe('bad-wildcard');
    expect(validateCorsOrigin('https://evil.example.com/path')).toBe('path');
    expect(validateCorsOrigin('https://user@evil.example.com')).toBe('credentials');
    expect(validateCorsOrigin('javascript:alert(1)')).toBe('bad-scheme');
    expect(validateCorsOrigin('https://exa mple.com')).toBe('not-a-url');
  });
});

describe('mergeCorsLayers', () => {
  it('unions deployment, defaults and override in that order', () => {
    const preview = mergeCorsLayers({
      deployment: { allowedOrigins: ['https://console.example.com'] },
      defaults: { allowedOrigins: ['https://policy.example.com'] },
      environmentOverride: { allowedOrigins: ['https://staging.example.com'] },
    });
    expect(preview.origins).toEqual([
      'https://console.example.com',
      'https://policy.example.com',
      'https://staging.example.com',
    ]);
    expect(preview.entries.map((entry) => entry.source)).toEqual([
      'deployment',
      'policyDefault',
      'environment',
    ]);
  });

  it('lets the override flags win and inherits otherwise', () => {
    const inherited = mergeCorsLayers({
      deployment: { allowAllOrigins: false, allowCredentials: true, allowedOrigins: [] },
      defaults: { allowCredentials: false, allowedOrigins: [] },
      environmentOverride: { allowedOrigins: [] },
    });
    expect(inherited.allowCredentials).toBe(false);
    const overridden = mergeCorsLayers({
      deployment: { allowedOrigins: [] },
      defaults: { allowCredentials: false, allowAllOrigins: false, allowedOrigins: [] },
      environmentOverride: { allowCredentials: true, allowAllOrigins: true, allowedOrigins: [] },
    });
    expect(overridden.allowCredentials).toBe(true);
    expect(overridden.allowAllOrigins).toBe(true);
  });

  it('de-duplicates origins case-insensitively', () => {
    const preview = mergeCorsLayers({
      deployment: { allowedOrigins: ['https://Mall.Example.com'] },
      defaults: { allowedOrigins: ['https://mall.example.com'] },
      environmentOverride: { allowedOrigins: ['https://MALL.example.com'] },
    });
    expect(preview.origins).toEqual(['https://Mall.Example.com']);
  });
});

describe('tri-state inheritance', () => {
  it('maps between editor toggles and wire flags', () => {
    expect(toggleToFlag('inherit')).toBeUndefined();
    expect(toggleToFlag('on')).toBe(true);
    expect(toggleToFlag('off')).toBe(false);
    expect(flagToToggle(undefined)).toBe('inherit');
    expect(flagToToggle(true)).toBe('on');
    expect(flagToToggle(false)).toBe('off');
  });

  it('omits inherited flags from the payload', () => {
    expect(toLayerPayload(['https://a.example.com'])).toEqual({
      allowedOrigins: ['https://a.example.com'],
    });
    expect(toLayerPayload([], true, false)).toEqual({
      allowAllOrigins: true,
      allowCredentials: false,
      allowedOrigins: [],
    });
  });
});
