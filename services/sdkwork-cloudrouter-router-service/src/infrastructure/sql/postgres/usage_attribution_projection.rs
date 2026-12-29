use sqlx::Row;

use crate::domain::{DomainError, DomainResult};
use crate::ports::UsageAttributionView;

pub(crate) fn attribution_projection(alias: &str) -> String {
    let id_columns = [
        ("tenant_id", "tenant_id"),
        ("user_id", "user_id"),
        (
            "authorization_organization_id",
            "authorization_organization_id",
        ),
        ("billing_organization_id", "billing_organization_id"),
    ];
    let text_columns = [
        ("application_id", "application_id"),
        ("enterprise_order_id", "enterprise_order_id"),
        ("enterprise_order_no", "enterprise_order_no"),
        ("seat_id", "seat_id"),
        ("seat_name_snapshot", "seat_name_snapshot"),
        ("seat_allocation_method", "seat_allocation_method"),
        ("seat_policy_id", "seat_policy_id"),
        ("user_name_snapshot", "user_name_snapshot"),
        (
            "authorization_organization_name_snapshot",
            "authorization_organization_name_snapshot",
        ),
        (
            "billing_organization_name_snapshot",
            "billing_organization_name_snapshot",
        ),
        ("reason_code", "attribution_reason_code"),
        ("commerce_order_id", "commerce_order_id"),
        ("commerce_subscription_id", "commerce_subscription_id"),
        ("commerce_payment_id", "commerce_payment_id"),
        ("billing_wallet_id", "billing_wallet_id"),
        (
            "membership_subscription_id",
            "membership_subscription_id",
        ),
        (
            "membership_seat_assignment_id",
            "membership_seat_assignment_id",
        ),
        (
            "membership_subscription_status",
            "membership_subscription_status",
        ),
        ("organization_member_id", "organization_member_id"),
    ];
    let mut projection = id_columns
        .into_iter()
        .map(|(field, column)| format!("CAST({alias}.{column} AS TEXT) AS attribution_{field}"))
        .chain(
            text_columns
                .into_iter()
                .map(|(field, column)| format!("{alias}.{column} AS attribution_{field}")),
        )
        .collect::<Vec<_>>();
    projection.push(format!(
        "{alias}.seat_assigned_at_epoch_millis AS attribution_seat_assigned_at_epoch_millis"
    ));
    projection.push(format!(
        "{alias}.membership_seat_no AS attribution_membership_seat_no"
    ));
    projection.push(format!(
        "{alias}.attribution_resolved_at_epoch_millis AS attribution_resolved_at_epoch_millis"
    ));
    projection.push(format!(
        "COALESCE({alias}.usage_attribution_status, 'legacy_unresolved') AS attribution_status"
    ));
    projection.push(format!(
        "COALESCE({alias}.seat_attribution_status, 'legacy_unresolved') AS attribution_seat_status"
    ));
    projection.push(
        "trace_detail.usage_attribution_snapshot AS attribution_snapshot".to_owned(),
    );
    projection.join(",\n            ")
}

pub(crate) fn map_attribution(row: &sqlx::postgres::PgRow) -> DomainResult<UsageAttributionView> {
    Ok(UsageAttributionView {
        tenant_id: optional_text(row, "attribution_tenant_id"),
        user_id: optional_text(row, "attribution_user_id"),
        authorization_organization_id: optional_text(
            row,
            "attribution_authorization_organization_id",
        ),
        billing_organization_id: optional_text(row, "attribution_billing_organization_id"),
        application_id: optional_text(row, "attribution_application_id"),
        enterprise_order_id: optional_text(row, "attribution_enterprise_order_id"),
        enterprise_order_no: optional_text(row, "attribution_enterprise_order_no"),
        seat_id: optional_text(row, "attribution_seat_id"),
        seat_name_snapshot: optional_text(row, "attribution_seat_name_snapshot"),
        seat_assigned_at_epoch_millis: optional_i64(
            row,
            "attribution_seat_assigned_at_epoch_millis",
        )
        .map(|value| value.to_string()),
        seat_allocation_method: optional_text(row, "attribution_seat_allocation_method"),
        seat_policy_id: optional_text(row, "attribution_seat_policy_id"),
        user_name_snapshot: optional_text(row, "attribution_user_name_snapshot"),
        authorization_organization_name_snapshot: optional_text(
            row,
            "attribution_authorization_organization_name_snapshot",
        ),
        billing_organization_name_snapshot: optional_text(
            row,
            "attribution_billing_organization_name_snapshot",
        ),
        status: required_status(row, "attribution_status")?,
        seat_status: required_status(row, "attribution_seat_status")?,
        reason_code: optional_text(row, "attribution_reason_code"),
        resolved_at_epoch_millis: optional_i64(row, "attribution_resolved_at_epoch_millis")
            .map(|value| value.to_string()),
        commerce_order_id: optional_text(row, "attribution_commerce_order_id"),
        commerce_subscription_id: optional_text(row, "attribution_commerce_subscription_id"),
        commerce_payment_id: optional_text(row, "attribution_commerce_payment_id"),
        billing_wallet_id: optional_text(row, "attribution_billing_wallet_id"),
        membership_subscription_id: optional_text(row, "attribution_membership_subscription_id"),
        membership_seat_assignment_id: optional_text(
            row,
            "attribution_membership_seat_assignment_id",
        ),
        membership_seat_no: optional_i64(row, "attribution_membership_seat_no")
            .map(|value| value.to_string()),
        membership_subscription_status: optional_text(
            row,
            "attribution_membership_subscription_status",
        ),
        organization_member_id: optional_text(row, "attribution_organization_member_id"),
        snapshot: row
            .try_get::<Option<serde_json::Value>, _>("attribution_snapshot")
            .map_err(|error| {
                DomainError::new(format!("invalid usage attribution snapshot: {error}"))
            })?,
    })
}

fn optional_text(row: &sqlx::postgres::PgRow, column: &str) -> Option<String> {
    row.try_get::<Option<String>, _>(column)
        .ok()
        .flatten()
        .filter(|value| !value.is_empty())
}

fn optional_i64(row: &sqlx::postgres::PgRow, column: &str) -> Option<i64> {
    row.try_get::<Option<i64>, _>(column)
        .ok()
        .flatten()
        .or_else(|| {
            row.try_get::<Option<i32>, _>(column)
                .ok()
                .flatten()
                .map(i64::from)
        })
}

fn required_status(row: &sqlx::postgres::PgRow, column: &str) -> DomainResult<String> {
    optional_text(row, column)
        .ok_or_else(|| DomainError::new(format!("missing {column} from database row")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn projection_exposes_scalars_snapshot_and_legacy_fallbacks() {
        let sql = attribution_projection("t");
        for expected in [
            "CAST(t.tenant_id AS TEXT) AS attribution_tenant_id",
            "t.seat_id AS attribution_seat_id",
            "t.commerce_subscription_id AS attribution_commerce_subscription_id",
            "t.membership_subscription_id AS attribution_membership_subscription_id",
            "t.membership_seat_assignment_id AS attribution_membership_seat_assignment_id",
            "t.membership_seat_no AS attribution_membership_seat_no",
            "t.membership_subscription_status AS attribution_membership_subscription_status",
            "t.organization_member_id AS attribution_organization_member_id",
            "t.attribution_resolved_at_epoch_millis",
            "trace_detail.usage_attribution_snapshot",
            "COALESCE(t.usage_attribution_status, 'legacy_unresolved')",
            "COALESCE(t.seat_attribution_status, 'legacy_unresolved')",
        ] {
            assert!(sql.contains(expected), "missing projection: {expected}");
        }
    }
}
