use serde::{Deserialize, Serialize};

/// Create upstream supplier recharge order request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CreateUpstreamSupplierRechargeOrderRequest {
    /// Amount field on create upstream supplier recharge order request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub amount: Option<String>,

    /// Package id field on create upstream supplier recharge order request.
    #[serde(rename = "packageId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub package_id: Option<String>,

    /// Payment method field on create upstream supplier recharge order request.
    #[serde(rename = "paymentMethod")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub payment_method: Option<String>,
}
