use serde::{Deserialize, Serialize};

use crate::models::{UpstreamSupplier};

/// Upstream supplier item response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierItemResponse {
    /// Item field on upstream supplier item response.
    pub item: UpstreamSupplier,
}
