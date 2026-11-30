use serde::{Deserialize, Serialize};

use crate::models::{PageInfo};

/// CacheNamespaceKeyPage contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CacheNamespaceKeyPage {
    /// instanceName field on CacheNamespaceKeyPage.
    #[serde(rename = "instanceName")]
    pub instance_name: String,

    /// items field on CacheNamespaceKeyPage.
    pub items: Vec<std::collections::HashMap<String, String>>,

    /// namespace field on CacheNamespaceKeyPage.
    pub namespace: String,

    /// Page info field on cache namespace key page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,

    /// returnedItems field on CacheNamespaceKeyPage.
    #[serde(rename = "returnedItems")]
    pub returned_items: String,

    /// scanComplete field on CacheNamespaceKeyPage.
    #[serde(rename = "scanComplete")]
    pub scan_complete: bool,

    /// scannedItems field on CacheNamespaceKeyPage.
    #[serde(rename = "scannedItems")]
    pub scanned_items: String,
}
