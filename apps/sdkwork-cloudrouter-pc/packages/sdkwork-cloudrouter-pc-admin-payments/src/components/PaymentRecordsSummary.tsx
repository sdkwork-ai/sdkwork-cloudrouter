import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminResourceListQuery } from '@sdkwork/cloudroutes-pc-commons';
import {
  backendPaymentRecordsSummary,
  backendRefundRecordsSummary,
  type PaymentRecordsSummaryData,
  type RefundRecordsSummaryData,
} from '../paymentsService';
import { formatPaymentAmount } from '../paymentMoney';
import { formatPaymentEnumValue } from '../paymentFormat';
import { buildPaymentRecordListQuery, buildRefundListQuery } from '../services/paymentRecordsQuery';

/**
 * Aggregate strip for the payment record and refund record consoles.
 *
 * The figures come from the backend summary endpoint, not from the loaded page:
 * a page-local sum would understate totals as soon as a filter narrows the list.
 * The strip re-fetches whenever the committed query changes and keeps the last
 * good result visible while the next one loads.
 */

export type PaymentRecordsSummaryProps = {
  kind: 'paymentRecords' | 'refunds';
  query: AdminResourceListQuery;
  /**
   * Bumped by the host after a successful mutation. The summary must refetch
   * then too: the filters did not change, but the figures did.
   */
  refreshKey?: number;
};

type SummaryState = {
  data: PaymentRecordsSummaryData | RefundRecordsSummaryData | null;
  failed: boolean;
};

export function PaymentRecordsSummary({ kind, query, refreshKey = 0 }: PaymentRecordsSummaryProps) {
  const { t, i18n } = useTranslation();
  const [state, setState] = useState<SummaryState>({ data: null, failed: false });

  // Identity of the effective query. `query` is rebuilt on every render, so the
  // fetch effect keys on this serialized signature instead of object identity.
  const querySignature = useMemo(
    () => JSON.stringify({ kind, filters: query.filters, search: query.search ?? '' }),
    [kind, query.filters, query.search],
  );

  useEffect(() => {
    let cancelled = false;
    setState((current) => ({ data: current.data, failed: false }));
    const request = kind === 'paymentRecords'
      ? backendPaymentRecordsSummary(buildPaymentRecordListQuery(query))
      : backendRefundRecordsSummary(buildRefundListQuery(query));
    void request
      .then((data) => {
        if (!cancelled) {
          setState({ data, failed: false });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ data: null, failed: true });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the signature captures every input
  }, [querySignature, refreshKey]);

  const data = state.data;
  // Counts are int64-safe strings; formatting them through `BigInt` keeps the
  // full value instead of silently rounding past Number.MAX_SAFE_INTEGER.
  const formatCount = (value: string | null | undefined) => {
    if (value === null || value === undefined || value === '') {
      return '-';
    }
    try {
      return BigInt(value).toLocaleString(i18n.language);
    } catch {
      return value;
    }
  };
  const statusBuckets = (data?.statusCounts ?? []).filter((bucket) => bucket.count !== '0');
  const visibleStatusBuckets = statusBuckets.slice(0, 5);
  const hiddenStatusCount = statusBuckets.length - visibleStatusBuckets.length;
  const reasonBuckets = kind === 'refunds'
    ? ((data as RefundRecordsSummaryData | null)?.reasonCounts ?? []).filter((bucket) => bucket.count !== '0')
    : [];
  const visibleReasonBuckets = reasonBuckets.slice(0, 3);

  return (
    <div
      aria-busy={!data && !state.failed}
      className="flex flex-wrap items-center gap-x-8 gap-y-2 text-sm"
      data-testid="payment-records-summary"
    >
      <div className="flex items-baseline gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {t('admin.commerce.payments.summary.records', 'Records')}
        </span>
        <span className="font-mono text-base font-semibold text-slate-900 dark:text-white">
          {formatCount(data?.totalCount)}
        </span>
      </div>

      {(data?.totalAmounts ?? []).map((bucket) => (
        <div className="flex items-baseline gap-2" key={`amount-${bucket.currencyCode}`}>
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t('admin.commerce.payments.summary.amount', 'Amount')}
            {bucket.currencyCode ? ` (${bucket.currencyCode})` : ''}
          </span>
          <span className="font-mono text-base font-semibold text-slate-900 dark:text-white">
            {formatPaymentAmount(bucket.amount, bucket.currencyCode, i18n.language)}
          </span>
        </div>
      ))}

      {visibleStatusBuckets
        .map((bucket) => (
          <div className="flex items-baseline gap-2" key={`status-${bucket.status}`}>
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {formatPaymentEnumValue(t, 'admin.commerce.payments.value.status', bucket.status)}
            </span>
            <span className="font-mono text-base font-semibold text-slate-900 dark:text-white">
              {formatCount(bucket.count)}
            </span>
          </div>
        ))}

      {hiddenStatusCount > 0 ? (
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {t('admin.commerce.payments.summary.moreStatuses', '+{{count}} more', { count: hiddenStatusCount })}
        </span>
      ) : null}

      {visibleReasonBuckets.map((bucket) => (
        <div className="flex items-baseline gap-2" key={`reason-${bucket.reasonCode}`}>
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {formatPaymentEnumValue(t, 'admin.commerce.payments.value.reasonCode', bucket.reasonCode)}
          </span>
          <span className="font-mono text-base font-semibold text-slate-900 dark:text-white">
            {formatCount(bucket.count)}
          </span>
        </div>
      ))}

      {state.failed ? (
        <span className="text-xs font-medium text-amber-700 dark:text-amber-300" role="status">
          {t('admin.commerce.payments.summary.loadError', 'Summary is unavailable.')}
        </span>
      ) : null}
    </div>
  );
}
