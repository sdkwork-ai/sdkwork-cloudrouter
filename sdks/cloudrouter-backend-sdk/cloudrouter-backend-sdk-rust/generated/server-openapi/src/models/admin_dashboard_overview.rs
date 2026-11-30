use serde::{Deserialize, Serialize};

use crate::models::{AdminDashboardPieChartItem, AdminDashboardRecentUsageItem, AdminDashboardTrafficItem};

/// Admin dashboard overview schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminDashboardOverview {
    /// Active users field on admin dashboard overview.
    #[serde(rename = "activeUsers")]
    pub active_users: String,

    /// Model distribution field on admin dashboard overview.
    #[serde(rename = "modelDistribution")]
    pub model_distribution: Vec<AdminDashboardPieChartItem>,

    /// Multimodal field on admin dashboard overview.
    pub multimodal: Vec<AdminDashboardPieChartItem>,

    /// Recent usage field on admin dashboard overview.
    #[serde(rename = "recentUsage")]
    pub recent_usage: Vec<AdminDashboardRecentUsageItem>,

    /// Traffic field on admin dashboard overview.
    pub traffic: Vec<AdminDashboardTrafficItem>,

    /// User consumption field on admin dashboard overview.
    #[serde(rename = "userConsumption")]
    pub user_consumption: Vec<AdminDashboardPieChartItem>,
}
