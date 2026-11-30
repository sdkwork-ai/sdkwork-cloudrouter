use serde::{Deserialize, Serialize};

/// Admin pricing rule schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminPricingRule {
    /// Catalog key field on admin pricing rule.
    #[serde(rename = "catalogKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub catalog_key: Option<String>,

    /// Conditions field on admin pricing rule.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub conditions: Option<Vec<serde_json::Value>>,

    /// Created at field on admin pricing rule.
    #[serde(rename = "createdAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub created_at: Option<String>,

    /// Effective from field on admin pricing rule.
    #[serde(rename = "effectiveFrom")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_from: Option<String>,

    /// Effective to field on admin pricing rule.
    #[serde(rename = "effectiveTo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_to: Option<String>,

    /// Formula mode field on admin pricing rule.
    #[serde(rename = "formulaMode")]
    pub formula_mode: String,

    /// Id field on admin pricing rule.
    pub id: String,

    /// Markup amount field on admin pricing rule.
    #[serde(rename = "markupAmount")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub markup_amount: Option<String>,

    /// Meter code field on admin pricing rule.
    #[serde(rename = "meterCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub meter_code: Option<String>,

    /// Multiplier field on admin pricing rule.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub multiplier: Option<String>,

    /// Operation code field on admin pricing rule.
    #[serde(rename = "operationCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub operation_code: Option<String>,

    /// Plan code field on admin pricing rule.
    #[serde(rename = "planCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub plan_code: Option<String>,

    /// Pricing plan id field on admin pricing rule.
    #[serde(rename = "pricingPlanId")]
    pub pricing_plan_id: String,

    /// Priority field on admin pricing rule.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Product code field on admin pricing rule.
    #[serde(rename = "productCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub product_code: Option<String>,

    /// Provider code field on admin pricing rule.
    #[serde(rename = "providerCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub provider_code: Option<String>,

    /// Region code field on admin pricing rule.
    #[serde(rename = "regionCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub region_code: Option<String>,

    /// Rule code field on admin pricing rule.
    #[serde(rename = "ruleCode")]
    pub rule_code: String,

    /// Schedule field on admin pricing rule.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub schedule: Option<serde_json::Value>,

    /// Status field on admin pricing rule.
    pub status: String,

    /// Unit price override field on admin pricing rule.
    #[serde(rename = "unitPriceOverride")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub unit_price_override: Option<String>,

    /// Updated at field on admin pricing rule.
    #[serde(rename = "updatedAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<String>,
}
