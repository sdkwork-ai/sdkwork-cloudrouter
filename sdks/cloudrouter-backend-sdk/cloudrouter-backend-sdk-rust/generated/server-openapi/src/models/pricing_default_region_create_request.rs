use serde::{Deserialize, Serialize};

/// Pricing default region create request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct PricingDefaultRegionCreateRequest {
    /// Catalog key field on pricing default region create request.
    #[serde(rename = "catalogKey")]
    pub catalog_key: String,

    /// Currency code field on pricing default region create request.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Default region code field on pricing default region create request.
    #[serde(rename = "defaultRegionCode")]
    pub default_region_code: String,

    /// Description field on pricing default region create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Effective from field on pricing default region create request.
    #[serde(rename = "effectiveFrom")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_from: Option<String>,

    /// Effective to field on pricing default region create request.
    #[serde(rename = "effectiveTo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_to: Option<String>,

    /// Product code field on pricing default region create request.
    #[serde(rename = "productCode")]
    pub product_code: String,

    /// Provider code field on pricing default region create request.
    #[serde(rename = "providerCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub provider_code: Option<String>,

    /// Resource code field on pricing default region create request.
    #[serde(rename = "resourceCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub resource_code: Option<String>,

    /// Vendor code field on pricing default region create request.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,
}
