/** Discover upstream account models request schema exposed by Cloud Router. */
export interface DiscoverUpstreamAccountModelsRequest {
  /** Account id field on discover upstream account models request. */
  accountId?: string | null;
  /** Api key field on discover upstream account models request. */
  apiKey?: string | null;
  /** Auth method code field on discover upstream account models request. */
  authMethodCode: string;
  /** Base url field on discover upstream account models request. */
  baseUrl: string;
  /** Supplier id field on discover upstream account models request. */
  supplierId: string;
  /** Timeout ms field on discover upstream account models request. */
  timeoutMs?: number | null;
}
