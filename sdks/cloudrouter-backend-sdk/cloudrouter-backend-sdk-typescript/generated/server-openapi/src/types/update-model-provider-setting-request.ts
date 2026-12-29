/** Update model provider setting request schema exposed by Cloud Router. */
export interface UpdateModelProviderSettingRequest {
  /** Download strategy field on update model provider setting request. */
  downloadStrategy: 'organization_pool' | 'per_upstream';
}
