use serde::{Deserialize, Serialize};

use crate::models::{PageInfo};

/// AdminServiceNodePage contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminServiceNodePage {
    /// items field on AdminServiceNodePage.
    pub items: Vec<std::collections::HashMap<String, String>>,

    /// Page info field on admin service node page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
