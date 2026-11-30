use serde::{Deserialize, Serialize};

/// Admin analytics pie item schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminAnalyticsPieItem {
    /// Color field on admin analytics pie item.
    pub color: String,

    /// Name field on admin analytics pie item.
    pub name: String,

    /// Value field on admin analytics pie item.
    pub value: String,
}
