use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingModelGroups};

/// App routing model groups item response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroupsItemResponse {
    /// Item field on app routing model groups item response.
    pub item: AppRoutingModelGroups,
}
