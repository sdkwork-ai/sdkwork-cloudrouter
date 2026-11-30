use serde::{Deserialize, Serialize};

use crate::models::{AppRoutingModelGroupDefault};

/// App routing model group defaults schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AppRoutingModelGroupDefaults {
    /// Defaults field on app routing model group defaults.
    pub defaults: Vec<AppRoutingModelGroupDefault>,
}
