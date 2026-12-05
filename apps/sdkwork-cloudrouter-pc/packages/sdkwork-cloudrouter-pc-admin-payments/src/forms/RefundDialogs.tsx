/**
 * Refund processing dialogs.
 *
 * Create refund (intent picker + amount + reason + high-risk confirmation)
 * and retry failed refund (refund-no confirmation). Every write goes through
 * the payment backend SDK with a stable per-dialog-session Idempotency-Key
 * (reused across retries so a timed-out submit cannot create a duplicate
 * refund); the amount is entered in yuan and converted to the backend's
 * integer smallest-unit (minor units) string using string arithmetic
 * (no floating point).
 */

import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  readAdminResourceRecordList,
  type AdminResourceRecord,
} from '@sdkwork/cloudroutes-pc-commons';
import { createClientOperationToken } from '@sdkwork/cloudroutes-pc-commons/idempotency';
import { currencyMinorUnitExponent, formatPaymentAmount } from '../paymentMoney';
import type {
  CreateRefundCommand,
  RetryRefundCommand,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { backendPaymentsIntentsList } from '../paymentsService';
import {
  DialogFieldLabel as FieldLabel,
  FormError,
  PaymentDialog,
  SelectField,
  TextField,
} from './PaymentMaintenanceDialogs';

export interface RefundCreateFormValues {
  paymentIntentId: string;
  /** Refund amount in major units; empty means the full refund. */
  amount: string;
  /** ISO currency of the refunded intent — decides the minor-unit exponent. */
  currencyCode: string;
  reasonCode: string;
  confirmPaymentIntentNo: string;
  /**
   * Stable per-dialog-session idempotency key. Generated once when the dialog
   * opens and reused for every submission of the same form, so a timed-out
   * request can be retried without creating a duplicate refund: the backend
   * replays the recorded result for a matching key and payload.
   */
  idempotencyKey: string;
}

export interface RefundRetryFormValues {
  confirmRefundNo: string;
  /**
   * Current refund status the backend must observe before retrying
   * (`failed` or `processing`). Carried from the list record.
   */
  expectedStatus: 'failed' | 'processing';
  /** Stable per-dialog-session idempotency key, same semantics as create. */
  idempotencyKey: string;
}

const REFUND_REASON_CODES = [
  'customer_request',
  'duplicate',
  'fraud',
  'service_failure',
  'other',
] as const;

/**
 * Translates a backend enum value through the payments value dictionary
 * (`value.<group>.<raw>`), falling back to the raw value when the locale key
 * is absent. Mirrors the list-cell formatting used by the admin sections.
 */
export function translateEnumValue(t: ReturnType<typeof useTranslation>['t'], group: string, value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return '-';
  }
  const raw = String(value);
  return t(`admin.commerce.payments.value.${group}.${raw}`, { defaultValue: raw });
}

/**
 * Converts a yuan-decimal input ("12.50", "12", "0.01") into the backend's
 * integer smallest-unit string ("1250", "1200", "1") using string arithmetic.
 * Returns `null` when the input is empty (full refund) or malformed.
 */
export function yuanToMinorUnitsString(input: string, exponent = 2): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }
  const safeExponent = Number.isInteger(exponent) && exponent >= 0 && exponent <= 6 ? exponent : 2;
  const pattern = safeExponent === 0
    ? /^\d+$/
    : new RegExp(`^\\d+(\\.\\d{1,${safeExponent}})?$`);
  if (!pattern.test(trimmed)) {
    return null;
  }
  const [yuanPart, decimalPart = ''] = trimmed.split('.');
  const fraction = decimalPart.padEnd(safeExponent, '0');
  const minor = `${yuanPart}${fraction}`.replace(/^0+(?=\d)/, '');
  return minor === '' ? '0' : minor;
}

/**
 * Formats a backend refund amount for display. Refund amounts are integer minor
 * units ("1250" -> "12.50"), formatted currency-aware through the shared
 * payment money helper so refunds, intents, and attempts always agree.
 */
export function formatRefundAmount(value: unknown, currencyCode?: string): string {
  return formatPaymentAmount(value, currencyCode);
}

export function buildRefundCreateCommand(values: RefundCreateFormValues): CreateRefundCommand {
  const amount = yuanToMinorUnitsString(
    values.amount,
    currencyMinorUnitExponent(values.currencyCode),
  );
  return {
    paymentIntentId: values.paymentIntentId.trim(),
    ...(amount === null ? {} : { amount }),
    reasonCode: values.reasonCode as CreateRefundCommand['reasonCode'],
    confirmPaymentIntentNo: values.confirmPaymentIntentNo.trim(),
  };
}

export function buildRefundRetryCommand(values: RefundRetryFormValues): RetryRefundCommand {
  return {
    confirmRefundNo: values.confirmRefundNo.trim(),
    expectedStatus: values.expectedStatus,
  };
}

// ---------------------------------------------------------------------------
// Intent picker (succeeded intents only — the refundable set)
// ---------------------------------------------------------------------------

function useRefundableIntentOptions(enabled: boolean): AdminResourceRecord[] {
  const [options, setOptions] = useState<AdminResourceRecord[]>([]);
  useEffect(() => {
    if (!enabled) {
      return;
    }
    let active = true;
    void backendPaymentsIntentsList({ status: 'succeeded', page: 1, pageSize: 50 })
      .then((result) => {
        if (active) {
          setOptions(readAdminResourceRecordList(result));
        }
      })
      .catch(() => {
        if (active) {
          setOptions([]);
        }
      });
    return () => {
      active = false;
    };
  }, [enabled]);
  return options;
}

// ---------------------------------------------------------------------------
// Create refund dialog
// ---------------------------------------------------------------------------

export interface RefundCreateDialogProps {
  /**
   * Pre-selected payment intent (from the intents list row action). Carries
   * `id`, `paymentIntentNo`, `amount` (minor units) and `currencyCode` so the
   * dialog can show the original paid amount and bound the refund input.
   */
  initialRecord?: AdminResourceRecord;
  saving: boolean;
  onClose(): void;
  onSubmit(values: RefundCreateFormValues): void;
}

export function RefundCreateDialog({ initialRecord, saving, onClose, onSubmit }: RefundCreateDialogProps) {
  const { t } = useTranslation();
  const initialIntentId = initialRecord ? String(initialRecord.id ?? '') : undefined;
  const initialIntentNo = initialRecord ? String(initialRecord.paymentIntentNo ?? '') : undefined;
  const intents = useRefundableIntentOptions(!initialIntentId);
  const [values, setValues] = useState<RefundCreateFormValues>(() => ({
    paymentIntentId: initialIntentId ?? '',
    amount: '',
    currencyCode: initialRecord ? String(initialRecord.currencyCode ?? '') : '',
    reasonCode: 'customer_request',
    confirmPaymentIntentNo: '',
    idempotencyKey: createClientOperationToken('payment-refund'),
  }));
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof RefundCreateFormValues>(key: K, value: RefundCreateFormValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  // The intent being refunded (from the row action record or the picker) and
  // its original paid amount, used for display and for bounding the input.
  const selectedIntent = initialRecord
    ?? intents.find((intent) => String(intent.id ?? '') === values.paymentIntentId)
    ?? null;
  const selectedIntentNo = initialIntentNo
    ?? (selectedIntent ? String(selectedIntent.paymentIntentNo ?? '') : '');
  const targetIntentNo = selectedIntentNo;
  const availableAmountMinor = selectedIntent ? String(selectedIntent.amount ?? '') : '';
  const availableCurrency = selectedIntent ? String(selectedIntent.currencyCode ?? '') : '';

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!values.paymentIntentId.trim()) {
      setError(t('admin.commerce.payments.refunds.create.form.paymentIntentRequired', 'Select the payment intent to refund.'));
      return;
    }
    const amount = values.amount.trim();
    const exponent = currencyMinorUnitExponent(availableCurrency || values.currencyCode);
    const minor = yuanToMinorUnitsString(amount, exponent);
    if (amount && minor === null) {
      setError(t(
        'admin.commerce.payments.refunds.create.form.amountMalformed',
        'Enter a valid refund amount with at most {{decimals}} decimal places.',
        { decimals: exponent },
      ));
      return;
    }
    if (minor !== null && minor === '0') {
      setError(t('admin.commerce.payments.refunds.create.form.amountInvalid', 'Refund amount must be greater than zero.'));
      return;
    }
    // Bound the refund to the original paid amount up front (the backend
    // enforces the same bound on the recorded attempt amount).
    if (minor !== null && availableAmountMinor && !availableAmountMinor.includes('.')) {
      const requested = BigInt(minor);
      const available = BigInt(availableAmountMinor.replace(/^0+(?=\d)/, ''));
      if (requested > available) {
        setError(t('admin.commerce.payments.refunds.create.form.amountExceeds', 'Refund amount cannot exceed the original payment amount.'));
        return;
      }
    }
    if (values.reasonCode.trim() && !(REFUND_REASON_CODES as readonly string[]).includes(values.reasonCode)) {
      setError(t('admin.commerce.payments.refunds.create.form.reasonInvalid', 'Choose a valid refund reason.'));
      return;
    }
    if (!values.confirmPaymentIntentNo.trim()) {
      setError(t('admin.commerce.payments.refunds.create.form.confirmRequired', 'Type the payment intent number to confirm the refund.'));
      return;
    }
    if (values.confirmPaymentIntentNo.trim() !== targetIntentNo) {
      setError(t('admin.commerce.payments.refunds.create.form.confirmMismatch', 'The confirmation number does not match the selected payment intent.'));
      return;
    }
    onSubmit(values);
  }

  return (
    <PaymentDialog
      onClose={onClose}
      onSubmit={handleSubmit}
      saving={saving}
      title={t('admin.commerce.payments.refunds.create.title', 'Create refund')}
      description={t('admin.commerce.payments.refunds.create.desc', 'Refunds are idempotent and limited to the original payment amount. Leaving the amount empty refunds the full amount.')}
    >
      {initialIntentId ? (
        <div className="md:col-span-2">
          <FieldLabel label={t('admin.commerce.payments.refunds.create.form.paymentIntent', 'Payment intent')}>
            <div className="mt-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
              <span className="font-mono text-xs">{initialIntentNo ?? initialIntentId}</span>
            </div>
          </FieldLabel>
        </div>
      ) : (
        <div className="md:col-span-2">
          <FieldLabel label={t('admin.commerce.payments.refunds.create.form.paymentIntent', 'Payment intent')}>
            <select
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-lobster-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-[#202020] dark:text-white"
              disabled={saving}
              onChange={(event) => {
                const nextId = event.target.value;
                const next = intents.find((intent) => String(intent.id ?? '') === nextId);
                setValues((prev) => ({
                  ...prev,
                  paymentIntentId: nextId,
                  currencyCode: next ? String(next.currencyCode ?? '') : '',
                }));
              }}
              value={values.paymentIntentId}
            >
              <option value="">{t('admin.commerce.payments.refunds.create.form.paymentIntentEmpty', 'Select a succeeded payment intent')}</option>
              {intents.map((intent) => (
                <option key={String(intent.id ?? '')} value={String(intent.id ?? '')}>
                  {String(intent.paymentIntentNo ?? intent.id ?? '')}
                </option>
              ))}
            </select>
          </FieldLabel>
        </div>
      )}
      {availableAmountMinor ? (
        <div className="md:col-span-2">
          <FieldLabel label={t('admin.commerce.payments.refunds.create.form.originalAmount', 'Original payment amount')}>
            <div className="mt-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
              <span className="font-mono text-xs">{formatRefundAmount(availableAmountMinor, availableCurrency)}</span>
            </div>
          </FieldLabel>
        </div>
      ) : null}
      <TextField
        description={t(
          'admin.commerce.payments.refunds.create.form.amountHint',
          'Leave empty to refund the full payment amount.',
        )}
        inputMode="decimal"
        label={t(
          'admin.commerce.payments.refunds.create.form.amount',
          'Refund amount ({{currencyCode}})',
          { currencyCode: availableCurrency || 'CNY' },
        )}
        placeholder={availableCurrency === 'JPY' ? '100' : '12.50'}
        value={values.amount}
        onChange={(value) => set('amount', value)}
      />
      <SelectField
        label={t('admin.commerce.payments.refunds.create.form.reasonCode', 'Refund reason')}
        options={REFUND_REASON_CODES}
        translateOptionPrefix="admin.commerce.payments.value.reasonCode"
        value={values.reasonCode}
        onChange={(value) => set('reasonCode', value)}
      />
      <TextField
        description={t('admin.commerce.payments.refunds.create.form.confirmHint', 'Type the full payment intent number. This is a high-risk action confirmation.')}
        label={t('admin.commerce.payments.refunds.create.form.confirmPaymentIntentNo', 'Confirm payment intent no')}
        required
        value={values.confirmPaymentIntentNo}
        onChange={(value) => set('confirmPaymentIntentNo', value)}
      />
      {error ? <FormError message={error} /> : null}
    </PaymentDialog>
  );
}

// ---------------------------------------------------------------------------
// Retry refund dialog
// ---------------------------------------------------------------------------

export interface RefundRetryDialogProps {
  record: AdminResourceRecord;
  saving: boolean;
  onClose(): void;
  onSubmit(values: RefundRetryFormValues): void;
}

export function RefundRetryDialog({ record, saving, onClose, onSubmit }: RefundRetryDialogProps) {
  const { t } = useTranslation();
  const refundNo = String(record.refundNo ?? record.id ?? '');
  const expectedStatus = String(record.status ?? '') === 'processing' ? 'processing' : 'failed';
  const [values, setValues] = useState<RefundRetryFormValues>({
    confirmRefundNo: '',
    expectedStatus,
    idempotencyKey: createClientOperationToken('payment-refund-retry'),
  });
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!values.confirmRefundNo.trim()) {
      setError(t('admin.commerce.payments.refunds.retry.form.confirmRequired', 'Type the refund number to retry it.'));
      return;
    }
    if (values.confirmRefundNo.trim() !== refundNo) {
      setError(t('admin.commerce.payments.refunds.retry.form.confirmMismatch', 'The confirmation number does not match this refund.'));
      return;
    }
    onSubmit(values);
  }

  return (
    <PaymentDialog
      onClose={onClose}
      onSubmit={handleSubmit}
      saving={saving}
      title={t('admin.commerce.payments.refunds.retry.title', 'Retry refund')}
      description={t('admin.commerce.payments.refunds.retry.desc', 'Re-submit a failed refund to the provider. The operation is idempotent and keeps the original refund number.')}
    >
      <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 md:col-span-2">
        <div className="flex items-start justify-between gap-4 py-1">
          <span>{t('admin.commerce.payments.col.refundNo', 'Refund No')}</span>
          <span className="font-mono text-xs">{refundNo}</span>
        </div>
        <div className="flex items-start justify-between gap-4 py-1">
          <span>{t('admin.col.amount', 'Amount')}</span>
          <span className="font-mono text-xs">{formatRefundAmount(record.amount, String(record.currencyCode ?? ''))}</span>
        </div>
        <div className="flex items-start justify-between gap-4 py-1">
          <span>{t('admin.col.status', 'Status')}</span>
          <span className="font-mono text-xs">{translateEnumValue(t, 'status', record.status)}</span>
        </div>
      </div>
      <TextField
        description={t('admin.commerce.payments.refunds.retry.form.confirmHint', 'Type the full refund number. This is a high-risk action confirmation.')}
        label={t('admin.commerce.payments.refunds.retry.form.confirmRefundNo', 'Confirm refund no')}
        required
        value={values.confirmRefundNo}
        onChange={(value) => setValues((prev) => ({ ...prev, confirmRefundNo: value }))}
      />
      {error ? <FormError message={error} /> : null}
    </PaymentDialog>
  );
}
