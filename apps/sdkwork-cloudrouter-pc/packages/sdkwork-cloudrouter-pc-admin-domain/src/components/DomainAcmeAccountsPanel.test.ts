import { describe, expect, it } from 'vitest';

import {
  ACME_PROFILES,
  directoryUrlForProfile,
  missingAccountReason,
} from './DomainAcmeAccountsPanel';
import type { DomainAcmeAccount } from '../domainTypes';

function account(overrides: Partial<DomainAcmeAccount> = {}): DomainAcmeAccount {
  return {
    id: 'account-1',
    tenantId: '7',
    caProfile: 'LETS_ENCRYPT_STAGING',
    directoryUrl: 'https://acme-staging-v02.api.letsencrypt.org/directory',
    contactEmail: 'ops@example.com',
    status: 'ACTIVE',
    createdAt: '2026-12-05T00:00:00Z',
    updatedAt: '2026-12-05T00:00:00Z',
    version: '1',
    ...overrides,
  } as DomainAcmeAccount;
}

describe('missingAccountReason', () => {
  it('reports the two states that block issuance', () => {
    // No account at all: order creation returns NO_ACME_ACCOUNT, so the panel must
    // say why before the operator types a domain and presses the first button.
    expect(missingAccountReason([])).toBe('none');
    // Rows that are all inactive read the same way to the service, because it
    // filters on status ACTIVE.
    expect(missingAccountReason([account({ status: 'DISABLED' })])).toBe('inactive');
    expect(missingAccountReason([account({ status: 'INVALID' })])).toBe('inactive');
  });

  it('treats one active account as sufficient, whatever else exists', () => {
    expect(
      missingAccountReason([
        account({ id: 'a', status: 'DISABLED' }),
        account({ id: 'b', status: 'ACTIVE' }),
      ]),
    ).toBeUndefined();
    expect(missingAccountReason([account()])).toBeUndefined();
  });
});

describe('directoryUrlForProfile', () => {
  it('derives the directory from the profile instead of trusting free text', () => {
    // The engine selects the CA from its own configuration, so a hand-typed URL
    // that disagreed with the profile would produce certificates whose origin
    // contradicts the label the console shows.
    expect(directoryUrlForProfile('LETS_ENCRYPT_PRODUCTION')).toBe(
      'https://acme-v02.api.letsencrypt.org/directory',
    );
    expect(directoryUrlForProfile('LETS_ENCRYPT_STAGING')).toBe(
      'https://acme-staging-v02.api.letsencrypt.org/directory',
    );
    // An unknown profile falls back to the first known one rather than emitting a
    // URL nothing checks.
    expect(directoryUrlForProfile('SOMETHING_ELSE')).toBe(ACME_PROFILES[0].directory);
  });

  it('offers exactly the two profiles the control plane can talk to', () => {
    expect(ACME_PROFILES.map((profile) => profile.value)).toEqual([
      'LETS_ENCRYPT_PRODUCTION',
      'LETS_ENCRYPT_STAGING',
    ]);
  });
});
