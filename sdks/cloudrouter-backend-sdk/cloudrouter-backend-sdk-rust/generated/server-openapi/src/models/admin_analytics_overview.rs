use serde::{Deserialize, Serialize};

use crate::models::{AdminAnalyticsInsight, AdminAnalyticsModelRankings, AdminAnalyticsPieItem, AdminAnalyticsSummary, AdminAnalyticsTrendPoint, AdminAnalyticsUserRankings};

/// Admin analytics overview schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminAnalyticsOverview {
    /// End time field on admin analytics overview.
    #[serde(rename = "endTime")]
    pub end_time: String,

    /// Insights field on admin analytics overview.
    pub insights: Vec<AdminAnalyticsInsight>,

    /// Modality distribution field on admin analytics overview.
    #[serde(rename = "modalityDistribution")]
    pub modality_distribution: Vec<AdminAnalyticsPieItem>,

    /// Model distribution field on admin analytics overview.
    #[serde(rename = "modelDistribution")]
    pub model_distribution: Vec<AdminAnalyticsPieItem>,

    /// Model rankings field on admin analytics overview.
    #[serde(rename = "modelRankings")]
    pub model_rankings: AdminAnalyticsModelRankings,

    /// Ranking size field on admin analytics overview.
    #[serde(rename = "rankingSize")]
    pub ranking_size: i64,

    /// Start time field on admin analytics overview.
    #[serde(rename = "startTime")]
    pub start_time: String,

    /// Summary field on admin analytics overview.
    pub summary: AdminAnalyticsSummary,

    /// Time range field on admin analytics overview.
    #[serde(rename = "timeRange")]
    pub time_range: String,

    /// Trend field on admin analytics overview.
    pub trend: Vec<AdminAnalyticsTrendPoint>,

    /// User rankings field on admin analytics overview.
    #[serde(rename = "userRankings")]
    pub user_rankings: AdminAnalyticsUserRankings,
}
