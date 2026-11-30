use serde::{Deserialize, Serialize};

/// Data center table schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DataCenterTable {
    /// Column count field on data center table.
    #[serde(rename = "columnCount")]
    pub column_count: i64,

    /// Id field on data center table.
    pub id: String,

    /// Kind field on data center table.
    pub kind: String,

    /// Name field on data center table.
    pub name: String,

    /// Owner field on data center table.
    pub owner: String,

    /// Row count field on data center table.
    #[serde(rename = "rowCount")]
    pub row_count: String,

    /// Updated at field on data center table.
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}
