use serde::{Deserialize, Serialize};

use crate::models::{AiCollectionCategory, PageInfo};

/// One page of collection categories, each carrying the number of collections filed under it.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionCategoryPage {
    /// Collection categories of the workspace, including the read-only system categories.
    pub items: Vec<AiCollectionCategory>,

    /// Page info field on ai collection category page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
