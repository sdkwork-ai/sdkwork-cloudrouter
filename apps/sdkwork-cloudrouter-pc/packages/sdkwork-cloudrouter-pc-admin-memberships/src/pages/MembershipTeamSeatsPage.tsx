import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Download, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { BottomPagination, resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';
import { MembershipAdminPageShell } from '../components/MembershipAdminPageShell';
import { MembershipEmptyState } from '../components/MembershipEmptyState';
import { MembershipStatusBadge } from '../components/MembershipStatusBadge';
import {
  MembershipIconActionButton,
  MembershipTableActions,
  MembershipTablePanel,
  confirmMembershipAction,
  membershipPageLabel,
} from '../components/MembershipPageControls';
import { formatMembershipDateTime } from '../membershipFormat';
import {
  allocateMembershipsAdminTeamSeats,
  assignMembershipsAdminTeamSeat,
  bulkReleaseMembershipsAdminTeamSeats,
  exportMembershipsAdminTeamSeats,
  fetchMembershipsAdminTeamSeatAudit,
  fetchMembershipsAdminTeamSeats,
  fetchMembershipsAdminTeamSubscription,
  fetchMembershipsAdminTeamSubscriptions,
  reconcileMembershipsAdminTeamSeats,
  releaseMembershipsAdminTeamSeat,
  updateMembershipsAdminTeamSeatPolicy,
  type MembershipsAdminTeamSeat,
  type MembershipsAdminTeamSeatAuditEntry,
  type MembershipsAdminTeamSeatSource,
  type MembershipsAdminTeamSeatState,
  type MembershipsAdminTeamSubscription,
} from '../membershipsService';

/**
 * Organization (team) seat management.
 *
 * The governance model this page implements is the one commercial licensing
 * uses everywhere: an organization has an arbitrary number of members, but
 * only `seatsPurchased` of them are licensed at a time. A member without a
 * seat keeps their organization membership and simply does not receive the
 * subscription benefits, so assigning and releasing seats is an explicit,
 * auditable operation rather than a side effect of joining or leaving.
 *
 * Two policies decide what happens at the boundary:
 * - `strict` refuses an assignment past `seatsPurchased` and asks for an upgrade.
 * - `flex_overflow` allows over-assignment, which is billable and reported as
 *   `seatsUsed - seatsPurchased` so the gap is never silent.
 */

interface SeatRow {
  seat: MembershipsAdminTeamSeat;
}

const SEAT_PAGE_SIZE = 50;
const SEAT_AUDIT_PAGE_SIZE = 20;

export function MembershipTeamSeatsPage() {
  const { t, i18n } = useTranslation();
  const displayLocale = i18n.resolvedLanguage ?? i18n.language ?? 'en-US';

  const [subscriptions, setSubscriptions] = useState<MembershipsAdminTeamSubscription[]>([]);
  const [organizationId, setOrganizationId] = useState<string>('');
  const [subscription, setSubscription] = useState<MembershipsAdminTeamSubscription>();
  const [seats, setSeats] = useState<SeatRow[]>([]);
  const [seatTotal, setSeatTotal] = useState(0);
  const [seatPage, setSeatPage] = useState(1);
  const [seatPageSize, setSeatPageSize] = useState(SEAT_PAGE_SIZE);
  const [seatHasMore, setSeatHasMore] = useState(false);
  const [seatSearchDraft, setSeatSearchDraft] = useState('');
  const [seatSearch, setSeatSearch] = useState('');
  const [seatStateFilter, setSeatStateFilter] = useState<'' | MembershipsAdminTeamSeatState>('');
  const [seatSourceFilter, setSeatSourceFilter] = useState<'' | MembershipsAdminTeamSeatSource>('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [seatAudit, setSeatAudit] = useState<MembershipsAdminTeamSeatAuditEntry[]>([]);
  const [seatAuditTotal, setSeatAuditTotal] = useState(0);
  const [seatAuditPage, setSeatAuditPage] = useState(1);
  const [seatAuditHasMore, setSeatAuditHasMore] = useState(false);
  const [auditRefreshKey, setAuditRefreshKey] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [assignUserId, setAssignUserId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const organizationsRequestIdRef = useRef(0);
  const seatsRequestIdRef = useRef(0);
  const auditRequestIdRef = useRef(0);

  const loadOrganizations = useCallback(async () => {
    const requestId = ++organizationsRequestIdRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const list: MembershipsAdminTeamSubscription[] = [];
      for (let page = 1; page <= 20; page += 1) {
        const batch = await fetchMembershipsAdminTeamSubscriptions({ page, pageSize: 200 });
        list.push(...batch);
        if (batch.length < 200) break;
      }
      if (requestId !== organizationsRequestIdRef.current) return;
      setSubscriptions(list);
      setOrganizationId((current) => current || list[0]?.organizationId || '');
    } catch (loadError) {
      if (requestId === organizationsRequestIdRef.current) {
        setError(
          resolveProblemMessage(
            loadError,
            t,
            t(
              'admin.commerce.memberships.teamSeats.loadSubscriptionsError',
              'Team subscriptions could not be loaded.',
            ),
          ),
        );
      }
    } finally {
      if (requestId === organizationsRequestIdRef.current) setIsLoading(false);
    }
  }, [t]);

  const loadSeats = useCallback(
    async (
      nextOrganizationId: string,
      query: {
        page: number;
        pageSize: number;
        q: string;
        state?: MembershipsAdminTeamSeatState;
        source?: MembershipsAdminTeamSeatSource;
      },
    ) => {
      if (!nextOrganizationId) {
        setSubscription(undefined);
        setSeats([]);
        setSeatTotal(0);
        setSeatHasMore(false);
        return;
      }
      const requestId = ++seatsRequestIdRef.current;
      setIsLoading(true);
      setError(null);
      try {
        const [overview, page] = await Promise.all([
          fetchMembershipsAdminTeamSubscription(nextOrganizationId),
          fetchMembershipsAdminTeamSeats(nextOrganizationId, {
            page: query.page,
            pageSize: query.pageSize,
            ...(query.q ? { q: query.q } : {}),
            ...(query.state ? { state: query.state } : {}),
            ...(query.source ? { source: query.source } : {}),
          }),
        ]);
        if (requestId !== seatsRequestIdRef.current) return;
        if (page.items.length === 0 && page.total > 0 && query.page > 1) {
          const maxPage = Math.max(1, Math.ceil(page.total / Math.max(1, page.pageSize)));
          setSeatPage(Math.min(query.page - 1, maxPage));
          return;
        }
        setSubscription(overview);
        setSeats(page.items.map((seat) => ({ seat })));
        setSeatTotal(page.total);
        setSeatPage(page.page);
        setSeatPageSize(page.pageSize);
        setSeatHasMore(page.hasMore);
      } catch (loadError) {
        if (requestId === seatsRequestIdRef.current) {
          setError(
            resolveProblemMessage(
              loadError,
              t,
              t(
                'admin.commerce.memberships.teamSeats.loadSeatsError',
                'Seat assignments could not be loaded.',
              ),
            ),
          );
        }
      } finally {
        if (requestId === seatsRequestIdRef.current) setIsLoading(false);
      }
    },
    [t],
  );

  const loadAudit = useCallback(
    async (nextOrganizationId: string, page: number) => {
      if (!nextOrganizationId) {
        setSeatAudit([]);
        setSeatAuditTotal(0);
        setSeatAuditHasMore(false);
        return;
      }
      const requestId = ++auditRequestIdRef.current;
      try {
        const result = await fetchMembershipsAdminTeamSeatAudit(nextOrganizationId, {
          page,
          pageSize: SEAT_AUDIT_PAGE_SIZE,
        });
        if (requestId !== auditRequestIdRef.current) return;
        if (result.items.length === 0 && result.total > 0 && page > 1) {
          const maxPage = Math.max(1, Math.ceil(result.total / Math.max(1, result.pageSize)));
          setSeatAuditPage(Math.min(page - 1, maxPage));
          return;
        }
        setSeatAudit(result.items);
        setSeatAuditTotal(result.total);
        setSeatAuditHasMore(result.hasMore);
      } catch (loadError) {
        if (requestId === auditRequestIdRef.current) {
          setError(
            resolveProblemMessage(
              loadError,
              t,
              t(
                'admin.commerce.memberships.teamSeats.auditLoadError',
                'Seat audit history could not be loaded.',
              ),
            ),
          );
        }
      }
    },
    [t],
  );

  useEffect(() => {
    void loadOrganizations();
    return () => {
      organizationsRequestIdRef.current += 1;
      seatsRequestIdRef.current += 1;
      auditRequestIdRef.current += 1;
    };
  }, [loadOrganizations]);

  useEffect(() => {
    void loadAudit(organizationId, seatAuditPage);
  }, [loadAudit, organizationId, seatAuditPage, auditRefreshKey]);

  const currentSeatQuery = {
    page: seatPage,
    pageSize: seatPageSize,
    q: seatSearch,
    ...(seatStateFilter ? { state: seatStateFilter } : {}),
    ...(seatSourceFilter ? { source: seatSourceFilter } : {}),
  };

  useEffect(() => {
    void loadSeats(organizationId, currentSeatQuery);
    // The query object is derived from the scalar dependencies listed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    loadSeats,
    organizationId,
    seatPage,
    seatPageSize,
    seatSearch,
    seatStateFilter,
    seatSourceFilter,
  ]);

  const runMutation = async (
    action: () => Promise<string | void>,
    successMessage: string,
  ) => {
    setIsMutating(true);
    setError(null);
    setNotice(null);
    try {
      const actionNotice = await action();
      setSelectedUserIds([]);
      await loadSeats(organizationId, currentSeatQuery);
      await loadOrganizations();
      setAuditRefreshKey((value) => value + 1);
      setNotice(
        typeof actionNotice === 'string' && actionNotice.length > 0
          ? actionNotice
          : successMessage,
      );
    } catch (actionError) {
      setError(
        resolveProblemMessage(
          actionError,
          t,
          t('admin.commerce.memberships.teamSeats.actionFailed', 'The seat operation failed.'),
        ),
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleAssign = () => {
    const userId = assignUserId.trim();
    if (!userId || !organizationId) return;
    void runMutation(async () => {
      await assignMembershipsAdminTeamSeat(organizationId, userId);
      setAssignUserId('');
    }, t('admin.commerce.memberships.teamSeats.assignSuccess', 'Seat assigned.'));
  };

  const handleRelease = (seat: MembershipsAdminTeamSeat) => {
    const name = seat.memberDisplayName
      || seat.memberName
      || seat.memberUsername
      || seat.memberEmail
      || seat.userId;
    const confirmed = confirmMembershipAction(
      t(
        'admin.commerce.memberships.teamSeats.releaseConfirm',
        'Release the seat held by {{name}}? They keep their organization membership but lose subscription benefits until a seat is assigned again.',
        { name },
      ),
    );
    if (!confirmed) return;
    void runMutation(
      () => releaseMembershipsAdminTeamSeat(organizationId, seat.userId),
      t('admin.commerce.memberships.teamSeats.releaseSuccess', 'Seat released.'),
    );
  };

  const handlePolicyChange = (patch: { seatPolicy?: 'strict'; autoAssignSeat?: boolean }) => {
    if (!subscription) return;
    // `flex_overflow` is legacy read-only data; any policy write normalizes
    // the organization to strict capacity.
    const seatPolicy = patch.seatPolicy ?? 'strict';
    const autoAssignSeat = patch.autoAssignSeat ?? subscription.autoAssignSeat;
    void runMutation(async () => {
      const updated = await updateMembershipsAdminTeamSeatPolicy(organizationId, {
        seatPolicy,
        autoAssignSeat,
      });
      setSubscription(updated);
    }, t('admin.commerce.memberships.teamSeats.policySaved', 'Seat policy updated.'));
  };

  const handleReconcile = () => {
    if (!organizationId) return;
    void runMutation(async () => {
      const outcome = await reconcileMembershipsAdminTeamSeats(organizationId);
      return outcome.revokedCount > 0
        ? t(
            'admin.commerce.memberships.teamSeats.reconcileRevoked',
            '{{count}} seat assignment(s) revoked because the member left the organization.',
            { count: outcome.revokedCount },
          )
        : t(
            'admin.commerce.memberships.teamSeats.reconcileClean',
            'Every seat still belongs to an active organization member.',
          );
    }, t('admin.commerce.memberships.teamSeats.reconcileDone', 'Seat ledger reconciled.'));
  };

  const handleAllocate = () => {
    if (!organizationId) return;
    void runMutation(async () => {
      const granted = await allocateMembershipsAdminTeamSeats(organizationId);
      return granted.length > 0
        ? t(
            'admin.commerce.memberships.teamSeats.allocateGranted',
            '{{count}} member(s) received a free seat.',
            { count: granted.length },
          )
        : t(
            'admin.commerce.memberships.teamSeats.allocateNone',
            'No free seat was available to allocate.',
          );
    }, t('admin.commerce.memberships.teamSeats.allocateDone', 'Free seats allocated.'));
  };

  const handleBulkRelease = () => {
    if (!organizationId || selectedUserIds.length === 0) return;
    const confirmed = confirmMembershipAction(
      t(
        'admin.commerce.memberships.teamSeats.bulkReleaseConfirm',
        'Release {{count}} selected seat(s)? Those members keep their organization membership but lose subscription benefits.',
        { count: selectedUserIds.length },
      ),
    );
    if (!confirmed) return;
    void runMutation(async () => {
      const result = await bulkReleaseMembershipsAdminTeamSeats({
        organizationId,
        userIds: selectedUserIds,
        idempotencyKey: newRequestId(),
      });
      return t(
        'admin.commerce.memberships.teamSeats.bulkReleaseResult',
        '{{success}} released, {{skipped}} skipped, {{failed}} failed.',
        {
          success: result.successCount,
          skipped: result.skippedCount,
          failed: result.failedCount,
        },
      );
    }, t('admin.commerce.memberships.teamSeats.bulkReleaseDone', 'Selected seats released.'));
  };

  const handleExport = async () => {
    if (!organizationId || isExporting) return;
    setIsExporting(true);
    setError(null);
    try {
      const result = await exportMembershipsAdminTeamSeats({
        organizationId,
        ...(seatSearch ? { q: seatSearch } : {}),
        ...(seatStateFilter ? { state: seatStateFilter } : {}),
        ...(seatSourceFilter ? { source: seatSourceFilter } : {}),
      });
      downloadCsvFile(result.fileName, result.csv);
      setNotice(
        result.truncated
          ? t(
              'admin.commerce.memberships.teamSeats.exportTruncated',
              'Exported {{count}} seat row(s); the export was truncated.',
              { count: result.rowCount },
            )
          : t(
              'admin.commerce.memberships.teamSeats.exportDone',
              'Exported {{count}} seat row(s).',
              { count: result.rowCount },
            ),
      );
    } catch (exportError) {
      setError(
        resolveProblemMessage(
          exportError,
          t,
          t(
            'admin.commerce.memberships.teamSeats.exportFailed',
            'Seat export failed.',
          ),
        ),
      );
    } finally {
      setIsExporting(false);
    }
  };

  const toggleSeatSelected = (userId: string) => {
    setSelectedUserIds((current) =>
      current.includes(userId)
        ? current.filter((value) => value !== userId)
        : [...current, userId],
    );
  };

  const toggleAllVisibleSeats = () => {
    const visibleIds = seats.map(({ seat }) => seat.userId);
    const allSelected = visibleIds.length > 0
      && visibleIds.every((userId) => selectedUserIds.includes(userId));
    setSelectedUserIds((current) =>
      allSelected
        ? current.filter((userId) => !visibleIds.includes(userId))
        : Array.from(new Set([...current, ...visibleIds])),
    );
  };

  const applySeatSearch = () => {
    setSelectedUserIds([]);
    setSeatPage(1);
    setSeatSearch(seatSearchDraft.trim());
  };

  const handleOrganizationChange = (nextOrganizationId: string) => {
    setOrganizationId(nextOrganizationId);
    setSelectedUserIds([]);
    setSeatPage(1);
    setSeatAuditPage(1);
    setSeatSearchDraft('');
    setSeatSearch('');
    setSeatStateFilter('');
    setSeatSourceFilter('');
  };

  const handleStateFilterChange = (value: '' | MembershipsAdminTeamSeatState) => {
    setSelectedUserIds([]);
    setSeatPage(1);
    setSeatStateFilter(value);
  };

  const handleSourceFilterChange = (value: '' | MembershipsAdminTeamSeatSource) => {
    setSelectedUserIds([]);
    setSeatPage(1);
    setSeatSourceFilter(value);
  };

  const overSeatCount = subscription
    ? Math.max(0, subscription.seatsUsed - subscription.seatsPurchased)
    : 0;

  const organizationOptions = useMemo(
    () =>
      subscriptions.map((item) => ({
        label: item.planName
          ? `${item.organizationId} · ${item.planName}`
          : item.organizationId,
        value: item.organizationId,
      })),
    [subscriptions],
  );

  return (
    <MembershipAdminPageShell
      error={error}
      isLoading={isLoading && subscriptions.length === 0}
      onRefresh={() => {
        void loadOrganizations();
        void loadSeats(organizationId, currentSeatQuery);
      }}
      actions={
        <>
          <button
            className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
            disabled={isMutating || !organizationId}
            onClick={handleAllocate}
            type="button"
          >
            <UserPlus className="h-4 w-4" />
            {t('admin.commerce.memberships.teamSeats.allocate', 'Fill free seats')}
          </button>
          <button
            className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
            disabled={isMutating || !organizationId}
            onClick={handleReconcile}
            type="button"
          >
            <RefreshCw className="h-4 w-4" />
            {t('admin.commerce.memberships.teamSeats.reconcile', 'Reconcile seats')}
          </button>
          <button
            className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
            disabled={isMutating || isExporting || !organizationId}
            onClick={() => void handleExport()}
            type="button"
          >
            <Download className="h-4 w-4" />
            {isExporting
              ? t('admin.commerce.memberships.teamSeats.exporting', 'Exporting...')
              : t('admin.commerce.memberships.teamSeats.export', 'Export CSV')}
          </button>
          <button
            className="inline-flex items-center gap-2 rounded-md border border-red-200 px-3 py-1.5 text-sm text-red-600 disabled:opacity-50"
            disabled={isMutating || selectedUserIds.length === 0}
            onClick={handleBulkRelease}
            type="button"
          >
            <Trash2 className="h-4 w-4" />
            {t('admin.commerce.memberships.teamSeats.bulkRelease', 'Release selected')}
            {selectedUserIds.length > 0 ? ` (${selectedUserIds.length})` : ''}
          </button>
        </>
      }
      description={t(
        'admin.commerce.memberships.teamSeats.description',
        'Members outnumber purchased seats in most organizations. Assign a seat to license a member; every other member keeps their account without subscription benefits.',
      )}
      title={t('admin.commerce.memberships.teamSeats.title', 'Organization seats')}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-slate-600 dark:text-slate-300">
              {t('admin.commerce.memberships.teamSeats.organization', 'Organization')}
            </span>
            <select
              className="min-w-64 rounded-md border px-3 py-1.5 text-sm"
              onChange={(event) => handleOrganizationChange(event.target.value)}
              value={organizationId}
            >
              {organizationOptions.length === 0 ? (
                <option value="">
                  {t('admin.commerce.memberships.teamSeats.noSubscriptions', 'No licensed organization yet')}
                </option>
              ) : null}
              {organizationOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm">
            <span className="text-slate-600 dark:text-slate-300">
              {t('admin.commerce.memberships.teamSeats.searchLabel', 'Search seats')}
            </span>
            <div className="flex items-center gap-2">
              <input
                className="min-w-0 flex-1 rounded-md border px-3 py-1.5 text-sm"
                onChange={(event) => setSeatSearchDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') applySeatSearch();
                }}
                placeholder={t(
                  'admin.commerce.memberships.teamSeats.searchPlaceholder',
                  'Search member name, email, or user id',
                )}
                value={seatSearchDraft}
              />
              <button
                className="rounded-md border px-3 py-1.5 text-sm"
                onClick={applySeatSearch}
                type="button"
              >
                {t('common.actions.search', 'Search')}
              </button>
            </div>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-slate-600 dark:text-slate-300">
              {t('admin.commerce.memberships.teamSeats.stateFilterLabel', 'Seat state')}
            </span>
            <select
              className="min-w-36 rounded-md border px-3 py-1.5 text-sm"
              onChange={(event) =>
                handleStateFilterChange(
                  event.target.value as '' | MembershipsAdminTeamSeatState,
                )
              }
              value={seatStateFilter}
            >
              <option value="">
                {t('admin.commerce.memberships.teamSeats.filterAll', 'All')}
              </option>
              <option value="active">
                {t('admin.commerce.memberships.status.active', 'Active')}
              </option>
              <option value="suspended">
                {t('admin.commerce.memberships.status.suspended', 'Suspended')}
              </option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-slate-600 dark:text-slate-300">
              {t('admin.commerce.memberships.teamSeats.sourceFilterLabel', 'Seat source')}
            </span>
            <select
              className="min-w-44 rounded-md border px-3 py-1.5 text-sm"
              onChange={(event) =>
                handleSourceFilterChange(
                  event.target.value as '' | MembershipsAdminTeamSeatSource,
                )
              }
              value={seatSourceFilter}
            >
              <option value="">
                {t('admin.commerce.memberships.teamSeats.filterAll', 'All')}
              </option>
              {(
                ['direct', 'dept_auto', 'dept_login', 'external'] as const
              ).map((source) => (
                <option key={source} value={source}>
                  {t(`admin.commerce.memberships.teamSeats.source.${source}`, source)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {notice ? (
          <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700" role="status">
            {notice}
          </p>
        ) : null}

        {subscription ? (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat
                label={t('admin.commerce.memberships.teamSeats.purchased', 'Purchased')}
                value={subscription.seatsPurchased}
              />
              <Stat
                label={t('admin.commerce.memberships.teamSeats.assigned', 'Assigned')}
                value={subscription.seatsUsed}
              />
              <Stat
                label={t('admin.commerce.memberships.teamSeats.available', 'Available')}
                value={subscription.seatsAvailable}
              />
              <Stat
                label={t('admin.commerce.memberships.teamSeats.plan', 'Plan')}
                value={subscription.planName || subscription.planId}
              />
            </div>

            {overSeatCount > 0 ? (
              <div
                className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800"
                role="alert"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {t(
                    'admin.commerce.memberships.teamSeats.overSeat',
                    '{{count}} seat(s) are assigned beyond the purchased capacity. Buy more seats or release an assignment; over-assigned seats are billable.',
                    { count: overSeatCount },
                  )}
                </span>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-4 rounded-md border px-3 py-2 text-sm">
              <label className="flex items-center gap-2">
                <input
                  checked={subscription.seatPolicy === 'strict'}
                  disabled={isMutating || subscription.seatPolicy === 'strict'}
                  onChange={(event) =>
                    event.target.checked
                      ? handlePolicyChange({ seatPolicy: 'strict' })
                      : undefined
                  }
                  type="checkbox"
                />
                {t(
                  'admin.commerce.memberships.teamSeats.strictPolicy',
                  'Strict capacity (refuse assignments past purchased seats)',
                )}
              </label>
              <label className="flex items-center gap-2">
                <input
                  checked={subscription.autoAssignSeat}
                  disabled={isMutating}
                  onChange={(event) => handlePolicyChange({ autoAssignSeat: event.target.checked })}
                  type="checkbox"
                />
                {t(
                  'admin.commerce.memberships.teamSeats.autoAssign',
                  'Assign a free seat to new members automatically',
                )}
              </label>
              <MembershipStatusBadge status={subscription.status} />
              <span className="text-slate-500">
                {t('admin.commerce.memberships.teamSeats.renewsOn', 'Renews on')}{' '}
                {formatMembershipDateTime(subscription.expiresAt, displayLocale)}
              </span>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-slate-600 dark:text-slate-300">
                  {t('admin.commerce.memberships.teamSeats.memberUserId', 'Member user id')}
                </span>
                <input
                  className="min-w-64 rounded-md border px-3 py-1.5 text-sm"
                  onChange={(event) => setAssignUserId(event.target.value)}
                  placeholder={t(
                    'admin.commerce.memberships.teamSeats.memberUserIdPlaceholder',
                    'IAM user id of an active organization member',
                  )}
                  value={assignUserId}
                />
              </label>
              <button
                className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                disabled={isMutating || !assignUserId.trim()}
                onClick={handleAssign}
                type="button"
              >
                <UserPlus className="h-4 w-4" />
                {t('admin.commerce.memberships.teamSeats.assign', 'Assign seat')}
              </button>
            </div>

            <MembershipTablePanel
              footer={
                <BottomPagination
                  disabled={isLoading || isMutating}
                  hasNextPage={seatHasMore}
                  itemCount={seats.length}
                  nextLabel={t('common.pagination.next', 'Next page')}
                  onNextPage={() => {
                    setSelectedUserIds([]);
                    setSeatPage((current) => current + 1);
                  }}
                  onPageSizeChange={(nextPageSize) => {
                    setSelectedUserIds([]);
                    setSeatPage(1);
                    setSeatPageSize(nextPageSize);
                  }}
                  onPreviousPage={() => {
                    setSelectedUserIds([]);
                    setSeatPage((current) => Math.max(1, current - 1));
                  }}
                  page={seatPage}
                  pageLabel={membershipPageLabel(t, seatPage, {
                    totalPages: Math.max(1, Math.ceil(seatTotal / Math.max(1, seatPageSize))),
                  })}
                  pageSize={seatPageSize}
                  pageSizeLabel={t('common.pagination.rows', 'Rows')}
                  pageSizeOptions={[20, 50, 100]}
                  previousLabel={t('common.pagination.previous', 'Previous page')}
                  showingLabel={t('common.pagination.showing', 'Showing')}
                  summary={t(
                    'admin.commerce.memberships.teamSeats.assignedCount',
                    '{{assigned}} of {{purchased}} seats assigned to {{total}} recorded assignment(s)',
                    {
                      assigned: subscription.seatsUsed,
                      purchased: subscription.seatsPurchased,
                      total: seatTotal,
                    },
                  )}
                />
              }
            >
              {seats.length === 0 ? (
                <MembershipEmptyState
                  title={
                    seatSearch || seatStateFilter || seatSourceFilter
                      ? t(
                          'admin.commerce.memberships.teamSeats.emptyFiltered',
                          'No seat matches the current filters.',
                        )
                      : t('admin.commerce.memberships.teamSeats.empty', 'No seat assigned yet')
                  }
                />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-slate-500">
                      <th className="w-8 py-2 pr-2 font-medium">
                        <input
                          aria-label={t(
                            'admin.commerce.memberships.teamSeats.selectAll',
                            'Select all visible seats',
                          )}
                          checked={
                            seats.length > 0
                            && seats.every(({ seat }) => selectedUserIds.includes(seat.userId))
                          }
                          disabled={isMutating}
                          onChange={toggleAllVisibleSeats}
                          type="checkbox"
                        />
                      </th>
                      <th className="py-2 pr-3 font-medium">
                        {t('admin.commerce.memberships.teamSeats.seatNo', 'Seat')}
                      </th>
                      <th className="py-2 pr-3 font-medium">
                        {t('admin.commerce.memberships.teamSeats.member', 'Member')}
                      </th>
                      <th className="py-2 pr-3 font-medium">
                        {t('admin.commerce.memberships.teamSeats.state', 'State')}
                      </th>
                      <th className="py-2 pr-3 font-medium">
                        {t('admin.commerce.memberships.teamSeats.source', 'Source')}
                      </th>
                      <th className="py-2 pr-3 font-medium">
                        {t('admin.commerce.memberships.teamSeats.assignedAt', 'Assigned')}
                      </th>
                      <th className="py-2 pr-3 font-medium">
                        {t('admin.commerce.memberships.teamSeats.actions', 'Actions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {seats.map(({ seat }) => {
                      const displayName = seat.memberDisplayName
                        || seat.memberName
                        || seat.memberUsername
                        || seat.memberEmail
                        || seat.userId;
                      const secondaryParts = [
                        seat.userId !== displayName ? seat.userId : '',
                        seat.memberEmail && seat.memberEmail !== displayName ? seat.memberEmail : '',
                      ].filter(Boolean);
                      const primarySource = seat.primarySource;
                      return (
                        <tr className="border-b last:border-0" key={`${seat.userId}-${seat.seatNo}`}>
                          <td className="w-8 py-2 pr-2">
                            <input
                              aria-label={t(
                                'admin.commerce.memberships.teamSeats.selectSeat',
                                'Select seat for {{name}}',
                                { name: displayName },
                              )}
                              checked={selectedUserIds.includes(seat.userId)}
                              disabled={isMutating}
                              onChange={() => toggleSeatSelected(seat.userId)}
                              type="checkbox"
                            />
                          </td>
                          <td className="py-2 pr-3 tabular-nums">{seat.seatNo}</td>
                          <td className="py-2 pr-3">
                            <div>{displayName}</div>
                            {secondaryParts.length > 0 ? (
                              <div className="text-xs text-slate-500">{secondaryParts.join(' · ')}</div>
                            ) : null}
                          </td>
                          <td className="py-2 pr-3">
                            <MembershipStatusBadge status={seat.state} />
                          </td>
                          <td className="py-2 pr-3">
                            {primarySource
                              ? t(
                                  `admin.commerce.memberships.teamSeats.source.${primarySource}`,
                                  primarySource,
                                )
                              : '-'}
                          </td>
                          <td className="py-2 pr-3">
                            {formatMembershipDateTime(seat.assignedAt, displayLocale)}
                          </td>
                          <td className="py-2 pr-3">
                            <MembershipTableActions>
                              <MembershipIconActionButton
                                disabled={isMutating}
                                icon={<Trash2 className="h-4 w-4" />}
                                label={t(
                                  'admin.commerce.memberships.teamSeats.release',
                                  'Release seat',
                                )}
                                onClick={() => handleRelease(seat)}
                              />
                            </MembershipTableActions>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </MembershipTablePanel>

            <div className="rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5">
              <div className="border-b border-slate-200 px-4 py-3 dark:border-white/10">
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {t('admin.commerce.memberships.teamSeats.auditTitle', 'Seat audit trail')}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    'admin.commerce.memberships.teamSeats.auditDescription',
                    'Append-only record of seat assignments, releases, policy and batch changes.',
                  )}
                </div>
              </div>
              {seatAudit.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-slate-500">
                  {t(
                    'admin.commerce.memberships.teamSeats.auditEmpty',
                    'No seat audit entries yet.',
                  )}
                </div>
              ) : (
                <div className="overflow-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b text-xs uppercase text-slate-500">
                        <th className="px-4 py-2 font-medium">
                          {t('admin.commerce.memberships.teamSeats.auditTime', 'Time')}
                        </th>
                        <th className="px-4 py-2 font-medium">
                          {t('admin.commerce.memberships.teamSeats.auditAction', 'Action')}
                        </th>
                        <th className="px-4 py-2 font-medium">
                          {t('admin.commerce.memberships.teamSeats.auditOutcome', 'Outcome')}
                        </th>
                        <th className="px-4 py-2 font-medium">
                          {t('admin.commerce.memberships.teamSeats.auditMember', 'Member')}
                        </th>
                        <th className="px-4 py-2 font-medium">
                          {t('admin.commerce.memberships.teamSeats.auditActor', 'Actor')}
                        </th>
                        <th className="px-4 py-2 font-medium">
                          {t('admin.commerce.memberships.teamSeats.auditReason', 'Reason')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {seatAudit.map((entry) => (
                        <tr
                          className="border-b last:border-0"
                          key={entry.id}
                        >
                          <td className="px-4 py-2 tabular-nums text-slate-500">
                            {formatMembershipDateTime(entry.createdAt, displayLocale)}
                          </td>
                          <td className="px-4 py-2">
                            <div>{entry.action}</div>
                            {entry.batchId ? (
                              <div className="text-xs text-slate-500">{entry.batchId}</div>
                            ) : null}
                          </td>
                          <td className="px-4 py-2">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                                entry.outcome === 'success'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                                  : entry.outcome === 'skipped'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
                                    : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'
                              }`}
                            >
                              {t(
                                `admin.commerce.memberships.teamSeats.auditOutcome.${entry.outcome}`,
                                entry.outcome,
                              )}
                            </span>
                          </td>
                          <td className="px-4 py-2">
                            {entry.userId || '-'}
                          </td>
                          <td className="px-4 py-2">
                            {entry.actorUserId || entry.actorType || '-'}
                          </td>
                          <td className="px-4 py-2 text-slate-500">
                            {entry.reason || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <BottomPagination
                disabled={isMutating}
                hasNextPage={seatAuditHasMore}
                itemCount={seatAudit.length}
                nextLabel={t('common.pagination.next', 'Next page')}
                onNextPage={() => setSeatAuditPage((current) => current + 1)}
                onPageSizeChange={() => undefined}
                onPreviousPage={() =>
                  setSeatAuditPage((current) => Math.max(1, current - 1))
                }
                page={seatAuditPage}
                pageLabel={membershipPageLabel(t, seatAuditPage, {
                  totalPages: Math.max(
                    1,
                    Math.ceil(seatAuditTotal / Math.max(1, SEAT_AUDIT_PAGE_SIZE)),
                  ),
                })}
                pageSize={SEAT_AUDIT_PAGE_SIZE}
                pageSizeLabel={t('common.pagination.rows', 'Rows')}
                pageSizeOptions={[SEAT_AUDIT_PAGE_SIZE]}
                previousLabel={t('common.pagination.previous', 'Previous page')}
                showingLabel={t('common.pagination.showing', 'Showing')}
              />
            </div>
          </>
        ) : (
          <MembershipEmptyState title={t('admin.commerce.memberships.teamSeats.noSubscription', 'No team subscription for this organization')} />
        )}
      </div>
    </MembershipAdminPageShell>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-md border px-3 py-2">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function newRequestId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function downloadCsvFile(fileName: string, csv: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  if (typeof URL.createObjectURL !== 'function') return;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
