use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingModelStats, AppRoutingUsageData};

/// App routing usage snapshot schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingUsageSnapshot {
    /// Chart data field on app routing usage snapshot.
    #[serde(rename = "chartData")]
    pub chart_data: Vec<AppRoutingUsageData>,

    /// Model stats field on app routing usage snapshot.
    #[serde(rename = "modelStats")]
    pub model_stats: Vec<AppRoutingModelStats>,
}
