/** App routing supported model entry schema exposed by Cloud Router. */
export interface AppRoutingSupportedModelEntry {
  /** Model spellings this vendor entry serves (catalog key and/or bare model id). Empty means every model of the vendor is served. */
  models: string[];
  /** Vendor code field on app routing supported model entry. */
  vendorCode: string;
}
