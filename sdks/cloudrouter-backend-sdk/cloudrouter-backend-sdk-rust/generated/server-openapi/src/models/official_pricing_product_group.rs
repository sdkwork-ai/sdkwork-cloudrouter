use serde::{Deserialize, Serialize};

use crate::models::{OfficialPricingRate, OfficialPricingRegionOption};

/// Official pricing product group schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingProductGroup {
    /// Available regions field on official pricing product group.
    #[serde(rename = "availableRegions")]
    pub available_regions: Vec<OfficialPricingRegionOption>,

    /// Catalog key field on official pricing product group.
    #[serde(rename = "catalogKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub catalog_key: Option<String>,

    /// Currency code field on official pricing product group.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Default region code field on official pricing product group.
    #[serde(rename = "defaultRegionCode")]
    pub default_region_code: String,

    /// Group codes field on official pricing product group.
    #[serde(rename = "groupCodes")]
    pub group_codes: Vec<String>,

    /// Group key field on official pricing product group.
    #[serde(rename = "groupKey")]
    pub group_key: String,

    /// Price book code field on official pricing product group.
    #[serde(rename = "priceBookCode")]
    pub price_book_code: String,

    /// Price book version field on official pricing product group.
    #[serde(rename = "priceBookVersion")]
    pub price_book_version: String,

    /// Product code field on official pricing product group.
    #[serde(rename = "productCode")]
    pub product_code: String,

    /// Product display name field on official pricing product group.
    #[serde(rename = "productDisplayName")]
    pub product_display_name: String,

    /// Product kind field on official pricing product group.
    #[serde(rename = "productKind")]
    pub product_kind: String,

    /// Provider code field on official pricing product group.
    #[serde(rename = "providerCode")]
    pub provider_code: String,

    /// Rates field on official pricing product group.
    pub rates: Vec<OfficialPricingRate>,

    /// Region code field on official pricing product group.
    #[serde(rename = "regionCode")]
    pub region_code: String,

    /// Region fallback field on official pricing product group.
    #[serde(rename = "regionFallback")]
    pub region_fallback: bool,

    /// Resource code field on official pricing product group.
    #[serde(rename = "resourceCode")]
    pub resource_code: String,

    /// Resource display name field on official pricing product group.
    #[serde(rename = "resourceDisplayName")]
    pub resource_display_name: String,

    /// Resource type field on official pricing product group.
    #[serde(rename = "resourceType")]
    pub resource_type: String,

    /// Vendor code field on official pricing product group.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,
}
