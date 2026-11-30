use serde::{Deserialize, Serialize};

use crate::models::{UsageAttributionView};

/// Gateway trace schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct GatewayTrace {
    pub attribution: UsageAttributionView,

    /// HTTP latency display value
    pub duration: String,

    /// Endpoint field on gateway trace.
    pub endpoint: String,

    /// Id field on gateway trace.
    pub id: String,

    /// Masked client IP address.
    pub ip: String,

    /// Method field on gateway trace.
    pub method: String,

    /// Status field on gateway trace.
    pub status: i64,

    /// Gateway request start time.
    pub time: String,

    /// Routed upstream account display name snapshot.
    #[serde(rename = "upstreamAccount")]
    pub upstream_account: String,
}
