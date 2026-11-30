use serde::{Deserialize, Serialize};

use crate::models::{AiCollectionCategory};

/// Ai collection category item response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionCategoryItemResponse {
    /// Item field on ai collection category item response.
    pub item: AiCollectionCategory,
}
