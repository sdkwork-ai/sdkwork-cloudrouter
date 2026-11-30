use serde::{Deserialize, Serialize};

use crate::models::{UpstreamSupplierRechargeOverview};

/// Upstream supplier recharge overview response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierRechargeOverviewResponse {
    /// Item field on upstream supplier recharge overview response.
    pub item: UpstreamSupplierRechargeOverview,
}
