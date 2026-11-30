use serde::{Deserialize, Serialize};

use crate::models::{GatewayTrace, PageInfo};

/// Gateway traces page schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct GatewayTracesPage {
    /// Items field on gateway traces page.
    pub items: Vec<GatewayTrace>,

    /// Page info field on gateway traces page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
