use serde::{Deserialize, Serialize};

/// Upstream route explain issue schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamRouteExplainIssue {
    /// Code field on upstream route explain issue.
    pub code: String,

    /// Message field on upstream route explain issue.
    pub message: String,

    /// Severity field on upstream route explain issue.
    pub severity: String,
}
