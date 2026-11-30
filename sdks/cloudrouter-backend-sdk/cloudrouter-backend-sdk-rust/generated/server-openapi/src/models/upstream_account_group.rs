use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupModelListEntry};

/// Upstream account group schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroup {
    /// Cost multiplier field on upstream account group.
    #[serde(rename = "costMultiplier")]
    pub cost_multiplier: String,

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

    /// Tags field on upstream account group.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tags: Option<Vec<String>>,

    /// Updated at field on upstream account group.
    #[serde(rename = "updatedAt")]
    pub updated_at: String,

    /// Uuid field on upstream account group.
    pub uuid: String,

    /// Vendor code field on upstream account group.
    #[serde(rename = "vendorCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub vendor_code: Option<String>,

    /// Version field on upstream account group.
    pub version: String,
}
