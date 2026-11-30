use serde::{Deserialize, Serialize};

use crate::models::{AiCollection, PageInfo};

/// One page of capability collections. Every collection carries its ordered capability items so the admin editor never needs a second read to open a collection.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionPage {
    /// Capability collections in the workspace.
    pub items: Vec<AiCollection>,

    /// Page info field on ai collection page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
