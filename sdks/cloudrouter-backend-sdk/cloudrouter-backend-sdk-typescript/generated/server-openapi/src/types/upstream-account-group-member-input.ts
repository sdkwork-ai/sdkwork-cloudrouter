import type { UpstreamAccountGroupModelListEntry } from './upstream-account-group-model-list-entry';

/** Upstream account group member input schema exposed by Cloud Router. */
export interface UpstreamAccountGroupMemberInput {
  /** Account id field on upstream account group member input. */
  accountId: string;
  /** Enabled field on upstream account group member input. */
  enabled?: boolean | null;
  /** Priority field on upstream account group member input. */
  priority?: number | null;
  /** Routing weight field on upstream account group member input. */
  routingWeight?: number | null;
  /** Status field on upstream account group member input. */
  status?: number | null;
  /** Per-membership supported model lists. Same shape as the group declaration: an entry with an empty models array supports every model of that vendor, and an empty array (or omitted field) means the membership is not configured and the group declaration stays the fallback. */
  supportedModels?: UpstreamAccountGroupModelListEntry[];
}
