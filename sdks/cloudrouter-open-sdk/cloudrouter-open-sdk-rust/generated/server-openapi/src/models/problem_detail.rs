use serde::{Deserialize, Serialize};

/// Problem detail schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ProblemDetail {
    /// Numeric SDKWork platform error code.
    pub code: i64,

    /// Human-readable problem detail.
    pub detail: String,

    /// Optional localization key for the problem.
    #[serde(rename = "i18nKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub i18n_key: Option<String>,

    /// HTTP status code.
    pub status: i64,

    /// Short human-readable problem title.
    pub title: String,

    /// Server trace identifier for support and logs.
    #[serde(rename = "traceId")]
    pub trace_id: String,
}
