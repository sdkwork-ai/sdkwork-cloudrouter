use serde::{Deserialize, Serialize};

use crate::models::{AdminRechargePackage, PageInfo};

/// RechargePackagePage contract.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct RechargePackagePage {
    /// items field on RechargePackagePage.
    pub items: Vec<AdminRechargePackage>,

    /// Page info field on recharge package page.
    #[serde(rename = "pageInfo")]
    pub page_info: PageInfo,
}
