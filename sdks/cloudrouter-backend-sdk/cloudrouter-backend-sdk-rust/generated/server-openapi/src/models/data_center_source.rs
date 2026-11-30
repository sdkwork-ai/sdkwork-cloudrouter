use serde::{Deserialize, Serialize};

/// Data center source schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DataCenterSource {
    /// Health field on data center source.
    pub health: String,

    /// Id field on data center source.
    pub id: String,

    /// Kind field on data center source.
    pub kind: String,

    /// Last tested at field on data center source.
    #[serde(rename = "lastTestedAt")]
    pub last_tested_at: String,

    /// Name field on data center source.
    pub name: String,

    /// Table count field on data center source.
    #[serde(rename = "tableCount")]
    pub table_count: String,
}
