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
use crate::ports::{GatewayUsageAttribution, PricingCatalog, UpstreamAccountRouteCatalog};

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

/// Verifies that an API-key context's resolved account group belongs to the
/// API key's own tenant/organization scope.
///
/// The credential record is the tenant/organization authority for open-api
/// traffic (`API_SPEC.md` §10.5). A stale or misconfigured key whose default
/// group points to a tenant-level group (while the key is organization-bound)
/// or to another organization's group must fail closed before any group-scoped
/// listing, routing, or synthetic response reads that group.
pub fn validate_api_key_context_scope<C>(
    catalog: &C,
    context: &AuthenticatedApiKeyContext,
) -> Result<(), String>
where
    C: PricingCatalog + ?Sized,
{
    if context.api_key_id > 0 {
        if let Some(api_key) = catalog.find_api_key(context.api_key_id) {
            if api_key.tenant_id != context.tenant_id
                || api_key.organization_id != context.organization_id
                || api_key.user_id != context.user_id
            {
                return Err(
                    "api key context does not match the credential record ownership".to_owned(),
                );
            }
            if crate::domain::is_ok_api_key_prefix(&api_key.key_prefix) {
                if context.organization_id <= 0
                    || api_key.organization_id <= 0
                    || context.user_id <= 0
                    || api_key.user_id <= 0
                {
                    return Err(
                        "enterprise organization api keys require an organization-scoped member key record"
                            .to_owned(),
                    );
                }
                if crate::domain::parse_ok_api_key_upstream_id(&api_key.key_prefix).is_none() {
                    return Err("enterprise organization api key prefix is malformed".to_owned());
                }
            } else if context.organization_id > 0 {
                // Organization-owned configured accounts are reserved for
                // ok- organization API keys. A non-ok key must stay on the
                // tenant-level routing pool; seat-based organization logins
                // use the auth-token channel instead.
                return Err(
                    "organization-scoped account groups are reserved for ok- API keys; \
                     non-ok keys must use tenant-level routing"
                        .to_owned(),
                );
            }
        }
    }
    let Some(group) = catalog.find_upstream_account_group(context.group_id) else {
        return Err(format!(
            "api key default account group {} is not available",
            context.group_id
        ));
    };
    if !crate::domain::upstream_account_group_in_subject_scope(
        &group,
        context.tenant_id,
        context.organization_id,
    ) {
        return Err(format!(
            "api key default account group {} is owned by tenant/organization scope \
             ({}, {}) and is not in the key's resolved scope ({}, {})",
            group.id,
            group.tenant_id,
            group.organization_id,
            context.tenant_id,
            context.organization_id
        ));
    }
    Ok(())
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
///
/// Enterprise subscription profile: for an auth-token `ORGANIZATION` login the
/// organization-scoped groups are the primary tier; when none serves the
/// request, the verified tenant's unified (`organization_id == 0`) group is
/// consulted. The context keeps the organization id so seat admission,
/// billing, usage, and request logs stay bound to the organization
/// (`API_SPEC.md` §10.4.2.3).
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
    let found_model = requested_model.and_then(|model| {
        effective_model
            .clone()
            .or_else(|| crate::application::resolve_catalog_model(catalog, model))
    });
    let supported_for_scope =
        |scope_organization_id: i64| -> Result<Option<Vec<i64>>, OpenAiAuthTokenError> {
            let Some(found) = found_model.as_ref() else {
                return Ok(None);
            };
            let reachable = crate::application::model_supported_group_ids(
                catalog,
                found,
                identity.tenant_id,
                scope_organization_id,
            );
            if reachable.is_empty() {
                return Ok(None);
            }
            let narrowed = crate::application::narrow_candidates_to_declared_support(
                catalog, found, reachable,
            );
            if narrowed.is_empty() {
                return Err(Box::new(openai_error(
                    StatusCode::FORBIDDEN,
                    "model_forbidden",
                    "permission_error",
                    format!(
                        "model {} is not declared in the supported model list of any \
                         reachable upstream account group for this subject",
                        found.catalog_key
                    ),
                )));
            }
            Ok(Some(narrowed))
        };
    // Enterprise seat-based routing profile: an auth-token ORGANIZATION login
    // uses the verified tenant's unified (organization_id == 0) routing pool
    // exclusively; organization-owned groups/accounts are reserved for `ok-`
    // API keys. The organization stays the authorization, seat, billing, usage,
    // and request-log subject.
    let selection = if identity.organization_id > 0 {
        let tenant_unified_support = supported_for_scope(0)?;
        crate::domain::select_session_account_group_for_tenant_unified_organization_login(
            &groups,
            &user_routes,
            identity.tenant_id,
            identity.organization_id,
            identity.user_id,
            modality,
            &requested_model_keys,
            &requested_vendor_codes,
            requested_group,
            tenant_unified_support.as_deref(),
        )
    } else {
        let tenant_support = supported_for_scope(identity.organization_id)?;
        crate::domain::select_session_account_group_with_user_routing_and_support(
            &groups,
            &user_routes,
            identity.tenant_id,
            identity.organization_id,
            identity.user_id,
            modality,
            &requested_model_keys,
            &requested_vendor_codes,
            requested_group,
            tenant_support.as_deref(),
        )
    };
    let Some(selection) = selection else {
        return Err(session_account_group_unavailable_error(
            &groups,
            &identity,
            modality,
            requested_model,
        ));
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

/// Builds the fail-closed error returned when a signed-in subject has no usable
/// upstream account group for the requested capability.
///
/// The message is part of the client contract for "the scope has insufficient
/// routing data": it names the resolved organization scope, the capability and
/// (when known) the model, and states what must be configured. An ORGANIZATION
/// login (`organization_id > 0`) receives the distinct
/// `organization_account_group_unavailable` code when the verified tenant's
/// unified routing pool has no usable group for the request. A TENANT login
/// resolves to `organization_id == 0` and keeps the existing
/// `account_group_unavailable` code with a message that explicitly names the
/// tenant-level scope.
fn session_account_group_unavailable_error(
    groups: &[crate::domain::SessionAccountGroup],
    identity: &OpenAiAuthTokenIdentity,
    modality: Option<SessionAccountGroupModality>,
    requested_model: Option<&str>,
) -> OpenAiAuthTokenError {
    let organization_id = identity.organization_id;
    let capability = modality
        .map(SessionAccountGroupModality::group_type)
        .unwrap_or("any");
    let model_suffix = requested_model
        .map(str::trim)
        .filter(|model| !model.is_empty())
        .map(|model| format!(" for model '{model}'"))
        .unwrap_or_default();
    if organization_id > 0 {
        // Seat-based organization login routes through the verified tenant's
        // unified (organization_id == 0) pool only.
        let unified_groups = groups
            .iter()
            .filter(|group| {
                group.group.organization_id == 0
                    && (group.group.tenant_id == 0 || group.group.tenant_id == identity.tenant_id)
            })
            .collect::<Vec<_>>();
        let unified_group_count = unified_groups.len();
        let capability_group_count = modality
            .map(|modality| {
                unified_groups
                    .iter()
                    .filter(|group| {
                        group.modality_scope.serves(modality) || group.modality_scope.is_mixed()
                    })
                    .count()
            })
            .unwrap_or(unified_group_count);
        let message = if unified_group_count == 0 {
            format!(
                "organization login scope uses the verified tenant's unified model-routing \
                 pool, which has no upstream account group for capability \
                 '{capability}'{model_suffix}; create a tenant-level unified upstream \
                 account group with callable upstream accounts before seat-based \
                 organization logins can route (organization-owned accounts serve ok- \
                 API keys only)"
            )
        } else if capability_group_count == 0 {
            format!(
                "organization login scope uses the verified tenant's unified model-routing \
                 pool, which has {unified_group_count} upstream account group(s) but none \
                 can serve capability '{capability}'{model_suffix}; create or enable a \
                 tenant-level unified account group for that capability before seat-based \
                 organization logins can route (organization-owned accounts serve ok- \
                 API keys only)"
            )
        } else {
            format!(
                "organization login scope uses the verified tenant's unified model-routing \
                 pool, which has {capability_group_count} upstream account group(s) serving \
                 capability '{capability}'{model_suffix} but none is selected as the default \
                 for this request; mark one of the tenant-level unified groups as the default \
                 for that capability or configure a model routing rule to one of them \
                 (organization-owned accounts serve ok- API keys only)"
            )
        };
        return Box::new(openai_error(
            StatusCode::SERVICE_UNAVAILABLE,
            "organization_account_group_unavailable",
            "server_error",
            message,
        ));
    }
    let scoped_groups = groups
        .iter()
        .filter(|group| {
            crate::domain::upstream_account_group_in_subject_scope(
                &group.group,
                identity.tenant_id,
                organization_id,
            )
        })
        .collect::<Vec<_>>();
    let scoped_group_count = scoped_groups.len();
    // Count the scoped groups that actually serve the request modality. A
    // group that exists for another capability (for example a video-only pool
    // on a chat request) is not a routing candidate; a modality-capable group
    // that is simply not marked default needs a different remediation than a
    // missing group.
    let capability_group_count = modality
        .map(|modality| {
            scoped_groups
                .iter()
                .filter(|group| {
                    group.modality_scope.serves(modality) || group.modality_scope.is_mixed()
                })
                .count()
        })
        .unwrap_or(scoped_group_count);
    let message = if scoped_group_count == 0 {
        format!(
            "tenant-level login scope has no upstream account group for capability \
             '{capability}'{model_suffix}; create a tenant-level account group or keep a \
             mixed default group before signed-in sessions can route"
        )
    } else if capability_group_count == 0 {
        format!(
            "tenant-level login scope has {scoped_group_count} upstream account group(s), \
             but none can serve capability '{capability}'{model_suffix}; create or enable \
             a tenant-level account group for that capability before signed-in sessions \
             can route"
        )
    } else {
        format!(
            "tenant-level login scope has {capability_group_count} upstream account group(s) \
             serving capability '{capability}'{model_suffix}, but none is selected as the \
             default for this request; mark a tenant-level default group (or keep a mixed \
             default group) before signed-in sessions can route"
        )
    };
    Box::new(openai_error(
        StatusCode::SERVICE_UNAVAILABLE,
        "account_group_unavailable",
        "server_error",
        message,
    ))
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
    // The header may only narrow to a group the key is bound to *and* that is
    // in the caller's resolved tenant/organization scope. A stale binding to a
    // tenant-level (organization_id == 0) or foreign-organization group must
    // not let an ORGANIZATION login escape its own organization's pool.
    let groups = catalog
        .list_upstream_account_groups()
        .into_iter()
        .filter(|group| {
            crate::domain::upstream_account_group_in_subject_scope(
                group,
                context.tenant_id,
                context.organization_id,
            )
        })
        .collect::<Vec<_>>();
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
        AccountGroupModalityScope, AccountGroupSupportScope, AiModel, DecimalValue, GatewayApiKey,
        GatewayApiKeyAccountGroupBinding, ModelMappingBindingType, ModelMappingRule, ModelVendor,
        ModelVendorDefinition, SupportedModelEntry, UpstreamAccountGroup,
        UpstreamAccountGroupBinding, UpstreamAccountRoute, UpstreamResourceEntitlement,
    };
    use crate::infrastructure::InMemoryPricingCatalog;

    const TENANT_ID: i64 = 100_001;

    fn catalog_with(group_specs: &[(i64, &str, &str, &[&str])]) -> InMemoryPricingCatalog {
        let mut catalog = InMemoryPricingCatalog::default();
        for (id, code, group_type, modalities) in group_specs {
            let mut group = UpstreamAccountGroup::new(*id, code, "standard", DecimalValue::ONE);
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

    fn add_scoped_default_group(
        catalog: &mut InMemoryPricingCatalog,
        id: i64,
        organization_id: i64,
        code: &str,
        group_type: &str,
        modalities: &[&str],
    ) {
        let mut group = UpstreamAccountGroup::new_scoped(
            id,
            TENANT_ID,
            organization_id,
            code,
            "standard",
            DecimalValue::ONE,
        );
        group.is_default = true;
        catalog.add_upstream_account_group(group);
        catalog.set_upstream_account_group_modality_scope(
            id,
            AccountGroupModalityScope::new(
                group_type,
                modalities.iter().map(|value| (*value).to_owned()).collect(),
            ),
        );
    }

    async fn error_body(response: OpenAiAuthTokenError) -> serde_json::Value {
        let bytes = axum::body::to_bytes((*response).into_body(), usize::MAX)
            .await
            .expect("error body");
        serde_json::from_slice(&bytes).expect("json error body")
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
                vec![SupportedModelEntry::new(
                    "openai",
                    vec!["gpt-4o".to_owned()],
                )],
            ),
        );
        let entitlement =
            UpstreamResourceEntitlement::new("openai/gpt-4o", "model").with_route_kind("model");
        let mut route = UpstreamAccountRoute::new("openai", 2001)
            .with_upstream_endpoint(Some("https://api.openai.com"), Some("vault://openai"));
        route.account_group_bindings = vec![UpstreamAccountGroupBinding::new(30, 10, 100)
            .with_resource_entitlements(vec![entitlement])];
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

    #[tokio::test]
    async fn organization_login_uses_tenant_unified_route_while_keeping_organization_subject() {
        let catalog = catalog_with(&[(10, "default-group", "mixed", &[])]);
        let mut identity = identity();
        identity.organization_id = 7;
        let context = authenticated_context_from_auth_token_identity(
            &catalog,
            identity,
            Some(RoutingCapability::Chat),
        )
        .expect("organization login may use the tenant unified route");
        assert_eq!(10, context.group_id);
        assert_eq!("default-group", context.group_code);
        // The routing pool is tenant-unified; billing/authorization stay on the
        // verified organization.
        assert_eq!(7, context.organization_id);
        assert_eq!(TENANT_ID, context.tenant_id);
        assert_eq!(0, context.api_key_id);
        assert_eq!(AUTH_TOKEN_SESSION_NAME_SNAPSHOT, context.api_key_name_snapshot);
    }

    #[tokio::test]
    async fn organization_login_uses_tenant_unified_group_even_when_organization_owns_groups() {
        let mut catalog = InMemoryPricingCatalog::default();
        add_scoped_default_group(&mut catalog, 10, 0, "tenant-default", "mixed", &[]);
        add_scoped_default_group(&mut catalog, 20, 7, "org-7-pool", "llm", &["text"]);
        add_scoped_default_group(&mut catalog, 30, 8, "org-8-pool", "llm", &["text"]);

        let mut org_seven = identity();
        org_seven.organization_id = 7;
        let selection = authenticated_context_from_auth_token_identity(
            &catalog,
            org_seven,
            Some(RoutingCapability::Chat),
        )
        .expect("seat-based organization login routes through the tenant unified pool");
        assert_eq!(10, selection.group_id);
        assert_eq!("tenant-default", selection.group_code);
        assert_eq!(7, selection.organization_id);

        let mut org_nine = identity();
        org_nine.organization_id = 9;
        let selection = authenticated_context_from_auth_token_identity(
            &catalog,
            org_nine,
            Some(RoutingCapability::Chat),
        )
        .expect("organization login uses the tenant unified route");
        assert_eq!(10, selection.group_id);
        assert_eq!("tenant-default", selection.group_code);
        assert_eq!(9, selection.organization_id);
    }

    #[tokio::test]
    async fn organization_login_never_routes_through_organization_owned_groups() {
        let mut catalog = InMemoryPricingCatalog::default();
        add_scoped_default_group(&mut catalog, 20, 7, "org-7-pool", "llm", &["text"]);
        let mut org_seven = identity();
        org_seven.organization_id = 7;
        let error = authenticated_context_from_auth_token_identity(
            &catalog,
            org_seven,
            Some(RoutingCapability::Chat),
        )
        .expect_err("organization-owned groups are reserved for ok- API keys");
        assert_eq!(StatusCode::SERVICE_UNAVAILABLE, error.status());
        let body = error_body(error).await;
        assert_eq!(
            "organization_account_group_unavailable",
            body["error"]["code"].as_str().expect("code")
        );
        let message = body["error"]["message"].as_str().expect("message");
        assert!(message.contains("organization login scope"), "{message}");
        assert!(message.contains("unified model-routing pool"), "{message}");
    }

    #[tokio::test]
    async fn organization_login_without_tenant_unified_route_fails_closed() {
        let mut catalog = InMemoryPricingCatalog::default();
        add_scoped_default_group(&mut catalog, 30, 8, "org-8-pool", "llm", &["text"]);
        let mut org_nine = identity();
        org_nine.organization_id = 9;
        let error = authenticated_context_from_auth_token_identity(
            &catalog,
            org_nine,
            Some(RoutingCapability::Chat),
        )
        .expect_err("no tenant-unified route fails closed");
        assert_eq!(StatusCode::SERVICE_UNAVAILABLE, error.status());
        let body = error_body(error).await;
        assert_eq!(
            "organization_account_group_unavailable",
            body["error"]["code"].as_str().expect("code")
        );
        assert!(
            body["error"]["message"]
                .as_str()
                .expect("message")
                .contains("organization login scope"),
            "message must name the resolved login scope"
        );
    }

    #[tokio::test]
    async fn organization_login_explains_when_unified_groups_do_not_serve_the_capability() {
        let mut catalog = InMemoryPricingCatalog::default();
        add_scoped_default_group(&mut catalog, 20, 0, "tenant-video", "video", &["video"]);
        let mut identity = identity();
        identity.organization_id = 7;
        let error = authenticated_context_from_auth_token_identity(
            &catalog,
            identity,
            Some(RoutingCapability::Chat),
        )
        .expect_err("a video-only tenant unified pool must not serve chat");
        let body = error_body(error).await;
        assert_eq!(
            "organization_account_group_unavailable",
            body["error"]["code"].as_str().expect("code")
        );
        let message = body["error"]["message"].as_str().expect("message");
        assert!(
            message.contains("1 upstream account group(s) but none can serve capability"),
            "{message}"
        );
        assert!(message.contains("capability 'llm'"), "{message}");
        assert!(message.contains("organization login scope"), "{message}");
        assert!(!message.contains("organization_id"), "{message}");
    }

    #[tokio::test]
    async fn organization_login_distinguishes_missing_default_from_missing_capability() {
        let mut catalog = InMemoryPricingCatalog::default();
        let group = UpstreamAccountGroup::new_scoped(
            20,
            TENANT_ID,
            0,
            "tenant.deepseek.llm.1x",
            "standard",
            DecimalValue::ONE,
        );
        assert!(!group.is_default);
        catalog.add_upstream_account_group(group);
        catalog.set_upstream_account_group_modality_scope(
            20,
            AccountGroupModalityScope::new("llm", vec!["text".to_owned()]),
        );
        let second_group = UpstreamAccountGroup::new_scoped(
            21,
            TENANT_ID,
            0,
            "tenant.deepseek.llm.2x",
            "standard",
            DecimalValue::ONE,
        );
        catalog.add_upstream_account_group(second_group);
        catalog.set_upstream_account_group_modality_scope(
            21,
            AccountGroupModalityScope::new("llm", vec!["text".to_owned()]),
        );
        let mut identity = identity();
        identity.organization_id = 7;
        let error = authenticated_context_from_auth_token_identity_with_routing(
            &catalog,
            identity,
            Some(RoutingCapability::Chat),
            Some("deepseek/deepseek-flash"),
            None,
        )
        .expect_err("a capable tenant unified group without a default must fail closed");
        let body = error_body(error).await;
        assert_eq!(
            "organization_account_group_unavailable",
            body["error"]["code"].as_str().expect("code")
        );
        let message = body["error"]["message"].as_str().expect("message");
        assert!(
            message.contains(
                "2 upstream account group(s) serving capability 'llm'"
            ),
            "{message}"
        );
        assert!(
            message.contains("none is selected as the default"),
            "{message}"
        );
        assert!(
            message.contains("configure a model routing rule to one of them"),
            "{message}"
        );
        assert!(
            message.contains("unified model-routing pool"),
            "{message}"
        );
    }

    #[tokio::test]
    async fn tenant_level_login_uses_only_the_organization_zero_group() {
        let mut catalog = InMemoryPricingCatalog::default();
        add_scoped_default_group(&mut catalog, 10, 0, "tenant-default", "mixed", &[]);
        add_scoped_default_group(&mut catalog, 20, 7, "org-7-pool", "llm", &["text"]);
        let context = authenticated_context_from_auth_token_identity(
            &catalog,
            identity(),
            Some(RoutingCapability::Chat),
        )
        .expect("tenant-level login resolves organization_id 0");
        assert_eq!(10, context.group_id);

        let mut tenant_only = InMemoryPricingCatalog::default();
        add_scoped_default_group(&mut tenant_only, 20, 7, "org-7-pool", "llm", &["text"]);
        let error = authenticated_context_from_auth_token_identity(
            &tenant_only,
            identity(),
            Some(RoutingCapability::Chat),
        )
        .expect_err("tenant-level login must not use an organization's group");
        let body = error_body(error).await;
        assert_eq!(
            "account_group_unavailable",
            body["error"]["code"].as_str().expect("code")
        );
        assert!(
            body["error"]["message"]
                .as_str()
                .expect("message")
                .contains("tenant-level login scope"),
            "message must identify the tenant-level scope"
        );
        assert!(
            !body["error"]["message"]
                .as_str()
                .expect("message")
                .contains("organization_id"),
            "client error messages must not leak internal identity field names"
        );
    }

    #[test]
    fn api_key_context_scope_guard_requires_the_default_group_in_key_scope() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_upstream_account_group(UpstreamAccountGroup::new_scoped(
            10,
            TENANT_ID,
            7,
            "org-7-pool",
            "standard",
            DecimalValue::ONE,
        ));
        catalog.add_api_key(
            GatewayApiKey::new(101, 10, "ok-42-", "dummy").with_owner(TENANT_ID, 8, 30),
        );
        catalog.add_api_key(
            GatewayApiKey::new(102, 10, "ok-42-", "dummy").with_owner(TENANT_ID, 7, 30),
        );
        let out_of_scope = AuthenticatedApiKeyContext {
            api_key_id: 101,
            tenant_id: TENANT_ID,
            organization_id: 8,
            user_id: 30,
            api_key_name_snapshot: "sk-org8".to_owned(),
            group_id: 10,
            group_code: "org-7-pool".to_owned(),
            pricing_plan_code: "standard".to_owned(),
        };
        let error = validate_api_key_context_scope(&catalog, &out_of_scope)
            .expect_err("an organization-bound key must not read another organization's group");
        assert!(
            error.contains("is not in the key's resolved scope"),
            "{error}"
        );

        let in_scope = AuthenticatedApiKeyContext {
            api_key_id: 102,
            organization_id: 7,
            ..out_of_scope
        };
        validate_api_key_context_scope(&catalog, &in_scope)
            .expect("an ok- key and its default group in the same organization scope are valid");
    }

    #[test]
    fn non_ok_org_bound_api_key_cannot_use_organization_owned_accounts() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_upstream_account_group(UpstreamAccountGroup::new_scoped(
            10,
            TENANT_ID,
            7,
            "org-7-pool",
            "standard",
            DecimalValue::ONE,
        ));
        catalog.add_api_key(
            GatewayApiKey::new(103, 10, "sk-org7", "dummy").with_owner(TENANT_ID, 7, 30),
        );
        let context = AuthenticatedApiKeyContext {
            api_key_id: 103,
            tenant_id: TENANT_ID,
            organization_id: 7,
            user_id: 30,
            api_key_name_snapshot: "sk-org7".to_owned(),
            group_id: 10,
            group_code: "org-7-pool".to_owned(),
            pricing_plan_code: "standard".to_owned(),
        };
        let error = validate_api_key_context_scope(&catalog, &context)
            .expect_err("organization-owned groups are reserved for ok- API keys");
        assert!(error.contains("reserved for ok- API keys"), "{error}");
    }

    #[test]
    fn ok_key_scope_guard_requires_organization_member_and_canonical_prefix() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_upstream_account_group(UpstreamAccountGroup::new_scoped(
            10,
            TENANT_ID,
            7,
            "org-7-pool",
            "standard",
            DecimalValue::ONE,
        ));
        for (id, prefix, organization_id, user_id) in [
            (111, "ok-42-", 7, 30),
            (112, "ok-42-", 0, 30),
            (113, "ok-42-", 7, 0),
            (114, "ok-abc-", 7, 30),
        ] {
            catalog.add_api_key(
                GatewayApiKey::new(id, 10, prefix, "dummy").with_owner(
                    TENANT_ID,
                    organization_id,
                    user_id,
                ),
            );
        }
        let context = |api_key_id: i64, organization_id: i64, user_id: i64| {
            AuthenticatedApiKeyContext {
                api_key_id,
                tenant_id: TENANT_ID,
                organization_id,
                user_id,
                api_key_name_snapshot: "ok-key".to_owned(),
                group_id: 10,
                group_code: "org-7-pool".to_owned(),
                pricing_plan_code: "standard".to_owned(),
            }
        };
        validate_api_key_context_scope(&catalog, &context(111, 7, 30))
            .expect("organization member ok- key in its organization pool is valid");
        for (id, organization_id, user_id) in [(112, 0, 30), (113, 7, 0)] {
            let error = validate_api_key_context_scope(&catalog, &context(id, organization_id, user_id))
                .expect_err("ok- key must be an organization-scoped member key");
            assert!(
                error.contains("organization-scoped member key record"),
                "{error}"
            );
        }
        let error = validate_api_key_context_scope(&catalog, &context(114, 7, 30))
            .expect_err("malformed ok- prefix must be rejected");
        assert!(error.contains("prefix is malformed"), "{error}");
    }

    #[test]
    fn organization_login_header_override_cannot_select_organization_owned_group() {
        let mut catalog = InMemoryPricingCatalog::default();
        add_scoped_default_group(&mut catalog, 10, 0, "default-group", "mixed", &[]);
        add_scoped_default_group(&mut catalog, 20, 7, "org-7-pool", "llm", &["text"]);
        let mut identity = identity();
        identity.organization_id = 7;
        let context = authenticated_context_from_auth_token_identity_with_routing(
            &catalog,
            identity,
            Some(RoutingCapability::Chat),
            None,
            Some("org-7-pool"),
        )
        .expect("organization login falls back to the tenant unified pool");
        assert_eq!(10, context.group_id);
        assert_eq!("default-group", context.group_code);
    }

    #[test]
    fn organization_login_user_rule_cannot_select_organization_owned_group() {
        let mut catalog = InMemoryPricingCatalog::default();
        add_scoped_default_group(&mut catalog, 10, 0, "tenant-default", "mixed", &[]);
        add_scoped_default_group(&mut catalog, 20, 7, "org-7-pool", "llm", &["text"]);
        catalog.add_user_account_group_route(crate::domain::UserAccountGroupRoute {
            tenant_id: TENANT_ID,
            organization_id: 7,
            user_id: 30,
            scope: crate::domain::AccountGroupRouteScope::Modality,
            modality: "text".to_owned(),
            vendor_code: String::new(),
            model: String::new(),
            account_group_id: 20,
            account_group_code: "org-7-pool".to_owned(),
            priority: 100,
        });
        let mut identity = identity();
        identity.organization_id = 7;
        let context = authenticated_context_from_auth_token_identity_with_routing(
            &catalog,
            identity,
            Some(RoutingCapability::Chat),
            None,
            None,
        )
        .expect("organization login ignores organization-owned user rule");
        assert_eq!(10, context.group_id);
        assert_eq!("tenant-default", context.group_code);
    }

    #[test]
    fn api_key_header_override_cannot_select_a_group_outside_the_organization_scope() {
        let mut catalog = InMemoryPricingCatalog::default();
        add_scoped_default_group(&mut catalog, 10, 0, "tenant-default", "mixed", &[]);
        add_scoped_default_group(&mut catalog, 20, 7, "org-7-pool", "llm", &["text"]);
        catalog.add_api_key(
            GatewayApiKey::new(101, 20, "sk-live", "dummy")
                .with_owner(TENANT_ID, 7, 30)
                .with_account_group_bindings(vec![
                    GatewayApiKeyAccountGroupBinding::new(10, "tenant-default", "standard", 1, 100),
                    GatewayApiKeyAccountGroupBinding::new(20, "org-7-pool", "standard", 2, 100),
                ]),
        );
        let context = AuthenticatedApiKeyContext {
            api_key_id: 101,
            tenant_id: TENANT_ID,
            organization_id: 7,
            user_id: 30,
            api_key_name_snapshot: "sk-live".to_owned(),
            group_id: 20,
            group_code: "org-7-pool".to_owned(),
            pricing_plan_code: "standard".to_owned(),
        };
        let narrowed =
            apply_api_key_account_group_override(&catalog, context, Some("tenant-default"));
        assert_eq!(
            20, narrowed.group_id,
            "an organization login's API key header must not fall back to a tenant-level group"
        );
    }
}
