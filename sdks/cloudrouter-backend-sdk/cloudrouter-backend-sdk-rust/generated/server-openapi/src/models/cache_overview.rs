use serde::{Deserialize, Serialize};

/// CacheOverview contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CacheOverview {
    /// instances field on CacheOverview.
    pub instances: Vec<std::collections::HashMap<String, String>>,

    /// namespacePolicies field on CacheOverview.
    #[serde(rename = "namespacePolicies")]
    pub namespace_policies: Vec<std::collections::HashMap<String, String>>,

    /// summary field on CacheOverview.
    pub summary: std::collections::HashMap<String, String>,
}
