import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';
import { MembershipAdminPageShell } from '../components/MembershipAdminPageShell';
import { MembershipEmptyState } from '../components/MembershipEmptyState';
import { MembershipStatusBadge } from '../components/MembershipStatusBadge';
import {
  MembershipIconActionButton,
  MembershipTableActions,
  MembershipTablePanel,
  confirmMembershipAction,
} from '../components/MembershipPageControls';
import { formatMembershipDateTime } from '../membershipFormat';
import {
  allocateMembershipsAdminTeamSeats,
  assignMembershipsAdminTeamSeat,
  fetchMembershipsAdminTeamSeats,
  fetchMembershipsAdminTeamSubscription,
  fetchMembershipsAdminTeamSubscriptions,
  reconcileMembershipsAdminTeamSeats,
  releaseMembershipsAdminTeamSeat,
  updateMembershipsAdminTeamSeatPolicy,
  type MembershipsAdminTeamSeat,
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

export function MembershipTeamSeatsPage() {
  const { t, i18n } = useTranslation();
  const displayLocale = i18n.resolvedLanguage ?? i18n.language ?? 'en-US';

  const [subscriptions, setSubscriptions] = useState<MembershipsAdminTeamSubscription[]>([]);
  const [organizationId, setOrganizationId] = useState<string>('');
  const [subscription, setSubscription] = useState<MembershipsAdminTeamSubscription>();
  const [seats, setSeats] = useState<SeatRow[]>([]);
  const [seatTotal, setSeatTotal] = useState(0);
  const [assignUserId, setAssignUserId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const loadOrganizations = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const list = await fetchMembershipsAdminTeamSubscriptions({ pageSize: 200 });
      if (requestId !== requestIdRef.current) return;
      setSubscriptions(list);
      setOrganizationId((current) => current || list[0]?.organizationId || '');
    } catch (loadError) {
      if (requestId === requestIdRef.current) {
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
      if (requestId === requestIdRef.current) setIsLoading(false);
    }
  }, [t]);

  const loadSeats = useCallback(
    async (nextOrganizationId: string) => {
      if (!nextOrganizationId) {
        setSubscription(undefined);
        setSeats([]);
        setSeatTotal(0);
        return;
      }
      const requestId = ++requestIdRef.current;
      setIsLoading(true);
      setError(null);
      try {
        const [overview, page] = await Promise.all([
          fetchMembershipsAdminTeamSubscription(nextOrganizationId),
          fetchMembershipsAdminTeamSeats(nextOrganizationId, { pageSize: SEAT_PAGE_SIZE }),
        ]);
        if (requestId !== requestIdRef.current) return;
        setSubscription(overview);
        setSeats(page.items.map((seat) => ({ seat })));
        setSeatTotal(page.total);
      } catch (loadError) {
        if (requestId === requestIdRef.current) {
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
        if (requestId === requestIdRef.current) setIsLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    void loadOrganizations();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadOrganizations]);

  useEffect(() => {
    void loadSeats(organizationId);
  }, [loadSeats, organizationId]);

  const runMutation = async (action: () => Promise<void>, successMessage: string) => {
    setIsMutating(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      await loadSeats(organizationId);
      await loadOrganizations();
      setNotice(successMessage);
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
    const name = seat.memberDisplayName || seat.userId;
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
      setNotice(
        outcome.revokedCount > 0
          ? t(
              'admin.commerce.memberships.teamSeats.reconcileRevoked',
              '{{count}} seat assignment(s) revoked because the member left the organization.',
              { count: outcome.revokedCount },
            )
          : t(
              'admin.commerce.memberships.teamSeats.reconcileClean',
              'Every seat still belongs to an active organization member.',
            ),
      );
    }, t('admin.commerce.memberships.teamSeats.reconcileDone', 'Seat ledger reconciled.'));
  };

  const handleAllocate = () => {
    if (!organizationId) return;
    void runMutation(async () => {
      const granted = await allocateMembershipsAdminTeamSeats(organizationId);
      setNotice(
        granted.length > 0
          ? t(
              'admin.commerce.memberships.teamSeats.allocateGranted',
              '{{count}} member(s) received a free seat.',
              { count: granted.length },
            )
          : t(
              'admin.commerce.memberships.teamSeats.allocateNone',
              'No free seat was available to allocate.',
            ),
      );
    }, t('admin.commerce.memberships.teamSeats.allocateDone', 'Free seats allocated.'));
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
        void loadSeats(organizationId);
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
              onChange={(event) => setOrganizationId(event.target.value)}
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
                <span className="text-sm text-slate-500">
                  {t(
                    'admin.commerce.memberships.teamSeats.assignedCount',
                    '{{assigned}} of {{purchased}} seats assigned to {{total}} recorded assignment(s)',
                    {
                      assigned: subscription.seatsUsed,
                      purchased: subscription.seatsPurchased,
                      total: seatTotal,
                    },
                  )}
                </span>
              }
            >
              {seats.length === 0 ? (
                <MembershipEmptyState title={t('admin.commerce.memberships.teamSeats.empty', 'No seat assigned yet')} />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-slate-500">
                      <th className="py-2 pr-3 font-medium">
                        {t('admin.commerce.memberships.teamSeats.seatNo', 'Seat')}
                      </th>
                      <th className="py-2 pr-3 font-medium">
                        {t('admin.commerce.memberships.teamSeats.member', 'Member')}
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
                    {seats.map(({ seat }) => (
                      <tr className="border-b last:border-0" key={seat.userId}>
                        <td className="py-2 pr-3 tabular-nums">{seat.seatNo}</td>
                        <td className="py-2 pr-3">
                          <div>{seat.memberDisplayName || seat.userId}</div>
                          <div className="text-xs text-slate-500">{seat.userId}</div>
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
                    ))}
                  </tbody>
                </table>
              )}
            </MembershipTablePanel>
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
