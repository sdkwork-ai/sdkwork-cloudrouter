/** Replaces the defaults and the selected environment override. */
export interface AdminCorsSettingsUpdateRequest {
  /** Removes the selected environment override (inherits the defaults). */
  clearEnvironmentOverride?: boolean;
  /** Defaults applied to every environment; omitted flags inherit the deployment posture. */
  defaults: { allowAllOrigins?: boolean; allowCredentials?: boolean; allowedOrigins: string[]; };
  /** Environment override to edit; defaults to the running environment. */
  environment?: string;
  /** Override of the selected environment; omitted flags inherit the defaults. */
  environmentOverride?: { allowAllOrigins?: boolean; allowCredentials?: boolean; allowedOrigins: string[]; };
  /** Optimistic-concurrency guard; a stale value is rejected with 409. */
  expectedVersion?: string;
}
