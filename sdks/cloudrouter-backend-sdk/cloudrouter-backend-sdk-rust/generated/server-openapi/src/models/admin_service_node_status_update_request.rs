use serde::{Deserialize, Serialize};

/// AdminServiceNodeStatusUpdateRequest contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminServiceNodeStatusUpdateRequest {
    /// status field on AdminServiceNodeStatusUpdateRequest.
    pub status: String,
}
