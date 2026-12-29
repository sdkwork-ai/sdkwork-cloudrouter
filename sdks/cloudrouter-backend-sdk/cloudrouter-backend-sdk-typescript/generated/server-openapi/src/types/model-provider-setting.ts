/** Model provider setting schema exposed by Cloud Router. */
export interface ModelProviderSetting {
  /** Download strategy field on model provider setting. */
  downloadStrategy: 'organization_pool' | 'per_upstream';
}
