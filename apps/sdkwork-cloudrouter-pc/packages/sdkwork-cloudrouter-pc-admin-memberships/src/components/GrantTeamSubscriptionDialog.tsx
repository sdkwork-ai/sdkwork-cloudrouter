import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CalendarClock, Check, CheckCircle2, Minus, Plus, Sparkles, Ticket, TicketCheck, UsersRound } from 'lucide-react';
import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';
import {
  buildTeamCycleOptions,
  clampTeamSeatCount,
  computeTeamSeatTotal,
  formatTeamCnyAmount,
  groupTeamPlanPackages,
  parseTeamSeatInput,
  resolveTeamSeatBounds,
  selectTeamPlanPackage,
  type SdkworkTeamBillingCycle,
  type SdkworkTeamCycleGroupLike,
  type SdkworkTeamCycleOption,
  type SdkworkTeamPlanPackageLike,
} from '@sdkwork/membership-pc-subscription/team';
import {
  fetchMembershipAdminPackageGroups,
  fetchMembershipAdminPackages,
  fetchMembershipAdminPlans,
  fetchMembershipsAdminTeamSubscription,
  grantMembershipsAdminTeamSubscription,
  type MembershipsAdminPackageGroup,
  type MembershipsAdminPackageItem,
  type MembershipsAdminPlanItem,
  type MembershipsAdminTeamSubscription,
} from '../membershipsService';
import { formatMembershipDateTime } from '../membershipFormat';
import { MembershipDialog } from './MembershipDialog';
import { addPackageTermDays, parseBackendTimestamp } from '../seatGrantTerm';
import {
  MembershipFormError,
  MembershipTextField,
} from './MembershipFormControls';

interface GrantTeamSubscriptionDialogProps {
  dialogId?: string;
  organizationId: string;
  organizationName: string;
  /** Switches the row action to the dedicated expansion dialog. */
  onExpandSeats?: () => void;
  onClose: () => void;
}

/** One sellable admin team package, shaped like the shared Cloud Router plan card model. */
interface GrantPackageCard extends SdkworkTeamPlanPackageLike {
  externalId: string;
  durationDays: number;
  currencyCode: string;
}

interface GrantCycleGroup extends SdkworkTeamCycleGroupLike<GrantPackageCard> {}

const MAX_CATALOG_PAGES = 5;
const CATALOG_PAGE_SIZE = 200;

function newRequestId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  return `seat-grant-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function subscriptionIsRunning(
  subscription: MembershipsAdminTeamSubscription | undefined,
  now: number,
): boolean {
  if (!subscription) {
    return false;
  }
  if (subscription.status !== 'active' && subscription.status !== 'grace_period') {
    return false;
  }
  const expiresAt = parseBackendTimestamp(subscription.expiresAt);
  return Boolean(expiresAt && expiresAt.getTime() > now);
}

async function loadAllAdminPackages(): Promise<MembershipsAdminPackageItem[]> {
  const items: MembershipsAdminPackageItem[] = [];
  for (let page = 1; page <= MAX_CATALOG_PAGES; page += 1) {
    const result = await fetchMembershipAdminPackages({
      audience: 'team',
      category: 'token',
      status: 'active',
      page,
      pageSize: CATALOG_PAGE_SIZE,
    });
    items.push(...result.items);
    if (result.pageInfo?.hasMore !== true) {
      break;
    }
  }
  return items;
}

async function loadAllAdminGroups(): Promise<MembershipsAdminPackageGroup[]> {
  const items: MembershipsAdminPackageGroup[] = [];
  for (let page = 1; page <= MAX_CATALOG_PAGES; page += 1) {
    const result = await fetchMembershipAdminPackageGroups({
      audience: 'team',
      category: 'token',
      status: 'active',
      page,
      pageSize: CATALOG_PAGE_SIZE,
    });
    items.push(...result.items);
    if (result.pageInfo?.hasMore !== true) {
      break;
    }
  }
  return items;
}

async function loadAllAdminPlans(): Promise<MembershipsAdminPlanItem[]> {
  const items: MembershipsAdminPlanItem[] = [];
  for (let page = 1; page <= MAX_CATALOG_PAGES; page += 1) {
    const result = await fetchMembershipAdminPlans({
      audience: 'team',
      category: 'token',
      page,
      pageSize: CATALOG_PAGE_SIZE,
    });
    items.push(...result.items);
    if (result.pageInfo?.hasMore !== true) {
      break;
    }
  }
  return items;
}

function toGrantPackageCard(
  item: MembershipsAdminPackageItem,
  plan: MembershipsAdminPlanItem | undefined,
): GrantPackageCard {
  const price = Number(item.priceAmount);
  const hasDiscount = item.discount > 0 && item.discount < 100 && Number.isFinite(price);
  const originalPrice = hasDiscount ? ((price * 100) / item.discount).toFixed(2) : undefined;
  return {
    id: item.id,
    packageGroupId: item.groupId,
    name: item.name,
    planId: item.planId,
    planName: plan?.name ?? item.name,
    planRank: String(plan?.rank ?? 0),
    recurrenceCycle: item.recurrenceCycle,
    price: item.priceAmount,
    ...(originalPrice === undefined ? {} : { originalPrice }),
    seatMin: String(item.seatMin),
    seatMax: String(item.seatMax),
    seatPointsAmount: String(item.seatPointsAmount),
    recommended: false,
    sortWeight: String(plan?.rank ?? 0),
    externalId: item.externalId,
    durationDays: item.durationDays,
    currencyCode: item.currencyCode,
  };
}

/**
 * Operator dialog that opens (or extends) an organization seat subscription.
 *
 * It uses the same membership catalog data as the Cloud Router Token Plan team
 * page — the sellable team package groups (billing cycles), packages and plan
 * tiers — and renders the same billing-cycle tabs, plan cards, per-seat price,
 * seat stepper and total. There is no order or payment: submitting calls the
 * operator grant command, which applies the selected package's own term and
 * lifecycle exactly like a paid team purchase.
 */
export function GrantTeamSubscriptionDialog({
  dialogId,
  organizationId,
  organizationName,
  onExpandSeats,
  onClose,
}: GrantTeamSubscriptionDialogProps) {
  const { t, i18n } = useTranslation();
  const displayLocale = i18n.resolvedLanguage ?? i18n.language ?? 'en-US';

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [packages, setPackages] = useState<MembershipsAdminPackageItem[]>([]);
  const [groups, setGroups] = useState<MembershipsAdminPackageGroup[]>([]);
  const [plans, setPlans] = useState<MembershipsAdminPlanItem[]>([]);
  const [current, setCurrent] = useState<MembershipsAdminTeamSubscription>();
  const [activeCycleKey, setActiveCycleKey] = useState<string | null>(null);
  const [seatDrafts, setSeatDrafts] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingPlanId, setSubmittingPlanId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<MembershipsAdminTeamSubscription>();
  const [requestId] = useState(newRequestId);

  const now = Date.now();
  const isExtending = subscriptionIsRunning(current, now);
  const canExpandSeats = isExtending && current?.status === 'active';
  const isPendingActivation = current?.status === 'pending_activation';
  const currentPlanId = isExtending ? current?.planId : undefined;

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError(null);
    void Promise.all([
      loadAllAdminPackages(),
      loadAllAdminGroups(),
      loadAllAdminPlans(),
      fetchMembershipsAdminTeamSubscription(organizationId),
    ]).then(([nextPackages, nextGroups, nextPlans, subscription]) => {
      if (!active) {
        return;
      }
      setPackages(nextPackages);
      setGroups(nextGroups);
      setPlans(nextPlans);
      setCurrent(subscription);
    }).catch((error: unknown) => {
      if (!active) {
        return;
      }
      setLoadError(
        resolveProblemMessage(
          error,
          t,
          t(
            'admin.commerce.memberships.seatGrant.loadError',
            'The team packages could not be loaded.',
          ),
        ),
      );
    }).finally(() => {
      if (active) {
        setIsLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [organizationId, t]);

  const cycleLabel = useCallback((cycle: SdkworkTeamBillingCycle): string => {
    switch (cycle) {
      case 'month':
        return t('admin.commerce.memberships.seatGrant.billingMonthly', '连续包月');
      case 'quarter':
        return t('admin.commerce.memberships.seatGrant.billingQuarterly', '连续包季');
      case 'year':
        return t('admin.commerce.memberships.seatGrant.billingAnnual', '连续包年');
      default:
        return t('admin.commerce.memberships.seatGrant.billingSingle', '单月购买');
    }
  }, [t]);

  const periodWord = useCallback((cycle: string | null | undefined): string => {
    switch (cycle) {
      case 'month':
        return t('admin.commerce.memberships.seatGrant.periodMonth', '月');
      case 'quarter':
        return t('admin.commerce.memberships.seatGrant.periodQuarter', '季');
      case 'year':
        return t('admin.commerce.memberships.seatGrant.periodYear', '年');
      default:
        return t('admin.commerce.memberships.seatGrant.periodOnce', '一次性');
    }
  }, [t]);

  const cycleHint = useCallback((cycle: SdkworkTeamBillingCycle | null): string | null => {
    switch (cycle) {
      case 'month':
        return t('admin.commerce.memberships.seatGrant.billingMonthlyHint', '按月付费。');
      case 'quarter':
        return t('admin.commerce.memberships.seatGrant.billingQuarterlyHint', '按季付费。');
      case 'year':
        return t('admin.commerce.memberships.seatGrant.billingAnnualHint', '按年付费。');
      case 'once':
        return t('admin.commerce.memberships.seatGrant.billingSingleHint', '单月购买，一次性付费。');
      default:
        return null;
    }
  }, [t]);

  const cardPackages = useMemo(() => {
    const planById = new Map(plans.map((plan) => [plan.id, plan]));
    return packages
      .filter((item) => currentPlanId === undefined || item.planId === currentPlanId)
      .map((item) => toGrantPackageCard(item, planById.get(item.planId)));
  }, [currentPlanId, packages, plans]);

  const cycleOptions = useMemo<SdkworkTeamCycleOption<GrantPackageCard>[]>(() => {
    if (cardPackages.length === 0) {
      return [];
    }
    const knownGroups: GrantCycleGroup[] = groups
      .filter((group) => group.status === 'active')
      .map((group) => ({
        id: group.id,
        name: group.name,
        ...(group.description ? { description: group.description } : {}),
        billingCycle: group.billingCycle,
        durationDays: String(group.durationDays),
        packages: cardPackages.filter((item) => item.packageGroupId === group.id),
      }))
      .filter((group) => group.packages.length > 0);
    let options = buildTeamCycleOptions(cardPackages, knownGroups, cycleLabel);
    if (knownGroups.length > 0) {
      const covered = new Set(options.flatMap((option) => option.packages.map((item) => item.id)));
      const leftovers = cardPackages.filter((item) => !covered.has(item.id));
      if (leftovers.length > 0) {
        options = [...options, ...buildTeamCycleOptions(leftovers, [], cycleLabel)];
      }
    }
    return options;
  }, [cardPackages, cycleLabel, groups]);

  useEffect(() => {
    if (cycleOptions.length === 0) {
      setActiveCycleKey(null);
      return;
    }
    setActiveCycleKey((previous) => {
      if (previous && cycleOptions.some((option) => option.key === previous)) {
        return previous;
      }
      const preferred = cycleOptions.find((option) => (
        currentPlanId === undefined
        || option.packages.some((item) => item.planId === currentPlanId)
      )) ?? cycleOptions[0];
      return preferred?.key ?? null;
    });
  }, [currentPlanId, cycleOptions]);

  const activeOption = useMemo(
    () => cycleOptions.find((option) => option.key === activeCycleKey) ?? cycleOptions[0] ?? null,
    [activeCycleKey, cycleOptions],
  );
  const planGroups = useMemo(() => groupTeamPlanPackages(cardPackages), [cardPackages]);

  const baseInstant = useMemo(() => {
    if (isExtending && current) {
      const currentExpiry = parseBackendTimestamp(current.expiresAt);
      if (currentExpiry && currentExpiry.getTime() > now) {
        return currentExpiry;
      }
    }
    return new Date(now);
    // `now` is the render tick; recalculating on every tick is unnecessary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, isExtending]);

  const handleSubmit = useCallback(async (
    packageCard: GrantPackageCard,
    seats: number,
  ): Promise<void> => {
    setIsSubmitting(true);
    setSubmittingPlanId(packageCard.planId);
    setSubmitError(null);
    try {
      const granted = await grantMembershipsAdminTeamSubscription({
        organizationId,
        packageId: packageCard.externalId,
        seats,
        extendExisting: isExtending,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        requestId,
      });
      setResult(granted);
    } catch (error) {
      setSubmitError(
        resolveProblemMessage(
          error,
          t,
          t(
            'admin.commerce.memberships.seatGrant.error',
            'The seat subscription could not be opened.',
          ),
        ),
      );
    } finally {
      setIsSubmitting(false);
      setSubmittingPlanId(null);
    }
  }, [isExtending, organizationId, reason, requestId, t]);

  if (result) {
    return (
      <MembershipDialog
        isOpen
        onClose={onClose}
        title={isExtending
          ? t('admin.commerce.memberships.seatGrant.successRenewTitle', 'Seat subscription extended')
          : t('admin.commerce.memberships.seatGrant.successTitle', 'Seat subscription opened')}
        footer={(
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md bg-lobster-600 px-4 py-2 text-sm font-medium text-white hover:bg-lobster-700"
            >
              {t('admin.commerce.memberships.seatGrant.done', 'Done')}
            </button>
          </div>
        )}
      >
        <div className="flex flex-col gap-4" role="status">
          <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {t(
                  'admin.commerce.memberships.seatGrant.successDescription',
                  '{{organization}} can now use the team plan.',
                  { organization: organizationName },
                )}
              </p>
              <p className="mt-1 text-xs">
                {t(
                  'admin.commerce.memberships.seatGrant.successExpireHint',
                  'The subscription uses the selected package term and the same lifecycle as a paid purchase.',
                )}
              </p>
              <p className="mt-1 text-xs">
                {t(
                  'admin.commerce.memberships.seatGrant.assignHint',
                  'Seats are licensed per member. Assign them to the customer organization in Commerce → Organization seats.',
                )}
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {t('admin.commerce.memberships.seatGrant.successPlan', 'Plan')}
              </dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {result.planName || result.planId}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {t('admin.commerce.memberships.seatGrant.successStatus', 'Status')}
              </dt>
              <dd className="font-medium text-slate-900 dark:text-white">{result.status}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {t('admin.commerce.memberships.seatGrant.successSeats', 'Seats')}
              </dt>
              <dd className="font-medium text-slate-900 dark:text-white">{result.seatsPurchased}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {t('admin.commerce.memberships.seatGrant.successExpires', 'Expires at')}
              </dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {formatMembershipDateTime(result.expiresAt, displayLocale)}
              </dd>
            </div>
          </dl>
        </div>
      </MembershipDialog>
    );
  }

  const hasNoPackages = !isLoading && !loadError && cardPackages.length === 0;
  const activeHint = cycleHint(activeOption?.billingCycle ?? null);

  return (
    <MembershipDialog
      dialogId={dialogId}
      isOpen
      onClose={onClose}
      widthClassName="max-w-[1180px]"
      title={isExtending
        ? t('admin.commerce.memberships.seatGrant.renewTitle', 'Extend seat subscription')
        : t('admin.commerce.memberships.seatGrant.title', 'Open seat subscription')}
      description={t(
        'admin.commerce.memberships.seatGrant.description',
        'Grant {{organization}} a team token subscription without an order or payment. The package billing term and lifecycle apply.',
        { organization: organizationName },
      )}
      footer={(
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
          >
            {t('common.actions.cancel', 'Cancel')}
          </button>
        </div>
      )}
    >
      {isLoading ? (
        <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {t('admin.commerce.memberships.seatGrant.loading', 'Loading team packages...')}
        </p>
      ) : loadError ? (
        <MembershipFormError message={loadError} />
      ) : (
        <div className="flex flex-col gap-4">
          {submitError ? <MembershipFormError message={submitError} /> : null}

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm dark:border-white/10 dark:bg-white/5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('admin.commerce.memberships.seatGrant.organization', 'Organization')}
            </p>
            <p className="font-medium text-slate-900 dark:text-white">{organizationName}</p>
            <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">{organizationId}</p>
          </div>

          {isPendingActivation ? (
            <div
              className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
              role="status"
            >
              <p className="flex items-center gap-2 font-medium">
                <AlertTriangle aria-hidden="true" className="h-4 w-4" />
                {t(
                  'admin.commerce.memberships.seatGrant.pendingActivationTitle',
                  'Subscription pending activation',
                )}
              </p>
              <p className="mt-1 text-xs">
                {t(
                  'admin.commerce.memberships.seatGrant.pendingActivationHint',
                  'This organization already has a subscription waiting to activate. Resolve that subscription before opening another term.',
                )}
              </p>
            </div>
          ) : null}

          {isExtending && current ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <p className="flex items-center gap-2 font-medium">
                <CalendarClock className="h-4 w-4" />
                {t('admin.commerce.memberships.seatGrant.currentTitle', 'Current subscription')}
              </p>
              <p className="mt-1 text-xs">
                {current.planName || current.planId} · {current.seatsPurchased}{' '}
                {t('admin.commerce.memberships.seatGrant.seats', 'Seats')} ·{' '}
                {t('admin.commerce.memberships.seatGrant.expiresOn', 'expires {{date}}', {
                  date: formatMembershipDateTime(current.expiresAt, displayLocale),
                })}
              </p>
              <p className="mt-1 text-xs">
                {t(
                  'admin.commerce.memberships.seatGrant.extendHint',
                  'The new term starts when the current term ends.',
                )}
              </p>
              {canExpandSeats ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <p className="min-w-[220px] flex-1 text-xs">
                    {t(
                      'admin.commerce.memberships.seatGrant.expandHint',
                      'Need more seats now? Expand the current subscription; added seats earn prorated Credits for this cycle.',
                    )}
                  </p>
                  {onExpandSeats ? (
                    <button
                      className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-500/40 dark:bg-transparent dark:text-amber-200 dark:hover:bg-amber-500/10"
                      disabled={isSubmitting}
                      onClick={onExpandSeats}
                      type="button"
                    >
                      <UsersRound aria-hidden="true" className="h-3.5 w-3.5" />
                      {t('admin.commerce.memberships.seatExpansion.action', 'Expand seats')}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {hasNoPackages ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              <p className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                {t(
                  'admin.commerce.memberships.seatGrant.noPackages',
                  'No sellable team token package is available. Publish one in the membership catalog first.',
                )}
              </p>
              {isExtending ? (
                <p className="mt-1 text-xs">
                  {t(
                    'admin.commerce.memberships.seatGrant.currentPlanUnavailable',
                    'The current plan has no sellable package. Publish one before extending.',
                  )}
                </p>
              ) : null}
            </div>
          ) : null}

          {activeOption ? (
            <div className="flex flex-col gap-2">
              <div
                aria-label={t('admin.commerce.memberships.seatGrant.billingCycle', 'Billing cycle')}
                className="inline-flex max-w-full flex-nowrap gap-0.5 self-start overflow-x-auto rounded-md border border-slate-200 bg-slate-100 p-0.5 dark:border-white/10 dark:bg-white/5"
                role="group"
              >
                {cycleOptions.map((option) => {
                  const isActive = option.key === activeOption.key;
                  return (
                    <button
                      aria-pressed={isActive}
                      className={`inline-flex min-h-9 items-center gap-1 rounded-[0.3rem] px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-40 ${
                        isActive
                          ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-800 dark:text-white'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                      disabled={isSubmitting}
                      key={option.key}
                      onClick={() => { setActiveCycleKey(option.key) }}
                      type="button"
                    >
                      <span className="whitespace-nowrap">{option.label}</span>
                      {option.description ? (
                        <span className="whitespace-nowrap text-[0.75rem] font-bold opacity-70"> {option.description}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {activeHint ? (
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{activeHint}</p>
              ) : null}
            </div>
          ) : null}

          {activeOption ? (
            <div
              className="sdkwork-team-plan-grid grid grid-cols-1 gap-5 md:grid-cols-4"
              data-team-plan-grid
              style={{
                // One row holds every plan up to four columns; a fifth plan wraps.
                '--sdkwork-team-plan-columns': String(Math.min(4, Math.max(1, planGroups.length))),
              } as CSSProperties}
            >
              {planGroups.map((group) => {
                const activePackage = selectTeamPlanPackage(group, activeOption);
                if (!activePackage) {
                  return null;
                }
                const bounds = resolveTeamSeatBounds(activePackage);
                // A renewal keeps the licensed seat quantity by backend
                // contract. Lock the input to the current total; immediate
                // growth is the separate `expand_seats` action.
                const renewalSeats = isExtending && current
                  ? current.seatsPurchased
                  : undefined;
                const draft = renewalSeats !== undefined
                  ? String(renewalSeats)
                  : seatDrafts[group.planId] ?? String(bounds.min);
                const parsedSeats = parseTeamSeatInput(draft, { min: bounds.min, max: bounds.max });
                const seats = renewalSeats !== undefined
                  ? renewalSeats
                  : clampTeamSeatCount(parsedSeats, { min: bounds.min, max: bounds.max });
                const seatsOutOfBounds = seats < bounds.min || seats > bounds.max;
                const draftOutOfBounds = renewalSeats !== undefined
                  ? seatsOutOfBounds
                  : !/^\d+$/.test(draft.trim())
                    || parsedSeats < bounds.min
                    || parsedSeats > bounds.max;
                const total = computeTeamSeatTotal(activePackage.price, seats);
                const unitPrice = formatTeamCnyAmount(Number(activePackage.price));
                const originalPrice = activePackage.originalPrice
                  ? formatTeamCnyAmount(Number(activePackage.originalPrice))
                  : null;
                const previewExpiry = addPackageTermDays(baseInstant, activePackage.durationDays);
                const isPlanSubmitting = isSubmitting && submittingPlanId === group.planId;
                const cycle = activeOption.billingCycle;
                return (
                  <article
                    className={`flex min-w-0 flex-col rounded-3xl border bg-white p-5 shadow-sm transition-colors dark:bg-zinc-950 ${
                      group.recommended
                        ? 'border-sky-500/60 ring-1 ring-sky-500/20'
                        : 'border-slate-200 dark:border-white/10'
                    }`}
                    data-team-plan-card={group.planId}
                    key={group.planId}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="min-w-0 truncate text-base font-semibold text-slate-950 dark:text-white">
                        {group.planName}
                      </h3>
                      {group.recommended ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-sky-500/10 px-2 py-1 text-[0.7rem] font-semibold text-sky-600 dark:text-sky-400">
                          <Sparkles aria-hidden="true" className="h-3 w-3" />
                          {t('admin.commerce.memberships.seatGrant.recommended', 'Recommended')}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="text-3xl font-semibold tabular-nums text-slate-950 dark:text-white">
                        {unitPrice}
                      </span>
                      <span className="text-sm text-slate-500 dark:text-slate-400">
                        {t('admin.commerce.memberships.seatGrant.perSeat', '/ seat')}
                        {` / ${periodWord(cycle)}`}
                      </span>
                      {originalPrice ? (
                        <span className="text-sm tabular-nums text-slate-400 line-through dark:text-slate-500">
                          {originalPrice}
                        </span>
                      ) : null}
                    </div>

                    {Number(activePackage.seatPointsAmount) > 0 ? (
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <Ticket aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        {t(
                          'admin.commerce.memberships.seatGrant.pointsIncluded',
                          '{{points}} membership points per seat / {{period}}',
                          {
                            points: Number(activePackage.seatPointsAmount).toLocaleString('en-US'),
                            period: periodWord(cycle),
                          },
                        )}
                      </p>
                    ) : null}

                    <div className="mt-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          className="text-sm font-medium text-slate-700 dark:text-slate-300"
                          htmlFor={`seat-grant-seats-${group.planId}`}
                        >
                          {t('admin.commerce.memberships.seatGrant.seats', 'Seats')}
                        </label>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <UsersRound aria-hidden="true" className="h-3.5 w-3.5" />
                          {t('admin.commerce.memberships.seatGrant.seatUnit', 'seats')}
                        </span>
                      </div>
                      <div className="flex items-stretch gap-2">
                        <button
                          aria-label={`${t('admin.commerce.memberships.seatGrant.seats', 'Seats')} −`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                          disabled={renewalSeats !== undefined || seats <= bounds.min || isSubmitting}
                          onClick={() => { setSeatDrafts((previous) => ({ ...previous, [group.planId]: String(Math.max(bounds.min, seats - 1)) })) }}
                          type="button"
                        >
                          <Minus aria-hidden="true" className="h-4 w-4" />
                        </button>
                        <input
                          className="h-9 w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 text-center text-sm font-semibold tabular-nums text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-white/10 dark:bg-zinc-900 dark:text-white"
                          disabled={isSubmitting || renewalSeats !== undefined}
                          id={`seat-grant-seats-${group.planId}`}
                          inputMode="numeric"
                          onBlur={() => { setSeatDrafts((previous) => ({ ...previous, [group.planId]: String(seats) })) }}
                          onChange={(event) => {
                            setSeatDrafts((previous) => ({
                              ...previous,
                              [group.planId]: event.target.value.replaceAll(/[^0-9]/g, '').slice(0, 5),
                            }));
                          }}
                          pattern="[0-9]*"
                          type="text"
                          value={draft}
                        />
                        <button
                          aria-label={`${t('admin.commerce.memberships.seatGrant.seats', 'Seats')} +`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                          disabled={renewalSeats !== undefined || seats >= bounds.max || isSubmitting}
                          onClick={() => { setSeatDrafts((previous) => ({ ...previous, [group.planId]: String(Math.min(bounds.max, seats + 1)) })) }}
                          type="button"
                        >
                          <Plus aria-hidden="true" className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="min-h-4 text-xs text-amber-600 dark:text-amber-400" role="status">
                        {seatsOutOfBounds
                          ? t('admin.commerce.memberships.seatGrant.seatsRange', 'Seats must be between {{min}} and {{max}}.', { min: bounds.min, max: bounds.max })
                          : null}
                      </p>
                      {renewalSeats !== undefined ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {t(
                            'admin.commerce.memberships.seatGrant.renewSeatsLockedHint',
                            'Renewal keeps the current seat count. To add seats now, use Expand seats.',
                          )}
                        </p>
                      ) : null}
                    </div>

                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <CalendarClock aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                      {t('admin.commerce.memberships.seatGrant.previewExpires', 'Expires at')}
                      {': '}
                      {formatMembershipDateTime(previewExpiry.toISOString(), displayLocale)}
                    </p>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-dashed border-slate-200 pt-4 dark:border-white/10">
                      <span className="text-sm text-slate-500 dark:text-slate-400">
                        {t('admin.commerce.memberships.seatGrant.total', 'Total')}
                      </span>
                      <span className="text-lg font-semibold tabular-nums text-slate-950 dark:text-white">
                        {formatTeamCnyAmount(total)}
                      </span>
                    </div>

                    <button
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-lobster-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-lobster-700 disabled:cursor-not-allowed disabled:opacity-40"
                      disabled={isSubmitting || draftOutOfBounds || isPendingActivation}
                      onClick={() => { void handleSubmit(activePackage, seats) }}
                      type="button"
                    >
                      <Check aria-hidden="true" className="h-4 w-4" />
                      {isExtending
                        ? t('admin.commerce.memberships.seatGrant.renewSeats', 'Extend · {{seats}} seats', { seats: String(seats) })
                        : t('admin.commerce.memberships.seatGrant.openSeats', 'Open {{seats}} seats', { seats: String(seats) })}
                    </button>
                  </article>
                );
              })}
            </div>
          ) : null}

          {cardPackages.length > 0 ? (
            <MembershipTextField
              hint={t(
                'admin.commerce.memberships.seatGrant.reasonHint',
                'Stored in the subscription change log for audit.',
              )}
              label={t('admin.commerce.memberships.seatGrant.reason', 'Note')}
              onChange={setReason}
              placeholder={t(
                'admin.commerce.memberships.seatGrant.reasonPlaceholder',
                'Optional note for the subscription change log',
              )}
              value={reason}
            />
          ) : null}

          {cardPackages.length > 0 ? (
            <p className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
              <TicketCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {t(
                'admin.commerce.memberships.seatGrant.autoExpire',
                'The subscription follows the selected package term and the same lifecycle as a paid purchase; seats are licensed for the term.',
              )}
            </p>
          ) : null}
        </div>
      )}
    </MembershipDialog>
  );
}
