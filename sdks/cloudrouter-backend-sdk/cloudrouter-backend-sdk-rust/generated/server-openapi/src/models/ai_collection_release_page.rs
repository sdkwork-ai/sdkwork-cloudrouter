use serde::{Deserialize, Serialize};

use crate::models::{AiCollectionRelease, PageInfo};

/// One page of immutable publish releases for a collection, newest first.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AiCollectionReleasePage {
    /// Publish releases of the collection.
    pub items: Vec<AiCollectionRelease>,

    /// Page info field on ai collection release page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
