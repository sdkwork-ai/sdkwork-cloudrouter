use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupResourcePriceInput};

/// Replace upstream account group resource prices request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ReplaceUpstreamAccountGroupResourcePricesRequest {
    /// Items field on replace upstream account group resource prices request.
    pub items: Vec<UpstreamAccountGroupResourcePriceInput>,
}
