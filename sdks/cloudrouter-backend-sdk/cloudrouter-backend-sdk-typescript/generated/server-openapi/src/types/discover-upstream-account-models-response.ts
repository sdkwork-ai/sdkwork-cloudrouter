/** Discover upstream account models response schema exposed by Cloud Router. */
export interface DiscoverUpstreamAccountModelsResponse {
  /** Account id field on discover upstream account models response. */
  accountId: string | null;
  /** Auth method code field on discover upstream account models response. */
  authMethodCode: string;
  /** Base url field on discover upstream account models response. */
  baseUrl: string;
  /** Discovered at field on discover upstream account models response. */
  discoveredAt: string;
  /** Latency ms field on discover upstream account models response. */
  latencyMs: string;
  /** Models field on discover upstream account models response. */
  models: string[];
  /** Status code field on discover upstream account models response. */
  statusCode: number;
  /** Supplier code field on discover upstream account models response. */
  supplierCode: string;
  /** Supplier id field on discover upstream account models response. */
  supplierId: string;
}
