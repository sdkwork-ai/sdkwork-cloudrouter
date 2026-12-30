//! Authoritative IAM organization membership reads shared by billing-subject
//! resolution and commercial team-seat admission.
//!
//! `iam_organization_membership` in the IAM module is the source of truth for
//! active organization members. Rows carry raw string organization ids
//! (`iamorg-<uuid>` legacy ids or numeric snowflake ids), while Cloud Router
//! scopes use the canonical positive numeric projection from
//! `sdkwork_utils_rust::organization_scope_id`. The lookup loads the tenant and
//! user's active memberships and projects each raw organization id in Rust;
//! SQL never equates a raw IAM id with the numeric gateway scope.

use sqlx::{PgPool, Row};

/// One active IAM organization membership projected onto the gateway's numeric
/// organization scope.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct ActiveOrganizationMembership {
    pub organization_id: i64,
    pub organization_name: String,
}

/// Active membership rows for one tenant and user. `iam_organization` only
/// supplies the display-name snapshot; a membership whose organization row is
/// absent still projects, with an empty snapshot.
pub(super) const ACTIVE_ORGANIZATION_MEMBERSHIPS_SQL: &str = r#"
SELECT m.organization_id AS raw_organization_id,
       COALESCE(o.name, '') AS organization_name
FROM iam_organization_membership m
LEFT JOIN iam_organization o
  ON o.id = m.organization_id
 AND o.tenant_id = m.tenant_id
WHERE m.tenant_id = CAST($1 AS TEXT)
  AND m.user_id = CAST($2 AS TEXT)
  AND m.status = 'active'
  AND COALESCE(m.is_deleted, 0) = 0
  AND m.organization_id <> '0'
ORDER BY m.is_primary DESC, m.joined_at, m.id
"#;

/// Project a raw IAM organization id onto the positive numeric scope used by
/// Cloud Router billing and seat admission. Blank, zero, and negative values
/// never resolve to a commercial organization.
pub(super) fn project_organization_scope(raw_organization_id: &str) -> Option<i64> {
    let value = raw_organization_id.trim();
    if value.is_empty() || value == "0" {
        return None;
    }
    if let Ok(parsed) = value.parse::<i64>() {
        return (parsed > 0).then_some(parsed);
    }
    let scope = sdkwork_utils_rust::organization_scope_id(Some(value))?;
    let scope = i64::try_from(scope).ok()?;
    (scope > 0).then_some(scope)
}

/// Load every active organization membership for one tenant and user and
/// project its raw organization id onto the numeric gateway scope.
pub(super) async fn load_active_organization_memberships(
    pool: &PgPool,
    tenant_id: i64,
    user_id: i64,
) -> Result<Vec<ActiveOrganizationMembership>, sqlx::Error> {
    if tenant_id <= 0 || user_id <= 0 {
        return Ok(Vec::new());
    }
    let rows = sqlx::query(ACTIVE_ORGANIZATION_MEMBERSHIPS_SQL)
        .bind(tenant_id)
        .bind(user_id)
        .fetch_all(pool)
        .await?;
    let mut memberships = Vec::with_capacity(rows.len());
    for row in rows {
        let raw_organization_id: String = row.try_get("raw_organization_id")?;
        let Some(organization_id) = project_organization_scope(&raw_organization_id) else {
            continue;
        };
        let organization_name: String = row.try_get("organization_name")?;
        memberships.push(ActiveOrganizationMembership {
            organization_id,
            organization_name,
        });
    }
    Ok(memberships)
}

/// Whether the user is an active member of the organization identified by its
/// numeric gateway scope. An inactive or removed IAM membership is always
/// false, regardless of any legacy gateway projection row.
pub(super) async fn active_organization_member_exists(
    pool: &PgPool,
    tenant_id: i64,
    user_id: i64,
    organization_id: i64,
) -> Result<bool, sqlx::Error> {
    if organization_id <= 0 {
        return Ok(false);
    }
    Ok(
        load_active_organization_memberships(pool, tenant_id, user_id)
            .await?
            .iter()
            .any(|membership| membership.organization_id == organization_id),
    )
}

#[cfg(test)]
mod tests {
    use super::{project_organization_scope, ACTIVE_ORGANIZATION_MEMBERSHIPS_SQL};

    #[test]
    fn active_membership_sql_reads_authoritative_iam_membership_without_raw_numeric_equality() {
        for expected in [
            "FROM iam_organization_membership m",
            "LEFT JOIN iam_organization o",
            "m.tenant_id = CAST($1 AS TEXT)",
            "m.user_id = CAST($2 AS TEXT)",
            "m.status = 'active'",
            "COALESCE(m.is_deleted, 0) = 0",
            "m.organization_id <> '0'",
        ] {
            assert!(
                ACTIVE_ORGANIZATION_MEMBERSHIPS_SQL.contains(expected),
                "authoritative IAM membership SQL must contain: {expected}"
            );
        }
        for forbidden in [
            "FROM iam_gateway_membership",
            "organization_id = $3",
            "m.organization_id = CAST($",
        ] {
            assert!(
                !ACTIVE_ORGANIZATION_MEMBERSHIPS_SQL.contains(forbidden),
                "authoritative IAM membership SQL must not rely on the stale projection or equate raw ids: {forbidden}"
            );
        }
    }

    #[test]
    fn project_organization_scope_maps_raw_and_numeric_iam_ids() {
        let raw = "iamorg-500e6f87-aca2-4731-b4e3-087f9ecb0249";
        let expected = sdkwork_utils_rust::organization_scope_id(Some(raw))
            .and_then(|scope| i64::try_from(scope).ok());
        assert_eq!(Some(2_904_049_576_270_590_581), expected);
        assert_eq!(project_organization_scope(raw), expected);
        assert_eq!(project_organization_scope("200001"), Some(200001));
        assert_eq!(project_organization_scope(" 200001 "), Some(200001));
        assert_eq!(project_organization_scope("0"), None);
        assert_eq!(project_organization_scope(""), None);
        assert_eq!(project_organization_scope("   "), None);
        assert_eq!(project_organization_scope("-1"), None);
    }
}
