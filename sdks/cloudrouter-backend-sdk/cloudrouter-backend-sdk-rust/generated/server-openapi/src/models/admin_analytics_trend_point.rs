use serde::{Deserialize, Serialize};

/// Admin analytics trend point schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminAnalyticsTrendPoint {
    /// Points field on admin analytics trend point.
    pub points: String,

    /// Requests field on admin analytics trend point.
    pub requests: String,

    /// Time field on admin analytics trend point.
    pub time: String,

    /// Tokens field on admin analytics trend point.
    pub tokens: String,

    /// Users field on admin analytics trend point.
    pub users: String,
}
