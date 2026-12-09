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
 * Nothing is inferred silently: changing the domain starts a new order (and
 * therefore a new TXT), and the advanced settings only change how the next order
 * is placed.
 *
 * This file owns presentation and sequencing only. What a certificate *means*
 * (when a poll stops, what an archive state reads as, how a record renders) is a
 * projection of `domainCertificateIssuance`; moving bytes is
 * `useCertificateResources`; the request shape is `domainValidation`; and the
 * command itself goes through `domainCenterService`.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';

import {
  certificateArtifactDownloadUrl,
  downloadCertificateArtifact,
} from '../domainCertificateArtifact';
import {
  buildManualTxtRows,
  certificateArchiveState,
  certificateDomainSuggestions,
  certificateProblemI18nKey,
  domainAuthorizationState,
  driveSpaceHref,
  formatCountdown,
  isCertificateIssuanceFailure,
  isCertificateServing,
  manualChallengeActionState,
  manualTxtValuePayload,
  multiValueRecordNames,
  parsePresentationMode,
  parsePresentationPendingReason,
  presentationSecondsRemaining,
  resolveCertificateDomainEntry,
  type CertificateArchiveState,
  type CertificateHostnameSuggestion,
  type CertificatePresentationPendingReason,
  type DomainAuthorizationState,
  type ManualChallengeActionState,
  type ManualTxtRecordRow,
} from '../domainCertificateIssuance';
import { domainCenterService } from '../domainService';
import { formatDomainDateTime } from '../domainFormat';
import { archiveStatusLabel, translateDomainLabel } from '../domainLabels';
import type {
  DomainAcmeAccount,
  DomainCertificate,
  DomainCertificateChallengeCheck,
  DomainCertificateStatus,
  DomainHostname,
} from '../domainTypes';
import {
  CERTIFICATE_FOLLOW_MAX_ATTEMPTS,
  useCertificateFollow,
  useCertificatePresentation,
  useCountdownClock,
} from '../hooks/useCertificateResources';
import { resolveCertificateArtifactMessage } from '../hooks/useCertificateActions';
import {
  SINGLE_CERTIFICATE_FORM_FIELD_ORDER,
  firstDomainFieldError,
  toCreateSingleCertificateInput,
  validateSingleCertificateForm,
  type DomainFieldErrors,
  type DomainSingleCertificateForm,
} from '../domainValidation';
import { DomainCopyButton } from './DomainCopyButton';
import {
  DomainFormDialog,
  DomainInlineNotice,
  DomainPrimaryButton,
  DomainSecondaryButton,
  DomainSelect,
  DomainStatusPill,
  DomainTextInput,
  focusDomainField,
} from './domainUi';

/** How many registered hostnames are offered as paste shortcuts. */
const DOMAIN_SUGGESTION_LIMIT = 4;

const EMPTY_FORM: DomainSingleCertificateForm = {
  domain: '',
  caProfile: 'LETS_ENCRYPT_PRODUCTION',
  acmeAccountId: '',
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

function issuePhaseOf(certificate: DomainCertificate | null): IssuePhase {
  if (certificate === null) {
    return 'authorizing';
  }
  if (isCertificateServing(certificate.status)) {
    return 'issued';
  }
  return isCertificateIssuanceFailure(certificate.status) ? 'failed' : 'issuing';
}

/** Whether an order that has not settled still waits for the operator's records. */
function isOrderPending(status: DomainCertificateStatus | undefined): boolean {
  if (status === undefined) {
    return false;
  }
  return !isCertificateServing(status) && !isCertificateIssuanceFailure(status);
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
  const { t } = useTranslation();
  const [form, setForm] = useState<DomainSingleCertificateForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<DomainFieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [requested, setRequested] = useState<DomainCertificate | null>(null);
  const [presentationRevision, setPresentationRevision] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [acmeAccounts, setAcmeAccounts] = useState<readonly DomainAcmeAccount[]>([]);
  const [acmeAccountsLoading, setAcmeAccountsLoading] = useState(true);
  const [acmeAccountsError, setAcmeAccountsError] = useState<string | null>(null);
  // Read-only DNS self-check of the published TXT values. Separate from the
  // release command so "check my DNS" never spends a CA validation allowance.
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<DomainCertificateChallengeCheck | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const now = useCountdownClock();
  const dialogRef = useRef<HTMLDivElement | null>(null);

  // The account list is what lets the operator see which CA identity the
  // certificate will be issued under. It is read once per dialog: the set
  // changes only by an administrative act on the CA accounts page, and a failed
  // read must not block issuance (the service still resolves a default).
  useEffect(() => {
    let cancelled = false;
    setAcmeAccountsLoading(true);
    setAcmeAccountsError(null);
    domainCenterService
      .listAcmeAccounts({ pageSize: 50 })
      .then((page) => {
        if (cancelled) {
          return;
        }
        setAcmeAccounts(page.items ?? []);
      })
      .catch((cause: unknown) => {
        if (cancelled) {
          return;
        }
        setAcmeAccountsError(
          resolveProblemMessage(
            cause,
            t,
            t('admin.domainCenter.certificates.issue.accountsUnavailable', 'CA accounts could not be read'),
          ),
        );
      })
      .finally(() => {
        if (!cancelled) {
          setAcmeAccountsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // `t` is intentionally excluded: the read happens once per dialog, and
    // `t` changing identity (locale switch) must not refetch the account list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const entry = useMemo(() => resolveCertificateDomainEntry(form.domain), [form.domain]);
  const domainTyped = form.domain.trim().length > 0;
  const suggestions = useMemo(
    () => certificateDomainSuggestions(hostnameHints, { limit: DOMAIN_SUGGESTION_LIMIT }),
    [hostnameHints],
  );

  // The order is followed only once a record has been prepared: polling it
  // while it still waits on the operator spends requests on a state only the
  // operator can leave.
  const follow = useCertificateFollow({
    certificate: requested,
    awaitingOperator: false,
    onSettled,
  });
  const certificate = follow.certificate;
  const presentationRead = useCertificatePresentation({
    certificateId: certificate?.id,
    status: certificate?.status,
    revision: presentationRevision,
  });
  const presentation = presentationRead.presentation;
  const presentationMode = parsePresentationMode(certificate?.presentationMode);

  // Parked: the records exist, nobody published them yet.
  const awaitingOperator = presentationMode === 'MANUAL'
    && (presentation?.items.length ?? 0) > 0
    && presentation?.presentationReleased !== true
    && isOrderPending(certificate?.status);

  const phase = issuePhaseOf(certificate);

  const restartFollowAfterRelease = () => {
    setPresentationRevision((revision) => revision + 1);
    follow.restartPolling();
  };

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
      setRequested(created);
      setCheckResult(null);
      setCheckError(null);
      setPresentationRevision((revision) => revision + 1);
      setNotice(
        t(
          'admin.domainCenter.certificates.authorize.created',
          'Order created for {{domain}}. The TXT record below is the proof the CA will check.',
          { domain: entry.identifier },
        ),
      );
    } catch (cause) {
      // A refusal the operator can act on (no CA account, a foreign account, a
      // domain that belongs to someone else) is named by the backend's own code;
      // the generic `errors.result.40001` translation would hide the instruction.
      const problemKey = certificateProblemI18nKey(cause);
      setActionError(
        problemKey === undefined
          ? resolveProblemMessage(
              cause,
              t,
              t('admin.domainCenter.certificates.errors.issue', 'Certificate could not be requested'),
            )
          : t(problemKey),
      );
    } finally {
      setBusy(false);
    }
  };

  /**
   * Drops the current order and returns to the domain field.
   *
   * A new order means a new TXT value, so everything derived from the previous
   * one is dropped rather than left on screen to be pasted by mistake.
   */
  const startOver = () => {
    setRequested(null);
    setActionError(null);
    setNotice(null);
    setCheckResult(null);
    setCheckError(null);
    setPresentationRevision((revision) => revision + 1);
    dialogRef.current?.querySelector<HTMLInputElement>('[data-domain-field="domain"]')?.focus();
  };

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
      restartFollowAfterRelease();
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

  const refreshAuthorization = async () => {
    if (!certificate) {
      return;
    }
    setActionError(null);
    try {
      follow.setCertificate(await domainCenterService.retrieveCertificate(certificate.id));
      presentationRead.reload();
    } catch (cause) {
      setActionError(resolveProblemMessage(cause, t, t('admin.domainCenter.errors.load', 'Request failed')));
    }
  };

  /**
   * Asks the platform whether the TXT values are visible yet.
   *
   * Never releases the order: a DNS check that has not propagated must be
   * repeatable without spending a CA failed-validation allowance.
   */
  const checkDns = async () => {
    if (!certificate) {
      return;
    }
    setChecking(true);
    setCheckError(null);
    try {
      setCheckResult(await domainCenterService.checkCertificateChallenges(certificate.id));
    } catch (cause) {
      setCheckResult(null);
      const problemKey = certificateProblemI18nKey(cause);
      setCheckError(
        problemKey === undefined
          ? resolveProblemMessage(
              cause,
              t,
              t(
                'admin.domainCenter.certificates.authorize.checkFailed',
                'The DNS check could not be completed. Try again in a moment.',
              ),
            )
          : t(problemKey),
      );
    } finally {
      setChecking(false);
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
      setNotice(
        certificateArtifactDownloadUrl(artifact) !== undefined
          ? t(
              'admin.domainCenter.certificates.artifact.downloadedPacked',
              'Certificate ZIP downloaded — packed on the server from the certificate library folder.',
            )
          : t('admin.domainCenter.certificates.artifact.downloaded', 'Certificate ZIP downloaded.'),
      );
    } catch (cause) {
      setActionError(resolveCertificateArtifactMessage(cause, t));
    } finally {
      setDownloading(false);
    }
  };

  // ---- Derived presentation ------------------------------------------------

  const rows = useMemo(
    () => buildManualTxtRows(presentation ?? undefined, { apexHostname: entry.apexHostname }),
    [presentation, entry.apexHostname],
  );
  const authorizationState: DomainAuthorizationState = domainAuthorizationState({
    presentation: presentation ?? undefined,
    rows,
    now,
    error: presentationRead.error,
  });
  const challengeActionState = manualChallengeActionState(rows);
  const presentationPendingReason = parsePresentationPendingReason(presentation?.pendingReason);
  const recordsExpired = rows.some((row) => presentationSecondsRemaining(row.expiresAt, now) === 0);
  const archive: CertificateArchiveState = certificate
    ? certificateArchiveState(certificate)
    : { kind: 'unknown' };
  const canGenerate = certificate !== null
    && authorizationState === 'ready'
    && challengeActionState === 'pending'
    && !recordsExpired
    && phase === 'issuing';
  // A disabled primary button with no explanation is indistinguishable from a
  // broken one: the operator sees a successful DNS check and a button that does
  // nothing. Say which condition is missing.
  const generateBlockedReason =
    requested === null || canGenerate || phase === 'issued'
      ? null
      : authorizationState === 'released'
        ? t(
            'admin.domainCenter.certificates.authorize.blockedReleased',
            'Validation has been released — waiting for the certificate authority to check the TXT record.',
          )
        : recordsExpired
          ? t(
              'admin.domainCenter.certificates.authorize.blockedExpired',
              'The TXT records have expired. Start a new order for this domain.',
            )
          : challengeActionState === 'invalid'
            ? t(
                'admin.domainCenter.certificates.authorize.blockedInvalid',
                'The challenge was rejected. Start a new order for this domain.',
              )
            : t(
                'admin.domainCenter.certificates.authorize.blockedPreparing',
                'Preparing the challenge… the issue button unlocks when the TXT record is ready.',
              );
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
          {generateBlockedReason ? (
            <span className="mr-auto max-w-[30rem] text-[11px] leading-4 text-slate-500 dark:text-slate-400">
              {generateBlockedReason}
            </span>
          ) : null}
          {requested === null ? (
            <DomainSecondaryButton onClick={onClose} disabled={busy}>
              {t('common.actions.cancel', 'Cancel')}
            </DomainSecondaryButton>
          ) : (
            <DomainSecondaryButton onClick={onClose}>
              {t('common.actions.close', 'Close')}
            </DomainSecondaryButton>
          )}
          {requested === null ? (
            <DomainPrimaryButton onClick={() => void submitAuthorization()} disabled={busy}>
              {busy
                ? t('admin.domainCenter.certificates.submitting', 'Requesting...')
                : t('admin.domainCenter.certificates.authorize.action', 'Get the TXT authorization')}
            </DomainPrimaryButton>
          ) : (
            <DomainPrimaryButton onClick={() => void generateCertificate()} disabled={busy || !canGenerate}>
              <ShieldCheck className="h-4 w-4" />
              {busy && phase === 'issuing'
                ? t('admin.domainCenter.certificates.authorize.releasing', 'Releasing validation…')
                : t('admin.domainCenter.certificates.authorize.issue', 'Issue the certificate')}
            </DomainPrimaryButton>
          )}
        </>
      }
    >
      <DomainInputSection
        busy={busy}
        locked={requested !== null}
        form={form}
        entry={entry}
        domainError={domainError}
        domainTyped={domainTyped}
        suggestions={suggestions}
        hostnameHintsLoading={hostnameHintsLoading}
        acmeAccounts={acmeAccounts}
        acmeAccountsLoading={acmeAccountsLoading}
        acmeAccountsError={acmeAccountsError}
        onDomainChange={(value) => {
          setForm((current) => ({ ...current, domain: value }));
          setErrors((current) => ({ ...current, domain: '' }));
        }}
        onDomainPick={(domain) => setForm((current) => ({ ...current, domain }))}
        onSettingsChange={(patch) => {
          setForm((current) => {
            const next = { ...current, ...patch };
            // A selected account belongs to one CA profile. Switching the authority
            // must not leave a pin that names an account of the other directory —
            // the order would be refused after the operator believed it was placed.
            if (patch.caProfile !== undefined && patch.caProfile !== current.caProfile) {
              next.acmeAccountId = '';
            }
            return next;
          });
        }}
      />

      {actionError ? <DomainInlineNotice tone="danger" title={actionError} /> : null}
      {notice ? <DomainInlineNotice tone="success" title={notice} /> : null}

      {certificate !== null && phase === 'issuing' ? (
        <AuthorizationSection
          rows={rows}
          state={authorizationState}
          presentationPendingReason={presentationPendingReason}
          challengeActionState={challengeActionState}
          apexHostname={entry.apexHostname}
          now={now}
          attempt={follow.attempt}
           awaitingOperator={awaitingOperator}
           stoppedBecause={follow.stopReason}
           busy={busy}
           checking={checking}
           checkResult={checkResult}
           checkError={checkError}
           onCheck={() => void checkDns()}
           presentationError={presentationRead.error}
           orderError={presentation?.error}
           onRefresh={() => void refreshAuthorization()}
           onStartOver={startOver}
        />
      ) : null}

      {certificate !== null && phase === 'failed' ? (
        <FailureSection certificate={certificate} onStartOver={startOver} />
      ) : null}

      {certificate !== null && phase === 'issued' ? (
        <IssuedSection
          certificate={certificate}
          archive={archive}
          downloading={downloading}
          onDownload={() => void downloadArchive()}
          onIssueAnother={startOver}
        />
      ) : null}

      {requested !== null && phase !== 'issued' && phase !== 'failed' ? (
        <button
          type="button"
          onClick={startOver}
          className="self-start text-[11px] text-slate-500 underline-offset-2 transition hover:text-lobster-600 hover:underline dark:text-slate-400"
        >
          {t('admin.domainCenter.certificates.issue.startOver', 'Certify a different domain instead')}
        </button>
      ) : null}
    </DomainFormDialog>
  );
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

function DomainInputSection({
  busy,
  locked,
  form,
  entry,
  domainError,
  domainTyped,
  suggestions,
  hostnameHintsLoading,
  acmeAccounts,
  acmeAccountsLoading,
  acmeAccountsError,
  onDomainChange,
  onDomainPick,
  onSettingsChange,
}: {
  busy: boolean;
  locked: boolean;
  form: DomainSingleCertificateForm;
  entry: ReturnType<typeof resolveCertificateDomainEntry>;
  domainError: string | undefined;
  domainTyped: boolean;
  suggestions: readonly CertificateHostnameSuggestion[];
  hostnameHintsLoading: boolean;
  acmeAccounts: readonly DomainAcmeAccount[];
  acmeAccountsLoading: boolean;
  acmeAccountsError: string | null;
  onDomainChange: (value: string) => void;
  onDomainPick: (value: string) => void;
  onSettingsChange: (patch: Partial<DomainSingleCertificateForm>) => void;
}) {
  const { t } = useTranslation();
  // Only an ACTIVE account of the authority being requested can answer the
  // order: offering a staging account while production is selected would let the
  // operator pick a pin the service refuses.
  const matchingAccounts = useMemo(
    () =>
      acmeAccounts.filter(
        (account) => account.status === 'ACTIVE' && account.caProfile === form.caProfile,
      ),
    [acmeAccounts, form.caProfile],
  );
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
      <header className="flex items-start gap-2">
        <StepBadge index={1} done={locked} />
        <div className="min-w-0">
          <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
            {t('admin.domainCenter.certificates.issue.domainStep', 'Enter the domain to certify')}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t(
              'admin.domainCenter.certificates.issue.domainStepHint',
              'One hostname per certificate. A leading *. covers that domain\'s subdomains through DNS-01; the bare domain is a separate certificate.',
            )}
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-1" data-domain-field="domain">
        {/* A raw input with an explicit <label for>, not the shared DomainField:
            the association must survive the step lock, when the input is disabled
            and the dialog explains why. */}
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
          disabled={busy || locked}
          value={form.domain}
          placeholder="app.example.com"
          onChange={(event) => onDomainChange(event.target.value)}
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
              'Wildcard: covers every one-level subdomain of {{apex}}. The bare domain itself is not included — request a separate certificate if you need it.',
              { apex: entry.apexHostname || '…' },
            )}
          </span>
        ) : null}
      </div>

      {suggestions.length > 0 && !locked ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('admin.domainCenter.certificates.issue.registered', 'Registered:')}
          </span>
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.hostname}
              type="button"
              disabled={busy}
              onClick={() => onDomainPick(suggestion.hostname)}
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
      ) : hostnameHintsLoading && !locked ? (
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          {t('admin.domainCenter.certificates.loadingHostnames', 'Loading hostnames...')}
        </span>
      ) : null}

      {domainTyped && entry.valid && !locked ? (
        <dl className="grid gap-x-3 gap-y-1 text-[11px] md:grid-cols-[7rem_1fr]">
          <dt className="text-slate-500 dark:text-slate-400">
            {t('admin.domainCenter.certificates.issue.planIdentifier', 'Certificate covers')}
          </dt>
          <dd className="break-all font-mono text-slate-800 dark:text-slate-100">
            {entry.identifier}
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

      {!locked ? (
        <details className="rounded-lg border border-slate-100 px-3 py-2 dark:border-white/5">
          <summary className="cursor-pointer text-[11px] font-medium text-slate-600 dark:text-slate-300">
            {t('admin.domainCenter.certificates.issue.advanced', 'Advanced settings')}
          </summary>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <AdvancedSetting label={t('admin.domainCenter.certificates.fields.caProfile', 'Certificate authority')}>
              <DomainSelect
                value={form.caProfile}
                disabled={busy}
                onChange={(value) => onSettingsChange({ caProfile: value })}
                options={[
                  {
                    value: 'LETS_ENCRYPT_PRODUCTION',
                    label: t('admin.domainCenter.status.caProduction', "Let's Encrypt"),
                  },
                  {
                    value: 'LETS_ENCRYPT_STAGING',
                    label: t('admin.domainCenter.status.caStaging', "Let's Encrypt staging"),
                  },
                ]}
              />
            </AdvancedSetting>
            <AdvancedSetting
              label={t('admin.domainCenter.certificates.fields.acmeAccount', 'CA account')}
              hint={
                acmeAccountsError ??
                (acmeAccountsLoading
                  ? t('admin.domainCenter.certificates.issue.accountsLoading', 'Reading CA accounts…')
                  : matchingAccounts.length === 0
                    ? t(
                        'admin.domainCenter.certificates.issue.accountsMissing',
                        'No account is registered for this authority. Certificate issuance will be refused until one is added on the CA accounts page.',
                      )
                    : t(
                        'admin.domainCenter.certificates.fields.acmeAccountHint',
                        'The CA identity that signs this certificate; shared by every certificate it issues.',
                      ))
              }
            >
              <DomainSelect
                value={matchingAccounts.some((account) => account.id === form.acmeAccountId) ? form.acmeAccountId : ''}
                disabled={busy || acmeAccountsLoading || matchingAccounts.length === 0}
                onChange={(value) => onSettingsChange({ acmeAccountId: value })}
                options={[
                  {
                    value: '',
                    label: t('admin.domainCenter.certificates.issue.accountsAutomatic', 'Automatic (this caller’s account)'),
                  },
                  ...matchingAccounts.map((account) => ({
                    value: account.id,
                    label: `${account.contactEmail}${account.isDefault ? ` · ${t('admin.domainCenter.acmeAccounts.defaultBadge', 'default')}` : ''}${account.ownerKind === 'PLATFORM' ? ` · ${t('admin.domainCenter.acmeAccounts.ownerPlatform', 'platform')}` : ''}`,
                  })),
                ]}
              />
            </AdvancedSetting>
            <AdvancedSetting label={t('admin.domainCenter.certificates.fields.keyAlgorithm', 'Key algorithm')}>
              <DomainSelect
                value={form.preferredKeyAlgorithm}
                disabled={busy}
                onChange={(value) => onSettingsChange({ preferredKeyAlgorithm: value })}
                options={[
                  { value: 'RSA', label: 'RSA 2048' },
                  { value: 'ECDSA', label: 'ECDSA P-256' },
                ]}
              />
            </AdvancedSetting>
            <AdvancedSetting
              label={t('admin.domainCenter.certificates.fields.renewBeforeDays', 'Renew before expiry (days)')}
              hint={t('admin.domainCenter.certificates.fields.renewBeforeHint', '7–90; floored at one third of the lifetime')}
            >
              <DomainTextInput
                mono
                inputMode="numeric"
                disabled={busy}
                value={form.renewBeforeDays}
                onChange={(value) => onSettingsChange({ renewBeforeDays: value })}
                placeholder="30"
              />
            </AdvancedSetting>
            <div className="flex items-end">
              <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={form.autoRenew}
                  disabled={busy}
                  onChange={(event) => onSettingsChange({ autoRenew: event.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-lobster-500 focus:ring-lobster-500"
                />
                <span className="leading-5">
                  {t(
                    'admin.domainCenter.certificates.fields.autoRenew',
                    'Keep this certificate renewed automatically (recommended)',
                  )}
                </span>
              </label>
            </div>
          </div>
        </details>
      ) : null}
    </section>
  );
}

function AdvancedSetting({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
      <span>{label}</span>
      {children}
      {hint ? (
        <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">{hint}</span>
      ) : null}
    </label>
  );
}

function AuthorizationSection({
  rows,
  state,
  presentationPendingReason,
  challengeActionState,
  apexHostname,
  now,
  attempt,
  awaitingOperator,
  stoppedBecause,
  busy,
  checking,
  checkResult,
  checkError,
  onCheck,
  presentationError,
  orderError,
  onRefresh,
  onStartOver,
}: {
  rows: ManualTxtRecordRow[];
  state: DomainAuthorizationState;
  presentationPendingReason: CertificatePresentationPendingReason | undefined;
  challengeActionState: ManualChallengeActionState;
  apexHostname: string;
  now: number;
  attempt: number;
  awaitingOperator: boolean;
  stoppedBecause: 'terminal' | 'awaitingOperator' | 'exhausted' | 'hidden' | 'aborted' | undefined;
  busy: boolean;
  checking: boolean;
  checkResult: DomainCertificateChallengeCheck | null;
  checkError: string | null;
  onCheck: () => void;
  presentationError: unknown;
  /** A failure code recorded on the order or challenge, when there is one. */
  orderError: string | undefined;
  onRefresh: () => void;
  onStartOver: () => void;
}) {
  const { t, i18n } = useTranslation();
  const released = state === 'released';
  const followMissing = !released && !awaitingOperator && stoppedBecause === 'awaitingOperator';
  const sharedRecordNames = multiValueRecordNames(rows);
  const wildcardIdentifier =
    rows.find((row) => row.identifier.startsWith('*.'))?.identifier ?? rows[0]?.identifier ?? '';
  const apexIdentifier =
    rows.find((row) => !row.identifier.startsWith('*.'))?.identifier ??
    rows[rows.length - 1]?.identifier ??
    '';
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <StepBadge index={2} done={released} />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              {t('admin.domainCenter.certificates.authorize.title', 'TXT authorization')}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(
                'admin.domainCenter.certificates.authorize.hint',
                'Add this record at your DNS provider exactly as shown, then press “Issue the certificate”. The platform never guesses why a check fails.',
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DomainSecondaryButton onClick={onCheck} disabled={checking || busy || rows.length === 0}>
            <CheckCircle2 className="h-3.5 w-3.5" />
            {checking
              ? t('admin.domainCenter.certificates.authorize.checking', 'Checking DNS…')
              : t('admin.domainCenter.certificates.authorize.check', 'Check DNS')}
          </DomainSecondaryButton>
          <DomainSecondaryButton onClick={onRefresh}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('admin.domainCenter.certificates.authorize.refresh', 'Refresh')}
          </DomainSecondaryButton>
        </div>
      </header>

      {rows.length > 0 ? (
        <>
          <ul className="flex flex-col gap-2">
            {rows.map((row) => (
              <TxtRecordCard key={row.key} row={row} apexHostname={apexHostname} now={now} />
            ))}
          </ul>
          {sharedRecordNames.length > 0 ? (
            <SectionHint>
              {t(
                'admin.domainCenter.certificates.authorize.sharedRecordHint',
                'A wildcard certificate covers both “{{wildcard}}” and “{{apex}}”. Both values use the same TXT record name “{{recordName}}” and must exist at the same time — this is one DNS record with two values, not a duplicate.',
                {
                  wildcard: wildcardIdentifier,
                  apex: apexIdentifier,
                  recordName: sharedRecordNames[0],
                },
              )}
            </SectionHint>
          ) : null}
        </>
      ) : null}

      {checkError ? <DomainInlineNotice tone="danger" title={checkError} /> : null}
      {orderError ? (
        <DomainInlineNotice
          tone="danger"
          title={t(
            'admin.domainCenter.certificates.authorize.orderFailed',
            'This order failed: {{code}}. Start a new order for this domain.',
            { code: orderError },
          )}
        />
      ) : null}
      {checkResult ? (
        checkResult.allVisible ? (
          <DomainInlineNotice
            tone="success"
            title={t(
              'admin.domainCenter.certificates.authorize.checkAllVisible',
              'DNS check passed — every TXT value is visible. You can issue the certificate now.',
            )}
            description={t(
              'admin.domainCenter.certificates.authorize.checkAllVisibleDetail',
              'Checked {{count}} TXT value(s) at {{time}}.',
              {
                count: checkResult.items.length,
                time: formatDomainDateTime(checkResult.checkedAt, i18n.resolvedLanguage ?? 'en-US'),
              },
            )}
          />
        ) : (
          <DomainInlineNotice
            tone="danger"
            title={t(
              'admin.domainCenter.certificates.authorize.checkMissing',
              'DNS check did not find {{count}} of {{total}} TXT value(s) yet. DNS may still be propagating; check again in a few minutes.',
              {
                count: checkResult.items.filter((item) => !item.visible).length,
                total: checkResult.items.length,
              },
            )}
            description={checkResult.items
              .filter((item) => !item.visible)
              .map((item) => `${item.identifier} → ${item.recordName}`)
              .join('；')}
          />
        )
      ) : null}

      {state !== 'ready' && !released ? (
        <SectionHint>
          {state === 'expired'
            ? t(
                'admin.domainCenter.certificates.manual.expired',
                'These records have expired. Start a new order to receive a fresh record.',
              )
            : state === 'blocked'
              ? presentationPendingReason === 'NO_ACME_ACCOUNT'
                ? t(
                    'admin.domainCenter.certificates.authorize.noAccount',
                    'No TXT record can be created yet: this account has no certificate authority account. Add one, then press “Refresh” — the record appears once the order is placed.',
                  )
                : t(
                    'admin.domainCenter.certificates.authorize.noOrder',
                    'This certificate has no order yet, so no record exists. Press “Refresh” after the order is requested again.',
                  )
            : state === 'unavailable'
              ? resolveProblemMessage(
                  presentationError,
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
        </SectionHint>
      ) : null}

      {released ? (
        <SectionHint>
          {t(
            'admin.domainCenter.certificates.manual.releasedWaiting',
            'The records are published. Waiting for the certificate authority to validate them.',
          )}
        </SectionHint>
      ) : null}

      {state === 'expired' ? (
        <div>
          <DomainSecondaryButton onClick={onStartOver}>
            {t('admin.domainCenter.certificates.manual.expiredAction', 'Start a new order')}
          </DomainSecondaryButton>
        </div>
      ) : null}

      {state === 'ready' ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {challengeActionState === 'pending'
            ? t(
                'admin.domainCenter.certificates.authorize.pendingHint',
                'Published? Press “Issue the certificate”. If the record is not visible yet, the platform tells you before asking the CA.',
              )
            : challengeActionState === 'valid'
              ? t(
                  'admin.domainCenter.certificates.manual.validatedHint',
                  'The challenge has already been validated. Press “Issue the certificate” to finish.',
                )
              : t('admin.domainCenter.certificates.manual.statusInvalid', 'The challenge is invalid.')}
        </p>
      ) : null}

      {followMissing || busy || stoppedBecause === 'hidden' || stoppedBecause === 'exhausted' ? (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400"
        >
          <DomainStatusPill
            label={t('admin.domainCenter.certificates.progress.phaseWaiting', 'Waiting for the certificate authority')}
            tone="info"
          />
          <span>
            {t('admin.domainCenter.certificates.progress.attempt', 'Check {{attempt}} of {{max}}', {
              attempt,
              max: CERTIFICATE_FOLLOW_MAX_ATTEMPTS,
            })}
          </span>
          {stoppedBecause === 'hidden' ? (
            <span className="text-amber-600 dark:text-amber-300">
              {t(
                'admin.domainCenter.certificates.progress.paused',
                'Polling paused while this tab is in the background; it resumes when you return.',
              )}
            </span>
          ) : null}
          {stoppedBecause === 'exhausted' ? (
            <span className="text-amber-600 dark:text-amber-300">
              {t(
                'admin.domainCenter.certificates.progress.exhausted',
                'Still not active after {{max}} checks. The order continues on the server; refresh the list to see the final state.',
                { max: CERTIFICATE_FOLLOW_MAX_ATTEMPTS },
              )}
            </span>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function FailureSection({
  certificate,
  onStartOver,
}: {
  certificate: DomainCertificate;
  onStartOver: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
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
      <div className="flex flex-wrap gap-2">
        <DomainSecondaryButton onClick={onStartOver}>
          {t('admin.domainCenter.certificates.result.retryWithSameDomain', 'Start a new order for this domain')}
        </DomainSecondaryButton>
      </div>
    </>
  );
}

function IssuedSection({
  certificate,
  archive,
  downloading,
  onDownload,
  onIssueAnother,
}: {
  certificate: DomainCertificate;
  archive: CertificateArchiveState;
  downloading: boolean;
  onDownload: () => void;
  onIssueAnother: () => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'en-US';
  return (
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
        <DomainPrimaryButton onClick={onDownload} disabled={downloading}>
          <Download className={`h-4 w-4 ${downloading ? 'animate-pulse' : ''}`} />
          {downloading
            ? t('admin.domainCenter.certificates.artifact.downloading', 'Preparing ZIP…')
            : t('admin.domainCenter.certificates.artifact.download', 'Download certificate ZIP')}
        </DomainPrimaryButton>
        <DomainSecondaryButton onClick={onIssueAnother}>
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
  );
}

function SectionHint({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-200 px-3 py-3 text-[11px] text-slate-500 dark:border-white/10 dark:text-slate-400">
      {children}
    </div>
  );
}

/** A numbered step marker that turns into a check when the step is finished. */
export function StepBadge({ index, done = false }: { index: number; done?: boolean }) {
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
export function TxtRecordCard({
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
          <DomainStatusPill label={`${row.recordType}${owner ? ` · ${owner.relative}` : ''}`} tone="neutral" />
        </span>
        {remaining === undefined ? null : (
          <span
            className={`text-[11px] ${
              remaining === 0 ? 'font-semibold text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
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
          failedLabel={t(
            'admin.domainCenter.certificates.manual.copyFailed',
            'Copy failed; select the value and copy it manually',
          )}
        />
      </span>
    </div>
  );
}
