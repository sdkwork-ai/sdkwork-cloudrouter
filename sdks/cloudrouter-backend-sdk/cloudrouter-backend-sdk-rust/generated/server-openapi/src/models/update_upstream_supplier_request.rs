use serde::{Deserialize, Serialize};

use crate::models::{LlmProtocolConfig, UpstreamSupplierModelListEntry};

/// Update upstream supplier request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpdateUpstreamSupplierRequest {
    /// Adapter code field on update upstream supplier request.
    #[serde(rename = "adapterCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub adapter_code: Option<String>,

    /// Default base url field on update upstream supplier request.
    #[serde(rename = "defaultBaseUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_base_url: Option<String>,

    /// Default vendor code field on update upstream supplier request.
    #[serde(rename = "defaultVendorCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_vendor_code: Option<String>,

    /// Description field on update upstream supplier request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Display name field on update upstream supplier request.
    #[serde(rename = "displayName")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub display_name: Option<String>,

    /// Docs url field on update upstream supplier request.
    #[serde(rename = "docsUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub docs_url: Option<String>,

    /// Environment field on update upstream supplier request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub environment: Option<i64>,

    /// Model blacklist of vendor + model entries for this supplier.
    #[serde(rename = "modelBlacklist")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub model_blacklist: Option<Vec<UpstreamSupplierModelListEntry>>,

    /// Model whitelist of vendor + model entries for this supplier.
    #[serde(rename = "modelWhitelist")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub model_whitelist: Option<Vec<UpstreamSupplierModelListEntry>>,

    /// Protocols field on update upstream supplier request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub protocols: Option<Vec<LlmProtocolConfig>>,

    /// Region code field on update upstream supplier request.
    #[serde(rename = "regionCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub region_code: Option<String>,

    /// Sort order field on update upstream supplier request.
    #[serde(rename = "sortOrder")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sort_order: Option<i64>,

    /// Status field on update upstream supplier request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<i64>,

    /// Supplier name field on update upstream supplier request.
    #[serde(rename = "supplierName")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub supplier_name: Option<String>,

    /// Supplier type field on update upstream supplier request.
    #[serde(rename = "supplierType")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub supplier_type: Option<String>,

    /// Website url field on update upstream supplier request.
    #[serde(rename = "websiteUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub website_url: Option<String>,
}
