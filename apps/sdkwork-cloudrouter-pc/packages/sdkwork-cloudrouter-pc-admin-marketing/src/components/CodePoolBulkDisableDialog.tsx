import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@sdkwork/cloudroutes-pc-commons';
import type { PromotionCodeBulkDisableResult } from '../marketingService';
import { usePoolBulkDisable } from './CodePoolFilters';
import { MarketingInlineAlert } from './MarketingInlineAlert';

/** Explicit target-count confirmation; the operator reason is required and audited server-side. */
export function CodePoolBulkDisableDialog({ ids, onDone, onClose }: {
  ids: string[]; onDone: (result: PromotionCodeBulkDisableResult) => Promise<void> | void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const reasonId = useId();
  const hintId = useId();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<{ message: string; traceId?: string | null } | null>(null);
  const { busy, submit } = usePoolBulkDisable(onDone);
  const close = () => { if (!busy) onClose(); };
  const confirm = async () => {
    if (busy) return;
    setError(null);
    try { await submit(ids, reason.trim()); onClose(); }
    catch (cause) { setError(cause as { message: string; traceId?: string | null }); }
  };
  return <ConfirmDialog tone="danger"
    title={t('admin.marketing.promotions.pool.bulkDisableTitle', 'Disable {{count}} selected codes?', { count: ids.length })}
    description={t('admin.marketing.promotions.pool.bulkDisableBody', 'Only active, unclaimed codes will be disabled. Claimed, expired and already disabled codes are skipped. Disabled codes cannot be redeemed or restored.')}
    confirmLabel={busy ? t('common.actions.saving', 'Saving...') : t('admin.marketing.promotions.pool.bulkDisableConfirm', 'Disable eligible codes')}
    confirmDisabled={busy || reason.trim().length === 0} cancelLabel={t('common.actions.cancel', 'Cancel')}
    onConfirm={() => void confirm()} onCancel={close}>
    <label htmlFor={reasonId} className="block text-xs font-medium text-slate-600 dark:text-slate-300">{t('admin.marketing.promotions.stopLoss.reason.label', 'Reason')}</label>
    <textarea id={reasonId} rows={3} maxLength={256} required value={reason} aria-describedby={hintId} aria-required="true"
      placeholder={t('admin.marketing.promotions.pool.reasonExample', 'Example: recalled after a public leak')}
      onChange={e => { setReason(e.target.value); setError(null); }}
      className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-lobster-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-200" />
    <p id={hintId} className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('admin.marketing.promotions.pool.bulkReasonHint', 'Required (1–256 characters). Saved once for this batch operation in the audit log.')}</p>
    {error ? <div className="mt-3"><MarketingInlineAlert message={error.message} traceId={error.traceId} /></div> : null}
  </ConfirmDialog>;
}
