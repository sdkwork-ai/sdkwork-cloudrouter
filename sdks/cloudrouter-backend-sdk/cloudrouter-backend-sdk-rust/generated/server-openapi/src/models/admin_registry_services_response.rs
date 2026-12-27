use serde::{Deserialize, Serialize};

/// Live registry services.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRegistryServicesResponse {
    /// Service names.
    pub services: Vec<String>,
}
