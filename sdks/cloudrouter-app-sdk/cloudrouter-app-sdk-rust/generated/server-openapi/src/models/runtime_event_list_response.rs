use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, RuntimeEventItem};

/// Runtime event list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct RuntimeEventListResponse {
    /// Items field on runtime event list response.
    pub items: Vec<RuntimeEventItem>,

    /// Page info field on runtime event list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
