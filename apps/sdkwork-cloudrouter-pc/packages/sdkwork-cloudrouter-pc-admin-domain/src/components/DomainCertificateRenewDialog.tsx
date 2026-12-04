/**
 * The renewal relay of a manual certificate.
 *
 * Renewing a DNS-01 certificate cannot finish on its own: the CA hands out a new
 * TXT record for the *new* order, and somebody has to publish it. The list's
 * "renew now" button used to plan the renewal and then go quiet — the order
 * parked in `CHALLENGE_PRESENTING` while the row kept saying "In progress", and
 * the record the operator had to publish was never shown anywhere. That is a
 * control that cannot be finished, not a slow control.
 *
 * This dialog closes the loop in the same order the single-domain issuance flow
 * already established, so an operator who has issued once recognises it:
 *
 * 1. plan the renewal (or adopt the one already planned),
 * 2. show the TXT record the new order waits for, with copy controls,
 * 3. press **verify now** once the record is published.
 *
 * A managed certificate never needs this: its order is presented by the
 * platform, so the list renews it directly and this dialog is never opened.
 *
 * Presentation and sequencing live here; what a certificate means is
 * `domainCertificateIssuance`, and which bytes to read is
 * `useCertificateResources`.
 */

import { useMemo, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';

import {
  buildManualTxtRows,
  certificateMayAwaitPresentation,
  domainAuthorizationState,
  manualChallengeActionState,
  parsePresentationMode,
  presentationSecondsRemaining,
  type DomainAuthorizationState,
  type ManualChallengeActionState,
} from '../domainCertificateIssuance';
import { domainCenterService } from '../domainService';
import { formatDomainDateTime } from '../domainFormat';
import type { DomainCertificate } from '../domainTypes';
import {
  CERTIFICATE_FOLLOW_MAX_ATTEMPTS,
  useCertificateFollow,
  useCertificatePresentation,
  useCountdownClock,
} from '../hooks/useCertificateResources';
import { StepBadge, TxtRecordCard } from './DomainCertificateIssueDialog';
import {
  DomainFormDialog,
  DomainInlineNotice,
  DomainPrimaryButton,
  DomainSecondaryButton,
} from './domainUi';

export interface DomainCertificateRenewDialogProps {
  /** The certificate whose renewal is being relayed. */
  certificate: DomainCertificate;
  /** Called when the certificate reached a state the list should re-read. */
  onSettled: () => void;
  onClose: () => void;
}

export function DomainCertificateRenewDialog({
  certificate: initial,
  onSettled,
  onClose,
}: DomainCertificateRenewDialogProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'en-US';
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [presentationRevision, setPresentationRevision] = useState(0);
  const now = useCountdownClock();

  const follow = useCertificateFollow({
    certificate: initial,
    // The relay exists precisely to be parked: polling while the record is
    // unpublished spends requests on a state only the operator can leave.
    awaitingOperator: false,
    onSettled,
  });
  const certificate = follow.certificate ?? initial;
  const presentationRead = useCertificatePresentation({
    certificateId: certificate.id,
    status: certificate.status,
    revision: presentationRevision,
  });
  const presentation = presentationRead.presentation;

  const rows = useMemo(
    () => buildManualTxtRows(presentation ?? undefined, { apexHostname: undefined }),
    [presentation],
  );
  const state: DomainAuthorizationState = domainAuthorizationState({
    presentation: presentation ?? undefined,
    rows,
    now,
    error: presentationRead.error,
  });
  const challengeActionState: ManualChallengeActionState = manualChallengeActionState(rows);
  const recordsExpired = rows.some((row) => presentationSecondsRemaining(row.expiresAt, now) === 0);
  const manual = parsePresentationMode(certificate.presentationMode) === 'MANUAL';

  /** Plans the renewal; the order it opens is what the records belong to. */
  const planRenewal = async () => {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const renewed = await domainCenterService.renewCertificate(certificate.id);
      follow.setCertificate(renewed);
      follow.restartPolling();
      setPresentationRevision((revision) => revision + 1);
      setNotice(
        certificateMayAwaitPresentation(renewed)
          ? t(
              'admin.domainCenter.certificates.renewalDialog.planned',
              'Renewal planned. The TXT record below appears as soon as the new order is placed.',
            )
          : t(
              'admin.domainCenter.certificates.renewalDialog.plannedManaged',
              'Renewal planned. The platform presents this certificate’s challenge, so it finishes without you.',
            ),
      );
    } catch (cause) {
      // The server's own detail is the only actionable text here: it names the
      // missing CA account, the CAA refusal, or the rate limit that stopped it.
      setActionError(
        resolveProblemMessage(
          cause,
          t,
          t('admin.domainCenter.certificates.errors.renew', 'Renewal could not be planned'),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  /** Records the operator's "the record is published" command. */
  const verifyNow = async () => {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const result = await domainCenterService.verifyCertificateChallenges(certificate.id);
      setNotice(
        result.accepted
          ? t(
              'admin.domainCenter.certificates.authorize.released',
              'Validation released. The certificate authority is checking your TXT record now.',
            )
          : t(
              'admin.domainCenter.certificates.manual.nothingToDo',
              'This order has already been released for validation.',
            ),
      );
      follow.restartPolling();
      setPresentationRevision((revision) => revision + 1);
      follow.setCertificate(await domainCenterService.retrieveCertificate(certificate.id));
    } catch (cause) {
      setActionError(
        resolveProblemMessage(
          cause,
          t,
          t(
            'admin.domainCenter.certificates.authorize.releaseFailed',
            'The records are not visible yet. DNS may need a few more minutes.',
          ),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    setActionError(null);
    try {
      follow.setCertificate(await domainCenterService.retrieveCertificate(certificate.id));
      presentationRead.reload();
    } catch (cause) {
      setActionError(resolveProblemMessage(cause, t, t('admin.domainCenter.errors.load', 'Request failed')));
    }
  };

  const canVerify = manual
    && state === 'ready'
    && challengeActionState === 'pending'
    && !recordsExpired;
  const settled = certificate.status === 'ACTIVE' || certificate.status === 'FAILED';
  const renewalRunning = certificate.renewalStatus === 'PLANNED'
    || certificate.renewalStatus === 'PROCESSING';

  return (
    <DomainFormDialog
      wide
      busy={busy}
      onClose={onClose}
      title={t('admin.domainCenter.certificates.renewalDialog.title', 'Renew {{name}}', {
        name: certificate.certName,
      })}
      description={t(
        'admin.domainCenter.certificates.renewalDialog.description',
        'A DNS-01 certificate is renewed through a new TXT record. Publish the record the new order publishes, then release validation here.',
      )}
      footer={
        <>
          <DomainSecondaryButton onClick={() => void refresh()} disabled={busy}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('admin.domainCenter.certificates.authorize.refresh', 'Refresh')}
          </DomainSecondaryButton>
          <DomainSecondaryButton onClick={onClose}>{t('common.actions.close', 'Close')}</DomainSecondaryButton>
          {renewalRunning || state !== 'preparing' ? (
            <DomainPrimaryButton onClick={() => void verifyNow()} disabled={busy || !canVerify}>
              <ShieldCheck className="h-4 w-4" />
              {busy
                ? t('admin.domainCenter.certificates.authorize.releasing', 'Releasing validation…')
                : t('admin.domainCenter.certificates.renewalDialog.verify', 'Verify now')}
            </DomainPrimaryButton>
          ) : (
            <DomainPrimaryButton onClick={() => void planRenewal()} disabled={busy}>
              {busy
                ? t('admin.domainCenter.certificates.submitting', 'Requesting...')
                : t('admin.domainCenter.certificates.actions.renew', 'Renew now')}
            </DomainPrimaryButton>
          )}
        </>
      }
    >
      <dl className="grid gap-x-3 gap-y-1 text-[11px] md:grid-cols-[8rem_1fr]">
        <dt className="text-slate-500 dark:text-slate-400">
          {t('admin.domainCenter.certificates.result.validity', 'Validity')}
        </dt>
        <dd className="text-slate-800 dark:text-slate-100">
          {formatDomainDateTime(certificate.notBefore, locale)} →{' '}
          {formatDomainDateTime(certificate.notAfter, locale)}
        </dd>
        <dt className="text-slate-500 dark:text-slate-400">
          {t('admin.domainCenter.certificates.result.san', 'Names covered')}
        </dt>
        <dd className="break-all font-mono text-slate-800 dark:text-slate-100">
          {certificate.identifiers.join(', ')}
        </dd>
      </dl>

      {actionError ? <DomainInlineNotice tone="danger" title={actionError} /> : null}
      {notice ? <DomainInlineNotice tone="success" title={notice} /> : null}

      {!manual ? (
        <DomainInlineNotice
          tone="info"
          title={t(
            'admin.domainCenter.certificates.renewalDialog.managed',
            'The platform presents this certificate’s challenge, so the renewal completes without you. You can close this dialog.',
          )}
        />
      ) : (
        <section className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
          <header className="flex items-start gap-2">
            <StepBadge index={1} done={state === 'released'} />
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                {t('admin.domainCenter.certificates.renewalDialog.relayTitle', 'TXT record for the renewal')}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t(
                  'admin.domainCenter.certificates.renewalDialog.relayHint',
                  'This is the record the NEW order waits for. It differs from the record you published for the original certificate — replace the old value, do not add a second one.',
                )}
              </p>
            </div>
          </header>

          {rows.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {rows.map((row) => (
                <TxtRecordCard key={row.key} row={row} apexHostname={undefined} now={now} />
              ))}
            </ul>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 px-3 py-3 text-[11px] text-slate-500 dark:border-white/10 dark:text-slate-400">
              {state === 'unavailable'
                ? resolveProblemMessage(
                    presentationRead.error,
                    t,
                    t(
                      'admin.domainCenter.certificates.authorize.unavailable',
                      'The TXT instructions could not be read from this API version.',
                    ),
                  )
                : t(
                    'admin.domainCenter.certificates.authorize.preparing',
                    'Preparing the challenge… the record appears here as soon as the order is placed (usually a few seconds).',
                  )}
            </div>
          )}

          {state === 'released' ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(
                'admin.domainCenter.certificates.manual.releasedWaiting',
                'The records are published. Waiting for the certificate authority to validate them.',
              )}
            </p>
          ) : null}

          {state === 'expired' ? (
            <p className="text-[11px] text-amber-600 dark:text-amber-300">
              {t(
                'admin.domainCenter.certificates.manual.expired',
                'These records have expired. Start a new order to receive a fresh record.',
              )}
            </p>
          ) : null}
        </section>
      )}

      {settled ? (
        <DomainInlineNotice
          tone={certificate.status === 'ACTIVE' ? 'success' : 'danger'}
          title={
            certificate.status === 'ACTIVE'
              ? t(
                  'admin.domainCenter.certificates.renewalDialog.active',
                  'The renewal finished: the certificate now serves the new version.',
                )
              : t(
                  'admin.domainCenter.certificates.renewalDialog.failed',
                  'The renewal failed. Check the renewal history for the reason before trying again.',
                )
          }
        />
      ) : (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400"
        >
          <span>
            {t('admin.domainCenter.certificates.progress.attempt', 'Check {{attempt}} of {{max}}', {
              attempt: follow.attempt,
              max: CERTIFICATE_FOLLOW_MAX_ATTEMPTS,
            })}
          </span>
          {follow.stopReason === 'hidden' ? (
            <span className="text-amber-600 dark:text-amber-300">
              {t(
                'admin.domainCenter.certificates.progress.paused',
                'Polling paused while this tab is in the background; it resumes when you return.',
              )}
            </span>
          ) : null}
          {follow.stopReason === 'exhausted' ? (
            <span className="text-amber-600 dark:text-amber-300">
              {t(
                'admin.domainCenter.certificates.progress.exhausted',
                'Still not active after {{max}} checks. The order continues on the server; refresh the list to see the final state.',
                { max: CERTIFICATE_FOLLOW_MAX_ATTEMPTS },
              )}
            </span>
          ) : null}
        </div>
      )}
    </DomainFormDialog>
  );
}
