import type { UpstreamAccountGroupModelListEntry } from './upstream-account-group-model-list-entry';

/** Upstream account group initialization preview response schema exposed by Cloud Router. */
export interface UpstreamAccountGroupInitializationPreviewResponse {
  /** Models field on upstream account group initialization preview response. */
  models: UpstreamAccountGroupModelListEntry[];
  /** Vendors field on upstream account group initialization preview response. */
  vendors: string[];
}
