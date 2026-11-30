use serde::{Deserialize, Serialize};

use crate::models::{UpstreamRouteExplainCandidate, UpstreamRouteExplainIssue};

/// Upstream account group route explanation schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupRouteExplanation {
    /// Account group id field on upstream account group route explanation.
    #[serde(rename = "accountGroupId")]
    pub account_group_id: String,

    /// Api code field on upstream account group route explanation.
    #[serde(rename = "apiCode")]
    pub api_code: String,

    /// Api key id field on upstream account group route explanation.
    #[serde(rename = "apiKeyId")]
    pub api_key_id: String,

    /// Billing meter field on upstream account group route explanation.
    #[serde(rename = "billingMeter")]
    pub billing_meter: String,

    /// Blocked reasons field on upstream account group route explanation.
    #[serde(rename = "blockedReasons")]
    pub blocked_reasons: Vec<UpstreamRouteExplainIssue>,

    /// Candidate count field on upstream account group route explanation.
    #[serde(rename = "candidateCount")]
    pub candidate_count: i64,

    /// Capability field on upstream account group route explanation.
    pub capability: String,

    /// Catalog key field on upstream account group route explanation.
    #[serde(rename = "catalogKey")]
    pub catalog_key: String,

    /// Group code field on upstream account group route explanation.
    #[serde(rename = "groupCode")]
    pub group_code: String,

    /// Id field on upstream account group route explanation.
    pub id: String,

    /// Model field on upstream account group route explanation.
    pub model: String,

    /// Pricing plan code field on upstream account group route explanation.
    #[serde(rename = "pricingPlanCode")]
    pub pricing_plan_code: String,

    /// Ready field on upstream account group route explanation.
    pub ready: bool,

    /// Resource code field on upstream account group route explanation.
    #[serde(rename = "resourceCode")]
    pub resource_code: String,

    /// Selected candidates field on upstream account group route explanation.
    #[serde(rename = "selectedCandidates")]
    pub selected_candidates: Vec<UpstreamRouteExplainCandidate>,

    /// Source field on upstream account group route explanation.
    pub source: String,

    /// Warnings field on upstream account group route explanation.
    pub warnings: Vec<UpstreamRouteExplainIssue>,
}
