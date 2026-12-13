import type { LlmProtocolConfig } from './llm-protocol-config';
import type { UpstreamSupplierModelListEntry } from './upstream-supplier-model-list-entry';

/** Create upstream supplier request schema exposed by Cloud Router. */
export interface CreateUpstreamSupplierRequest {
  /** Adapter code field on create upstream supplier request. */
  adapterCode: string;
  /** Default base url field on create upstream supplier request. */
  defaultBaseUrl?: string | null;
  /** Default vendor code field on create upstream supplier request. */
  defaultVendorCode?: string | null;
  /** Description field on create upstream supplier request. */
  description?: string | null;
  /** Display name field on create upstream supplier request. */
  displayName?: string | null;
  /** Docs url field on create upstream supplier request. */
  docsUrl?: string | null;
  /** Environment field on create upstream supplier request. */
  environment?: number | null;
  /** Model blacklist of vendor + model entries for this supplier. */
  modelBlacklist?: UpstreamSupplierModelListEntry[] | null;
  /** Model whitelist of vendor + model entries for this supplier. */
  modelWhitelist?: UpstreamSupplierModelListEntry[] | null;
  /** Protocols field on create upstream supplier request. */
  protocols: LlmProtocolConfig[];
  /** Region code field on create upstream supplier request. */
  regionCode?: string | null;
  /** Sort order field on create upstream supplier request. */
  sortOrder?: number | null;
  /** Status field on create upstream supplier request. */
  status?: number | null;
  /** Supplier code field on create upstream supplier request. */
  supplierCode?: string | null;
  /** Supplier name field on create upstream supplier request. */
  supplierName: string;
  /** Supplier type field on create upstream supplier request. */
  supplierType: 'official' | 'relay';
  /** Supported vendor codes field on create upstream supplier request. */
  supportedVendorCodes?: string[] | null;
  /** Website url field on create upstream supplier request. */
  websiteUrl?: string | null;
}
