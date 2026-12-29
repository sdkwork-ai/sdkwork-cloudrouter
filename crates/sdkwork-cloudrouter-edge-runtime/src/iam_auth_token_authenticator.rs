//! IAM-backed auth-token authenticator for the open-api model routes.
//!
//! The open-api is deliberately independent of the application login chain: a
//! single `Authorization: Bearer` credential that is not an API key
//! (non `sk-`/`sp-` prefixed) is resolved against the IAM identity store into
//! the bare session identity — `tenant_id`, `organization_id`, `user_id`.
//!
//! The account pool is **not** chosen here. The group depends on the modality
//! of the request (`chat`/image/video/audio/music), which is only known after
//! the invocation has been classified; `authenticated_context_from_auth_token_identity`
//! selects the subject's default group for that modality afterwards. Resolving
//! a group during authentication is what previously forced every signed-in user
//! through one mixed pool and made per-modality pools impossible.
//!
//! # Credential pair
//!
//! SDKWork login sessions issue a dual-token pair (auth + access) persisted on
//! the `iam_session` row (`auth_token_hash` / `access_token_hash`). When the
//! caller also presents `Access-Token`, the pair is verified together; when the
//! pair is absent or fails, the auth token alone is still resolved through the
//! single-token channel. A stale or unrelated access token must never fail an
//! otherwise valid auth token.

use std::sync::Arc;

use axum::http::StatusCode;
use axum::response::IntoResponse;
use sha2::Digest;

use sdkwork_cloudrouter_router_service::api::{
    OpenAiAuthTokenAuthenticator, OpenAiAuthTokenError, OpenAiAuthTokenIdentity,
};
use sdkwork_cloudrouter_router_service::ports::{
    GatewaySeatAttributionStatus, GatewayUsageAttribution,
};
use sdkwork_database_sqlx::DatabasePool;
use sdkwork_iam_bootstrap::parse_iam_sql_organization_id;
use sdkwork_iam_context_service::{
    ActiveEnterpriseSeat, ActiveEnterpriseSeatError, ActiveEnterpriseSeatResolver, IamAppContext,
    LoginScope,
};
use sdkwork_iam_web_adapter::{
    resolve_iam_app_context_from_auth_token, resolve_iam_app_context_from_dual_tokens_pool,
};

use crate::iam_auth_token_cache::{AuthTokenCache, CachedAuthTokenIdentity};

/// Error body for the auth-token channel (OpenAI-compatible error envelope).
fn auth_token_error(code: &str, message: &str) -> OpenAiAuthTokenError {
    let body = serde_json::json!({
        "error": {
            "type": "invalid_request_error",
            "code": code,
            "message": message,
        }
    });
    Box::new((StatusCode::UNAUTHORIZED, axum::Json(body)).into_response())
}

/// Stable numeric surrogate for a non-numeric verified-session user id (for
/// example the bootstrap `system` principal). Numeric ids are preserved as-is;
/// non-numeric ids are folded into a stable i64 so audit/usage attribution
/// stays consistent across requests without failing the whole auth-token
/// login. Mirrors the `organization_id`/`api_key_id = 0` precedents: the
/// user value is attribution-only, never used for routing.
fn synthesize_numeric_user_id(user_id: &str) -> i64 {
    user_id
        .parse::<i64>()
        .ok()
        .or_else(|| {
            // Deterministic 63-bit fold (always non-negative) so the same
            // session/principal maps to the same attribution id every time.
            let digest = sha2::Sha256::digest(user_id.as_bytes());
            let bytes = digest.as_slice();
            let mut value: u64 = 0;
            for byte in bytes.iter().take(8) {
                value = (value << 8) | u64::from(*byte);
            }
            Some((value & (u64::MAX >> 1)) as i64)
        })
        .unwrap_or(0)
}

fn session_usage_attribution(
    application_id: &str,
    user_name_snapshot: &str,
    authorization_organization_id: i64,
    seat: Option<&ActiveEnterpriseSeat>,
    reason_code: Option<&str>,
    resolved_at_epoch_millis: i64,
) -> GatewayUsageAttribution {
    let mut attribution = match reason_code {
        Some(reason) => GatewayUsageAttribution::unresolved(
            authorization_organization_id,
            authorization_organization_id,
            reason,
        ),
        None => GatewayUsageAttribution::resolved(
            authorization_organization_id,
            authorization_organization_id,
            resolved_at_epoch_millis,
        ),
    };
    attribution.application_id = Some(application_id.to_owned());
    attribution.user_name_snapshot =
        (!user_name_snapshot.trim().is_empty()).then(|| user_name_snapshot.trim().to_owned());
    if let Some(seat) = seat {
        attribution.enterprise_order_id = Some(seat.order_id.clone());
        attribution.enterprise_order_no = Some(seat.order_no.clone());
        attribution.seat_id = Some(seat.seat_id.clone());
        attribution.seat_name_snapshot = seat.seat_name.clone();
        attribution.seat_assigned_at_epoch_millis = Some(seat.assigned_at.timestamp_millis());
        attribution.seat_allocation_method = Some(seat.allocation_method.clone());
        attribution.seat_policy_id = seat.policy_id.clone();
        attribution.seat_status = GatewaySeatAttributionStatus::Resolved;
    }
    attribution
}

/// Verified IAM organization membership id for an ORGANIZATION login. The
/// IAM session resolver already proved this active membership exists; binding
/// the id to usage/request-log attribution lets callers aggregate per member.
const ORGANIZATION_MEMBER_ID_SQL: &str = r#"
SELECT m.id
FROM iam_organization_membership m
WHERE m.tenant_id = $1
  AND m.organization_id = $2
  AND m.user_id = $3
  AND m.status = 'active'
  AND m.organization_id <> '0'
ORDER BY m.is_primary DESC, m.joined_at, m.id
LIMIT 1
"#;

const ORGANIZATION_MEMBER_ID_SQLITE_SQL: &str = r#"
SELECT m.id
FROM iam_organization_membership m
WHERE m.tenant_id = ?1
  AND m.organization_id = ?2
  AND m.user_id = ?3
  AND m.status = 'active'
  AND m.organization_id <> '0'
ORDER BY m.is_primary DESC, m.joined_at, m.id
LIMIT 1
"#;

fn resolve_auth_token_organization_scope(
    organization_id: Option<&str>,
) -> Result<i64, OpenAiAuthTokenError> {
    let value = organization_id
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or("0");
    parse_iam_sql_organization_id(value).map_err(|_| {
        auth_token_error(
            "invalid_auth_token",
            "auth token organization is not numeric",
        )
    })
}

/// Resolves SDKWork auth tokens against the IAM database into the session
/// identity consumed by the open-api routing pipeline.
///
/// The optional [`AuthTokenCache`] short-circuits the per-request IAM database
/// round-trip for repeat sessions; only the identity is cached, so the
/// modality-dependent group selection always runs against the fresh catalog
/// snapshot (`iam_auth_token_cache` module contract).
pub struct IamAuthTokenAuthenticator {
    iam_pool: DatabasePool,
    cache: Option<Arc<dyn AuthTokenCache>>,
    enterprise_seat_resolver: Option<Arc<dyn ActiveEnterpriseSeatResolver>>,
}

impl IamAuthTokenAuthenticator {
    pub fn new(iam_pool: DatabasePool) -> Self {
        Self {
            iam_pool,
            cache: None,
            enterprise_seat_resolver: None,
        }
    }

    pub fn with_enterprise_seat_resolver(
        mut self,
        resolver: Option<Arc<dyn ActiveEnterpriseSeatResolver>>,
    ) -> Self {
        self.enterprise_seat_resolver = resolver;
        self
    }

    /// Enables the optional short-TTL identity cache. Callers pass `Some` when
    /// Redis is configured (production deployments) and `None` otherwise;
    /// `None` keeps the authenticator on per-request database resolution.
    pub fn with_cache(mut self, cache: Option<Arc<dyn AuthTokenCache>>) -> Self {
        self.cache = cache;
        self
    }

    /// Resolves the verified IAM organization membership id for an
    /// ORGANIZATION login. TENANT logins have no organization member id.
    async fn resolve_organization_member_id(
        &self,
        context: &IamAppContext,
    ) -> Result<Option<String>, OpenAiAuthTokenError> {
        if context.login_scope != LoginScope::Organization {
            return Ok(None);
        }
        let organization_id = context.organization_scope();
        if organization_id == "0" {
            return Ok(None);
        }
        let member_id = if let Some(pg) = self.iam_pool.as_postgres() {
            sqlx::query_scalar::<_, String>(ORGANIZATION_MEMBER_ID_SQL)
                .bind(&context.tenant_id)
                .bind(&organization_id)
                .bind(&context.user_id)
                .fetch_optional(pg)
                .await
        } else if let Some(sqlite) = self.iam_pool.as_sqlite() {
            sqlx::query_scalar::<_, String>(ORGANIZATION_MEMBER_ID_SQLITE_SQL)
                .bind(&context.tenant_id)
                .bind(&organization_id)
                .bind(&context.user_id)
                .fetch_optional(sqlite)
                .await
        } else {
            return Err(auth_token_error(
                "invalid_auth_token",
                "IAM database is not available for organization membership resolution",
            ));
        }
        .map_err(|error| {
            tracing::warn!(
                error = %error,
                tenant_id = %context.tenant_id,
                user_id = %context.user_id,
                "organization login membership id lookup failed"
            );
            auth_token_error(
                "invalid_auth_token",
                "organization login membership id could not be resolved",
            )
        })?;
        match member_id
            .map(|value| value.trim().to_owned())
            .filter(|value| !value.is_empty())
        {
            Some(value) if value.chars().count() <= 64 => Ok(Some(value)),
            Some(_) => Err(auth_token_error(
                "invalid_auth_token",
                "organization login membership id is invalid",
            )),
            None => Err(auth_token_error(
                "invalid_auth_token",
                "organization login membership id is missing",
            )),
        }
    }

    /// Resolves the credential pair, preferring the dual-token channel when an
    /// access token is present and falling back to the single auth token.
    async fn resolve_context(
        &self,
        raw_bearer_token: &str,
        access_token: Option<&str>,
    ) -> Result<
        Option<sdkwork_cloudrouter_router_service::api::OpenAiAuthTokenIdentity>,
        OpenAiAuthTokenError,
    > {
        let context = if let Some(access_token) = access_token {
            if let Some(context) = resolve_iam_app_context_from_dual_tokens_pool(
                &self.iam_pool,
                raw_bearer_token,
                access_token,
            )
            .await
            {
                Some(context)
            } else if let Some(pg) = self.iam_pool.as_postgres() {
                // Fall back to the auth token alone: the access token may be
                // stale while the auth token is still valid. On non-PostgreSQL
                // pools the single-token channel is unavailable, so the
                // dual-token failure is authoritative.
                resolve_iam_app_context_from_auth_token(pg, raw_bearer_token).await
            } else {
                None
            }
        } else {
            let pg = self.iam_pool.as_postgres().ok_or_else(|| {
                auth_token_error(
                    "invalid_auth_token",
                    "IAM database is not available for auth token resolution",
                )
            })?;
            resolve_iam_app_context_from_auth_token(pg, raw_bearer_token).await
        };
        let Some(context) = context else {
            return Ok(None);
        };

        let tenant_id = context.tenant_id.parse::<i64>().map_err(|_| {
            auth_token_error("invalid_auth_token", "auth token tenant is not numeric")
        })?;
        let organization_id = resolve_auth_token_organization_scope(
            context.organization_id.as_deref(),
        )?;
        // The login scope decides the routing scope: TENANT resolves to the
        // sentinel organization_id == 0, ORGANIZATION resolves to its positive
        // organization id. A contradictory credential fails closed (40103
        // surface) instead of routing with a guessed scope.
        let login_scope_is_organization = match &context.login_scope {
            LoginScope::Organization => true,
            LoginScope::Tenant => false,
        };
        if (organization_id > 0) != login_scope_is_organization {
            return Err(auth_token_error(
                "invalid_auth_token",
                "auth token login scope and organization scope are inconsistent",
            ));
        }
        let organization_member_id = self.resolve_organization_member_id(&context).await?;
        // The verified session's `user_id` may be a non-numeric synthetic
        // principal (e.g. the bootstrap `system` user issued by
        // `issue_standalone_bootstrap_access_credential` for portal login). The
        // auth-token channel has already vetted the session, so a non-numeric
        // user id must not fail the whole login: fall back to a stable synthetic
        // numeric id for audit/usage attribution, exactly like the
        // `api_key_id == 0` precedent.
        let user_id = context
            .user_id
            .parse::<i64>()
            .unwrap_or_else(|_| synthesize_numeric_user_id(&context.user_id));
        let resolved_at_epoch_millis = chrono::Utc::now().timestamp_millis();
        let (seat, unresolved_reason) = match self.enterprise_seat_resolver.as_ref() {
            Some(resolver) => {
                let organization_id = context.organization_id.as_deref().unwrap_or("0");
                match resolver
                    .resolve_active_seat(
                        &context.tenant_id,
                        organization_id,
                        &context.user_id,
                        &context.app_id,
                    )
                    .await
                {
                    Ok(seat) => (Some(seat), None),
                    Err(ActiveEnterpriseSeatError::NotFound) => {
                        (None, Some("active_enterprise_seat_not_found"))
                    }
                    Err(ActiveEnterpriseSeatError::Ambiguous) => {
                        tracing::warn!(
                            tenant_id = %context.tenant_id,
                            user_id = %context.user_id,
                            application_id = %context.app_id,
                            "active enterprise seat attribution is ambiguous"
                        );
                        (None, Some("active_enterprise_seat_ambiguous"))
                    }
                    Err(ActiveEnterpriseSeatError::Infrastructure { operation, .. }) => {
                        tracing::warn!(
                            operation,
                            tenant_id = %context.tenant_id,
                            user_id = %context.user_id,
                            application_id = %context.app_id,
                            "active enterprise seat attribution lookup failed"
                        );
                        (None, Some("active_enterprise_seat_lookup_failed"))
                    }
                }
            }
            None => (None, Some("active_enterprise_seat_resolver_unavailable")),
        };
        let mut usage_attribution = session_usage_attribution(
            &context.app_id,
            &context.display_name,
            organization_id,
            seat.as_ref(),
            unresolved_reason,
            resolved_at_epoch_millis,
        );
        usage_attribution.organization_member_id = organization_member_id;
        Ok(Some(
            sdkwork_cloudrouter_router_service::api::OpenAiAuthTokenIdentity {
                tenant_id,
                organization_id,
                user_id,
                usage_attribution,
            },
        ))
    }
}

#[async_trait::async_trait]
impl OpenAiAuthTokenAuthenticator for IamAuthTokenAuthenticator {
    async fn authenticate(
        &self,
        raw_bearer_token: &str,
        access_token: Option<&str>,
    ) -> Result<OpenAiAuthTokenIdentity, OpenAiAuthTokenError> {
        if self.enterprise_seat_resolver.is_some() {
            return self
                .resolve_context(raw_bearer_token, access_token)
                .await?
                .ok_or_else(|| {
                    auth_token_error("invalid_auth_token", "invalid or expired auth token")
                });
        }

        let cached = match &self.cache {
            Some(cache) => cache.get(raw_bearer_token, access_token).await,
            None => None,
        };
        if let Some(identity) = cached {
            // Replay the cached session snapshot. A resolved seat must stay
            // resolved across a cache hit: rebuilding the attribution from the
            // identity numbers alone would attribute the request to no seat at
            // all. Entries written before the snapshot existed carry `None`
            // and deliberately fall through to an authoritative database
            // resolution instead of being reported as resolved without proof.
            if let Some(mut usage_attribution) = identity.usage_attribution.clone() {
                usage_attribution.authorization_organization_id = identity.organization_id;
                usage_attribution.billing_organization_id = identity.organization_id;
                let member_id_missing = identity.organization_id > 0
                    && usage_attribution.organization_member_id.is_none();
                if let Err(error) = usage_attribution.validate() {
                    tracing::warn!(
                        error = %error,
                        "discarding an invalid cached usage attribution snapshot"
                    );
                } else if !member_id_missing {
                    return Ok(OpenAiAuthTokenIdentity {
                        tenant_id: identity.tenant_id,
                        organization_id: identity.organization_id,
                        user_id: identity.user_id,
                        usage_attribution,
                    });
                }
            }
        }

        let identity = self
            .resolve_context(raw_bearer_token, access_token)
            .await?
            .ok_or_else(|| {
                auth_token_error("invalid_auth_token", "invalid or expired auth token")
            })?;
        if let Some(cache) = &self.cache {
            cache
                .set(
                    raw_bearer_token,
                    access_token,
                    &CachedAuthTokenIdentity {
                        tenant_id: identity.tenant_id,
                        organization_id: identity.organization_id,
                        user_id: identity.user_id,
                        usage_attribution: Some(identity.usage_attribution.clone()),
                    },
                )
                .await;
        }
        Ok(identity)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::TimeZone;
    use sdkwork_cloudrouter_router_service::ports::GatewayUsageAttributionStatus;

    fn seat() -> ActiveEnterpriseSeat {
        ActiveEnterpriseSeat {
            application_id: "app-1".to_owned(),
            enterprise_tenant_id: "enterprise-1".to_owned(),
            enterprise_organization_id: "0".to_owned(),
            order_id: "order-1".to_owned(),
            order_no: "EO-1".to_owned(),
            seat_id: "seat-1".to_owned(),
            user_id: "user-1".to_owned(),
            organization_id: "0".to_owned(),
            seat_name: Some("Professional".to_owned()),
            allocation_method: "department_auto".to_owned(),
            policy_id: Some("policy-1".to_owned()),
            assigned_at: chrono::Utc
                .timestamp_opt(1_800_000_000, 0)
                .single()
                .expect("valid timestamp"),
        }
    }

    #[test]
    fn resolves_tenant_and_organization_login_scopes() {
        assert_eq!(
            0,
            resolve_auth_token_organization_scope(None).expect("tenant scope")
        );
        assert_eq!(
            0,
            resolve_auth_token_organization_scope(Some(" 0 ")).expect("tenant sentinel")
        );
        assert_eq!(
            200_001,
            resolve_auth_token_organization_scope(Some("200001")).expect("numeric org")
        );
        // Legacy string-plane organization ids (`iamorg-<uuid>`) are routed
        // through the same deterministic BIGINT projection the app-api and SQL
        // scope resolvers use, so an ORGANIZATION login reaches its own
        // organization's groups instead of failing as "not numeric".
        let legacy = "iamorg-500e6f87-aca2-4731-b4e3-087f9ecb0249";
        let mapped = resolve_auth_token_organization_scope(Some(legacy))
            .expect("legacy organization scope");
        assert_eq!(
            2_904_049_576_270_590_581,
            mapped,
            "must match sdkwork_utils_rust::mapped_organization_scope_id"
        );
        assert!(
            resolve_auth_token_organization_scope(Some("iamorg-00000000-0000-4000-8000-000000000001"))
                .expect("another org")
                != mapped
        );
    }

    #[test]
    fn organization_member_id_query_selects_the_active_membership() {
        for expected in [
            "SELECT m.id",
            "FROM iam_organization_membership m",
            "m.tenant_id = $1",
            "m.organization_id = $2",
            "m.user_id = $3",
            "m.status = 'active'",
            "m.organization_id <> '0'",
            "ORDER BY m.is_primary DESC, m.joined_at, m.id",
            "LIMIT 1",
        ] {
            assert!(
                ORGANIZATION_MEMBER_ID_SQL.contains(expected),
                "organization member id SQL must contain `{expected}`"
            );
        }
    }

    #[test]
    fn maps_verified_seat_into_immutable_usage_attribution() {
        let seat = seat();
        let attribution = session_usage_attribution(
            &seat.application_id,
            "Alice",
            10,
            Some(&seat),
            None,
            1_800_000_001_000,
        );

        assert_eq!(attribution.status, GatewayUsageAttributionStatus::Resolved);
        assert_eq!(
            attribution.seat_status,
            GatewaySeatAttributionStatus::Resolved
        );
        assert_eq!(attribution.application_id.as_deref(), Some("app-1"));
        assert_eq!(attribution.enterprise_order_id.as_deref(), Some("order-1"));
        assert_eq!(attribution.enterprise_order_no.as_deref(), Some("EO-1"));
        assert_eq!(attribution.seat_id.as_deref(), Some("seat-1"));
        assert_eq!(attribution.seat_policy_id.as_deref(), Some("policy-1"));
        assert_eq!(attribution.user_name_snapshot.as_deref(), Some("Alice"));
        attribution.validate().expect("valid resolved attribution");
    }

    #[test]
    fn unresolved_seat_keeps_verified_application_without_fabricating_identity() {
        let attribution = session_usage_attribution(
            "app-1",
            "Alice",
            10,
            None,
            Some("active_enterprise_seat_not_found"),
            1_800_000_001_000,
        );

        assert_eq!(
            attribution.status,
            GatewayUsageAttributionStatus::Unresolved
        );
        assert_eq!(
            attribution.seat_status,
            GatewaySeatAttributionStatus::Unresolved
        );
        assert_eq!(attribution.application_id.as_deref(), Some("app-1"));
        assert_eq!(attribution.seat_id, None);
        assert_eq!(
            attribution.reason_code.as_deref(),
            Some("active_enterprise_seat_not_found")
        );
        attribution
            .validate()
            .expect("valid unresolved attribution");
    }

    #[test]
    fn a_cached_session_snapshot_keeps_its_seat_instead_of_degrading_to_unresolved() {
        use sdkwork_cloudrouter_router_service::ports::GatewayUsageAttribution;

        let attribution =
            session_usage_attribution("app-1", "Alice", 10, Some(&seat()), None, 1_800_000_001_000);
        let cached = CachedAuthTokenIdentity {
            tenant_id: 1,
            organization_id: 10,
            user_id: 7,
            usage_attribution: Some(attribution.clone()),
        };

        let replayed = cached
            .usage_attribution
            .clone()
            .expect("cached snapshot is present");
        assert_eq!(replayed.seat_id.as_deref(), Some("seat-1"));
        assert_eq!(replayed.seat_status, GatewaySeatAttributionStatus::Resolved);
        // An old-shaped entry (no snapshot) must not be handed back as a
        // resolved seat; the authenticator resolves it from the database.
        let without_snapshot = CachedAuthTokenIdentity {
            usage_attribution: None,
            ..cached
        };
        assert!(without_snapshot.usage_attribution.is_none());
        // A snapshot that fails validation is discarded rather than served.
        let mut invalid = attribution;
        invalid.seat_id = None;
        assert!(invalid.validate().is_err());
        let _ = GatewayUsageAttribution::default();
    }
}
