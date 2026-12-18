/** Register an instance. */
export interface AdminRegistryRegisterRequest {
  /** Base URL. */
  endpoint: string;
  /** Instance. */
  instanceId: string;
  /** Lease TTL seconds. */
  leaseTtlSeconds?: number;
  /** Metadata. */
  metadata?: Record<string, string>;
  /** Priority. */
  priority?: number;
  /** Region. */
  region?: string;
  /** Service. */
  serviceName: string;
  /** Version. */
  version?: string;
  /** Weight. */
  weight?: number;
  /** Zone. */
  zone?: string;
}
