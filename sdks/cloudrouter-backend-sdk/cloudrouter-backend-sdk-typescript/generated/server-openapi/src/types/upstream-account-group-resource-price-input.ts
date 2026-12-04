import type { UpstreamAccountGroupBillingSchedule } from './upstream-account-group-billing-schedule';

/** Upstream account group resource price input schema exposed by Cloud Router. */
export interface UpstreamAccountGroupResourcePriceInput {
  /** Optional peak/off-peak override for this price row. Omit to inherit the account group default schedule. */
  billingSchedule?: UpstreamAccountGroupBillingSchedule;
  /** Catalog key field on upstream account group resource price input. */
  catalogKey?: string | null;
  /** Currency code field on upstream account group resource price input. */
  currencyCode?: string | null;
  /** Effective from field on upstream account group resource price input. */
  effectiveFrom?: string | null;
  /** Effective to field on upstream account group resource price input. */
  effectiveTo?: string | null;
  /** Id field on upstream account group resource price input. */
  id?: string | null;
  /** Markup amount field on upstream account group resource price input. */
  markupAmount?: string | null;
  /** Meter code field on upstream account group resource price input. */
  meterCode?: string | null;
  /** Multiplier field on upstream account group resource price input. */
  multiplier?: string | null;
  /** Operation code field on upstream account group resource price input. */
  operationCode?: string | null;
  /** Price mode field on upstream account group resource price input. */
  priceMode?: string | null;
  /** Provider code field on upstream account group resource price input. */
  providerCode?: string | null;
  /** Region code field on upstream account group resource price input. */
  regionCode?: string | null;
  /** Resource type field on upstream account group resource price input. */
  resourceType?: string | null;
  /** Unit price override field on upstream account group resource price input. */
  unitPriceOverride?: string | null;
}
