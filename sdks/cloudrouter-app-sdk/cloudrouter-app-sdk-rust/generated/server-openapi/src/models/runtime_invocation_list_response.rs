use serde::{Deserialize, Serialize};

use crate::models::{PageInfo, RuntimeInvocationItem};

/// Runtime invocation list response schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct RuntimeInvocationListResponse {
    /// Items field on runtime invocation list response.
    pub items: Vec<RuntimeInvocationItem>,

    /// Page info field on runtime invocation list response.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
