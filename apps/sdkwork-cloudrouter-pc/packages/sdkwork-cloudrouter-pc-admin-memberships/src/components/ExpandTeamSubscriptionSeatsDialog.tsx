import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, UsersRound } from 'lucide-react';
import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';
import {
  expandMembershipsAdminTeamSubscriptionSeats,
  fetchMembershipsAdminTeamSubscription,
  type MembershipsAdminTeamSubscription,
} from '../membershipsService';
import { formatMembershipDateTime } from '../membershipFormat';
import { parseBackendTimestamp } from '../seatGrantTerm';
import { MembershipDialog } from './MembershipDialog';
import {
  MembershipFormError,
  MembershipFormFrame,
  MembershipTextField,
} from './MembershipFormControls';

interface ExpandTeamSubscriptionSeatsDialogProps {
  dialogId?: string;
  organizationId: string;
  organizationName: string;
  onClose: () => void;
}

function newRequestId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  return `seat-expand-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function subscriptionIsExpired(subscription: MembershipsAdminTeamSubscription): boolean {
  const expiresAt = parseBackendTimestamp(subscription.expiresAt);
  return Boolean(expiresAt && expiresAt.getTime() <= Date.now());
}

/**
 * Operator dialog that adds licensed seats to an organization's running team
 * subscription without creating an order or payment.
 *
 * The backend reuses the paid `add_seats` accounting: `seats_purchased` grows
 * and the added seats receive a prorated current-cycle team-Credit obligation.
 * The operator does not reassign any seat: the organization's shared pool
 * grows for every already assigned member.
 */
export function ExpandTeamSubscriptionSeatsDialog({
  dialogId,
  organizationId,
  organizationName,
  onClose,
}: ExpandTeamSubscriptionSeatsDialogProps) {
  const { t, i18n } = useTranslation();
  const displayLocale = i18n.resolvedLanguage ?? i18n.language ?? 'en-US';

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [current, setCurrent] = useState<MembershipsAdminTeamSubscription>();
  const [seatsDraft, setSeatsDraft] = useState('1');
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<MembershipsAdminTeamSubscription>();
  const [requestId] = useState(newRequestId);

  const loadCurrent = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setCurrent(await fetchMembershipsAdminTeamSubscription(organizationId));
    } catch (error) {
      setLoadError(
        resolveProblemMessage(
          error,
          t,
          t(
            'admin.commerce.memberships.seatExpansion.loadError',
            'The current team subscription could not be loaded.',
          ),
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, [organizationId, t]);

  useEffect(() => {
    void loadCurrent();
    // The fetch helper depends on the translation function, which
    // react-i18next recreates only on a language change. Reloading on every
    // render would clear the operator's seat/reason draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId]);

  const subscriptionReady = Boolean(
    current
    && current.status === 'active'
    && !subscriptionIsExpired(current),
  );

  const handleExpand = useCallback(async (): Promise<void> => {
    const normalized = seatsDraft.trim();
    const seats = Number(normalized);
    if (!/^[0-9]+$/.test(normalized) || !Number.isInteger(seats) || seats < 1 || seats > 10_000) {
      setValidationError(
        t(
          'admin.commerce.memberships.seatExpansion.seatsInvalid',
          'Enter a whole number of seats between 1 and 10000.',
        ),
      );
      return;
    }
    setValidationError(null);
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const expanded = await expandMembershipsAdminTeamSubscriptionSeats({
        organizationId,
        seats,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        requestId,
      });
      setResult(expanded);
    } catch (error) {
      setSubmitError(
        resolveProblemMessage(
          error,
          t,
          t(
            'admin.commerce.memberships.seatExpansion.error',
            'The seats could not be expanded.',
          ),
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [organizationId, reason, requestId, seatsDraft, t]);

  if (result) {
    return (
      <MembershipDialog
        isOpen
        onClose={onClose}
        title={t('admin.commerce.memberships.seatExpansion.successTitle', 'Seats expanded')}
        footer={(
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md bg-lobster-600 px-4 py-2 text-sm font-medium text-white hover:bg-lobster-700"
            >
              {t('admin.commerce.memberships.seatExpansion.done', 'Done')}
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
                  'admin.commerce.memberships.seatExpansion.successDescription',
                  '{{organization}} now has {{seats}} licensed seats.',
                  { organization: organizationName, seats: result.seatsPurchased },
                )}
              </p>
              <p className="mt-1 text-xs">
                {t(
                  'admin.commerce.memberships.seatExpansion.successHint',
                  'The added seats contribute a prorated team Credit for the remainder of this cycle. No seat reassignment is required.',
                )}
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {t('admin.commerce.memberships.seatExpansion.totalLabel', 'Total seats')}
              </dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {result.seatsPurchased}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {t('admin.commerce.memberships.seatExpansion.usedLabel', 'Assigned')}
              </dt>
              <dd className="font-medium text-slate-900 dark:text-white">{result.seatsUsed}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {t('admin.commerce.memberships.seatExpansion.availableLabel', 'Available')}
              </dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {result.seatsAvailable}
              </dd>
            </div>
          </dl>
        </div>
      </MembershipDialog>
    );
  }

  return (
    <MembershipDialog
      dialogId={dialogId}
      isOpen
      onClose={onClose}
      widthClassName="max-w-[600px]"
      title={t('admin.commerce.memberships.seatExpansion.title', 'Expand team subscription seats')}
      description={t(
        'admin.commerce.memberships.seatExpansion.description',
        'Add seats to the organization\'s running team subscription. Added seats increase the licensed pool and earn a prorated share of this cycle\'s team Credits.',
      )}
      footer={(
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/20 dark:text-slate-200"
          >
            {t('admin.commerce.memberships.seatExpansion.cancel', 'Cancel')}
          </button>
          <button
            type="button"
            onClick={() => { void handleExpand(); }}
            disabled={!subscriptionReady || isSubmitting || isLoading}
            className="rounded-md bg-lobster-600 px-4 py-2 text-sm font-medium text-white hover:bg-lobster-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting
              ? t('admin.commerce.memberships.seatExpansion.submitting', 'Expanding...')
              : t('admin.commerce.memberships.seatExpansion.submit', 'Expand seats')}
          </button>
        </div>
      )}
    >
      {isLoading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {t('admin.commerce.memberships.seatExpansion.loading', 'Loading current subscription...')}
        </p>
      ) : loadError ? (
        <div className="flex flex-col gap-3">
          <MembershipFormError message={loadError} />
          <button
            type="button"
            onClick={() => void loadCurrent()}
            className="w-fit rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/20 dark:text-slate-200"
          >
            {t('common.actions.retry', 'Retry')}
          </button>
        </div>
      ) : !current ? (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {t(
            'admin.commerce.memberships.seatExpansion.noSubscription',
            'This organization has no team subscription yet. Open one before expanding seats.',
          )}
        </div>
      ) : !subscriptionReady ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {t(
              'admin.commerce.memberships.seatExpansion.inactive',
              'Only an active, bound team subscription can be expanded. Open or renew it first.',
            )}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t('admin.commerce.memberships.seatExpansion.currentTitle', 'Current subscription')}
            {': '}
            {current.planName || current.planId} · {current.status} ·{' '}
            {formatMembershipDateTime(current.expiresAt, displayLocale)}
          </p>
        </div>
      ) : (
        <MembershipFormFrame
          error={validationError ?? submitError}
        >
          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-4 py-3 text-sm dark:border-white/10">
            <div className="min-w-0">
              <p className="font-medium text-slate-900 dark:text-white">{organizationName}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {current.planName || current.planId} ·{' '}
                {t(
                  'admin.commerce.memberships.seatExpansion.currentSeats',
                  '{{purchased}} seats purchased · {{used}} assigned · {{available}} available',
                  {
                    purchased: current.seatsPurchased,
                    used: current.seatsUsed,
                    available: current.seatsAvailable,
                  },
                )}
              </p>
            </div>
            <UsersRound className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
          </div>
          <MembershipTextField
            label={t('admin.commerce.memberships.seatExpansion.seatsLabel', 'Seats to add')}
            value={seatsDraft}
            type="number"
            placeholder="1"
            hint={t(
              'admin.commerce.memberships.seatExpansion.seatsHint',
              'The number of additional seats. The total must stay within the plan seat ceiling.',
            )}
            onChange={setSeatsDraft}
          />
          <MembershipTextField
            label={t('admin.commerce.memberships.seatExpansion.reasonLabel', 'Operator note (optional)')}
            value={reason}
            placeholder={t(
              'admin.commerce.memberships.seatExpansion.reasonPlaceholder',
              'Why are these seats being added?',
            )}
            onChange={setReason}
          />
        </MembershipFormFrame>
      )}
    </MembershipDialog>
  );
}
