use serde::{Deserialize, Serialize};

/// Admin rate card schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRateCard {
    /// Created at field on admin rate card.
    #[serde(rename = "createdAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub created_at: Option<String>,

    /// Effective from field on admin rate card.
    #[serde(rename = "effectiveFrom")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_from: Option<String>,

    /// Effective to field on admin rate card.
    #[serde(rename = "effectiveTo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_to: Option<String>,

    /// Id field on admin rate card.
    pub id: String,

    /// Plan code field on admin rate card.
    #[serde(rename = "planCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub plan_code: Option<String>,

    /// Plan name field on admin rate card.
    #[serde(rename = "planName")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub plan_name: Option<String>,

    /// Pricing plan id field on admin rate card.
    #[serde(rename = "pricingPlanId")]
    pub pricing_plan_id: String,

    /// Priority field on admin rate card.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Status field on admin rate card.
    pub status: String,

    /// Subject code field on admin rate card.
    #[serde(rename = "subjectCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub subject_code: Option<String>,

    /// Subject id field on admin rate card.
    #[serde(rename = "subjectId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub subject_id: Option<String>,

    /// Subject type field on admin rate card.
    #[serde(rename = "subjectType")]
    pub subject_type: String,

    /// Updated at field on admin rate card.
    #[serde(rename = "updatedAt")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub updated_at: Option<String>,
}
