use serde::{Deserialize, Serialize};

/// Admin pricing plan schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminPricingPlan {
    /// Base price side field on admin pricing plan.
    #[serde(rename = "basePriceSide")]
    pub base_price_side: String,

    /// Charge mode field on admin pricing plan.
    #[serde(rename = "chargeMode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub charge_mode: Option<String>,

    /// Created at field on admin pricing plan.
    #[serde(rename = "createdAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub created_at: Option<String>,

    /// Currency code field on admin pricing plan.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Effective from field on admin pricing plan.
    #[serde(rename = "effectiveFrom")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_from: Option<String>,

    /// Effective to field on admin pricing plan.
    #[serde(rename = "effectiveTo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_to: Option<String>,

    /// Fallback policy field on admin pricing plan.
    #[serde(rename = "fallbackPolicy")]
    pub fallback_policy: String,

    /// Id field on admin pricing plan.
    pub id: String,

    /// Minimum charge amount field on admin pricing plan.
    #[serde(rename = "minimumChargeAmount")]
    pub minimum_charge_amount: String,

    /// Plan code field on admin pricing plan.
    #[serde(rename = "planCode")]
    pub plan_code: String,

    /// Plan name field on admin pricing plan.
    #[serde(rename = "planName")]
    pub plan_name: String,

    /// Rounding mode field on admin pricing plan.
    #[serde(rename = "roundingMode")]
    pub rounding_mode: String,

    /// Settlement mode field on admin pricing plan.
    #[serde(rename = "settlementMode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub settlement_mode: Option<String>,

    /// Status field on admin pricing plan.
    pub status: String,

    /// Updated at field on admin pricing plan.
    #[serde(rename = "updatedAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<String>,

    /// Version field on admin pricing plan.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub version: Option<String>,
}
