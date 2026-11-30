use serde::{Deserialize, Serialize};

/// Pricing rule update request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct PricingRuleUpdateRequest {
    /// Catalog key field on pricing rule update request.
    #[serde(rename = "catalogKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub catalog_key: Option<String>,

    /// Conditions field on pricing rule update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub conditions: Option<Vec<serde_json::Value>>,

    /// Effective from field on pricing rule update request.
    #[serde(rename = "effectiveFrom")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_from: Option<String>,

    /// Effective to field on pricing rule update request.
    #[serde(rename = "effectiveTo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_to: Option<String>,

    /// Formula mode field on pricing rule update request.
    #[serde(rename = "formulaMode")]
    pub formula_mode: String,

    /// Markup amount field on pricing rule update request.
    #[serde(rename = "markupAmount")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub markup_amount: Option<String>,

    /// Meter code field on pricing rule update request.
    #[serde(rename = "meterCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub meter_code: Option<String>,

    /// Multiplier field on pricing rule update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub multiplier: Option<String>,

    /// Operation code field on pricing rule update request.
    #[serde(rename = "operationCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub operation_code: Option<String>,

    /// Pricing plan id field on pricing rule update request.
    #[serde(rename = "pricingPlanId")]
    pub pricing_plan_id: String,

    /// Priority field on pricing rule update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Product code field on pricing rule update request.
    #[serde(rename = "productCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub product_code: Option<String>,

    /// Provider code field on pricing rule update request.
    #[serde(rename = "providerCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub provider_code: Option<String>,

    /// Region code field on pricing rule update request.
    #[serde(rename = "regionCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub region_code: Option<String>,

    /// Rule code field on pricing rule update request.
    #[serde(rename = "ruleCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rule_code: Option<String>,

    /// Schedule field on pricing rule update request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub schedule: Option<serde_json::Value>,

    /// Status field on pricing rule update request.
    pub status: String,

    /// Unit price override field on pricing rule update request.
    #[serde(rename = "unitPriceOverride")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub unit_price_override: Option<String>,
}
