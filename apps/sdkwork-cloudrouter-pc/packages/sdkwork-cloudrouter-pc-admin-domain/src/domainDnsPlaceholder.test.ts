import { describe, expect, it } from 'vitest';

import {
  DNS_PLACEHOLDER_MX_PRIORITY,
  DNS_PLACEHOLDER_TTL_SECONDS,
  dnsPlaceholderFor,
  dnsPlaceholderValue,
} from './domainDnsPlaceholder';
import {
  DOMAIN_DNS_RECORD_TYPES,
  validateDnsRecordForm,
  type DomainDnsRecordForm,
} from './domainValidation';
import type { DomainDnsRecordType } from './domainTypes';

/** Deterministic source so a failure is reproducible. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function formFor(type: DomainDnsRecordType, placeholder: { recordValue: string; ttlSeconds?: string; priority?: string }): DomainDnsRecordForm {
  return {
    recordType: type,
    host: '@',
    // Every other field is left blank on purpose: the placeholder alone must be
    // enough to make the form valid, which is what the button promises.
    recordValue: placeholder.recordValue,
    ttlSeconds: placeholder.ttlSeconds ?? '',
    priority: placeholder.priority ?? '',
    recordLine: '',
  };
}

describe('dnsPlaceholderFor', () => {
  it.each(DOMAIN_DNS_RECORD_TYPES)('fills %s with a value the form validator accepts', (type) => {
    const placeholder = dnsPlaceholderFor(type, 'example.com', seeded(7));
    expect(placeholder.recordValue.trim().length).toBeGreaterThan(0);
    expect(placeholder.ttlSeconds).toBe(DNS_PLACEHOLDER_TTL_SECONDS);
    expect(validateDnsRecordForm(formFor(type, placeholder))).toEqual({});
  });

  it('only sets a priority for MX, because the validator rejects it elsewhere', () => {
    for (const type of DOMAIN_DNS_RECORD_TYPES) {
      const placeholder = dnsPlaceholderFor(type, 'example.com', seeded(11));
      if (type === 'MX') {
        expect(placeholder.priority).toBe(DNS_PLACEHOLDER_MX_PRIORITY);
      } else {
        expect(placeholder.priority).toBeUndefined();
      }
    }
  });

  it('uses IPv4 documentation ranges across repeats', () => {
    const random = seeded(23);
    const seen = new Set<string>();
    for (let index = 0; index < 60; index += 1) {
      const value = dnsPlaceholderValue('A', 'example.com', random);
      expect(value).toMatch(/^(203\.0\.113|198\.51\.100|192\.0\.2)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/);
      seen.add(value);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('keeps IPv6 inside 2001:db8::/32', () => {
    const random = seeded(31);
    for (let index = 0; index < 20; index += 1) {
      expect(dnsPlaceholderValue('AAAA', 'example.com', random)).toMatch(/^2001:db8::[0-9a-f]{1,2}:[0-9a-f]{1,2}$/);
    }
  });

  it('anchors hostname placeholders to the zone apex', () => {
    expect(dnsPlaceholderValue('CNAME', 'Acme.Example.com.', seeded(3))).toBe('app.acme.example.com');
    expect(dnsPlaceholderValue('MX', 'acme.example.com', seeded(3))).toBe('mail.acme.example.com');
    expect(dnsPlaceholderValue('NS', 'acme.example.com', seeded(3))).toBe('ns1.acme.example.com');
  });

  it('falls back to example.com when the zone apex is not known yet', () => {
    expect(dnsPlaceholderValue('CNAME', '', seeded(3))).toBe('app.example.com');
  });

  it('returns a CAA policy in the quoted form the validator enforces', () => {
    const random = seeded(41);
    for (let index = 0; index < 10; index += 1) {
      expect(dnsPlaceholderValue('CAA', 'example.com', random)).toMatch(/^0 issue "[^"\s]+"$/);
    }
  });

  it('returns free-form text for TXT', () => {
    expect(dnsPlaceholderValue('TXT', 'example.com', seeded(5))).toContain('=');
  });
});
