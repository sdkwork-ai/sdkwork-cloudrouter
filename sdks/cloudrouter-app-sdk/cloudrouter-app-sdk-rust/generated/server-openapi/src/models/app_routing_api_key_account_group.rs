use serde::{Deserialize, Serialize};

/// App routing api key account group schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingApiKeyAccountGroup {
    /// Code field on app routing api key account group.
    pub code: String,

    /// Id field on app routing api key account group.
    pub id: String,

    /// Name field on app routing api key account group.
    pub name: String,
}
