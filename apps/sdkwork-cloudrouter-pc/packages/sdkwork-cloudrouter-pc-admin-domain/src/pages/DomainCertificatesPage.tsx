/**
 * The certificate list of the Domain Center.
 *
 * The page composes — it owns no certificate rule and no protocol of its own.
 * Four collaborators do the work and each can be read alone:
 *
 * * `DomainCertificateTable` renders the rows (pure presentation),
 * * `useCertificateActions` runs the row commands (download, renew, retry
 *   archive, delete) and owns their busy/notice/error state,
 * * `useCertificateArchiveReads` hydrates the archive column the list endpoint
 *   does not always answer with,
 * * `DomainCertificateIssueDialog` runs the single-domain issuance flow, and
 *   `DomainRenewalHistoryDialog` reads one certificate's renewal ledger.
 * * `DomainCertificateRenewDialog` finishes a manual renewal: it shows the TXT
 *   record the new order waits for and releases validation once it is published.
 *
 * What remains here is layout: the header actions, the search/filter over the
 * current page, the pager, and which dialog is open.
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { AdminTableShell, ConfirmDialog } from '@sdkwork/cloudroutes-pc-commons';

import { DomainCertificateIssueDialog } from '../components/DomainCertificateIssueDialog';
import { DomainAcmeAccountsPanel } from '../components/DomainAcmeAccountsPanel';
import { DomainCertificateEditDialog } from '../components/DomainCertificateEditDialog';
import { DomainCertificateTable } from '../components/DomainCertificateTable';
import { DomainCertificateRenewDialog } from '../components/DomainCertificateRenewDialog';
import { DomainCertificateRevokeDialog } from '../components/DomainCertificateRevokeDialog';
import { DomainRevokedCertificatesPanel } from '../components/DomainRevokedCertificatesPanel';
import { DomainRenewalHistoryDialog } from '../components/DomainRenewalHistoryDialog';
import { DomainPaginationFooter } from '../components/DomainPaginationFooter';
import {
  DomainInlineNotice,
  DomainPageFilterNotice,
  DomainPrimaryButton,
  DomainSecondaryButton,
  DomainSectionIntro,
  DomainSelect,
  DomainTableRefreshingBar,
} from '../components/domainUi';
import { domainCenterService } from '../domainService';
import { certificateMayAwaitPresentation } from '../domainCertificateIssuance';
import type {
  DomainCertificate,
  DomainCertificateStatus,
  DomainCenterSectionId,
} from '../domainTypes';
import { useCertificateListActions } from '../hooks/useCertificateActions';
import {
  useCertificateArchiveReads,
  useCertificateHostnameHints,
  useCertificatePresentationReads,
  type CertificateArchiveTarget,
} from '../hooks/useCertificateResources';
import { useDomainPagedList } from '../hooks/useDomainPagedList';
import { useDomainZones } from '../hooks/useDomainResources';
import { useDomainTableScrollReset } from '../hooks/useDomainTableScrollReset';

type StatusFilter = DomainCertificateStatus | 'ALL';

/** Statuses the page filter offers, matching the certificate status vocabulary. */
const STATUS_FILTERS: readonly StatusFilter[] = [
  'ALL',
  'ACTIVE',
  'ISSUING',
  'PENDING',
  'EXPIRED',
  'FAILED',
  'REVOKED',
];

/** Certificates whose archive state is worth reading for a list row. */
function archiveTargetsOf(items: readonly DomainCertificate[]): CertificateArchiveTarget[] {
  const ids = new Set<string>();
  const targets: CertificateArchiveTarget[] = [];
  for (const certificate of items) {
    const readable = certificate.certificateSource === 'MANAGED'
      && (certificate.status === 'ACTIVE' || certificate.status === 'EXPIRED');
    if (readable && !ids.has(certificate.id)) {
      ids.add(certificate.id);
      targets.push({ id: certificate.id, status: certificate.status });
    }
  }
  return targets;
}

export function DomainCertificatesPage({
  // The section prop stays part of the page contract: the shell passes it to
  // every Domain Center page. The single-domain flow no longer leaves this page
  // (a domain is typed, not picked from a registered zone).
  onNavigate: _onNavigate,
}: {
  onNavigate: (section: DomainCenterSectionId, zoneId?: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'en-US';
  const zones = useDomainZones();
  const hostnameHints = useCertificateHostnameHints(zones.data.map((zone) => zone.id));
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [issueOpen, setIssueOpen] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<DomainCertificate | null>(null);
  const [renewTarget, setRenewTarget] = useState<DomainCertificate | null>(null);
  const [editTarget, setEditTarget] = useState<DomainCertificate | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DomainCertificate | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<DomainCertificate | null>(null);

  const certificates = useDomainPagedList<DomainCertificate>({
    queryKey: 'certificates',
    load: (page, pageSize) => domainCenterService.listCertificates({ page, pageSize }),
  });
  const viewportRef = useDomainTableScrollReset(certificates.page);

  const archive = useCertificateArchiveReads(useMemo(() => archiveTargetsOf(certificates.items), [certificates.items]));
  // Which rows are waiting on the operator to publish a renewal record. Only
  // manual certificates that have not settled can be, so the read set is narrowed
  // before it costs a request per row.
  const presentationReads = useCertificatePresentationReads(
    useMemo(
      () => certificates.items.filter(certificateMayAwaitPresentation).map((item) => item.id),
      [certificates.items],
    ),
  );

  // The list endpoint takes no filter parameters yet, so the search box and the
  // status filter narrow the rows of the current page; the header states that
  // scope rather than implying a certificate-wide search.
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
  const clearFilters = useCallback(() => {
    setSearch('');
    setStatusFilter('ALL');
  }, []);

  const reloadPage = useCallback(() => {
    certificates.reload();
    archive.refresh();
    presentationReads.refresh();
  }, [archive, certificates, presentationReads]);

  const actions = useCertificateListActions({
    onMutated: reloadPage,
    onArchiveRetried: archive.refresh,
    onRenewRequested: setRenewTarget,
  });

  // The list is anchored on page 1 because a fresh order is the newest row.
  const showNewest = useCallback(() => {
    certificates.goToPage(1);
    reloadPage();
  }, [certificates, reloadPage]);

  // A terminal issuance re-reads the page through a ref rather than a
  // dependency: the paged-list callbacks are not memoized, and subscribing to
  // them would re-register the same handler on every render.
  const showNewestRef = useRef(showNewest);
  showNewestRef.current = showNewest;
  const issuanceSettled = useCallback(() => showNewestRef.current(), []);

  const removeCertificate = async () => {
    if (!deleteTarget) {
      return;
    }
    const removed = await actions.remove(deleteTarget.id);
    if (removed) {
      setDeleteTarget(null);
      // The total and the page count changed; the reload also steps back when
      // this was the only row on the last page.
      certificates.updateItems((items) => items.filter((item) => item.id !== deleteTarget.id));
      showNewestRef.current();
    }
  };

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
            <DomainSecondaryButton onClick={reloadPage} disabled={certificates.status === 'loading'}>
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

      {actions.error ? <DomainInlineNotice tone="danger" title={actions.error} /> : null}
      {actions.notice ? <DomainInlineNotice tone="success" title={actions.notice} /> : null}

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
                    options={STATUS_FILTERS.map((status) => ({
                      value: status,
                      label:
                        status === 'ALL'
                          ? t('admin.domainCenter.filters.allStatuses', 'All statuses')
                          : t(`admin.domainCenter.status.${status.toLowerCase()}`, status),
                    }))}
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
        {/*
          The CA account is what makes issuance possible at all, so it is shown
          above the list rather than buried in a settings page: an operator who
          has never added one would otherwise meet "no certificate authority
          account" only after typing a domain and pressing the first button.
        */}
        <DomainAcmeAccountsPanel onChanged={reloadPage} />

        <DomainCertificateTable
          items={rows}
          status={certificates.status}
          error={certificates.error}
          onRetry={certificates.reload}
          filtered={filtersActive}
          onClearFilters={clearFilters}
          onCreate={() => setIssueOpen(true)}
          archiveReads={archive.reads}
          awaitingPresentation={presentationReads.awaiting}
          busyId={actions.busyId}
          downloadingId={actions.downloadingId}
          onDownload={(certificateId) => void actions.downloadArchive(certificateId)}
          onRenew={(certificate) => void actions.renew(certificate)}
          onRetryArchive={(certificateId) => void actions.retryArchive(certificateId)}
          onHistory={setHistoryTarget}
          onEdit={setEditTarget}
          onRevoke={setRevokeTarget}
          onDelete={setDeleteTarget}
          onToggleActivation={(certificate, next) => void actions.setActivation(certificate, next)}
          locale={locale}
        />
      </AdminTableShell>

      {/* Collapsed by default: this answers an audit question, not the everyday one,
          and putting retired records next to the served ones would blur both. */}
      <DomainRevokedCertificatesPanel />

      {issueOpen ? (
        <DomainCertificateIssueDialog
          hostnameHints={hostnameHints.hostnames}
          hostnameHintsLoading={hostnameHints.loading}
          onClose={() => setIssueOpen(false)}
          onSettled={issuanceSettled}
        />
      ) : null}

      {historyTarget ? (
        <DomainRenewalHistoryDialog certificate={historyTarget} onClose={() => setHistoryTarget(null)} />
      ) : null}

      {renewTarget ? (
        <DomainCertificateRenewDialog
          certificate={renewTarget}
          onSettled={reloadPage}
          onClose={() => {
            setRenewTarget(null);
            // The relay may have planned a renewal or released a record, so the
            // row it was opened from is re-read on the way out.
            reloadPage();
          }}
        />
      ) : null}

      {editTarget ? (
        <DomainCertificateEditDialog
          certificate={editTarget}
          onSaved={(updated) => {
            setEditTarget(null);
            // The row's own columns changed (auto renew, window, CA), so the page
            // is re-read rather than patched locally: the read model derives the
            // renewal window from the stored row.
            certificates.updateItems((items) =>
              items.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
            );
            reloadPage();
          }}
          onClose={() => setEditTarget(null)}
        />
      ) : null}

      {revokeTarget ? (
        <DomainCertificateRevokeDialog
          certificate={revokeTarget}
          onRevoked={() => {
            setRevokeTarget(null);
            // A revoked certificate leaves the list, so the page is re-read instead
            // of patched: the row that was here is no longer part of the read model.
            reloadPage();
          }}
          onClose={() => setRevokeTarget(null)}
        />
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
          isBusy={actions.busyId === deleteTarget.id}
          icon={<Trash2 className="h-4 w-4" />}
          onConfirm={() => void removeCertificate()}
          onCancel={() => setDeleteTarget(null)}
        />
      ) : null}
    </div>
  );
}
