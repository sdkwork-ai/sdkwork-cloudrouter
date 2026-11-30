use serde::{Deserialize, Serialize};

/// Rate card create request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct RateCardCreateRequest {
    /// Effective from field on rate card create request.
    #[serde(rename = "effectiveFrom")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_from: Option<String>,

    /// Effective to field on rate card create request.
    #[serde(rename = "effectiveTo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_to: Option<String>,

    /// Pricing plan id field on rate card create request.
    #[serde(rename = "pricingPlanId")]
    pub pricing_plan_id: String,

    /// Priority field on rate card create request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Status field on rate card create request.
    pub status: String,

    /// Subject code field on rate card create request.
    #[serde(rename = "subjectCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub subject_code: Option<String>,

    /// Subject id field on rate card create request.
    #[serde(rename = "subjectId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub subject_id: Option<String>,

    /// Subject type field on rate card create request.
    #[serde(rename = "subjectType")]
    pub subject_type: String,
}
