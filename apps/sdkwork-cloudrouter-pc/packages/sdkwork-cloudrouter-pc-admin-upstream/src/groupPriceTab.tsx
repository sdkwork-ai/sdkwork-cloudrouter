import { useMemo, useState } from 'react';
import { CircleDollarSign, Globe2, Search, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { UpstreamAccountGroupModelListEntry } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import type { OfficialPricingRateItem } from './upstreamService';
import { classifyOfficialRateVariant } from './officialPricing';
import {
  GROUP_PRICE_MODES,
  emptyGroupPriceDraft,
  type GroupPriceDraft,
  type GroupPriceMode,
} from './groupPriceDraft';
import { calculateBillingQuote, defaultBillingPolicy, formatBillingAmount, type BillingOverrideMode, type BillingPolicy } from './billingPolicy';
import { BillingPolicyEditor } from './billingPolicyEditor';
import { inputClass } from './components';

interface ModelRateRow {
  key: string;
  catalogKey: string;
  label: string;
  vendorCode: string;
  operationCode: string;
  meterCode: string;
  meterLabel: string;
  regionCode: string;
  unitCode: string;
  unitSize: string;
  currencyCode: string;
  standard: string;
  peak: string;
  offPeak: string;
}

interface ModelGroup {
  catalogKey: string;
  label: string;
  vendorCode: string;
  currencyCode: string;
  rows: ModelRateRow[];
}

/**
 * 分组价格 tab。
 *
 * 只负责「展示官方价目 + 快捷配置分组覆盖价」，价格草稿由分组表单持有并在保存
 * 分组后统一写入分组资源价；因此新建分组也能在提交前把售价配好。未单独配置的
 * 模型按分组销售倍率计算，命中覆盖行后**替换**分组倍率（与后端层级一致）。
 */
export function GroupPriceTab({
  entries,
  vendors,
  officialRates,
  loading,
  loadError,
  saleMultiplier,
  policy,
  onPolicyChange,
  drafts,
  onDraftsChange,
}: {
  entries: UpstreamAccountGroupModelListEntry[];
  vendors: string[];
  officialRates: OfficialPricingRateItem[];
  loading: boolean;
  loadError: string | null;
  saleMultiplier: string;
  policy: BillingPolicy;
  onPolicyChange: (policy: BillingPolicy) => void;
  drafts: GroupPriceDraft[];
  onDraftsChange: (drafts: GroupPriceDraft[]) => void;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [batchMultiplier, setBatchMultiplier] = useState('1');

  const modelGroups = useMemo(
    () => buildModelGroups(entries, vendors, officialRates),
    [entries, officialRates, vendors],
  );

  const filteredGroups = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (keyword === '') return modelGroups;
    return modelGroups
      .map((group) => ({
        ...group,
        rows: group.rows.filter((row) =>
          row.label.toLowerCase().includes(keyword)
          || row.catalogKey.toLowerCase().includes(keyword)
          || row.meterCode.toLowerCase().includes(keyword)
          || row.meterLabel.toLowerCase().includes(keyword)),
      }))
      .filter((group) => group.rows.length > 0);
  }, [modelGroups, query]);

  const overrideCount = drafts.filter((draft) => draft.resourceType === 'model').length;
  const restricted = vendors.length > 0 || entries.length > 0;

  const findDraft = (row: ModelRateRow): GroupPriceDraft | undefined => drafts.find((draft) =>
    draft.resourceType === 'model'
    && draft.catalogKey.trim().toUpperCase() === row.catalogKey.trim().toUpperCase()
    && draft.meterCode.trim().toUpperCase() === row.meterCode.trim().toUpperCase()
    && draft.regionCode.trim().toUpperCase() === row.regionCode.trim().toUpperCase());

  const upsertDraft = (row: ModelRateRow, patch: Partial<GroupPriceDraft>) => {
    const existing = findDraft(row);
    const nextDraft: GroupPriceDraft = {
      ...(existing ?? emptyGroupPriceDraft({
        catalogKey: row.catalogKey,
        operationCode: row.operationCode,
        meterCode: row.meterCode,
        regionCode: row.regionCode,
        currencyCode: row.currencyCode,
        priceMode: 'multiplier',
        multiplier: saleMultiplier || '1',
        unitPriceOverride: row.standard || '',
        effectiveFrom: new Date().toISOString(),
      })),
      ...patch,
    };
    const keyOf = (draft: GroupPriceDraft) => `${draft.catalogKey.toUpperCase()}::${draft.meterCode.toUpperCase()}::${draft.regionCode.toUpperCase()}`;
    onDraftsChange([
      ...drafts.filter((draft) => keyOf(draft) !== keyOf(nextDraft)),
      nextDraft,
    ]);
  };

  const removeDraft = (row: ModelRateRow) => {
    onDraftsChange(drafts.filter((draft) =>
      !(draft.resourceType === 'model'
        && draft.catalogKey.trim().toUpperCase() === row.catalogKey.trim().toUpperCase()
        && draft.meterCode.trim().toUpperCase() === row.meterCode.trim().toUpperCase()
        && draft.regionCode.trim().toUpperCase() === row.regionCode.trim().toUpperCase())));
  };

  const setRowMode = (row: ModelRateRow, mode: GroupPriceMode | 'inherit') => {
    if (mode === 'inherit') {
      removeDraft(row);
      return;
    }
    const existing = findDraft(row);
    upsertDraft(row, {
      priceMode: mode,
      ...(mode === 'multiplier' && !existing ? { multiplier: saleMultiplier || '1' } : {}),
      ...(mode === 'unit_price' && !existing ? { unitPriceOverride: row.standard || '' } : {}),
    });
  };

  /**
   * 切换该行的时段归属：命中分组默认 → 赋一份与分组一致的行级副本（运营再微调
   * 时区/窗口），再次点击则恢复继承。
   *
   * 只复制分组时区与窗口而不复制倍率：倍率由分组策略统一决定，行级只改变
   * 「什么时刻算高峰」，这样两处口径不会互相打架。
   */
  const toggleRowSchedule = (row: ModelRateRow, current: GroupPriceDraft['billingSchedule']) => {
    upsertDraft(row, {
      billingSchedule: current
        ? undefined
        : {
          timeZone: policy.timeZone,
          peakWindows: policy.peakWindows.length > 0
            ? policy.peakWindows.map((window) => ({ ...window, daysOfWeek: [...window.daysOfWeek] }))
            : [{
              windowCode: `row_peak_1_${Date.now().toString(36)}`,
              daysOfWeek: [1, 2, 3, 4, 5],
              startTime: '09:00:00',
              endTime: '12:00:00',
              endDayOffset: 0 as const,
            }],
          holidayDates: [...policy.holidayDates],
        },
    });
  };

  const applyBatchMultiplier = () => {
    const multiplier = batchMultiplier.trim();
    if (!/^\d+(?:\.\d+)?$/u.test(multiplier) || Number(multiplier) <= 0) return;
    const others = drafts.filter((draft) => draft.resourceType !== 'model');
    const next = new Map<string, GroupPriceDraft>();
    for (const draft of drafts.filter((draft) => draft.resourceType === 'model')) {
      next.set(`${draft.catalogKey.toUpperCase()}::${draft.meterCode.toUpperCase()}::${draft.regionCode.toUpperCase()}`, draft);
    }
    for (const group of modelGroups) {
      for (const row of group.rows) {
        const key = `${row.catalogKey.toUpperCase()}::${row.meterCode.toUpperCase()}::${row.regionCode.toUpperCase()}`;
        next.set(key, {
          ...(next.get(key) ?? emptyGroupPriceDraft({
            catalogKey: row.catalogKey,
            operationCode: row.operationCode,
            meterCode: row.meterCode,
            regionCode: row.regionCode,
            currencyCode: row.currencyCode,
            unitPriceOverride: row.standard || '',
            effectiveFrom: new Date().toISOString(),
          })),
          priceMode: 'multiplier',
          multiplier,
        });
      }
    }
    onDraftsChange([...others, ...next.values()]);
  };

  return (
    <div className="grid gap-3.5">
      <BillingPolicyEditor policy={policy} onChange={onPolicyChange} />
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <CircleDollarSign className="h-4 w-4 text-lobster-500" />
              {t('admin.upstream.accountGroup.prices.title')}
            </h4>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {t('admin.upstream.accountGroup.prices.tab.hint')}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 shadow-sm dark:bg-white/10 dark:text-slate-300">
            {t('admin.upstream.accountGroup.prices.tab.summary', {
              multiplier: formatBillingAmount(saleMultiplier || '1'),
              count: overrideCount,
            })}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div className="relative min-w-40 flex-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              placeholder={t('admin.upstream.accountGroup.prices.tab.search')}
              className={`${inputClass} !h-8 !pl-7 !text-xs`}
              onChange={(event) => setQuery(event.currentTarget.value)}
            />
          </div>
          <div className="flex items-center gap-1">
            <input
              value={batchMultiplier}
              inputMode="decimal"
              aria-label={t('admin.upstream.accountGroup.prices.tab.batchMultiplier')}
              className="h-8 w-16 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
              onChange={(event) => setBatchMultiplier(event.currentTarget.value)}
            />
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1 rounded-md bg-lobster-600 px-2 text-xs font-semibold text-white transition hover:bg-lobster-700 disabled:opacity-50"
              onClick={applyBatchMultiplier}
              disabled={modelGroups.length === 0}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t('admin.upstream.accountGroup.prices.tab.applyAll')}
            </button>
          </div>
          {overrideCount > 0 ? (
            <button
              type="button"
              className="h-8 shrink-0 rounded-md px-2 text-xs font-medium text-slate-500 transition hover:text-rose-600 dark:text-slate-400"
              onClick={() => onDraftsChange(drafts.filter((draft) => draft.resourceType !== 'model'))}
            >
              {t('admin.upstream.accountGroup.prices.tab.clearAll')}
            </button>
          ) : null}
        </div>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">{t('admin.upstream.accountGroup.prices.tab.loading')}</p>
      ) : loadError ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200">{loadError}</p>
      ) : !restricted ? (
        <p className="rounded-md border border-dashed border-slate-300 px-4 py-8 text-center text-xs text-slate-500 dark:border-white/15">
          {t('admin.upstream.accountGroup.prices.tab.noScope')}
        </p>
      ) : filteredGroups.length === 0 ? (
        <p className="rounded-md border border-dashed border-slate-300 px-4 py-8 text-center text-xs text-slate-500 dark:border-white/15">
          {query.trim() !== '' ? t('admin.upstream.accountGroup.prices.tab.searchEmpty') : t('admin.upstream.accountGroup.prices.tab.empty')}
        </p>
      ) : (
        <div className="grid gap-3">
          {filteredGroups.map((group) => (
            <div key={group.catalogKey} className="overflow-hidden rounded-lg border border-slate-200 dark:border-white/10">
              <div className="flex items-center justify-between gap-2 bg-slate-50 px-3 py-2 dark:bg-white/[0.04]">
                <div className="min-w-0">
                  <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">{group.label}</span>
                  <span className="block font-mono text-[10px] text-slate-400">{group.catalogKey}</span>
                </div>
                <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 shadow-sm dark:bg-white/10 dark:text-slate-300">
                  {group.vendorCode} · {group.currencyCode}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="bg-white text-[10px] uppercase text-slate-400 dark:bg-transparent">
                    <tr>
                      <th className="px-3 py-1.5">{t('admin.upstream.accountGroup.prices.tab.meter')}</th>
                      <th className="px-3 py-1.5 text-right">{t('admin.upstream.accountGroup.prices.tab.official')}</th>
                      <th className="px-3 py-1.5 text-right">{t('admin.upstream.accountGroup.prices.tab.peak')}</th>
                      <th className="px-3 py-1.5 text-right">{t('admin.upstream.accountGroup.prices.tab.offPeak')}</th>
                      <th className="px-3 py-1.5 text-right">{t('admin.upstream.accountGroup.prices.tab.sale')}</th>
                      <th className="px-3 py-1.5">{t('admin.upstream.accountGroup.prices.tab.mode')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {group.rows.map((row) => {
                      const draft = findDraft(row);
                      const sale = saleUnitPrice(row, draft, saleMultiplier);
                      return (
                        <tr key={row.key} className="align-top text-slate-700 hover:bg-slate-50/70 dark:text-slate-200 dark:hover:bg-white/[0.03]">
                          <td className="px-3 py-2">
                            <span className="block font-medium text-slate-800 dark:text-slate-100">{row.meterLabel}</span>
                            <span className="block text-[10px] text-slate-400">
                              {row.regionCode} · {row.meterCode} · {t('admin.upstream.accountGroup.billingTest.unitHint', { size: formatBillingAmount(row.unitSize), unit: row.unitCode })}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right font-mono">{row.standard ? formatBillingAmount(row.standard) : '—'}</td>
                          <td className="px-3 py-2 text-right font-mono text-amber-600 dark:text-amber-300">{row.peak ? formatBillingAmount(row.peak) : '—'}</td>
                          <td className="px-3 py-2 text-right font-mono text-emerald-600 dark:text-emerald-300">{row.offPeak ? formatBillingAmount(row.offPeak) : '—'}</td>
                          <td className="px-3 py-2 text-right">
                            <span className="block font-mono font-bold text-lobster-600 dark:text-lobster-300">{sale ? formatBillingAmount(sale) : '—'}</span>
                            <span className="block text-[10px] text-slate-400">{row.currencyCode}</span>
                            <span className="block text-[10px] text-slate-400">
                              {t('admin.upstream.accountGroup.prices.policy.saleWindowHint', {
                                peak: formatBillingAmount(policy.peakMultiplier),
                                offPeak: formatBillingAmount(policy.offPeakMultiplier),
                              })}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap items-center gap-1">
                              <select
                                aria-label={t('admin.upstream.accountGroup.prices.tab.mode')}
                                className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] text-slate-700 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                                value={draft?.priceMode ?? 'inherit'}
                                onChange={(event) => setRowMode(row, event.currentTarget.value as GroupPriceMode | 'inherit')}
                              >
                                <option value="inherit">{t('admin.upstream.accountGroup.prices.tab.modeInherit')}</option>
                                {GROUP_PRICE_MODES.map((mode) => (
                                  <option key={mode} value={mode}>{t(`admin.upstream.accountGroup.prices.priceMode.${mode}`, mode)}</option>
                                ))}
                              </select>
                              {draft?.priceMode === 'multiplier' ? (
                                <>
                                  <input
                                    aria-label={t('admin.upstream.accountGroup.prices.fields.multiplier')}
                                    value={draft.multiplier}
                                    inputMode="decimal"
                                    className="h-7 w-16 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] text-slate-900 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                                    onChange={(event) => upsertDraft(row, { multiplier: event.currentTarget.value })}
                                  />
                                  {['0.5', '0.8', '1', '1.2'].map((value) => (
                                    <button
                                      key={value}
                                      type="button"
                                      className="rounded px-1 py-0.5 text-[10px] font-medium text-slate-400 hover:bg-slate-100 hover:text-lobster-600 dark:hover:bg-white/10"
                                      onClick={() => upsertDraft(row, { multiplier: value })}
                                    >
                                      ×{value}
                                    </button>
                                  ))}
                                </>
                              ) : null}
                              {draft?.priceMode === 'markup' ? (
                                <input
                                  aria-label={t('admin.upstream.accountGroup.prices.fields.markupAmount')}
                                  value={draft.markupAmount}
                                  inputMode="decimal"
                                  className="h-7 w-16 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] text-slate-900 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                                  onChange={(event) => upsertDraft(row, { markupAmount: event.currentTarget.value })}
                                />
                              ) : null}
                              {draft?.priceMode === 'unit_price' ? (
                                <input
                                  aria-label={t('admin.upstream.accountGroup.prices.fields.unitPrice')}
                                  value={draft.unitPriceOverride}
                                  inputMode="decimal"
                                  className="h-7 w-20 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] text-slate-900 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                                  onChange={(event) => upsertDraft(row, { unitPriceOverride: event.currentTarget.value })}
                                />
                              ) : null}
                              {draft?.priceMode === 'free' ? (
                                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                                  {t('admin.upstream.accountGroup.prices.priceMode.free')}
                                </span>
                              ) : null}
                              {!draft ? (
                                <span className="text-[10px] text-slate-400">
                                  {t('admin.upstream.accountGroup.prices.tab.inheritHint', { multiplier: formatBillingAmount(saleMultiplier || '1') })}
                                </span>
                              ) : null}
                              {draft ? (
                                <button
                                  type="button"
                                  aria-pressed={Boolean(draft.billingSchedule)}
                                  title={t('admin.upstream.accountGroup.prices.rowSchedule.title')}
                                  aria-label={t('admin.upstream.accountGroup.prices.rowSchedule.title')}
                                  className={`inline-flex h-6 items-center gap-0.5 rounded px-1.5 text-[10px] font-medium transition ${draft.billingSchedule
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'
                                    : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10'}`}
                                  onClick={() => toggleRowSchedule(row, draft.billingSchedule)}
                                >
                                  <Globe2 className="h-3 w-3" />
                                  {draft.billingSchedule
                                    ? t('admin.upstream.accountGroup.prices.rowSchedule.badgeOwn')
                                    : t('admin.upstream.accountGroup.prices.rowSchedule.badgeGroup')}
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        {t('admin.upstream.accountGroup.prices.tab.saveHint')}
      </p>
    </div>
  );
}

/**
 * 把支持范围里的 vendor/model 展开成「模型 → 计量」价格行。
 *
 * 只声明 vendor 的条目会列出该 vendor 在官方价目里的全部模型（可用搜索缩小）；
 * 未声明供应范围时返回空，由 UI 引导先去「支持模型」选择。
 */
function buildModelGroups(
  entries: UpstreamAccountGroupModelListEntry[],
  vendors: string[],
  officialRates: OfficialPricingRateItem[],
): ModelGroup[] {
  const wantedVendors = new Set(vendors.map((vendor) => vendor.trim().toLowerCase()).filter(Boolean));
  const wantedModels = new Map<string, Set<string>>();
  for (const entry of entries) {
    const vendor = entry.vendorCode.trim().toLowerCase();
    if (!vendor) continue;
    if (entry.models.length > 0) {
      const set = wantedModels.get(vendor) ?? new Set<string>();
      for (const model of entry.models) set.add(model.trim().toLowerCase());
      wantedModels.set(vendor, set);
    } else {
      wantedVendors.add(vendor);
    }
  }
  const groups = new Map<string, ModelGroup>();
  if (wantedVendors.size === 0 && wantedModels.size === 0) return [];
  for (const rate of officialRates) {
    const catalogKey = (rate.catalogKey ?? '').trim();
    if (!catalogKey) continue;
    const vendor = rate.vendorCode.trim().toLowerCase();
    const modelName = rate.resourceCode?.trim() || catalogKey.split('/').pop() || '';
    const bareKey = (catalogKey.split('/').pop() ?? '').toLowerCase();
    const models = wantedModels.get(vendor);
    // 该 vendor 声明了具体模型清单：只保留清单内模型；否则只有整厂商声明才保留。
    if (models) {
      const listed = models.has(modelName.toLowerCase())
        || models.has(bareKey)
        || models.has(catalogKey.toLowerCase());
      if (!listed) continue;
    } else if (!wantedVendors.has(vendor)) {
      continue;
    }
    const groupKey = catalogKey.toUpperCase();
    const group = groups.get(groupKey) ?? {
      catalogKey,
      label: rate.productDisplayName?.trim() || modelName || catalogKey,
      vendorCode: rate.vendorCode,
      currencyCode: rate.currencyCode,
      rows: [],
    };
    const rowKey = `${groupKey}::${rate.meterCode.toUpperCase()}::${rate.regionCode.toUpperCase()}`;
    let row = group.rows.find((candidate) => candidate.key === rowKey);
    if (!row) {
      row = {
        key: rowKey,
        catalogKey,
        label: group.label,
        vendorCode: rate.vendorCode,
        operationCode: rate.operationCode ?? '',
        meterCode: rate.meterCode,
        meterLabel: rate.meterDisplayName || rate.meterCode,
        regionCode: rate.regionCode,
        unitCode: rate.unitCode,
        unitSize: rate.unitSize,
        currencyCode: rate.currencyCode,
        standard: '',
        peak: '',
        offPeak: '',
      };
      group.rows.push(row);
    }
    const variant = classifyOfficialRateVariant(rate);
    if (variant === 'standard') row.standard = rate.unitPrice;
    else if (variant === 'peak') row.peak = rate.unitPrice;
    else if (variant === 'off_peak') row.offPeak = rate.unitPrice;
    groups.set(groupKey, group);
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      rows: group.rows.sort((left, right) => left.meterCode.localeCompare(right.meterCode) || left.regionCode.localeCompare(right.regionCode)),
    }))
    .sort((left, right) => left.label.localeCompare(right.label));
}

/** 官方基准价 + 分组覆盖/倍率 → 最终售价（不含峰谷倍率，峰谷在试算里叠加）。 */
function saleUnitPrice(row: ModelRateRow, draft: GroupPriceDraft | undefined, saleMultiplier: string): string {
  const base = row.standard || row.peak || row.offPeak;
  if (!base) return '';
  try {
    const override = draft
      ? {
        priceMode: draft.priceMode as BillingOverrideMode,
        multiplier: draft.multiplier,
        markupAmount: draft.markupAmount,
        unitPriceOverride: draft.unitPriceOverride,
      }
      : null;
    const quote = calculateBillingQuote({
      baseUnitPrice: base,
      unitSize: '1',
      quantity: '1',
      currencyCode: row.currencyCode,
      groupSaleMultiplier: saleMultiplier || '1',
      override,
      policy: { ...defaultBillingPolicy(), mode: 'uniform_peak', peakMultiplier: '1' },
      occurredAt: new Date(),
    });
    return quote.finalUnitPrice;
  } catch {
    return '';
  }
}
