use serde::Serialize;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct UsageAttributionView {
    pub tenant_id: Option<String>,
    pub user_id: Option<String>,
    pub authorization_organization_id: Option<String>,
    pub billing_organization_id: Option<String>,
    pub application_id: Option<String>,
    pub enterprise_order_id: Option<String>,
    pub enterprise_order_no: Option<String>,
    pub seat_id: Option<String>,
    pub seat_name_snapshot: Option<String>,
    pub seat_assigned_at_epoch_millis: Option<String>,
    pub seat_allocation_method: Option<String>,
    pub seat_policy_id: Option<String>,
    pub user_name_snapshot: Option<String>,
    pub authorization_organization_name_snapshot: Option<String>,
    pub billing_organization_name_snapshot: Option<String>,
    pub status: String,
    pub seat_status: String,
    pub reason_code: Option<String>,
    pub resolved_at_epoch_millis: Option<String>,
    pub commerce_order_id: Option<String>,
    pub commerce_subscription_id: Option<String>,
    pub commerce_payment_id: Option<String>,
    pub billing_wallet_id: Option<String>,
    pub membership_subscription_id: Option<String>,
    pub membership_seat_assignment_id: Option<String>,
    pub membership_seat_no: Option<String>,
    pub membership_subscription_status: Option<String>,
    pub organization_member_id: Option<String>,
    pub snapshot: Option<serde_json::Value>,
}

impl Default for UsageAttributionView {
    fn default() -> Self {
        Self {
            tenant_id: None,
            user_id: None,
            authorization_organization_id: None,
            billing_organization_id: None,
            application_id: None,
            enterprise_order_id: None,
            enterprise_order_no: None,
            seat_id: None,
            seat_name_snapshot: None,
            seat_assigned_at_epoch_millis: None,
            seat_allocation_method: None,
            seat_policy_id: None,
            user_name_snapshot: None,
            authorization_organization_name_snapshot: None,
            billing_organization_name_snapshot: None,
            status: "legacy_unresolved".to_owned(),
            seat_status: "legacy_unresolved".to_owned(),
            reason_code: None,
            resolved_at_epoch_millis: None,
            commerce_order_id: None,
            commerce_subscription_id: None,
            commerce_payment_id: None,
            billing_wallet_id: None,
            membership_subscription_id: None,
            membership_seat_assignment_id: None,
            membership_seat_no: None,
            membership_subscription_status: None,
            organization_member_id: None,
            snapshot: None,
        }
    }
}

impl UsageAttributionView {
    pub fn legacy_unresolved() -> Self {
        Self::default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_camel_case_and_unknown_legacy_references_as_null() {
        let value = serde_json::to_value(UsageAttributionView::legacy_unresolved()).unwrap();
        assert_eq!(value["status"], "legacy_unresolved");
        assert_eq!(value["seatStatus"], "legacy_unresolved");
        assert!(value["seatId"].is_null());
        assert!(value["membershipSeatAssignmentId"].is_null());
        assert!(value["membershipSeatNo"].is_null());
        assert!(value["organizationMemberId"].is_null());
        assert!(value["authorizationOrganizationId"].is_null());
        assert!(value.get("snapshot").is_some());
    }
}
