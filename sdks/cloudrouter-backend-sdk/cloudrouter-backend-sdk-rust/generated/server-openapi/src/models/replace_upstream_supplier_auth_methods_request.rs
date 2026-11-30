use serde::{Deserialize, Serialize};

use crate::models::{UpstreamSupplierAuthMethodInput};

/// Replace upstream supplier auth methods request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ReplaceUpstreamSupplierAuthMethodsRequest {
    /// Items field on replace upstream supplier auth methods request.
    pub items: Vec<UpstreamSupplierAuthMethodInput>,
}
