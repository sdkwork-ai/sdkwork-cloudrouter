use serde::{Deserialize, Serialize};

/// Upstream route explain candidate schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamRouteExplainCandidate {
    /// Account group code field on upstream route explain candidate.
    #[serde(rename = "accountGroupCode")]
    pub account_group_code: String,

    /// Account group id field on upstream route explain candidate.
    #[serde(rename = "accountGroupId")]
    pub account_group_id: String,

    /// Account id field on upstream route explain candidate.
    #[serde(rename = "accountId")]
    pub account_id: String,

    /// Api code field on upstream route explain candidate.
    #[serde(rename = "apiCode")]
    pub api_code: String,

    /// Catalog key field on upstream route explain candidate.
    #[serde(rename = "catalogKey")]
    pub catalog_key: String,

    /// Kind field on upstream route explain candidate.
    pub kind: String,

    /// Pricing plan code field on upstream route explain candidate.
    #[serde(rename = "pricingPlanCode")]
    pub pricing_plan_code: String,

    /// Provider model field on upstream route explain candidate.
    #[serde(rename = "providerModel")]
    pub provider_model: String,

    /// Region code field on upstream route explain candidate.
    #[serde(rename = "regionCode")]
    pub region_code: String,

    /// Requested model field on upstream route explain candidate.
    #[serde(rename = "requestedModel")]
    pub requested_model: String,

    /// Supplier code field on upstream route explain candidate.
    #[serde(rename = "supplierCode")]
    pub supplier_code: String,

    /// Timeout ms field on upstream route explain candidate.
    #[serde(rename = "timeoutMs")]
    pub timeout_ms: String,
}
