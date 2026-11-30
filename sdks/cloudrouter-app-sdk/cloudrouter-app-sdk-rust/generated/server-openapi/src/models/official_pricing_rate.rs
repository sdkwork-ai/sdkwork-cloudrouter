use serde::{Deserialize, Serialize};

use crate::models::{OfficialPricingFormula, OfficialPricingRateCondition, OfficialPricingRateTier};

/// Official pricing rate schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OfficialPricingRate {
    /// Api format field on official pricing rate.
    #[serde(rename = "apiFormat")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub api_format: Option<String>,

    /// Billability field on official pricing rate.
    pub billability: String,

    /// Calculation mode field on official pricing rate.
    #[serde(rename = "calculationMode")]
    pub calculation_mode: String,

    /// Capabilities field on official pricing rate.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub capabilities: Option<Vec<String>>,

    /// Catalog key field on official pricing rate.
    #[serde(rename = "catalogKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub catalog_key: Option<String>,

    /// Charge timing field on official pricing rate.
    #[serde(rename = "chargeTiming")]
    pub charge_timing: String,

    /// Conditions field on official pricing rate.
    pub conditions: Vec<OfficialPricingRateCondition>,

    /// Context tokens field on official pricing rate.
    #[serde(rename = "contextTokens")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub context_tokens: Option<String>,

    /// Currency code field on official pricing rate.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Effective from field on official pricing rate.
    #[serde(rename = "effectiveFrom")]
    pub effective_from: String,

    /// Effective to field on official pricing rate.
    #[serde(rename = "effectiveTo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_to: Option<String>,

    /// Endpoint code field on official pricing rate.
    #[serde(rename = "endpointCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub endpoint_code: Option<String>,

    /// Formula field on official pricing rate.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub formula: Option<OfficialPricingFormula>,

    /// Group codes field on official pricing rate.
    #[serde(rename = "groupCodes")]
    pub group_codes: Vec<String>,

    /// Input modalities field on official pricing rate.
    #[serde(rename = "inputModalities")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub input_modalities: Option<Vec<String>>,

    /// Max input tokens field on official pricing rate.
    #[serde(rename = "maxInputTokens")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub max_input_tokens: Option<String>,

    /// Max output tokens field on official pricing rate.
    #[serde(rename = "maxOutputTokens")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub max_output_tokens: Option<String>,

    /// Meter code field on official pricing rate.
    #[serde(rename = "meterCode")]
    pub meter_code: String,

    /// Meter display name field on official pricing rate.
    #[serde(rename = "meterDisplayName")]
    pub meter_display_name: String,

    /// Minimum quantity field on official pricing rate.
    #[serde(rename = "minimumQuantity")]
    pub minimum_quantity: String,

    /// Operation code field on official pricing rate.
    #[serde(rename = "operationCode")]
    pub operation_code: String,

    /// Operation display name field on official pricing rate.
    #[serde(rename = "operationDisplayName")]
    pub operation_display_name: String,

    /// Operation kind field on official pricing rate.
    #[serde(rename = "operationKind")]
    pub operation_kind: String,

    /// Output modalities field on official pricing rate.
    #[serde(rename = "outputModalities")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub output_modalities: Option<Vec<String>>,

    /// Price book code field on official pricing rate.
    #[serde(rename = "priceBookCode")]
    pub price_book_code: String,

    /// Price book version field on official pricing rate.
    #[serde(rename = "priceBookVersion")]
    pub price_book_version: String,

    /// Priority field on official pricing rate.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Product code field on official pricing rate.
    #[serde(rename = "productCode")]
    pub product_code: String,

    /// Product display name field on official pricing rate.
    #[serde(rename = "productDisplayName")]
    pub product_display_name: String,

    /// Product kind field on official pricing rate.
    #[serde(rename = "productKind")]
    pub product_kind: String,

    /// Provider code field on official pricing rate.
    #[serde(rename = "providerCode")]
    pub provider_code: String,

    /// Quantity aggregation field on official pricing rate.
    #[serde(rename = "quantityAggregation")]
    pub quantity_aggregation: String,

    /// Quantity kind field on official pricing rate.
    #[serde(rename = "quantityKind")]
    pub quantity_kind: String,

    /// Quantity step field on official pricing rate.
    #[serde(rename = "quantityStep")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub quantity_step: Option<String>,

    /// Rate code field on official pricing rate.
    #[serde(rename = "rateCode")]
    pub rate_code: String,

    /// Rate hash field on official pricing rate.
    #[serde(rename = "rateHash")]
    pub rate_hash: String,

    /// Rate variant field on official pricing rate.
    #[serde(rename = "rateVariant")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rate_variant: Option<String>,

    /// Region code field on official pricing rate.
    #[serde(rename = "regionCode")]
    pub region_code: String,

    /// Resource code field on official pricing rate.
    #[serde(rename = "resourceCode")]
    pub resource_code: String,

    /// Resource type field on official pricing rate.
    #[serde(rename = "resourceType")]
    pub resource_type: String,

    /// Schedule field on official pricing rate.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub schedule: Option<serde_json::Value>,

    /// Source observed at field on official pricing rate.
    #[serde(rename = "sourceObservedAt")]
    pub source_observed_at: String,

    /// Source url field on official pricing rate.
    #[serde(rename = "sourceUrl")]
    pub source_url: String,

    /// Supports json schema field on official pricing rate.
    #[serde(rename = "supportsJsonSchema")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub supports_json_schema: Option<bool>,

    /// Supports streaming field on official pricing rate.
    #[serde(rename = "supportsStreaming")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub supports_streaming: Option<bool>,

    /// Supports tools field on official pricing rate.
    #[serde(rename = "supportsTools")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub supports_tools: Option<bool>,

    /// Tiers field on official pricing rate.
    pub tiers: Vec<OfficialPricingRateTier>,

    /// Unit code field on official pricing rate.
    #[serde(rename = "unitCode")]
    pub unit_code: String,

    /// Unit price field on official pricing rate.
    #[serde(rename = "unitPrice")]
    pub unit_price: String,

    /// Unit size field on official pricing rate.
    #[serde(rename = "unitSize")]
    pub unit_size: String,

    /// Usage scopes field on official pricing rate.
    #[serde(rename = "usageScopes")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub usage_scopes: Option<Vec<String>>,

    /// Vendor code field on official pricing rate.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,
}
