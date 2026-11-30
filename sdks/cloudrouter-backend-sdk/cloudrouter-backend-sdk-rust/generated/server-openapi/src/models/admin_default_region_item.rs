use serde::{Deserialize, Serialize};

/// Admin default region item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminDefaultRegionItem {
    /// Catalog key field on admin default region item.
    #[serde(rename = "catalogKey")]
    pub catalog_key: String,

    /// Created at field on admin default region item.
    #[serde(rename = "createdAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub created_at: Option<String>,

    /// Currency code field on admin default region item.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Default region code field on admin default region item.
    #[serde(rename = "defaultRegionCode")]
    pub default_region_code: String,

    /// Description field on admin default region item.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Effective from field on admin default region item.
    #[serde(rename = "effectiveFrom")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_from: Option<String>,

    /// Effective to field on admin default region item.
    #[serde(rename = "effectiveTo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_to: Option<String>,

    /// Id field on admin default region item.
    pub id: String,

    /// Product code field on admin default region item.
    #[serde(rename = "productCode")]
    pub product_code: String,

    /// Provider code field on admin default region item.
    #[serde(rename = "providerCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub provider_code: Option<String>,

    /// Resource code field on admin default region item.
    #[serde(rename = "resourceCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub resource_code: Option<String>,

    /// Status field on admin default region item.
    pub status: String,

    /// Updated at field on admin default region item.
    #[serde(rename = "updatedAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<String>,

    /// Vendor code field on admin default region item.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,

    /// Version field on admin default region item.
    pub version: String,
}
