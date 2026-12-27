use serde::{Deserialize, Serialize};

use crate::models::{PageInfo};

/// Paged registry instances.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRegistryInstancePage {
    /// Instances.
    pub items: Vec<AdminRegistryInstanceItem>,

    /// Page info field on admin registry instance page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
