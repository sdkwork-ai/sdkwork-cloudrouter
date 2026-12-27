use serde::{Deserialize, Serialize};

use crate::models::{CreateUpstreamAccountMembershipInput, LlmProtocolConfig};

/// Create upstream account request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct CreateUpstreamAccountRequest {
    /// Account code field on create upstream account request.
    #[serde(rename = "accountCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_code: Option<String>,

    /// Account name field on create upstream account request.
    #[serde(rename = "accountName")]
    pub account_name: String,

    /// Account type field on create upstream account request.
    #[serde(rename = "accountType")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_type: Option<String>,

    /// Api key field on create upstream account request.
    #[serde(rename = "apiKey")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub api_key: Option<String>,

    /// Auth method code field on create upstream account request.
    #[serde(rename = "authMethodCode")]
    pub auth_method_code: String,

    /// Contract cost multiplier field on create upstream account request.
    #[serde(rename = "contractCostMultiplier")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub contract_cost_multiplier: Option<String>,

    /// Default base url field on create upstream account request.
    #[serde(rename = "defaultBaseUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_base_url: Option<String>,

    /// Environment field on create upstream account request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub environment: Option<i64>,

    /// External account id field on create upstream account request.
    #[serde(rename = "externalAccountId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub external_account_id: Option<String>,

    /// Initial account-group memberships created atomically in the same transaction as the account. Each entry joins the account to one group with its own per-membership supported-model declaration; omitted or empty means the account is created without group memberships.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub memberships: Option<Vec<CreateUpstreamAccountMembershipInput>>,

    /// Mock enabled field on create upstream account request.
    #[serde(rename = "mockEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mock_enabled: Option<bool>,

    /// Preferred endpoint id field on create upstream account request.
    #[serde(rename = "preferredEndpointId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub preferred_endpoint_id: Option<String>,

    /// Protocols field on create upstream account request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub protocols: Option<Vec<LlmProtocolConfig>>,

    /// Quota limit field on create upstream account request.
    #[serde(rename = "quotaLimit")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub quota_limit: Option<String>,

    /// Region code field on create upstream account request.
    #[serde(rename = "regionCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub region_code: Option<String>,

    /// Rpm limit field on create upstream account request.
    #[serde(rename = "rpmLimit")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rpm_limit: Option<String>,

    /// Status field on create upstream account request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<i64>,

    /// Supplier id field on create upstream account request.
    #[serde(rename = "supplierId")]
    pub supplier_id: String,

    /// Timeout ms field on create upstream account request.
    #[serde(rename = "timeoutMs")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub timeout_ms: Option<i64>,

    /// Upstream balance currency field on create upstream account request.
    #[serde(rename = "upstreamBalanceCurrency")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub upstream_balance_currency: Option<String>,
}
