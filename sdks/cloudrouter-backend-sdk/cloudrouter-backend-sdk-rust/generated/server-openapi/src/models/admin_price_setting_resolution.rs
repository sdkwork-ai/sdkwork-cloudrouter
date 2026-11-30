use serde::{Deserialize, Serialize};

use crate::models::{AdminOfficialRateAnchor, AdminPricingRule};

/// Admin price setting resolution schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminPriceSettingResolution {
    /// Currency code field on admin price setting resolution.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Official field on admin price setting resolution.
    pub official: AdminOfficialRateAnchor,

    /// Pricing plan code field on admin price setting resolution.
    #[serde(rename = "pricingPlanCode")]
    pub pricing_plan_code: String,

    /// Pricing plan id field on admin price setting resolution.
    #[serde(rename = "pricingPlanId")]
    pub pricing_plan_id: String,

    /// Region code field on admin price setting resolution.
    #[serde(rename = "regionCode")]
    pub region_code: String,

    /// Region fallback field on admin price setting resolution.
    #[serde(rename = "regionFallback")]
    pub region_fallback: bool,

    /// Resolved unit price field on admin price setting resolution.
    #[serde(rename = "resolvedUnitPrice")]
    pub resolved_unit_price: String,

    /// Rule field on admin price setting resolution.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rule: Option<AdminPricingRule>,

    /// Source field on admin price setting resolution.
    pub source: String,
}
