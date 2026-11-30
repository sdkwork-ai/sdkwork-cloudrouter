use serde::{Deserialize, Serialize};

/// Upstream account group model list entry schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupModelListEntry {
    /// Models field on upstream account group model list entry.
    pub models: Vec<String>,

    /// Vendor code field on upstream account group model list entry.
    #[serde(rename = "vendorCode")]
    pub vendor_code: String,
}
