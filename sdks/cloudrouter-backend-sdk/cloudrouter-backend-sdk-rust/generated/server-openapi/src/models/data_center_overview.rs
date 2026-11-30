use serde::{Deserialize, Serialize};

/// Data center overview schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DataCenterOverview {
    /// Pending exports field on data center overview.
    #[serde(rename = "pendingExports")]
    pub pending_exports: String,

    /// Sources field on data center overview.
    pub sources: String,

    /// Success rate field on data center overview.
    #[serde(rename = "successRate")]
    pub success_rate: String,

    /// Tables field on data center overview.
    pub tables: String,

    /// Today instances field on data center overview.
    #[serde(rename = "todayInstances")]
    pub today_instances: String,
}
