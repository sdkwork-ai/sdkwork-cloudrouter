//! Membership-backed adapter for the CloudRouter LOGIN seat trigger.
//!
//! The router never writes the membership seat ledger itself. It calls the
//! membership-owned trusted system/self trigger through the in-process
//! repository crate; membership applies the normal `login` policy, capacity,
//! blacklist, suspension and idempotency rules under its own per-subscription
//! lock and IAM directory snapshot.

use std::sync::Arc;

use sdkwork_account_repository_sqlx::PostgresBillingPolicyStore;
use sdkwork_contract_service::{CommerceServiceError, CommerceServiceErrorKind};
use sdkwork_membership_repository_sqlx::shared::current_timestamp_string;
use sdkwork_membership_repository_sqlx::{
    resolve_team_organization_subject_by_scope, AccountEnterpriseServiceAvailability,
    PostgresCommerceMembershipStore, SystemTeamSeatLoginCommand,
};
use sqlx::PgPool;

use crate::ports::{
    TeamSeatLoginTrigger, TeamSeatLoginTriggerError, TeamSeatLoginTriggerOutcome,
    TeamSeatLoginTriggerRequest,
};

/// PostgreSQL adapter that invokes the membership-owned system/self LOGIN
/// trigger using the resolved tenant, organization and authenticated user.
pub struct PostgresTeamSeatLoginTrigger {
    pool: PgPool,
    store: PostgresCommerceMembershipStore,
}

impl PostgresTeamSeatLoginTrigger {
    pub fn new(pool: PgPool) -> Self {
        // The login trigger can create a new occupied seat. Wire the same
        // account-owned availability adapter the API/runtime membership stores
        // use: explicit BYOK or live usable Token Bank Credits is required for
        // a new gate-authorized allocation. Existing occupied members remain
        // idempotent inside the membership trigger itself.
        let availability = AccountEnterpriseServiceAvailability::new(Arc::new(
            PostgresBillingPolicyStore::new(pool.clone()),
        ));
        let store = PostgresCommerceMembershipStore::new(pool.clone())
            .with_enterprise_service_availability(Arc::new(availability));
        Self {
            pool,
            store,
        }
    }
}

#[async_trait::async_trait]
impl TeamSeatLoginTrigger for PostgresTeamSeatLoginTrigger {
    async fn trigger_login(
        &self,
        request: &TeamSeatLoginTriggerRequest,
    ) -> Result<TeamSeatLoginTriggerOutcome, TeamSeatLoginTriggerError> {
        // Defense in depth: the ids come from the verified context, so a
        // non-positive value is not a real tenant/organization/member. Do not
        // ask membership for a seat; let the existing admission deny.
        if request.tenant_id <= 0 || request.organization_id <= 0 || request.user_id <= 0 {
            return Ok(TeamSeatLoginTriggerOutcome::NoAllocation {
                reason_code: "invalid_verified_context",
            });
        }
        // The gateway billing subject carries only the numeric organization
        // scope, while membership's team rows key on the raw verified IAM
        // subject (`iamorg-<uuid>`). Resolve that raw subject through the
        // membership-owned read before invoking the trusted login trigger;
        // otherwise every string-plane organization would miss its seat pool.
        let organization_id = match resolve_team_organization_subject_by_scope(
            &self.pool,
            request.tenant_id,
            request.organization_id,
        )
        .await
        {
            Ok(Some(value)) => value,
            Ok(None) => {
                return Ok(TeamSeatLoginTriggerOutcome::NoAllocation {
                    reason_code: "team_organization_not_found",
                });
            }
            Err(error) => {
                return Err(TeamSeatLoginTriggerError::Infrastructure(format!(
                    "membership team seat login organization resolution failed ({})",
                    error.code()
                )));
            }
        };
        let command = SystemTeamSeatLoginCommand {
            tenant_id: request.tenant_id.to_string(),
            organization_id,
            user_id: request.user_id.to_string(),
            requested_at: current_timestamp_string(),
        };
        match self.store.trigger_system_team_seat_login(command).await {
            Ok(assignment) => Ok(TeamSeatLoginTriggerOutcome::SeatAvailable {
                seat_no: assignment.seat_no,
            }),
            Err(error) => classify_membership_login_error(error),
        }
    }
}

/// Membership refusals that mean "no seat was allocated for this member" are
/// deterministic; the unchanged seat admission decision will produce today's
/// denial. Everything else is an infrastructure/configuration failure and must
/// fail closed with a typed unavailable error.
fn classify_membership_login_error(
    error: CommerceServiceError,
) -> Result<TeamSeatLoginTriggerOutcome, TeamSeatLoginTriggerError> {
    match error.kind() {
        CommerceServiceErrorKind::Conflict
        | CommerceServiceErrorKind::Validation
        | CommerceServiceErrorKind::NotFound
        | CommerceServiceErrorKind::InvalidState
        | CommerceServiceErrorKind::Unauthorized
        | CommerceServiceErrorKind::Unauthenticated => {
            Ok(TeamSeatLoginTriggerOutcome::NoAllocation {
                reason_code: login_refusal_reason_code(error.message()),
            })
        }
        _ => Err(TeamSeatLoginTriggerError::Infrastructure(format!(
            "membership team seat login trigger failed ({})",
            error.code()
        ))),
    }
}

/// Keeps only the stable membership refusal code for observability. The
/// human-readable suffix is never logged or returned.
fn login_refusal_reason_code(message: &str) -> &'static str {
    let prefix = message.split(':').next().unwrap_or_default().trim();
    match prefix {
        "seat_login_policy_not_found" => "seat_login_policy_not_found",
        "seat_capacity_exceeded" => "seat_capacity_exceeded",
        "seat_blacklisted" => "seat_blacklisted",
        "team_subscription_inactive" => "team_subscription_inactive",
        "team_subscription_unbound" => "team_subscription_unbound",
        "not_organization_member" => "not_organization_member",
        "organization_scope_required" => "organization_scope_required",
        "seat_assignment_not_found" => "seat_assignment_not_found",
        _ => "seat_login_not_allocated",
    }
}

#[cfg(test)]
mod tests {
    use super::{classify_membership_login_error, login_refusal_reason_code};
    use crate::ports::{TeamSeatLoginTriggerError, TeamSeatLoginTriggerOutcome};
    use sdkwork_contract_service::CommerceServiceError;

    #[test]
    fn deterministic_membership_refusals_become_no_allocation() {
        for (error, expected) in [
            (
                CommerceServiceError::not_found(
                    "seat_login_policy_not_found: no login policy covers the member",
                ),
                "seat_login_policy_not_found",
            ),
            (
                CommerceServiceError::conflict(
                    "seat_capacity_exceeded: seats_used has reached seats_purchased",
                ),
                "seat_capacity_exceeded",
            ),
            (
                CommerceServiceError::conflict(
                    "seat_blacklisted: the member is blacklisted from this team seat pool",
                ),
                "seat_blacklisted",
            ),
            (
                CommerceServiceError::conflict(
                    "team_subscription_inactive: organization has no active team subscription",
                ),
                "team_subscription_inactive",
            ),
            (
                CommerceServiceError::validation(
                    "not_organization_member: login trigger target is not an active organization member",
                ),
                "not_organization_member",
            ),
        ] {
            match classify_membership_login_error(error) {
                Ok(TeamSeatLoginTriggerOutcome::NoAllocation { reason_code }) => {
                    assert_eq!(reason_code, expected)
                }
                other => panic!("expected deterministic no-allocation, got {other:?}"),
            }
        }
    }

    #[test]
    fn membership_storage_and_transport_failures_are_redacted_unavailable() {
        for error in [
            CommerceServiceError::storage("SELECT secret_column FROM secret_table failed"),
            CommerceServiceError::transport("connection refused to secret-host"),
        ] {
            match classify_membership_login_error(error) {
                Err(TeamSeatLoginTriggerError::Infrastructure(message)) => {
                    assert!(message.starts_with("membership team seat login trigger failed"));
                    assert!(!message.contains("secret"));
                    assert!(!message.contains("SELECT"));
                }
                other => panic!("expected unavailable infrastructure failure, got {other:?}"),
            }
        }
    }

    #[test]
    fn refusal_reason_code_never_echoes_the_message_suffix() {
        assert_eq!(
            login_refusal_reason_code("seat_blacklisted: private member detail"),
            "seat_blacklisted"
        );
        assert_eq!(
            login_refusal_reason_code("unexpected detail"),
            "seat_login_not_allocated"
        );
    }
}
