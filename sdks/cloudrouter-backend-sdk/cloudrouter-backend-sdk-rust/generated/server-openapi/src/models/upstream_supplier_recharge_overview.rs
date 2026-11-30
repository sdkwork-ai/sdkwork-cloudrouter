use serde::{Deserialize, Serialize};

use crate::models::{UpstreamRechargeBalance, UpstreamRechargeOption};

/// Upstream supplier recharge overview schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamSupplierRechargeOverview {
    /// Account code field on upstream supplier recharge overview.
    #[serde(rename = "accountCode")]
    pub account_code: String,

    /// Account id field on upstream supplier recharge overview.
    #[serde(rename = "accountId")]
    pub account_id: String,

    /// Agreement copy the operator must accept before paying.
    pub agreement: String,

    /// Balance field on upstream supplier recharge overview.
    pub balance: UpstreamRechargeBalance,

    /// Currency code field on upstream supplier recharge overview.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Custom amount supported field on upstream supplier recharge overview.
    #[serde(rename = "customAmountSupported")]
    pub custom_amount_supported: bool,

    /// Id field on upstream supplier recharge overview.
    pub id: String,

    /// Max amount field on upstream supplier recharge overview.
    #[serde(rename = "maxAmount")]
    pub max_amount: String,

    /// Min amount field on upstream supplier recharge overview.
    #[serde(rename = "minAmount")]
    pub min_amount: String,

    /// Options field on upstream supplier recharge overview.
    pub options: Vec<UpstreamRechargeOption>,

    /// Points unit field on upstream supplier recharge overview.
    #[serde(rename = "pointsUnit")]
    pub points_unit: String,

    /// Refreshed at field on upstream supplier recharge overview.
    #[serde(rename = "refreshedAt")]
    pub refreshed_at: String,

    /// Supplier id field on upstream supplier recharge overview.
    #[serde(rename = "supplierId")]
    pub supplier_id: String,

    /// Supplier name field on upstream supplier recharge overview.
    #[serde(rename = "supplierName")]
    pub supplier_name: String,

    /// Supplier type field on upstream supplier recharge overview.
    #[serde(rename = "supplierType")]
    pub supplier_type: String,
}
