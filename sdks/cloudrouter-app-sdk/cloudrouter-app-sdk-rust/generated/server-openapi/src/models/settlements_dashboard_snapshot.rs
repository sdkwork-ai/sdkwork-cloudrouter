use serde::{Deserialize, Serialize};

use crate::models::{SettlementBill, SettlementChartPoint};

/// Settlements dashboard snapshot schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct SettlementsDashboardSnapshot {
    /// Bills field on settlements dashboard snapshot.
    pub bills: Vec<SettlementBill>,

    /// Chart data field on settlements dashboard snapshot.
    #[serde(rename = "chartData")]
    pub chart_data: Vec<SettlementChartPoint>,
}
