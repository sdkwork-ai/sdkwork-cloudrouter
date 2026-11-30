use serde::{Deserialize, Serialize};

/// Official catalog rate row a price setting anchors on, loaded under the official catalog scope (0, 0) with an active official_reference book.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminOfficialRateAnchor {
    /// Catalog key of the anchored official rate (empty when the resource has no model catalog identity).
    #[serde(rename = "catalogKey")]
    pub catalog_key: String,

    /// ISO 4217 currency of the official unit price.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Official rate window start (ISO 8601).
    #[serde(rename = "effectiveFrom")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_from: Option<String>,

    /// Official rate window end (ISO 8601); null when open-ended.
    #[serde(rename = "effectiveTo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_to: Option<String>,

    /// Meter code of the anchored official rate.
    #[serde(rename = "meterCode")]
    pub meter_code: String,

    /// Display name of the meter.
    #[serde(rename = "meterDisplayName")]
    pub meter_display_name: String,

    /// Operation code of the anchored official rate.
    #[serde(rename = "operationCode")]
    pub operation_code: String,

    /// Product code of the anchored official rate.
    #[serde(rename = "productCode")]
    pub product_code: String,

    /// Provider code of the anchored official rate.
    #[serde(rename = "providerCode")]
    pub provider_code: String,

    /// Official rate code that anchors the price setting.
    #[serde(rename = "rateCode")]
    pub rate_code: String,

    /// Region code the official rate is published in.
    #[serde(rename = "regionCode")]
    pub region_code: String,

    /// Resource code of the anchored official rate.
    #[serde(rename = "resourceCode")]
    pub resource_code: String,

    /// Resource type of the anchored official rate.
    #[serde(rename = "resourceType")]
    pub resource_type: String,

    /// Billing unit code.
    #[serde(rename = "unitCode")]
    pub unit_code: String,

    /// Official single-unit reference price in the catalog currency.
    #[serde(rename = "unitPrice")]
    pub unit_price: String,

    /// Units consumed per billing step.
    #[serde(rename = "unitSize")]
    pub unit_size: String,

    /// Vendor code of the anchored official rate.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,
}
