use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, PaymentProviderInventoryItem};

/// Payment provider inventory list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct PaymentProviderInventoryListResponse {
    /// Items field on payment provider inventory list response.
    pub items: Vec<PaymentProviderInventoryItem>,

    /// Page info field on payment provider inventory list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
