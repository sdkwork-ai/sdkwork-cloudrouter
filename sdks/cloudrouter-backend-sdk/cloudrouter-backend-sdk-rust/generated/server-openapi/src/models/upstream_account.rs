use serde::{Deserialize, Serialize};

use crate::models::{LlmProtocolConfig};

/// Upstream account schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpstreamAccount {
    /// Account code field on upstream account.
    #[serde(rename = "accountCode")]
    pub account_code: String,

    /// Account name field on upstream account.
    #[serde(rename = "accountName")]
    pub account_name: String,

    /// Account type field on upstream account.
    #[serde(rename = "accountType")]
    pub account_type: String,

    /// Auth method code field on upstream account.
    #[serde(rename = "authMethodCode")]
    pub auth_method_code: String,

    /// Contract cost multiplier field on upstream account.
    #[serde(rename = "contractCostMultiplier")]
    pub contract_cost_multiplier: String,

    /// Default base url field on upstream account.
    #[serde(rename = "defaultBaseUrl")]
    pub default_base_url: String,

    /// Environment field on upstream account.
    pub environment: i64,

    /// External account id field on upstream account.
    #[serde(rename = "externalAccountId")]
    pub external_account_id: String,

    /// Account group ids the account currently belongs to (many-to-many); sorted by group id.
    #[serde(rename = "groupIds")]
    pub group_ids: Vec<String>,

    /// Health status field on upstream account.
    #[serde(rename = "healthStatus")]
    pub health_status: i64,

    /// Id field on upstream account.
    pub id: String,

    /// Mock enabled field on upstream account.
    #[serde(rename = "mockEnabled")]
    pub mock_enabled: bool,

    /// Preferred endpoint id field on upstream account.
    #[serde(rename = "preferredEndpointId")]
    pub preferred_endpoint_id: String,

    /// Protocols field on upstream account.
    pub protocols: Vec<LlmProtocolConfig>,

    /// Quota limit field on upstream account.
    #[serde(rename = "quotaLimit")]
    pub quota_limit: String,

    /// Quota used field on upstream account.
    #[serde(rename = "quotaUsed")]
    pub quota_used: String,

    /// Region code field on upstream account.
    #[serde(rename = "regionCode")]
    pub region_code: String,

    /// Rpm limit field on upstream account.
    #[serde(rename = "rpmLimit")]
    pub rpm_limit: String,

    /// Status field on upstream account.
    pub status: i64,

    /// Supplier code field on upstream account.
    #[serde(rename = "supplierCode")]
    pub supplier_code: String,

    /// Supplier id field on upstream account.
    #[serde(rename = "supplierId")]
    pub supplier_id: String,

    /// Timeout ms field on upstream account.
    #[serde(rename = "timeoutMs")]
    pub timeout_ms: i64,

    /// Updated at field on upstream account.
    #[serde(rename = "updatedAt")]
    pub updated_at: String,

    /// Upstream balance amount field on upstream account.
    #[serde(rename = "upstreamBalanceAmount")]
    pub upstream_balance_amount: String,

    /// Upstream balance currency field on upstream account.
    #[serde(rename = "upstreamBalanceCurrency")]
    pub upstream_balance_currency: String,

    /// Uuid field on upstream account.
    pub uuid: String,

    /// Version field on upstream account.
    pub version: String,
}
