/** Platform CORS policy document and its layered effective view. */
export interface AdminCorsSettingsResponse {
  /** Timestamp of the applied document snapshot. */
  appliedAt?: string;
  /** Per-process cache window before a saved change is re-read. */
  cacheTtlSeconds: number;
  /** Console-managed defaults applied to every environment. */
  defaults: { allowAllOrigins?: boolean; allowCredentials?: boolean; allowedOrigins: string[]; };
  /** Read-only deployment floor merged from configuration. */
  deployment: { allowAllOrigins?: boolean; allowCredentials?: boolean; allowedOrigins: string[]; };
  /** Merged policy applied by the edge right now. */
  effective: { allowAllOrigins: boolean; allowCredentials: boolean; allowedOrigins: string[]; };
  /** Lifecycle environment the effective policy resolves for. */
  environment: string;
  /** Lifecycle environments the console can target. */
  environmentOptions: string[];
  /** Override of the selected environment, when one is declared. */
  environmentOverride?: { allowAllOrigins?: boolean; allowCredentials?: boolean; allowedOrigins: string[]; };
  /** Effective origins with the layer each one came from. */
  origins: ({ origin: string; source: 'deployment' | 'policyDefault' | 'environment'; })[];
  /** Whether the environment applies the production CORS posture. */
  productionLike: boolean;
  /** Document version (change signal); int64 serialized as a decimal string. */
  version: string;
}
