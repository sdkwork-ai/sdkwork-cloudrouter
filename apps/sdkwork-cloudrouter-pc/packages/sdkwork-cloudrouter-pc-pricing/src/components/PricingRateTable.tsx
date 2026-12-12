import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { humanizeCode, pricingMeterDisplayName, regionDisplayName, vendorDisplayName } from '../catalog/dataNames';
import { groupRatesByModel, type ModelGroup } from '../types/compare';
import type { OfficialPricingFormula, OfficialPricingRate } from '../types/pricing';
import {
  pricingGroupMultiplier,
  type PricingGroupOption,
} from '../types/pricingGroup';
import { multiplyPriceByMultiplier } from '../types/pricingPrice';
import {
  formatPricingScheduleLines,
  pricingRateIsActiveAt,
  pricingRateVariantKey,
  pricingRateVariantLabelKey,
  type PricingRateVariantKey,
} from '../types/pricingVariant';

interface PricingRateTableProps {
  items: readonly OfficialPricingRate[];
  selectedKeys: ReadonlySet<string>;
  onToggleSelection: (rate: OfficialPricingRate) => void;
  /**
   * 每个模型行实际被支持的账号分组（已按各分组声明的支持范围过滤并按倍率
   * 排序；无分组支持的模型不在 map 中或为空数组，只渲染官方价格卡片）。
   * 由页面用供应范围索引一次算齐，表格只做 O(1) 查表，不再逐行重扫全部分组。
   */
  groupsByModel: ReadonlyMap<string, readonly PricingGroupOption[]>;
}

/**
 * 价格列表：**一行一个模型**，行内横向排列价格卡片。
 * 第一列固定是官方分组（默认分组，×1.0 官方价），其后每个实际支持该模型的
 * 账号分组一列，价格按该分组的销售倍率折算为真实销售价；
 * 分组列按倍率从低到高排序。
 */
export function PricingRateTable({ items, selectedKeys, onToggleSelection, groupsByModel }: PricingRateTableProps) {
  const { i18n } = useTranslation();
  const models = useMemo(() => groupRatesByModel(items), [items]);

  return (
    <div className="space-y-4" data-testid="pricing-model-rows">
      {models.map((model) => (
        <ModelPriceRow
          key={model.key}
          group={model}
          language={i18n.language}
          servingGroups={groupsByModel.get(model.key) ?? []}
          selectedKeys={selectedKeys}
          onToggleSelection={onToggleSelection}
        />
      ))}
    </div>
  );
}

function ModelPriceRow({
  group,
  language,
  servingGroups,
  selectedKeys,
  onToggleSelection,
}: {
  group: ModelGroup;
  language: string;
  servingGroups: readonly PricingGroupOption[];
  selectedKeys: ReadonlySet<string>;
  onToggleSelection: (rate: OfficialPricingRate) => void;
}) {
  const { t } = useTranslation();
  const rate = group.rates[0];
  const regions = uniqueValues(group.rates, (entry) => entry.regionCode);
  const regionVariantGroups = useMemo(
    () => groupRatesByRegionAndVariant(group.rates),
    [group.rates],
  );
  const attributes = useMemo(
    () => aggregateModelCardAttributes(group.rates),
    [group.rates],
  );
  const hasTiers = group.rates.some((entry) => entry.tiers.length > 0);
  const hasFormula = group.rates.some((entry) => isPricingFormula(entry.formula));
  const presentVariants = useMemo(
    () => [...new Set(group.rates.map((entry) => pricingRateVariantKey(entry)))].filter((variant) => variant !== 'standard'),
    [group.rates],
  );
  const identityLine = [
    ...attributes.catalogKeys.filter((key) => key !== rate.resourceCode),
    ...attributes.productCodes,
  ].join(' · ');
  const selected = selectedKeys.has(group.key);

  return (
    <article
      className={`rounded-xl border bg-white transition-colors dark:bg-[#0d0d0d] ${
        selected
          ? 'border-lobster-400/70 ring-1 ring-lobster-400/30 dark:border-lobster-500/45'
          : 'border-slate-200 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20'
      }`}
    >
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4">
        <div className="flex min-w-0 items-start gap-3">
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggleSelection(rate)}
            aria-label={t('pricing.compare.selectRow', { name: rate.resourceCode })}
            className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-lobster-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lobster-500 dark:border-white/20"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="break-all text-sm font-semibold text-slate-950 dark:text-white">{rate.resourceCode}</h2>
              <span className="inline-flex shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
                {t(`pricing.category.${group.category}`)}
              </span>
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {vendorDisplayName(rate.vendorCode, language)}
              </span>
            </div>
            <p className="mt-1 break-words text-xs text-slate-500 dark:text-slate-400">{rate.productDisplayName}</p>
            {identityLine ? (
              <p className="mt-0.5 break-all font-mono text-[10px] text-slate-400" title={identityLine}>
                {identityLine}
              </p>
            ) : null}
            <div className="mt-1.5 flex flex-wrap gap-1">
              {regions.map((code) => (
                <span
                  key={code}
                  title={code}
                  className="inline-flex rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                >
                  {regionDisplayName(code, language)} · {code}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {attributes.billabilities.map((billability) => (
            <BillabilityBadge key={billability} billability={billability} t={t} />
          ))}
          <span className="text-[11px] tabular-nums text-slate-400">
            {t('pricing.columns.groupCount', { count: servingGroups.length })}
          </span>
        </div>
      </header>

      <div
        className="mt-3 overflow-x-auto px-4 pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lobster-500/40"
        role="group"
        aria-label={rate.resourceCode}
        tabIndex={0}
      >
        <div className="flex min-w-max gap-2.5">
          <PriceColumn
            title={t('pricing.columns.official')}
            subtitle="default"
            multiplier="1"
            regionVariantGroups={regionVariantGroups}
            language={language}
            t={t}
            official
          />
          {servingGroups.map((pricingGroup) => (
            <PriceColumn
              key={pricingGroup.code}
              title={pricingGroup.name}
              subtitle={pricingGroup.code}
              multiplier={pricingGroupMultiplier(pricingGroup)}
              regionVariantGroups={regionVariantGroups}
              language={language}
              t={t}
            />
          ))}
        </div>
      </div>

      <footer className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-100 px-4 py-3 dark:border-white/5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <ModelCapabilities attributes={attributes} t={t} />
          <span className="flex flex-wrap gap-1.5">
            {uniqueValues(group.rates, (entry) => entry.calculationMode).map((mode) => (
              <PolicyBadge key={mode}>{calculationLabel(mode, t)}</PolicyBadge>
            ))}
            {hasTiers ? <PolicyBadge>{t('pricing.policy.tiers')}</PolicyBadge> : null}
            {hasFormula ? <PolicyBadge>{t('pricing.policy.formula')}</PolicyBadge> : null}
            {presentVariants.map((variant) => (
              <PolicyBadge key={variant}>{t(pricingRateVariantLabelKey(variant))}</PolicyBadge>
            ))}
          </span>
        </div>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
          <span>{t('pricing.policy.rateCount', { count: group.rates.length })}</span>
          <span aria-hidden="true">·</span>
          <span>
            {t('pricing.effective', {
              date: attributes.effectiveFroms.map((value) => dateOnly(value)).join(', '),
            })}
          </span>
          {attributes.sourceUrls.map((sourceUrl) => (
            <a
              key={sourceUrl}
              href={sourceUrl}
              target="_blank"
              rel="noreferrer"
              title={t('pricing.source')}
              aria-label={t('pricing.source')}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-lobster-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lobster-500 dark:text-slate-400"
            >
              {t('pricing.source')}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ))}
        </span>
      </footer>
    </article>
  );
}

/**
 * 单个价格列（官方分组或某个账号分组）：同一模型的全部价格按
 * 「区域 → 时段变体（标准/峰时/谷时/批量/时段）→ 计量行」完整列出，
 * 组列的价格 = 官方价 × 该分组销售倍率。
 */
function PriceColumn({
  title,
  subtitle,
  multiplier,
  regionVariantGroups,
  language,
  t,
  official = false,
}: {
  title: string;
  subtitle: string;
  multiplier: string;
  regionVariantGroups: ReadonlyArray<[string, PricingVariantGroup[]]>;
  language: string;
  t: TFunction;
  official?: boolean;
}) {
  const isOfficial = official;
  return (
    <section
      aria-label={title}
      className={`w-60 shrink-0 rounded-lg border p-3 ${
        isOfficial
          ? 'border-lobster-200/80 bg-lobster-50/50 dark:border-lobster-500/25 dark:bg-lobster-500/[0.06]'
          : 'border-slate-200 bg-slate-50/70 dark:border-white/10 dark:bg-white/[0.03]'
      }`}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-xs font-semibold text-slate-900 dark:text-white" title={title}>{title}</h3>
          <p className="truncate font-mono text-[10px] text-slate-400" title={subtitle}>{subtitle}</p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
            isOfficial
              ? 'bg-lobster-500/15 text-lobster-700 dark:text-lobster-300'
              : 'bg-slate-200/70 text-slate-600 dark:bg-white/10 dark:text-slate-300'
          }`}
        >
          ×{formatDecimal(multiplier)}
        </span>
      </header>
      <div className="mt-2 space-y-2.5">
        {regionVariantGroups.map(([regionCode, variantGroups]) => (
          <div key={regionCode}>
            <div
              className="mb-1 flex flex-wrap items-baseline gap-x-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              title={regionCode}
            >
              <span>{regionDisplayName(regionCode, language)}</span>
              <span className="font-mono font-normal normal-case text-slate-400">{regionCode}</span>
            </div>
            <div className="space-y-2">
              {variantGroups.map(({ variant, rates }) => (
                <div key={variant}>
                  <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    <span>{t(pricingRateVariantLabelKey(variant))}</span>
                    {rates.some((entry) => pricingRateIsActiveAt(entry)) ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                        {t('pricing.variant.activeNow', {
                          variant: t(pricingRateVariantLabelKey(variant)),
                          defaultValue: 'Now: {{variant}}',
                        })}
                      </span>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    {rates.map((entry) => (
                      <ColumnPriceLine key={entry.rateCode} entry={entry} multiplier={multiplier} t={t} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ColumnPriceLine({ entry, multiplier, t }: { entry: OfficialPricingRate; multiplier: string; t: TFunction }) {
  const scheduleLines = formatPricingScheduleLines(entry.schedule, t);
  const price = multiplyPriceByMultiplier(entry.unitPrice, multiplier);
  const officialPrice = formatDecimal(entry.unitPrice);
  const discounted = multiplier !== '1';
  const formulaSummary = isPricingFormula(entry.formula) ? formatPricingFormulaSummary(entry.formula) : null;
  const meterName = pricingMeterDisplayName(entry, t);
  const titleParts = [
    `${pricingMeterDisplayName(entry, t)} (${entry.meterCode} · ${entry.operationCode})`,
    ...scheduleLines,
    ...entry.conditions.map((condition) => `${condition.dimensionCode} ${condition.operatorCode} ${String(condition.value)}`),
  ];
  const title = titleParts.filter((part) => part.trim().length > 0).join('\n') || undefined;

  return (
    <div title={title}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-[11px] text-slate-500 dark:text-slate-400" title={meterName}>
          {meterName}
        </span>
        <span className="shrink-0 tabular-nums text-sm font-semibold text-slate-950 dark:text-white">{price}</span>
      </div>
      <div className="flex items-baseline justify-between gap-2 text-[10px] text-slate-400">
        <span className="truncate">
          {entry.operationDisplayName ? `${entry.operationDisplayName} · ` : null}
          {entry.currencyCode} / {formatDecimal(entry.unitSize)} {unitLabel(entry.unitCode, t)}
        </span>
        {discounted ? (
          <span
            className="shrink-0 tabular-nums"
            title={t('pricing.columns.officialPriceTitle', { price: officialPrice, multiplier })}
          >
            {t('pricing.columns.originalPrice', { price: officialPrice })}
          </span>
        ) : null}
      </div>
      {entry.tiers.length > 0 ? (
        <div className="mt-0.5 space-y-0.5 text-[10px] leading-tight text-slate-400">
          {entry.tiers.map((tier) => (
            <div key={tier.tierCode} className="flex items-baseline justify-between gap-2">
              <span className="truncate" title={tier.tierCode}>
                {formatPricingTierRange(tier)}
              </span>
              <span className="shrink-0 tabular-nums">
                {multiplyPriceByMultiplier(tier.unitPrice, multiplier)} {tier.currencyCode}/{formatDecimal(tier.unitSize)}
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {formulaSummary ? (
        <div className="mt-0.5 break-words text-[10px] leading-tight text-slate-400" title={formulaSummary}>
          {formulaSummary}
        </div>
      ) : null}
      {scheduleLines.length > 0 ? (
        <div className="mt-0.5 space-y-0.5 text-[10px] leading-tight text-slate-400">
          {scheduleLines.map((line, index) => (
            <div key={`${index}-${line}`}>{line}</div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** 阶梯区间展示（下限–上限；无上限记为 ∞），与价格行同列对齐。 */
export function formatPricingTierRange(tier: OfficialPricingRate['tiers'][number]): string {
  const lower = formatDecimal(tier.lowerBound);
  const upper = tier.upperBound?.trim() ? formatDecimal(tier.upperBound) : '∞';
  const flat = tier.flatAmount.trim() && formatDecimal(tier.flatAmount) !== '0'
    ? ` + ${formatDecimal(tier.flatAmount)}`
    : '';
  return `${tier.tierCode} ${lower}–${upper}${flat}`;
}

/** 公式定价的一行可读摘要：公式码 + 各条目（系数@维度）+ 数量系数/常量与上下界。 */
export function formatPricingFormulaSummary(formula: OfficialPricingFormula): string {
  const terms = formula.terms
    .map((term) => `${term.termCode} ${formatDecimal(term.coefficient)}@${term.dimensionCode}`)
    .join(' + ');
  const parts = [formula.formulaCode, terms].filter((part) => part.trim().length > 0);
  const bounds = [
    formula.minimumUnits?.trim() ? `min ${formatDecimal(formula.minimumUnits)}` : null,
    formula.maximumUnits?.trim() ? `max ${formatDecimal(formula.maximumUnits)}` : null,
  ].filter((part): part is string => part !== null);
  return [...parts, ...bounds].join(' · ');
}

function uniqueValues<T>(rates: readonly OfficialPricingRate[], pick: (rate: OfficialPricingRate) => T): T[] {
  return [...new Set(rates.map(pick))];
}

/** 时段变体在卡片中的固定列出顺序：标准价在前，峰时/谷时/批量/其他时段依次其后。 */
export const PRICING_VARIANT_ORDER: readonly PricingRateVariantKey[] = [
  'standard',
  'peak',
  'off_peak',
  'batch',
  'time_window',
];

export interface PricingVariantGroup {
  variant: PricingRateVariantKey;
  rates: OfficialPricingRate[];
}

/**
 * 按「区域 → 时段变体」两级分组一个模型的全部费率：区域保持首见顺序，
 * 变体按 {@link PRICING_VARIANT_ORDER} 固定排序（组内保持原费率行顺序），
 * 保证峰时价与空闲（谷时）价在每个区域下列全、列齐，而不是仅靠行内小徽标区分。
 */
export function groupRatesByRegionAndVariant(
  rates: readonly OfficialPricingRate[],
): Array<[string, PricingVariantGroup[]]> {
  const regionOrder: string[] = [];
  const byRegion = new Map<string, Map<PricingRateVariantKey, OfficialPricingRate[]>>();
  for (const rate of rates) {
    let variants = byRegion.get(rate.regionCode);
    if (!variants) {
      variants = new Map();
      byRegion.set(rate.regionCode, variants);
      regionOrder.push(rate.regionCode);
    }
    const variant = pricingRateVariantKey(rate);
    const bucket = variants.get(variant);
    if (bucket) {
      bucket.push(rate);
    } else {
      variants.set(variant, [rate]);
    }
  }
  return regionOrder.map((regionCode) => {
    const variants = byRegion.get(regionCode)!;
    const groups = PRICING_VARIANT_ORDER
      .filter((variant) => variants.has(variant))
      .map((variant) => ({ variant, rates: variants.get(variant)! }));
    return [regionCode, groups] as [string, PricingVariantGroup[]];
  });
}

/**
 * 一个模型卡片的全部属性（跨该模型全部费率行聚合）：模态并集、token 取值全集、
 * 功能开关取或、计费属性/生效日/来源/目录键/产品码取有序去重全集。
 * 只取首行会漏掉其他区域/变体行携带的属性，故展示层不再只读 `rates[0]`。
 */
export interface ModelCardAttributes {
  inputModalities: string[];
  outputModalities: string[];
  contextTokens: string[];
  maxOutputTokens: string[];
  supportsStreaming: boolean;
  supportsTools: boolean;
  supportsJsonSchema: boolean;
  usageScopes: string[];
  billabilities: OfficialPricingRate['billability'][];
  effectiveFroms: string[];
  sourceUrls: string[];
  catalogKeys: string[];
  productCodes: string[];
}

export function aggregateModelCardAttributes(
  rates: readonly OfficialPricingRate[],
): ModelCardAttributes {
  const dedupe = (values: readonly (string | null | undefined)[]): string[] => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const value of values) {
      const normalized = value?.trim() ?? '';
      if (normalized.length === 0 || seen.has(normalized)) continue;
      seen.add(normalized);
      result.push(normalized);
    }
    return result;
  };
  return {
    inputModalities: dedupe(rates.flatMap((rate) => rate.inputModalities ?? [])),
    outputModalities: dedupe(rates.flatMap((rate) => rate.outputModalities ?? [])),
    contextTokens: dedupe(rates.map((rate) => rate.contextTokens)),
    maxOutputTokens: dedupe(rates.map((rate) => rate.maxOutputTokens)),
    supportsStreaming: rates.some((rate) => rate.supportsStreaming === true),
    supportsTools: rates.some((rate) => rate.supportsTools === true),
    supportsJsonSchema: rates.some((rate) => rate.supportsJsonSchema === true),
    usageScopes: dedupe(rates.flatMap((rate) => rate.usageScopes ?? [])),
    billabilities: [...new Set(rates.map((rate) => rate.billability))],
    effectiveFroms: dedupe(rates.map((rate) => rate.effectiveFrom)),
    sourceUrls: dedupe(rates.map((rate) => rate.sourceUrl)),
    catalogKeys: dedupe(rates.map((rate) => rate.catalogKey)),
    productCodes: dedupe(rates.map((rate) => rate.productCode)),
  };
}

export function PricingPagination({
  page,
  totalPages,
  hasMore,
  onPageChange,
}: {
  page: number;
  totalPages?: number;
  hasMore: boolean;
  onPageChange: (page: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between gap-4 py-5">
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        title={t('pricing.pagination.previous')}
        aria-label={t('pricing.pagination.previous')}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 text-slate-600 hover:border-slate-400 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-35 dark:border-white/10 dark:text-slate-300 dark:hover:text-white"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
        {totalPages
          ? t('pricing.pagination.page', { page, pages: totalPages })
          : t('pricing.pagination.single', { page })}
      </span>
      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={!hasMore}
        title={t('pricing.pagination.next')}
        aria-label={t('pricing.pagination.next')}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 text-slate-600 hover:border-slate-400 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-35 dark:border-white/10 dark:text-slate-300 dark:hover:text-white"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function BillabilityBadge({ billability, t }: { billability: OfficialPricingRate['billability']; t: TFunction }) {
  const className = billability === 'chargeable'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300'
    : billability === 'free'
      ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/25 dark:bg-sky-500/10 dark:text-sky-300'
      : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300';
  return (
    <span className={`inline-flex shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${className}`}>
      {t(`pricing.billability.${billability}`)}
    </span>
  );
}

function ModelCapabilities({ attributes, t }: { attributes: ModelCardAttributes; t: TFunction }) {
  const {
    inputModalities,
    outputModalities,
    contextTokens,
    maxOutputTokens,
    supportsStreaming,
    supportsTools,
    supportsJsonSchema,
    usageScopes,
  } = attributes;
  const hasTokens = contextTokens.length > 0 || maxOutputTokens.length > 0;
  const hasFeatures = supportsStreaming || supportsTools || supportsJsonSchema;
  if (!inputModalities.length && !outputModalities.length && !hasTokens && !hasFeatures && !usageScopes.length) {
    return null;
  }
  return (
    <span className="flex flex-wrap items-center gap-1">
      {inputModalities.length ? (
        <span className="flex flex-wrap items-center gap-1">
          <span className="text-[11px] text-slate-400">{t('pricing.capability.input')}</span>
          {inputModalities.map((code) => <CapabilityBadge key={code}>{modalityLabel(code, t)}</CapabilityBadge>)}
        </span>
      ) : null}
      {outputModalities.length ? (
        <span className="flex flex-wrap items-center gap-1">
          <span className="text-[11px] text-slate-400">{t('pricing.capability.output')}</span>
          {outputModalities.map((code) => <CapabilityBadge key={code}>{modalityLabel(code, t)}</CapabilityBadge>)}
        </span>
      ) : null}
      {contextTokens.map((value) => (
        <FeatureBadge key={`context-${value}`}>{t('pricing.tokens.context', { value: formatCompactTokens(value) })}</FeatureBadge>
      ))}
      {maxOutputTokens.map((value) => (
        <FeatureBadge key={`max-output-${value}`}>{t('pricing.tokens.maxOutput', { value: formatCompactTokens(value) })}</FeatureBadge>
      ))}
      {supportsStreaming ? <FeatureBadge>{t('pricing.feature.streaming')}</FeatureBadge> : null}
      {supportsTools ? <FeatureBadge>{t('pricing.feature.tools')}</FeatureBadge> : null}
      {supportsJsonSchema ? <FeatureBadge>{t('pricing.feature.jsonSchema')}</FeatureBadge> : null}
      {usageScopes.length ? (
        <span className="text-[11px] text-slate-400">{usageScopes.map((scope) => usageScopeLabel(scope, t)).join(' · ')}</span>
      ) : null}
    </span>
  );
}

function CapabilityBadge({ children }: { children: string }) {
  return (
    <span className="inline-flex rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
      {children}
    </span>
  );
}

function FeatureBadge({ children }: { children: string }) {
  return (
    <span className="inline-flex rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-600 dark:border-indigo-500/25 dark:bg-indigo-500/10 dark:text-indigo-300">
      {children}
    </span>
  );
}

function modalityLabel(code: string, t: TFunction): string {
  const translated = t(`pricing.modality.${code}`);
  return translated.startsWith('pricing.modality.') ? humanizeCode(code) : translated;
}

function usageScopeLabel(code: string, t: TFunction): string {
  const translated = t(`pricing.usageScope.${code}`);
  return translated.startsWith('pricing.usageScope.') ? humanizeCode(code) : translated;
}

export function formatCompactTokens(value: string): string {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return value || '0';
  if (parsed >= 1_000_000) {
    const millions = parsed / 1_000_000;
    return `${Number.isInteger(millions) ? millions : millions.toFixed(1)}M`;
  }
  if (parsed >= 1_000) return `${Math.round(parsed / 1_000)}K`;
  return String(parsed);
}

function PolicyBadge({ children }: { children: string }) {
  return <span className="inline-flex rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:border-white/10 dark:text-slate-400">{children}</span>;
}

export function formatDecimal(value: string): string {
  const normalized = value.trim();
  if (!normalized.includes('.')) return normalized || '0';
  const trimmed = normalized.replace(/0+$/u, '').replace(/\.$/u, '');
  return trimmed || '0';
}

export function isPricingFormula(value: unknown): value is OfficialPricingFormula {
  return Boolean(value && typeof value === 'object' && 'formulaCode' in value && 'terms' in value);
}

function unitLabel(unitCode: string, t: TFunction): string {
  const normalized = unitCode.trim().toLowerCase();
  const knownUnits = new Set(['api_request', 'api_result', 'token', 'second', 'character', 'image', 'megapixel', 'unit']);
  return knownUnits.has(normalized) ? t(`pricing.unit.${normalized}`) : humanizeCode(unitCode);
}

function calculationLabel(mode: OfficialPricingRate['calculationMode'], t: TFunction): string {
  return t(`pricing.calculation.${mode}`);
}

function dateOnly(value: string): string {
  return value.match(/^\d{4}-\d{2}-\d{2}/u)?.[0] ?? value;
}
