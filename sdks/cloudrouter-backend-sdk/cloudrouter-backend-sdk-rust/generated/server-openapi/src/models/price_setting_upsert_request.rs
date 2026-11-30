use serde::{Deserialize, Serialize};

/// Price setting upsert request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct PriceSettingUpsertRequest {
    /// Effective from field on price setting upsert request.
    #[serde(rename = "effectiveFrom")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_from: Option<String>,

    /// Effective to field on price setting upsert request.
    #[serde(rename = "effectiveTo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_to: Option<String>,

    /// Formula mode field on price setting upsert request.
    #[serde(rename = "formulaMode")]
    pub formula_mode: String,

    /// Markup amount field on price setting upsert request.
    #[serde(rename = "markupAmount")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub markup_amount: Option<String>,

    /// Multiplier field on price setting upsert request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub multiplier: Option<String>,

    /// Official rate code field on price setting upsert request.
    #[serde(rename = "officialRateCode")]
    pub official_rate_code: String,

    /// Pricing plan id field on price setting upsert request.
    #[serde(rename = "pricingPlanId")]
    pub pricing_plan_id: String,

    /// Priority field on price setting upsert request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<String>,

    /// Rule id field on price setting upsert request.
    #[serde(rename = "ruleId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rule_id: Option<String>,

    /// Schedule field on price setting upsert request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub schedule: Option<serde_json::Value>,

    /// Status field on price setting upsert request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<String>,

    /// Unit price override field on price setting upsert request.
    #[serde(rename = "unitPriceOverride")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub unit_price_override: Option<String>,
}
