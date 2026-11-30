use serde::{Deserialize, Serialize};

/// App routing model stats schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelStats {
    /// Lat field on app routing model stats.
    pub lat: String,

    /// M field on app routing model stats.
    pub m: String,

    /// Req field on app routing model stats.
    pub req: String,

    /// Sr field on app routing model stats.
    pub sr: String,

    /// Tok field on app routing model stats.
    pub tok: String,
}
