import { describe, expect, it } from 'vitest';

import { describeRevocationReason } from './DomainRevokedCertificatesPanel';

const identity = (_key: string, fallback: string) => fallback;

describe('describeRevocationReason', () => {
  it('labels every reason the platform records', () => {
    // Each stored code is forwarded to the authority, so the console must be able to
    // say what it means rather than showing a raw enum value.
    expect(describeRevocationReason('KEY_COMPROMISE', identity)).toBe('Key compromise');
    expect(describeRevocationReason('AFFILIATION_CHANGED', identity)).toBe(
      'Affiliation changed',
    );
    expect(describeRevocationReason('SUPERSEDED', identity)).toBe('Superseded');
    expect(describeRevocationReason('CESSATION_OF_OPERATION', identity)).toBe(
      'Cessation of operation',
    );
    expect(describeRevocationReason('PRIVILEGE_WITHDRAWN', identity)).toBe(
      'Privilege withdrawn',
    );
  });

  it('shows an unrecognised code rather than hiding it', () => {
    // An unknown reason is information, usually that the row was written by a newer
    // control plane. Replacing it with a placeholder would erase the only clue.
    expect(describeRevocationReason('SOMETHING_NEW', identity)).toBe('SOMETHING_NEW');
  });

  it('renders nothing when the reason is absent, instead of inventing one', () => {
    expect(describeRevocationReason(undefined, identity)).toBe('');
  });
});
