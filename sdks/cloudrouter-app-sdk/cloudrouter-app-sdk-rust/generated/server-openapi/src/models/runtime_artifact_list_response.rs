use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, RuntimeArtifactItem};

/// Runtime artifact list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct RuntimeArtifactListResponse {
    /// Items field on runtime artifact list response.
    pub items: Vec<RuntimeArtifactItem>,

    /// Page info field on runtime artifact list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
