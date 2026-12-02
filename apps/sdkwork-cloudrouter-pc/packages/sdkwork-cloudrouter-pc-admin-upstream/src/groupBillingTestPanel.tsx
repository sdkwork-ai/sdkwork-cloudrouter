import { useEffect, useMemo, useState } from 'react';
import { Calculator, Clock3, Loader2, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  UpstreamAccountGroup,
  UpstreamAccountGroupResourcePrice,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import {
  listOfficialPricingRates,
  fetchTokenBankPointsSettings,
  resolvePricingPriceSetting,
  upstreamService,
  type OfficialPricingRateItem,
} from './upstreamService';
import { convertCashToPoints, type TokenBankPointsSettings } from './tokenBankPoints';
import { formatTokenBankPoints } from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  buildOfficialModelOptions,
  classifyOfficialRateVariant,
  groupPriceMatches,
  selectOfficialRate,
} from './officialPricing';
import {
  billingPolicyWindowSummary,
  calculateBillingQuote,
  compareBillingScenarios,
  formatBillingAmount,
  normalizeBillingPolicy,
  resolveBillingWindow,
  type BillingOverrideMode,
  type BillingPolicy,
  type BillingQuote,
} from './billingPolicy';
import { errorMessageI18n, InlineError, SidePanel, inputClass, secondaryButtonClass } from './components';

const OFFICIAL_PAGE_SIZE = 200;

type PriceSource = 'official_reference' | 'rule_override' | 'rule_multiplier_markup';

interface ResolvedBasePrice {
  unitPrice: string;
  currencyCode: string;
  source: PriceSource;
}

/**
 * 分组计费测试。
 *
 * 价格从真实的官方价目与定价计划解析（`priceSettings.retrieve`，与运行时使用同一
 * 套规则选择器），峰谷倍率由本弹窗即时配置，便于运营在保存策略前先验证口径差异。
 * 「运行中的模型」价格预览也放在这里：一次选择即可看到基础价 → 分组定价 → 峰谷倍率
 * → 总价的完整拆解。
 */
export function GroupBillingTestPanel({ group, onClose }: { group: UpstreamAccountGroup; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const savedPolicy = useMemo(
    () => normalizeBillingPolicy((group as UpstreamAccountGroup & { billingPolicy?: BillingPolicy | null }).billingPolicy),
    [group],
  );
  const [rates, setRates] = useState<OfficialPricingRateItem[]>([]);
  const [prices, setPrices] = useState<UpstreamAccountGroupResourcePrice[]>([]);
  const [pointsSettings, setPointsSettings] = useState<TokenBankPointsSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [modelKey, setModelKey] = useState('');
  const [meterKey, setMeterKey] = useState('');
  const [occurredAt, setOccurredAt] = useState<Date>(() => new Date());
  const [quantity, setQuantity] = useState('1000000');
  const [mode, setMode] = useState<BillingPolicy['mode']>(savedPolicy.mode);
  const [peakMultiplier, setPeakMultiplier] = useState(savedPolicy.peakMultiplier);
  const [offPeakMultiplier, setOffPeakMultiplier] = useState(savedPolicy.offPeakMultiplier);

  const [resolvedByCode, setResolvedByCode] = useState<Record<string, ResolvedBasePrice>>({});
  const [resolving, setResolving] = useState(false);
  const [resolveNote, setResolveNote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void Promise.all([
      listOfficialPricingRates({ page: 1, pageSize: OFFICIAL_PAGE_SIZE }),
      upstreamService.accountGroups.listPrices(group.id),
      fetchTokenBankPointsSettings().catch(() => null),
    ])
      .then(([catalog, groupPrices, points]) => {
        if (cancelled) return;
        setRates(catalog.items);
        setPrices(groupPrices);
        setPointsSettings(points);
      })
      .catch((cause) => {
        if (!cancelled) setLoadError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [group.id, refreshKey, t]);

  const modelOptions = useMemo(
    () => buildOfficialModelOptions(rates, group.supportedVendors ?? []),
    [group.supportedVendors, rates],
  );

  const selectedModel = modelOptions.find((option) => option.catalogKey === modelKey) ?? modelOptions[0];

  const meterOptions = selectedModel?.meters ?? [];
  const selectedMeter = meterOptions.find((option) => `${option.meterCode}::${option.regionCode}` === meterKey) ?? meterOptions[0];

  useEffect(() => {
    if (modelOptions.length === 0) return;
    if (!modelOptions.some((option) => option.catalogKey === modelKey)) {
      setModelKey(modelOptions[0].catalogKey);
    }
  }, [modelKey, modelOptions]);

  useEffect(() => {
    if (!selectedMeter) return;
    const key = `${selectedMeter.meterCode}::${selectedMeter.regionCode}`;
    if (key !== meterKey) setMeterKey(key);
    setQuantity(selectedMeter.unitSize || '1');
  }, [meterKey, selectedMeter]);

  const timeWindowPolicy = useMemo<BillingPolicy>(
    () => ({ ...savedPolicy, mode: 'time_window', peakMultiplier, offPeakMultiplier }),
    [offPeakMultiplier, peakMultiplier, savedPolicy],
  );

  const policy = useMemo<BillingPolicy>(() => ({ ...timeWindowPolicy, mode }), [mode, timeWindowPolicy]);

  const window = useMemo(() => resolveBillingWindow(policy, occurredAt), [occurredAt, policy]);

  // 选择官方费率：统一高峰取峰时价，峰谷自由按当前命中时段取价。
  const peakRate = useMemo(() => {
    if (!selectedModel || !selectedMeter) return null;
    return selectOfficialRate(rates, selectedModel.catalogKey, selectedMeter.meterCode, selectedMeter.regionCode, 'peak');
  }, [rates, selectedMeter, selectedModel]);

  const offPeakRate = useMemo(() => {
    if (!selectedModel || !selectedMeter) return null;
    return selectOfficialRate(rates, selectedModel.catalogKey, selectedMeter.meterCode, selectedMeter.regionCode, 'off_peak');
  }, [rates, selectedMeter, selectedModel]);

  const selectedRate = useMemo(() => {
    if (!selectedModel || !selectedMeter) return null;
    return selectOfficialRate(
      rates,
      selectedModel.catalogKey,
      selectedMeter.meterCode,
      selectedMeter.regionCode,
      window.window,
    );
  }, [rates, selectedMeter, selectedModel, window.window]);

  // 同时解析峰时与谷时官方费率的生效价：两种口径对比需要各自锚定正确的基准价，
  // 否则「统一高峰」会错误地拿谷时基准价去乘高峰倍率。
  useEffect(() => {
    const targets = [...new Map([peakRate, offPeakRate]
      .filter((rate): rate is OfficialPricingRateItem => rate !== null)
      .map((rate) => [rate.rateCode, rate])).values()];
    if (targets.length === 0) {
      setResolvedByCode({});
      return undefined;
    }
    let cancelled = false;
    let failed = false;
    setResolving(true);
    setResolveNote(null);
    void Promise.all(targets.map(async (rate) => {
      try {
        const resolution = await resolvePricingPriceSetting({
          officialRateCode: rate.rateCode,
          regionCode: rate.regionCode,
          occurredAt: occurredAt.toISOString(),
        });
        return [rate.rateCode, {
          unitPrice: resolution.resolvedUnitPrice,
          currencyCode: resolution.currencyCode || rate.currencyCode,
          source: (resolution.source as PriceSource) ?? 'official_reference',
        }] as const;
      } catch {
        failed = true;
        return [rate.rateCode, {
          unitPrice: rate.unitPrice,
          currencyCode: rate.currencyCode,
          source: 'official_reference' as PriceSource,
        }] as const;
      }
    }))
      .then((entries) => {
        if (cancelled) return;
        setResolvedByCode(Object.fromEntries(entries));
        if (failed) setResolveNote(t('admin.upstream.accountGroup.billingTest.resolveFallback'));
      })
      .catch(() => {
        if (!cancelled) setResolveNote(t('admin.upstream.accountGroup.billingTest.resolveFallback'));
      })
      .finally(() => {
        if (!cancelled) setResolving(false);
      });
    return () => {
      cancelled = true;
    };
  }, [occurredAt, offPeakRate, peakRate, t]);

  const selectedResolved = selectedRate ? resolvedByCode[selectedRate.rateCode] : undefined;
  const selectedBasePrice = selectedResolved?.unitPrice ?? selectedRate?.unitPrice ?? '';
  const peakBasePrice = (peakRate ? resolvedByCode[peakRate.rateCode]?.unitPrice ?? peakRate.unitPrice : '') || selectedBasePrice;

  const matchedGroupPrice = useMemo(() => {
    if (!selectedModel || !selectedMeter) return null;
    return prices.find((price) => groupPriceMatches(price, {
      catalogKey: selectedModel.catalogKey,
      meterCode: selectedMeter.meterCode,
      regionCode: selectedMeter.regionCode,
      operationCode: selectedRate?.operationCode ?? '',
    })) ?? null;
  }, [prices, selectedMeter, selectedModel, selectedRate?.operationCode]);

  const override = useMemo(() => (matchedGroupPrice ? toOverride(matchedGroupPrice) : null), [matchedGroupPrice]);

  const quote = useMemo<BillingQuote | { error: string } | null>(() => {
    if (!selectedBasePrice || !selectedMeter) return null;
    try {
      return calculateBillingQuote({
        baseUnitPrice: selectedBasePrice,
        unitSize: selectedMeter.unitSize,
        quantity,
        currencyCode: selectedResolved?.currencyCode ?? selectedMeter.currencyCode,
        groupSaleMultiplier: group.saleMultiplier ?? '1',
        override,
        policy,
        occurredAt,
      });
    } catch (cause) {
      return { error: cause instanceof Error ? cause.message : String(cause) };
    }
  }, [group.saleMultiplier, occurredAt, override, policy, quantity, selectedBasePrice, selectedMeter, selectedResolved?.currencyCode]);

  const comparison = useMemo(() => {
    if (!selectedBasePrice || !selectedMeter) return [];
    try {
      return compareBillingScenarios({
        baseUnitPrice: selectedBasePrice,
        uniformBaseUnitPrice: peakBasePrice,
        windowBaseUnitPrice: selectedBasePrice,
        unitSize: selectedMeter.unitSize,
        quantity,
        currencyCode: selectedResolved?.currencyCode ?? selectedMeter.currencyCode,
        groupSaleMultiplier: group.saleMultiplier ?? '1',
        override,
        policy,
        occurredAt,
      });
    } catch {
      return [];
    }
  }, [group.saleMultiplier, occurredAt, override, peakBasePrice, policy, quantity, selectedBasePrice, selectedMeter, selectedResolved?.currencyCode]);

  const currency = selectedResolved?.currencyCode ?? selectedRate?.currencyCode ?? selectedMeter?.currencyCode ?? 'CNY';
  const quoteError = quote && 'error' in quote ? quote.error : null;
  const validQuote = quote && !('error' in quote) ? quote : null;
  const pointsConversion = useMemo(
    () => (validQuote ? convertCashToPoints(validQuote.total, pointsSettings, currency) : null),
    [currency, pointsSettings, validQuote],
  );

  const applyNow = () => setOccurredAt(new Date());
  const applyExample = (target: 'peak' | 'off_peak') => {
    const candidate = findWindowExample(timeWindowPolicy, target, new Date());
    if (candidate) setOccurredAt(candidate);
  };

  const isHoliday = window.holiday;
  const variant = selectedRate ? classifyOfficialRateVariant(selectedRate) : null;
  const rateVariantKey = variant === 'peak' ? 'peak' : variant === 'off_peak' ? 'offPeak' : variant === 'standard' ? 'standard' : 'other';

  return (
    <SidePanel
      title={t('admin.upstream.accountGroup.billingTest.title')}
      subtitle={t('admin.upstream.accountGroup.billingTest.description')}
      onClose={onClose}
      widthClass="max-w-6xl"
      action={(
        <button type="button" className={secondaryButtonClass} onClick={() => setRefreshKey((key) => key + 1)} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          {t('common.actions.refresh')}
        </button>
      )}
      footer={(
        <button type="button" className={secondaryButtonClass} onClick={onClose}>{t('common.actions.close')}</button>
      )}
    >
      <div className="grid gap-4">
        <InlineError message={loadError} />
        {loading ? (
          <p className="flex items-center gap-2 py-10 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />{t('admin.upstream.accountGroup.billingTest.loading')}</p>
        ) : modelOptions.length === 0 ? (
          <p className="rounded-md border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500 dark:border-white/15">
            {t('admin.upstream.accountGroup.billingTest.empty')}
          </p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="grid content-start gap-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
              <label className="grid gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>{t('admin.upstream.accountGroup.billingTest.model')}</span>
                <select className={inputClass} value={selectedModel?.catalogKey ?? ''} onChange={(event) => setModelKey(event.currentTarget.value)}>
                  {modelOptions.map((option) => <option key={option.catalogKey} value={option.catalogKey}>{option.label} ({option.catalogKey})</option>)}
                </select>
              </label>

              <label className="grid gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>{t('admin.upstream.accountGroup.billingTest.meter')}</span>
                <select className={inputClass} value={selectedMeter ? `${selectedMeter.meterCode}::${selectedMeter.regionCode}` : ''} onChange={(event) => setMeterKey(event.currentTarget.value)}>
                  {meterOptions.map((option) => (
                    <option key={`${option.meterCode}::${option.regionCode}`} value={`${option.meterCode}::${option.regionCode}`}>
                      {option.meterDisplayName} · {option.regionCode} · {t('admin.upstream.accountGroup.billingTest.unitHint', { size: formatBillingAmount(option.unitSize), unit: option.unitCode })}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>{t('admin.upstream.accountGroup.billingTest.time')}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="datetime-local"
                    className={`${inputClass} min-w-0 flex-1`}
                    value={toLocalInput(occurredAt)}
                    onChange={(event) => setOccurredAt(fromLocalInput(event.currentTarget.value))}
                  />
                  <button type="button" className={secondaryButtonClass} onClick={applyNow}>{t('admin.upstream.accountGroup.billingTest.now')}</button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" className={secondaryButtonClass} onClick={() => applyExample('peak')}>{t('admin.upstream.accountGroup.billingTest.examplePeak')}</button>
                  <button type="button" className={secondaryButtonClass} onClick={() => applyExample('off_peak')}>{t('admin.upstream.accountGroup.billingTest.exampleOffPeak')}</button>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    <Clock3 className="h-3 w-3" />
                    {t(`admin.upstream.accountGroup.billingTest.window.${window.window}`)}
                    {isHoliday ? ` · ${t('admin.upstream.accountGroup.billingTest.holidayTag')}` : ''}
                  </span>
                </div>
              </div>

              <label className="grid gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>{t('admin.upstream.accountGroup.billingTest.quantity')}</span>
                <input className={inputClass} value={quantity} inputMode="decimal" onChange={(event) => setQuantity(event.currentTarget.value)} />
              </label>

              <div className="grid gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>{t('admin.upstream.accountGroup.billingTest.mode')}</span>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label={t('admin.upstream.accountGroup.billingTest.mode')}>
                  {(['uniform_peak', 'time_window'] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={mode === value}
                      className={`rounded-md border px-2.5 py-2 text-xs font-semibold transition ${mode === value ? 'border-lobster-500 bg-lobster-50 text-lobster-700 dark:bg-lobster-500/10 dark:text-lobster-300' : 'border-slate-200 text-slate-600 hover:border-lobster-300 dark:border-white/10 dark:text-slate-300'}`}
                      onClick={() => setMode(value)}
                    >
                      {t(`admin.upstream.accountGroup.billingTest.mode.${value === 'uniform_peak' ? 'uniform' : 'window'}`)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <span>{t('admin.upstream.accountGroup.billingTest.peakMultiplier')}</span>
                  <input className={inputClass} value={peakMultiplier} inputMode="decimal" onChange={(event) => setPeakMultiplier(event.currentTarget.value)} />
                </label>
                <label className="grid gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <span>{t('admin.upstream.accountGroup.billingTest.offPeakMultiplier')}</span>
                  <input className={inputClass} value={offPeakMultiplier} inputMode="decimal" onChange={(event) => setOffPeakMultiplier(event.currentTarget.value)} />
                </label>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t('admin.upstream.accountGroup.billingTest.scheduleFromGroup', { windows: billingPolicyWindowSummary(savedPolicy) })}
              </p>
            </div>

            <div className="grid content-start gap-3">
              <div className="rounded-lg border border-slate-200 dark:border-white/10">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-white/10">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100"><Calculator className="h-3.5 w-3.5" />{t('admin.upstream.accountGroup.billingTest.breakdown')}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    {t(`admin.upstream.accountGroup.billingTest.rateVariant.${rateVariantKey}`)}
                  </span>
                </div>
                <div className="grid gap-2 p-3 text-xs">
                  {resolving ? (
                    <p className="flex items-center gap-2 py-4 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />{t('admin.upstream.accountGroup.billingTest.resolving')}</p>
                  ) : quoteError ? (
                    <InlineError message={quoteError} />
                  ) : validQuote ? (
                    <>
                      <Row label={t('admin.upstream.accountGroup.billingTest.basePrice')} value={money(validQuote.baseUnitPrice, currency)} hint={t('admin.upstream.accountGroup.billingTest.sourceValue', { source: t(`admin.upstream.accountGroup.billingTest.source.${sourceKey(selectedResolved?.source)}`) })} />
                      <Row
                        label={t('admin.upstream.accountGroup.billingTest.groupAdjust')}
                        value={money(validQuote.groupUnitPrice, currency)}
                        hint={validQuote.overrideMode === 'sale_multiplier'
                          ? t('admin.upstream.accountGroup.billingTest.overrideInherit', { multiplier: formatBillingAmount(group.saleMultiplier ?? '1') })
                          : t('admin.upstream.accountGroup.billingTest.overrideGroupPrice', { mode: t(`admin.upstream.accountGroup.billingTest.overrideMode.${validQuote.overrideMode}`) })}
                      />
                      <Row
                        label={t('admin.upstream.accountGroup.billingTest.windowAdjust')}
                        value={`${t(`admin.upstream.accountGroup.billingTest.window.${validQuote.window.window}`)} · ×${formatBillingAmount(validQuote.window.multiplier)}`}
                        hint={validQuote.window.matchedWindowCode ?? (mode === 'uniform_peak' ? t('admin.upstream.accountGroup.billingTest.uniformHint') : undefined)}
                      />
                      <Row
                        label={t('admin.upstream.accountGroup.billingTest.points')}
                        value={pointsConversion
                          ? t('admin.upstream.accountGroup.billingTest.pointsValue', { points: formatTokenBankPoints(pointsConversion.microPoints, i18n.language) })
                          : pointsSettings
                            ? t('admin.upstream.accountGroup.billingTest.pointsUnavailable')
                            : t('admin.upstream.accountGroup.billingTest.pointsUnconfigured')}
                        hint={pointsConversion
                          ? t('admin.upstream.accountGroup.billingTest.pointsRateHint', { currency, points: formatBillingAmount(pointsConversion.ratePerUnit) })
                          : undefined}
                      />
                      <div className="mt-1 grid grid-cols-2 gap-2 border-t border-slate-200 pt-2 dark:border-white/10">
                        <div>
                          <div className="text-[10px] uppercase tracking-wide text-slate-400">{t('admin.upstream.accountGroup.billingTest.finalUnit')}</div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white">{money(validQuote.finalUnitPrice, currency)}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] uppercase tracking-wide text-slate-400">{t('admin.upstream.accountGroup.billingTest.total')}</div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-lobster-600 dark:text-lobster-300">{money(validQuote.total, currency)}</div>
                          {pointsConversion ? (
                            <div className="mt-0.5 font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                              ≈ {formatTokenBankPoints(pointsConversion.microPoints, i18n.language)} {t('admin.upstream.accountGroup.billingTest.pointsShort')}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="py-4 text-center text-slate-400">{t('admin.upstream.accountGroup.billingTest.selectHint')}</p>
                  )}
                  {resolveNote ? <p className="text-[11px] text-amber-600 dark:text-amber-300">{resolveNote}</p> : null}
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-white/10">
                <div className="border-b border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 dark:border-white/10 dark:text-slate-100">
                  {t('admin.upstream.accountGroup.billingTest.comparison')}
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 dark:bg-white/5 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2">{t('admin.upstream.accountGroup.billingTest.mode')}</th>
                      <th className="px-3 py-2">{t('admin.upstream.accountGroup.billingTest.windowAdjust')}</th>
                      <th className="px-3 py-2 text-right">{t('admin.upstream.accountGroup.billingTest.finalUnit')}</th>
                      <th className="px-3 py-2 text-right">{t('admin.upstream.accountGroup.billingTest.total')}</th>
                      <th className="px-3 py-2 text-right">{t('admin.upstream.accountGroup.billingTest.pointsShort')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {comparison.map((row) => {
                      const rowPoints = convertCashToPoints(row.total, pointsSettings, currency);
                      return (
                        <tr key={row.key} className={row.key === 'time_window' ? 'bg-lobster-50/40 dark:bg-lobster-500/5' : ''}>
                          <td className="px-3 py-2 font-medium text-slate-700 dark:text-slate-200">{t(`admin.upstream.accountGroup.billingTest.mode.${row.key === 'uniform_peak' ? 'uniform' : 'window'}`)}</td>
                          <td className="px-3 py-2 text-slate-500">{t(`admin.upstream.accountGroup.billingTest.window.${row.window}`)} · ×{formatBillingAmount(row.multiplier)}</td>
                          <td className="px-3 py-2 text-right font-mono">{money(row.unitPrice, currency)}</td>
                          <td className="px-3 py-2 text-right font-mono font-semibold">{money(row.total, currency)}</td>
                          <td className="px-3 py-2 text-right font-mono text-indigo-600 dark:text-indigo-300">
                            {rowPoints ? formatTokenBankPoints(rowPoints.microPoints, i18n.language) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t('admin.upstream.accountGroup.billingTest.note')}
              </p>
            </div>
          </div>
        )}
      </div>
    </SidePanel>
  );
}

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-slate-500 dark:text-slate-400">{label}</span>
      <span className="text-right">
        <span className="block font-mono font-semibold text-slate-800 dark:text-slate-100">{value}</span>
        {hint ? <span className="block text-[10px] text-slate-400">{hint}</span> : null}
      </span>
    </div>
  );
}

function money(value: string, currency: string): string {
  return `${formatBillingAmount(value)} ${currency}`;
}

function sourceKey(source: PriceSource | undefined): 'official' | 'ruleOverride' | 'ruleMultiplier' {
  if (source === 'rule_override') return 'ruleOverride';
  if (source === 'rule_multiplier_markup') return 'ruleMultiplier';
  return 'official';
}

const OVERRIDE_MODES: BillingOverrideMode[] = ['multiplier', 'markup', 'unit_price', 'free'];

function toOverride(price: UpstreamAccountGroupResourcePrice): {
  priceMode: BillingOverrideMode;
  multiplier?: string | null;
  markupAmount?: string | null;
  unitPriceOverride?: string | null;
} {
  return {
    priceMode: OVERRIDE_MODES.includes(price.priceMode as BillingOverrideMode) ? price.priceMode as BillingOverrideMode : 'multiplier',
    multiplier: price.multiplier,
    markupAmount: price.markupAmount,
    unitPriceOverride: price.unitPriceOverride,
  };
}

function toLocalInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromLocalInput(value: string): Date {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

/** 从当前时刻向后找第一段目标时段；找不到时保持当前时刻。 */
function findWindowExample(policy: BillingPolicy, target: 'peak' | 'off_peak', from: Date): Date | null {
  const start = new Date(from.getTime());
  start.setSeconds(0, 0);
  start.setMinutes(0);
  for (let index = 0; index < 24 * 10; index += 1) {
    const candidate = new Date(start.getTime() + index * 3_600_000);
    if (resolveBillingWindow(policy, candidate).window === target) return candidate;
  }
  return null;
}
