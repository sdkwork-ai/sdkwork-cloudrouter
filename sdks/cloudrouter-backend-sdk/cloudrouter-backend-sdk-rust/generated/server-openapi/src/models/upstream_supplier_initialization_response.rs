use serde::{Deserialize, Serialize};

use crate::models::{UpstreamSupplierInitialization};

/// Upstream supplier initialization response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierInitializationResponse {
    /// Item field on upstream supplier initialization response.
    pub item: UpstreamSupplierInitialization,
}
