import type { Model, ModelGroupKey, ModelPricingSchedule } from './data/models';
import {
  formatModelPrice,
  formatModelPriceValue,
  isModelPricingFieldUnavailable,
  modelPricingBadgeLabel,
  modelPricingFieldUnitLabel,
  parseSaleMultiplier,
} from './pricing.ts';
import { createCloudRouterAppSdkModelExample } from '@sdkwork/cloudroutes-pc-commons/runtime';

export const MODEL_CATEGORIES = ['Recommended', 'Open Source', 'Proprietary', 'Free', 'New'] as const;

export type ModelCategory = (typeof MODEL_CATEGORIES)[number];

/** UI-only fold for long provider filter lists; not server pagination. */
export const MODEL_PROVIDER_DEFAULT_DISPLAY_LIMIT = 5;

/**
 * UI-only fold for the account-group filter list. The catalog ships one group per
 * vendor × modality (plus unrestricted groups), so the sidebar needs the same
 * search + fold treatment the provider list already has.
 */
export const MODEL_GROUP_DEFAULT_DISPLAY_LIMIT = 6;

export const MODEL_CATALOG_FILTER_FIELDS = [
  'searchQuery',
  'providerSearchQuery',
  'groupSearchQuery',
  'selectedProviders',
  'selectedModalities',
  'selectedCapabilities',
  'selectedCategories',
  'selectedGroups',
  'sortBy',
] as const;

export type ModelCatalogFilterField = (typeof MODEL_CATALOG_FILTER_FIELDS)[number];

type ModelCatalogFilterValueByField = {
  searchQuery: string;
  providerSearchQuery: string;
  groupSearchQuery: string;
  selectedProviders: string[];
  selectedModalities: string[];
  selectedCapabilities: string[];
  selectedCategories: string[];
  selectedGroups: ModelGroupKey[];
  sortBy: string;
};

export type ModelCatalogFilters = {
  [Field in ModelCatalogFilterField]: ModelCatalogFilterValueByField[Field];
};

const KNOWN_MODEL_GROUP_LABELS: Record<string, string> = {
  default: 'Default group',
  vip: 'VIP group',
  enterprise: 'Enterprise exclusive',
  beta: 'Beta access',
};

export type ProviderShowMoreState =
  | {
      visible: true;
      expanded: boolean;
      hiddenCount: number;
      labelKey: 'models.showMore' | 'models.showLess';
      fallbackLabel: string;
    }
  | {
      visible: false;
      expanded: false;
      hiddenCount: 0;
      labelKey: null;
      fallbackLabel: null;
    };

export type ModelCatalogFilterOptions = {
  providers: string[];
  modalities: string[];
  capabilities: string[];
  groups: ModelCatalogGroupOption[];
};

export type ModelCatalogGroupOption = {
  key: ModelGroupKey;
  label: string;
  modelCount?: number;
  /** 销售倍率（如 "1.5"），有值时在分组名称旁显示 ×倍率徽章 */
  saleMultiplier?: string;
};

export type ModelCatalogCardView = {
  id: string;
  detailPath: string;
  provider: string;
  name: string;
  modality: string;
  description: string;
  descriptionLabelKey: string;
  context: string;
  latency: string;
  throughput: string;
  capabilities: Array<{
    label: string;
    labelKey: string;
  }>;
};

export type ModelCatalogPricingCellTone = 'default' | 'cached' | 'muted' | 'flat';

export type ModelCatalogPricingCell = {
  key: 'input' | 'output' | 'cachedInput' | 'flatPrice';
  labelKey: string;
  value: string;
  tone: ModelCatalogPricingCellTone;
  unavailable: boolean;
};

export type ModelCatalogPricingView = {
  badgeLabel: string;
  layout: 'token' | 'flat';
  cells: ModelCatalogPricingCell[];
};

/**
 * 价格显示方式。参考完整价格体系，标准价/销售价来自现有目录数据；
 * peak/offPeak 来自官方时段费率（DeepSeek 等厂商的峰谷价）。
 */
export type ModelCatalogPriceType = 'standard' | 'sale' | 'peak' | 'offPeak' | 'batch';

/** 官方费率变体：标准、峰时、谷时、批量，或无法归类的其它时段。 */
export type ModelCatalogPriceVariant = 'standard' | 'peak' | 'off_peak' | 'batch' | 'time_window';

export type ModelCatalogPriceVariantOption = {
  key: ModelCatalogPriceVariant;
  priceType: ModelCatalogPriceType | null;
  labelKey: string;
  fallbackLabel: string;
};

/** 模型卡片可切换的区域选项。 */
export type ModelCatalogRegionOption = {
  regionCode: string;
  labelKey: string;
  fallbackLabel: string;
};

/** 区域价格视图：为某个区域推导出的定价展示。 */
export type ModelCatalogRegionPricing = {
  regionCode: string;
  view: ModelCatalogPricingView | null;
};

export type ModelCatalogModalityTone = 'text' | 'image' | 'video' | 'audio' | 'music' | 'default';

export type ModelCatalogTranslatedListItem = {
  label: string;
  labelKey: string;
};

export type ModelCatalogDetailPricingRow = {
  key: 'input' | 'output' | 'cachedInput';
  labelKey: string;
  fallbackLabel: string;
  value: string;
  unitLabel: string;
};

export type ModelCatalogDetailSpecRow = {
  key: 'context' | 'maxOutput' | 'trainingData' | 'latency' | 'throughput';
  labelKey: string;
  fallbackLabel: string;
  value: string;
};

export type ModelCatalogPerformanceSummaryRow = {
  key: 'latency' | 'throughput' | 'ttft';
  labelKey: string;
  fallbackLabel: string;
  value: string;
};

export type ModelCatalogPerformanceSummary = {
  providerDocsLabelKey: string;
  fallbackProviderDocsLabel: string;
  specificationsLabelKey: string;
  fallbackSpecificationsLabel: string;
  titleLabelKey: string;
  fallbackTitle: string;
  sourceLabelKey: string;
  fallbackSource: string;
  rows: ModelCatalogPerformanceSummaryRow[];
};

export type ModelCatalogDetailView = {
  hero: {
    id: string;
    provider: string;
    providerDocsUrl: string;
    name: string;
    modality: string;
    modalityTone: ModelCatalogModalityTone;
    description: string;
    descriptionLabelKey: string;
    intro: string;
    introLabelKey: string;
  };
  apiExample: string;
  useCases: ModelCatalogTranslatedListItem[];
  limitations: ModelCatalogTranslatedListItem[];
  supportedLanguages: string[];
  parameters: Array<{
    key: string;
    value: string;
  }>;
  pricingRows: ModelCatalogDetailPricingRow[];
  specificationRows: ModelCatalogDetailSpecRow[];
  performanceSummary: ModelCatalogPerformanceSummary;
};

export function createDefaultModelCatalogFilters(): ModelCatalogFilters {
  const filters = {
    searchQuery: '',
    providerSearchQuery: '',
    groupSearchQuery: '',
    selectedProviders: [],
    selectedModalities: [],
    selectedCapabilities: [],
    selectedCategories: [],
    selectedGroups: [],
    sortBy: 'Popularity',
  } satisfies ModelCatalogFilters;

  return filters;
}

export function resetModelCatalogFilters(_filters?: ModelCatalogFilters): ModelCatalogFilters {
  return createDefaultModelCatalogFilters();
}

export function filterProvidersForCatalog(providers: string[], providerSearchQuery: string): string[] {
  const normalizedSearch = providerSearchQuery.trim().toLowerCase();
  if (normalizedSearch.length === 0) {
    return [...providers];
  }
  return providers.filter((provider) => provider.toLowerCase().includes(normalizedSearch));
}

/**
 * Group keys are opaque, and the shipped key is `<vendorCode>.<modality>`
 * (`deepseek.text`). The operator-facing label is the account group name, so
 * search matches the label, the key and the vendor prefix the key carries.
 */
export function filterModelCatalogGroupOptions(
  groups: readonly ModelCatalogGroupOption[],
  groupSearchQuery: string,
): ModelCatalogGroupOption[] {
  const normalizedSearch = groupSearchQuery.trim().toLowerCase();
  if (normalizedSearch.length === 0) {
    return [...groups];
  }
  return groups.filter((group) => {
    const haystack = [
      group.label,
      group.key,
      modelCatalogGroupKeyVendorCode(group.key),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedSearch);
  });
}

export function resolveDisplayedGroupOptionsForCatalog(
  groups: readonly ModelCatalogGroupOption[],
  options: {
    groupSearchQuery: string;
    showAllGroups: boolean;
  },
): ModelCatalogGroupOption[] {
  if (options.showAllGroups || options.groupSearchQuery.trim().length > 0) {
    return [...groups];
  }
  return groups.slice(0, MODEL_GROUP_DEFAULT_DISPLAY_LIMIT);
}

export function resolveGroupShowMoreStateForCatalog(
  groups: readonly ModelCatalogGroupOption[],
  options: {
    groupSearchQuery: string;
    showAllGroups: boolean;
  },
): ProviderShowMoreState {
  const hiddenCount = Math.max(0, groups.length - MODEL_GROUP_DEFAULT_DISPLAY_LIMIT);
  if (options.groupSearchQuery.trim().length > 0 || hiddenCount === 0) {
    return {
      visible: false,
      expanded: false,
      hiddenCount: 0,
      labelKey: null,
      fallbackLabel: null,
    };
  }
  if (options.showAllGroups) {
    return {
      visible: true,
      expanded: true,
      hiddenCount,
      labelKey: 'models.showLess',
      fallbackLabel: 'Show Less',
    };
  }
  return {
    visible: true,
    expanded: false,
    hiddenCount,
    labelKey: 'models.showMore',
    fallbackLabel: `Show ${hiddenCount} More`,
  };
}

/**
 * The vendor prefix of a group key (`deepseek.text` → `deepseek`). Group keys are
 * built as `<vendorCode>.<modality>`; keys without a separator stand alone.
 */
export function modelCatalogGroupKeyVendorCode(groupKey: string): string {
  const normalized = groupKey.trim();
  const separatorIndex = normalized.indexOf('.');
  return separatorIndex > 0 ? normalized.slice(0, separatorIndex) : normalized;
}

/**
 * A group with no publicly active model is still a configured group, so it stays
 * in the list (dimmed) instead of vanishing: an empty group answers "is this
 * group wired up?" without forcing the operator to guess.
 *
 * Only a *known* zero count dims the row — the catalog-reported model count is
 * optional, and a missing count must not be read as "empty".
 */
export function isModelCatalogGroupOptionEmpty(group: ModelCatalogGroupOption): boolean {
  return typeof group.modelCount === 'number' && group.modelCount <= 0;
}

/**
 * Group keys cross the wire unchanged and are matched case-insensitively, so a
 * selection stays valid even when the catalog reports a key with different casing
 * than the value the account-group authority stored.
 */
export function matchesModelCatalogGroupKey(
  modelGroupKey: string,
  selectedGroupKey: string,
): boolean {
  return modelGroupKey.trim().toLowerCase() === selectedGroupKey.trim().toLowerCase();
}

export function deriveModelCatalogFilterOptions(
  models: Model[],
  configuredGroups: readonly ModelCatalogGroupOption[] = [],
  configuredProviders: readonly string[] = [],
): ModelCatalogFilterOptions {
  return {
    providers: uniqueSortedStrings(
      configuredProviders.length > 0
        ? configuredProviders
        : models.map((model) => model.provider),
    ),
    modalities: uniqueSortedStrings(models.map((model) => model.modality)),
    capabilities: uniqueSortedStrings(models.flatMap((model) => model.capabilities)),
    groups: configuredGroups.length > 0
      ? normalizeConfiguredModelCatalogGroupOptions(configuredGroups)
      : deriveModelCatalogGroupOptions(models),
  };
}

export function deriveModelCatalogGroupOptions(models: Model[]): ModelCatalogGroupOption[] {
  return uniqueSortedStrings(models.flatMap((model) => model.groups))
    .map((group) => ({
      key: group,
      label: modelCatalogGroupFallbackLabel(group),
    }));
}

function normalizeConfiguredModelCatalogGroupOptions(
  groups: readonly ModelCatalogGroupOption[],
): ModelCatalogGroupOption[] {
  const normalizedGroups = new Map<string, ModelCatalogGroupOption>();
  for (const group of groups) {
    const key = resolveModelCatalogGroupToken(group.key);
    if (key === null || normalizedGroups.has(key)) {
      continue;
    }
    const label = resolveModelCatalogGroupToken(group.label) ?? modelCatalogGroupFallbackLabel(key);
    const option: ModelCatalogGroupOption = { key, label };
    if (group.modelCount !== undefined && Number.isFinite(group.modelCount)) {
      option.modelCount = Math.max(0, Math.trunc(group.modelCount));
    }
    const saleMultiplier = group.saleMultiplier?.trim();
    if (saleMultiplier && saleMultiplier.length > 0) {
      option.saleMultiplier = saleMultiplier;
    }
    normalizedGroups.set(key, option);
  }
  return Array.from(normalizedGroups.values());
}

/**
 * The scalar identity a configured group token carries.
 *
 * A group code can still reach the browser wrapped in a JSON array
 * (`["deepseek"]`) from a deployment that predates the catalog-side unwrap. The
 * sidebar renders the group name, so the raw array text must never surface:
 * this returns the scalar an array wraps, the token itself when it is already
 * scalar, and `null` when the token is an array that wraps nothing.
 */
export function resolveModelCatalogGroupToken(value: string): string | null {
  const trimmed = value.trim();
  if (!(trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    return trimmed.length > 0 ? trimmed : null;
  }
  const scalars = trimmed
    .slice(1, -1)
    .split(',')
    .map((scalar) => scalar.trim().replace(/^"|"$/gu, '').trim())
    .filter((scalar) => scalar.length > 0);
  return scalars.length > 0 ? scalars.join(',') : null;
}

export function deriveModelCatalogCardView(model: Model): ModelCatalogCardView {
  return {
    id: model.id,
    detailPath: `/models/${encodeURIComponent(model.id)}`,
    provider: model.provider,
    name: model.name,
    modality: model.modality,
    description: model.description,
    descriptionLabelKey: `models.data.${model.id}.desc`,
    context: model.context,
    latency: model.latency,
    throughput: model.throughput,
    capabilities: model.capabilities.map((capability) => ({
      label: capability,
      labelKey: modelCatalogCapabilityLabelKey(capability),
    })),
  };
}

export function deriveModelCatalogPricingView(
  model: Model,
  options: { saleMultiplier?: string } = {},
): ModelCatalogPricingView {
  const badgeLabel = modelPricingBadgeLabel(model);
  const multiplier = parseSaleMultiplier(options.saleMultiplier);
  if (model.modality !== 'Text') {
    return {
      badgeLabel,
      layout: 'flat',
      cells: [
        {
          key: 'flatPrice',
          labelKey: 'models.flatPrice',
          value: formatRuntimeFieldValue(model, 'input', multiplier),
          tone: 'flat',
          unavailable: isModelPricingFieldUnavailable(model.pricing, 'input'),
        },
      ],
    };
  }

  return {
    badgeLabel,
    layout: 'token',
    cells: [
      {
        key: 'input',
        labelKey: 'models.input',
        value: formatRuntimeFieldValue(model, 'input', multiplier),
        tone: isModelPricingFieldUnavailable(model.pricing, 'input') ? 'muted' : 'default',
        unavailable: isModelPricingFieldUnavailable(model.pricing, 'input'),
      },
      {
        key: 'output',
        labelKey: 'models.output',
        value: formatRuntimeFieldValue(model, 'output', multiplier),
        tone: isModelPricingFieldUnavailable(model.pricing, 'output') ? 'muted' : 'default',
        unavailable: isModelPricingFieldUnavailable(model.pricing, 'output'),
      },
      {
        key: 'cachedInput',
        labelKey: 'models.cachedIn',
        value: formatRuntimeFieldValue(model, 'cachedInput', multiplier),
        tone: isModelPricingFieldUnavailable(model.pricing, 'cachedInput') ? 'muted' : 'cached',
        unavailable: isModelPricingFieldUnavailable(model.pricing, 'cachedInput'),
      },
    ],
  };
}

/**
 * 推导模型的区域列表（来自现有 referencePrices，去重并按 global → cn → 其它 排序）。
 * 已国际化的区域名通过 labelKey 表达，未匹配到词条时用 fallbackLabel 兜底。
 */
export function modelCatalogRegions(model: Model): ModelCatalogRegionOption[] {
  const regions = new Set<string>();
  for (const price of model.pricing.referencePrices ?? []) {
    const code = normalizeModelRegionCode(price.regionCode);
    if (code !== null) {
      regions.add(code);
    }
  }
  return Array.from(regions)
    .sort((left, right) => modelCatalogRegionSortKey(left) - modelCatalogRegionSortKey(right) || left.localeCompare(right))
    .map((regionCode) => ({
      regionCode,
      labelKey: modelCatalogRegionLabelKey(regionCode),
      fallbackLabel: titleCase(regionCode),
    }));
}

export function modelCatalogRegionLabelKey(regionCode: string): string {
  return `models.region.${modelCatalogLabelKeySuffix(regionCode)}`;
}

/**
 * 为某个区域推导定价展示。区域内没有参考价时返回 null。
 * saleMultiplier 存在时所有价格按销售倍率缩放（销售价）。
 */
export function deriveModelCatalogRegionPricingView(
  model: Model,
  regionCode: string,
  options: { saleMultiplier?: string; priceVariant?: ModelCatalogPriceVariant } = {},
): ModelCatalogPricingView | null {
  let regionPrices = regionReferencePrices(model, regionCode);
  if (regionPrices.length === 0) {
    return null;
  }
  if (options.priceVariant !== undefined && options.priceVariant !== 'standard') {
    regionPrices = regionPrices.filter((price) => modelReferencePriceVariant(price) === options.priceVariant);
    if (regionPrices.length === 0) {
      return null;
    }
  } else if (options.priceVariant === 'standard') {
    regionPrices = regionPrices.filter((price) => modelReferencePriceVariant(price) === 'standard');
    if (regionPrices.length === 0) {
      return null;
    }
  }
  const multiplier = parseSaleMultiplier(options.saleMultiplier);
  const badgeLabel = modelPricingBadgeLabel(model);
  const currency = regionPrices[0].currency;
  if (model.modality !== 'Text') {
    return {
      badgeLabel,
      layout: 'flat',
      cells: [
        {
          key: 'flatPrice',
          labelKey: 'models.flatPrice',
          value: formatRegionFieldValue(regionPrices, currency, 'input', multiplier),
          tone: 'flat',
          unavailable: regionFieldUnavailable(regionPrices, 'input'),
        },
      ],
    };
  }
  return {
    badgeLabel,
    layout: 'token',
    cells: [
      regionPricingTokenCell(regionPrices, currency, 'input', multiplier, 'default'),
      regionPricingTokenCell(regionPrices, currency, 'output', multiplier, 'default'),
      regionPricingTokenCell(regionPrices, currency, 'cachedInput', multiplier, 'cached'),
    ],
  };
}

/** Classify one official reference rate row as standard / peak / off-peak. */
export function modelReferencePriceVariant(
  price: NonNullable<Model['pricing']['referencePrices']>[number],
): ModelCatalogPriceVariant {
  if (price.rateVariant === 'batch') {
    return 'batch';
  }
  if (price.rateVariant !== 'time_window') {
    return 'standard';
  }
  const codes = price.schedule?.weeklyWindows.map((window) => window.windowCode) ?? [];
  if (codes.length > 0 && codes.every((code) => code.startsWith('peak'))) {
    return 'peak';
  }
  if (codes.length > 0 && codes.every((code) => code.startsWith('off_peak'))) {
    return 'off_peak';
  }
  return 'time_window';
}

/**
 * Price variants the selected region actually publishes, ordered for tabs.
 * A model with only `standard` rows yields no extra tabs.
 */
export function modelCatalogPricingVariants(
  model: Model,
  regionCode?: string,
): ModelCatalogPriceVariantOption[] {
  const prices = regionCode
    ? regionReferencePrices(model, regionCode)
    : (model.pricing.referencePrices ?? []);
  const variants = new Set<ModelCatalogPriceVariant>();
  for (const price of prices) {
    variants.add(modelReferencePriceVariant(price));
  }
  const order: ModelCatalogPriceVariant[] = ['standard', 'peak', 'off_peak', 'batch', 'time_window'];
  return order
    .filter((variant) => variants.has(variant))
    .map((variant) => ({
      key: variant,
      priceType: variant === 'standard'
        ? 'standard'
        : variant === 'peak'
          ? 'peak'
          : variant === 'off_peak'
            ? 'offPeak'
            : variant === 'batch'
              ? 'batch'
              : null,
      labelKey: variant === 'standard'
        ? 'models.priceType.standard'
        : variant === 'peak'
          ? 'models.priceType.peak'
          : variant === 'off_peak'
            ? 'models.priceType.offPeak'
            : variant === 'batch'
              ? 'models.priceType.batch'
              : 'models.priceType.timeWindow',
      fallbackLabel: variant === 'standard'
        ? 'Standard'
        : variant === 'peak'
          ? 'Peak'
          : variant === 'off_peak'
            ? 'Off-peak'
            : variant === 'batch'
              ? 'Batch'
              : 'Time window',
    }));
}

/**
 * Whether a schedule matches at `now`, mirroring the server's
 * `PricingSchedule::matched_window_code` in the declared IANA timezone.
 */
export function pricingScheduleMatchesAt(
  schedule: ModelPricingSchedule,
  now = Date.now(),
): boolean {
  let parts: Record<string, string>;
  try {
    parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
      timeZone: schedule.timeZone,
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(now)).filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
  } catch {
    return false;
  }
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  if (schedule.excludeDates.includes(date)) return false;
  const time = `${parts.hour}:${parts.minute}:${parts.second}`;
  const weekday = ({ Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 } as Record<string, number>)[parts.weekday];
  if (!weekday) return false;
  if (schedule.holidayDates.includes(date)) {
    return schedule.weeklyWindows.some((window) => window.holidayOnly);
  }
  return schedule.weeklyWindows.some((window) => {
    if (window.holidayOnly) return false;
    const crossesMidnight = window.endDayOffset === 1;
    const beforeEnd = time < normalizeScheduleClock(window.endTime);
    const startDate = crossesMidnight && beforeEnd ? shiftIsoDate(date, -1) : date;
    if (schedule.excludeDates.includes(startDate) || schedule.holidayDates.includes(startDate)) return false;
    const scheduledDay = window.daysOfWeek.includes(weekdayForIsoDate(startDate));
    if (!scheduledDay && !schedule.includeDates.includes(startDate)) return false;
    const start = normalizeScheduleClock(window.startTime);
    const end = normalizeScheduleClock(window.endTime);
    return crossesMidnight ? time >= start || time < end : time >= start && time < end;
  });
}

export function modelPricingVariantIsCurrent(
  model: Model,
  variant: ModelCatalogPriceVariant,
  now = Date.now(),
): boolean {
  const prices = (model.pricing.referencePrices ?? []).filter(
    (price) => modelReferencePriceVariant(price) === variant,
  );
  return prices.some((price) => price.schedule !== undefined && pricingScheduleMatchesAt(price.schedule, now));
}

function normalizeScheduleClock(value: string): string {
  return /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
}

function shiftIsoDate(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function weekdayForIsoDate(value: string): number {
  const day = new Date(`${value}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

function regionReferencePrices(model: Model, regionCode: string): NonNullable<Model['pricing']['referencePrices']> {
  const key = normalizeModelRegionCode(regionCode);
  if (key === null) {
    return [];
  }
  return (model.pricing.referencePrices ?? []).filter((price) => normalizeModelRegionCode(price.regionCode) === key);
}

function regionPricingTokenCell(
  prices: NonNullable<Model['pricing']['referencePrices']>,
  currency: string,
  field: 'input' | 'output' | 'cachedInput',
  multiplier: number | null,
  baseTone: 'default' | 'cached',
): ModelCatalogPricingCell {
  const unavailable = regionFieldUnavailable(prices, field);
  const tone = baseTone === 'cached' ? (unavailable ? 'muted' : 'cached') : unavailable ? 'muted' : 'default';
  return {
    key: field,
    labelKey: field === 'input' ? 'models.input' : field === 'output' ? 'models.output' : 'models.cachedIn',
    value: unavailable ? '-' : formatRegionFieldValue(prices, currency, field, multiplier),
    tone,
    unavailable,
  };
}

function regionFieldUnavailable(
  prices: NonNullable<Model['pricing']['referencePrices']>,
  field: 'input' | 'output' | 'cachedInput',
): boolean {
  return regionFieldValue(prices, field) === undefined;
}

function formatRegionFieldValue(
  prices: NonNullable<Model['pricing']['referencePrices']>,
  currency: string,
  field: 'input' | 'output' | 'cachedInput',
  multiplier: number | null,
): string {
  const value = regionFieldValue(prices, field);
  if (value === undefined) {
    return '-';
  }
  return formatModelPriceValue(value, currency, multiplier !== null ? { saleMultiplier: multiplier } : undefined);
}

function regionFieldValue(
  prices: NonNullable<Model['pricing']['referencePrices']>,
  field: 'input' | 'output' | 'cachedInput',
): number | undefined {
  const meter = regionMeterForField(field);
  return prices.find((price) => price.billingMeter === meter)?.unitPrice;
}

function regionMeterForField(field: 'input' | 'output' | 'cachedInput'): string {
  switch (field) {
    case 'input':
      return 'llm_input_token';
    case 'output':
      return 'llm_output_token';
    case 'cachedInput':
      return 'llm_cache_read_token';
  }
}

function normalizeModelRegionCode(value: string): string | null {
  const normalized = value.trim().toLowerCase();
  return normalized.length > 0 ? normalized : null;
}

function modelCatalogRegionSortKey(regionCode: string): number {
  switch (regionCode) {
    case 'global':
      return 0;
    case 'cn':
    case 'china':
    case 'mainland':
      return 10;
    default:
      return 20;
  }
}

function formatRuntimeFieldValue(
  model: Model,
  field: 'input' | 'output' | 'cachedInput',
  multiplier: number | null,
): string {
  if (isModelPricingFieldUnavailable(model.pricing, field)) {
    return '-';
  }
  const value = model.pricing[field];
  if (value === undefined) {
    return '-';
  }
  return formatModelPriceValue(
    value,
    model.pricing.currency,
    multiplier !== null ? { saleMultiplier: multiplier } : undefined,
  );
}

export function deriveModelCatalogDetailView(model: Model): ModelCatalogDetailView {
  return {
    hero: {
      id: model.id,
      provider: model.provider,
      providerDocsUrl: providerDocsUrlForCatalog(model.provider),
      name: model.name,
      modality: model.modality,
      modalityTone: modelCatalogModalityTone(model.modality),
      description: model.description,
      descriptionLabelKey: `models.data.${model.id}.desc`,
      intro: model.capabilityIntro || model.description,
      introLabelKey: `models.data.${model.id}.intro`,
    },
    apiExample: modelCatalogApiExample(model.id),
    useCases: translatedIndexedItems(model.id, 'useCases', model.useCases),
    limitations: translatedIndexedItems(model.id, 'limitations', model.limitations),
    supportedLanguages: [...(model.supportedLanguages ?? [])],
    parameters: Object.entries(model.parameters ?? {}).map(([key, value]) => ({ key, value })),
    pricingRows: modelCatalogDetailPricingRows(model),
    specificationRows: [
      { key: 'context', labelKey: 'models.details.contextTokens', fallbackLabel: 'Context Window', value: model.context },
      { key: 'maxOutput', labelKey: 'models.details.maxOutput', fallbackLabel: 'Max Output', value: model.maxOutput || '-' },
      { key: 'trainingData', labelKey: 'models.details.trainingData', fallbackLabel: 'Training Data', value: model.trainingData || 'Unknown' },
      { key: 'latency', labelKey: 'models.details.avgLatency', fallbackLabel: 'Avg. Latency', value: modelCatalogMetricValue(model.latency) },
      { key: 'throughput', labelKey: 'models.details.throughput', fallbackLabel: 'Throughput', value: modelCatalogMetricValue(model.throughput) },
    ],
    performanceSummary: modelCatalogPerformanceSummary(model),
  };
}

export function modelCatalogCategoryLabelKey(category: string): string {
  return `models.category.${modelCatalogLabelKeySuffix(category)}`;
}

export function modelCatalogCapabilityLabelKey(capability: string): string {
  return `models.capability.${modelCatalogLabelKeySuffix(capability)}`;
}

export function modelCatalogGroupLabelKey(group: string): string {
  return `models.group.${modelCatalogLabelKeySuffix(group)}`;
}

export function modelCatalogGroupFallbackLabel(group: string): string {
  const normalized = group.trim().toLowerCase();
  return KNOWN_MODEL_GROUP_LABELS[normalized] ?? titleCase(group.replace(/[_-]+/g, ' '));
}

export function resolveDisplayedProvidersForCatalog(
  filteredProviders: string[],
  options: {
    providerSearchQuery: string;
    showAllProviders: boolean;
  },
): string[] {
  if (options.showAllProviders || options.providerSearchQuery.trim().length > 0) {
    return [...filteredProviders];
  }
  return filteredProviders.slice(0, MODEL_PROVIDER_DEFAULT_DISPLAY_LIMIT);
}

export function resolveProviderShowMoreStateForCatalog(
  filteredProviders: string[],
  options: {
    providerSearchQuery: string;
    showAllProviders: boolean;
  },
): ProviderShowMoreState {
  const hiddenCount = Math.max(0, filteredProviders.length - MODEL_PROVIDER_DEFAULT_DISPLAY_LIMIT);
  if (options.providerSearchQuery.trim().length > 0 || hiddenCount === 0) {
    return {
      visible: false,
      expanded: false,
      hiddenCount: 0,
      labelKey: null,
      fallbackLabel: null,
    };
  }
  if (options.showAllProviders) {
    return {
      visible: true,
      expanded: true,
      hiddenCount,
      labelKey: 'models.showLess',
      fallbackLabel: 'Show Less',
    };
  }
  return {
    visible: true,
    expanded: false,
    hiddenCount,
    labelKey: 'models.showMore',
    fallbackLabel: `Show ${hiddenCount} More`,
  };
}

export function filterModelsForCatalog(
  models: Model[],
  filters: ModelCatalogFilters,
  selectedProviderCodes: readonly string[] = [],
): Model[] {
  const normalizedSearch = filters.searchQuery.trim().toLowerCase();
  const result = models.filter((model) => {
    const matchesSearch =
      normalizedSearch.length === 0 ||
      model.name.toLowerCase().includes(normalizedSearch) ||
      model.provider.toLowerCase().includes(normalizedSearch) ||
      model.description.toLowerCase().includes(normalizedSearch) ||
      model.capabilities.some((capability) => capability.toLowerCase().includes(normalizedSearch));
    const matchesProvider =
      filters.selectedProviders.length === 0
      || filters.selectedProviders.includes(model.provider)
      || selectedProviderCodes.includes(model.vendorCode);
    const matchesModality =
      filters.selectedModalities.length === 0 || filters.selectedModalities.includes(model.modality);
    const matchesCapability =
      filters.selectedCapabilities.length === 0 ||
      filters.selectedCapabilities.every((capability) => model.capabilities.includes(capability));
    const matchesCategory =
      filters.selectedCategories.length === 0 ||
      filters.selectedCategories.every((category) => matchesModelCategory(model, category));
    const matchesGroup =
      filters.selectedGroups.length === 0 ||
      filters.selectedGroups.some((group) =>
        model.groups.some((modelGroup) => matchesModelCatalogGroupKey(modelGroup, group)),
      );

    return matchesSearch && matchesProvider && matchesModality && matchesCapability && matchesCategory && matchesGroup;
  });

  return sortModelsForCatalog(result, filters.sortBy);
}

function matchesModelCategory(model: Model, category: string): boolean {
  return model.categories.includes(category as Model['categories'][number]);
}

function uniqueSortedStrings(values: readonly string[]): string[] {
  return Array.from(new Set(values)).sort();
}

function modelCatalogLabelKeySuffix(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '');
}

function titleCase(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function providerDocsUrlForCatalog(provider: string): string {
  return `https://platform.${modelCatalogLabelKeySuffix(provider)}.com/docs`;
}

function modelCatalogModalityTone(modality: Model['modality']): ModelCatalogModalityTone {
  switch (modality) {
    case 'Text':
      return 'text';
    case 'Image':
      return 'image';
    case 'Video':
      return 'video';
    case 'Audio':
      return 'audio';
    case 'Music':
      return 'music';
    default:
      return 'default';
  }
}

function translatedIndexedItems(
  modelId: string,
  field: 'useCases' | 'limitations',
  items: string[] | undefined,
): ModelCatalogTranslatedListItem[] {
  return (items ?? []).map((label, index) => ({
    label,
    labelKey: `models.data.${modelId}.${field}.${index}`,
  }));
}

function modelCatalogDetailPricingRows(model: Model): ModelCatalogDetailPricingRow[] {
  const rows: ModelCatalogDetailPricingRow[] = [
    {
      key: 'input',
      labelKey: 'models.input',
      fallbackLabel: 'Input',
      value: formatModelPrice(model.pricing, 'input'),
      unitLabel: modelPricingFieldUnitLabel(model, 'input'),
    },
    {
      key: 'output',
      labelKey: 'models.output',
      fallbackLabel: 'Output',
      value: formatModelPrice(model.pricing, 'output'),
      unitLabel: modelPricingFieldUnitLabel(model, 'output'),
    },
  ];
  if (model.pricing.cachedInput !== undefined || model.pricing.unavailableFields?.includes('cachedInput')) {
    rows.push({
      key: 'cachedInput',
      labelKey: 'models.cachedIn',
      fallbackLabel: 'Cached Input',
      value: formatModelPrice(model.pricing, 'cachedInput'),
      unitLabel: modelPricingFieldUnitLabel(model, 'cachedInput'),
    });
  }
  return rows;
}

function modelCatalogPerformanceSummary(model: Model): ModelCatalogPerformanceSummary {
  return {
    providerDocsLabelKey: 'models.details.providerDocs',
    fallbackProviderDocsLabel: 'Provider Docs',
    specificationsLabelKey: 'models.details.specifications',
    fallbackSpecificationsLabel: 'Specifications',
    titleLabelKey: 'models.details.performanceMetrics',
    fallbackTitle: 'Performance Metrics',
    sourceLabelKey: 'models.details.performanceSource',
    fallbackSource: 'Catalog reference values',
    rows: [
      { key: 'latency', labelKey: 'models.details.avgLatency', fallbackLabel: 'Avg. Latency', value: modelCatalogMetricValue(model.latency) },
      { key: 'throughput', labelKey: 'models.details.throughput', fallbackLabel: 'Throughput', value: modelCatalogMetricValue(model.throughput) },
      { key: 'ttft', labelKey: 'models.details.timeToFirstToken', fallbackLabel: 'Time to First Token', value: modelCatalogMetricValue(model.ttft) },
    ],
  };
}

function modelCatalogMetricValue(value: string | undefined): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : 'Unavailable';
}

const NODE_ENV_REFERENCE = 'process' + '.env';

function modelCatalogApiExample(modelId: string): string {
  return createCloudRouterAppSdkModelExample(modelId, NODE_ENV_REFERENCE);
}

export function isModelExplicitlyFree(model: Model): boolean {
  return model.pricing.status !== 'unavailable' && model.pricing.input === 0 && model.pricing.output === 0;
}

function sortModelsForCatalog(models: Model[], sortBy: string): Model[] {
  const result = [...models];
  switch (sortBy) {
    case 'Price: Low to High':
      result.sort((a, b) => modelPricingSortValue(a, 'low-to-high') - modelPricingSortValue(b, 'low-to-high'));
      break;
    case 'Price: High to Low':
      result.sort((a, b) => modelPricingSortValue(b, 'high-to-low') - modelPricingSortValue(a, 'high-to-low'));
      break;
    case 'Context Length':
      result.sort((a, b) => parseContextLength(b.context) - parseContextLength(a.context));
      break;
    case 'Popularity':
    default:
      break;
  }
  return result;
}

function modelPricingSortValue(model: Model, direction: 'low-to-high' | 'high-to-low'): number {
  if (model.pricing.status === 'unavailable') {
    return direction === 'low-to-high' ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
  }
  return model.pricing.input + model.pricing.output;
}

function parseContextLength(context: string): number {
  if (context === '-') {
    return 0;
  }
  if (context.endsWith('M')) {
    return Number.parseFloat(context) * 1000000;
  }
  if (context.endsWith('k')) {
    return Number.parseFloat(context) * 1000;
  }
  return Number.parseFloat(context);
}
