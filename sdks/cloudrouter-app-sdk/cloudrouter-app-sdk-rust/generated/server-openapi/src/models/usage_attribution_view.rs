use serde::{Deserialize, Serialize};

/// Immutable request-time attribution. Nullable references remain unknown rather than being inferred for legacy rows.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UsageAttributionView {
    #[serde(rename = "tenantId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tenant_id: Option<String>,

    #[serde(rename = "userId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub user_id: Option<String>,

    #[serde(rename = "authorizationOrganizationId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub authorization_organization_id: Option<String>,

    #[serde(rename = "billingOrganizationId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub billing_organization_id: Option<String>,

    #[serde(rename = "applicationId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub application_id: Option<String>,

    #[serde(rename = "enterpriseOrderId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub enterprise_order_id: Option<String>,

    #[serde(rename = "enterpriseOrderNo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub enterprise_order_no: Option<String>,

    #[serde(rename = "seatId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seat_id: Option<String>,

    #[serde(rename = "seatNameSnapshot")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seat_name_snapshot: Option<String>,

    #[serde(rename = "seatAssignedAtEpochMillis")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seat_assigned_at_epoch_millis: Option<String>,

    #[serde(rename = "seatAllocationMethod")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seat_allocation_method: Option<String>,

    #[serde(rename = "seatPolicyId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seat_policy_id: Option<String>,

    #[serde(rename = "userNameSnapshot")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub user_name_snapshot: Option<String>,

    #[serde(rename = "authorizationOrganizationNameSnapshot")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub authorization_organization_name_snapshot: Option<String>,

    #[serde(rename = "billingOrganizationNameSnapshot")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub billing_organization_name_snapshot: Option<String>,

    pub status: String,

    #[serde(rename = "seatStatus")]
    pub seat_status: String,

    #[serde(rename = "reasonCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reason_code: Option<String>,

    #[serde(rename = "resolvedAtEpochMillis")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub resolved_at_epoch_millis: Option<String>,

    #[serde(rename = "commerceOrderId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub commerce_order_id: Option<String>,

    #[serde(rename = "commerceSubscriptionId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub commerce_subscription_id: Option<String>,

    #[serde(rename = "commercePaymentId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub commerce_payment_id: Option<String>,

    #[serde(rename = "billingWalletId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub billing_wallet_id: Option<String>,

    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub snapshot: Option<std::collections::HashMap<String, serde_json::Value>>,
}
