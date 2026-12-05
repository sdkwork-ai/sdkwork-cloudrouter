/**
 * The certificate table: one row per certificate the tenant owns.
 *
 * A presentational component with no data access of its own. Every row it
 * renders reads its inputs from the page — the current page, whether a command
 * is running, and the hydrated archive state — so the table can be exercised
 * without a service, and a new column can be added without touching the page's
 * data flow.
 */

import {
  CalendarClock,
  Download,
  ExternalLink,
  History,
  Pencil,
  RotateCw,
  ShieldCheck,
  ShieldOff,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';

import {
  certificateArchiveState,
  certificateArchiveTone,
  certificateRenewAvailability,
  driveSpaceHref,
  parsePresentationMode,
  type CertificateRenewAvailability,
} from '../domainCertificateIssuance';
import {
  certificateDaysUntilExpiry,
  certificateIdentifierSummary,
  certificateIsExpiringSoon,
  formatDomainDate,
} from '../domainFormat';
import {
  archiveStatusLabel,
  caProfileLabel,
  certificateScopeLabel,
  certificateSourceLabel,
  certificateStatusLabel,
  certificateStatusTone,
  presentationModeLabel,
  renewalStatusLabel,
  renewalStatusTone,
  translateDomainLabel,
  validityPhaseLabel,
  validityPhaseTone,
  validationMethodLabel,
} from '../domainLabels';
import type {
  DomainCertificate,
  DomainCertificateActivation,
  DomainCertificateStatus,
} from '../domainTypes';
import type { CertificateArchiveRead } from '../hooks/useCertificateResources';
import type { DomainListStatus } from '../hooks/useDomainPagedList';
import {
  DomainIconButton,
  DomainStateRows,
  DomainStatusPill,
  DomainTableHead,
} from './domainUi';

export interface CertificateTableProps {
  /** The rows of the current page after the page's local filter. */
  items: readonly DomainCertificate[];
  status: DomainListStatus;
  error: unknown;
  onRetry: () => void;
  /** `true` when a search or status filter narrowed the page. */
  filtered: boolean;
  onClearFilters: () => void;
  onCreate: () => void;
  archiveReads: Record<string, CertificateArchiveRead>;
  /** Certificates whose manual order is parked on a TXT record right now. */
  awaitingPresentation?: ReadonlySet<string>;
  busyId: string | null;
  downloadingId: string | null;
  onDownload: (certificateId: string) => void;
  onRenew: (certificate: DomainCertificate) => void;
  onRetryArchive: (certificateId: string) => void;
  onHistory: (certificate: DomainCertificate) => void;
  onEdit: (certificate: DomainCertificate) => void;
  onRevoke: (certificate: DomainCertificate) => void;
  onDelete: (certificate: DomainCertificate) => void;
  /** Switches the certificate in or out of edge name resolution. */
  onToggleActivation: (certificate: DomainCertificate, enabled: boolean) => void;
  locale: string;
}

/** The archive projection of one row, falling back to a hydrated read. */
function archiveOf(
  certificate: DomainCertificate,
  read: CertificateArchiveRead | undefined,
): ReturnType<typeof certificateArchiveState> {
  const source: Parameters<typeof certificateArchiveState>[0] = certificate.archiveStatus !== undefined
    ? certificate
    : read && read.status !== undefined
      ? { archiveStatus: read.status, archiveSpaceId: read.spaceId }
      : {};
  return certificateArchiveState(source);
}

export function DomainCertificateTable({
  items,
  status,
  error,
  onRetry,
  filtered,
  onClearFilters,
  onCreate,
  archiveReads,
  awaitingPresentation,
  busyId,
  downloadingId,
  onDownload,
  onRenew,
  onRetryArchive,
  onHistory,
  onEdit,
  onRevoke,
  onDelete,
  onToggleActivation,
  locale,
}: CertificateTableProps) {
  const { t } = useTranslation();
  const columns = 11;

  return (
    <table className="w-full min-w-[1520px] whitespace-nowrap text-left text-sm">
      <DomainTableHead
        columns={[
          t('admin.domainCenter.columns.certificateName', 'Certificate'),
          t('admin.domainCenter.columns.identifiers', 'Identifiers'),
          t('admin.domainCenter.columns.source', 'Source'),
          t('admin.domainCenter.columns.scope', 'Scope / method'),
          t('admin.domainCenter.columns.presentationMode', 'Verification mode'),
          t('admin.domainCenter.columns.archive', 'Archive'),
          t('admin.domainCenter.columns.status', 'Status'),
          t('admin.domainCenter.columns.validity', 'Validity'),
          t('admin.domainCenter.columns.expiry', 'Expiry'),
          t('admin.domainCenter.columns.renewal', 'Renewal'),
          t('admin.domainCenter.columns.actions', 'Actions'),
        ]}
      />
      <tbody className="divide-y divide-slate-100 text-xs text-slate-700 dark:divide-white/5 dark:text-slate-300">
        {status === 'loading' ? (
          <DomainStateRows
            colSpan={columns}
            kind="loading"
            title={t('admin.domainCenter.certificates.loading', 'Loading certificates...')}
          />
        ) : status === 'error' ? (
          <DomainStateRows
            colSpan={columns}
            kind="error"
            title={t('admin.domainCenter.certificates.loadError', 'Certificates could not be loaded')}
            description={resolveProblemMessage(error, t, t('admin.domainCenter.errors.load', 'Request failed'))}
            onRetry={onRetry}
            retryLabel={t('common.actions.retry', 'Retry')}
          />
        ) : items.length === 0 ? (
          <DomainStateRows
            colSpan={columns}
            kind="empty"
            title={
              filtered
                ? t('admin.domainCenter.certificates.emptyFiltered', 'No certificate on this page matches')
                : t('admin.domainCenter.certificates.empty', 'No certificate issued yet')
            }
            description={
              filtered
                ? t(
                    'admin.domainCenter.certificates.emptyFilteredDesc',
                    'The filter only covers the current page. Clear it, or move to another page.',
                  )
                : t(
                    'admin.domainCenter.certificates.emptyDesc',
                    'Add a domain you control, publish the TXT record the platform generates at your DNS provider, then issue and download the certificate.',
                  )
            }
            action={
              filtered
                ? {
                    label: t('admin.domainCenter.pagination.clearFilters', 'Clear filters'),
                    onClick: onClearFilters,
                  }
                : {
                    label: t('admin.domainCenter.certificates.actions.addDomain', 'Add a domain to certify'),
                    onClick: onCreate,
                  }
            }
          />
        ) : (
          items.map((certificate) => (
            <CertificateRow
              key={certificate.id}
              certificate={certificate}
              archiveRead={archiveReads[certificate.id]}
              awaitingPresentation={awaitingPresentation?.has(certificate.id) ?? false}
              busy={busyId === certificate.id}
              downloading={downloadingId === certificate.id}
              onDownload={onDownload}
              onRenew={onRenew}
              onRetryArchive={onRetryArchive}
              onHistory={onHistory}
              onEdit={onEdit}
              onRevoke={onRevoke}
              onDelete={onDelete}
              onToggleActivation={onToggleActivation}
              locale={locale}
            />
          ))
        )}
      </tbody>
    </table>
  );
}

function CertificateRow({
  certificate,
  archiveRead,
  awaitingPresentation,
  busy,
  downloading,
  onDownload,
  onRenew,
  onRetryArchive,
  onHistory,
  onEdit,
  onRevoke,
  onDelete,
  onToggleActivation,
  locale,
}: {
  certificate: DomainCertificate;
  archiveRead: CertificateArchiveRead | undefined;
  awaitingPresentation: boolean;
  busy: boolean;
  downloading: boolean;
  onDownload: (certificateId: string) => void;
  onRenew: (certificate: DomainCertificate) => void;
  onRetryArchive: (certificateId: string) => void;
  onHistory: (certificate: DomainCertificate) => void;
  onEdit: (certificate: DomainCertificate) => void;
  onRevoke: (certificate: DomainCertificate) => void;
  onDelete: (certificate: DomainCertificate) => void;
  onToggleActivation: (certificate: DomainCertificate, enabled: boolean) => void;
  locale: string;
}) {
  const { t } = useTranslation();
  const days = certificateDaysUntilExpiry(certificate);
  const expiring = certificateIsExpiringSoon(certificate);
  const archive = archiveOf(certificate, archiveRead);
  const presentationMode = parsePresentationMode(certificate.presentationMode);
  const renewAvailability = certificateRenewAvailability({ certificate, awaitingPresentation });
  // A certificate with no reported activation is serving: that is the state the
  // edge is in before anyone switches it, and rendering "off" would tell the
  // operator their live certificate is withdrawn when it is not.
  // The server reports the switch on the row. Absent means the API does not
  // model it yet, which reads as serving: rendering "off" there would tell the
  // operator their live certificate is withdrawn when it is not.
  const enabled = certificate.enabled ?? true;

  return (
    <tr className="transition hover:bg-slate-50 dark:hover:bg-white/5">
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-slate-900 dark:text-white">
              {certificate.certName}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {certificate.issuer ?? '—'}
            </div>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="max-w-[260px] truncate font-mono text-[12px]" title={certificateIdentifierSummary(certificate)}>
          {certificateIdentifierSummary(certificate)}
        </div>
      </td>
      <td className="px-4 py-3">
        <div>{translateDomainLabel(t, certificateSourceLabel(certificate.certificateSource))}</div>
        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          {translateDomainLabel(t, caProfileLabel(certificate.caProfile))}
        </div>
      </td>
      <td className="px-4 py-3">
        <div>{translateDomainLabel(t, certificateScopeLabel(certificate.certificateScope))}</div>
        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          {translateDomainLabel(t, validationMethodLabel(certificate.validationMethod))} · {certificate.preferredKeyAlgorithm}
        </div>
      </td>
      <td className="px-4 py-3">
        <DomainStatusPill
          label={translateDomainLabel(t, presentationModeLabel(presentationMode))}
          tone={presentationMode === 'MANUAL' ? 'warning' : 'neutral'}
        />
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-col items-start gap-1">
          {archive.kind === 'unknown' ? (
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              {archiveRead?.loading
                ? t('admin.domainCenter.certificates.archive.loading', 'Checking archive state...')
                : t(
                    'admin.domainCenter.certificates.archive.unknown',
                    'Archive state is not reported by this API version.',
                  )}
            </span>
          ) : (
            <DomainStatusPill
              label={translateDomainLabel(t, archiveStatusLabel(archiveRead?.status ?? certificate.archiveStatus))}
              tone={certificateArchiveTone(archive)}
            />
          )}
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
          {archive.kind === 'failed' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onRetryArchive(certificate.id)}
              className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-0.5 text-[11px] text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-500/30 dark:text-red-300 dark:hover:bg-red-500/10"
            >
              <RotateCw className="h-3 w-3" />
              {t('admin.domainCenter.certificates.archive.retry', 'Retry archiving')}
            </button>
          ) : null}
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-col gap-1">
          <DomainStatusPill
            label={translateDomainLabel(t, certificateStatusLabel(certificate.status))}
            tone={certificateStatusTone(certificate.status)}
          />
          {certificate.validityPhase ? (
            <DomainStatusPill
              label={translateDomainLabel(t, validityPhaseLabel(certificate.validityPhase))}
              tone={validityPhaseTone(certificate.validityPhase)}
            />
          ) : null}
        </div>
      </td>
      <td className="px-4 py-3">
        <div>{formatDomainDate(certificate.notBefore, locale)}</div>
        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          {formatDomainDate(certificate.notAfter, locale)}
        </div>
      </td>
      <td className="px-4 py-3">
        <span className={expiring ? 'font-semibold text-amber-600 dark:text-amber-300' : ''}>
          {days === null ? '—' : t('admin.domainCenter.certificates.daysLeft', '{{days}}d', { days })}
        </span>
        {certificate.renewBeforeDays ? (
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {t('admin.domainCenter.certificates.renewBefore', 'renew {{days}}d before', {
              days: certificate.renewBeforeDays,
            })}
          </div>
        ) : null}
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-col gap-1">
          <DomainStatusPill
            label={translateDomainLabel(t, renewalStatusLabel(certificate.renewalStatus))}
            tone={renewalStatusTone(certificate.renewalStatus)}
          />
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {certificate.autoRenew
              ? t('admin.domainCenter.certificates.autoRenew', 'Auto renew')
              : t('admin.domainCenter.certificates.manualRenew', 'Manual renew')}
          </span>
          {/*
            The edge serves only enabled certificates, so this switch is what
            decides which of several certificates for one name answers. It is
            hidden for a certificate that has never been issued: there is
            nothing to serve yet, and offering the switch would invite an
            operator to enable a name nothing can answer.
          */}
          {certificate.certificateSource === 'CUSTOM' || !certificate.currentVersionId ? null : (
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={enabled}
                disabled={busy}
                onChange={(event) => onToggleActivation(certificate, event.target.checked)}
                aria-label={
                  enabled
                    ? t(
                        'admin.domainCenter.certificates.activation.disable',
                        'Withdraw {{name}} from name resolution',
                        { name: certificate.certName },
                      )
                    : t(
                        'admin.domainCenter.certificates.activation.enable',
                        'Serve {{name}} for its domain names',
                        { name: certificate.certName },
                      )
                }
                className="h-3.5 w-3.5 rounded border-slate-300 text-lobster-500 focus:ring-lobster-500"
              />
              {t('admin.domainCenter.certificates.activation.label', 'Serving')}
            </label>
          )}
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-1">
          <DomainIconButton
            label={t('admin.domainCenter.certificates.artifact.download', 'Download certificate ZIP')}
            disabled={downloading || !certificate.currentVersionId}
            onClick={() => onDownload(certificate.id)}
          >
            <Download className={`h-4 w-4 ${downloading ? 'animate-pulse' : ''}`} />
          </DomainIconButton>
          <DomainIconButton
            label={t('admin.domainCenter.certificates.actions.history', 'Renewal history')}
            onClick={() => onHistory(certificate)}
          >
            <History className="h-4 w-4" />
          </DomainIconButton>
          <DomainIconButton
            label={renewLabel(renewAvailability, t)}
            disabled={busy || (renewAvailability !== 'ready' && renewAvailability !== 'awaitingPresentation')}
            onClick={() => onRenew(certificate)}
          >
            <CalendarClock className="h-4 w-4" />
          </DomainIconButton>
          <DomainIconButton
            label={t('admin.domainCenter.certificates.actions.edit', 'Edit renewal settings')}
            disabled={busy || certificate.certificateSource === 'CUSTOM'}
            onClick={() => onEdit(certificate)}
          >
            <Pencil className="h-4 w-4" />
          </DomainIconButton>
          {/*
            Revocation lives next to delete but is not delete: the record stays (and
            is hidden from the list), and the authority is told. Naming it separately
            is what stops an operator choosing "delete" when they mean "revoke" — the
            two have different consequences at the CA and only one of them can be
            undone by re-issuing.
          */}
          <DomainIconButton
            label={t('admin.domainCenter.certificates.actions.revoke', 'Revoke at the authority')}
            tone="danger"
            disabled={busy || certificate.status === 'REVOKED'}
            onClick={() => onRevoke(certificate)}
          >
            <ShieldOff className="h-4 w-4" />
          </DomainIconButton>
          <DomainIconButton
            label={t('common.actions.delete', 'Delete')}
            tone="danger"
            disabled={busy}
            onClick={() => onDelete(certificate)}
          >
            <Trash2 className="h-4 w-4" />
          </DomainIconButton>
        </div>
      </td>
    </tr>
  );
}

/**
 * The accessible name of the renew control, which is also its explanation.
 *
 * A disabled icon with the label "Renew now" tells the operator nothing about
 * why it is disabled, and the row never said a manual certificate was waiting on
 * *them*. Naming the reason on the control is what makes the parked record
 * discoverable without opening anything.
 */
function renewLabel(
  availability: CertificateRenewAvailability,
  t: ReturnType<typeof useTranslation>['t'],
): string {
  switch (availability) {
    case 'ready':
      return t('admin.domainCenter.certificates.actions.renew', 'Renew now');
    case 'awaitingPresentation':
      return t(
        'admin.domainCenter.certificates.renewalUnavailable.awaitingPresentation',
        'Renewal waiting for you: publish the new TXT record, then verify',
      );
    case 'inProgress':
      return t(
        'admin.domainCenter.certificates.renewalUnavailable.inProgress',
        'A renewal is already in progress',
      );
    case 'noAccount':
      return t(
        'admin.domainCenter.certificates.renewalUnavailable.noAccount',
        'Add a certificate authority account before renewing',
      );
    case 'neverIssued':
      return t(
        'admin.domainCenter.certificates.renewalUnavailable.neverIssued',
        'This certificate has never been issued',
      );
    case 'unmanaged':
      return t(
        'admin.domainCenter.certificates.renewalUnavailable.unmanaged',
        'A custom certificate is uploaded, not renewed',
      );
    case 'revoked':
      return t(
        'admin.domainCenter.certificates.renewalUnavailable.revoked',
        'A revoked certificate cannot be renewed; issue a new one',
      );
  }
}

/** Statuses the header filter offers, in display order. */
export const CERTIFICATE_STATUS_FILTERS: readonly (DomainCertificateStatus | 'ALL')[] = [
  'ALL',
  'ACTIVE',
  'ISSUING',
  'PENDING',
  'EXPIRED',
  'FAILED',
  'REVOKED',
];
