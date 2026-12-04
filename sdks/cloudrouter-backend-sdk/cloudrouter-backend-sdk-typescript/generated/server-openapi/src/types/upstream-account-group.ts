import type { UpstreamAccountGroupBillingSchedule } from './upstream-account-group-billing-schedule';
import type { UpstreamAccountGroupModelListEntry } from './upstream-account-group-model-list-entry';

/** Upstream account group schema exposed by Cloud Router. */
export interface UpstreamAccountGroup {
  /** Structured peak/off-peak schedule of the group: IANA time zone, weekly peak windows and holiday dates. Null when the group has no schedule configured. */
  billingSchedule?: UpstreamAccountGroupBillingSchedule | null;
  /** Description field on upstream account group. */
  description: string | null;
  /** Environment field on upstream account group. */
  environment: number | null;
  /** Fallback mode field on upstream account group. */
  fallbackMode: 'none' | 'sequential' | 'same_supplier' | 'cross_supplier';
  /** Group code field on upstream account group. */
  groupCode: string;
  /** Group name field on upstream account group. */
  groupName: string;
  /** Group name i18n field on upstream account group. */
  groupNameI18n?: string | null;
  /** Group type field on upstream account group. */
  groupType: 'mixed' | 'llm' | 'image' | 'video' | 'audio' | 'music' | 'other';
  /** Id field on upstream account group. */
  id: string;
  /** Whether this group is the single default group of the tenant and organization scope. */
  isDefault: boolean;
  /** Accounts currently bound to this group, so a group list renders counts without one member request per group. */
  memberCount: string;
  /** Modalities field on upstream account group. */
  modalities?: ('text' | 'audio' | 'image' | 'video' | 'music')[];
  /** Model blacklist of this group. Vendor + model entries the whole group is forbidden to serve. An entry with an empty models array forbids every model of the vendor. The blacklist wins over the whitelist. */
  modelBlacklist?: UpstreamAccountGroupModelListEntry[];
  /** Model whitelist of this group. When non-empty, the group serves only matching vendor + model entries. An entry with an empty models array allows every model of the vendor. */
  modelWhitelist?: UpstreamAccountGroupModelListEntry[];
  /** Priority field on upstream account group. */
  priority: number;
  /** Routing strategy field on upstream account group. */
  routingStrategy: 'weighted' | 'round_robin' | 'least_latency' | 'least_cost' | 'quality_first' | 'failover';
  /** Sale multiplier field on upstream account group. */
  saleMultiplier: string;
  /** Status field on upstream account group. */
  status: number;
  /** Per-vendor model lists this group declares it serves. An entry with an empty models array means every model of that vendor. */
  supportedModels: UpstreamAccountGroupModelListEntry[];
  /** Vendor codes this group declares it serves, lowercase and deduplicated. Empty means the group is not vendor-constrained. */
  supportedVendors: string[];
  /** Tags field on upstream account group. */
  tags: string[];
  /** Version field on upstream account group. */
  version: string;
}
