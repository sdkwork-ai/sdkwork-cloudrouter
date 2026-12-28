import type { UpstreamAccountGroupModelListEntry } from './upstream-account-group-model-list-entry';

/** Upstream account membership schema exposed by Cloud Router. */
export interface UpstreamAccountMembership {
  /** Account group id field on upstream account membership. */
  accountGroupId: string;
  /** Enabled field on upstream account membership. */
  enabled: boolean;
  /** Id field on upstream account membership. */
  id: string;
  /** Priority field on upstream account membership. */
  priority: number;
  /** Routing weight field on upstream account membership. */
  routingWeight: number;
  /** Status field on upstream account membership. */
  status: number;
  /** Per-membership supported model lists. Same shape as the group declaration: an entry with an empty models array supports every model of that vendor, and an empty array (the default) means the membership is not configured and the group declaration stays the fallback. When configured it overrides the group list for this account in this group. */
  supportedModels: UpstreamAccountGroupModelListEntry[];
}
