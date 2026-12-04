import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Download,
  ExternalLink,
  History,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

import {
  AdminTableShell,
  ConfirmDialog,
  resolveProblemMessage,
  type ProblemMessageTranslate,
} from '@sdkwork/cloudroutes-pc-commons';

import { DomainCertificateIssueDialog } from '../components/DomainCertificateIssueDialog';
import {
  DomainIconButton,
  DomainInlineNotice,
  DomainPageFilterNotice,
  DomainSecondaryButton,
  DomainPrimaryButton,
  DomainSectionIntro,
  DomainSelect,
  DomainStateRows,
  DomainStatusPill,
  DomainTableHead,
  DomainTableRefreshingBar,
  DomainFormDialog,
} from '../components/domainUi';
import { DomainPaginationFooter } from '../components/DomainPaginationFooter';
import {
  certificateArtifactDownloadUrl,
  certificateArtifactErrorKey,
  downloadCertificateArtifact,
} from '../domainCertificateArtifact';
import { domainCenterService, DomainSdkCapabilityError } from '../domainService';
import {
  certificateArchiveState,
  certificateArchiveTone,
  driveSpaceHref,
  parsePresentationMode,
} from '../domainCertificateIssuance';
import {
  certificateDaysUntilExpiry,
  certificateIdentifierSummary,
  certificateIsExpiringSoon,
  formatDomainDate,
  formatDomainDateTime,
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
  type DomainLabel,
} from '../domainLabels';
import type {
  DomainCertificate,
  DomainCertificateArchiveStatus,
  DomainCertificateRenewal,
  DomainCertificateStatus,
  DomainCenterSectionId,
  DomainHostname,
} from '../domainTypes';
import { useDomainZones } from '../hooks/useDomainResources';
import { useDomainPagedList } from '../hooks/useDomainPagedList';
import { useDomainTableScrollReset } from '../hooks/useDomainTableScrollReset';

type StatusFilter = DomainCertificateStatus | 'ALL';

/** Archive status as the list sees it, including "the read is still in flight". */
interface ArchiveRead {
  status?: DomainCertificateArchiveStatus;
  spaceId?: string;
  loading: boolean;
  error: unknown;
}

/** Failure of the `retrieve` call, which carries no `problem` payload. */
function isProblemDetailCarrying(cause: unknown): boolean {
  return typeof cause === 'object' && cause !== null && 'problem' in cause;
}

function resolveCertificateArtifactMessage(
  cause: unknown,
  t: ProblemMessageTranslate,
): string {
  const fallback = t('admin.domainCenter.certificates.artifact.errors.download', {
    defaultValue: 'Certificate ZIP could not be downloaded',
  });
  const errorKey = certificateArtifactErrorKey(cause);
  if (errorKey) {
    return t(errorKey, { defaultValue: fallback });
  }
  // A transport failure carries no problem detail; keep the localized archive
  // message instead of surfacing a raw JavaScript error string.
  if (!isProblemDetailCarrying(cause)) {
    return fallback;
  }
  return resolveProblemMessage(cause, t, fallback);
}

/** Upper bound on the archive-state hydration of one list refresh. */
const ARCHIVE_READ_CONCURRENCY = 4;

interface ArchiveTarget {
  id: string;
  status: DomainCertificateStatus;
}

/**
 * Reads the archive state of every certificate that could have one.
 *
 * The list endpoint on an unregenerated control plane does not answer with
 * `archiveStatus`, so a summary row is hydrated from `retrieve` — which is also
 * what makes the new column honest instead of permanently "unknown". Bounded
 * concurrency keeps a 200-row page from opening 200 requests at once, and a
 * per-row failure only marks that row unknown; it never fails the list.
 */
function useCertificateArchiveReads(targets: readonly ArchiveTarget[]) {
  const [reads, setReads] = useState<Record<string, ArchiveRead>>({});
  const [refreshToken, setRefreshToken] = useState(0);
  const key = targets.map((target) => target.id).join('|');

  useEffect(() => {
    if (targets.length === 0) {
      return;
    }
    let cancelled = false;
    setReads((current) => {
      const next: Record<string, ArchiveRead> = {};
      for (const target of targets) {
        next[target.id] = current[target.id] ?? { loading: true, error: null };
      }
      return next;
    });
    const queue = [...targets];
    const run = async (): Promise<void> => {
      while (!cancelled && queue.length > 0) {
        const target = queue.shift();
        if (!target) {
          return;
        }
        try {
          const certificate = await domainCenterService.retrieveCertificate(target.id);
          if (cancelled) {
            return;
          }
          setReads((current) => ({
            ...current,
            [target.id]: {
              status: certificate.archiveStatus,
              spaceId: certificate.archiveSpaceId,
              loading: false,
              error: null,
            },
          }));
        } catch (cause: unknown) {
          if (cancelled) {
            return;
          }
          setReads((current) => ({
            ...current,
            [target.id]: { loading: false, error: isProblemDetailCarrying(cause) ? cause : null },
          }));
        }
      }
    };
    const workers = Array.from(
      { length: Math.min(ARCHIVE_READ_CONCURRENCY, targets.length) },
      () => run(),
    );
    void Promise.allSettled(workers);
    return () => {
      cancelled = true;
    };
    // `key` stands in for the target list: it changes exactly when the id set does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, refreshToken]);

  const refresh = useCallback(() => setRefreshToken((token) => token + 1), []);
  return { reads, refresh };
}

export function DomainCertificatesPage({
  // The section prop stays part of the page contract: the shell passes it to
  // every Domain Center page, and the issuance flow no longer needs to leave
  // this page (a domain is typed, not picked from a registered zone).
  onNavigate: _onNavigate,
}: {
  onNavigate: (section: DomainCenterSectionId, zoneId?: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const zones = useDomainZones();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [issueOpen, setIssueOpen] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<DomainCertificate | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DomainCertificate | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const locale = i18n.resolvedLanguage ?? 'en-US';

  // Hostnames already registered for any zone, offered as shortcuts in the
  // domain field. Loaded once per page visit; the dialog itself needs no zone
  // selection, so a failure here only costs the shortcuts, never the flow.
  const zoneIdsKey = zones.data.map((zone) => zone.id).join('|');
  const [issueHostnameHints, setIssueHostnameHints] = useState<DomainHostname[]>([]);
  const [hostnamesLoading, setHostnamesLoading] = useState(false);
  useEffect(() => {
    const zoneIds = zoneIdsKey.length === 0 ? [] : zoneIdsKey.split('|');
    if (zoneIds.length === 0) {
      setIssueHostnameHints([]);
      return;
    }
    let cancelled = false;
    setHostnamesLoading(true);
    void Promise.allSettled(zoneIds.map((zoneId) => domainCenterService.listAllHostnames(zoneId)))
      .then((results) => {
        if (cancelled) {
          return;
        }
        const hostnames: DomainHostname[] = [];
        for (const result of results) {
          if (result.status === 'fulfilled') {
            hostnames.push(...result.value);
          }
        }
        setIssueHostnameHints(hostnames);
      })
      .finally(() => {
        if (!cancelled) {
          setHostnamesLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // The key stands in for the zone set: it changes exactly when that set does,
    // so a resource hook that re-renders with a new array cannot loop the load.
  }, [zoneIdsKey]);

  const certificates = useDomainPagedList<DomainCertificate>({
    queryKey: 'certificates',
    load: (page, pageSize) => domainCenterService.listCertificates({ page, pageSize }),
  });
  const viewportRef = useDomainTableScrollReset(certificates.page);

  // The certificate list accepts no filter parameters yet, so the search box and
  // the status filter narrow the rows of the current page. The header states that
  // scope explicitly rather than implying a zone-wide search.
  const rows = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return certificates.items.filter((certificate) => {
      if (statusFilter !== 'ALL' && certificate.status !== statusFilter) {
        return false;
      }
      if (keyword.length === 0) {
        return true;
      }
      return (
        certificate.certName.toLowerCase().includes(keyword)
        || certificate.identifiers.some((identifier) => identifier.toLowerCase().includes(keyword))
        || (certificate.issuer ?? '').toLowerCase().includes(keyword)
      );
    });
  }, [certificates.items, search, statusFilter]);
  const filtersActive = search.trim().length > 0 || statusFilter !== 'ALL';
  const clearFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
  };

  const archiveTargets = useMemo<ArchiveTarget[]>(() => {
    const ids = new Set<string>();
    const targets: ArchiveTarget[] = [];
    for (const certificate of certificates.items) {
      if (
        certificate.certificateSource === 'MANAGED'
        && (certificate.status === 'ACTIVE' || certificate.status === 'EXPIRED')
        && !ids.has(certificate.id)
      ) {
        ids.add(certificate.id);
        targets.push({ id: certificate.id, status: certificate.status });
      }
    }
    return targets;
  }, [certificates.items]);

  const archiveReads = useCertificateArchiveReads(archiveTargets);

  const retryArchive = async (certificateId: string) => {
    setBusyId(certificateId);
    setActionError(null);
    setNotice(null);
    try {
      await domainCenterService.retryCertificateArchive(certificateId);
      setNotice(t('admin.domainCenter.certificates.archive.retryQueued', 'Archive retry queued.'));
      archiveReads.refresh();
    } catch (cause) {
      setActionError(
        resolveProblemMessage(
          cause,
          t,
          cause instanceof DomainSdkCapabilityError
            ? t(
                'admin.domainCenter.certificates.archive.unknown',
                'Archive state is not reported by this API version.',
              )
            : t('admin.domainCenter.certificates.archive.errors.retry', 'Archive retry could not be queued'),
        ),
      );
    } finally {
      setBusyId(null);
    }
  };

  const downloadArtifact = async (certificateId: string) => {
    setDownloadingId(certificateId);
    setActionError(null);
    setNotice(null);
    try {
      const artifact = await domainCenterService.retrieveCertificateArtifact(certificateId);
      await downloadCertificateArtifact(artifact);
      // The control plane either packages the drive archive directory on the
      // server (short-lived URL) or inlines the bytes; the notice names which,
      // because only one of the two keeps the archive's own folder structure.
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
      setDownloadingId(null);
    }
  };

  const renew = async (certificate: DomainCertificate) => {
    setBusyId(certificate.id);
    setActionError(null);
    setNotice(null);
    try {
      await domainCenterService.renewCertificate(certificate.id);
      setNotice(
        t('admin.domainCenter.certificates.renewRequested', 'Renewal planned for {{name}}.', {
          name: certificate.certName,
        }),
      );
      certificates.goToPage(1);
      certificates.reload();
    } catch (cause) {
      setActionError(
        resolveProblemMessage(cause, t, t('admin.domainCenter.certificates.errors.renew', 'Renewal could not be planned')),
      );
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    if (!deleteTarget) {
      return;
    }
    setBusyId(deleteTarget.id);
    setActionError(null);
    try {
      await domainCenterService.deleteCertificate(deleteTarget.id);
      const removedId = deleteTarget.id;
      setDeleteTarget(null);
      certificates.updateItems((items) => items.filter((item) => item.id !== removedId));
      // The total and the page count changed; the reload also steps back when this
      // was the only row on the last page.
      certificates.reload();
    } catch (cause) {
      setActionError(
        resolveProblemMessage(cause, t, t('admin.domainCenter.certificates.errors.delete', 'Certificate could not be removed')),
      );
    } finally {
      setBusyId(null);
    }
  };

  // The dialog reports its terminal state through a ref, not through a
  // dependency: the reload callbacks are not memoized by the paged-list hook,
  // and subscribing to them would turn every render into a re-registration of
  // the same handler.
  const issuanceSettledRef = useRef({ goToPage: certificates.goToPage, reload: certificates.reload });
  issuanceSettledRef.current = { goToPage: certificates.goToPage, reload: certificates.reload };
  /**
   * Every terminal issuance outcome refreshes the page, so the row an operator
   * just created (or failed) is visible the moment they close the dialog.
   */
  const issuanceSettled = useCallback(() => {
    issuanceSettledRef.current.goToPage(1);
    issuanceSettledRef.current.reload();
  }, []);

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-4 overflow-hidden">
      <DomainSectionIntro
        title={t('admin.domainCenter.certificates.title', 'Certificates')}
        description={t(
          'admin.domainCenter.certificates.description',
          'Issue one certificate per domain: enter the domain, publish the TXT record the platform generates at your DNS provider, then issue and download. Certificates are archived in the drive library and renewed automatically.',
        )}
        actions={
          <>
            <DomainSecondaryButton onClick={certificates.reload} disabled={certificates.status === 'loading'}>
              <RefreshCw className={`h-4 w-4 ${certificates.status === 'loading' ? 'animate-spin' : ''}`} />
              {t('admin.domainCenter.actions.refresh', 'Refresh')}
            </DomainSecondaryButton>
            <DomainPrimaryButton onClick={() => setIssueOpen(true)}>
              <Plus className="h-4 w-4" />
              {t('admin.domainCenter.certificates.actions.addDomain', 'Add a domain to certify')}
            </DomainPrimaryButton>
          </>
        }
      />

      {actionError ? <DomainInlineNotice tone="danger" title={actionError} /> : null}
      {notice ? <DomainInlineNotice tone="success" title={notice} /> : null}

      <AdminTableShell
        className="min-h-0 flex-1 rounded-xl dark:bg-[#1a1a1a]"
        aria-busy={certificates.isRefreshing ? true : undefined}
        viewportRef={viewportRef}
        header={
          <>
            {certificates.isRefreshing ? (
              <DomainTableRefreshingBar label={t('admin.domainCenter.pagination.loadingPage', 'Loading page')} />
            ) : null}
            <div className="flex flex-col gap-3 border-b border-slate-200 p-3 dark:border-white/10 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 flex-1 flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
                <div className="relative min-w-0 flex-1 md:min-w-[200px] md:max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    title={t(
                      'admin.domainCenter.certificates.searchHint',
                      'The API filters certificates per page; this box searches the rows on the current page.',
                    )}
                    placeholder={t('admin.domainCenter.certificates.search', 'Filter this page')}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-lobster-500 focus:ring-2 focus:ring-lobster-500/15 dark:border-white/10 dark:bg-[#121212] dark:text-white"
                  />
                </div>
                <div className="w-full shrink-0 md:w-44">
                  <DomainSelect
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={[
                      { value: 'ALL', label: t('admin.domainCenter.filters.allStatuses', 'All statuses') },
                      { value: 'ACTIVE', label: t('admin.domainCenter.status.active', 'Active') },
                      { value: 'ISSUING', label: t('admin.domainCenter.status.issuing', 'Issuing') },
                      { value: 'PENDING', label: t('admin.domainCenter.status.pending', 'Pending') },
                      { value: 'EXPIRED', label: t('admin.domainCenter.status.expired', 'Expired') },
                      { value: 'FAILED', label: t('admin.domainCenter.status.failed', 'Failed') },
                      { value: 'REVOKED', label: t('admin.domainCenter.status.revoked', 'Revoked') },
                    ]}
                  />
                </div>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {filtersActive ? (
                  <DomainPageFilterNotice
                    label={t(
                      'admin.domainCenter.pagination.pageMatches',
                      '{{matched}} of {{pageRowCount}} on this page',
                      { matched: rows.length, pageRowCount: certificates.items.length },
                    )}
                    clearLabel={t('admin.domainCenter.pagination.clearFilters', 'Clear filters')}
                    onClear={clearFilters}
                  />
                ) : null}
              </div>
            </div>
          </>
        }
        footer={
          <DomainPaginationFooter
            page={certificates.page}
            pageSize={certificates.pageSize}
            pageRowCount={certificates.items.length}
            totalItems={certificates.totalItems}
            totalPages={certificates.totalPages}
            hasMore={certificates.hasMore}
            disabled={certificates.status === 'loading' || certificates.isRefreshing}
            totalSummary={certificates.totalItems !== null
              ? t('admin.domainCenter.certificates.count', '{{count}} certificates', {
                  count: certificates.totalItems,
                })
              : undefined}
            onPreviousPage={certificates.goToPreviousPage}
            onNextPage={certificates.goToNextPage}
            onPageSelect={certificates.goToPage}
            onPageSizeChange={certificates.changePageSize}
          />
        }
      >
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
            {certificates.status === 'loading' ? (
              <DomainStateRows
                colSpan={11}
                kind="loading"
                title={t('admin.domainCenter.certificates.loading', 'Loading certificates...')}
              />
            ) : certificates.status === 'error' ? (
              <DomainStateRows
                colSpan={11}
                kind="error"
                title={t('admin.domainCenter.certificates.loadError', 'Certificates could not be loaded')}
                description={resolveProblemMessage(certificates.error, t, t('admin.domainCenter.errors.load', 'Request failed'))}
                onRetry={certificates.reload}
                retryLabel={t('common.actions.retry', 'Retry')}
              />
            ) : rows.length === 0 ? (
              <DomainStateRows
                colSpan={11}
                kind="empty"
                title={filtersActive
                  ? t('admin.domainCenter.certificates.emptyFiltered', 'No certificate on this page matches')
                  : t('admin.domainCenter.certificates.empty', 'No certificate issued yet')}
                description={filtersActive
                  ? t(
                      'admin.domainCenter.certificates.emptyFilteredDesc',
                      'The filter only covers the current page. Clear it, or move to another page.',
                    )
                  : t(
                      'admin.domainCenter.certificates.emptyDesc',
                      'Add a domain you control, publish the TXT record the platform generates at your DNS provider, then issue and download the certificate.',
                    )}
                action={filtersActive
                  ? {
                      label: t('admin.domainCenter.pagination.clearFilters', 'Clear filters'),
                      onClick: clearFilters,
                    }
                  : {
                      label: t('admin.domainCenter.certificates.actions.addDomain', 'Add a domain to certify'),
                      onClick: () => setIssueOpen(true),
                    }}
              />
            ) : (
              rows.map((certificate) => {
                const days = certificateDaysUntilExpiry(certificate);
                const expiring = certificateIsExpiringSoon(certificate);
                const archiveRead = archiveReads.reads[certificate.id];
                const archiveSource: Parameters<typeof certificateArchiveState>[0] =
                  certificate.archiveStatus !== undefined
                    ? certificate
                    : archiveRead && archiveRead.status !== undefined
                      ? { archiveStatus: archiveRead.status, archiveSpaceId: archiveRead.spaceId }
                      : {};
                const archive = certificateArchiveState(archiveSource);
                const presentationMode = parsePresentationMode(certificate.presentationMode);
                return (
                  <tr key={certificate.id} className="transition hover:bg-slate-50 dark:hover:bg-white/5">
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
                            label={translateDomainLabel(
                              t,
                              archiveStatusLabel(archiveRead?.status ?? certificate.archiveStatus),
                            )}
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
                            disabled={busyId === certificate.id}
                            onClick={() => void retryArchive(certificate.id)}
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
                        {days === null
                          ? '—'
                          : t('admin.domainCenter.certificates.daysLeft', '{{days}}d', { days })}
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
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <DomainIconButton
                          label={t('admin.domainCenter.certificates.artifact.download', 'Download certificate ZIP')}
                          disabled={downloadingId === certificate.id || !certificate.currentVersionId}
                          onClick={() => void downloadArtifact(certificate.id)}
                        >
                          <Download
                            className={`h-4 w-4 ${
                              downloadingId === certificate.id ? 'animate-pulse' : ''
                            }`}
                          />
                        </DomainIconButton>
                        <DomainIconButton
                          label={t('admin.domainCenter.certificates.actions.history', 'Renewal history')}
                          onClick={() => setHistoryTarget(certificate)}
                        >
                          <History className="h-4 w-4" />
                        </DomainIconButton>
                        <DomainIconButton
                          label={t('admin.domainCenter.certificates.actions.renew', 'Renew now')}
                          disabled={busyId === certificate.id || certificate.certificateSource === 'CUSTOM'}
                          onClick={() => void renew(certificate)}
                        >
                          <CalendarClock className="h-4 w-4" />
                        </DomainIconButton>
                        <DomainIconButton
                          label={t('common.actions.delete', 'Delete')}
                          tone="danger"
                          disabled={busyId === certificate.id}
                          onClick={() => setDeleteTarget(certificate)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </DomainIconButton>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </AdminTableShell>

      {issueOpen ? (
        <DomainCertificateIssueDialog
          hostnameHints={issueHostnameHints}
          hostnameHintsLoading={hostnamesLoading}
          onClose={() => setIssueOpen(false)}
          onSettled={issuanceSettled}
        />
      ) : null}

      {historyTarget ? (
        <RenewalHistoryDialog certificate={historyTarget} onClose={() => setHistoryTarget(null)} />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          tone="danger"
          title={t('admin.domainCenter.certificates.delete.title', 'Delete certificate')}
          description={t(
            'admin.domainCenter.certificates.delete.description',
            'Remove {{name}} and every stored version? Remove it from listeners and certificates first; an active TLS listener referencing it will stop being served.',
            { name: deleteTarget.certName },
          )}
          confirmLabel={t('common.actions.delete', 'Delete')}
          cancelLabel={t('common.actions.cancel', 'Cancel')}
          isBusy={busyId === deleteTarget.id}
          icon={<Trash2 className="h-4 w-4" />}
          onConfirm={() => void remove()}
          onCancel={() => setDeleteTarget(null)}
        />
      ) : null}
    </div>
  );
}

function renewalAttemptStatusLabel(
  t: (key: string, fallback: string) => string,
  status: DomainCertificateRenewal['status'],
): string {
  switch (status) {
    case 'SUCCEEDED':
      return t('admin.domainCenter.certificates.history.attemptSucceeded', 'Succeeded');
    case 'FAILED':
      return t('admin.domainCenter.certificates.history.attemptFailed', 'Failed');
    case 'CANCELLED':
      return t('admin.domainCenter.certificates.history.attemptCancelled', 'Cancelled');
    case 'SKIPPED':
      return t('admin.domainCenter.certificates.history.attemptSkipped', 'Skipped');
    case 'ORDERED':
      return t('admin.domainCenter.certificates.history.attemptOrdered', 'Ordered');
    default:
      return t('admin.domainCenter.certificates.history.attemptPlanned', 'Planned');
  }
}

function RenewalHistoryDialog({
  certificate,
  onClose,
}: {
  certificate: DomainCertificate;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [renewals, setRenewals] = useState<DomainCertificateRenewal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const locale = i18n.resolvedLanguage ?? 'en-US';

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    domainCenterService
      .listCertificateRenewals(certificate.id)
      .then((items) => {
        if (active) {
          setRenewals(items);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [certificate.id]);

  return (
    <DomainFormDialog
      wide
      onClose={onClose}
      title={t('admin.domainCenter.certificates.history.title', 'Renewal history')}
      description={t(
        'admin.domainCenter.certificates.history.description',
        'Every attempt to replace {{name}}, with the validity window handed over so continuous coverage stays auditable.',
        { name: certificate.certName },
      )}
      footer={
        <DomainSecondaryButton onClick={onClose}>
          {t('common.actions.close', 'Close')}
        </DomainSecondaryButton>
      }
    >
      {error ? (
        <DomainInlineNotice
          tone="danger"
          title={resolveProblemMessage(error, t, t('admin.domainCenter.certificates.history.loadError', 'Renewal history could not be loaded'))}
        />
      ) : null}
      <div className="rounded-lg border border-slate-200 dark:border-white/10">
        <table className="w-full text-left text-xs">
          <DomainTableHead
            columns={[
              t('admin.domainCenter.certificates.history.attempt', 'Attempt'),
              t('admin.domainCenter.certificates.history.trigger', 'Trigger'),
              t('admin.domainCenter.certificates.history.status', 'Status'),
              t('admin.domainCenter.certificates.history.previousWindow', 'Previous window'),
              t('admin.domainCenter.certificates.history.newWindow', 'New window'),
              t('admin.domainCenter.certificates.history.finishedAt', 'Finished'),
            ]}
          />
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {loading ? (
              <DomainStateRows colSpan={6} kind="loading" title={t('admin.domainCenter.certificates.history.loading', 'Loading history...')} />
            ) : renewals.length === 0 ? (
              <DomainStateRows
                colSpan={6}
                kind="empty"
                title={t('admin.domainCenter.certificates.history.empty', 'No renewal attempted yet')}
                description={t('admin.domainCenter.certificates.history.emptyDesc', 'The first renewal creates an audited entry here.')}
              />
            ) : (
              renewals.map((renewal) => (
                <tr key={renewal.id}>
                  <td className="px-3 py-2 tabular-nums">#{renewal.attemptNo}</td>
                  <td className="px-3 py-2">
                    {renewal.triggerKind === 'MANUAL'
                      ? t('admin.domainCenter.certificates.history.manual', 'Manual')
                      : t('admin.domainCenter.certificates.history.scheduled', 'Scheduled')}
                  </td>
                  <td className="px-3 py-2">
                    <DomainStatusPill
                      label={renewalAttemptStatusLabel(t, renewal.status)}
                      tone={
                        renewal.status === 'SUCCEEDED'
                          ? 'success'
                          : renewal.status === 'FAILED'
                            ? 'danger'
                            : renewal.status === 'CANCELLED' || renewal.status === 'SKIPPED'
                              ? 'neutral'
                              : 'info'
                      }
                    />
                  </td>
                  <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                    {formatDomainDate(renewal.previousNotBefore, locale)} → {formatDomainDate(renewal.previousNotAfter, locale)}
                  </td>
                  <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                    {formatDomainDate(renewal.newNotBefore, locale)} → {formatDomainDate(renewal.newNotAfter, locale)}
                  </td>
                  <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                    {formatDomainDateTime(renewal.finishedAt ?? renewal.scheduledAt, locale)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </DomainFormDialog>
  );
}
