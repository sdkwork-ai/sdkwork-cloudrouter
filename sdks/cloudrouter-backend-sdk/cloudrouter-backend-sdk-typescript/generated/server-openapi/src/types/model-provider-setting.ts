import type { ModelProviderGroupDisplayName } from './model-provider-group-display-name';

/** Model provider setting schema exposed by Cloud Router. */
export interface ModelProviderSetting {
  /** Download strategy field on model provider setting. */
  downloadStrategy: 'organization_pool' | 'per_upstream';
  /** Groups field on model provider setting. */
  groups: ModelProviderGroupDisplayName[];
}
