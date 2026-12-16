use serde::{Deserialize, Serialize};

use crate::models::{UpstreamAccountGroupBillingSchedule};

/// Upstream account group resource price input schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccountGroupResourcePriceInput {
    /// Optional peak/off-peak override for this price row. Omit to inherit the account group default schedule.
    #[serde(rename = "billingSchedule")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub billing_schedule: Option<UpstreamAccountGroupBillingSchedule>,

    /// Catalog key field on upstream account group resource price input.
    #[serde(rename = "catalogKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub catalog_key: Option<String>,

    /// Currency code field on upstream account group resource price input.
    #[serde(rename = "currencyCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub currency_code: Option<String>,

    /// Effective from field on upstream account group resource price input.
    #[serde(rename = "effectiveFrom")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_from: Option<String>,

    /// Effective to field on upstream account group resource price input.
    #[serde(rename = "effectiveTo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub effective_to: Option<String>,

    /// Id field on upstream account group resource price input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,

    /// Markup amount field on upstream account group resource price input.
    #[serde(rename = "markupAmount")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub markup_amount: Option<String>,

    /// Meter code field on upstream account group resource price input.
    #[serde(rename = "meterCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub meter_code: Option<String>,

    /// Multiplier field on upstream account group resource price input.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub multiplier: Option<String>,

    /// Operation code field on upstream account group resource price input.
    #[serde(rename = "operationCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub operation_code: Option<String>,

    /// Price mode field on upstream account group resource price input.
    #[serde(rename = "priceMode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub price_mode: Option<String>,

    /// Provider code field on upstream account group resource price input.
    #[serde(rename = "providerCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub provider_code: Option<String>,

    /// Region code field on upstream account group resource price input.
    #[serde(rename = "regionCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub region_code: Option<String>,

    /// Resource type field on upstream account group resource price input.
    #[serde(rename = "resourceType")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub resource_type: Option<String>,

    /// Unit price override field on upstream account group resource price input.
    #[serde(rename = "unitPriceOverride")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub unit_price_override: Option<String>,
}
