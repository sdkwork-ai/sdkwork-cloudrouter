//! PostgreSQL reader for commercial membership team-seat admission.
//!
//! The membership tables are federated into the Cloud Router database. This
//! adapter is read-only and mirrors the membership service's own
//! `LOAD_TEAM_SUBSCRIPTION_ROW` effectiveness predicate:
//!
//! * the seat assignment is `active` for the resolved tenant/organization/user;
//! * its subscription is an organization-bound team subscription, scoped to the
//!   same tenant and organization;
//! * the subscription is in an effective lifecycle state and has not expired
//!   past its grace deadline;
//! * the member is active in the existing IAM member projection.
//!
//! No seat ledger is written here; `sdkwork-membership` stays the sole writer
//! and sole authority for commercial team seats.

use sqlx::{PgPool, Row};
use sdkwork_utils_rust::organization_scope_id;

use crate::infrastructure::sql::store_error::redacted_store_error;
use crate::ports::{
    TeamSeatAdmission, TeamSeatAdmissionError, TeamSeatAdmissionRequest, TeamSeatAdmissionResolver,
};

/// The IAM membership projection already consumed by the billing-subject
/// resolver. A commercial seat never overrides an inactive member.
const MEMBER_ACTIVE_SQL: &str = r#"
SELECT EXISTS (
    SELECT 1
    FROM iam_gateway_membership
    WHERE tenant_id = $1
      AND organization_id = $2
      AND user_id = $3
      AND status = 1
      AND deleted_at IS NULL
)
"#;

/// Active seat rows with the membership subscription facts needed to classify
/// the denial. Subscription effectiveness mirrors membership's canonical
/// `LOAD_TEAM_SUBSCRIPTION_ROW` query (including the seven-day grace window).
///
/// Membership team rows key `organization_id`/`subject_id` on the raw verified
/// IAM organization subject (`iamorg-<uuid>`) while the gateway billing subject
/// carries only the canonical numeric scope. SQL therefore cannot equate the
/// two: this query loads the tenant/user's active seat candidates and the
/// adapter projects each raw subject through `organization_scope_id` in Rust.
/// Filtering by tenant/user/state in SQL keeps that scan small and still
/// excludes every row from another tenant or user.
const ACTIVE_SEAT_ROWS_SQL: &str = r#"
SELECT
    sa.id AS seat_assignment_id,
    sa.subscription_id,
    CAST(sa.seat_no AS BIGINT) AS seat_no,
    COALESCE(sa.membership_id, '') AS organization_member_id,
    sa.organization_id AS seat_organization_id,
    (ms.id IS NOT NULL) AS subscription_found,
    COALESCE(ms.status, '') AS subscription_status,
    COALESCE(ms.subject_type, '') AS subscription_subject_type,
    COALESCE(ms.subject_id, '') AS subscription_subject_id,
    COALESCE(ms.organization_id, '') AS subscription_organization_id,
    COALESCE(ms.organization_binding_status, '') AS subscription_binding_status,
    (
        ms.id IS NOT NULL
        AND ms.status IN ('pending_activation', 'active', 'grace_period')
        AND (
            ms.expires_at IS NULL
            OR ms.expires_at > NOW()
            OR (ms.grace_until IS NOT NULL AND ms.grace_until > NOW())
        )
    ) AS subscription_effective
FROM membership_seat_assignment sa
LEFT JOIN membership_subscription ms
    ON ms.id = sa.subscription_id
   AND ms.tenant_id = sa.tenant_id
WHERE sa.tenant_id = CAST($1 AS TEXT)
  AND sa.user_id = CAST($2 AS TEXT)
  AND sa.state = 'active'
ORDER BY sa.assigned_at DESC, sa.id DESC
"#;

#[derive(Debug, Clone)]
pub struct PostgresTeamSeatAdmissionResolver {
    pool: PgPool,
}

struct ActiveSeatRow {
    seat_assignment_id: String,
    subscription_id: String,
    seat_no: i64,
    organization_member_id: Option<String>,
    subscription_found: bool,
    subscription_status: String,
    subscription_scope_matches: bool,
    subscription_effective: bool,
}

impl ActiveSeatRow {
    fn is_admissible(&self) -> bool {
        self.subscription_found && self.subscription_scope_matches && self.subscription_effective
    }
}

/// Compares a raw or numeric membership organization id with the numeric
/// gateway scope through the canonical one-way projection.
fn organization_scope_matches(requested_organization_id: i64, candidate: &str) -> bool {
    requested_organization_id > 0
        && organization_scope_id(Some(candidate.trim()))
            == u64::try_from(requested_organization_id).ok()
}

/// Projects the loaded active seat candidates into the admission view.
///
/// Rows whose seat organization does not project to the requested scope are
/// discarded. A subscription matches only when it is an organization-bound
/// subscription whose `subject_id` or `organization_id` projects to the same
/// scope, mirroring membership's own raw/numeric dual read.
fn active_seat_rows_for_organization(
    requested_organization_id: i64,
    rows: &[sqlx::postgres::PgRow],
) -> Result<Vec<ActiveSeatRow>, sqlx::Error> {
    let mut active = Vec::new();
    for row in rows {
        let seat_organization_id: String = row.try_get("seat_organization_id")?;
        if !organization_scope_matches(requested_organization_id, &seat_organization_id) {
            continue;
        }
        let subscription_found: bool = row.try_get("subscription_found")?;
        let subscription_subject_type: String = row.try_get("subscription_subject_type")?;
        let subscription_subject_id: String = row.try_get("subscription_subject_id")?;
        let subscription_organization_id: String =
            row.try_get("subscription_organization_id")?;
        let subscription_binding_status: String =
            row.try_get("subscription_binding_status")?;
        let subscription_scope_matches = subscription_found
            && subscription_subject_type == "organization"
            && subscription_binding_status == "bound"
            && (organization_scope_matches(requested_organization_id, &subscription_subject_id)
                || organization_scope_matches(
                    requested_organization_id,
                    &subscription_organization_id,
                ));
        let organization_member_id = row
            .try_get::<String, _>("organization_member_id")?
            .trim()
            .to_owned();
        active.push(ActiveSeatRow {
            seat_assignment_id: row.try_get("seat_assignment_id")?,
            subscription_id: row.try_get("subscription_id")?,
            seat_no: row.try_get("seat_no")?,
            organization_member_id: (!organization_member_id.is_empty())
                .then_some(organization_member_id),
            subscription_found,
            subscription_status: row.try_get("subscription_status")?,
            subscription_scope_matches,
            subscription_effective: row.try_get("subscription_effective")?,
        });
    }
    Ok(active)
}

impl PostgresTeamSeatAdmissionResolver {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

#[async_trait::async_trait]
impl TeamSeatAdmissionResolver for PostgresTeamSeatAdmissionResolver {
    async fn admit(
        &self,
        request: &TeamSeatAdmissionRequest,
    ) -> Result<TeamSeatAdmission, TeamSeatAdmissionError> {
        // Fail closed on the tenant/user shape the billing-subject resolver
        // treats as personal-only: such a caller can never hold a team
        // seat for a real organization.
        if request.tenant_id <= 0 || request.user_id <= 0 || request.organization_id <= 0 {
            return Err(TeamSeatAdmissionError::SubscriptionScopeMismatch);
        }

        let member_active = sqlx::query_scalar::<_, bool>(MEMBER_ACTIVE_SQL)
            .bind(request.tenant_id)
            .bind(request.organization_id)
            .bind(request.user_id)
            .fetch_one(&self.pool)
            .await
            .map_err(|error| {
                TeamSeatAdmissionError::Infrastructure(
                    redacted_store_error(
                        "failed to verify active organization membership for team seat admission",
                        error,
                    )
                    .to_string(),
                )
            })?;
        if !member_active {
            return Err(TeamSeatAdmissionError::MemberInactive);
        }

        let rows = sqlx::query(ACTIVE_SEAT_ROWS_SQL)
            .bind(request.tenant_id)
            .bind(request.user_id)
            .fetch_all(&self.pool)
            .await
            .map_err(|error| {
                TeamSeatAdmissionError::Infrastructure(
                    redacted_store_error("failed to read membership team seat admission", error)
                        .to_string(),
                )
            })?;
        let rows = active_seat_rows_for_organization(request.organization_id, &rows)
            .map_err(|error| {
                TeamSeatAdmissionError::Infrastructure(
                    redacted_store_error("failed to decode membership team seat admission", error)
                        .to_string(),
                )
            })?;

        decide_team_seat_admission(true, &rows)
    }
}

/// Pure decision over the already-loaded membership rows.
///
/// Kept separate from the SQL call so the admission truth table can be tested
/// without a database. The first admissible row wins; otherwise the most
/// specific denial reason is returned.
fn decide_team_seat_admission(
    member_active: bool,
    rows: &[ActiveSeatRow],
) -> Result<TeamSeatAdmission, TeamSeatAdmissionError> {
    if !member_active {
        return Err(TeamSeatAdmissionError::MemberInactive);
    }
    if let Some(row) = rows.iter().find(|row| row.is_admissible()) {
        return Ok(TeamSeatAdmission {
            subscription_id: row.subscription_id.clone(),
            seat_assignment_id: row.seat_assignment_id.clone(),
            seat_no: row.seat_no,
            subscription_status: row.subscription_status.clone(),
            organization_member_id: row.organization_member_id.clone(),
        });
    }
    if rows.is_empty() {
        return Err(TeamSeatAdmissionError::SeatNotAssigned);
    }
    if let Some(row) = rows.iter().find(|row| {
        row.subscription_found && row.subscription_scope_matches && !row.subscription_effective
    }) {
        return Err(TeamSeatAdmissionError::SubscriptionInactive {
            subscription_id: row.subscription_id.clone(),
            status: row.subscription_status.clone(),
        });
    }
    if rows
        .iter()
        .any(|row| !row.subscription_found || !row.subscription_scope_matches)
    {
        return Err(TeamSeatAdmissionError::SubscriptionScopeMismatch);
    }
    let row = rows
        .first()
        .expect("rows is non-empty after the empty check above");
    Err(TeamSeatAdmissionError::SubscriptionInactive {
        subscription_id: row.subscription_id.clone(),
        status: row.subscription_status.clone(),
    })
}

#[cfg(test)]
mod tests {
    use super::{
        decide_team_seat_admission, organization_scope_matches, ActiveSeatRow,
        ACTIVE_SEAT_ROWS_SQL, MEMBER_ACTIVE_SQL,
    };
    use crate::ports::TeamSeatAdmissionError;

    fn row(
        seat_assignment_id: &str,
        subscription_id: &str,
        status: &str,
        scope_matches: bool,
        effective: bool,
    ) -> ActiveSeatRow {
        ActiveSeatRow {
            seat_assignment_id: seat_assignment_id.to_owned(),
            subscription_id: subscription_id.to_owned(),
            seat_no: 1,
            organization_member_id: Some("org-member-1".to_owned()),
            subscription_found: true,
            subscription_status: status.to_owned(),
            subscription_scope_matches: scope_matches,
            subscription_effective: effective,
        }
    }

    #[test]
    fn an_active_seat_on_an_effective_scoped_subscription_is_admitted() {
        let rows = vec![row("seat-1", "subscription-1", "active", true, true)];
        let admission =
            decide_team_seat_admission(true, &rows).expect("valid team seat must be admitted");
        assert_eq!(admission.subscription_id, "subscription-1");
        assert_eq!(admission.seat_assignment_id, "seat-1");
        assert_eq!(admission.subscription_status, "active");
    }

    #[test]
    fn an_inactive_member_is_rejected_even_with_a_seat() {
        let rows = vec![row("seat-1", "subscription-1", "active", true, true)];
        assert_eq!(
            decide_team_seat_admission(false, &rows),
            Err(TeamSeatAdmissionError::MemberInactive)
        );
    }

    #[test]
    fn no_active_seat_is_rejected() {
        assert_eq!(
            decide_team_seat_admission(true, &[]),
            Err(TeamSeatAdmissionError::SeatNotAssigned)
        );
    }

    #[test]
    fn expired_or_cancelled_subscription_is_rejected() {
        for status in ["expired", "cancelled", "suspended", "terminated"] {
            let rows = vec![row("seat-1", "subscription-1", status, true, false)];
            assert_eq!(
                decide_team_seat_admission(true, &rows),
                Err(TeamSeatAdmissionError::SubscriptionInactive {
                    subscription_id: "subscription-1".to_owned(),
                    status: status.to_owned(),
                })
            );
        }
    }

    #[test]
    fn grace_period_within_grace_is_admitted_but_expired_grace_is_not() {
        let within_grace = vec![row("seat-1", "subscription-1", "grace_period", true, true)];
        assert!(decide_team_seat_admission(true, &within_grace).is_ok());
        let past_grace = vec![row("seat-1", "subscription-1", "grace_period", true, false)];
        assert!(matches!(
            decide_team_seat_admission(true, &past_grace),
            Err(TeamSeatAdmissionError::SubscriptionInactive { .. })
        ));
    }

    #[test]
    fn a_subscription_of_another_organization_or_tenant_is_rejected() {
        let rows = vec![row("seat-1", "subscription-1", "active", false, true)];
        assert_eq!(
            decide_team_seat_admission(true, &rows),
            Err(TeamSeatAdmissionError::SubscriptionScopeMismatch)
        );
    }

    #[test]
    fn a_valid_seat_wins_over_a_stale_invalid_one() {
        let rows = vec![
            row("seat-old", "subscription-old", "expired", true, false),
            row("seat-1", "subscription-1", "active", true, true),
        ];
        let admission = decide_team_seat_admission(true, &rows).expect("valid seat wins");
        assert_eq!(admission.seat_assignment_id, "seat-1");
    }

    #[test]
    fn membership_sql_enforces_tenant_organization_member_effectiveness_and_binding() {
        for expected in [
            "sa.state = 'active'",
            "sa.tenant_id = CAST($1 AS TEXT)",
            "sa.user_id = CAST($2 AS TEXT)",
            "sa.organization_id AS seat_organization_id",
            "COALESCE(sa.membership_id, '') AS organization_member_id",
            "ms.subject_type",
            "ms.subject_id",
            "ms.organization_id",
            "ms.organization_binding_status",
            "ms.status IN ('pending_activation', 'active', 'grace_period')",
            "ms.expires_at > NOW()",
            "ms.grace_until IS NOT NULL AND ms.grace_until > NOW()",
            "ms.id = sa.subscription_id",
            "ms.tenant_id = sa.tenant_id",
        ] {
            assert!(
                ACTIVE_SEAT_ROWS_SQL.contains(expected),
                "seat admission SQL must contain: {expected}"
            );
        }
        for forbidden in [
            "sa.organization_id = CAST(",
            "ms.subject_id = CAST(",
            "ms.organization_id = CAST(",
        ] {
            assert!(
                !ACTIVE_SEAT_ROWS_SQL.contains(forbidden),
                "seat admission SQL must not equate raw membership ids with the numeric gateway scope: {forbidden}"
            );
        }
        for expected in [
            "FROM iam_gateway_membership",
            "tenant_id = $1",
            "organization_id = $2",
            "user_id = $3",
            "status = 1",
            "deleted_at IS NULL",
        ] {
            assert!(
                MEMBER_ACTIVE_SQL.contains(expected),
                "member activity SQL must contain: {expected}"
            );
        }
    }

    #[test]
    fn membership_organization_scope_matches_raw_iam_subject_and_numeric_scope() {
        let raw = "iamorg-930003-team-grant";
        let scope = sdkwork_utils_rust::organization_scope_id(Some(raw))
            .and_then(|value| i64::try_from(value).ok())
            .expect("canonical scope");
        assert!(organization_scope_matches(scope, raw));
        assert!(organization_scope_matches(scope, &scope.to_string()));
        assert!(!organization_scope_matches(scope + 1, raw));
        assert!(!organization_scope_matches(0, raw));
        assert!(!organization_scope_matches(scope, "0"));
    }
}
