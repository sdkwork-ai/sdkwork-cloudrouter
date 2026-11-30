use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingModelGroupDefaults};

/// App routing model group defaults item response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroupDefaultsItemResponse {
    /// Item field on app routing model group defaults item response.
    pub item: AppRoutingModelGroupDefaults,
}
