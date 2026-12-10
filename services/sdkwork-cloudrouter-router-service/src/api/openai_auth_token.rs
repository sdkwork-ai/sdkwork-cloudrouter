//! Auth-token channel for open-api model routes.
//!
//! The open-api is not part of the application login chain: the gateway accepts
//! a single `Authorization: Bearer` credential, and a credential that is not an
//! API key (`sk-`/`sp-` prefixed) is resolved as an SDKWork IAM auth token. The
//! token yields **identity only** (`tenant_id`, `organization_id`, `user_id`) —
//! the account pool is chosen afterwards, from the subject's default account
//! group **for the requested modality**, once the invocation has been
//! classified. See [`authenticated_context_from_auth_token_identity`].
//!
//! Implementations are injected by the gateway assembly (IAM-backed), keeping
//! this router crate stateless and testable.

use async_trait::async_trait;
use axum::http::StatusCode;
use axum::response::Response;

use crate::api::openai_error::openai_error;
use crate::api::AUTH_TOKEN_SESSION_NAME_SNAPSHOT;
use crate::application::AuthenticatedApiKeyContext;
use crate::domain::{RoutingCapability, SessionAccountGroupModality};
use crate::ports::{GatewayUsageAttribution, UpstreamAccountRouteCatalog};

/// Error type for the auth-token channel (an HTTP response to return).
pub type OpenAiAuthTokenError = Box<Response>;

/// Identity resolved from an SDKWork IAM auth token.
///
/// Deliberately carries **no account group**: the group is the subject's
/// default for the request's modality, which is only known after the invocation
/// has been classified. Resolving a group during authentication is what forced
/// every modality through one mixed pool.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OpenAiAuthTokenIdentity {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub user_id: i64,
    pub usage_attribution: GatewayUsageAttribution,
}

/// Resolves an SDKWork auth token into the session identity used by the
/// open-api model routes.
///
/// `access_token` carries the dual-token session access context (API_SPEC
/// §819/§824): when present it MUST belong to the same session as the auth
/// token, and implementations reject mismatches. It is optional —
/// implementations must not require it.
#[async_trait]
pub trait OpenAiAuthTokenAuthenticator: Send + Sync + 'static {
    async fn authenticate(
        &self,
        raw_bearer_token: &str,
        access_token: Option<&str>,
    ) -> Result<OpenAiAuthTokenIdentity, OpenAiAuthTokenError>;
}

/// Materialises the invocation context for a resolved session identity by
/// selecting the subject's default account group for `capability`.
///
/// Selection order (see `domain::select_default_session_account_group`): the
/// subject's default group serving the modality, then its `mixed` default, then
/// the `default-group` code convention, then the only group in scope. A subject
/// with no matching default fails closed with `503 account_group_unavailable`
/// instead of running on an arbitrary pool.
pub fn authenticated_context_from_auth_token_identity<C>(
    catalog: &C,
    identity: OpenAiAuthTokenIdentity,
    capability: Option<RoutingCapability>,
) -> Result<AuthenticatedApiKeyContext, OpenAiAuthTokenError>
where
    C: UpstreamAccountRouteCatalog,
{
    authenticated_context_from_auth_token_identity_with_routing(
        catalog, identity, capability, None, None,
    )
}

/// Model-aware variant of
/// [`authenticated_context_from_auth_token_identity`].
///
/// Adds the two user-controlled routing layers in front of the account-level
/// default group:
///
/// 1. `requested_group` — the value of
///    [`crate::domain::ACCOUNT_GROUP_ROUTING_HEADER`] (`x-sdkwork-account-group`),
///    naming a group id or code the subject may use;
/// 2. the user's own model → group rules
///    (`ai_user_account_group_route`) for `requested_model` — model first, then
///    vendor, then modality.
///
/// Both layers only choose among groups that are already in the subject's
/// scope and serve the requested modality; an unknown or unreachable value
/// falls through to the account-level default instead of failing the request.
pub fn authenticated_context_from_auth_token_identity_with_routing<C>(
    catalog: &C,
    identity: OpenAiAuthTokenIdentity,
    capability: Option<RoutingCapability>,
    requested_model: Option<&str>,
    requested_group: Option<&str>,
) -> Result<AuthenticatedApiKeyContext, OpenAiAuthTokenError>
where
    C: UpstreamAccountRouteCatalog,
{
    let modality = capability.and_then(SessionAccountGroupModality::from_capability);
    let groups = catalog.list_session_account_groups();
    let user_routes = catalog.list_user_account_group_routes();
    let requested_model = requested_model
        .map(str::trim)
        .filter(|value| !value.is_empty());
    let mut requested_model_keys = Vec::new();
    let mut requested_vendor_codes = Vec::new();
    // 模型映射先行：请求名可能是仅由映射规则存在的别名（目录直查不到），
    // 或歧义裸名被映射指定到某厂商。选组必须按映射后的真实模型进行，
    // 否则单选组会话会在派发时才发现该组不支持映射目标且无组可换。
    let effective_model = requested_model
        .and_then(|model| crate::application::resolve_effective_catalog_model(catalog, model));
    if let Some(model) = requested_model {
        requested_model_keys.push(model.to_owned());
        for key in catalog.model_catalog_keys_by_name(model) {
            if !requested_model_keys
                .iter()
                .any(|existing| existing.eq_ignore_ascii_case(&key))
            {
                requested_model_keys.push(key);
            }
        }
        requested_vendor_codes = catalog.model_vendor_codes_by_name(model);
        if requested_vendor_codes.is_empty() {
            if let Some(found) = catalog.find_model(model) {
                requested_vendor_codes.push(found.vendor_code);
            }
        }
    }
    if let Some(effective) = &effective_model {
        for key in [effective.model.as_str(), effective.catalog_key.as_str()] {
            if !key.trim().is_empty()
                && !requested_model_keys
                    .iter()
                    .any(|existing| existing.eq_ignore_ascii_case(key))
            {
                requested_model_keys.push(key.to_owned());
            }
        }
        if !requested_vendor_codes
            .iter()
            .any(|existing| existing.eq_ignore_ascii_case(&effective.vendor_code))
        {
            requested_vendor_codes.push(effective.vendor_code.clone());
        }
    }
    // Candidate pool: the groups that can actually serve this model, so a
    // configured rule list is a real failover list instead of pinning a group
    // that has no account for the model.
    //
    // Two authorities narrow it, in this order:
    //
    // 1. the snapshot's support index (`supported_vendors` /
    //    `supported_models`) — a hash lookup that turns "which pools stock this
    //    model" into O(1) instead of a per-request rescan of every group against
    //    every account route;
    // 2. account reachability (`model_supported_group_ids`) — the stricter
    //    question of whether the model can actually be served, which also covers
    //    the model access policy.
    //
    // An empty result from (2) means the catalog has no usable route for this
    // model at all; falling through to the account default lets the route
    // planner report the precise model-route gap instead of masking it as
    // "no default group".
    // `reachable` 非空但声明收窄后为空，与「目录根本没有可用路由」必须
    // 分开：前者是运营已配置的支持范围明确不含该模型 → 403 `model_forbidden`
    // （与 API Key 路径选路筛选用同一错误语义）；后者保持既有回退，让规划
    // 阶段报出精确的路由缺口，而不是在这里误报「没有默认分组」。
    let mut narrowed_empty_for_model: Option<String> = None;
    let model_support = requested_model.and_then(|model| {
        let found = effective_model
            .clone()
            .or_else(|| crate::application::resolve_catalog_model(catalog, model))?;
        let reachable = crate::application::model_supported_group_ids(
            catalog,
            &found,
            identity.tenant_id,
            identity.organization_id,
        );
        if reachable.is_empty() {
            return None;
        }
        let narrowed =
            crate::application::narrow_candidates_to_declared_support(catalog, &found, reachable);
        if narrowed.is_empty() {
            narrowed_empty_for_model = Some(found.catalog_key.clone());
            return None;
        }
        Some(narrowed)
    });
    if let Some(catalog_key) = narrowed_empty_for_model {
        return Err(Box::new(openai_error(
            StatusCode::FORBIDDEN,
            "model_forbidden",
            "permission_error",
            format!(
                "model {catalog_key} is not declared in the supported model list of any \
                 reachable upstream account group for this subject"
            ),
        )));
    }
    let Some(selection) = crate::domain::select_session_account_group_with_user_routing_and_support(
        &groups,
        &user_routes,
        identity.tenant_id,
        identity.organization_id,
        identity.user_id,
        modality,
        &requested_model_keys,
        &requested_vendor_codes,
        requested_group,
        model_support.as_deref(),
    ) else {
        let modality_label = modality
            .map(|modality| modality.group_type())
            .unwrap_or("any");
        return Err(Box::new(openai_error(
            StatusCode::SERVICE_UNAVAILABLE,
            "account_group_unavailable",
            "server_error",
            format!(
                "no default upstream account group is configured for the requested \
                 capability ({modality_label}); the tenant must mark a default group \
                 (or keep a mixed default group) before signed-in sessions can route"
            ),
        )));
    };
    let group = selection.group().clone();
    tracing::debug!(
        account_group_id = group.id,
        account_group_code = %group.code,
        routing_source = selection.reason().as_str(),
        requested_model = requested_model.unwrap_or(""),
        "session account group resolved"
    );
    Ok(AuthenticatedApiKeyContext {
        // No gateway API key backs an auth-token session; 0 marks the synthetic
        // identity used for audit/usage attribution.
        api_key_id: 0,
        tenant_id: identity.tenant_id,
        organization_id: identity.organization_id,
        user_id: identity.user_id,
        api_key_name_snapshot: AUTH_TOKEN_SESSION_NAME_SNAPSHOT.to_string(),
        group_id: group.id,
        group_code: group.code,
        pricing_plan_code: group.pricing_plan_code,
    })
}

/// Applies the explicit account-group header to an **API-key** context.
///
/// An API key is already bound to one or more account groups; the header may
/// only narrow the choice to one of those bindings. Anything else (unknown
/// id/code, a group bound to another key, a blank header) keeps the key's own
/// default group — a header must never let a key escape its authorization
/// scope.
pub fn apply_api_key_account_group_override<C>(
    catalog: &C,
    context: AuthenticatedApiKeyContext,
    requested_group: Option<&str>,
) -> AuthenticatedApiKeyContext
where
    C: UpstreamAccountRouteCatalog,
{
    let Some(raw) = crate::domain::normalize_account_group_header(requested_group) else {
        return context;
    };
    let Some(api_key) = catalog.find_api_key(context.api_key_id) else {
        tracing::warn!(
            api_key_id = context.api_key_id,
            "account-group header ignored: authenticated api key is no longer in the catalog"
        );
        return context;
    };
    let bound_group_ids = api_key
        .effective_account_group_bindings()
        .iter()
        .map(|binding| binding.account_group_id)
        .collect::<Vec<_>>();
    let groups = catalog.list_upstream_account_groups();
    let Some(group) =
        crate::domain::select_api_key_account_group_override(&bound_group_ids, &groups, Some(raw))
    else {
        tracing::warn!(
            api_key_id = context.api_key_id,
            requested = raw,
            "account-group header ignored: the group is not bound to this api key"
        );
        return context;
    };
    AuthenticatedApiKeyContext {
        group_id: group.id,
        group_code: group.code,
        pricing_plan_code: group.pricing_plan_code,
        ..context
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::{
        AccountGroupModalityScope, AccountGroupSupportScope, AiModel, DecimalValue,
        ModelMappingBindingType, ModelMappingRule, ModelVendor, ModelVendorDefinition,
        SupportedModelEntry, UpstreamAccountGroup, UpstreamAccountGroupBinding,
        UpstreamAccountRoute, UpstreamResourceEntitlement,
    };
    use crate::infrastructure::InMemoryPricingCatalog;

    const TENANT_ID: i64 = 100_001;

    fn catalog_with(group_specs: &[(i64, &str, &str, &[&str])]) -> InMemoryPricingCatalog {
        let mut catalog = InMemoryPricingCatalog::default();
        for (id, code, group_type, modalities) in group_specs {
            let mut group = UpstreamAccountGroup::new(
                *id,
                code,
                "standard",
                DecimalValue::ONE,
            );
            group.is_default = true;
            catalog.add_upstream_account_group(group);
            catalog.set_upstream_account_group_modality_scope(
                *id,
                AccountGroupModalityScope::new(
                    *group_type,
                    modalities.iter().map(|value| (*value).to_owned()).collect(),
                ),
            );
        }
        catalog
    }

    fn identity() -> OpenAiAuthTokenIdentity {
        OpenAiAuthTokenIdentity {
            tenant_id: TENANT_ID,
            organization_id: 0,
            user_id: 30,
            usage_attribution: GatewayUsageAttribution::default(),
        }
    }

    #[test]
    fn video_capability_selects_the_video_default_pool() {
        let catalog = catalog_with(&[
            (10, "default-group", "mixed", &[]),
            (20, "video-pool", "video", &["video"]),
        ]);
        let context = authenticated_context_from_auth_token_identity(
            &catalog,
            identity(),
            Some(RoutingCapability::Video),
        )
        .expect("video context");
        assert_eq!(20, context.group_id);
        assert_eq!("video-pool", context.group_code);
    }

    #[test]
    fn chat_capability_falls_back_to_the_mixed_default_pool() {
        let catalog = catalog_with(&[
            (10, "default-group", "mixed", &[]),
            (20, "video-pool", "video", &["video"]),
        ]);
        let context = authenticated_context_from_auth_token_identity(
            &catalog,
            identity(),
            Some(RoutingCapability::Chat),
        )
        .expect("chat context");
        assert_eq!(10, context.group_id);
    }

    #[test]
    fn chat_capability_prefers_a_dedicated_llm_default_pool() {
        let catalog = catalog_with(&[
            (10, "default-group", "mixed", &[]),
            (30, "llm-pool", "llm", &["text"]),
        ]);
        let context = authenticated_context_from_auth_token_identity(
            &catalog,
            identity(),
            Some(RoutingCapability::Chat),
        )
        .expect("chat context");
        assert_eq!(30, context.group_id);
    }

    #[test]
    fn missing_modality_default_fails_closed_with_503() {
        // Two modality defaults but no LLM and no mixed default: the chat
        // request must not run on a video/image pool.
        let catalog = catalog_with(&[
            (20, "video-pool", "video", &["video"]),
            (40, "image-pool", "image", &["image"]),
        ]);
        let error = authenticated_context_from_auth_token_identity(
            &catalog,
            identity(),
            Some(RoutingCapability::Chat),
        )
        .expect_err("no chat-capable default");
        assert_eq!(StatusCode::SERVICE_UNAVAILABLE, error.status());
    }

    #[test]
    fn header_override_selects_the_requested_group() {
        let catalog = catalog_with(&[
            (10, "default-group", "mixed", &[]),
            (20, "video-pool", "video", &["video"]),
        ]);
        let context = authenticated_context_from_auth_token_identity_with_routing(
            &catalog,
            identity(),
            Some(RoutingCapability::Chat),
            Some("gpt-4o"),
            Some("default-group"),
        )
        .expect("header override");
        assert_eq!(10, context.group_id);
    }

    #[test]
    fn user_model_rule_wins_over_the_account_default() {
        let mut catalog = catalog_with(&[
            (10, "default-group", "mixed", &[]),
            (30, "llm-pool", "llm", &["text"]),
        ]);
        // The test catalog has no models; register the routing rule directly.
        catalog.add_user_account_group_route(crate::domain::UserAccountGroupRoute {
            tenant_id: TENANT_ID,
            organization_id: 0,
            user_id: 30,
            scope: crate::domain::AccountGroupRouteScope::Model,
            modality: "text".to_owned(),
            vendor_code: String::new(),
            model: "gpt-4o".to_owned(),
            account_group_id: 30,
            account_group_code: "llm-pool".to_owned(),
            priority: 100,
        });
        let context = authenticated_context_from_auth_token_identity_with_routing(
            &catalog,
            identity(),
            Some(RoutingCapability::Chat),
            Some("gpt-4o"),
            None,
        )
        .expect("user model rule");
        assert_eq!(30, context.group_id);
        assert_eq!("llm-pool", context.group_code);
    }

    #[test]
    fn mapped_alias_selects_the_group_supporting_the_mapped_model() {
        // 回归：别名仅存在于模型映射中，目录直查不到。选组若按未映射名解析，
        // 会落到账号默认组（mixed），派发时才发现该组不支持映射目标且无组可换。
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_vendor(ModelVendorDefinition::new(
            "openai",
            ModelVendor::OpenAi,
            "OpenAI",
        ));
        catalog.add_model(AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]));
        catalog.add_model_mapping(ModelMappingRule::new(
            1,
            ModelMappingBindingType::Global,
            "fast-alias",
            "openai/gpt-4o",
            100,
        ));
        let mut mixed_default =
            UpstreamAccountGroup::new(10, "default-group", "standard", DecimalValue::ONE);
        mixed_default.is_default = true;
        catalog.add_upstream_account_group(mixed_default);
        catalog.set_upstream_account_group_modality_scope(
            10,
            AccountGroupModalityScope::new("mixed", Vec::new()),
        );
        catalog.add_upstream_account_group(UpstreamAccountGroup::new(
            30,
            "llm-pool",
            "standard",
            DecimalValue::ONE,
        ));
        catalog.set_upstream_account_group_modality_scope(
            30,
            AccountGroupModalityScope::new("llm", vec!["text".to_owned()]),
        );
        catalog.set_account_group_support_scope(
            30,
            AccountGroupSupportScope::new(
                &[],
                vec![SupportedModelEntry::new("openai", vec!["gpt-4o".to_owned()])],
            ),
        );
        let entitlement =
            UpstreamResourceEntitlement::new("openai/gpt-4o", "model").with_route_kind("model");
        let mut route = UpstreamAccountRoute::new("openai", 2001)
            .with_upstream_endpoint(Some("https://api.openai.com"), Some("vault://openai"));
        route.account_group_bindings = vec![
            UpstreamAccountGroupBinding::new(30, 10, 100)
                .with_resource_entitlements(vec![entitlement]),
        ];
        catalog.add_upstream_account_route(route);

        let context = authenticated_context_from_auth_token_identity_with_routing(
            &catalog,
            identity(),
            Some(RoutingCapability::Chat),
            Some("fast-alias"),
            None,
        )
        .expect("mapped alias context");
        assert_eq!(30, context.group_id);
        assert_eq!("llm-pool", context.group_code);
    }

    #[test]
    fn unknown_header_group_falls_back_to_the_account_default() {
        let catalog = catalog_with(&[(10, "default-group", "mixed", &[])]);
        let context = authenticated_context_from_auth_token_identity_with_routing(
            &catalog,
            identity(),
            Some(RoutingCapability::Chat),
            None,
            Some("does-not-exist"),
        )
        .expect("fallback");
        assert_eq!(10, context.group_id);
    }
}
