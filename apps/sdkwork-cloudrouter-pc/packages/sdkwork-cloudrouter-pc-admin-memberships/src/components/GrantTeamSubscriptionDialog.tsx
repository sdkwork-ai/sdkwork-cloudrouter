import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CalendarClock, CheckCircle2, TicketCheck } from 'lucide-react';
import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';
import {
  MEMBERSHIPS_ADMIN_TEAM_TERM_LIMITS,
  fetchMembershipAdminPackages,
  fetchMembershipsAdminTeamSubscription,
  grantMembershipsAdminTeamSubscription,
  type MembershipsAdminPackageItem,
  type MembershipsAdminTeamSubscription,
  type MembershipsAdminTeamTermUnit,
} from '../membershipsService';
import { formatMembershipDateTime } from '../membershipFormat';
import { MembershipDialog } from './MembershipDialog';
import {
  addCalendarTerm,
  defaultTermForPackage,
  parseBackendTimestamp,
} from '../seatGrantTerm';
import {
  MembershipFormActions,
  MembershipFormError,
  MembershipFormFrame,
  MembershipSelectField,
  MembershipTextField,
} from './MembershipFormControls';

interface GrantTeamSubscriptionDialogProps {
  dialogId?: string;
  organizationId: string;
  organizationName: string;
  onClose: () => void;
}

const TERM_UNITS: MembershipsAdminTeamTermUnit[] = ['day', 'month', 'year'];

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

/**
 * Operator dialog that opens (or extends) an organization seat subscription.
 *
 * The dialog reuses the sellable team token catalog, lets the operator pick a
 * seat count and a calendar term, previews the exact expiry instant, and
 * states that the subscription expires automatically. There is no order or
 * payment: the backend records an operator grant and reuses the paid
 * fulfillment pipeline.
 */
export function GrantTeamSubscriptionDialog({
  dialogId,
  organizationId,
  organizationName,
  onClose,
}: GrantTeamSubscriptionDialogProps) {
  const { t, i18n } = useTranslation();
  const displayLocale = i18n.resolvedLanguage ?? i18n.language ?? 'en-US';

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [packages, setPackages] = useState<MembershipsAdminPackageItem[]>([]);
  const [current, setCurrent] = useState<MembershipsAdminTeamSubscription>();
  const [packageId, setPackageId] = useState('');
  const [seats, setSeats] = useState('1');
  const [unit, setUnit] = useState<MembershipsAdminTeamTermUnit>('month');
  const [termValue, setTermValue] = useState('1');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<MembershipsAdminTeamSubscription>();
  const [requestId] = useState(newRequestId);

  const now = Date.now();
  const isExtending = subscriptionIsRunning(current, now);

  const applyPackageDefaults = useCallback(
    (
      selected: MembershipsAdminPackageItem | undefined,
      extending: boolean,
      extendingSeats: number | undefined,
    ) => {
      if (!selected) {
        return;
      }
      const term = defaultTermForPackage(selected.durationDays);
      setUnit(term.unit);
      setTermValue(String(term.value));
      setSeats(
        String(
          extending && extendingSeats
            ? Math.max(extendingSeats, selected.seatMin)
            : selected.seatMin,
        ),
      );
    },
    [],
  );

  const load = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [page, subscription] = await Promise.all([
        fetchMembershipAdminPackages({
          audience: 'team',
          category: 'token',
          status: 'active',
          pageSize: 200,
        }),
        fetchMembershipsAdminTeamSubscription(organizationId),
      ]);
      setPackages(page.items);
      setCurrent(subscription);
      const extending = subscriptionIsRunning(subscription, Date.now());
      const candidates = extending && subscription
        ? page.items.filter((item) => item.planId === subscription.planId)
        : page.items;
      const preferred = candidates[0];
      if (preferred) {
        setPackageId(preferred.id);
        applyPackageDefaults(preferred, extending, subscription?.seatsPurchased);
      }
    } catch (error) {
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
    } finally {
      setIsLoading(false);
    }
  }, [applyPackageDefaults, organizationId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const availablePackages = useMemo(() => {
    if (!isExtending || !current) {
      return packages;
    }
    return packages.filter((item) => item.planId === current.planId);
  }, [current, isExtending, packages]);

  const selectedPackage = useMemo(
    () => availablePackages.find((item) => item.id === packageId),
    [availablePackages, packageId],
  );

  const seatMin = selectedPackage?.seatMin ?? 1;
  const seatMax = Math.max(
    isExtending && current ? current.seatsUsed : 0,
    selectedPackage?.seatMax ?? 10_000,
  );
  const seatsNumber = Number(seats);
  const termNumber = Number(termValue);
  const termLimit = MEMBERSHIPS_ADMIN_TEAM_TERM_LIMITS[unit];

  const baseInstant = useMemo(() => {
    if (isExtending && current) {
      const currentExpiry = parseBackendTimestamp(current.expiresAt);
      if (currentExpiry && currentExpiry.getTime() > now) {
        return currentExpiry;
      }
    }
    return new Date(now);
  }, [current, isExtending, now]);

  const previewExpiry = useMemo(() => {
    if (!Number.isInteger(termNumber) || termNumber < 1 || termNumber > termLimit) {
      return undefined;
    }
    return addCalendarTerm(baseInstant, unit, termNumber);
  }, [baseInstant, termLimit, termNumber, unit]);

  const seatValidationError = useMemo(() => {
    if (!selectedPackage) {
      return t(
        'admin.commerce.memberships.seatGrant.packageRequired',
        'Select a team package.',
      );
    }
    if (!Number.isInteger(seatsNumber) || seatsNumber < 1) {
      return t('admin.commerce.memberships.seatGrant.seatsRequired', 'Enter a seat count.');
    }
    if (seatsNumber < seatMin || seatsNumber > seatMax) {
      return t(
        'admin.commerce.memberships.seatGrant.seatsRange',
        'Seats must be between {{min}} and {{max}}.',
        { min: seatMin, max: seatMax },
      );
    }
    return null;
  }, [seatMax, seatMin, seatsNumber, selectedPackage, t]);

  const termValidationError = useMemo(() => {
    if (!Number.isInteger(termNumber) || termNumber < 1 || termNumber > termLimit) {
      return t(
        'admin.commerce.memberships.seatGrant.termRange',
        'The term must be between 1 and {{max}}.',
        { max: termLimit },
      );
    }
    return null;
  }, [t, termLimit, termNumber]);

  const handlePackageChange = (nextPackageId: string) => {
    setPackageId(nextPackageId);
    applyPackageDefaults(
      availablePackages.find((item) => item.id === nextPackageId),
      isExtending,
      current?.seatsPurchased,
    );
  };

  const handleUnitChange = (nextUnit: MembershipsAdminTeamTermUnit | '') => {
    if (!nextUnit) {
      return;
    }
    setUnit(nextUnit);
    const limit = MEMBERSHIPS_ADMIN_TEAM_TERM_LIMITS[nextUnit];
    const nextValue = Number(termValue);
    if (!Number.isInteger(nextValue) || nextValue < 1) {
      setTermValue('1');
    } else if (nextValue > limit) {
      setTermValue(String(limit));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    if (!selectedPackage || seatValidationError || termValidationError) {
      return;
    }
    setIsSubmitting(true);
    try {
      const granted = await grantMembershipsAdminTeamSubscription({
        organizationId,
        packageId: selectedPackage.externalId,
        seats: seatsNumber,
        durationUnit: unit,
        durationValue: termNumber,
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
    }
  };

  const unitLabel = (value: MembershipsAdminTeamTermUnit): string => {
    if (value === 'day') {
      return t('admin.commerce.memberships.seatGrant.unitDay', 'Days');
    }
    if (value === 'year') {
      return t('admin.commerce.memberships.seatGrant.unitYear', 'Years');
    }
    return t('admin.commerce.memberships.seatGrant.unitMonth', 'Months');
  };

  if (result) {
    return (
      <MembershipDialog
        isOpen
        onClose={onClose}
        title={t('admin.commerce.memberships.seatGrant.successTitle', 'Seat subscription opened')}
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
                  'The subscription expires automatically at the time below; no grace period is added.',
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

  const formId = 'organization-seat-subscription-grant-form';
  const packageOptions = availablePackages.map((item) => {
    const term = defaultTermForPackage(item.durationDays);
    return {
      value: item.id,
      label: `${item.name} · ${term.value} ${unitLabel(term.unit)} · ${item.priceAmount} ${item.currencyCode} · ${item.seatMin}-${item.seatMax} ${t('admin.commerce.memberships.seatGrant.seats', 'Seats')}`,
    };
  });

  return (
    <MembershipDialog
      dialogId={dialogId}
      isOpen
      onClose={onClose}
      title={isExtending
        ? t('admin.commerce.memberships.seatGrant.renewTitle', 'Extend seat subscription')
        : t('admin.commerce.memberships.seatGrant.title', 'Open seat subscription')}
      description={t(
        'admin.commerce.memberships.seatGrant.description',
        'Grant {{organization}} a team token subscription without an order. The subscription expires automatically at the end of the term.',
        { organization: organizationName },
      )}
      footer={(
        <MembershipFormActions
          isSaving={isSubmitting}
          onCancel={onClose}
          submitFormId={formId}
          submitLabel={isExtending
            ? t('admin.commerce.memberships.seatGrant.renewSubmit', 'Extend subscription')
            : t('admin.commerce.memberships.seatGrant.submit', 'Open subscription')}
        />
      )}
    >
      {isLoading ? (
        <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {t('admin.commerce.memberships.seatGrant.loading', 'Loading team packages...')}
        </p>
      ) : loadError ? (
        <MembershipFormError message={loadError} />
      ) : (
        <MembershipFormFrame error={submitError} formId={formId} onSubmit={handleSubmit}>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm dark:border-white/10 dark:bg-white/5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('admin.commerce.memberships.seatGrant.organization', 'Organization')}
            </p>
            <p className="font-medium text-slate-900 dark:text-white">{organizationName}</p>
            <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">{organizationId}</p>
          </div>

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
            </div>
          ) : null}

          {availablePackages.length === 0 ? (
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
          ) : (
            <>
              <MembershipSelectField
                label={t('admin.commerce.memberships.seatGrant.package', 'Team package')}
                onChange={handlePackageChange}
                options={packageOptions}
                placeholder={t(
                  'admin.commerce.memberships.seatGrant.packagePlaceholder',
                  'Select a team token package',
                )}
                value={packageId}
              />
              <MembershipTextField
                hint={t(
                  'admin.commerce.memberships.seatGrant.seatsHint',
                  'Between {{min}} and {{max}} seats for this package.',
                  { min: seatMin, max: seatMax },
                )}
                label={t('admin.commerce.memberships.seatGrant.seats', 'Seats')}
                onChange={setSeats}
                type="number"
                value={seats}
              />
              <div className="grid grid-cols-2 gap-3">
                <MembershipSelectField
                  label={t('admin.commerce.memberships.seatGrant.unit', 'Unit')}
                  onChange={handleUnitChange}
                  options={TERM_UNITS.map((value) => ({ value, label: unitLabel(value) }))}
                  value={unit}
                />
                <MembershipTextField
                  hint={t(
                    'admin.commerce.memberships.seatGrant.termHint',
                    'Calendar months and years end on the same day; a 1-month term opened on Jan 31 ends on Feb 28.',
                  )}
                  label={t('admin.commerce.memberships.seatGrant.termValue', 'Length')}
                  onChange={setTermValue}
                  type="number"
                  value={termValue}
                />
              </div>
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

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm dark:border-white/10 dark:bg-white/5">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {t('admin.commerce.memberships.seatGrant.preview', 'Summary')}
                </p>
                <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      {t('admin.commerce.memberships.seatGrant.previewPackage', 'Package')}
                    </dt>
                    <dd className="font-medium text-slate-900 dark:text-white">
                      {selectedPackage?.name ?? '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      {t('admin.commerce.memberships.seatGrant.previewSeats', 'Seats')}
                    </dt>
                    <dd className="font-medium text-slate-900 dark:text-white">
                      {Number.isInteger(seatsNumber) ? seatsNumber : '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      {t('admin.commerce.memberships.seatGrant.previewTerm', 'Term')}
                    </dt>
                    <dd className="font-medium text-slate-900 dark:text-white">
                      {Number.isInteger(termNumber) ? `${termNumber} ${unitLabel(unit)}` : '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      {t('admin.commerce.memberships.seatGrant.previewExpires', 'Expires at')}
                    </dt>
                    <dd className="font-medium text-slate-900 dark:text-white">
                      {previewExpiry
                        ? formatMembershipDateTime(previewExpiry.toISOString(), displayLocale)
                        : '-'}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2 flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <TicketCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {t(
                    'admin.commerce.memberships.seatGrant.autoExpire',
                    'When the term ends, the subscription expires automatically (no grace period) and its seats stop being licensed.',
                  )}
                </p>
              </div>

              {seatValidationError ? (
                <p className="text-xs text-red-600 dark:text-red-400">{seatValidationError}</p>
              ) : null}
              {termValidationError ? (
                <p className="text-xs text-red-600 dark:text-red-400">{termValidationError}</p>
              ) : null}
            </>
          )}
        </MembershipFormFrame>
      )}
    </MembershipDialog>
  );
}
