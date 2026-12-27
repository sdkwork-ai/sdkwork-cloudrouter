use serde::{Deserialize, Serialize};

use crate::models::{CreateUpstreamAccountMembershipInput, LlmProtocolConfig};

/// Update upstream account request schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UpdateUpstreamAccountRequest {
    /// Account name field on update upstream account request.
    #[serde(rename = "accountName")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_name: Option<String>,

    /// Account type field on update upstream account request.
    #[serde(rename = "accountType")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account_type: Option<String>,

    /// Auth method code field on update upstream account request.
    #[serde(rename = "authMethodCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub auth_method_code: Option<String>,

    /// Contract cost multiplier field on update upstream account request.
    #[serde(rename = "contractCostMultiplier")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub contract_cost_multiplier: Option<String>,

    /// Default base url field on update upstream account request.
    #[serde(rename = "defaultBaseUrl")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_base_url: Option<String>,

    /// Environment field on update upstream account request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub environment: Option<i64>,

    /// External account id field on update upstream account request.
    #[serde(rename = "externalAccountId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub external_account_id: Option<String>,

    /// Account-group memberships replaced atomically in the same transaction as the account update. Omitted keeps the current memberships; an array (including an empty array) replaces the complete membership set, with each item carrying its own per-membership configuration.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub memberships: Option<Vec<CreateUpstreamAccountMembershipInput>>,

    /// Mock enabled field on update upstream account request.
    #[serde(rename = "mockEnabled")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mock_enabled: Option<bool>,

    /// Preferred endpoint id field on update upstream account request.
    #[serde(rename = "preferredEndpointId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub preferred_endpoint_id: Option<String>,

    /// Protocols field on update upstream account request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub protocols: Option<Vec<LlmProtocolConfig>>,

    /// Quota limit field on update upstream account request.
    #[serde(rename = "quotaLimit")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub quota_limit: Option<String>,

    /// Region code field on update upstream account request.
    #[serde(rename = "regionCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub region_code: Option<String>,

    /// Rpm limit field on update upstream account request.
    #[serde(rename = "rpmLimit")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rpm_limit: Option<String>,

    /// Status field on update upstream account request.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<i64>,

    /// Supplier id field on update upstream account request.
    #[serde(rename = "supplierId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub supplier_id: Option<String>,

    /// Timeout ms field on update upstream account request.
    #[serde(rename = "timeoutMs")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub timeout_ms: Option<i64>,

    /// Upstream balance currency field on update upstream account request.
    #[serde(rename = "upstreamBalanceCurrency")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub upstream_balance_currency: Option<String>,
}
