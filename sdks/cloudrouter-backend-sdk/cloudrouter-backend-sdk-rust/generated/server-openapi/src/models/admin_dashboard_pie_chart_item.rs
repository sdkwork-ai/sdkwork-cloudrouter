use serde::{Deserialize, Serialize};

/// Admin dashboard pie chart item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminDashboardPieChartItem {
    /// Color field on admin dashboard pie chart item.
    pub color: String,

    /// Name field on admin dashboard pie chart item.
    pub name: String,

    /// Value field on admin dashboard pie chart item.
    pub value: f64,
}
