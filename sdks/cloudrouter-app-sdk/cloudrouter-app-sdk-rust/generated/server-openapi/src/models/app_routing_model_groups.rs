use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingModelGroupOption};

/// App routing model groups schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroups {
    /// Groups field on app routing model groups.
    pub groups: Vec<AppRoutingModelGroupOption>,

    /// Model field on app routing model groups.
    pub model: String,
}
