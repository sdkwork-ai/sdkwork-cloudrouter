use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, UsageLogItem};

/// Usage logs response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UsageLogsResponse {
    /// Items field on usage logs response.
    pub items: Vec<UsageLogItem>,

    /// Page info field on usage logs response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
