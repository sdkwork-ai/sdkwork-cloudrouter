use serde::{Deserialize, Serialize};

use crate::models::{OpenAiModelGroup};

/// OpenAI-compatible open ai model group list schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OpenAiModelGroupList {
    /// Account groups the caller can route this model through, in failover priority order.
    pub data: Vec<OpenAiModelGroup>,

    /// Object type, always list.
    pub object: String,
}
