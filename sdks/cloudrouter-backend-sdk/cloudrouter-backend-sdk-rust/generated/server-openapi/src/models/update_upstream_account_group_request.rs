use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupBillingSchedule};

/// Update upstream account group request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpdateUpstreamAccountGroupRequest {
    /// Peak/off-peak schedule of the group. Omit to keep the stored schedule; send null to clear it.
    #[serde(rename = "billingSchedule")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub billing_schedule: Option<UpstreamAccountGroupBillingSchedule>,

    /// Description field on update upstream account group request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Environment field on update upstream account group request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub environment: Option<i64>,

    /// Fallback mode field on update upstream account group request.
    #[serde(rename = "fallbackMode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub fallback_mode: Option<String>,

    /// Group name field on update upstream account group request.
    #[serde(rename = "groupName")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub group_name: Option<String>,

    /// Group type field on update upstream account group request.
    #[serde(rename = "groupType")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub group_type: Option<String>,

    /// Set true to promote this group to the single default group of the tenant and organization scope; the previous default is cleared. Setting false is rejected because exactly one default must exist.
    #[serde(rename = "isDefault")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub is_default: Option<bool>,

    /// Modalities field on update upstream account group request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub modalities: Option<Vec<String>>,

    /// Model blacklist of this group. Vendor + model entries the whole group is forbidden to serve. An entry with an empty models array forbids every model of the vendor. The blacklist wins over the whitelist.
    #[serde(rename = "modelBlacklist")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub model_blacklist: Option<Vec<serde_json::Value>>,

    /// Model whitelist of this group. When non-empty, the group serves only matching vendor + model entries. An entry with an empty models array allows every model of the vendor.
    #[serde(rename = "modelWhitelist")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub model_whitelist: Option<Vec<serde_json::Value>>,

    /// Priority field on update upstream account group request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub priority: Option<i64>,

    /// Routing strategy field on update upstream account group request.
    #[serde(rename = "routingStrategy")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub routing_strategy: Option<String>,

    /// Sale multiplier field on update upstream account group request.
    #[serde(rename = "saleMultiplier")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sale_multiplier: Option<String>,

    /// Status field on update upstream account group request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<i64>,

    /// Per-vendor model lists this group declares it serves. An entry with an empty models array means every model of that vendor.
    #[serde(rename = "supportedModels")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub supported_models: Option<Vec<serde_json::Value>>,

    /// Vendor codes this group declares it serves, lowercase and deduplicated. Empty means the group is not vendor-constrained.
    #[serde(rename = "supportedVendors")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub supported_vendors: Option<Vec<String>>,

    /// Tags field on update upstream account group request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tags: Option<Vec<String>>,
}
