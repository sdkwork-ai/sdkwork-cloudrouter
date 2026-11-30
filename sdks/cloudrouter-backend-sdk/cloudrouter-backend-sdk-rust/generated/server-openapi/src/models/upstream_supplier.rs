use serde::{Deserialize, Serialize};

use crate::models::{LlmProtocolConfig, UpstreamSupplierModelListEntry};

/// Upstream supplier schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplier {
    /// Adapter code field on upstream supplier.
    #[serde(rename = "adapterCode")]
    pub adapter_code: String,

    /// Balance amount field on upstream supplier.
    #[serde(rename = "balanceAmount")]
    pub balance_amount: String,

    /// Balance currency field on upstream supplier.
    #[serde(rename = "balanceCurrency")]
    pub balance_currency: String,

    /// Balance updated at field on upstream supplier.
    #[serde(rename = "balanceUpdatedAt")]
    pub balance_updated_at: String,

    /// Default base url field on upstream supplier.
    #[serde(rename = "defaultBaseUrl")]
    pub default_base_url: String,

    /// Default vendor code field on upstream supplier.
    #[serde(rename = "defaultVendorCode")]
    pub default_vendor_code: String,

    /// Description field on upstream supplier.
    pub description: String,

    /// Display name field on upstream supplier.
    #[serde(rename = "displayName")]
    pub display_name: String,

    /// Docs url field on upstream supplier.
    #[serde(rename = "docsUrl")]
    pub docs_url: String,

    /// Environment field on upstream supplier.
    pub environment: i64,

    /// Health status field on upstream supplier.
    #[serde(rename = "healthStatus")]
    pub health_status: i64,

    /// Id field on upstream supplier.
    pub id: String,

    /// Model blacklist of this supplier. Vendor + model entries the supplier is forbidden to serve. An entry with an empty models array forbids every model of the vendor. The blacklist wins over the whitelist.
    #[serde(rename = "modelBlacklist")]
    pub model_blacklist: Vec<UpstreamSupplierModelListEntry>,

    /// Model whitelist of this supplier. When non-empty, the supplier serves only matching vendor + model entries. An entry with an empty models array allows every model of the vendor.
    #[serde(rename = "modelWhitelist")]
    pub model_whitelist: Vec<UpstreamSupplierModelListEntry>,

    /// Protocol code field on upstream supplier.
    #[serde(rename = "protocolCode")]
    pub protocol_code: String,

    /// Protocols field on upstream supplier.
    pub protocols: Vec<LlmProtocolConfig>,

    /// Region code field on upstream supplier.
    #[serde(rename = "regionCode")]
    pub region_code: String,

    /// Sort order field on upstream supplier.
    #[serde(rename = "sortOrder")]
    pub sort_order: i64,

    /// Status field on upstream supplier.
    pub status: i64,

    /// Supplier code field on upstream supplier.
    #[serde(rename = "supplierCode")]
    pub supplier_code: String,

    /// Supplier name field on upstream supplier.
    #[serde(rename = "supplierName")]
    pub supplier_name: String,

    /// Supplier type field on upstream supplier.
    #[serde(rename = "supplierType")]
    pub supplier_type: String,

    /// Updated at field on upstream supplier.
    #[serde(rename = "updatedAt")]
    pub updated_at: String,

    /// Uuid field on upstream supplier.
    pub uuid: String,

    /// Version field on upstream supplier.
    pub version: String,

    /// Website url field on upstream supplier.
    #[serde(rename = "websiteUrl")]
    pub website_url: String,
}
