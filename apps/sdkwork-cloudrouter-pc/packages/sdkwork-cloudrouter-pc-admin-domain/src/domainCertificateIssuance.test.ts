import { describe, expect, it } from 'vitest';

import {
  addCertificateIdentifiers,
  buildManualTxtRows,
  certificateArchiveState,
  certificateArchiveTone,
  certificateMayAwaitPresentation,
  certificatePollStop,
  certificateProblemI18nKey,
  certificateHasManualAuthorization,
  certificateRenewAvailability,
  challengeNeedsOperatorAction,
  certificateDomainSuggestions,
  domainAuthorizationState,
  driveSpaceHref,
  formatCountdown,
  isCertificateServing,
  isCertificateIssuanceFailure,
  isValidCertificateIdentifier,
  isWildcardCertificateIdentifier,
  manualChallengeActionState,
  manualTxtCopyAllPayload,
  multiValueRecordNames,
  normalizeCertificateIdentifier,
  normalizePresentationMode,
  parseArchiveStatus,
  parsePresentationMode,
  parsePresentationPendingReason,
  presentationSecondsRemaining,
  reconcileCertificateMode,
  relativeRecordName,
  resolveCertificateDomainEntry,
  shouldAwaitManualChallenge,
} from './domainCertificateIssuance';
import type {
  DomainCertificate,
  DomainCertificateChallengePresentation,
  DomainHostname,
} from './domainTypes';

function presentation(
  overrides: Partial<DomainCertificateChallengePresentation> = {},
): DomainCertificateChallengePresentation {
  return {
    presentationMode: 'MANUAL',
    presentationReleased: false,
    items: [],
    ...overrides,
  };
}

describe('certificate identifier chips', () => {
  it('canonicalizes case, surrounding space, and a trailing dot', () => {
    expect(normalizeCertificateIdentifier('  API.Example.COM. ')).toBe('api.example.com');
  });

  it('accepts a single leading-label wildcard and ordinary FQDNs', () => {
    expect(isValidCertificateIdentifier('*.example.com')).toBe(true);
    expect(isValidCertificateIdentifier('api.example.com')).toBe(true);
    expect(isValidCertificateIdentifier('xn--fiqs8s.example.com')).toBe(true);
  });

  it('rejects multi-level or mid-label wildcards instead of repairing them', () => {
    expect(isValidCertificateIdentifier('*.*.example.com')).toBe(false);
    expect(isValidCertificateIdentifier('a.*.example.com')).toBe(false);
  });

  it('rejects schemes, paths, ports, IP literals, and single-label names', () => {
    for (const invalid of [
      'https://example.com',
      'example.com/api',
      'example.com:443',
      'mailto:ops@example.com',
      'localhost',
      '192.0.2.10',
      '',
    ]) {
      expect(isValidCertificateIdentifier(invalid), invalid).toBe(false);
    }
  });

  it('detects a wildcard request', () => {
    expect(isWildcardCertificateIdentifier('*.Example.com')).toBe(true);
    expect(isWildcardCertificateIdentifier('example.com')).toBe(false);
  });

  it('splits a pasted list, dedupes case-insensitively, and reports the first rejection', () => {
    const result = addCertificateIdentifiers(['api.example.com'], 'API.example.com, *.example.com');
    expect(result.identifiers).toEqual(['api.example.com', '*.example.com']);
    expect(result.rejection).toBe('duplicate');

    const mixed = addCertificateIdentifiers([], 'not-a-fqdn, www.example.com');
    expect(mixed.identifiers).toEqual(['www.example.com']);
    expect(mixed.rejection).toBe('invalid');
  });

  it('reports empty input rather than silently succeeding', () => {
    const result = addCertificateIdentifiers(['api.example.com'], '   ');
    expect(result.identifiers).toEqual(['api.example.com']);
    expect(result.rejection).toBe('empty');
  });
});

describe('presentation mode and validation consistency', () => {
  it('defaults an absent mode to MANAGED, matching the contract default', () => {
    expect(normalizePresentationMode(undefined)).toBe('MANAGED');
    expect(normalizePresentationMode('MANUAL')).toBe('MANUAL');
  });

  it('narrows only the closed wire set', () => {
    expect(parsePresentationMode('MANUAL')).toBe('MANUAL');
    expect(parsePresentationMode('manual')).toBeUndefined();
    expect(parsePresentationMode(undefined)).toBeUndefined();
  });

  it('forces DNS-01 for a manual presentation', () => {
    expect(
      reconcileCertificateMode({
        presentationMode: 'MANUAL',
        validationMethod: 'HTTP_01',
        certificateScope: 'SINGLE_DOMAIN',
      }).validationMethod,
    ).toBe('DNS_01');
  });

  it('forces DNS-01 for a wildcard scope in either mode', () => {
    expect(
      reconcileCertificateMode({
        presentationMode: 'MANAGED',
        validationMethod: 'HTTP_01',
        certificateScope: 'WILDCARD',
      }).validationMethod,
    ).toBe('DNS_01');
  });

  it('keeps an operator choice that the rules allow', () => {
    expect(
      reconcileCertificateMode({
        presentationMode: 'MANAGED',
        validationMethod: 'HTTP_01',
        certificateScope: 'SINGLE_DOMAIN',
      }).validationMethod,
    ).toBe('HTTP_01');
  });
});

describe('issuance polling', () => {
  const base = {
    attempt: 1,
    maxAttempts: 10,
    status: 'ISSUING' as const,
    awaitingOperator: false,
    documentHidden: false,
    aborted: false,
  };

  it('keeps polling while the certificate is still being issued', () => {
    expect(certificatePollStop(base).stop).toBe(false);
  });

  it('stops on every terminal status', () => {
    for (const status of ['ACTIVE', 'EXPIRED', 'FAILED', 'REVOKED'] as const) {
      expect(certificatePollStop({ ...base, status }).reason).toBe('terminal');
    }
  });

  it('stops while waiting for the operator instead of burning the CA budget', () => {
    expect(certificatePollStop({ ...base, awaitingOperator: true }).reason).toBe('awaitingOperator');
  });

  it('pauses on a hidden tab, honours abort, and is bounded by maxAttempts', () => {
    expect(certificatePollStop({ ...base, documentHidden: true }).reason).toBe('hidden');
    expect(certificatePollStop({ ...base, aborted: true }).reason).toBe('aborted');
    expect(certificatePollStop({ ...base, attempt: 10 }).reason).toBe('exhausted');
  });

  it('treats only ACTIVE as serving and FAILED/REVOKED as failures', () => {
    expect(isCertificateServing('ACTIVE')).toBe(true);
    expect(isCertificateServing('ISSUING')).toBe(false);
    expect(isCertificateIssuanceFailure('FAILED')).toBe(true);
    expect(isCertificateIssuanceFailure('REVOKED')).toBe(true);
    expect(isCertificateIssuanceFailure('ACTIVE')).toBe(false);
  });
});

describe('manual DNS-01 presentation', () => {
  const manual = presentation({
    items: [
      {
        identifier: '*.example.com',
        recordName: '_acme-challenge.example.com',
        recordType: 'TXT',
        recordValue: 'value-one',
        status: 'PENDING',
      },
      {
        identifier: 'example.com',
        recordName: '_acme-challenge.example.com',
        recordType: 'TXT',
        recordValue: 'value-two',
        status: 'PROCESSING',
      },
    ],
  });

  it('waits for the operator only before release and before a terminal status', () => {
    expect(shouldAwaitManualChallenge(manual, 'ISSUING')).toBe(true);
    expect(shouldAwaitManualChallenge(manual, 'ACTIVE')).toBe(false);
    expect(
      shouldAwaitManualChallenge(presentation({ ...manual, presentationReleased: true }), 'ISSUING'),
    ).toBe(false);
    expect(
      shouldAwaitManualChallenge(presentation({ ...manual, presentationMode: 'MANAGED' }), 'ISSUING'),
    ).toBe(false);
    expect(shouldAwaitManualChallenge(undefined, 'ISSUING')).toBe(false);
  });

  it('derives the apex-relative owner only inside the zone', () => {
    expect(relativeRecordName('_acme-challenge.example.com', 'example.com')).toBe('_acme-challenge');
    expect(relativeRecordName('_acme-challenge.example.com', '*.example.com')).toBe('_acme-challenge');
    expect(relativeRecordName('example.com', 'example.com')).toBe('@');
    expect(relativeRecordName('_acme-challenge.other.test', 'example.com')).toBeUndefined();
    expect(relativeRecordName(undefined, 'example.com')).toBeUndefined();
  });

  it('builds one paste-able row per record, preserving the value verbatim', () => {
    const rows = buildManualTxtRows(manual, { apexHostname: 'example.com' });
    expect(rows).toHaveLength(2);
    expect(rows[0]?.recordType).toBe('TXT');
    expect(rows[0]?.recordValue).toBe('value-one');
    expect(rows[0]?.relativeRecordName).toBe('_acme-challenge');
    expect(rows[0]?.copyPayload).toBe('TXT _acme-challenge "value-one"');
    expect(manualTxtCopyAllPayload(rows)).toBe(
      'TXT _acme-challenge "value-one"\nTXT _acme-challenge "value-two"',
    );
  });

  it('drops a challenge with no value rather than rendering an empty box', () => {
    const rows = buildManualTxtRows(
      presentation({ items: [{ identifier: 'a.example.com', status: 'PENDING' }] }),
    );
    expect(rows).toHaveLength(0);
  });

  it('falls back to the fully qualified owner when the apex is unknown', () => {
    const [row] = buildManualTxtRows(manual);
    expect(row?.relativeRecordName).toBeUndefined();
    expect(row?.copyPayload).toBe('TXT _acme-challenge.example.com "value-one"');
  });

  it('knows which challenge states still need the operator', () => {
    expect(challengeNeedsOperatorAction('PENDING')).toBe(true);
    expect(challengeNeedsOperatorAction('PROCESSING')).toBe(true);
    // A prepared manual order reports PRESENTING while it waits for the release;
    // it is the operator's move, not "already validated".
    expect(challengeNeedsOperatorAction('PRESENTING')).toBe(true);
    expect(challengeNeedsOperatorAction(undefined)).toBe(true);
    expect(challengeNeedsOperatorAction('VALID')).toBe(false);
  });

  it('aggregates wildcard and apex challenge states without hiding a failure', () => {
    const rows = buildManualTxtRows(manual);
    expect(manualChallengeActionState(rows)).toBe('pending');
    expect(
      manualChallengeActionState(rows.map((row) => ({ ...row, status: 'PRESENTING' }))),
    ).toBe('pending');
    expect(manualChallengeActionState(rows.map((row) => ({ ...row, status: 'VALID' })))).toBe('valid');
    expect(
      manualChallengeActionState(rows.map((row, index) => ({
        ...row,
        status: index === 0 ? 'VALID' : 'INVALID',
      }))),
    ).toBe('invalid');
    expect(manualChallengeActionState([])).toBe('pending');
  });

  it('counts down to the presentation deadline and formats it', () => {
    const now = Date.parse('2026-11-26T00:00:00Z');
    expect(presentationSecondsRemaining('2026-11-26T00:01:30Z', now)).toBe(90);
    expect(presentationSecondsRemaining('2026-11-25T00:00:00Z', now)).toBe(0);
    expect(presentationSecondsRemaining('not-a-date', now)).toBeUndefined();
    expect(presentationSecondsRemaining(undefined, now)).toBeUndefined();
    expect(formatCountdown(90)).toBe('01:30');
    expect(formatCountdown(3671)).toBe('1:01:11');
    expect(formatCountdown(-5)).toBe('00:00');
  });
});

describe('one-domain application', () => {
  it('reads a single hostname and derives its certificate name from the apex', () => {
    expect(resolveCertificateDomainEntry(' App.Example.COM. ')).toEqual({
      identifier: 'app.example.com',
      wildcard: false,
      valid: true,
      apexHostname: 'app.example.com',
      certName: 'app.example.com',
    });
  });

  it('keeps the wildcard SAN and moves the apex into the apex hint', () => {
    // The SAN the CA issues is `*.example.com`; the record an operator publishes
    // belongs to `example.com`. One field therefore carries both readings.
    const entry = resolveCertificateDomainEntry('*.example.com');
    expect(entry.identifier).toBe('*.example.com');
    expect(entry.wildcard).toBe(true);
    expect(entry.apexHostname).toBe('example.com');
    expect(entry.certName).toBe('example.com-wildcard');
  });

  it('marks an unusable domain invalid instead of repairing it', () => {
    for (const value of ['', 'example', 'https://example.com', '192.0.2.10']) {
      expect(resolveCertificateDomainEntry(value).valid).toBe(false);
    }
  });

  it('offers registered hostnames with verified ones first and bounded', () => {
    const hostnames = [
      { hostname: 'b.example.com', verificationStatus: 'PENDING' },
      { hostname: 'a.example.com', verificationStatus: 'VERIFIED' },
      { hostname: 'C.example.com', verificationStatus: 'VERIFIED' },
    ] as unknown as DomainHostname[];
    const suggestions = certificateDomainSuggestions(hostnames, { limit: 2 });
    expect(suggestions.map((suggestion) => suggestion.hostname)).toEqual([
      'a.example.com',
      'c.example.com',
    ]);
    expect(suggestions.every((suggestion) => suggestion.verified)).toBe(true);
  });
});

describe('authorization panel state', () => {
  const ready = presentation({
    items: [
      {
        identifier: 'example.com',
        recordName: '_acme-challenge.example.com',
        recordType: 'TXT',
        recordValue: 'proof',
        status: 'PENDING',
        expiresAt: '2026-12-05T00:00:00Z',
      },
    ],
  });
  const now = Date.parse('2026-12-04T00:00:00Z');

  it('separates "order not prepared yet" from "no record to show"', () => {
    expect(domainAuthorizationState({ presentation: undefined, rows: [], now })).toBe('preparing');
    expect(
      domainAuthorizationState({
        presentation: undefined,
        rows: [],
        now,
        error: new Error('boom'),
      }),
    ).toBe('unavailable');
  });

  it('reports blocked when no record can ever appear, instead of preparing', async () => {
    // The production report: `items: []` on a manual certificate whose tenant
    // has no CA account. Rendering that as "preparing" promises a record that no
    // worker will produce.
    expect(
      domainAuthorizationState({
        presentation: presentation({ items: [], pendingReason: 'NO_ACME_ACCOUNT' }),
        rows: [],
        now,
      }),
    ).toBe('blocked');
    expect(
      domainAuthorizationState({
        presentation: presentation({ items: [], pendingReason: 'NO_ORDER' }),
        rows: [],
        now,
      }),
    ).toBe('blocked');
    // An empty list with no reason is still just "not prepared yet".
    expect(
      domainAuthorizationState({ presentation: presentation({ items: [] }), rows: [], now }),
    ).toBe('preparing');
  });

  it('ignores a reason it cannot explain', () => {
    expect(parsePresentationPendingReason('NO_ACME_ACCOUNT')).toBe('NO_ACME_ACCOUNT');
    expect(parsePresentationPendingReason('NO_ORDER')).toBe('NO_ORDER');
    expect(parsePresentationPendingReason(undefined)).toBeUndefined();
    expect(parsePresentationPendingReason('SOMETHING_ELSE')).toBeUndefined();
  });

  it('reports ready, released, and expired once the deadline passed', () => {
    const rows = buildManualTxtRows(ready);
    expect(domainAuthorizationState({ presentation: ready, rows, now })).toBe('ready');
    expect(
      domainAuthorizationState({
        presentation: { ...ready, presentationReleased: true },
        rows,
        now,
      }),
    ).toBe('released');
    expect(
      domainAuthorizationState({
        presentation: ready,
        rows,
        now: Date.parse('2026-12-06T00:00:00Z'),
      }),
    ).toBe('expired');
  });
});

describe('archive state projection', () => {
  it('never reports archived unless the server said ARCHIVED', () => {
    expect(certificateArchiveState({ archiveStatus: 'PENDING', archiveSpaceId: 'space-1' })).toEqual({
      kind: 'pending',
    });
    expect(
      certificateArchiveState({ archiveStatus: 'ARCHIVED', archiveSpaceId: 'space-1' }),
    ).toEqual({ kind: 'archived', spaceId: 'space-1' });
  });

  it('reports an unknown state for an absent or unmodelled value', () => {
    expect(certificateArchiveState({})).toEqual({ kind: 'unknown' });
    expect(certificateArchiveState({ archiveStatus: 'BRAND_NEW' })).toEqual({ kind: 'unknown' });
    expect(parseArchiveStatus('FAILED')).toBe('FAILED');
    expect(parseArchiveStatus('failed')).toBeUndefined();
  });

  it('marks a failure retryable and a skip neutral', () => {
    expect(certificateArchiveState({ archiveStatus: 'FAILED' })).toEqual({
      kind: 'failed',
      retryable: true,
    });
    expect(certificateArchiveTone(certificateArchiveState({ archiveStatus: 'ARCHIVED' }))).toBe(
      'success',
    );
    expect(certificateArchiveTone(certificateArchiveState({ archiveStatus: 'FAILED' }))).toBe(
      'danger',
    );
    expect(certificateArchiveTone(certificateArchiveState({}))).toBe('neutral');
  });

  it('deep-links the drive space by encoded id', () => {
    expect(driveSpaceHref('space-1')).toBe('/admin/drive/spaces/space-1');
    expect(driveSpaceHref('a/b')).toBe('/admin/drive/spaces/a%2Fb');
  });
});

describe('certificateRenewAvailability', () => {
  function certificate(overrides: Partial<DomainCertificate> = {}): DomainCertificate {
    return {
      id: 'cert-1',
      certName: 'api.example.com',
      identifiers: ['api.example.com'],
      status: 'ACTIVE',
      certificateSource: 'MANAGED',
      presentationMode: 'MANUAL',
      renewalStatus: 'NONE',
      ...overrides,
    } as DomainCertificate;
  }

  it('enables renew only for a settled certificate with nothing outstanding', () => {
    expect(
      certificateRenewAvailability({ certificate: certificate(), awaitingPresentation: false }),
    ).toBe('ready');
  });

  it('names the parked record as the reason instead of silently disabling renew', () => {
    // This is the case the console used to hide: the operator has a record to
    // publish, which is the one state where renewing is actionable by them.
    expect(
      certificateRenewAvailability({ certificate: certificate(), awaitingPresentation: true }),
    ).toBe('awaitingPresentation');
  });

  it('answers a parked record before a status-only reason', () => {
    // A renewal in flight whose order is also parked still has to tell the
    // operator about the record, because that is what unblocks it.
    expect(
      certificateRenewAvailability({
        certificate: certificate({ renewalStatus: 'PROCESSING' }),
        awaitingPresentation: true,
      }),
    ).toBe('awaitingPresentation');
  });

  it('reports a running renewal, an unmanaged certificate, and a revoked one', () => {
    expect(
      certificateRenewAvailability({
        certificate: certificate({ renewalStatus: 'PLANNED' }),
        awaitingPresentation: false,
      }),
    ).toBe('inProgress');
    expect(
      certificateRenewAvailability({
        certificate: certificate({ certificateSource: 'CUSTOM' }),
        awaitingPresentation: false,
      }),
    ).toBe('unmanaged');
    expect(
      certificateRenewAvailability({
        certificate: certificate({ status: 'REVOKED' }),
        awaitingPresentation: false,
      }),
    ).toBe('revoked');
  });
});

describe('certificateMayAwaitPresentation', () => {
  it('narrows the read set to manual certificates that have not settled', () => {
    const manualPending = {
      id: 'a',
      status: 'PENDING',
      presentationMode: 'MANUAL',
    } as DomainCertificate;
    expect(certificateMayAwaitPresentation(manualPending)).toBe(true);
    // A managed certificate is presented by the platform, so no record is
    // waiting on the operator and reading its presentation would cost a request
    // for a state it can never be in.
    expect(certificateMayAwaitPresentation({ ...manualPending, presentationMode: 'MANAGED' } as DomainCertificate)).toBe(false);
    // Settled statuses have no order left to release.
    expect(certificateMayAwaitPresentation({ ...manualPending, status: 'ACTIVE' } as DomainCertificate)).toBe(false);
    expect(certificateMayAwaitPresentation({ ...manualPending, status: 'FAILED' } as DomainCertificate)).toBe(false);
  });

  it('names the actionable backend refusal instead of the generic validation message', () => {
    // The live failure this console had to explain: a tenant with an ACTIVE
    // default account still reported "no active CA account" because the caller
    // resolved to user scope.
    expect(
      certificateProblemI18nKey({
        problem: {
          code: 40001,
          detail:
            'validation: CERTIFICATE_ACME_USER_ACCOUNT_REQUIRED: you have no active CA account; enter your own CA account details before requesting a certificate',
        },
      }),
    ).toBe('admin.domainCenter.certificates.errors.acmeUserAccountRequired');
    expect(
      certificateProblemI18nKey({
        message: 'validation: CERTIFICATE_ACME_ACCOUNT_FORBIDDEN: this CA account belongs to another user',
      }),
    ).toBe('admin.domainCenter.certificates.errors.acmeAccountForbidden');
    // The CA reuses one pending order for the same names, so a second live
    // order is refused with a code the console must explain instead of a 409.
    expect(
      certificateProblemI18nKey({
        problem: {
          detail:
            'conflict: CERTIFICATE_ORDER_IN_PROGRESS: order 0ec5c66e for certificate 538dccd6 already covers these names on this account',
        },
      }),
    ).toBe('admin.domainCenter.certificates.errors.orderInProgress');
    // Unknown causes keep the generic problem path.
    expect(certificateProblemI18nKey({ problem: { detail: 'validation: OTHER_CODE: nope' } })).toBeUndefined();
    expect(certificateProblemI18nKey(new Error('network'))).toBeUndefined();
  });

  it('names the owners that need several TXT values instead of calling them duplicates', () => {
    const rows = [
      {
        identifier: '*.birdcoder.com',
        recordName: '_acme-challenge.birdcoder.com',
        recordType: 'TXT' as const,
        recordValue: 'first',
        status: 'PENDING',
        key: 'a',
        copyPayload: '',
      },
      {
        identifier: 'birdcoder.com',
        recordName: '_ACME-CHALLENGE.BIRDCODER.COM',
        recordType: 'TXT' as const,
        recordValue: 'second',
        status: 'PENDING',
        key: 'b',
        copyPayload: '',
      },
    ];
    // A wildcard and its apex share one record name with two values.
    expect(multiValueRecordNames(rows)).toEqual(['_acme-challenge.birdcoder.com']);
    // One value per name is the ordinary case: nothing to explain.
    expect(multiValueRecordNames([rows[0]])).toEqual([]);
    expect(multiValueRecordNames([])).toEqual([]);
  });

  it('keeps the TXT authorization reachable until the certificate settles', () => {
    // A pending manual order must stay open-able after a refresh, so an
    // operator can re-read or re-add the record and release it later.
    expect(certificateHasManualAuthorization({ status: 'PENDING', presentationMode: 'MANUAL' })).toBe(
      true,
    );
    expect(
      certificateHasManualAuthorization({ status: 'PENDING', presentationMode: 'manual' }),
    ).toBe(true);
    // A managed certificate has no operator records to show.
    expect(
      certificateHasManualAuthorization({ status: 'PENDING', presentationMode: 'MANAGED' }),
    ).toBe(false);
    // Settled certificates are no longer "reopen and release".
    expect(certificateHasManualAuthorization({ status: 'ACTIVE', presentationMode: 'MANUAL' })).toBe(
      false,
    );
    expect(
      certificateHasManualAuthorization({ status: 'REVOKED', presentationMode: 'MANUAL' }),
    ).toBe(false);
  });
});
