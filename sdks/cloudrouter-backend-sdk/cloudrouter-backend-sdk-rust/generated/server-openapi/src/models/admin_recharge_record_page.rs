use serde::{Deserialize, Serialize};

use crate::models::{AdminRechargeRecord, PageInfo};

/// AdminRechargeRecordPage contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminRechargeRecordPage {
    /// items field on AdminRechargeRecordPage.
    pub items: Vec<AdminRechargeRecord>,

    /// Page info field on admin recharge record page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
