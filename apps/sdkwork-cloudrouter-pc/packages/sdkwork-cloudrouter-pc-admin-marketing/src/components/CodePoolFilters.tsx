import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Filter, X } from 'lucide-react';
import { backendDisablePromotionCodesBulk, type PromotionCodeBulkDisableResult } from '../marketingService';
import { backendPromotionCodeBatchesList } from '../marketingService';
import { readMarketingProblemTraceId } from '../marketingService';
import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';
import { MarketingInlineAlert } from './MarketingInlineAlert';

/** Backend keys are decimal strings; the select itself never parses or rounds ids. */
export type CodePoolScope = { offerId?: string; batchNo?: string };
const EMPTY_ROWS: PoolOption[] = [];
export type PoolOption = { value: string; label: string; offerId?: string; batchId?: string };
const selectClass = 'h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-lobster-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-200';

export function CodePoolFilters({ offers, batches, batchNames, value, onChange, extra }: {
  offers: PoolOption[]; batches?: PoolOption[]; batchNames: () => Map<string, string>; value: CodePoolScope; onChange: (v: CodePoolScope) => void; extra?: ReactNode;
}) {
  const { t } = useTranslation();
  const offerListId = useId();
  const batchesSnapshot = batches ?? [];
  const batchNamesSnapshot = batchNames();
  const batchOptions: PoolOption[] = batchesSnapshot.length > 0 || !value.batchNo
    ? batchesSnapshot
    : [...batchNamesSnapshot].map(([value, label]) => ({ value, label }));
  const batchListId = useId();
  const selectedOffer = value.offerId ?? '';
  const select = (next: CodePoolScope) => onChange({ offerId: next.offerId || undefined, batchNo: next.batchNo || undefined });
  const hasValue = Boolean(value.offerId || value.batchNo || extra);
  return (
    <div role="group" aria-label={t('admin.marketing.promotions.pool.filterGroup', 'Filter code pools')} className="flex flex-wrap items-center gap-2">
      <Filter className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
      <label className="sr-only" htmlFor={offerListId}>{t('admin.marketing.promotions.pool.couponFilter', 'Filter by coupon')}</label>
      <select id={offerListId} aria-label={t('admin.marketing.promotions.pool.couponFilter', 'Filter by coupon')} className={selectClass}
        value={selectedOffer}
        onChange={e => select({ batchNo: batches ? undefined : value.batchNo, offerId: e.target.value || undefined })}>
        <option value="">{t('admin.marketing.promotions.pool.allCoupons', 'All coupons')}</option>

        {offers.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {batches ? (
        <>
          <label className="sr-only" htmlFor={batchListId}>{t('admin.marketing.promotions.pool.batchFilter', 'Filter by batch')}</label>
          <input id={batchListId} type="text" list={batchListId + '-options'} className={`${selectClass} w-44`} maxLength={128}
            aria-label={t('admin.marketing.promotions.pool.batchFilter', 'Filter by batch')}
            title={t('admin.marketing.promotions.pool.batchFilter', 'Filter by batch')}
            placeholder={t('admin.marketing.promotions.pool.allBatches', 'All batches')} value={value.batchNo ?? ''}
            onChange={e => select({ offerId: value.offerId, batchNo: e.target.value })} />
          <datalist id={batchListId + '-options'}>
            {batchOptions.filter(option => option.value && option.label).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </datalist>
        </>
      ) : null}
      {extra}
      {hasValue ? <button type="button" aria-label={t('admin.marketing.promotions.pool.clearFilters', 'Clear filters')}
        title={t('admin.marketing.promotions.pool.clearFilters', 'Clear filters')} onClick={() => {
          if (value.offerId || value.batchNo) select({});
          else onChange({});
        }}
        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-lobster-500 dark:text-slate-300 dark:hover:bg-white/10"
      ><X className="h-4 w-4" aria-hidden="true" /></button> : null}
    </div>
  );
}

export type BulkSelection = { key: string; label?: string; eligibility: 'eligible' | 'claimed' | 'inactive' | 'loading' };
export function selectedCodeIds(selection: Map<string, BulkSelection>, blocked: boolean) {
  return blocked ? [] : [...selection.values()].filter(r => r.eligibility === 'eligible').map(r => r.key);
}

/** Selection is scoped to the current page and cleared when filters, page or scope change. */
export function usePoolSelection(scopeKey: string, blocked: boolean) {
  const [state, setState] = useState<{ scope: string; selection: Map<string, BulkSelection>; blocked: boolean }>({ scope: scopeKey, selection: new Map(), blocked });
  const stale = state.scope !== scopeKey;
  const current = stale ? new Map<string, BulkSelection>() : state.selection;
  const selectedKeys = stale ? new Set<string>() : new Set(current.keys());
  useEffect(() => {
    if (stale) setState({ scope: scopeKey, selection: new Map(), blocked });
  }, [stale, scopeKey, blocked]);
  return {
    selection: current,
    selectedKeys,
    toggle: (item: BulkSelection) => {
      if (blocked) return;
      setState(prev => {
        const next = new Map(prev.scope === scopeKey && prev.blocked === blocked ? prev.selection : []);
        if (next.has(item.key)) next.delete(item.key); else if (item.eligibility === 'eligible') next.set(item.key, item);
        return { scope: scopeKey, selection: next, blocked };
      });
    },
    replace: (items: BulkSelection[]) => {
      if (blocked) return;
      const next = new Map<string, BulkSelection>();
      for (const item of items) if (item.eligibility === 'eligible') next.set(item.key, item);
      setState({ scope: scopeKey, selection: next, blocked });
    },
    clear: () => setState({ scope: scopeKey, selection: new Map(), blocked }),
  };
}

export function CodePoolBulkBar({ selection, busy, onAction, onClear }: {
  selection: Map<string, BulkSelection>; busy: boolean; onAction: () => void; onClear: () => void;
}) {
  const { t } = useTranslation();
  if (selection.size === 0) return null;
  const count = busy ? 0 : selectedCodeIds(selection, false).length;
  return <div role="region" aria-label={t('admin.marketing.promotions.pool.bulkActions', 'Bulk actions')}
    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-lobster-200 bg-lobster-50/50 px-3 py-2 text-xs dark:border-lobster-500/20 dark:bg-lobster-500/10">
    <span className="font-medium text-slate-700 dark:text-slate-200" aria-live="polite">{t('admin.marketing.promotions.pool.selected', '{{count}} selected', { count })}</span>
    <div className="flex items-center gap-2">
      <button type="button" disabled={busy} onClick={onClear} className="h-8 rounded-md px-2 font-medium text-slate-600 hover:bg-white disabled:opacity-50 dark:text-slate-300 dark:hover:bg-white/10">
        {t('admin.marketing.promotions.pool.clearSelection', 'Clear selection')}
      </button>
      <button type="button" disabled={busy || count === 0} onClick={() => { if (selectedCodeIds(selection, busy).length > 0) onAction(); }}
        className="inline-flex h-8 items-center gap-1 rounded-md bg-red-600 px-3 font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50">
        {t('admin.marketing.promotions.pool.bulkDisable', 'Disable selected')}
      </button>
    </div>
  </div>;
}

export function CodePoolBulkSummary({ result, onDismiss }: { result: PromotionCodeBulkDisableResult; onDismiss: () => void }) {
  const { t } = useTranslation();
  const disabled = result.items.filter(item => item.status === 'disabled');
  const unchanged = result.items.filter(item => item.status === 'disabled' === false && item.status !== 'active').length;
  // skippedCount includes already inactive and claimed or wrong-state targets.
  // rejectedIds are reported separately. Subtracting Number() here only formats a display count.
  const skipped = Number(result.skippedCount) - unchanged;
  return <div className="space-y-2">
    <MarketingInlineAlert tone={result.rejectedIds.length ? 'warning' : 'success'} onDismiss={onDismiss}
      message={t('admin.marketing.promotions.pool.bulkNotice', '{{disabled}} disabled, {{unchanged}} already inactive, {{skipped}} claimed or not eligible, {{rejected}} not found.',
        { disabled: result.disabledCount, unchanged, skipped, rejected: result.rejectedIds.length })} />
    {disabled.length ? <div className="flex flex-wrap gap-2 text-xs text-slate-500">{disabled.map(item => <span key={item.codeId} className="rounded-md border border-slate-200 px-2 py-1 dark:border-white/10">{item.codeMasked}</span>)}</div> : null}
  </div>;
}

/** Backend-backed options; an explicit id or an unmatched search string remains selectable. */
/** Rows are also usable in the batch selector without turning every keystroke into a search. */
export type PoolOptionSource = { offers: PoolOption[]; lookupRows?: PoolOption[]; batchNames: () => Map<string, string> };
export function usePoolBatchOptions(offers: PoolOption[], offerId: string | undefined, table: 'codes' | 'batches', revision: unknown): PoolOptionSource {
  const offerKey = offers.map(o => `${o.value}:${o.label}`).join('|');
  const scope = `${table}|${offerId ?? ''}|${String(revision)}`;
  const offersRef = useRef(offers);
  offersRef.current = offers;
  const [loaded, setLoaded] = useState<{ scope: string; rows: PoolOption[] }>(() => ({ scope, rows: [] }));
  useEffect(() => {
    let cancelled = false;
    void backendPromotionCodeBatchesList({ page: 1, pageSize: 200, ...(offerId ? { offerId } : {}) }).then(page => {
      if (cancelled || !page) return;
      const seen = new Set<string>();
      const nextRows = (page.items ?? []).flatMap(item => {
        const batchNo = String(item.batchNo ?? '').trim();
        if (!batchNo || seen.has(batchNo)) return [];
        seen.add(batchNo);
        const stockId = String(item.stockId ?? '');
        const offer = String(item.offerId ?? '');
        const id = String(item.id ?? '');
        return [{ value: table === 'batches' ? id : batchNo, label: `${batchNo} · ${stockId}`, offerId: offer, batchId: id }];
      });
      setLoaded({ scope, rows: nextRows });
    }).catch(() => { if (!cancelled) setLoaded({ scope, rows: [] }); });
    return () => { cancelled = true; };
  }, [scope]);
  const rows = loaded.scope === scope ? loaded.rows : EMPTY_ROWS;
  const options = useMemo(() => offersRef.current, [offerKey]);
  const labelsKey = `${offerKey}|${offerId ?? ''}|${table}`;
  const labeledRows = useMemo(() => rows.map(row => ({ ...row, label: `${row.label} · ${options.find(o => o.value === row.offerId)?.label ?? '#' + row.offerId}` })), [rows, labelsKey]);
  const batchNames = useCallback(() => new Map(labeledRows.map(row => [row.value, row.label])), [labeledRows]);
  return { offers: options, lookupRows: labeledRows, batchNames };
}

export function usePoolBulkDisable(onDone: (result: PromotionCodeBulkDisableResult) => void) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const submit = async (ids: string[], reason: string) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const result = await backendDisablePromotionCodesBulk(ids, reason);
      await onDone(result);
    } catch (error) {
      throw { message: resolveProblemMessage(error, t, t('admin.marketing.promotions.pool.bulkError', 'Could not complete the bulk disable. Refresh to check the latest status.')), traceId: readMarketingProblemTraceId(error) };
    } finally { pending.current = false; setBusy(false); }
  };
  return { busy, submit };
}

