use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupMemberInput};

/// Replace upstream account group members request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct ReplaceUpstreamAccountGroupMembersRequest {
    /// Items field on replace upstream account group members request.
    pub items: Vec<UpstreamAccountGroupMemberInput>,
}
