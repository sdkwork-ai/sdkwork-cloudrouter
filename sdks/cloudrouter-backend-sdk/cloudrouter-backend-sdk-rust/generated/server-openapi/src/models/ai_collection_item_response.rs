use serde::{Deserialize, Serialize};

use crate::models::{AiCollection};

/// Ai collection item response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionItemResponse {
    /// Item field on ai collection item response.
    pub item: AiCollection,
}
