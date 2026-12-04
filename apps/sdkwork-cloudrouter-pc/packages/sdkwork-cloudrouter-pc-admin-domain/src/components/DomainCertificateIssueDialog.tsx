/**
 * The one-certificate issuance flow of the Domain Center.
 *
 * The dialog is a single page rather than a wizard, because the operator's real
 * task is small and strictly ordered:
 *
 * 1. type **one** domain,
 * 2. create the order and read the **TXT authorization** the CA will check,
 * 3. copy the record name and value into their DNS provider,
 * 4. press **生成证书** once the record is published.
 *
 * Every step stays on the same screen in the same order, so the button the
 * operator needs is always under the information that justifies pressing it.
 * Nothing is inferred silently: the domain field re-opens step 2 (a new order, so
 * a new TXT), and the advanced settings only ever change how the next order is
 * placed.
 *
 * What this component owns is presentation and sequencing. Whether a challenge
 * can be released, what an archive state means, and how a record renders are
 * projections of `domainCertificateIssuance`; the request itself is validated by
 * `domainValidation` and sent through `domainCenterService`.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileCheck2,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';

import { certificateArtifactErrorKey, downloadCertificateArtifact } from '../domainCertificateArtifact';
import {
  buildManualTxtRows,
  certificateArchiveState,
  certificatePollStop,
  certificateDomainSuggestions,
  domainAuthorizationState,
  driveSpaceHref,
  formatCountdown,
  isCertificateIssuanceFailure,
  isCertificateServing,
  manualChallengeActionState,
  manualTxtValuePayload,
  parsePresentationMode,
  presentationSecondsRemaining,
  resolveCertificateDomainEntry,
  type CertificateHostnameSuggestion,
  type DomainAuthorizationState,
  type ManualTxtRecordRow,
} from '../domainCertificateIssuance';
import { domainCenterService, DomainSdkCapabilityError } from '../domainService';
import {
  SINGLE_CERTIFICATE_FORM_FIELD_ORDER,
  firstDomainFieldError,
  toCreateSingleCertificateInput,
  validateSingleCertificateForm,
  type DomainFieldErrors,
  type DomainSingleCertificateForm,
} from '../domainValidation';
import { formatDomainDateTime } from '../domainFormat';
import { archiveStatusLabel, translateDomainLabel } from '../domainLabels';
import type {
  DomainCertificate,
  DomainCertificateChallengePresentation,
  DomainHostname,
} from '../domainTypes';
import { DomainCopyButton } from './DomainCopyButton';
import {
  DomainField,
  DomainFormDialog,
  DomainInlineNotice,
  DomainPrimaryButton,
  DomainSecondaryButton,
  DomainSelect,
  DomainStatusPill,
  DomainTextInput,
  focusDomainField,
} from './domainUi';

/** How many registered hostnames of the zone are offered as shortcuts. */
const DOMAIN_SUGGESTION_LIMIT = 4;
/** How often the countdown re-renders. */
const COUNTDOWN_TICK_MS = 1_000;
/** Poll ceiling of one issuance; roughly five minutes at the slowest interval. */
const ISSUANCE_POLL_MAX_ATTEMPTS = 40;
const ISSUANCE_POLL_BASE_DELAY_MS = 2_000;
const ISSUANCE_POLL_MAX_DELAY_MS = 15_000;

const EMPTY_FORM: DomainSingleCertificateForm = {
  domain: '',
  caProfile: 'LETS_ENCRYPT_PRODUCTION',
  preferredKeyAlgorithm: 'RSA',
  autoRenew: true,
  renewBeforeDays: '30',
};

/**
 * Which side of the flow the operator is on.
 *
 * `authorizing` is the state before an order exists; `issuing` is an order that
 * has been created (and may still be parked on the TXT); `issued` and `failed`
 * are terminal.
 */
type IssuePhase = 'authorizing' | 'issuing' | 'issued' | 'failed';

function isAbortError(cause: unknown): boolean {
  return cause instanceof Error && cause.name === 'AbortError';
}

/** Bounded backoff for the order poll; capped so a slow order still reports. */
function issuancePollDelay(attempt: number): number {
  return Math.min(ISSUANCE_POLL_MAX_DELAY_MS, ISSUANCE_POLL_BASE_DELAY_MS * 2 ** Math.max(0, attempt - 1));
}

/**
 * Resolves after `delayMs` or rejects with `AbortError` when `signal` fires.
 *
 * Owned here rather than as a bare `setTimeout` so the cancellation path is the
 * same as the fetch path: one signal stops both, and an unmounted dialog cannot
 * leave a live timer resolving into a gone component.
 */
function abortableDelay(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, delayMs);
    function onAbort(): void {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Splits the owner name at the zone apex so a provider console that wants the
 * relative host (`_acme-challenge`) can be filled in without retyping.
 */
function splitRecordOwner(
  recordName: string,
  apexHostname: string | undefined,
): { apex: string; relative: string } | undefined {
  if (!apexHostname) {
    return undefined;
  }
  const owner = recordName.toLowerCase();
  const apex = apexHostname.toLowerCase();
  if (owner === apex) {
    return { apex: recordName, relative: '@' };
  }
  if (owner.endsWith(`.${apex}`)) {
    return { apex, relative: recordName.slice(0, recordName.length - apex.length - 1) };
  }
  return undefined;
}

export interface DomainCertificateIssueDialogProps {
  /** Hostnames of the tenant, used as paste helpers for the domain field. */
  hostnameHints: readonly DomainHostname[];
  hostnameHintsLoading?: boolean;
  onClose: () => void;
  /** Called once a terminal state was reached, so the list can be re-read. */
  onSettled?: () => void;
}

export function DomainCertificateIssueDialog({
  hostnameHints,
  hostnameHintsLoading = false,
  onClose,
  onSettled,
}: DomainCertificateIssueDialogProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'en-US';
  const [form, setForm] = useState<DomainSingleCertificateForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<DomainFieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [certificate, setCertificate] = useState<DomainCertificate | null>(null);
  const [presentation, setPresentation] = useState<DomainCertificateChallengePresentation | null>(null);
  const [presentationError, setPresentationError] = useState<unknown>(null);
  const [presentationRevision, setPresentationRevision] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [documentHidden, setDocumentHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden,
  );
  const [downloading, setDownloading] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const entry = useMemo(() => resolveCertificateDomainEntry(form.domain), [form.domain]);
  const domainTyped = form.domain.trim().length > 0;
  const suggestions = useMemo(
    () => certificateDomainSuggestions(hostnameHints, { limit: DOMAIN_SUGGESTION_LIMIT }),
    [hostnameHints],
  );

  // ---- Step 1: the order ---------------------------------------------------

  const submitAuthorization = async () => {
    const nextErrors = validateSingleCertificateForm(form);
    setErrors(nextErrors);
    const firstError = firstDomainFieldError(nextErrors, SINGLE_CERTIFICATE_FORM_FIELD_ORDER);
    if (firstError !== undefined) {
      focusDomainField(dialogRef.current, firstError);
      return;
    }
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const created = await domainCenterService.createCertificate(
        toCreateSingleCertificateInput(form, { certName: entry.certName }),
      );
      setCertificate(created);
      setPresentation(null);
      setPresentationError(null);
      setAttempt(0);
      setNotice(
        t(
          'admin.domainCenter.certificates.authorize.created',
          'Order created for {{domain}}. The TXT record below is the proof the CA will check.',
          { domain: entry.identifier },
        ),
      );
    } catch (cause) {
      setActionError(
        resolveProblemMessage(
          cause,
          t,
          t('admin.domainCenter.certificates.errors.issue', 'Certificate could not be requested'),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const restart = () => {
    // A new order means a new TXT value, so everything derived from the previous
    // one is dropped instead of being left on screen to be pasted by mistake.
    setCertificate(null);
    setPresentation(null);
    setPresentationError(null);
    setAttempt(0);
    setNotice(null);
    setActionError(null);
  };

  const reuseInput = () => {
    restart();
    const input = dialogRef.current?.querySelector<HTMLInputElement>('[data-domain-field="domain"]');
    input?.focus();
  };

  // ---- Polling the order ---------------------------------------------------

  const awaitingOperator =
    certificate !== null
    && parsePresentationMode(certificate.presentationMode) === 'MANUAL'
    && presentation !== null
    && presentation.items.length > 0
    && presentation.presentationReleased !== true
    && !isCertificateServing(certificate.status)
    && !isCertificateIssuanceFailure(certificate.status);

  const pollStop = certificate
    ? certificatePollStop({
        attempt,
        maxAttempts: ISSUANCE_POLL_MAX_ATTEMPTS,
        status: certificate.status,
        awaitingOperator,
        documentHidden,
        aborted: false,
      })
    : { stop: true };

  useEffect(() => {
    const updateVisibility = () => setDocumentHidden(document.hidden);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => document.removeEventListener('visibilitychange', updateVisibility);
  }, []);

  useEffect(() => {
    if (!certificate || pollStop.stop) {
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const tick = async (): Promise<void> => {
      try {
        await abortableDelay(issuancePollDelay(attempt), controller.signal);
        if (cancelled || document.hidden) {
          return;
        }
        const next = await domainCenterService.retrieveCertificate(certificate.id, {
          signal: controller.signal,
        });
        if (!cancelled) {
          setCertificate(next);
          setAttempt((value) => value + 1);
        }
      } catch (cause) {
        if (!cancelled && !isAbortError(cause)) {
          setAttempt((value) => value + 1);
        }
      }
    };
    void tick();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [attempt, certificate, documentHidden, pollStop.stop]);

  // One clock for the countdown, so the same instant is used everywhere.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), COUNTDOWN_TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const certificateId = certificate?.id;
  const certificateStatus = certificate?.status;

  // Read the TXT as soon as the order exists; the worker prepares it within a
  // tick, so the first read may legitimately come back empty.
  useEffect(() => {
    if (!certificateId || certificateStatus === undefined) {
      return;
    }
    if (isCertificateServing(certificateStatus) || isCertificateIssuanceFailure(certificateStatus)) {
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    domainCenterService
      .retrieveCertificateChallenges(certificateId, { signal: controller.signal })
      .then((next) => {
        if (!cancelled) {
          setPresentation(next);
          setPresentationError(null);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled && !isAbortError(cause)) {
          setPresentationError(cause);
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [certificateId, certificateStatus, presentationRevision]);

  const rows = useMemo(
    () => buildManualTxtRows(presentation ?? undefined, { apexHostname: entry.apexHostname }),
    [presentation, entry.apexHostname],
  );
  const authorizationState: DomainAuthorizationState = domainAuthorizationState({
    presentation: presentation ?? undefined,
    rows,
    now,
    error: presentationError,
  });
  const challengeActionState = manualChallengeActionState(rows);
  const recordsExpired = rows.some((row) => presentationSecondsRemaining(row.expiresAt, now) === 0);

  // ---- Step 2: release the validation --------------------------------------

  const generateCertificate = async () => {
    if (!certificate) {
      return;
    }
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
      setAttempt(0);
      setPresentationRevision((revision) => revision + 1);
      const next = await domainCenterService.retrieveCertificate(certificate.id);
      setCertificate(next);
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

  const refreshAuthorization = async () => {
    if (!certificate) {
      return;
    }
    setActionError(null);
    try {
      const [nextCertificate, nextPresentation] = await Promise.all([
        domainCenterService.retrieveCertificate(certificate.id),
        domainCenterService.retrieveCertificateChallenges(certificate.id),
      ]);
      setCertificate(nextCertificate);
      setPresentation(nextPresentation);
      setPresentationError(null);
    } catch (cause) {
      setPresentationError(cause);
    }
  };

  // ---- Step 3: the archive -------------------------------------------------

  const downloadArchive = async () => {
    if (!certificate) {
      return;
    }
    setDownloading(true);
    setActionError(null);
    setNotice(null);
    try {
      const artifact = await domainCenterService.retrieveCertificateArtifact(certificate.id);
      await downloadCertificateArtifact(artifact);
      setNotice(t('admin.domainCenter.certificates.artifact.downloaded', 'Certificate ZIP downloaded.'));
    } catch (cause) {
      const errorKey = certificateArtifactErrorKey(cause);
      setActionError(
        errorKey
          ? t(errorKey, {
              defaultValue: t('admin.domainCenter.certificates.artifact.errors.download', 'Certificate ZIP could not be downloaded'),
            })
          : resolveProblemMessage(
              cause,
              t,
              cause instanceof DomainSdkCapabilityError
                ? t(
                    'admin.domainCenter.certificates.artifact.errors.unavailable',
                    'This API version cannot package the certificate archive.',
                  )
                : t('admin.domainCenter.certificates.artifact.errors.download', 'Certificate ZIP could not be downloaded'),
            ),
      );
    } finally {
      setDownloading(false);
    }
  };

  // ---- Derived presentation ------------------------------------------------

  const phase: IssuePhase = certificate === null
    ? 'authorizing'
    : isCertificateServing(certificate.status)
      ? 'issued'
      : isCertificateIssuanceFailure(certificate.status)
        ? 'failed'
        : 'issuing';
  const busyPhase = certificate !== null && phase === 'issuing' && !awaitingOperator;
  const archive = certificate ? certificateArchiveState(certificate) : { kind: 'unknown' as const };
  const canGenerate = certificate !== null
    && authorizationState === 'ready'
    && challengeActionState === 'pending'
    && !recordsExpired
    && phase === 'issuing';

  const settledCallback = useCallback(() => onSettled?.(), [onSettled]);
  useEffect(() => {
    if (phase === 'issued' || phase === 'failed') {
      settledCallback();
    }
  }, [phase, settledCallback]);

  const domainError = errors.domain
    ? t(errors.domain, 'Enter a domain you control, for example app.example.com or *.example.com')
    : undefined;

  return (
    <DomainFormDialog
      wide
      busy={busy}
      onClose={onClose}
      title={t('admin.domainCenter.certificates.issue.title', 'Issue a certificate')}
      description={t(
        'admin.domainCenter.certificates.issue.description',
        'One domain at a time. Add the TXT record we generate at your DNS provider, then issue the certificate — no DNS cloud account is needed.',
      )}
      footer={
        <>
          {certificate === null ? (
            <DomainSecondaryButton onClick={onClose} disabled={busy}>
              {t('common.actions.cancel', 'Cancel')}
            </DomainSecondaryButton>
          ) : (
            <DomainSecondaryButton onClick={onClose}>
              {t('common.actions.close', 'Close')}
            </DomainSecondaryButton>
          )}
          {certificate === null ? (
            <DomainPrimaryButton onClick={() => void submitAuthorization()} disabled={busy}>
              {busy
                ? t('admin.domainCenter.certificates.submitting', 'Requesting...')
                : t('admin.domainCenter.certificates.authorize.action', 'Get the TXT authorization')}
            </DomainPrimaryButton>
          ) : (
            <DomainPrimaryButton
              onClick={() => void generateCertificate()}
              disabled={busy || !canGenerate}
            >
              <ShieldCheck className="h-4 w-4" />
              {busy && phase === 'issuing'
                ? t('admin.domainCenter.certificates.authorize.releasing', 'Releasing validation…')
                : t('admin.domainCenter.certificates.authorize.issue', 'Issue the certificate')}
            </DomainPrimaryButton>
          )}
        </>
      }
    >
      {/* Step 1 — one domain */}
      <section className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
        <header className="flex items-start gap-2">
          <StepBadge index={1} done={certificate !== null} />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              {t('admin.domainCenter.certificates.issue.domainStep', 'Enter the domain to certify')}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(
                'admin.domainCenter.certificates.issue.domainStepHint',
                'One hostname per certificate. A leading *. issues a wildcard, which always covers its apex through DNS-01.',
              )}
            </p>
          </div>
        </header>

        <div
          className="flex flex-col gap-1"
          data-domain-field="domain"
        >
          {/* A raw input with an explicit <label for>, not the shared
              DomainField: the association must survive the step lock, when the
              input is disabled and the dialog explains why. */}
          <label
            htmlFor="domain-certificate-issue-domain"
            className="text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            <span>
              {t('admin.domainCenter.certificates.issue.domainLabel', 'Domain')}
              <span className="ml-0.5 text-red-500">*</span>
            </span>
          </label>
          <input
            id="domain-certificate-issue-domain"
            type="text"
            autoFocus
            disabled={busy || certificate !== null}
            value={form.domain}
            placeholder="app.example.com"
            onChange={(event) => {
              setForm((current) => ({ ...current, domain: event.target.value }));
              setErrors((current) => ({ ...current, domain: '' }));
            }}
            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-lobster-500 focus:ring-2 focus:ring-lobster-500/15 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-[#121212] dark:text-white"
          />
          {domainError ? (
            <span role="alert" className="text-[11px] font-normal text-red-600 dark:text-red-400">
              {domainError}
            </span>
          ) : entry.wildcard ? (
            <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
              {t(
                'admin.domainCenter.certificates.issue.wildcardHint',
                'Wildcard: the certificate covers {{apex}} and every one-level subdomain.',
                { apex: entry.apexHostname || '…' },
              )}
            </span>
          ) : null}
        </div>

        {suggestions.length > 0 && certificate === null ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('admin.domainCenter.certificates.issue.registered', 'Registered:')}
            </span>
            {suggestions.map((suggestion: CertificateHostnameSuggestion) => (
              <button
                key={suggestion.hostname}
                type="button"
                disabled={busy}
                onClick={() => setForm((current) => ({ ...current, domain: suggestion.hostname }))}
                title={
                  suggestion.verified
                    ? t('admin.domainCenter.status.verified', 'Verified')
                    : t(
                        'admin.domainCenter.certificates.fields.suggestionManualUnverified',
                        'Not pre-verified — DNS-01 will confirm ownership',
                      )
                }
                className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700 transition hover:border-lobster-400 hover:text-lobster-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
              >
                {suggestion.hostname}
              </button>
            ))}
          </div>
        ) : hostnameHintsLoading && certificate === null ? (
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {t('admin.domainCenter.certificates.loadingHostnames', 'Loading hostnames...')}
          </span>
        ) : null}

        {domainTyped && entry.valid && certificate === null ? (
          <dl className="grid gap-x-3 gap-y-1 text-[11px] md:grid-cols-[7rem_1fr]">
            <dt className="text-slate-500 dark:text-slate-400">
              {t('admin.domainCenter.certificates.issue.planIdentifier', 'Certificate covers')}
            </dt>
            <dd className="break-all font-mono text-slate-800 dark:text-slate-100">
              {entry.wildcard ? `${entry.identifier}, ${entry.apexHostname}` : entry.identifier}
            </dd>
            <dt className="text-slate-500 dark:text-slate-400">
              {t('admin.domainCenter.certificates.issue.planName', 'Certificate name')}
            </dt>
            <dd className="break-all font-mono text-slate-800 dark:text-slate-100">{entry.certName}</dd>
            <dt className="text-slate-500 dark:text-slate-400">
              {t('admin.domainCenter.certificates.issue.planMethod', 'Validation')}
            </dt>
            <dd className="text-slate-800 dark:text-slate-100">
              {t(
                'admin.domainCenter.certificates.issue.planMethodValue',
                'DNS-01 — you publish the TXT record at your DNS provider',
              )}
            </dd>
          </dl>
        ) : null}

        {certificate === null ? (
          <details className="rounded-lg border border-slate-100 px-3 py-2 dark:border-white/5">
            <summary className="cursor-pointer text-[11px] font-medium text-slate-600 dark:text-slate-300">
              {t('admin.domainCenter.certificates.issue.advanced', 'Advanced settings')}
            </summary>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <DomainField label={t('admin.domainCenter.certificates.fields.caProfile', 'Certificate authority')}>
                <DomainSelect
                  value={form.caProfile}
                  disabled={busy}
                  onChange={(value) => setForm((current) => ({ ...current, caProfile: value }))}
                  options={[
                    { value: 'LETS_ENCRYPT_PRODUCTION', label: t('admin.domainCenter.status.caProduction', "Let's Encrypt") },
                    { value: 'LETS_ENCRYPT_STAGING', label: t('admin.domainCenter.status.caStaging', "Let's Encrypt staging") },
                  ]}
                />
              </DomainField>
              <DomainField label={t('admin.domainCenter.certificates.fields.keyAlgorithm', 'Key algorithm')}>
                <DomainSelect
                  value={form.preferredKeyAlgorithm}
                  disabled={busy}
                  onChange={(value) => setForm((current) => ({ ...current, preferredKeyAlgorithm: value }))}
                  options={[
                    { value: 'RSA', label: 'RSA 2048' },
                    { value: 'ECDSA', label: 'ECDSA P-256' },
                  ]}
                />
              </DomainField>
              <DomainField
                label={t('admin.domainCenter.certificates.fields.renewBeforeDays', 'Renew before expiry (days)')}
                hint={t('admin.domainCenter.certificates.fields.renewBeforeHint', '7–90; floored at one third of the lifetime')}
                error={errors.renewBeforeDays ? t(errors.renewBeforeDays, 'Invalid renewal window') : undefined}
              >
                <DomainTextInput
                  mono
                  inputMode="numeric"
                  disabled={busy}
                  value={form.renewBeforeDays}
                  onChange={(value) => setForm((current) => ({ ...current, renewBeforeDays: value }))}
                  placeholder="30"
                />
              </DomainField>
              <div className="flex items-end">
                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={form.autoRenew}
                    disabled={busy}
                    onChange={(event) => setForm((current) => ({ ...current, autoRenew: event.target.checked }))}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-lobster-500 focus:ring-lobster-500"
                  />
                  <span className="leading-5">
                    {t('admin.domainCenter.certificates.fields.autoRenew', 'Keep this certificate renewed automatically (recommended)')}
                  </span>
                </label>
              </div>
            </div>
          </details>
        ) : null}
      </section>

      {actionError ? <DomainInlineNotice tone="danger" title={actionError} /> : null}
      {notice ? <DomainInlineNotice tone="success" title={notice} /> : null}

      {/* Step 2 — the TXT authorization */}
      {certificate !== null && phase === 'issuing' ? (
        <section className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
          <header className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-2">
              <StepBadge index={2} done={authorizationState === 'ready' && challengeActionState !== 'pending'} />
              <div className="min-w-0">
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {t('admin.domainCenter.certificates.authorize.title', 'TXT authorization')}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t(
                    'admin.domainCenter.certificates.authorize.hint',
                    'Add this record at your DNS provider exactly as shown. The platform never guesses why a check fails: publish it, then issue the certificate.',
                  )}
                </p>
              </div>
            </div>
            <DomainSecondaryButton onClick={() => void refreshAuthorization()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('admin.domainCenter.certificates.authorize.refresh', 'Refresh')}
            </DomainSecondaryButton>
          </header>

          {authorizationState === 'ready' && rows.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {rows.map((row: ManualTxtRecordRow) => (
                <TxtRecordCard key={row.key} row={row} apexHostname={entry.apexHostname} now={now} />
              ))}
            </ul>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 px-3 py-3 text-[11px] text-slate-500 dark:border-white/10 dark:text-slate-400">
              {authorizationState === 'preparing'
                ? t(
                    'admin.domainCenter.certificates.authorize.preparing',
                    'Preparing the challenge… the record appears here as soon as the order is placed (usually a few seconds).',
                  )
                : authorizationState === 'released'
                  ? t(
                      'admin.domainCenter.certificates.manual.releasedWaiting',
                      'The records are published. Waiting for the certificate authority to validate them.',
                    )
                  : authorizationState === 'expired'
                    ? t(
                        'admin.domainCenter.certificates.manual.expired',
                        'These records have expired. Start a new order to receive a fresh record.',
                      )
                    : authorizationState === 'unavailable'
                      ? resolveProblemMessage(
                          presentationError,
                          t,
                          t(
                            'admin.domainCenter.certificates.authorize.unavailable',
                            'The TXT instructions could not be read from this API version.',
                          ),
                        )
                      : t(
                          'admin.domainCenter.certificates.manual.waiting',
                          'The challenge records appear as soon as the certificate authority order is prepared.',
                        )}
            </div>
          )}

          {authorizationState === 'ready' ? (
            <div className="flex flex-wrap items-center gap-2">
              {recordsExpired ? (
                <DomainSecondaryButton onClick={reuseInput}>
                  {t('admin.domainCenter.certificates.manual.expiredAction', 'Start a new order')}
                </DomainSecondaryButton>
              ) : null}
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {challengeActionState === 'pending'
                  ? t(
                      'admin.domainCenter.certificates.authorize.pendingHint',
                      'Published? Press “Issue the certificate”. If the record is not visible yet, the platform tells you before asking the CA.',
                    )
                  : t('admin.domainCenter.certificates.manual.statusInvalid', 'The challenge is invalid.')}
              </span>
            </div>
          ) : null}

          {busyPhase ? (
            <div role="status" aria-live="polite" className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <DomainStatusPill
                label={t('admin.domainCenter.certificates.progress.phaseWaiting', 'Waiting for the certificate authority')}
                tone="info"
              />
              <span>
                {t('admin.domainCenter.certificates.progress.attempt', 'Check {{attempt}} of {{max}}', {
                  attempt,
                  max: ISSUANCE_POLL_MAX_ATTEMPTS,
                })}
              </span>
              {pollStop.reason === 'hidden' ? (
                <span className="text-amber-600 dark:text-amber-300">
                  {t('admin.domainCenter.certificates.progress.paused', 'Polling paused while this tab is in the background; it resumes when you return.')}
                </span>
              ) : null}
              {pollStop.reason === 'exhausted' ? (
                <span className="text-amber-600 dark:text-amber-300">
                  {t(
                    'admin.domainCenter.certificates.progress.exhausted',
                    'Still not active after {{max}} checks. The order continues on the server; refresh the list to see the final state.',
                    { max: ISSUANCE_POLL_MAX_ATTEMPTS },
                  )}
                </span>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Failure */}
      {certificate !== null && phase === 'failed' ? (
        <DomainInlineNotice
          tone="danger"
          title={t('admin.domainCenter.certificates.result.failedTitle', 'Issuance failed for {{name}}', {
            name: certificate.certName,
          })}
          description={t(
            'admin.domainCenter.certificates.result.failedDescription',
            'The order stopped before the CA accepted it. A new order generates a new TXT record, so publish the new one instead of reusing the old value.',
          )}
        />
      ) : null}
      {certificate !== null && phase === 'failed' ? (
        <div className="flex flex-wrap gap-2">
          <DomainSecondaryButton onClick={reuseInput}>
            {t('admin.domainCenter.certificates.result.retryWithSameDomain', 'Start a new order for this domain')}
          </DomainSecondaryButton>
        </div>
      ) : null}

      {/* Step 3 — download */}
      {certificate !== null && phase === 'issued' ? (
        <section className="flex flex-col gap-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 dark:border-emerald-500/20 dark:bg-emerald-500/5">
          <header className="flex items-start gap-2">
            <StepBadge index={3} done />
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                {t('admin.domainCenter.certificates.result.title', 'Certificate issued')}
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {t(
                  'admin.domainCenter.certificates.result.downloadHint',
                  'The ZIP is packed on the server from the certificate library folder and keeps its folder structure.',
                )}
              </p>
            </div>
          </header>

          <dl className="grid gap-x-3 gap-y-1 text-[11px] md:grid-cols-[8rem_1fr]">
            <dt className="text-slate-500 dark:text-slate-400">
              {t('admin.domainCenter.certificates.result.issuer', 'Issuer')}
            </dt>
            <dd className="break-all text-slate-800 dark:text-slate-100">{certificate.issuer ?? '—'}</dd>
            <dt className="text-slate-500 dark:text-slate-400">
              {t('admin.domainCenter.certificates.result.validity', 'Validity')}
            </dt>
            <dd className="text-slate-800 dark:text-slate-100">
              {formatDomainDateTime(certificate.notBefore, locale)} → {formatDomainDateTime(certificate.notAfter, locale)}
            </dd>
            <dt className="text-slate-500 dark:text-slate-400">
              {t('admin.domainCenter.certificates.result.san', 'Names covered')}
            </dt>
            <dd className="break-all font-mono text-slate-800 dark:text-slate-100">
              {certificate.identifiers.join(', ')}
            </dd>
            <dt className="text-slate-500 dark:text-slate-400">
              {t('admin.domainCenter.certificates.archive.title', 'Archive')}
            </dt>
            <dd className="flex flex-wrap items-center gap-2">
              <DomainStatusPill
                label={translateDomainLabel(t, archiveStatusLabel(certificate.archiveStatus))}
                tone={archive.kind === 'archived' ? 'success' : archive.kind === 'failed' ? 'danger' : 'neutral'}
              />
              {archive.kind === 'archived' && archive.spaceId ? (
                <a
                  href={driveSpaceHref(archive.spaceId)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-lobster-600 underline-offset-2 hover:underline dark:text-lobster-300"
                >
                  <ExternalLink className="h-3 w-3" />
                  {t('admin.domainCenter.certificates.archive.open', 'Open drive space')}
                </a>
              ) : null}
            </dd>
          </dl>

          <div className="flex flex-wrap items-center gap-2">
            <DomainPrimaryButton onClick={() => void downloadArchive()} disabled={downloading}>
              <Download className={`h-4 w-4 ${downloading ? 'animate-pulse' : ''}`} />
              {downloading
                ? t('admin.domainCenter.certificates.artifact.downloading', 'Preparing ZIP…')
                : t('admin.domainCenter.certificates.artifact.download', 'Download certificate ZIP')}
            </DomainPrimaryButton>
            <DomainSecondaryButton onClick={reuseInput}>
              {t('admin.domainCenter.certificates.result.issueAnother', 'Issue another domain')}
            </DomainSecondaryButton>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(
                'admin.domainCenter.certificates.artifact.hint',
                'The ZIP contains the public certificate files. The private key stays in the secret manager and is never downloaded.',
              )}
            </span>
          </div>
        </section>
      ) : null}

      {phase !== 'issued' && certificate !== null && phase !== 'failed' ? (
        <button
          type="button"
          onClick={reuseInput}
          className="self-start text-[11px] text-slate-500 underline-offset-2 transition hover:text-lobster-600 hover:underline dark:text-slate-400"
        >
          {t('admin.domainCenter.certificates.issue.startOver', 'Certify a different domain instead')}
        </button>
      ) : null}
    </DomainFormDialog>
  );
}

/** A numbered step marker that turns into a check when the step is finished. */
function StepBadge({ index, done = false }: { index: number; done?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
        done
          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
          : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
      }`}
    >
      {done ? <FileCheck2 className="h-3 w-3" /> : index}
    </span>
  );
}

/**
 * One TXT record, shaped like the provider console that has to accept it.
 *
 * The two fields a DNS provider asks for — the owner and the value — each get
 * their own copy control, and the owner is additionally shown relative to the
 * apex, because providers disagree about whether the "host" field wants
 * `_acme-challenge` or the fully qualified name. Showing both, each copyable, is
 * what removes the retyping this flow used to require.
 */
function TxtRecordCard({
  row,
  apexHostname,
  now,
}: {
  row: ManualTxtRecordRow;
  apexHostname: string | undefined;
  now: number;
}) {
  const { t } = useTranslation();
  const owner = splitRecordOwner(row.recordName, apexHostname);
  const remaining = presentationSecondsRemaining(row.expiresAt, now);

  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-[#121212]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200">
          <KeyRound className="h-3.5 w-3.5 text-slate-400" />
          {row.identifier}
          <DomainStatusPill
            label={`${row.recordType}${owner ? ` · ${owner.relative}` : ''}`}
            tone="neutral"
          />
        </span>
        {remaining === undefined ? null : (
          <span className={`text-[11px] ${remaining === 0 ? 'font-semibold text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}`}>
            {remaining === 0
              ? t('admin.domainCenter.certificates.manual.expiredBadge', 'Expired')
              : t('admin.domainCenter.certificates.manual.expiresIn', 'Expires in {{countdown}}', {
                  countdown: formatCountdown(remaining),
                })}
          </span>
        )}
      </div>

      <div className="mt-2 grid gap-2">
        <RecordValue
          label={t('admin.domainCenter.certificates.manual.recordName', 'Record name')}
          value={row.recordName}
          copyLabel={t('admin.domainCenter.certificates.authorize.copyName', 'Copy record name')}
        />
        {owner && owner.relative !== row.recordName ? (
          <RecordValue
            label={t('admin.domainCenter.certificates.manual.relativeName', 'Host (relative to the zone)')}
            value={owner.relative}
            copyLabel={t('admin.domainCenter.certificates.authorize.copyRelativeName', 'Copy host name')}
          />
        ) : null}
        <RecordValue
          label={t('admin.domainCenter.certificates.manual.recordValue', 'Value')}
          value={row.recordValue}
          copyLabel={t('admin.domainCenter.certificates.authorize.copyValue', 'Copy record value')}
          copyValue={manualTxtValuePayload(row)}
        />
      </div>
    </li>
  );
}

function RecordValue({
  label,
  value,
  copyLabel,
  copyValue,
}: {
  label: string;
  value: string;
  copyLabel: string;
  /** The exact bytes to copy when they differ from the rendered text. */
  copyValue?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <div className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-slate-500">{label}</div>
        <div className="mt-0.5 break-all rounded-md bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-800 dark:bg-white/5 dark:text-slate-100">
          {value}
        </div>
      </div>
      <span className="pt-3">
        <DomainCopyButton
          value={copyValue ?? value}
          label={copyLabel}
          copiedLabel={t('admin.domainCenter.certificates.manual.copied', 'Copied')}
          failedLabel={t('admin.domainCenter.certificates.manual.copyFailed', 'Copy failed; select the value and copy it manually')}
        />
      </span>
    </div>
  );
}
