use serde::{Deserialize, Serialize};

/// Admin analytics model rank item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminAnalyticsModelRankItem {
    /// Average tokens per request field on admin analytics model rank item.
    #[serde(rename = "averageTokensPerRequest")]
    pub average_tokens_per_request: String,

    /// Catalog key field on admin analytics model rank item.
    #[serde(rename = "catalogKey")]
    pub catalog_key: String,

    /// Error rate field on admin analytics model rank item.
    #[serde(rename = "errorRate")]
    pub error_rate: String,

    /// Modality field on admin analytics model rank item.
    pub modality: String,

    /// Model field on admin analytics model rank item.
    pub model: String,

    /// Points field on admin analytics model rank item.
    pub points: String,

    /// Rank field on admin analytics model rank item.
    pub rank: i64,

    /// Request count field on admin analytics model rank item.
    #[serde(rename = "requestCount")]
    pub request_count: String,

    /// Total tokens field on admin analytics model rank item.
    #[serde(rename = "totalTokens")]
    pub total_tokens: String,

    /// Upstream cost field on admin analytics model rank item.
    #[serde(rename = "upstreamCost")]
    pub upstream_cost: String,

    /// User count field on admin analytics model rank item.
    #[serde(rename = "userCount")]
    pub user_count: String,

    /// Vendor field on admin analytics model rank item.
    pub vendor: String,
}
