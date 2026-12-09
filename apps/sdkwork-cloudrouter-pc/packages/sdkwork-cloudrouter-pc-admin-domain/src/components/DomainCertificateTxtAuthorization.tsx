/**
 * The TXT authorization of a manual DNS-01 order, reopenable at any time.
 *
 * The records live on the order in the control plane, not in the dialog that
 * created them: closing the dialog, refreshing the page, or deleting the record
 * from DNS must not strand them. This panel re-reads the stored presentation,
 * shows the exact owner/value again, re-runs the read-only DNS check, and
 * releases the order whenever the operator is ready — the release itself still
 * verifies the record first.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';

import { domainCenterService } from '../domainService';
import {
  buildManualTxtRows,
  certificateProblemI18nKey,
  manualChallengeActionState,
  presentationSecondsRemaining,
} from '../domainCertificateIssuance';
import type { DomainCertificate, DomainCertificateChallengeCheck } from '../domainTypes';
import {
  useCertificatePresentation,
  useCountdownClock,
} from '../hooks/useCertificateResources';
import {
  DomainInlineNotice,
  DomainPrimaryButton,
  DomainSecondaryButton,
} from './domainUi';
import { TxtRecordCard } from './DomainCertificateIssueDialog';

/** The apex a record owner is shown relative to, derived from the identifiers. */
function certificateApex(certificate: DomainCertificate): string | undefined {
  const wildcard = certificate.identifiers.find((identifier) => identifier.startsWith('*.'));
  if (wildcard !== undefined) {
    return wildcard.slice(2);
  }
  return certificate.identifiers[0];
}

export function DomainCertificateTxtAuthorization({
  certificate,
  onSettled,
}: {
  certificate: DomainCertificate;
  /** Called with the fresh certificate once the order settles or the check runs. */
  onSettled: (certificate: DomainCertificate) => void;
}) {
  const { t } = useTranslation();
  const [revision, setRevision] = useState(0);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<DomainCertificateChallengeCheck | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [releasing, setReleasing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [released, setReleased] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    // Re-arm on mount: React's development StrictMode mounts, cleans up and
    // mounts again, and a cleanup that only ever sets `false` would leave every
    // later `if (mounted.current)` guard reporting an unmounted component.
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const read = useCertificatePresentation({
    certificateId: certificate.id,
    status: certificate.status,
    revision,
  });
  const apex = certificateApex(certificate);
  const rows = useMemo(
    () => buildManualTxtRows(read.presentation ?? undefined, { apexHostname: apex }),
    [read.presentation, apex],
  );
  const challengeActionState = manualChallengeActionState(rows);
  const now = useCountdownClock();
  const expired = rows.some((row) => presentationSecondsRemaining(row.expiresAt, now) === 0);
  const canRelease = rows.length > 0 && !expired && challengeActionState !== 'invalid' && !releasing;

  const messageOf = (cause: unknown, fallback: string): string => {
    const key = certificateProblemI18nKey(cause);
    return key === undefined ? resolveProblemMessage(cause, t, fallback) : t(key);
  };

  const check = async () => {
    setChecking(true);
    setCheckError(null);
    try {
      setCheckResult(await domainCenterService.checkCertificateChallenges(certificate.id));
    } catch (cause) {
      setCheckResult(null);
      setCheckError(
        messageOf(
          cause,
          t(
            'admin.domainCenter.certificates.edit.txt.checkFailed',
            'The DNS check could not be completed. Try again in a moment.',
          ),
        ),
      );
    } finally {
      if (mounted.current) {
        setChecking(false);
      }
    }
  };

  const release = async () => {
    setReleasing(true);
    setActionError(null);
    try {
      await domainCenterService.verifyCertificateChallenges(certificate.id);
      if (mounted.current) {
        setReleased(true);
      }
      // Follow the order for a short while so the table reflects the outcome
      // without asking the operator to refresh by hand.
      for (let attempt = 0; attempt < 8; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        if (!mounted.current) {
          return;
        }
        const latest = await domainCenterService.retrieveCertificate(certificate.id);
        if (latest.status !== 'PENDING') {
          setReleased(false);
          onSettled(latest);
          return;
        }
      }
      setActionError(
        t(
          'admin.domainCenter.certificates.edit.txt.stillChecking',
          'Validation was released. The certificate authority is still checking the TXT record; the list updates when it settles.',
        ),
      );
      onSettled(await domainCenterService.retrieveCertificate(certificate.id));
    } catch (cause) {
      setActionError(
        messageOf(
          cause,
          t(
            'admin.domainCenter.certificates.edit.txt.releaseFailed',
            'The certificate could not be issued yet.',
          ),
        ),
      );
    } finally {
      if (mounted.current) {
        setReleasing(false);
      }
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {t('admin.domainCenter.certificates.edit.txt.title', 'TXT authorization')}
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {t(
              'admin.domainCenter.certificates.edit.txt.storedHint',
              'The records are stored with this order. Reopen this dialog after a refresh to see them again; if they were deleted from DNS, re-add the same values.',
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DomainSecondaryButton onClick={() => void check()} disabled={checking || releasing || rows.length === 0}>
            <CheckCircle2 className="h-3.5 w-3.5" />
            {checking
              ? t('admin.domainCenter.certificates.authorize.checking', 'Checking DNS…')
              : t('admin.domainCenter.certificates.authorize.check', 'Check DNS')}
          </DomainSecondaryButton>
          <DomainSecondaryButton onClick={() => setRevision((value) => value + 1)} disabled={checking || releasing}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('admin.domainCenter.certificates.authorize.refresh', 'Refresh')}
          </DomainSecondaryButton>
          <DomainPrimaryButton onClick={() => void release()} disabled={!canRelease}>
            <ShieldCheck className="h-3.5 w-3.5" />
            {releasing
              ? t('admin.domainCenter.certificates.authorize.releasing', 'Releasing validation…')
              : t('admin.domainCenter.certificates.authorize.issue', 'Issue the certificate')}
          </DomainPrimaryButton>
        </div>
      </div>

      {read.error ? (
        <div className="mt-2">
          <DomainInlineNotice
            tone="danger"
            title={messageOf(
              read.error,
              t(
                'admin.domainCenter.certificates.edit.txt.readFailed',
                'The TXT records could not be read. Refresh and try again.',
              ),
            )}
          />
        </div>
      ) : null}

      {read.presentation?.error ? (
        <div className="mt-2">
          <DomainInlineNotice
            tone="danger"
            title={t(
              'admin.domainCenter.certificates.authorize.orderFailed',
              'This order failed: {{code}}. Start a new order for this domain.',
              { code: read.presentation.error },
            )}
          />
        </div>
      ) : null}

      {!read.error && rows.length === 0 ? (
        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
          {t(
            'admin.domainCenter.certificates.edit.txt.empty',
            'No TXT record is prepared yet. It appears here as soon as the order reaches the presentation step (usually a few seconds).',
          )}
        </p>
      ) : null}

      {rows.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-2">
          {rows.map((row) => (
            <TxtRecordCard key={row.key} row={row} apexHostname={apex} now={now} />
          ))}
        </ul>
      ) : null}

      {expired ? (
        <div className="mt-2">
          <DomainInlineNotice
            tone="danger"
            title={t(
              'admin.domainCenter.certificates.edit.txt.expired',
              'The TXT records have expired. Start a new order for this domain.',
            )}
          />
        </div>
      ) : null}

      {checkError ? (
        <div className="mt-2">
          <DomainInlineNotice tone="danger" title={checkError} />
        </div>
      ) : null}
      {checkResult ? (
        <div className="mt-2">
          {checkResult.allVisible ? (
            <DomainInlineNotice
              tone="success"
              title={t(
                'admin.domainCenter.certificates.authorize.checkAllVisible',
                'DNS check passed — every TXT value is visible. You can issue the certificate now.',
              )}
            />
          ) : (
            <DomainInlineNotice
              tone="danger"
              title={t(
                'admin.domainCenter.certificates.authorize.checkMissing',
                'DNS check did not find {{count}} of {{total}} TXT value(s) yet. The DNS may still be propagating; check again in a few minutes.',
                {
                  count: checkResult.items.filter((item) => !item.visible).length,
                  total: checkResult.items.length,
                },
              )}
            />
          )}
        </div>
      ) : null}

      {released ? (
        <div className="mt-2">
          <DomainInlineNotice
            tone="info"
            title={t(
              'admin.domainCenter.certificates.edit.txt.released',
              'Validation released. The certificate authority is checking the TXT record now.',
            )}
          />
        </div>
      ) : null}
      {actionError ? (
        <div className="mt-2">
          <DomainInlineNotice tone="danger" title={actionError} />
        </div>
      ) : null}
    </section>
  );
}
