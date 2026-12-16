use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupBillingSchedule, UpstreamAccountGroupModelListEntry};

/// Upstream account group schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroup {
    /// Structured peak/off-peak schedule of the group: IANA time zone, weekly peak windows and holiday dates. Null when the group has no schedule configured.
    #[serde(rename = "billingSchedule")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub billing_schedule: Option<UpstreamAccountGroupBillingSchedule>,

    /// Description field on upstream account group.
    pub description: String,

    /// Environment field on upstream account group.
    pub environment: i64,

    /// Fallback mode field on upstream account group.
    #[serde(rename = "fallbackMode")]
    pub fallback_mode: String,

    /// Group code field on upstream account group.
    #[serde(rename = "groupCode")]
    pub group_code: String,

    /// Group name field on upstream account group.
    #[serde(rename = "groupName")]
    pub group_name: String,

    /// Group name i18n field on upstream account group.
    #[serde(rename = "groupNameI18n")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub group_name_i18n: Option<String>,

    /// Group type field on upstream account group.
    #[serde(rename = "groupType")]
    pub group_type: String,

    /// Id field on upstream account group.
    pub id: String,

    /// Whether this group is the single default group of the tenant and organization scope.
    #[serde(rename = "isDefault")]
    pub is_default: bool,

    /// Modalities field on upstream account group.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub modalities: Option<Vec<String>>,

    /// Model blacklist of this group. Vendor + model entries the whole group is forbidden to serve. An entry with an empty models array forbids every model of the vendor. The blacklist wins over the whitelist.
    #[serde(rename = "modelBlacklist")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub model_blacklist: Option<Vec<UpstreamAccountGroupModelListEntry>>,

    /// Model whitelist of this group. When non-empty, the group serves only matching vendor + model entries. An entry with an empty models array allows every model of the vendor.
    #[serde(rename = "modelWhitelist")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub model_whitelist: Option<Vec<UpstreamAccountGroupModelListEntry>>,

    /// Priority field on upstream account group.
    pub priority: i64,

    /// Routing strategy field on upstream account group.
    #[serde(rename = "routingStrategy")]
    pub routing_strategy: String,

    /// Sale multiplier field on upstream account group.
    #[serde(rename = "saleMultiplier")]
    pub sale_multiplier: String,

    /// Status field on upstream account group.
    pub status: i64,

    /// Per-vendor model lists this group declares it serves. An entry with an empty models array means every model of that vendor.
    #[serde(rename = "supportedModels")]
    pub supported_models: Vec<UpstreamAccountGroupModelListEntry>,

    /// Vendor codes this group declares it serves, lowercase and deduplicated. Empty means the group is not vendor-constrained.
    #[serde(rename = "supportedVendors")]
    pub supported_vendors: Vec<String>,

    /// Tags field on upstream account group.
    pub tags: Vec<String>,

    /// Version field on upstream account group.
    pub version: String,
}
