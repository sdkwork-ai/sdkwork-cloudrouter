use serde::{Deserialize, Serialize};

use crate::models::{LlmProtocolConfig, UpstreamSupplierModelListEntry};

/// Create upstream supplier request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CreateUpstreamSupplierRequest {
    /// Adapter code field on create upstream supplier request.
    #[serde(rename = "adapterCode")]
    pub adapter_code: String,

    /// Default base url field on create upstream supplier request.
    #[serde(rename = "defaultBaseUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_base_url: Option<String>,

    /// Default vendor code field on create upstream supplier request.
    #[serde(rename = "defaultVendorCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_vendor_code: Option<String>,

    /// Description field on create upstream supplier request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Display name field on create upstream supplier request.
    #[serde(rename = "displayName")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub display_name: Option<String>,

    /// Docs url field on create upstream supplier request.
    #[serde(rename = "docsUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub docs_url: Option<String>,

    /// Environment field on create upstream supplier request.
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

    /// Protocols field on create upstream supplier request.
    pub protocols: Vec<LlmProtocolConfig>,

    /// Region code field on create upstream supplier request.
    #[serde(rename = "regionCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub region_code: Option<String>,

    /// Sort order field on create upstream supplier request.
    #[serde(rename = "sortOrder")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sort_order: Option<i64>,

    /// Status field on create upstream supplier request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<i64>,

    /// Supplier code field on create upstream supplier request.
    #[serde(rename = "supplierCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub supplier_code: Option<String>,

    /// Supplier name field on create upstream supplier request.
    #[serde(rename = "supplierName")]
    pub supplier_name: String,

    /// Supplier type field on create upstream supplier request.
    #[serde(rename = "supplierType")]
    pub supplier_type: String,

    /// Website url field on create upstream supplier request.
    #[serde(rename = "websiteUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub website_url: Option<String>,
}
