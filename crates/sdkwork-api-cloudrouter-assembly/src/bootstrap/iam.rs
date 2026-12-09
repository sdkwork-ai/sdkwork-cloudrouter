use std::path::PathBuf;
use std::sync::Arc;

use axum::Router;
use sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::{
    resolve_tenant_auth_account_scope_policy, resolve_tenant_auth_session_ttl_seconds,
};
use sdkwork_database_sqlx::DatabasePool;
use sdkwork_iam_embedded_application_bootstrap::{
    ensure_tenant_application_from_app_root, resolve_bootstrap_environment,
    EmbeddedApplicationBootstrapOptions,
};
use sdkwork_routes_iam_app_api::{AccountScopePolicy, AuthAccountScopePolicy, SessionTtlPolicy};

/// Bridges the Cloud Router admin auth-settings policy into the embedded IAM
/// login issuer.
///
/// The auth-settings snapshot owns the operator-facing "login credential
/// lifetime" value. IAM asks this policy for the tenant's lifetime on every
/// session issuance, so a saved setting applies to the next login/refresh
/// without restarting the process. A tenant without a snapshot (or a database
/// read failure) yields `None`, which keeps IAM's 30-day platform default.
struct CloudRouterSessionTtlPolicy {
    pool: DatabasePool,
}

#[async_trait::async_trait]
impl SessionTtlPolicy for CloudRouterSessionTtlPolicy {
    async fn session_ttl_seconds(&self, tenant_id: &str) -> Option<u64> {
        let tenant_id = tenant_id.trim().parse::<i64>().ok()?;
        let Some(pg) = self.pool.as_postgres() else {
            return None;
        };
        match resolve_tenant_auth_session_ttl_seconds(pg, tenant_id).await {
            Ok(seconds) => seconds,
            Err(error) => {
                tracing::warn!(
                    %error,
                    tenant_id,
                    "failed to resolve the configured login credential lifetime; using the platform default"
                );
                None
            }
        }
    }
}

/// Bridges the Cloud Router admin auth-settings "personal / enterprise"
/// switches into the embedded IAM credential-entry surface.
///
/// IAM asks this policy on every login/registration so a saved switch applies to
/// the next request without restarting the process. A tenant without a snapshot
/// (or a database read failure) yields the platform default, which keeps every
/// channel open: a configuration read must never lock users out.
struct CloudRouterAccountScopePolicy {
    pool: DatabasePool,
}

#[async_trait::async_trait]
impl AccountScopePolicy for CloudRouterAccountScopePolicy {
    async fn account_scope_policy(&self, tenant_id: &str) -> AuthAccountScopePolicy {
        let Ok(tenant_id) = tenant_id.trim().parse::<i64>() else {
            return AuthAccountScopePolicy::default();
        };
        let Some(pg) = self.pool.as_postgres() else {
            return AuthAccountScopePolicy::default();
        };
        match resolve_tenant_auth_account_scope_policy(pg, tenant_id).await {
            Ok(Some(policy)) => AuthAccountScopePolicy {
                personal_login_enabled: policy.personal_login_enabled,
                enterprise_login_enabled: policy.enterprise_login_enabled,
                personal_registration_enabled: policy.personal_registration_enabled,
                enterprise_registration_enabled: policy.enterprise_registration_enabled,
            },
            Ok(None) => AuthAccountScopePolicy::default(),
            Err(error) => {
                tracing::warn!(
                    %error,
                    tenant_id,
                    "failed to resolve the personal/enterprise auth policy; keeping every channel available"
                );
                AuthAccountScopePolicy::default()
            }
        }
    }
}

fn resolve_cloudrouter_app_root() -> PathBuf {
    for key in ["SDKWORK_APP_ROOT", "SDKWORK_CLOUDROUTER_APP_ROOT"] {
        if let Some(value) = std::env::var_os(key).filter(|value| !value.is_empty()) {
            return PathBuf::from(value);
        }
    }

    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../..")
        .canonicalize()
        .unwrap_or_else(|_| PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../.."))
}

pub(super) async fn wire_iam_app_router() -> anyhow::Result<Router> {
    let iam_database = sdkwork_iam_database_host::bootstrap_iam_database_from_env()
        .await
        .map_err(anyhow::Error::msg)?;

    // A deployment that ships the generated IAM application registry
    // (`etc/iam/apps/<app-id>/agent.app.config.json`) registers/provisions every
    // application identity here, before the API is served. Images without the
    // registry keep the previous single-manifest behavior; a missing registry
    // must not fail startup.
    let app_root = resolve_cloudrouter_app_root();
    if app_root.join("agent.app.config.json").is_file() || app_root.join("apps").is_dir() {
        ensure_tenant_application_from_app_root(
            app_root.as_path(),
            &EmbeddedApplicationBootstrapOptions {
                environment: resolve_bootstrap_environment(),
                version_override: Some(env!("CARGO_PKG_VERSION").to_owned()),
                ..EmbeddedApplicationBootstrapOptions::default()
            },
            None,
            &[],
        )
        .await
        .map_err(anyhow::Error::msg)?;
    }

    let session_ttl_policy = Arc::new(CloudRouterSessionTtlPolicy {
        pool: iam_database.pool().clone(),
    });
    let account_scope_policy = Arc::new(CloudRouterAccountScopePolicy {
        pool: iam_database.pool().clone(),
    });
    sdkwork_routes_iam_app_api::build_sdkwork_iam_app_api_router_with_initialized_pool_and_auth_policies(
        iam_database.pool().clone(),
        Some(session_ttl_policy),
        Some(account_scope_policy),
    )
    .await
    .map_err(anyhow::Error::msg)
}

#[cfg(test)]
mod tests {
    use super::resolve_cloudrouter_app_root;

    #[test]
    fn default_app_root_contains_application_manifest() {
        assert!(resolve_cloudrouter_app_root()
            .join("agent.app.config.json")
            .is_file());
    }
}
