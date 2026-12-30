//! Billing-subject resolution backed by authoritative IAM organization
//! membership.
//!
//! The IAM module's `iam_organization_membership` table is the source of truth
//! for active organization membership. Rows carry raw string organization ids
//! (`iamorg-<uuid>` or numeric snowflakes); the resolver projects them through
//! the canonical numeric `organization_scope_id` mapping in Rust. The legacy
//! `iam_gateway_membership` mirror was retired (migration 0087) and is no
//! longer part of the schema or read path.
//!
//! 1. A credential scoped to `organization_id != 0` (ORGANIZATION login or an
//!    organization-bound API key) resolves team billing only when the user has
//!    an active IAM membership in that organization; otherwise it fails closed
//!    with `MembershipRequired` (explicit 403).
//! 2. A credential scoped to `organization_id == 0` (TENANT login or an
//!    unbound Key) is fixed to the tenant-level personal bucket and never
//!    derives an organization from the user's membership list.

use sqlx::PgPool;

use super::organization_membership::load_active_organization_memberships;
use super::team_seat_admission::PostgresTeamSeatAdmissionResolver;
use super::team_seat_login::PostgresTeamSeatLoginTrigger;
use crate::application::AuthenticatedApiKeyContext;
use crate::application::CachedBillingSubjectResolver;
use crate::application::TeamSeatAdmissionBillingSubjectResolver;
use crate::application::TeamSeatLoginTriggerBillingSubjectResolver;
use crate::infrastructure::sql::store_error::redacted_store_error;
use crate::ports::{
    BillingSubjectError, BillingSubjectFuture, BillingSubjectResolver, BillingSubjectSource,
    ResolvedBillingSubject, TeamSeatAdmissionResolver, TeamSeatLoginTrigger,
};

#[derive(Debug, Clone)]
pub struct PostgresBillingSubjectResolver {
    pool: PgPool,
}

struct MembershipRow {
    organization_id: i64,
    organization_name_snapshot: String,
}

impl PostgresBillingSubjectResolver {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }

    /// 启动期自检：权威 IAM 组织成员表不存在时返回 false，组合层对组织流量
    /// fail-closed，避免每个请求都打出缺表告警。
    pub async fn table_ready(&self) -> bool {
        sqlx::query_scalar::<_, i64>(
            "SELECT COUNT(*) FROM information_schema.tables \
             WHERE table_schema = current_schema() \
               AND table_name = 'iam_organization_membership'",
        )
        .fetch_one(&self.pool)
        .await
        .map(|count| count > 0)
        .unwrap_or(false)
    }

    async fn active_memberships(
        &self,
        tenant_id: i64,
        user_id: i64,
    ) -> Result<Vec<MembershipRow>, BillingSubjectError> {
        load_active_organization_memberships(&self.pool, tenant_id, user_id)
            .await
            .map(|rows| {
                rows.into_iter()
                    .map(|row| MembershipRow {
                        organization_id: row.organization_id,
                        organization_name_snapshot: row.organization_name,
                    })
                    .collect()
            })
            .map_err(|error| {
                BillingSubjectError::Transient(
                    redacted_store_error(
                        "failed to load billing subject IAM organization memberships",
                        error,
                    )
                    .to_string(),
                )
            })
    }
}

fn resolve_membership_subject(
    context: &AuthenticatedApiKeyContext,
    rows: &[MembershipRow],
) -> Result<ResolvedBillingSubject, BillingSubjectError> {
    if context.tenant_id <= 0 || context.user_id <= 0 || context.organization_id == 0 {
        return Ok(ResolvedBillingSubject::personal());
    }
    match rows
        .iter()
        .find(|row| row.organization_id == context.organization_id)
    {
        Some(row) => Ok(ResolvedBillingSubject::team(
            row.organization_id,
            non_empty(row.organization_name_snapshot.as_str()),
            BillingSubjectSource::KeyBound,
        )),
        None => Err(BillingSubjectError::MembershipRequired {
            organization_id: context.organization_id,
        }),
    }
}

impl BillingSubjectResolver for PostgresBillingSubjectResolver {
    fn resolve<'a>(&'a self, context: &'a AuthenticatedApiKeyContext) -> BillingSubjectFuture<'a> {
        Box::pin(async move {
            // 服务级/平台级主体与 TENANT 作用域凭证不参与团队计费，直接解析为个人。
            if context.tenant_id <= 0 || context.user_id <= 0 || context.organization_id == 0 {
                return Ok(ResolvedBillingSubject::personal());
            }
            let rows = self
                .active_memberships(context.tenant_id, context.user_id)
                .await?;
            resolve_membership_subject(context, &rows)
        })
    }
}

fn non_empty(value: &str) -> Option<String> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_owned())
    }
}

/// 权威 IAM 组织成员来源缺失时的降级实现。
///
/// 不含组织上下文的主体可以继续按个人计费（既有行为）；显式绑定组织的
/// 流量属于团队/组织流量，无法验证成员关系时必须 fail-closed，不能静默
/// 降级为个人计费从而绕过团队席位准入。
#[derive(Debug, Clone, Default)]
pub struct PersonalFallbackBillingSubjectResolver;

impl BillingSubjectResolver for PersonalFallbackBillingSubjectResolver {
    fn resolve<'a>(&'a self, context: &'a AuthenticatedApiKeyContext) -> BillingSubjectFuture<'a> {
        Box::pin(async move {
            if context.organization_id != 0 {
                return Err(BillingSubjectError::Transient(
                    "IAM organization membership source is unavailable; cannot validate organization team traffic"
                        .to_owned(),
                ));
            }
            Ok(ResolvedBillingSubject::personal())
        })
    }
}

/// 组合辅助：权威 IAM 组织成员表就绪时使用真实解析，否则按上面的“个人可
/// 降级、组织流量 fail-closed”规则处理；返回的解析器统一经过商业团队席位准入装饰器。
pub async fn billing_subject_resolver_for_pool(
    pool: PgPool,
) -> std::sync::Arc<dyn BillingSubjectResolver> {
    let store = PostgresBillingSubjectResolver::new(pool.clone());
    let base: std::sync::Arc<dyn BillingSubjectResolver> = if store.table_ready().await {
        std::sync::Arc::new(store)
    } else {
        tracing::warn!(
            "iam_organization_membership table is missing; billing subject resolution fails closed for organization traffic"
        );
        std::sync::Arc::new(PersonalFallbackBillingSubjectResolver)
    };
    // Resolved organization traffic first runs the membership-owned LOGIN
    // trigger (system/self semantics, no manager capability). Only after that
    // does the outer seat-admission decorator read the ledger, so a freshly
    // allocated DEPT_LOGIN grant is visible to admission on this request.
    // Both adapters use the same federated database; a missing dependency is
    // never a fallback: organization traffic fails closed with a typed
    // TeamSeatUnavailable error.
    let login_trigger: std::sync::Arc<dyn TeamSeatLoginTrigger> =
        std::sync::Arc::new(PostgresTeamSeatLoginTrigger::new(pool.clone()));
    let base_with_login_trigger: std::sync::Arc<dyn BillingSubjectResolver> = std::sync::Arc::new(
        TeamSeatLoginTriggerBillingSubjectResolver::new(base, Some(login_trigger)),
    );
    let seat_admission: std::sync::Arc<dyn TeamSeatAdmissionResolver> =
        std::sync::Arc::new(PostgresTeamSeatAdmissionResolver::new(pool));
    let admitted: std::sync::Arc<dyn BillingSubjectResolver> =
        std::sync::Arc::new(TeamSeatAdmissionBillingSubjectResolver::new(
            base_with_login_trigger,
            Some(seat_admission),
        ));
    std::sync::Arc::new(CachedBillingSubjectResolver::new(admitted))
}

#[cfg(test)]
mod tests {
    use super::{
        non_empty, resolve_membership_subject, MembershipRow, PersonalFallbackBillingSubjectResolver,
    };
    use crate::application::AuthenticatedApiKeyContext;
    use crate::domain::BillingOwnerKind;
    use crate::ports::{BillingSubjectError, BillingSubjectResolver, BillingSubjectSource};

    #[test]
    fn non_empty_trims_and_rejects_blank() {
        assert_eq!(non_empty(" 团队A ").as_deref(), Some("团队A"));
        assert_eq!(non_empty("   "), None);
    }

    fn context(organization_id: i64) -> AuthenticatedApiKeyContext {
        AuthenticatedApiKeyContext {
            api_key_id: 1,
            api_key_name_snapshot: "key".to_owned(),
            tenant_id: 100,
            organization_id,
            user_id: 7,
            group_id: 1,
            group_code: "group".to_owned(),
            pricing_plan_code: "plan".to_owned(),
        }
    }

    #[tokio::test]
    async fn fallback_fails_closed_for_org_bound_traffic_but_keeps_personal() {
        let resolver = PersonalFallbackBillingSubjectResolver;
        assert!(matches!(
            resolver.resolve(&context(9)).await,
            Err(BillingSubjectError::Transient(_))
        ));
        assert!(resolver.resolve(&context(0)).await.is_ok());
    }

    fn membership(organization_id: i64, organization_name_snapshot: &str) -> MembershipRow {
        MembershipRow {
            organization_id,
            organization_name_snapshot: organization_name_snapshot.to_owned(),
        }
    }

    #[test]
    fn tenant_scope_credential_stays_on_the_personal_bucket_with_active_memberships() {
        let rows = vec![membership(5, "Org Five"), membership(6, "Org Six")];
        let resolved = resolve_membership_subject(&context(0), &rows)
            .expect("tenant-scoped credentials always resolve personal billing");
        assert_eq!(BillingOwnerKind::Personal, resolved.kind);
        assert_eq!(0, resolved.organization_id);
        assert_eq!(BillingSubjectSource::ExplicitPersonal, resolved.source);
    }

    #[test]
    fn organization_scope_requires_an_active_membership_in_the_declared_organization() {
        let rows = vec![membership(5, "Org Five")];
        let resolved = resolve_membership_subject(&context(5), &rows)
            .expect("an active membership resolves organization team billing");
        assert_eq!(BillingOwnerKind::Organization, resolved.kind);
        assert_eq!(5, resolved.organization_id);
        assert_eq!(Some("Org Five".to_owned()), resolved.organization_name_snapshot);
        assert_eq!(BillingSubjectSource::KeyBound, resolved.source);

        let error = resolve_membership_subject(&context(6), &rows)
            .expect_err("a missing active membership must fail closed");
        assert!(matches!(
            error,
            BillingSubjectError::MembershipRequired { organization_id: 6 }
        ));
    }
}
