use serde::{Deserialize, Serialize};

/// Immutable request-time usage attribution for one request log row. Nullable references stay unknown for legacy rows instead of being inferred.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct UsageAttributionView {
    /// IAM application the request was attributed to.
    #[serde(rename = "applicationId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub application_id: Option<String>,

    /// Organization that authorized the request.
    #[serde(rename = "authorizationOrganizationId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub authorization_organization_id: Option<String>,

    /// Authorization organization name captured when the request completed.
    #[serde(rename = "authorizationOrganizationNameSnapshot")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub authorization_organization_name_snapshot: Option<String>,

    /// Organization charged for the request.
    #[serde(rename = "billingOrganizationId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub billing_organization_id: Option<String>,

    /// Billing organization name captured when the request completed.
    #[serde(rename = "billingOrganizationNameSnapshot")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub billing_organization_name_snapshot: Option<String>,

    /// Verified billing wallet reference.
    #[serde(rename = "billingWalletId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub billing_wallet_id: Option<String>,

    /// Verified commerce order reference.
    #[serde(rename = "commerceOrderId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub commerce_order_id: Option<String>,

    /// Verified commerce payment reference.
    #[serde(rename = "commercePaymentId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub commerce_payment_id: Option<String>,

    /// Verified commerce subscription reference.
    #[serde(rename = "commerceSubscriptionId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub commerce_subscription_id: Option<String>,

    /// IAM enterprise authorization order the request was attributed to.
    #[serde(rename = "enterpriseOrderId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub enterprise_order_id: Option<String>,

    /// Human-readable enterprise authorization order number snapshot.
    #[serde(rename = "enterpriseOrderNo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub enterprise_order_no: Option<String>,

    /// Membership seat assignment the request was attributed to.
    #[serde(rename = "membershipSeatAssignmentId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_seat_assignment_id: Option<String>,

    /// Seat number within the membership team subscription.
    #[serde(rename = "membershipSeatNo")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_seat_no: Option<String>,

    /// Membership team subscription whose seat admitted the request.
    #[serde(rename = "membershipSubscriptionId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_subscription_id: Option<String>,

    /// Membership subscription lifecycle status captured at admission.
    #[serde(rename = "membershipSubscriptionStatus")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub membership_subscription_status: Option<String>,

    /// Why attribution resolved the way it did.
    #[serde(rename = "reasonCode")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reason_code: Option<String>,

    /// Epoch milliseconds when attribution resolved.
    #[serde(rename = "resolvedAtEpochMillis")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub resolved_at_epoch_millis: Option<String>,

    /// How the seat was allocated: manual, department_auto, or department_login.
    #[serde(rename = "seatAllocationMethod")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seat_allocation_method: Option<String>,

    /// Epoch milliseconds when the seat was assigned.
    #[serde(rename = "seatAssignedAtEpochMillis")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seat_assigned_at_epoch_millis: Option<String>,

    /// IAM enterprise seat the request was attributed to; null when seat attribution is not resolved.
    #[serde(rename = "seatId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seat_id: Option<String>,

    /// Seat name captured when the request completed.
    #[serde(rename = "seatNameSnapshot")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seat_name_snapshot: Option<String>,

    /// Seat allocation policy that produced the attribution.
    #[serde(rename = "seatPolicyId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seat_policy_id: Option<String>,

    /// Seat attribution resolution status.
    #[serde(rename = "seatStatus")]
    pub seat_status: String,

    /// Bounded JSON attribution snapshot captured at request completion.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub snapshot: Option<std::collections::HashMap<String, String>>,

    /// Usage attribution resolution status.
    pub status: String,

    /// Cloud Router tenant that recorded the usage.
    #[serde(rename = "tenantId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tenant_id: Option<String>,

    /// Cloud Router user that issued the request.
    #[serde(rename = "userId")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub user_id: Option<String>,

    /// User display name captured when the request completed.
    #[serde(rename = "userNameSnapshot")]
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub user_name_snapshot: Option<String>,
}
