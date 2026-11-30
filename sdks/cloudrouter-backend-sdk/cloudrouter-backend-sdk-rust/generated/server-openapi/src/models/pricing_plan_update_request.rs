use serde::{Deserialize, Serialize};

/// Pricing plan update request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct PricingPlanUpdateRequest {
    /// Base price side field on pricing plan update request.
    #[serde(rename = "basePriceSide")]
    pub base_price_side: String,

    /// Charge mode field on pricing plan update request.
    #[serde(rename = "chargeMode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub charge_mode: Option<String>,

    /// Currency code field on pricing plan update request.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Effective from field on pricing plan update request.
    #[serde(rename = "effectiveFrom")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_from: Option<String>,

    /// Effective to field on pricing plan update request.
    #[serde(rename = "effectiveTo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_to: Option<String>,

    /// Minimum charge amount field on pricing plan update request.
    #[serde(rename = "minimumChargeAmount")]
    pub minimum_charge_amount: String,

    /// Plan code field on pricing plan update request.
    #[serde(rename = "planCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub plan_code: Option<String>,

    /// Plan name field on pricing plan update request.
    #[serde(rename = "planName")]
    pub plan_name: String,

    /// Rounding mode field on pricing plan update request.
    #[serde(rename = "roundingMode")]
    pub rounding_mode: String,

    /// Settlement mode field on pricing plan update request.
    #[serde(rename = "settlementMode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub settlement_mode: Option<String>,

    /// Status field on pricing plan update request.
    pub status: String,
}
