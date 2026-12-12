import type { AppRoutingSupportedModelEntry } from './app-routing-supported-model-entry';

/** App routing account group schema exposed by Cloud Router. */
export interface AppRoutingAccountGroup {
  /** Authorized field on app routing account group. */
  authorized: boolean;
  /** Available account count field on app routing account group. */
  availableAccountCount: string;
  /** Description field on app routing account group. */
  description: string;
  /** Fallback mode field on app routing account group. */
  fallbackMode: string;
  /** Group code field on app routing account group. */
  groupCode: string;
  /** Group name field on app routing account group. */
  groupName: string;
  /** Id field on app routing account group. */
  id: string;
  /** Member account count field on app routing account group. */
  memberAccountCount: string;
  /** Modalities field on app routing account group. */
  modalities?: ('text' | 'audio' | 'image' | 'video' | 'music')[];
  /** Resource codes field on app routing account group. */
  resourceCodes: string[];
  /** Resource group codes field on app routing account group. */
  resourceGroupCodes: string[];
  /** Routing strategy field on app routing account group. */
  routingStrategy: string;
  /** Sale multiplier field on app routing account group. */
  saleMultiplier: string;
  /** Status field on app routing account group. */
  status: 'enabled' | 'disabled';
  /** Per-vendor model support declaration from ai_upstream_account_group.supported_models. An entry whose models list is empty means the group serves every model of that vendor. Model spellings follow the catalog key (vendor/model) and the bare model id. */
  supportedModels: AppRoutingSupportedModelEntry[];
  /** Vendor codes this group declares it serves, from ai_upstream_account_group.supported_vendors. Empty means the group declares no vendor restriction. */
  supportedVendors: string[];
  /** Tags field on app routing account group. */
  tags?: ('stable' | 'hot' | 'recommended' | 'promotion' | 'new' | 'premium' | 'high_value' | 'official' | 'beta' | 'limited')[];
  /** Vendor code field on app routing account group. */
  vendorCode?: string | null;
}
