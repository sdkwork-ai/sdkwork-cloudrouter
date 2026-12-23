import type { UpstreamAccountGroupModelListEntry } from './upstream-account-group-model-list-entry';

/** Create upstream account membership input schema exposed by Cloud Router. */
export interface CreateUpstreamAccountMembershipInput {
  /** Enabled field on create upstream account membership input. */
  enabled?: boolean | null;
  /** Group id field on create upstream account membership input. */
  groupId: string;
  /** Priority field on create upstream account membership input. */
  priority?: number | null;
  /** Routing weight field on create upstream account membership input. */
  routingWeight?: number | null;
  /** Supported models field on create upstream account membership input. */
  supportedModels?: UpstreamAccountGroupModelListEntry[];
}
