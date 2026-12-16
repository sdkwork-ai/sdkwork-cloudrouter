use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupBillingSchedule};

/// Upstream account group resource price schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupResourcePrice {
    /// Account group code snapshot field on upstream account group resource price.
    #[serde(rename = "accountGroupCodeSnapshot")]
    pub account_group_code_snapshot: String,

    /// Account group id field on upstream account group resource price.
    #[serde(rename = "accountGroupId")]
    pub account_group_id: String,

    /// Peak/off-peak override of this price row; null when the row inherits the account group default.
    #[serde(rename = "billingSchedule")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub billing_schedule: Option<UpstreamAccountGroupBillingSchedule>,

    /// Catalog key field on upstream account group resource price.
    #[serde(rename = "catalogKey")]
    pub catalog_key: String,

    /// Currency code field on upstream account group resource price.
    #[serde(rename = "currencyCode")]
    pub currency_code: String,

    /// Effective from field on upstream account group resource price.
    #[serde(rename = "effectiveFrom")]
    pub effective_from: String,

    /// Effective to field on upstream account group resource price.
    #[serde(rename = "effectiveTo")]
    pub effective_to: String,

    /// Id field on upstream account group resource price.
    pub id: String,

    /// Markup amount field on upstream account group resource price.
    #[serde(rename = "markupAmount")]
    pub markup_amount: String,

    /// Meter code field on upstream account group resource price.
    #[serde(rename = "meterCode")]
    pub meter_code: String,

    /// Multiplier field on upstream account group resource price.
    pub multiplier: String,

    /// Operation code field on upstream account group resource price.
    #[serde(rename = "operationCode")]
    pub operation_code: String,

    /// Price mode field on upstream account group resource price.
    #[serde(rename = "priceMode")]
    pub price_mode: String,

    /// Provider code field on upstream account group resource price.
    #[serde(rename = "providerCode")]
    pub provider_code: String,

    /// Region code field on upstream account group resource price.
    #[serde(rename = "regionCode")]
    pub region_code: String,

    /// Resource type field on upstream account group resource price.
    #[serde(rename = "resourceType")]
    pub resource_type: String,

    /// Status field on upstream account group resource price.
    pub status: i64,

    /// Unit price override field on upstream account group resource price.
    #[serde(rename = "unitPriceOverride")]
    pub unit_price_override: String,

    /// Uuid field on upstream account group resource price.
    pub uuid: String,
}
