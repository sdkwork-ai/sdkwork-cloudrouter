import type { UpstreamAccountGroupBillingSchedule } from './upstream-account-group-billing-schedule';

/** Update upstream account group request schema exposed by Cloud Router. */
export interface UpdateUpstreamAccountGroupRequest {
  /** Peak/off-peak schedule of the group. Omit to keep the stored schedule; send null to clear it. */
  billingSchedule?: UpstreamAccountGroupBillingSchedule;
  /** Description field on update upstream account group request. */
  description?: string | null;
  /** Environment field on update upstream account group request. */
  environment?: number | null;
  /** Fallback mode field on update upstream account group request. */
  fallbackMode?: 'none' | 'sequential' | 'same_supplier' | 'cross_supplier' | null;
  /** Group name field on update upstream account group request. */
  groupName?: string;
  /** Group type field on update upstream account group request. */
  groupType?: 'mixed' | 'llm' | 'image' | 'video' | 'audio' | 'music' | 'other' | null;
  /** Set true to promote this group to the single default group of the tenant and organization scope; the previous default is cleared. Setting false is rejected because exactly one default must exist. */
  isDefault?: boolean;
  /** Modalities field on update upstream account group request. */
  modalities?: ('text' | 'audio' | 'image' | 'video' | 'music')[] | null;
  /** Model blacklist of this group. Vendor + model entries the whole group is forbidden to serve. An entry with an empty models array forbids every model of the vendor. The blacklist wins over the whitelist. */
  modelBlacklist?: { models: string[]; vendorCode: string; }[] | null;
  /** Model whitelist of this group. When non-empty, the group serves only matching vendor + model entries. An entry with an empty models array allows every model of the vendor. */
  modelWhitelist?: { models: string[]; vendorCode: string; }[] | null;
  /** Priority field on update upstream account group request. */
  priority?: number | null;
  /** Routing strategy field on update upstream account group request. */
  routingStrategy?: 'weighted' | 'round_robin' | 'least_latency' | 'least_cost' | 'quality_first' | 'failover' | null;
  /** Sale multiplier field on update upstream account group request. */
  saleMultiplier?: string | null;
  /** Status field on update upstream account group request. */
  status?: number | null;
  /** Per-vendor model lists this group declares it serves. An entry with an empty models array means every model of that vendor. */
  supportedModels?: { models: string[]; vendorCode: string; }[] | null;
  /** Vendor codes this group declares it serves, lowercase and deduplicated. Empty means the group is not vendor-constrained. */
  supportedVendors?: string[] | null;
  /** Tags field on update upstream account group request. */
  tags?: ('stable' | 'hot' | 'recommended' | 'promotion' | 'new' | 'premium' | 'high_value' | 'official' | 'beta' | 'limited')[] | null;
}
