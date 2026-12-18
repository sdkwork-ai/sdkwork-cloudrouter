/** Registration result. */
export interface AdminRegistryRegistration {
  /** Base URL. */
  endpoint: string;
  /** Expiry ms. */
  expiresAtMs: number;
  /** Instance. */
  instanceId: string;
  /** Lease. */
  leaseId: string;
}
