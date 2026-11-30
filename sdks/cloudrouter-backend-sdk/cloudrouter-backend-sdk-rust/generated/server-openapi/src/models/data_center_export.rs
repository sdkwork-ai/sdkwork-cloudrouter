use serde::{Deserialize, Serialize};

/// Data center export schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DataCenterExport {
    /// Dataset name field on data center export.
    #[serde(rename = "datasetName")]
    pub dataset_name: String,

    /// Expires at field on data center export.
    #[serde(rename = "expiresAt")]
    pub expires_at: String,

    /// Id field on data center export.
    pub id: String,

    /// Requested by field on data center export.
    #[serde(rename = "requestedBy")]
    pub requested_by: String,

    /// Row count field on data center export.
    #[serde(rename = "rowCount")]
    pub row_count: String,

    /// Status field on data center export.
    pub status: String,
}
