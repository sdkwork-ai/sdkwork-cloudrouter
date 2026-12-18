/** Discovery preview. */
export interface AdminRegistryDiscoverResponse {
  /** Service. */
  serviceName: string;
  /** Targets. */
  targets: { endpoint: string; instanceId: string; priority: number; status: string; weight: number; }[];
}
