import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Download, Eye, Play, Plus, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { BottomPagination, resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';
import { MembershipAdminPageShell } from '../components/MembershipAdminPageShell';
import { MembershipDialog } from '../components/MembershipDialog';
import { MembershipDrawer } from '../components/MembershipDrawer';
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
  addMembershipsAdminTeamSeatBlacklist,
  allocateMembershipsAdminTeamSeats,
  assignMembershipsAdminTeamSeat,
  bulkReleaseMembershipsAdminTeamSeats,
  createMembershipsAdminTeamSeatPolicy,
  deleteMembershipsAdminTeamSeatPolicy,
  exportMembershipsAdminTeamSeats,
  fetchMembershipsAdminTeamSeatAudit,
  fetchMembershipsAdminTeamSeatBlacklist,
  fetchMembershipsAdminTeamSeatDetail,
  fetchMembershipsAdminTeamSeatOverview,
  fetchMembershipsAdminTeamSeatPolicies,
  fetchMembershipsAdminTeamSeats,
  fetchMembershipsAdminTeamSeatUnmetCandidates,
  fetchMembershipsAdminTeamSeatUsages,
  fetchMembershipsAdminTeamSubscription,
  fetchMembershipsAdminTeamSubscriptions,
  reconcileMembershipsAdminTeamSeats,
  releaseMembershipsAdminTeamSeat,
  removeMembershipsAdminTeamSeatBlacklist,
  triggerMembershipsAdminTeamSeatLogin,
  updateMembershipsAdminTeamSeatPolicy,
  updateMembershipsAdminTeamSeatPolicyAllocation,
  type MembershipsAdminTeamSeat,
  type MembershipsAdminTeamSeatAuditEntry,
  type MembershipsAdminTeamSeatBlacklistEntry,
  type MembershipsAdminTeamSeatDetail,
  type MembershipsAdminTeamSeatOverview,
  type MembershipsAdminTeamSeatPolicy,
  type MembershipsAdminTeamSeatPolicyAllocationType,
  type MembershipsAdminTeamSeatSource,
  type MembershipsAdminTeamSeatState,
  type MembershipsAdminTeamSeatUnmetCandidate,
  type MembershipsAdminTeamSeatUsage,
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

type TeamSeatSection = 'members' | 'policies' | 'blacklist' | 'audit';

type SeatUsageState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly usage: MembershipsAdminTeamSeatUsage }
  | { readonly status: 'error' };

const SEAT_PAGE_SIZE = 50;
const SEAT_AUDIT_PAGE_SIZE = 20;
const POLICY_PAGE_SIZE = 20;
const BLACKLIST_PAGE_SIZE = 20;
const UNMET_PAGE_SIZE = 50;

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
  const [overview, setOverview] = useState<MembershipsAdminTeamSeatOverview | null>(null);
  const [activeSection, setActiveSection] = useState<TeamSeatSection>('members');
  const [seatUsage, setSeatUsage] = useState<ReadonlyMap<string, SeatUsageState>>(() => new Map());
  const [detailTarget, setDetailTarget] = useState<MembershipsAdminTeamSeat | null>(null);
  const [seatDetail, setSeatDetail] = useState<MembershipsAdminTeamSeatDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [policies, setPolicies] = useState<MembershipsAdminTeamSeatPolicy[]>([]);
  const [policyTotal, setPolicyTotal] = useState(0);
  const [policyPage, setPolicyPage] = useState(1);
  const [policyHasMore, setPolicyHasMore] = useState(false);
  const [policyLoading, setPolicyLoading] = useState(false);
  const [policyDepartmentId, setPolicyDepartmentId] = useState('');
  const [policyAllocationType, setPolicyAllocationType] = useState<MembershipsAdminTeamSeatPolicyAllocationType>('auto');
  const [deletePolicyTarget, setDeletePolicyTarget] = useState<MembershipsAdminTeamSeatPolicy | null>(null);
  const [deletePolicyKeepAssigned, setDeletePolicyKeepAssigned] = useState(false);
  const [unmetPolicyId, setUnmetPolicyId] = useState('');
  const [unmetCandidates, setUnmetCandidates] = useState<MembershipsAdminTeamSeatUnmetCandidate[]>([]);
  const [unmetTotal, setUnmetTotal] = useState(0);
  const [unmetHasMore, setUnmetHasMore] = useState(false);
  const [unmetLoading, setUnmetLoading] = useState(false);
  const [blacklist, setBlacklist] = useState<MembershipsAdminTeamSeatBlacklistEntry[]>([]);
  const [blacklistTotal, setBlacklistTotal] = useState(0);
  const [blacklistPage, setBlacklistPage] = useState(1);
  const [blacklistHasMore, setBlacklistHasMore] = useState(false);
  const [blacklistLoading, setBlacklistLoading] = useState(false);
  const [blacklistUserId, setBlacklistUserId] = useState('');
  const [blacklistReason, setBlacklistReason] = useState('');
  const organizationsRequestIdRef = useRef(0);
  const seatsRequestIdRef = useRef(0);
  const auditRequestIdRef = useRef(0);
  const overviewRequestIdRef = useRef(0);
  const policiesRequestIdRef = useRef(0);
  const blacklistRequestIdRef = useRef(0);
  const unmetRequestIdRef = useRef(0);
  const detailRequestIdRef = useRef(0);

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

  const loadOverview = useCallback(async (nextOrganizationId: string) => {
    const requestId = ++overviewRequestIdRef.current;
    if (!nextOrganizationId) {
      setOverview(null);
      return;
    }
    try {
      const result = await fetchMembershipsAdminTeamSeatOverview(nextOrganizationId);
      if (requestId === overviewRequestIdRef.current) setOverview(result);
    } catch {
      // The overview is an enrichment over the subscription row; keep the page usable.
      if (requestId === overviewRequestIdRef.current) setOverview(null);
    }
  }, []);

  const loadPolicies = useCallback(async (nextOrganizationId: string, page: number) => {
    const requestId = ++policiesRequestIdRef.current;
    if (!nextOrganizationId) {
      setPolicies([]);
      setPolicyTotal(0);
      setPolicyHasMore(false);
      return;
    }
    setPolicyLoading(true);
    try {
      const result = await fetchMembershipsAdminTeamSeatPolicies(nextOrganizationId, {
        page,
        pageSize: POLICY_PAGE_SIZE,
      });
      if (requestId !== policiesRequestIdRef.current) return;
      if (result.items.length === 0 && result.total > 0 && page > 1) {
        setPolicyPage(Math.max(1, Math.ceil(result.total / Math.max(1, result.pageSize))));
        return;
      }
      setPolicies(result.items);
      setPolicyTotal(result.total);
      setPolicyHasMore(result.hasMore);
    } catch (loadError) {
      if (requestId === policiesRequestIdRef.current) {
        setError(
          resolveProblemMessage(
            loadError,
            t,
            t('admin.commerce.memberships.teamSeats.policiesLoadError', 'Seat policies could not be loaded.'),
          ),
        );
      }
    } finally {
      if (requestId === policiesRequestIdRef.current) setPolicyLoading(false);
    }
  }, [t]);

  const loadBlacklist = useCallback(async (nextOrganizationId: string, page: number) => {
    const requestId = ++blacklistRequestIdRef.current;
    if (!nextOrganizationId) {
      setBlacklist([]);
      setBlacklistTotal(0);
      setBlacklistHasMore(false);
      return;
    }
    setBlacklistLoading(true);
    try {
      const result = await fetchMembershipsAdminTeamSeatBlacklist(nextOrganizationId, {
        page,
        pageSize: BLACKLIST_PAGE_SIZE,
      });
      if (requestId !== blacklistRequestIdRef.current) return;
      if (result.items.length === 0 && result.total > 0 && page > 1) {
        setBlacklistPage(Math.max(1, Math.ceil(result.total / Math.max(1, result.pageSize))));
        return;
      }
      setBlacklist(result.items);
      setBlacklistTotal(result.total);
      setBlacklistHasMore(result.hasMore);
    } catch (loadError) {
      if (requestId === blacklistRequestIdRef.current) {
        setError(
          resolveProblemMessage(
            loadError,
            t,
            t('admin.commerce.memberships.teamSeats.blacklistLoadError', 'Seat blacklist could not be loaded.'),
          ),
        );
      }
    } finally {
      if (requestId === blacklistRequestIdRef.current) setBlacklistLoading(false);
    }
  }, [t]);

  const loadUnmet = useCallback(
    async (nextOrganizationId: string, policyId: string) => {
      const requestId = ++unmetRequestIdRef.current;
      if (!nextOrganizationId) {
        setUnmetCandidates([]);
        setUnmetTotal(0);
        setUnmetHasMore(false);
        return;
      }
      setUnmetLoading(true);
      try {
        const result = await fetchMembershipsAdminTeamSeatUnmetCandidates(nextOrganizationId, {
          page: 1,
          pageSize: UNMET_PAGE_SIZE,
          ...(policyId ? { policyId } : {}),
        });
        if (requestId !== unmetRequestIdRef.current) return;
        setUnmetCandidates(result.items);
        setUnmetTotal(result.total);
        setUnmetHasMore(result.hasMore);
      } catch {
        if (requestId === unmetRequestIdRef.current) {
          setUnmetCandidates([]);
          setUnmetTotal(0);
          setUnmetHasMore(false);
        }
      } finally {
        if (requestId === unmetRequestIdRef.current) setUnmetLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadOrganizations();
    return () => {
      organizationsRequestIdRef.current += 1;
      seatsRequestIdRef.current += 1;
      auditRequestIdRef.current += 1;
      overviewRequestIdRef.current += 1;
      policiesRequestIdRef.current += 1;
      blacklistRequestIdRef.current += 1;
      unmetRequestIdRef.current += 1;
      detailRequestIdRef.current += 1;
    };
  }, [loadOrganizations]);

  useEffect(() => {
    setOverview(null);
    void loadOverview(organizationId);
  }, [loadOverview, organizationId]);

  useEffect(() => {
    void loadPolicies(organizationId, policyPage);
  }, [loadPolicies, organizationId, policyPage, auditRefreshKey]);

  useEffect(() => {
    void loadBlacklist(organizationId, blacklistPage);
  }, [blacklistPage, loadBlacklist, organizationId, auditRefreshKey]);

  useEffect(() => {
    void loadUnmet(organizationId, unmetPolicyId);
  }, [auditRefreshKey, loadUnmet, organizationId, unmetPolicyId]);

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

  useEffect(() => {
    if (seats.length === 0) {
      setSeatUsage(new Map());
      return;
    }
    let active = true;
    const initial = new Map<string, SeatUsageState>();
    const assignmentIds: string[] = [];
    for (const { seat } of seats) {
      const key = seat.assignmentId || seat.userId;
      if (!seat.assignmentId) {
        // Legacy or partial rows cannot be attributed; never send an empty
        // selector and keep the honest unavailable state.
        initial.set(key, { status: 'error' });
        continue;
      }
      initial.set(key, { status: 'loading' });
      if (!assignmentIds.includes(seat.assignmentId)) assignmentIds.push(seat.assignmentId);
    }
    setSeatUsage(initial);
    if (assignmentIds.length === 0) {
      return () => {
        active = false;
      };
    }
    void fetchMembershipsAdminTeamSeatUsages(assignmentIds).then((usages) => {
      if (!active) return;
      const bySeat = new Map(usages.map((usage) => [usage.seatId, usage]));
      const entries = new Map<string, SeatUsageState>();
      for (const { seat } of seats) {
        const key = seat.assignmentId || seat.userId;
        const usage = seat.assignmentId ? bySeat.get(seat.assignmentId) : undefined;
        entries.set(
          key,
          seat.assignmentId && usage !== undefined
            ? { status: 'ready', usage }
            : { status: 'error' },
        );
      }
      setSeatUsage(entries);
    }).catch(() => {
      if (!active) return;
      const entries = new Map<string, SeatUsageState>();
      for (const { seat } of seats) {
        entries.set(seat.assignmentId || seat.userId, { status: 'error' });
      }
      setSeatUsage(entries);
    });
    return () => {
      active = false;
    };
  }, [seats]);

  const openSeatDetail = (seat: MembershipsAdminTeamSeat) => {
    if (!organizationId) return;
    const requestId = ++detailRequestIdRef.current;
    setDetailTarget(seat);
    setSeatDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    void fetchMembershipsAdminTeamSeatDetail(organizationId, seat.userId)
      .then((detail) => {
        if (requestId === detailRequestIdRef.current) setSeatDetail(detail);
      })
      .catch((loadError: unknown) => {
        if (requestId === detailRequestIdRef.current) {
          setDetailError(
            resolveProblemMessage(
              loadError,
              t,
              t('admin.commerce.memberships.teamSeats.detailLoadError', 'Seat detail could not be loaded.'),
            ),
          );
        }
      })
      .finally(() => {
        if (requestId === detailRequestIdRef.current) setDetailLoading(false);
      });
  };

  const closeSeatDetail = () => {
    detailRequestIdRef.current += 1;
    setDetailTarget(null);
    setSeatDetail(null);
    setDetailError(null);
    setDetailLoading(false);
  };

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
      await loadOverview(organizationId);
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

  const handleLoginTrigger = () => {
    const userId = assignUserId.trim();
    if (!userId || !organizationId) return;
    void runMutation(async () => {
      const assigned = await triggerMembershipsAdminTeamSeatLogin(organizationId, userId);
      setAssignUserId('');
      return t(
        'admin.commerce.memberships.teamSeats.loginTriggered',
        'Login allocation granted seat {{seatNo}} to {{userId}}.',
        { seatNo: assigned.seatNo, userId: assigned.userId },
      );
    }, t('admin.commerce.memberships.teamSeats.loginTriggeredDone', 'Login allocation triggered.'));
  };

  const handleCreatePolicy = () => {
    const departmentId = policyDepartmentId.trim();
    if (!departmentId || !organizationId) return;
    void runMutation(async () => {
      const created = await createMembershipsAdminTeamSeatPolicy(
        organizationId,
        departmentId,
        policyAllocationType,
      );
      setPolicyDepartmentId('');
      return t(
        'admin.commerce.memberships.teamSeats.policyCreated',
        'Created {{allocationType}} policy for department {{departmentId}}.',
        {
          allocationType: t(
            `admin.commerce.memberships.teamSeats.allocationTypeValue.${created.allocationType}`,
            created.allocationType,
          ),
          departmentId: created.departmentId,
        },
      );
    }, t('admin.commerce.memberships.teamSeats.policyCreatedDone', 'Department policy created.'));
  };

  const handlePolicyAllocationChange = (
    policy: MembershipsAdminTeamSeatPolicy,
    allocationType: MembershipsAdminTeamSeatPolicyAllocationType,
  ) => {
    if (allocationType === policy.allocationType) return;
    void runMutation(async () => {
      await updateMembershipsAdminTeamSeatPolicyAllocation(organizationId, policy.policyId, allocationType);
    }, t('admin.commerce.memberships.teamSeats.policyAllocationUpdated', 'Department policy allocation updated.'));
  };

  const handleConfirmDeletePolicy = () => {
    if (!deletePolicyTarget) return;
    const target = deletePolicyTarget;
    const keepAssigned = deletePolicyKeepAssigned;
    setDeletePolicyTarget(null);
    void runMutation(async () => {
      const result = await deleteMembershipsAdminTeamSeatPolicy(
        organizationId,
        target.policyId,
        keepAssigned,
      );
      return t(
        'admin.commerce.memberships.teamSeats.policyDeletedResult',
        'Policy deleted: {{released}} released, {{retained}} retained ({{converted}} converted to direct).',
        {
          released: result.releasedCount,
          retained: result.retainedCount,
          converted: result.convertedToDirectCount,
        },
      );
    }, t('admin.commerce.memberships.teamSeats.policyDeleted', 'Department policy deleted.'));
  };

  const handleAddBlacklist = () => {
    const userId = blacklistUserId.trim();
    if (!userId || !organizationId) return;
    void runMutation(async () => {
      await addMembershipsAdminTeamSeatBlacklist(organizationId, userId, blacklistReason);
      setBlacklistUserId('');
      setBlacklistReason('');
      return t(
        'admin.commerce.memberships.teamSeats.blacklistAdded',
        'Member {{userId}} added to the seat blacklist.',
        { userId },
      );
    }, t('admin.commerce.memberships.teamSeats.blacklistAddedDone', 'Member added to the seat blacklist.'));
  };

  const handleRemoveBlacklist = (entry: MembershipsAdminTeamSeatBlacklistEntry) => {
    const confirmed = confirmMembershipAction(
      t(
        'admin.commerce.memberships.teamSeats.blacklistRemoveConfirm',
        'Remove {{userId}} from the seat blacklist? Auto policies are re-evaluated immediately.',
        { userId: entry.userId },
      ),
    );
    if (!confirmed) return;
    void runMutation(
      () => removeMembershipsAdminTeamSeatBlacklist(organizationId, entry.userId),
      t('admin.commerce.memberships.teamSeats.blacklistRemoved', 'Member removed from the seat blacklist.'),
    );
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
    setPolicyPage(1);
    setPolicyDepartmentId('');
    setUnmetPolicyId('');
    setBlacklistPage(1);
    setBlacklistUserId('');
    setBlacklistReason('');
    closeSeatDetail();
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
        void loadOverview(organizationId);
        void loadSeats(organizationId, currentSeatQuery);
        void loadPolicies(organizationId, policyPage);
        void loadBlacklist(organizationId, blacklistPage);
        void loadUnmet(organizationId, unmetPolicyId);
        setAuditRefreshKey((value) => value + 1);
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

            {overview?.anomalyCode || overview?.allocationBlocked || overview?.serviceAvailability ? (
              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-600 dark:border-white/10 dark:text-slate-300"
                role="status"
              >
                {overview.utilization !== null ? (
                  <span>
                    {t('admin.commerce.memberships.teamSeats.utilization', 'Utilization')}{' '}
                    <strong className="tabular-nums">{Math.round(overview.utilization * 100)}%</strong>
                  </span>
                ) : null}
                {overview.dataUpdatedAt ? (
                  <span>
                    {t('admin.commerce.memberships.teamSeats.dataUpdatedAt', 'Updated')}{' '}
                    {formatMembershipDateTime(overview.dataUpdatedAt, displayLocale)}
                  </span>
                ) : null}
                {overview.anomalyCode ? (
                  <span className="font-medium text-amber-700 dark:text-amber-300">
                    {t('admin.commerce.memberships.teamSeats.anomaly', 'Seat anomaly')}: {overview.anomalyCode}
                  </span>
                ) : null}
                {overview.serviceAvailability ? (
                  <span>
                    {t('admin.commerce.memberships.teamSeats.serviceAvailability', 'Service availability')}:{' '}
                    {overview.serviceAvailability}
                    {overview.serviceUnavailableReason ? ` (${overview.serviceUnavailableReason})` : ''}
                  </span>
                ) : null}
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
              <button
                className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
                disabled={isMutating || !assignUserId.trim() || !subscription}
                onClick={handleLoginTrigger}
                type="button"
              >
                <Play className="h-4 w-4" />
                {t('admin.commerce.memberships.teamSeats.triggerLogin', 'Trigger login allocation')}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 pb-2 dark:border-white/10" role="tablist">
              {(['members', 'policies', 'blacklist', 'audit'] as const).map((section) => (
                <button
                  aria-selected={activeSection === section}
                  className={`rounded-md px-3 py-1.5 text-sm ${
                    activeSection === section
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10'
                  }`}
                  key={section}
                  onClick={() => setActiveSection(section)}
                  role="tab"
                  type="button"
                >
                  {t(`admin.commerce.memberships.teamSeats.tab.${section}`, section)}
                </button>
              ))}
            </div>

            {activeSection === 'members' ? (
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
                        {t('admin.commerce.memberships.teamSeats.usage', 'Usage')}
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
                            {(() => {
                              const usage = seatUsage.get(seat.assignmentId || seat.userId);
                              if (!seat.assignmentId || usage === undefined || usage.status === 'loading') {
                                return (
                                  <span className="text-xs text-slate-500">
                                    {t('admin.commerce.memberships.teamSeats.usageLoading', 'Loading...')}
                                  </span>
                                );
                              }
                              if (usage.status === 'error') {
                                return (
                                  <span className="text-xs text-slate-500">
                                    {t('admin.commerce.memberships.teamSeats.usageUnavailable', 'Usage unavailable')}
                                  </span>
                                );
                              }
                              return (
                                <>
                                  <strong className="tabular-nums">{usage.usage.points}</strong>
                                  <div className="text-xs text-slate-500">
                                    {t(
                                      'admin.commerce.memberships.teamSeats.usageRequests',
                                      '{{requests}} request(s)',
                                      { requests: usage.usage.requestCount },
                                    )}
                                  </div>
                                </>
                              );
                            })()}
                          </td>
                          <td className="py-2 pr-3">
                            {formatMembershipDateTime(seat.assignedAt, displayLocale)}
                          </td>
                          <td className="py-2 pr-3">
                            <MembershipTableActions>
                              <MembershipIconActionButton
                                disabled={isMutating}
                                icon={<Eye className="h-4 w-4" />}
                                label={t('admin.commerce.memberships.teamSeats.viewDetail', 'View seat detail')}
                                onClick={() => openSeatDetail(seat)}
                              />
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
            ) : null}

            {activeSection === 'policies' ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-end gap-2 rounded-md border px-3 py-2">
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="text-slate-600 dark:text-slate-300">
                      {t('admin.commerce.memberships.teamSeats.policyDepartmentId', 'Department ID')}
                    </span>
                    <input
                      className="min-w-56 rounded-md border px-3 py-1.5 text-sm"
                      onChange={(event) => setPolicyDepartmentId(event.target.value)}
                      placeholder={t(
                        'admin.commerce.memberships.teamSeats.policyDepartmentIdPlaceholder',
                        'IAM department id',
                      )}
                      value={policyDepartmentId}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="text-slate-600 dark:text-slate-300">
                      {t('admin.commerce.memberships.teamSeats.policyAllocationType', 'Allocation type')}
                    </span>
                    <select
                      className="min-w-40 rounded-md border px-3 py-1.5 text-sm"
                      onChange={(event) =>
                        setPolicyAllocationType(event.target.value === 'login' ? 'login' : 'auto')
                      }
                      value={policyAllocationType}
                    >
                      <option value="auto">
                        {t('admin.commerce.memberships.teamSeats.allocationTypeValue.auto', 'Department auto')}
                      </option>
                      <option value="login">
                        {t('admin.commerce.memberships.teamSeats.allocationTypeValue.login', 'Department login')}
                      </option>
                    </select>
                  </label>
                  <button
                    className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                    disabled={isMutating || !organizationId || !policyDepartmentId.trim()}
                    onClick={handleCreatePolicy}
                    type="button"
                  >
                    <Plus className="h-4 w-4" />
                    {t('admin.commerce.memberships.teamSeats.createPolicy', 'Add policy')}
                  </button>
                </div>

                <MembershipTablePanel
                  footer={
                    <BottomPagination
                      disabled={policyLoading || isMutating}
                      hasNextPage={policyHasMore}
                      itemCount={policies.length}
                      nextLabel={t('common.pagination.next', 'Next page')}
                      onNextPage={() => setPolicyPage((current) => current + 1)}
                      onPageSizeChange={() => undefined}
                      onPreviousPage={() => setPolicyPage((current) => Math.max(1, current - 1))}
                      page={policyPage}
                      pageLabel={membershipPageLabel(t, policyPage, {
                        totalPages: Math.max(1, Math.ceil(policyTotal / POLICY_PAGE_SIZE)),
                      })}
                      pageSize={POLICY_PAGE_SIZE}
                      pageSizeLabel={t('common.pagination.rows', 'Rows')}
                      pageSizeOptions={[POLICY_PAGE_SIZE]}
                      previousLabel={t('common.pagination.previous', 'Previous page')}
                      showingLabel={t('common.pagination.showing', 'Showing')}
                      summary={t(
                        'admin.commerce.memberships.teamSeats.policyCount',
                        '{{total}} department policy(ies)',
                        { total: policyTotal },
                      )}
                    />
                  }
                >
                  {policyLoading ? (
                    <div className="px-4 py-8 text-center text-sm text-slate-500">
                      {t('admin.commerce.memberships.loading', 'Loading membership records...')}
                    </div>
                  ) : policies.length === 0 ? (
                    <MembershipEmptyState
                      title={t(
                        'admin.commerce.memberships.teamSeats.policiesEmpty',
                        'No department allocation policies yet.',
                      )}
                    />
                  ) : (
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b text-xs uppercase text-slate-500">
                          <th className="px-4 py-2 font-medium">
                            {t('admin.commerce.memberships.teamSeats.policyDepartment', 'Department')}
                          </th>
                          <th className="px-4 py-2 font-medium">
                            {t('admin.commerce.memberships.teamSeats.policyAllocationType', 'Allocation type')}
                          </th>
                          <th className="px-4 py-2 font-medium">
                            {t('admin.commerce.memberships.teamSeats.policyAllocated', 'Allocated')}
                          </th>
                          <th className="px-4 py-2 font-medium">
                            {t('admin.commerce.memberships.teamSeats.policyUnmet', 'Unmet')}
                          </th>
                          <th className="px-4 py-2 font-medium">
                            {t('admin.commerce.memberships.teamSeats.actions', 'Actions')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {policies.map((policy) => (
                          <tr className="border-b last:border-0" key={policy.policyId}>
                            <td className="px-4 py-2">
                              <div>{policy.departmentId}</div>
                              <div className="text-xs text-slate-500">{policy.policyId}</div>
                            </td>
                            <td className="px-4 py-2">
                              <select
                                aria-label={t(
                                  'admin.commerce.memberships.teamSeats.policyAllocationType',
                                  'Allocation type',
                                )}
                                className="rounded-md border px-2 py-1 text-sm"
                                disabled={isMutating}
                                onChange={(event) =>
                                  handlePolicyAllocationChange(
                                    policy,
                                    event.target.value === 'login' ? 'login' : 'auto',
                                  )
                                }
                                value={policy.allocationType}
                              >
                                <option value="auto">
                                  {t('admin.commerce.memberships.teamSeats.allocationTypeValue.auto', 'Department auto')}
                                </option>
                                <option value="login">
                                  {t('admin.commerce.memberships.teamSeats.allocationTypeValue.login', 'Department login')}
                                </option>
                              </select>
                            </td>
                            <td className="px-4 py-2 tabular-nums">{policy.allocatedCount}</td>
                            <td className="px-4 py-2 tabular-nums">
                              {policy.unmetCount > 0 ? (
                                <button
                                  className="text-amber-700 underline-offset-2 hover:underline dark:text-amber-300"
                                  onClick={() => setUnmetPolicyId(policy.policyId)}
                                  type="button"
                                >
                                  {policy.unmetCount}
                                </button>
                              ) : (
                                policy.unmetCount
                              )}
                            </td>
                            <td className="px-4 py-2">
                              <MembershipTableActions>
                                <MembershipIconActionButton
                                  disabled={isMutating}
                                  icon={<Trash2 className="h-4 w-4" />}
                                  label={t('admin.commerce.memberships.teamSeats.deletePolicy', 'Delete policy')}
                                  onClick={() => {
                                    setDeletePolicyKeepAssigned(false);
                                    setDeletePolicyTarget(policy);
                                  }}
                                  tone="danger"
                                />
                              </MembershipTableActions>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </MembershipTablePanel>

                <div className="rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-white/10">
                    <div>
                      <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {t('admin.commerce.memberships.teamSeats.unmetTitle', 'Unmet seat candidates')}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {t(
                          'admin.commerce.memberships.teamSeats.unmetDescription',
                          'Members covered by an auto policy who could not receive a seat because capacity is exhausted.',
                        )}
                      </div>
                    </div>
                    <select
                      aria-label={t('admin.commerce.memberships.teamSeats.unmetPolicyFilter', 'Filter by policy')}
                      className="min-w-48 rounded-md border px-2 py-1 text-sm"
                      onChange={(event) => setUnmetPolicyId(event.target.value)}
                      value={unmetPolicyId}
                    >
                      <option value="">
                        {t('admin.commerce.memberships.teamSeats.filterAll', 'All')}
                      </option>
                      {policies.map((policy) => (
                        <option key={policy.policyId} value={policy.policyId}>
                          {policy.departmentId} · {policy.policyId}
                        </option>
                      ))}
                    </select>
                  </div>
                  {unmetLoading ? (
                    <div className="px-4 py-6 text-center text-sm text-slate-500">
                      {t('admin.commerce.memberships.loading', 'Loading membership records...')}
                    </div>
                  ) : unmetCandidates.length === 0 ? (
                    <div className="px-4 py-6 text-center text-sm text-slate-500">
                      {t('admin.commerce.memberships.teamSeats.unmetEmpty', 'No unmet candidates.')}
                    </div>
                  ) : (
                    <div className="overflow-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b text-xs uppercase text-slate-500">
                            <th className="px-4 py-2 font-medium">
                              {t('admin.commerce.memberships.teamSeats.policyDepartment', 'Department')}
                            </th>
                            <th className="px-4 py-2 font-medium">
                              {t('admin.commerce.memberships.teamSeats.member', 'Member')}
                            </th>
                            <th className="px-4 py-2 font-medium">
                              {t('admin.commerce.memberships.teamSeats.unmetReason', 'Reason')}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {unmetCandidates.map((candidate) => (
                            <tr className="border-b last:border-0" key={`${candidate.policyId}-${candidate.userId}`}>
                              <td className="px-4 py-2">
                                <div>{candidate.departmentId}</div>
                                <div className="text-xs text-slate-500">{candidate.policyId}</div>
                              </td>
                              <td className="px-4 py-2">
                                <div>{candidate.userId}</div>
                                <div className="text-xs text-slate-500">{candidate.memberDepartmentId}</div>
                              </td>
                              <td className="px-4 py-2 text-slate-500">{candidate.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {unmetHasMore ? (
                        <p className="px-4 py-2 text-xs text-slate-500">
                          {t(
                            'admin.commerce.memberships.teamSeats.unmetTruncated',
                            'Showing the first {{shown}} of {{total}} unmet candidates. Narrow by policy to inspect the rest.',
                            { shown: unmetCandidates.length, total: unmetTotal },
                          )}
                        </p>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {activeSection === 'blacklist' ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-end gap-2 rounded-md border px-3 py-2">
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="text-slate-600 dark:text-slate-300">
                      {t('admin.commerce.memberships.teamSeats.blacklistUserId', 'Member user ID')}
                    </span>
                    <input
                      className="min-w-56 rounded-md border px-3 py-1.5 text-sm"
                      onChange={(event) => setBlacklistUserId(event.target.value)}
                      placeholder={t(
                        'admin.commerce.memberships.teamSeats.memberUserIdPlaceholder',
                        'IAM user id of an active organization member',
                      )}
                      value={blacklistUserId}
                    />
                  </label>
                  <label className="flex min-w-56 flex-1 flex-col gap-1 text-sm">
                    <span className="text-slate-600 dark:text-slate-300">
                      {t('admin.commerce.memberships.teamSeats.blacklistReason', 'Reason (optional)')}
                    </span>
                    <input
                      className="min-w-48 rounded-md border px-3 py-1.5 text-sm"
                      onChange={(event) => setBlacklistReason(event.target.value)}
                      value={blacklistReason}
                    />
                  </label>
                  <button
                    className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                    disabled={isMutating || !organizationId || !blacklistUserId.trim()}
                    onClick={handleAddBlacklist}
                    type="button"
                  >
                    <Plus className="h-4 w-4" />
                    {t('admin.commerce.memberships.teamSeats.blacklistAdd', 'Add to blacklist')}
                  </button>
                </div>

                <MembershipTablePanel
                  footer={
                    <BottomPagination
                      disabled={blacklistLoading || isMutating}
                      hasNextPage={blacklistHasMore}
                      itemCount={blacklist.length}
                      nextLabel={t('common.pagination.next', 'Next page')}
                      onNextPage={() => setBlacklistPage((current) => current + 1)}
                      onPageSizeChange={() => undefined}
                      onPreviousPage={() => setBlacklistPage((current) => Math.max(1, current - 1))}
                      page={blacklistPage}
                      pageLabel={membershipPageLabel(t, blacklistPage, {
                        totalPages: Math.max(1, Math.ceil(blacklistTotal / BLACKLIST_PAGE_SIZE)),
                      })}
                      pageSize={BLACKLIST_PAGE_SIZE}
                      pageSizeLabel={t('common.pagination.rows', 'Rows')}
                      pageSizeOptions={[BLACKLIST_PAGE_SIZE]}
                      previousLabel={t('common.pagination.previous', 'Previous page')}
                      showingLabel={t('common.pagination.showing', 'Showing')}
                      summary={t(
                        'admin.commerce.memberships.teamSeats.blacklistCount',
                        '{{total}} blacklisted member(s)',
                        { total: blacklistTotal },
                      )}
                    />
                  }
                >
                  {blacklistLoading ? (
                    <div className="px-4 py-8 text-center text-sm text-slate-500">
                      {t('admin.commerce.memberships.loading', 'Loading membership records...')}
                    </div>
                  ) : blacklist.length === 0 ? (
                    <MembershipEmptyState
                      title={t(
                        'admin.commerce.memberships.teamSeats.blacklistEmpty',
                        'No blacklisted members.',
                      )}
                    />
                  ) : (
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b text-xs uppercase text-slate-500">
                          <th className="px-4 py-2 font-medium">
                            {t('admin.commerce.memberships.teamSeats.member', 'Member')}
                          </th>
                          <th className="px-4 py-2 font-medium">
                            {t('admin.commerce.memberships.teamSeats.blacklistReason', 'Reason (optional)')}
                          </th>
                          <th className="px-4 py-2 font-medium">
                            {t('admin.commerce.memberships.teamSeats.auditActor', 'Actor')}
                          </th>
                          <th className="px-4 py-2 font-medium">
                            {t('admin.commerce.memberships.teamSeats.auditTime', 'Time')}
                          </th>
                          <th className="px-4 py-2 font-medium">
                            {t('admin.commerce.memberships.teamSeats.actions', 'Actions')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {blacklist.map((entry) => (
                          <tr className="border-b last:border-0" key={entry.userId}>
                            <td className="px-4 py-2">{entry.userId}</td>
                            <td className="px-4 py-2 text-slate-500">{entry.reason || '-'}</td>
                            <td className="px-4 py-2">{entry.addedByUserId || '-'}</td>
                            <td className="px-4 py-2 tabular-nums text-slate-500">
                              {formatMembershipDateTime(entry.addedAt, displayLocale)}
                            </td>
                            <td className="px-4 py-2">
                              <MembershipTableActions>
                                <MembershipIconActionButton
                                  disabled={isMutating}
                                  icon={<Trash2 className="h-4 w-4" />}
                                  label={t(
                                    'admin.commerce.memberships.teamSeats.blacklistRemove',
                                    'Remove from blacklist',
                                  )}
                                  onClick={() => handleRemoveBlacklist(entry)}
                                />
                              </MembershipTableActions>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </MembershipTablePanel>
              </div>
            ) : null}

            {activeSection === 'audit' ? (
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
            ) : null}
          </>
        ) : (
          <MembershipEmptyState title={t('admin.commerce.memberships.teamSeats.noSubscription', 'No team subscription for this organization')} />
        )}

        <MembershipDrawer
          {...(detailTarget
            ? {
                description: `${detailTarget.memberDisplayName || detailTarget.memberName || detailTarget.userId} · #${detailTarget.seatNo}`,
              }
            : {})}
          isOpen={detailTarget !== null}
          onClose={closeSeatDetail}
          title={t('admin.commerce.memberships.teamSeats.detailTitle', 'Seat detail')}
        >
          {detailLoading ? (
            <p className="text-sm text-slate-500">
              {t('admin.commerce.memberships.loading', 'Loading membership records...')}
            </p>
          ) : detailError ? (
            <div className="flex flex-col items-start gap-2 text-sm" role="alert">
              <p className="text-red-600 dark:text-red-300">{detailError}</p>
              <button
                className="rounded-md border px-3 py-1.5 text-xs"
                onClick={() => {
                  if (detailTarget) openSeatDetail(detailTarget);
                }}
                type="button"
              >
                {t('common.actions.retry', 'Retry')}
              </button>
            </div>
          ) : seatDetail ? (
            <div className="flex flex-col gap-4 text-sm">
              <dl className="grid grid-cols-2 gap-2">
                <div>
                  <dt className="text-xs text-slate-500">
                    {t('admin.commerce.memberships.teamSeats.memberUserId', 'Member user id')}
                  </dt>
                  <dd>{seatDetail.userId}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">
                    {t('admin.commerce.memberships.teamSeats.state', 'State')}
                  </dt>
                  <dd>{seatDetail.state ? <MembershipStatusBadge status={seatDetail.state} /> : '-'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">
                    {t('admin.commerce.memberships.teamSeats.firstSource', 'First source')}
                  </dt>
                  <dd>{seatDetail.firstSource || '-'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">
                    {t('admin.commerce.memberships.teamSeats.primarySource', 'Primary source')}
                  </dt>
                  <dd>{seatDetail.primarySource || '-'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">
                    {t('admin.commerce.memberships.teamSeats.assignmentId', 'Assignment ID')}
                  </dt>
                  <dd className="break-all">
                    {seatDetail.currentAssignment?.assignmentId || '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">
                    {t('admin.commerce.memberships.teamSeats.supportingSources', 'Supporting sources')}
                  </dt>
                  <dd>{seatDetail.supportingSources.length > 0 ? seatDetail.supportingSources.join(', ') : '-'}</dd>
                </div>
              </dl>

              <section>
                <h4 className="mb-1 font-medium">
                  {t('admin.commerce.memberships.teamSeats.assignmentHistory', 'Assignment history')}
                </h4>
                {seatDetail.assignments.length === 0 ? (
                  <p className="text-xs text-slate-500">-</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {seatDetail.assignments.map((entry) => (
                      <li className="rounded-md border px-2 py-1.5" key={entry.assignmentId}>
                        <div>
                          #{entry.seatNo} · {entry.state} · {entry.firstSource || '-'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatMembershipDateTime(entry.assignedAt, displayLocale)}
                          {entry.revokedAt ? ` → ${formatMembershipDateTime(entry.revokedAt, displayLocale)}` : ''}
                          {entry.revokedReason ? ` (${entry.revokedReason})` : ''}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h4 className="mb-1 font-medium">
                  {t('admin.commerce.memberships.teamSeats.sourceClaims', 'Source claims')}
                </h4>
                {seatDetail.sourceClaims.length === 0 ? (
                  <p className="text-xs text-slate-500">-</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {seatDetail.sourceClaims.map((claim) => (
                      <li className="rounded-md border px-2 py-1.5" key={claim.claimId}>
                        <div>
                          {claim.sourceType} · {claim.state}
                        </div>
                        <div className="text-xs text-slate-500">
                          {[claim.policyId, claim.departmentId, claim.closeReason].filter(Boolean).join(' · ') || '-'}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h4 className="mb-1 font-medium">
                  {t('admin.commerce.memberships.teamSeats.changeLog', 'Change log')}
                </h4>
                {seatDetail.changeLog.length === 0 ? (
                  <p className="text-xs text-slate-500">-</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {seatDetail.changeLog.map((entry) => (
                      <li className="rounded-md border px-2 py-1.5" key={entry.id}>
                        <div>
                          {entry.action} · {entry.outcome}
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatMembershipDateTime(entry.createdAt, displayLocale)}
                          {entry.actorUserId ? ` · ${entry.actorUserId}` : ''}
                          {entry.reason ? ` · ${entry.reason}` : ''}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          ) : null}
        </MembershipDrawer>

        <MembershipDialog
          footer={
            <div className="flex justify-end gap-2">
              <button
                className="rounded-md border px-3 py-1.5 text-sm"
                onClick={() => setDeletePolicyTarget(null)}
                type="button"
              >
                {t('common.actions.cancel', 'Cancel')}
              </button>
              <button
                className="rounded-md bg-red-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                disabled={isMutating}
                onClick={handleConfirmDeletePolicy}
                type="button"
              >
                {t('admin.commerce.memberships.teamSeats.deletePolicy', 'Delete policy')}
              </button>
            </div>
          }
          isOpen={deletePolicyTarget !== null}
          onClose={() => setDeletePolicyTarget(null)}
          title={t('admin.commerce.memberships.teamSeats.deletePolicyTitle', 'Delete department policy')}
        >
          <div className="flex flex-col gap-3 text-sm">
            <p>
              {t(
                'admin.commerce.memberships.teamSeats.deletePolicyDescription',
                'Choose whether members whose seat is supported only by this policy keep a direct seat or lose the seat.',
              )}
            </p>
            <label className="flex items-start gap-2">
              <input
                checked={!deletePolicyKeepAssigned}
                name="delete-policy-disposition"
                onChange={() => setDeletePolicyKeepAssigned(false)}
                type="radio"
              />
              <span>
                {t(
                  'admin.commerce.memberships.teamSeats.deletePolicyRelease',
                  'Release seats supported only by this policy',
                )}
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input
                checked={deletePolicyKeepAssigned}
                name="delete-policy-disposition"
                onChange={() => setDeletePolicyKeepAssigned(true)}
                type="radio"
              />
              <span>
                {t(
                  'admin.commerce.memberships.teamSeats.deletePolicyKeep',
                  'Keep assigned members as direct seats',
                )}
              </span>
            </label>
          </div>
        </MembershipDialog>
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
