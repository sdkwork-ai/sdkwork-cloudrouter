use serde::{Deserialize, Serialize};

/// Default upstream account initialization item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DefaultUpstreamAccountInitializationItem {
    /// Account code field on default upstream account initialization item.
    #[serde(rename = "accountCode")]
    pub account_code: String,

    /// Account name field on default upstream account initialization item.
    #[serde(rename = "accountName")]
    pub account_name: String,

    /// Group codes field on default upstream account initialization item.
    #[serde(rename = "groupCodes")]
    pub group_codes: Vec<String>,

    /// Status field on default upstream account initialization item.
    pub status: String,

    /// Supplier code field on default upstream account initialization item.
    #[serde(rename = "supplierCode")]
    pub supplier_code: String,

    /// Supplier type field on default upstream account initialization item.
    #[serde(rename = "supplierType")]
    pub supplier_type: String,

    /// Vendor code field on default upstream account initialization item.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,

    /// Vendor name field on default upstream account initialization item.
    #[serde(rename = "vendorName")]
    pub vendor_name: String,
}
