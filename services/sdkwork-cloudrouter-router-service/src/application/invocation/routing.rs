use super::AccountBillingMode;
use crate::domain::{
    AiRouteFailureStrategy, AiRouteStrategy, ProviderAuthProfile, ProviderRetryPolicy,
};

/// `ai_upstream_object_route.object_type`：会话级 sticky 绑定。
pub const SESSION_STICKY_OBJECT_TYPE: &str = "session";
/// `ai_upstream_object_route.sticky_scope`：会话级 sticky 绑定。
pub const STICKY_SCOPE_SESSION: &str = "session";

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StickyMode {
    None,
    CreateThenSticky,
    ParentSticky,
    LookupSticky,
    /// Cache-affinity sticky: the request carries a session identifier that
    /// is forwarded to the upstream account, so pinning the session to one
    /// account maximizes provider-side prompt cache hits.
    SessionSticky,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StickyScope {
    Object,
    Parent,
    Session,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StickyRouting {
    pub mode: StickyMode,
    pub object_type: String,
    pub object_id: Option<String>,
    pub parent_object_type: Option<String>,
    pub parent_object_id: Option<String>,
    pub scope: StickyScope,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StickyRouteConstraint {
    pub supplier_code: String,
    pub account_id: i64,
    pub account_group_id: Option<i64>,
    pub vendor_code: Option<String>,
    pub api_code: Option<String>,
    pub catalog_key: Option<String>,
    pub provider_model: Option<String>,
    pub region_code: Option<String>,
    pub sticky_scope: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum InvocationRouteCandidateKind {
    Model,
    UpstreamAccount,
    Sticky,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvocationRouteCandidate {
    pub kind: InvocationRouteCandidateKind,
    pub supplier_code: String,
    pub account_id: i64,
    pub account_group_id: Option<i64>,
    pub account_group_code: Option<String>,
    pub pricing_plan_code: Option<String>,
    pub api_code: String,
    pub catalog_key: Option<String>,
    pub requested_model: Option<String>,
    pub provider_model: Option<String>,
    /// Supplier business type (`official` / `relay`) resolved from the catalog
    /// snapshot. Drives model addressing: relays receive the fully-qualified
    /// catalog key, official vendors the vendor-native id.
    pub supplier_type: Option<String>,
    pub region_code: String,
    /// 账号级计费模式（prepay/postpay），路由解析时从账号配置读取。
    pub billing_mode: AccountBillingMode,
    /// Whether invocations through this account participate in billing and may
    /// deduct Token Bank balance (`ai_upstream_account.billing_enabled`).
    pub billing_enabled: bool,
    /// Whether the account opted into the vendor-aligned mock profile.
    pub mock_enabled: bool,
    /// Per-account circuit-breaker failure threshold from the catalog
    /// snapshot (`ai_upstream_account.circuit_breaker_policy`); `None`
    /// applies the interceptor's configured default.
    pub circuit_failure_threshold: Option<u32>,
    pub credential_id: Option<i64>,
    pub credential_rotation: Option<String>,
    pub base_url: Option<String>,
    pub secret_ref: Option<String>,
    pub auth_profile: ProviderAuthProfile,
    pub timeout_ms: Option<u64>,
    pub retry_policy: Option<ProviderRetryPolicy>,
}

/// Mock-vendor dispatch is a development affordance: fabricated responses
/// must never be served (or billed) outside explicitly development/test
/// environments, no matter what the per-account `mock_enabled` flag says in
/// the database. An unresolved environment is production-like (fail closed),
/// matching the seed-time rule in `ai_routing_seed`.
pub fn mock_dispatch_allowed_for_environment(environment: Option<&str>) -> bool {
    matches!(
        environment
            .map(|value| value.trim().to_ascii_lowercase())
            .as_deref(),
        Some("development" | "dev" | "test")
    )
}

/// Resolves [`mock_dispatch_allowed_for_environment`] from the process
/// environment using the same variable names the installer/dev scripts export.
pub fn mock_dispatch_allowed() -> bool {
    let environment = std::env::var("SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT")
        .ok()
        .or_else(|| std::env::var("SDKWORK_CLOUDROUTER_INSTALL_ENVIRONMENT").ok())
        .or_else(|| std::env::var("SDKWORK_ENVIRONMENT").ok());
    mock_dispatch_allowed_for_environment(environment.as_deref())
}

/// Effective mock marker for a candidate: the account opted in *and* this
/// process runs in a development/test environment.
pub fn mock_enabled_for_dispatch(candidate_mock_enabled: bool) -> bool {
    candidate_mock_enabled && mock_dispatch_allowed()
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvocationRoutePlan {
    pub candidates: Vec<InvocationRouteCandidate>,
    pub selected_index: usize,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvocationRouteAttempt {
    pub supplier_code: String,
    pub account_id: i64,
    pub candidate_index: usize,
    pub status_code: Option<u16>,
    pub success: bool,
    pub retryable: bool,
    pub error_code: Option<String>,
    pub error_message: Option<String>,
    pub latency_ms: Option<i64>,
    /// Per-account circuit failure threshold carried from the candidate so
    /// outcome recording applies the account's own policy, not only the
    /// interceptor-wide default.
    pub circuit_failure_threshold: Option<u32>,
}

impl InvocationRoutePlan {
    pub fn new(candidates: Vec<InvocationRouteCandidate>) -> Self {
        Self {
            candidates,
            selected_index: 0,
        }
    }

    pub fn current_candidate(&self) -> Option<&InvocationRouteCandidate> {
        self.candidates.get(self.selected_index)
    }
}

impl StickyRouting {
    pub fn create(object_type: impl Into<String>) -> Self {
        Self {
            mode: StickyMode::CreateThenSticky,
            object_type: object_type.into(),
            object_id: None,
            parent_object_type: None,
            parent_object_id: None,
            scope: StickyScope::Object,
        }
    }

    pub fn lookup(object_type: impl Into<String>, object_id: impl Into<String>) -> Self {
        Self {
            mode: StickyMode::LookupSticky,
            object_type: object_type.into(),
            object_id: Some(object_id.into()),
            parent_object_type: None,
            parent_object_id: None,
            scope: StickyScope::Object,
        }
    }

    pub fn parent(object_type: impl Into<String>, parent_object_id: impl Into<String>) -> Self {
        let object_type = object_type.into();
        Self {
            mode: StickyMode::ParentSticky,
            object_type: object_type.clone(),
            object_id: None,
            parent_object_type: Some(object_type),
            parent_object_id: Some(parent_object_id.into()),
            scope: StickyScope::Parent,
        }
    }

    /// Session-scope sticky binding keyed by the session identifier that is
    /// forwarded verbatim to the upstream account.
    pub fn session(object_type: impl Into<String>, session_id: impl Into<String>) -> Self {
        Self {
            mode: StickyMode::SessionSticky,
            object_type: object_type.into(),
            object_id: Some(session_id.into()),
            parent_object_type: None,
            parent_object_id: None,
            scope: StickyScope::Session,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InvocationRouting {
    pub strategy: AiRouteStrategy,
    pub failure_strategy: AiRouteFailureStrategy,
    pub sticky: Option<StickyRouting>,
    pub sticky_route: Option<StickyRouteConstraint>,
    pub route_plan: Option<InvocationRoutePlan>,
    pub attempted_routes: Vec<InvocationRouteAttempt>,
    pub(crate) circuit_half_open_probe_channels: Vec<i64>,
    /// Accounts whose permit was decided by the per-node fallback because the
    /// distributed coordination store was unavailable for this invocation.
    /// Their outcomes must be recorded locally, not into the unavailable store.
    pub(crate) circuit_local_fallback_accounts: Vec<i64>,
    pub(crate) circuit_breaker_finalized: bool,
}

impl InvocationRouting {
    pub fn new(strategy: AiRouteStrategy, sticky: Option<StickyRouting>) -> Self {
        Self {
            strategy,
            failure_strategy: strategy.failure_strategy(),
            sticky,
            sticky_route: None,
            route_plan: None,
            attempted_routes: Vec::new(),
            circuit_half_open_probe_channels: Vec::new(),
            circuit_local_fallback_accounts: Vec::new(),
            circuit_breaker_finalized: false,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::mock_dispatch_allowed_for_environment;

    #[test]
    fn mock_dispatch_is_development_and_test_only() {
        for allowed in ["development", "dev", "test", " Development ", "TEST"] {
            assert!(
                mock_dispatch_allowed_for_environment(Some(allowed)),
                "{allowed:?} must allow mock dispatch"
            );
        }
        for denied in [
            None,
            Some(""),
            Some("production"),
            Some("prod"),
            Some("staging"),
            Some("demo"),
        ] {
            assert!(
                !mock_dispatch_allowed_for_environment(denied),
                "{denied:?} must not allow mock dispatch"
            );
        }
    }
}
