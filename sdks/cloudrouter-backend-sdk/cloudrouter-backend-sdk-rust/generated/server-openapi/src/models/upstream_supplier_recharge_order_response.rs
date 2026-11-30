use serde::{Deserialize, Serialize};

use crate::models::{UpstreamRechargeOrder};

/// Upstream supplier recharge order response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierRechargeOrderResponse {
    /// Item field on upstream supplier recharge order response.
    pub item: UpstreamRechargeOrder,
}
