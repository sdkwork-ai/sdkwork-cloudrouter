import type { OfficialPricingRate } from '../types/pricing';
import { compareKeyOf } from '../types/compare';
import { pricingRateVariantKey, type PricingRateVariantKey } from '../types/pricingVariant';

/** Minimal projection of the models catalog item fields the comparator needs. */
export interface CompareModelReferencePrice {
  regionCode: string;
  /** Stable billing meter code (the row identity shared across models). */
  billingMeter: string;
  /** Catalog-side display name, only used as the last-resort label fallback. */
  meterDisplayName: string;
  unitPrice: string;
  currency: string;
  variant: PricingRateVariantKey;
}

export interface CompareModel {
  key: string;
  vendorCode: string;
  modelId: string;
  displayName: string;
  vendor: string;
  inputModalities: string[];
  outputModalities: string[];
  contextTokens: string | null;
  maxOutputTokens: string | null;
  supportsStreaming: boolean | null;
  supportsTools: boolean | null;
  supportsJsonSchema: boolean | null;
  usageScopes: string[];
  prices: CompareModelReferencePrice[];
}

const MAX_COMPARE_MODELS = 6;

/**
 * Builds the compare rows directly from the official pricing rates the user
 * selected in the pricing table. Earlier revisions called the models catalog
 * SDK for `officialReferencePrices`, but that surface is empty for the
 * currently onboarded vendors, so the drawer rendered no prices at all.
 *
 * All capability fields (modalities, context window, feature flags, scopes) and
 * all price rows already live on `OfficialPricingRate`, so we project them into
 * the shape `PricingCompareDrawer` renders without a second network round-trip.
 */
export function buildCompareModels(selections: readonly OfficialPricingRate[]): CompareModel[] {
  const orderedKeys: string[] = [];
  const buckets = new Map<string, OfficialPricingRate[]>();
  for (const rate of selections.slice(0, MAX_COMPARE_MODELS * 64)) {
    const key = compareKeyOf(rate);
    const list = buckets.get(key);
    if (list) {
      list.push(rate);
    } else {
      orderedKeys.push(key);
      buckets.set(key, [rate]);
    }
  }

  const result: CompareModel[] = [];
  for (const key of orderedKeys) {
    const rates = buckets.get(key)!;
    if (rates.length === 0) continue;
    const head = rates[0];
    const model: CompareModel = {
      key,
      vendorCode: head.vendorCode,
      modelId: head.resourceCode,
      displayName: head.productDisplayName || head.resourceCode,
      vendor: head.providerCode || head.vendorCode,
      inputModalities: distinct(readStrings(head.inputModalities)),
      outputModalities: distinct(readStrings(head.outputModalities)),
      contextTokens: nullOr(head.contextTokens),
      maxOutputTokens: nullOr(head.maxOutputTokens),
      supportsStreaming: nullOrBool(head.supportsStreaming),
      supportsTools: nullOrBool(head.supportsTools),
      supportsJsonSchema: nullOrBool(head.supportsJsonSchema),
      usageScopes: distinct(readStrings(head.usageScopes)),
      prices: [],
    };

    // Merge any newer capability overrides from subsequent rates (e.g. a first
    // input-token row may not list output modalities that appear on an
    // output-token row for the same model).
    for (const rate of rates) {
      mergeCapabilities(model, rate);
    }

    // Dedupe by region + meter + currency + variant: time-window variants are
    // distinct official prices and must both survive into the compare drawer.
    const seen = new Set<string>();
    for (const rate of rates) {
      // Key on the stable meter code (never the localized or catalog display
      // name): the drawer joins rows on this value, and a single meter must not
      // split into two rows when a sibling rate carries a catalog display name.
      const meterCode = rate.meterCode.trim();
      const meter = meterCode || rate.meterDisplayName?.trim() || '';
      const region = rate.regionCode.trim();
      const currency = rate.currencyCode.trim();
      const variant = pricingRateVariantKey(rate);
      const dedupeKey = `${region} ${meter} ${currency} ${variant}`;
      if (!region || !meter || !rate.unitPrice || !currency || seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      model.prices.push({
        regionCode: region,
        billingMeter: meter,
        meterDisplayName: rate.meterDisplayName?.trim() ?? '',
        unitPrice: rate.unitPrice,
        currency,
        variant,
      });
    }

    result.push(model);
  }
  return result;
}

function mergeCapabilities(model: CompareModel, rate: OfficialPricingRate): void {
  pushUnique(model.inputModalities, readStrings(rate.inputModalities));
  pushUnique(model.outputModalities, readStrings(rate.outputModalities));
  pushUnique(model.usageScopes, readStrings(rate.usageScopes));
  if (model.contextTokens === null) model.contextTokens = nullOr(rate.contextTokens);
  if (model.maxOutputTokens === null) model.maxOutputTokens = nullOr(rate.maxOutputTokens);
  if (model.supportsStreaming === null) model.supportsStreaming = nullOrBool(rate.supportsStreaming);
  if (model.supportsTools === null) model.supportsTools = nullOrBool(rate.supportsTools);
  if (model.supportsJsonSchema === null) model.supportsJsonSchema = nullOrBool(rate.supportsJsonSchema);
}

function pushUnique(target: string[], values: string[]): void {
  for (const value of values) {
    if (!target.includes(value)) target.push(value);
  }
}

function distinct(values: string[]): string[] {
  return [...new Set(values)];
}

function readStrings(values: readonly string[] | null | undefined): string[] {
  if (!values) return [];
  return values.map((v) => v.trim()).filter((v) => v.length > 0);
}

function nullOr(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nullOrBool(value: boolean | null | undefined): boolean | null {
  return typeof value === 'boolean' ? value : null;
}
