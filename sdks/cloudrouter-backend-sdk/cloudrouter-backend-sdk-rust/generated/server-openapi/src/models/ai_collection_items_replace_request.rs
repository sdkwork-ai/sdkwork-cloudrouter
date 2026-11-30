use serde::{Deserialize, Serialize};

use crate::models::{AiCollectionItemInput};

/// Ai collection items replace request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionItemsReplaceRequest {
    /// Items field on ai collection items replace request.
    pub items: Vec<AiCollectionItemInput>,
}
