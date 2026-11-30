use serde::{Deserialize, Serialize};

/// App routing usage data schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingUsageData {
    /// Latency field on app routing usage data.
    pub latency: String,

    /// Requests field on app routing usage data.
    pub requests: String,

    /// Time field on app routing usage data.
    pub time: String,
}
