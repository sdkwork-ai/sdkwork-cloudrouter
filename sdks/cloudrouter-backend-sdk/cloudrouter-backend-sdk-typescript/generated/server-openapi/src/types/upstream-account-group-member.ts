import type { UpstreamAccountGroupModelListEntry } from './upstream-account-group-model-list-entry';

/** Upstream account group member schema exposed by Cloud Router. */
export interface UpstreamAccountGroupMember {
  /** Account code field on upstream account group member. */
  accountCode: string;
  /** Account id field on upstream account group member. */
  accountId: string;
  /** Account name field on upstream account group member. */
  accountName: string;
  /** Enabled field on upstream account group member. */
  enabled: boolean;
  /** Id field on upstream account group member. */
  id: string;
  /** Priority field on upstream account group member. */
  priority: number;
  /** Routing weight field on upstream account group member. */
  routingWeight: number;
  /** Status field on upstream account group member. */
  status: number;
  /** Per-membership supported model lists. Same shape as the group declaration: an entry with an empty models array supports every model of that vendor, and an empty array (the default) means the membership is not configured and the group declaration stays the fallback. When configured it overrides the group list for this account in this group. */
  supportedModels: UpstreamAccountGroupModelListEntry[];
}
