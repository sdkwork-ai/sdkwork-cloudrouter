import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Boxes, Plus } from 'lucide-react';
import type { ApiRecord } from '@sdkwork/cloudroutes-pc-commons/runtime';
import { MarketingDrawer } from '../components/MarketingDrawer';
import { MarketingInlineAlert } from '../components/MarketingInlineAlert';
import { MarketingIconActionButton, MarketingTableActions } from '../components/MarketingPageControls';
import { MarketingListView, type MarketingColumn, type MarketingLoadParams } from '../components/MarketingListView';
import { CodePoolFilters, usePoolBatchOptions, type CodePoolScope, type PoolOption } from '../components/CodePoolFilters';
import { marketingEnumLabel } from '../components/MarketingValueBadge';
import { CodeBatchCreateDrawerForm } from '../forms/CodeBatchCreateDrawerForm';
import {
  backendExportPromotionBatchCodes, backendPromotionCodeBatchesList, backendPromotionCouponStocksList,
  buildCodeBatchCreateRequest, createIdempotencyKey, createPromotionCodeBatch,
  readMarketingProblemTraceId, type CodeBatchCreateFormValues,
} from '../marketingService';
import { usePromotionReferences } from '../usePromotionReferences';
import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';
import { buildCsvText, downloadMarketingCsv } from '../marketingCsv';

export function CodeBatchesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { offerNames, stockNames } = usePromotionReferences();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [stockOptions, setStockOptions] = useState<{ id: string; label: string }[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [scope, setScope] = useState<CodePoolScope>({});
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportError, setExportError] = useState<{ message: string; traceId: string | null } | null>(null);
  const [exported, setExported] = useState<string | null>(null);
  const offers = useMemo<PoolOption[]>(() => Object.entries(offerNames).map(([value, label]) => ({ value, label: label || `#${value}` })), [offerNames]);
  const batchSource = usePoolBatchOptions(offers, scope.offerId, 'batches', 0);
  const loadBatches = useMemo(() => (params: MarketingLoadParams) => {
    const selected = batchSource.lookupRows?.find(row => row.offerId === scope.offerId && row.value === scope.batchNo);
    const id = scope.batchNo && /^\d+$/.test(scope.batchNo) ? scope.batchNo : selected?.batchId;
    return backendPromotionCodeBatchesList({
      ...params, ...(scope.offerId ? { offerId: scope.offerId } : {}),
      ...(id ? { codeBatchId: id } : {}),
      ...(id && /^(active|disabled)$/.test(params.status ?? '') ? { status: undefined } : {}),
    });
  }, [scope, batchSource.lookupRows]);
  const poolFilters = useMemo(() => <CodePoolFilters offers={batchSource.offers} batches={batchSource.lookupRows} batchNames={batchSource.batchNames} value={scope} onChange={setScope}
    extra={<input className="h-8 w-40 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus-visible:ring-2 focus-visible:ring-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-200" maxLength={128} placeholder={t('admin.marketing.promotions.pool.batchNumber', 'Batch number')} aria-label={t('admin.marketing.promotions.pool.batchNumber', 'Batch number')} value={scope.batchNo ?? ''} onChange={e => setScope({ offerId: scope.offerId, batchNo: e.target.value || undefined })} />} />, [batchSource.offers, batchSource.lookupRows, batchSource.batchNames, scope, t]);

  const loadStockOptions = useCallback(async () => {
    try {
      const page = await backendPromotionCouponStocksList({ page: 1, pageSize: 200 });
      setStockOptions(page.items.map((item) => ({
        id: String(item.id),
        label: `${String(item.stockNo)} · ${String(offerNames[String(item.offerId)] ?? `#${String(item.offerId)}`)} (${marketingEnumLabel(item.stockType, 'admin.marketing.enums.stockType', t)})`,
      })));
    } catch (error) {
      setStockOptions([]);
      setSaveError(resolveProblemMessage(error, t, t('admin.marketing.promotions.error', 'Promotion data could not be loaded')));
    }
  }, [offerNames, t]);

  const openCreateDrawer = () => {
    setSaveError(null);
    setIsDrawerOpen(true);
    void loadStockOptions();
  };

  const handleCreate = async (values: CodeBatchCreateFormValues) => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const batch = await createPromotionCodeBatch(buildCodeBatchCreateRequest(values, createIdempotencyKey()));
      setIsDrawerOpen(false);
      setRefreshKey((current) => current + 1);
      navigate(`/admin/marketing/codeBatches/${batch.id}`);
    } catch (createError) {
      setSaveError(resolveProblemMessage(createError, t, t('admin.marketing.promotions.codeBatches.createError', 'Failed to generate code batch')));
    } finally { setIsSaving(false); }
  };

  const exportBatch = async (record: ApiRecord) => {
    const batchId = String(record.id ?? '').trim();
    if (!batchId || exportingId) return;
    const label = String(record.batchNo || `#${batchId}`);
    setExportingId(batchId);
    setExportError(null);
    setExported(null);
    try {
      const result = await backendExportPromotionBatchCodes(batchId);
      downloadMarketingCsv(`batch-codes-${label}.csv`, buildCsvText(
        [t('admin.col.batchNo', 'Batch No'), t('admin.col.codeNo', 'Code No'), t('admin.col.code', 'Code')],
        result.items.map(item => [label, item.codeNo, item.code]),
      ));
      setExported(result.truncated
        ? t('admin.marketing.promotions.batchCodes.exportTruncated', 'Exported {{count}} codes (up to 5,000). Open the batch in smaller groups if needed.', { count: result.count })
        : t('admin.marketing.promotions.codes.exportSuccess', 'Export completed: {{count}} codes.', { count: result.count }));
    } catch (cause) {
      setExportError({ message: resolveProblemMessage(cause, t, t('admin.marketing.promotions.batchCodes.exportFullError', 'Failed to export the batch codes')), traceId: readMarketingProblemTraceId(cause) });
    } finally { setExportingId(null); }
  };

  const columns: MarketingColumn<ApiRecord>[] = [
    { key: 'batchNo', label: t('admin.col.batchNo', 'Batch No'), render: val => <span className="whitespace-nowrap font-mono text-xs font-medium text-slate-900 dark:text-white">{String(val ?? '')}</span> },
    { key: 'stockId', label: t('admin.col.stock', 'Stock'), render: value => stockNames[String(value)] || String(value) },
    { key: 'offerId', label: t('admin.col.offer', 'Coupon'), render: value => <span className="inline-block max-w-[14rem] truncate align-middle" title={offerNames[String(value)] || String(value)}>{offerNames[String(value)] || String(value)}</span> },
    { key: 'codeType', label: t('admin.col.type', 'Type'), render: value => marketingEnumLabel(value, 'admin.marketing.enums.codeType', t) },
    { key: 'generatedQuantity', label: t('admin.col.generated', 'Generated'), numeric: true, render: (value, record) => {
      const generated = Number(record.generatedQuantity ?? 0);
      const requested = Number(record.requestedQuantity ?? 0);
      const rate = requested > 0 ? Math.min(100, Math.max(0, Math.round(generated / requested * 100))) : 0;
      return <div className="inline-flex items-center gap-2"><span className="w-9 text-right">{String(value ?? '0')}</span>
        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" aria-hidden="true"><span className={`block h-full rounded-full ${record.status === 'failed' ? 'bg-rose-500' : record.status === 'completed' ? 'bg-emerald-500' : 'bg-lobster-500'}`} style={{ width: `${rate}%` }} /></span></div>;
    } },
    { key: 'requestedQuantity', label: t('admin.col.requested', 'Requested'), numeric: true },
    { key: 'codePrefix', label: t('admin.col.codePrefix', 'Prefix'), render: value => <span className="font-mono text-xs">{String(value || '—')}</span> },
    { key: 'status', label: t('admin.col.status', 'Status'), render: value => {
      const labels: Record<string, string> = {
        active: t('admin.marketing.promotions.pool.batchState.active', 'Active'), generating: t('admin.marketing.promotions.pool.batchState.generating', 'Generating'),
        completed: t('admin.marketing.promotions.pool.batchState.completed', 'Completed'), disabled: t('admin.marketing.promotions.pool.batchState.disabled', 'Disabled'), failed: t('admin.marketing.promotions.pool.batchState.failed', 'Failed'),
      };
      const key = String(value ?? '').toLowerCase();
      return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${key === 'disabled' || key === 'failed' ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300' : key === 'active' || key === 'completed' ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300' : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300'}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />{labels[key] ?? (key || '—')}</span>;
    } },
    { key: 'createdAt', label: t('admin.col.createdAt', 'Created'), render: (value, record) => <span className="whitespace-nowrap">{String(value ?? record['createdAt'] ?? '—')}</span> },
  ];

  return <>
    <MarketingListView title={t('admin.marketing.promotions.codeBatches.title', 'Code Batches')}
      description={t('admin.marketing.promotions.codeBatches.desc', 'Manage batch issuance, generation progress and code status. Open a batch to search, disable or export its codes.')}
      load={loadBatches} columns={columns} refreshKey={refreshKey} extraFilters={poolFilters}
      filterKey={`${scope.offerId ?? ''}|${scope.batchNo ?? ''}`}
      showStatusFilter
      statusOptions={['generating', 'active', 'completed', 'disabled', 'failed'].map(state => ({ value: state, labelKey: `admin.marketing.promotions.pool.batchState.${state}`, fallback: state }))}
      searchPlaceholder={t('admin.marketing.promotions.codeBatches.search', 'Search batch name or batch number')}
      emptyTitle={t('admin.marketing.promotions.empty', 'No promotion records')}
      emptyDescription={t('admin.marketing.promotions.pool.queryHint', 'Search by code or code number. Search matches within your selected filters.')}
      initialPageSize={20}
      toolbarActions={<button type="button" onClick={openCreateDrawer} className="inline-flex items-center gap-1 rounded-md bg-lobster-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-lobster-700 focus-visible:ring-2 focus-visible:ring-lobster-500">
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />{t('admin.marketing.promotions.codeBatches.create', 'Generate Code Batch')}
      </button>}
      banner={exportError || exported ? <MarketingInlineAlert tone={exportError ? 'danger' : 'success'} message={exportError?.message ?? exported ?? ''} traceId={exportError?.traceId}
        onDismiss={() => { setExportError(null); setExported(null); }} /> : null}
      rowActions={record => <MarketingTableActions>
        <button type="button" disabled={exportingId === String(record.id)} onClick={() => void exportBatch(record)}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10">
          <Boxes className="h-3.5 w-3.5" aria-hidden="true" />{exportingId === String(record.id) ? t('common.actions.saving', 'Saving...') : t('admin.marketing.promotions.pool.exportCodes', 'Export batch codes')}
        </button>
        <MarketingIconActionButton label={t('admin.marketing.promotions.codeBatches.open', 'View Batch Codes')} icon={<Boxes className="h-4 w-4" aria-hidden="true" />} onClick={() => navigate(`/admin/marketing/codeBatches/${String(record.id)}`)} />
      </MarketingTableActions>}
    />
    <MarketingDrawer title={t('admin.marketing.promotions.codeBatches.plainTitle', 'Generate batch')}
      description={t('admin.marketing.batch.form.subtitle', 'Pre-generate a pool of coupon codes for a coupon stock.')}
      isOpen={isDrawerOpen} onClose={() => { if (!isSaving) setIsDrawerOpen(false); }} side="left"
      footer={<div className="flex items-center justify-end gap-2"><button type="button" onClick={() => setIsDrawerOpen(false)} disabled={isSaving} className="rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10">{t('common.actions.cancel', 'Cancel')}</button>
        <button type="submit" form="codeBatchCreateForm" disabled={isSaving || stockOptions.length === 0} className="rounded-md bg-lobster-600 px-4 py-2 text-sm font-medium text-white hover:bg-lobster-700 disabled:opacity-50">{isSaving ? t('common.actions.saving', 'Saving...') : t('admin.marketing.batch.form.create', 'Generate Batch')}</button></div>}>
      <CodeBatchCreateDrawerForm error={saveError} stockOptions={stockOptions} onSubmit={values => void handleCreate(values)} />
    </MarketingDrawer>
  </>;
}
