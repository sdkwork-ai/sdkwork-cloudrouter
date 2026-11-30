use serde::{Deserialize, Serialize};

/// Dashboard modality distribution schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct DashboardModalityDistribution {
    /// Modality field on dashboard modality distribution.
    pub modality: String,

    /// Requests field on dashboard modality distribution.
    pub requests: String,
}
