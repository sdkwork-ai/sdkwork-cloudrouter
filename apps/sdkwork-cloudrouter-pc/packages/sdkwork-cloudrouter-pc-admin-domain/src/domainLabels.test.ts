import { describe, expect, it } from 'vitest';

import {
  dnsRecordStatusLabel,
  dnsRecordStatusTone,
  dnsVerificationStatusLabel,
  dnsVerificationStatusTone,
} from './domainLabels';
import type { DomainDnsVerificationStatus } from './domainTypes';

const VERIFICATION_STATES: readonly DomainDnsVerificationStatus[] = [
  'UNVERIFIED',
  'VERIFIED',
  'MISMATCHED',
  'UNREACHABLE',
];

describe('dnsVerificationStatusLabel', () => {
  it('names every state the contract can return, with its own key', () => {
    const labels = VERIFICATION_STATES.map((status) => dnsVerificationStatusLabel(status));
    // A missing state would silently fall through to the default and show the
    // wrong badge; one key per state is what keeps them distinguishable.
    expect(new Set(labels.map((label) => label.key)).size).toBe(VERIFICATION_STATES.length);
    expect(labels.map((label) => label.fallback)).toEqual([
      'Not verified',
      'Verified',
      'Not matched',
      'Check unavailable',
    ]);
  });

  it('never labels an unreachable check as merely unchecked', () => {
    // "Unchecked" would read as "nobody tried yet" and invite a pointless
    // retry, when the truth is that no resolver answered.
    expect(dnsVerificationStatusLabel('UNREACHABLE').fallback).toBe('Check unavailable');
    expect(dnsVerificationStatusLabel('UNVERIFIED').fallback).toBe('Not verified');
  });
});

describe('dnsVerificationStatusTone', () => {
  it('reserves the success tone for a verified record', () => {
    expect(dnsVerificationStatusTone('VERIFIED')).toBe('success');
    // Everything else must stay visually distinct from a healthy record.
    for (const status of VERIFICATION_STATES.filter((state) => state !== 'VERIFIED')) {
      expect(dnsVerificationStatusTone(status)).not.toBe('success');
    }
  });

  it('warns on a real mismatch but not on an unreachable resolver', () => {
    // A mismatch is actionable and the record is genuinely absent.
    expect(dnsVerificationStatusTone('MISMATCHED')).toBe('warning');
    // A resolver failure is not evidence, so it must not borrow the warning.
    expect(dnsVerificationStatusTone('UNREACHABLE')).toBe('neutral');
  });
});

describe('dnsRecordStatusLabel', () => {
  it('keeps the provider pause state on its own vocabulary', () => {
    // Two axes: `recordStatus` is the vendor's pause switch, while the
    // verification state above is what public DNS answers. They must not share
    // a key or an operator cannot tell which one is reported.
    expect(dnsRecordStatusLabel('ENABLED').key).not.toBe(
      dnsVerificationStatusLabel('VERIFIED').key,
    );
    expect(dnsRecordStatusTone('DISABLED')).toBe('neutral');
  });
});
