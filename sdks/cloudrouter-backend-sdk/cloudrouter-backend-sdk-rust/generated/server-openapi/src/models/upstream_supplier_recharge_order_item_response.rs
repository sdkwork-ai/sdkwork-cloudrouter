use serde::{Deserialize, Serialize};

use crate::models::{UpstreamRechargeOrder};

/// Upstream supplier recharge order item response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierRechargeOrderItemResponse {
    /// Item field on upstream supplier recharge order item response.
    pub item: UpstreamRechargeOrder,
}
