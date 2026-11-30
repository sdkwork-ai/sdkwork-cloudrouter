use serde::{Deserialize, Serialize};

/// Data center audit schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DataCenterAudit {
    /// Action field on data center audit.
    pub action: String,

    /// Actor field on data center audit.
    pub actor: String,

    /// At field on data center audit.
    pub at: String,

    /// Id field on data center audit.
    pub id: String,

    /// Object field on data center audit.
    pub object: String,

    /// Result field on data center audit.
    pub result: String,

    /// Row count field on data center audit.
    #[serde(rename = "rowCount")]
    pub row_count: String,
}
