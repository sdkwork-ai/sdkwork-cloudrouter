use serde::{Deserialize, Serialize};

/// Payment provider inventory item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct PaymentProviderInventoryItem {
    /// Capabilities field on payment provider inventory item.
    pub capabilities: Vec<String>,

    /// Created at field on payment provider inventory item.
    #[serde(rename = "createdAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub created_at: Option<String>,

    /// Display name field on payment provider inventory item.
    #[serde(rename = "displayName")]
    pub display_name: String,

    /// Id field on payment provider inventory item.
    pub id: String,

    /// Provider code field on payment provider inventory item.
    #[serde(rename = "providerCode")]
    pub provider_code: String,

    /// Provider type field on payment provider inventory item.
    #[serde(rename = "providerType")]
    pub provider_type: String,

    /// Sort order field on payment provider inventory item.
    #[serde(rename = "sortOrder")]
    pub sort_order: i64,

    /// Status field on payment provider inventory item.
    pub status: String,

    /// Supported countries field on payment provider inventory item.
    #[serde(rename = "supportedCountries")]
    pub supported_countries: Vec<String>,

    /// Supported currencies field on payment provider inventory item.
    #[serde(rename = "supportedCurrencies")]
    pub supported_currencies: Vec<String>,

    /// Updated at field on payment provider inventory item.
    #[serde(rename = "updatedAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<String>,
}
