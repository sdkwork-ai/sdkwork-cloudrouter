use std::sync::Arc;

use super::routing::STICKY_SCOPE_SESSION;
use super::{
    apply_pricing_identity, resolve_pricing_identity, AccountBillingMode, DispatchMode, Invocation,
    InvocationError, InvocationErrorKind, InvocationFuture, InvocationInterceptor,
    InvocationRouteCandidate, InvocationRouteCandidateKind, InvocationRoutePlan, ResourceType,
    RouteKind, RoutingPipeline, StickyMode, StickyRouteConstraint,
};
use crate::application::upstream_base_url::{
    protocol_code_from_api_code, resolve_upstream_base_url,
};
use crate::application::{
    model_access_forbidden_message, model_access_forbidden_reason_lists,
    upstream_route_selector::{ensure_route_is_priced, RoutePricingProbe},
    AuthenticatedApiKeyContext, SelectUpstreamAccountRouteQuery, SelectUpstreamModelRouteQuery,
    SelectedUpstreamAccountRoute, SelectedUpstreamModelRoute, UpstreamRouteSelectionErrorKind,
    UpstreamRouteSelector,
};
use crate::domain::{
    has_text, BillingMeter, ModelUpstreamRoute, ResolveModelMappingContext, RoutingCapability,
    UpstreamAccountRoute,
};
use crate::ports::{AccountBaseUrlConfig, UpstreamAccountRouteCatalog};

#[derive(Clone)]
pub struct RoutePlanningInterceptor<C>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    catalog: Arc<C>,
}

impl<C> RoutePlanningInterceptor<C>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    pub fn new(catalog: Arc<C>) -> Self {
        Self { catalog }
    }
}

impl<C> InvocationInterceptor for RoutePlanningInterceptor<C>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    fn name(&self) -> &str {
        "route_planning"
    }

    fn before<'a>(&'a self, invocation: &'a mut Invocation) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            if invocation.dispatch.mode == DispatchMode::SyntheticLocalResponse {
                return Ok(());
            }
            // 只有**本地合成面**（`/v1/models`、`/v1/vendors` 等）跳过规划：
            // 它们由 dispatch defaults 合成响应，永不派发。免费**计费**的管理面
            // （`/v1/files`、`/v1/uploads`、provider-native 管理查询等）仍然
            // 要派发上游，只是不扣费——把 Free 计费当"无需派发"会让 dispatch
            // 拿不到 route plan 而 502（计费口径与派发口径必须分离）。
            if invocation.resource.resource_type == ResourceType::FreeEndpoint {
                return Ok(());
            }

            if let Some(sticky_route) = invocation.routing.sticky_route.clone() {
                if let Some(reason) =
                    sticky_route_invalid_reason(self.catalog.as_ref(), invocation, &sticky_route)
                {
                    tracing::warn!(
                        tenant_id = invocation.subject.tenant_id,
                        organization_id = invocation.subject.organization_id,
                        api_key_id = invocation.subject.api_key_id.unwrap_or_default(),
                        supplier_code = %sticky_route.supplier_code,
                        account_id = sticky_route.account_id,
                        reason = %reason,
                        "sticky route target is no longer callable; falling back to regular route planning"
                    );
                    invocation.routing.sticky_route = None;
                } else {
                    let candidate =
                        sticky_candidate(self.catalog.as_ref(), invocation, sticky_route);
                    // `LookupSticky` addresses an existing object on the exact
                    // account that owns it; routing the lookup elsewhere would
                    // query the wrong upstream, so it stays a hard pin.
                    let is_lookup = invocation
                        .routing
                        .sticky
                        .as_ref()
                        .is_some_and(|sticky| sticky.mode == StickyMode::LookupSticky);
                    if is_lookup {
                        invocation.routing.route_plan =
                            Some(InvocationRoutePlan::new(vec![candidate]));
                        return Ok(());
                    }
                    // Otherwise sticky is a preference, not a pin: keep the
                    // regularly planned candidates as failover so a circuit-open
                    // or revoked sticky account degrades to another account
                    // instead of failing every request that carries the affinity
                    // key.
                    let context = authenticated_context(invocation)?;
                    let planned = RoutingPipeline::new(Arc::clone(&self.catalog))
                        .plan_route(invocation, context);
                    let fallbacks = if planned.is_ok() {
                        invocation
                            .routing
                            .route_plan
                            .take()
                            .map(|plan| plan.candidates)
                            .unwrap_or_default()
                    } else {
                        // The sticky target is valid; a planning failure for the
                        // general pool must not fail the request.
                        Vec::new()
                    };
                    let mut candidates = vec![candidate];
                    for fallback in fallbacks {
                        if !candidates
                            .iter()
                            .any(|existing| same_candidate_target(existing, &fallback))
                        {
                            candidates.push(fallback);
                        }
                    }
                    invocation.routing.route_plan = Some(InvocationRoutePlan::new(candidates));
                    return Ok(());
                }
            }

            let context = authenticated_context(invocation)?;
            // 统一路由管道：模型类/API 资源类共享编排，RouteKind 由资源推导。
            RoutingPipeline::new(Arc::clone(&self.catalog)).plan_route(invocation, context)
        })
    }
}

/// 统一管道入口：模型类规划（供 `RoutingPipeline` 调用）。
pub(crate) fn plan_model_route_pipeline<C>(
    catalog: &C,
    invocation: &mut Invocation,
    context: AuthenticatedApiKeyContext,
) -> Result<(), InvocationError>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    plan_model_route(catalog, invocation, context)
}

/// 统一管道入口：API 资源类规划（供 `RoutingPipeline` 调用）。
pub(crate) fn plan_account_route_pipeline<C>(
    catalog: &C,
    invocation: &mut Invocation,
    context: AuthenticatedApiKeyContext,
) -> Result<(), InvocationError>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    plan_upstream_account_route(catalog, invocation, context)
}

fn plan_model_route<C>(
    catalog: &C,
    invocation: &mut Invocation,
    context: AuthenticatedApiKeyContext,
) -> Result<(), InvocationError>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let requested_model = invocation
        .resource
        .requested_model
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .ok_or_else(|| route_error("model route planning requires requested model"))?
        .to_owned();
    // 模型类路由流程第 2 步：根据请求模型解析 catalog key 与支持该模型的
    // vendor 列表（对应 sdkwork-models 目录的模型→vendor 解析）。vendor 列表
    // 按**解析后的 catalog key** 取值：OpenRouter 风格请求名（如
    // `anthropic/claude-opus-4.5`）与目录键（`anthropic/claude-opus-4-5`）
    // 存在拼写差，按原始请求名查会得到空 vendor 列表。
    let preferred_catalog_key = resolve_mapped_catalog_key(catalog, invocation, &requested_model)?;
    let billing_meter = invocation
        .billing
        .meter
        .clone()
        .unwrap_or(BillingMeter::LlmInputToken);
    // 两段式路由：先按调用方解析出的 `vendor/model` 目录键路由；该身份无法
    // 成路由时（目录无该键的上游账号/价格），按同一请求的**裸模型 ID** 再
    // 试一次。两段都遵守分组模型黑白名单，且只选唯一候选，不猜 vendor。
    let selection = UpstreamRouteSelector::new(catalog)
        .select_model_route_plan_with_fallback(SelectUpstreamModelRouteQuery {
            preferred_group_id: None,
            context,
            catalog_key: preferred_catalog_key,
            // 免费计费的管理面/免费调用不做定价预门（计费口径与路由口径分离）。
            pricing_required: invocation.billing.settlement_required,
            requested_model: requested_model.clone(),
            api_code: invocation.resource.api_code.clone(),
            capability: invocation.resource.capability,
            billing_meter,
        })
        .map_err(|error| {
            if error.kind() == UpstreamRouteSelectionErrorKind::ModelForbidden {
                InvocationError::new(InvocationErrorKind::ModelForbidden, error.to_string())
            } else {
                route_error(error.to_string())
            }
        })?;
    let catalog_key = selection.catalog_key;
    let pricing_key_changed =
        invocation.resource.requested_model_catalog_key.as_deref() != Some(catalog_key.as_str());
    invocation.resource.requested_model_catalog_key = Some(catalog_key.clone());
    invocation.resource.resolved_vendor_codes = catalog.model_vendor_codes_by_name(&catalog_key);
    // A fallback or model-mapping route may resolve a different catalog model
    // than the name lookup used by the pricing-identity stage that ran before
    // routing. Rebase the billing identity onto the key that actually serves
    // the request so preflight, settlement, and usage extraction keep one
    // authority.
    if selection.fallback_used || pricing_key_changed {
        let identity = resolve_pricing_identity(catalog, invocation);
        apply_pricing_identity(invocation, &identity);
    }
    tracing::trace!(
        tenant_id = invocation.subject.tenant_id,
        organization_id = invocation.subject.organization_id,
        requested_model = %requested_model,
        catalog_key = %catalog_key,
        fallback_used = selection.fallback_used,
        vendor_codes = ?invocation.resource.resolved_vendor_codes,
        "model-type route: resolved supporting vendors"
    );

    let plan = selection.plan;
    let tenant_id = invocation.subject.tenant_id;
    let organization_id = invocation.subject.organization_id;
    let candidates = plan
        .routes
        .into_iter()
        .map(|selection| {
            let routing_organization_id = routing_organization_id_for_group(
                catalog,
                Some(selection.group_id),
                organization_id,
            );
            mapped_model_candidate(
                catalog,
                &requested_model,
                invocation.resource.capability,
                selection,
                tenant_id,
                routing_organization_id,
            )
        })
        .collect::<Result<Vec<_>, _>>()?;
    log_planned_candidates(invocation, &candidates, "model route");
    invocation.routing.route_plan = Some(InvocationRoutePlan::new(candidates));
    Ok(())
}

fn plan_upstream_account_route<C>(
    catalog: &C,
    invocation: &mut Invocation,
    context: AuthenticatedApiKeyContext,
) -> Result<(), InvocationError>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    // 定价身份与调用层结算必须同源：API 资源类路由的 route key 是 api code
    // （`kling.text_to_video`），目录对这些能力计价的对象是模型
    // （`kuaishou/kling-v3`），而 taxonomy 声明的 meter 常与目录定义不一致
    // （`kling.text_to_video` 声明 `video_result`，目录按
    // `video_output_second` 计价）。把身份解析结果传给预检，预检才不会拿
    // 目录里不存在的键/计量单位去找价。
    let identity = resolve_pricing_identity(catalog, invocation);
    // API-resource media routes (video/audio/music/image catch-all) still carry
    // a model. Resolve its catalog identity once so every candidate can write
    // the supplier-facing model id, not the client's spelling. Network/API
    // resources (files, assistants, …) keep the resource route's model; the
    // requested model there is metadata, not the resource identity.
    let media_catalog_key = if matches!(
        invocation.resource.capability,
        RoutingCapability::Image
            | RoutingCapability::Audio
            | RoutingCapability::Music
            | RoutingCapability::Video
    ) {
        api_route_catalog_key(catalog, invocation)
    } else {
        None
    };
    let selection = UpstreamRouteSelector::new(catalog)
        .select_account_route(SelectUpstreamAccountRouteQuery {
            preferred_group_id: None,
            context,
            pricing_required: invocation.billing.settlement_required,
            route_key: invocation.resource.route_key.clone(),
            api_code: invocation.resource.api_code.clone(),
            capability: invocation.resource.capability,
            pricing_catalog_key: Some(identity.catalog_key.clone()),
            pricing_meters: Some(identity.meters.clone()),
            requested_model: invocation.resource.requested_model.clone(),
            // 视频类费率条件化在 `tier_code` 上，档位按目录声明与目录报价取交集
            // 解析；预检对每个计量单位分别解析，因此这里传请求的**原始分辨率**
            // （而不是解析结果）。缺这一维度时解析器会把候选全部过滤掉，报
            // "有模型无价格"。
            pricing_resolution: super::requested_resolution(invocation),
        })
        .map_err(|error| {
            if error.kind() == UpstreamRouteSelectionErrorKind::ModelForbidden {
                InvocationError::new(InvocationErrorKind::ModelForbidden, error.to_string())
            } else {
                route_error(error.to_string())
            }
        })?;

    // 最终账号 + 故障转移序列（planner 已按策略排序并按 fallback mode 截断），
    // 供过滤链与 dispatch 的 failover 使用。故障转移候选与主候选同属入选组：
    // 必须携带 selection 的组身份，而不是 invocation 主体组——多绑定 Key
    // 的入选组可以不是主体默认组，误标会让过滤链用错组的黑白名单复核
    // （默认组禁止该模型时整单误拒），也会让故障转移成功时的计价按错组归属。
    let failover_routes = selection.failover_routes.clone();
    let selected_group_id = selection.group_id;
    let selected_group_code = selection.group_code.clone();
    let selected_pricing_plan_code = selection.pricing_plan_code.clone();
    let mut candidates = vec![upstream_account_candidate(
        selection,
        invocation,
        catalog,
        media_catalog_key.as_deref(),
    )];
    candidates.extend(failover_routes.into_iter().map(|route| {
        account_route_candidate(
            route,
            invocation,
            catalog,
            media_catalog_key.as_deref(),
            selected_group_id,
            &selected_group_code,
            &selected_pricing_plan_code,
        )
    }));
    log_planned_candidates(invocation, &candidates, "account route");
    invocation.routing.route_plan = Some(InvocationRoutePlan::new(candidates));
    Ok(())
}

/// Catalog identity of the model carried by an API-resource media request.
///
/// Provider-native media routes (Gemini image/video, Kling, Vidu, Volcengine,
/// ElevenLabs audio/music) are account-routed, but their requests still carry a
/// model id that must be rewritten for the selected supplier. Resolve the
/// catalog key once; a provider-native preset key that is not a catalog model
/// is not authoritative (the name index is). Ambiguous matches are left
/// unresolved rather than guessed.
fn api_route_catalog_key<C>(catalog: &C, invocation: &Invocation) -> Option<String>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    if let Some(key) = invocation
        .resource
        .requested_model_catalog_key
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .filter(|key| catalog.find_model(key).is_some())
    {
        return Some(key.to_owned());
    }
    let requested_model = invocation
        .resource
        .requested_model
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())?;
    let keys = catalog.model_catalog_keys_by_name(requested_model);
    match keys.as_slice() {
        [key] => Some(key.clone()),
        [] => None,
        keys => {
            tracing::debug!(
                requested_model = %requested_model,
                candidates = ?keys,
                "media model id matches several catalog keys; leaving the provider model \
                 unresolved instead of guessing a vendor"
            );
            None
        }
    }
}

/// Supplier-facing model for an API-resource media candidate.
///
/// The account-routed surface does not carry a per-route `provider_model`
/// entitlement like model routes do, so the catalog identity plus the supplier
/// type is the authority: official vendors get the vendor-native id, relays the
/// qualified catalog key, and API-resource models absent from the catalog still
/// have a known vendor prefix removed by the shared parser.
fn api_route_provider_model(
    supplier_code: &str,
    supplier_type: Option<&str>,
    catalog_key: Option<&str>,
    requested_model: Option<&str>,
) -> Option<String> {
    // A resolved catalog identity is authoritative: official vendors get the
    // catalog-native id and relays the qualified key. Only a media model with
    // no catalog row (vendor-native ids such as `seedance-1.0`) falls through to
    // supplier-prefix stripping below.
    if let Some(catalog_key) = catalog_key {
        return crate::domain::resolve_provider_model_id(
            supplier_type,
            Some(catalog_key),
            requested_model,
            None,
        );
    }
    let relay = supplier_type.is_some_and(|kind| kind.trim().eq_ignore_ascii_case("relay"));
    let normalized_requested = requested_model
        .map(crate::domain::normalize_wire_model_id)
        .filter(|value| !value.is_empty());
    if !relay {
        if let Some(requested_model) = normalized_requested.as_deref() {
            if let Some((head, tail)) = requested_model.split_once('/') {
                let head = head.trim();
                let tail = tail.trim();
                let supplier_vendor = crate::domain::catalog_vendor_code(supplier_code);
                if !tail.is_empty()
                    && (head.eq_ignore_ascii_case(supplier_code.trim())
                        || head.eq_ignore_ascii_case(supplier_vendor))
                {
                    return Some(tail.to_owned());
                }
            }
        }
    }
    crate::domain::resolve_provider_model_id(
        supplier_type,
        None,
        normalized_requested.as_deref(),
        None,
    )
}

/// Debug-level summary of the planned route candidates (supplier/account/
/// region/endpoint). Credential references are logged as opaque refs; the
/// secret material itself never leaves the catalog.
fn log_planned_candidates(
    invocation: &Invocation,
    candidates: &[InvocationRouteCandidate],
    plan_kind: &str,
) {
    let summary = candidates
        .iter()
        .map(|candidate| {
            format!(
                "{}@{}:{}:{}",
                candidate.supplier_code,
                candidate.account_id,
                candidate.region_code,
                candidate.base_url.as_deref().unwrap_or("no-base-url")
            )
        })
        .collect::<Vec<_>>()
        .join(" -> ");
    tracing::debug!(
        stage = "route_planning",
        plan_kind,
        candidate_count = candidates.len(),
        route_key = %invocation.resource.route_key,
        api_code = %invocation.resource.api_code,
        requested_model = %invocation.resource.requested_model.as_deref().unwrap_or(""),
        request_id = %invocation.request.request_id,
        trace_id = %invocation.request.trace_id.as_deref().unwrap_or(""),
        candidates = %summary,
        "route planning succeeded"
    );
}

fn sticky_candidate<C>(
    catalog: &C,
    invocation: &Invocation,
    sticky_route: StickyRouteConstraint,
) -> InvocationRouteCandidate
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let account_route = matching_upstream_account_route(catalog, &sticky_route);
    let group = sticky_route
        .account_group_id
        .and_then(|group_id| catalog.find_upstream_account_group(group_id));
    let routing_organization_id = routing_organization_id_for_group(
        catalog,
        sticky_route
            .account_group_id
            .or(invocation.subject.account_group_id),
        invocation.subject.organization_id,
    );
    let supplier_type = catalog.supplier_type(
        &sticky_route.supplier_code,
        invocation.subject.tenant_id,
        routing_organization_id,
    );
    InvocationRouteCandidate {
        kind: InvocationRouteCandidateKind::Sticky,
        supplier_code: sticky_route.supplier_code.clone(),
        account_id: sticky_route.account_id,
        account_group_id: sticky_route
            .account_group_id
            .or(invocation.subject.account_group_id),
        account_group_code: group
            .as_ref()
            .map(|group| group.code.clone())
            .or_else(|| invocation.subject.account_group_code.clone()),
        pricing_plan_code: group
            .as_ref()
            .map(|group| group.pricing_plan_code.clone())
            .or_else(|| invocation.subject.pricing_plan_code.clone()),
        api_code: sticky_route
            .api_code
            .unwrap_or_else(|| invocation.resource.api_code.clone()),
        catalog_key: sticky_route.catalog_key,
        requested_model: invocation.resource.requested_model.clone(),
        provider_model: sticky_provider_model_fallback(
            sticky_route.provider_model.as_deref(),
            invocation,
        ),
        region_code: sticky_route
            .region_code
            .or_else(|| {
                account_route
                    .as_ref()
                    .map(|route| route.region_code.clone())
            })
            .unwrap_or_else(|| "global".to_owned()),
        credential_id: account_route.as_ref().and_then(|route| route.credential_id),
        credential_rotation: account_route
            .as_ref()
            .map(|route| route.credential_rotation.clone()),
        base_url: resolve_upstream_base_url(
            invocation.resource.capability,
            protocol_code_from_api_code(Some(invocation.resource.api_code.as_str())),
            catalog
                .account_base_url_config(sticky_route.account_id)
                .as_ref(),
            catalog.supplier_default_base_url(
                &sticky_route.supplier_code,
                invocation.subject.tenant_id,
                routing_organization_id,
            ),
            account_route
                .as_ref()
                .and_then(|route| route.base_url.clone()),
        ),
        secret_ref: account_route
            .as_ref()
            .and_then(|route| route.secret_ref.clone()),
        auth_profile: account_route
            .as_ref()
            .map(|route| route.auth_profile.clone())
            .unwrap_or_default(),
        timeout_ms: account_route.as_ref().and_then(|route| route.timeout_ms),
        retry_policy: account_route
            .as_ref()
            .and_then(|route| route.retry_policy.clone()),
        billing_mode: billing_mode_for(catalog, sticky_route.account_id),
        billing_enabled: catalog.account_billing_enabled(sticky_route.account_id),
        mock_enabled: catalog.account_mock_enabled(sticky_route.account_id),
        circuit_failure_threshold: catalog
            .circuit_breaker_failure_threshold(sticky_route.account_id),
        supplier_type,
    }
}

/// Whether two planned candidates address the same upstream target.
///
/// Sticky preference and general planning can resolve the same account and
/// credential; keeping both would dispatch the same request twice against one
/// account.
fn same_candidate_target(
    left: &InvocationRouteCandidate,
    right: &InvocationRouteCandidate,
) -> bool {
    left.supplier_code == right.supplier_code
        && left.account_id == right.account_id
        && left.credential_id == right.credential_id
        && left
            .region_code
            .trim()
            .eq_ignore_ascii_case(right.region_code.trim())
}

fn mapped_model_candidate<C>(
    catalog: &C,
    requested_model: &str,
    capability: RoutingCapability,
    mut selection: SelectedUpstreamModelRoute,
    tenant_id: i64,
    organization_id: i64,
) -> Result<InvocationRouteCandidate, InvocationError>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let route = &selection.route;
    let account_routes = catalog.shared_upstream_account_routes();
    let account_metadata = find_upstream_account_route_metadata(route, &account_routes);
    let vendor_code = catalog
        .find_model(&route.catalog_key)
        .map(|model| model.vendor_code)
        .unwrap_or_default();
    // 映射源候选：原始请求名优先（既有行为不变），其后补目录键与规范裸
    // 模型名，保证冒号/OpenRouter 格式请求也能命中按规范名配置的规则。
    // 分组上下文取入选组（selection），与 openai_runtime 路径同口径：
    // 多绑定 Key 的入选组可以不是主体默认组，用主体组会让按组配置的映射
    // 规则解析到错误的目标模型。供应商/端点上下文同样补齐（此前缺失，
    // 按供应商/端点绑定的映射规则在此路径永远不命中）。
    let account_mapping = crate::ports::resolve_model_mapping_with_aliases(
        catalog,
        requested_model,
        &route.catalog_key,
        &route.model,
        &ResolveModelMappingContext::new()
            .with_vendor_code(vendor_code.as_str())
            .with_account_id(route.account_id)
            .with_account_code(
                account_metadata
                    .as_ref()
                    .and_then(|route| route.account_code.as_deref())
                    .unwrap_or_default(),
            )
            .with_account_group_id(selection.group_id)
            .with_account_group_code(selection.group_code.as_str())
            .with_supplier(
                account_metadata
                    .as_ref()
                    .and_then(|route| route.supplier_id),
                account_metadata
                    .as_ref()
                    .map(|route| route.supplier_code.as_str()),
            )
            .with_endpoint(
                account_metadata
                    .as_ref()
                    .and_then(|route| route.endpoint_id),
                account_metadata
                    .as_ref()
                    .and_then(|route| route.endpoint_code.as_deref()),
            ),
    );
    let mut route = selection.route.clone();
    if let Some(target_key) = account_mapping
        .as_ref()
        .map(|rule| rule.effective_catalog_key().trim().to_owned())
        .filter(|key| !key.is_empty() && !key.eq_ignore_ascii_case(&route.catalog_key))
    {
        let mut mapped = catalog
            .list_model_upstream_routes(&target_key)
            .into_iter()
            .find(|candidate| {
                candidate.account_id == route.account_id
                    && candidate.supplier_code == route.supplier_code
            })
            .ok_or_else(|| {
                route_error(format!(
                    "upstream account {} has no mapped route for model {}",
                    route.account_id, target_key
                ))
            })?;
        if !has_text(mapped.base_url.as_deref()) {
            mapped.base_url = route.base_url.clone();
        }
        if !has_text(mapped.secret_ref.as_deref()) {
            mapped.secret_ref = route.secret_ref.clone();
        }
        if mapped.timeout_ms.is_none() {
            mapped.timeout_ms = route.timeout_ms;
        }
        if mapped.retry_policy.is_none() {
            mapped.retry_policy = route.retry_policy.clone();
        }
        selection.route = mapped.clone();
        route = mapped;
    }
    let route = &route;
    let catalog_key = route.catalog_key.clone();
    let model = route.model.clone();
    let provider_model = route.provider_model.clone();
    let supplier_default_base_url = catalog.supplier_default_base_url(
        &route.supplier_code,
        tenant_id,
        organization_id,
    );
    let account_config = catalog.account_base_url_config(route.account_id);
    // 克隆 api_code：其借用指向 selection.route，须在移动 selection 前解耦
    let api_code = route.api_code.clone();
    // Resolve the supplier business type before `selection` is moved: the route
    // borrows the selection, and the model addressing below depends on the type.
    let supplier_type = catalog.supplier_type(&route.supplier_code, tenant_id, organization_id);
    let resolved_provider_model = account_mapping
        .as_ref()
        .and_then(|rule| rule.effective_provider_model().map(str::to_owned))
        .or_else(|| {
            crate::domain::resolve_provider_model_id(
                supplier_type.as_deref(),
                Some(catalog_key.as_str()),
                Some(model.as_str()),
                Some(provider_model.as_str()),
            )
        })
        .unwrap_or_default();
    let mut candidate = model_candidate(
        selection,
        capability,
        supplier_default_base_url,
        api_code.as_deref(),
        account_config.as_ref(),
    );
    candidate.provider_model = Some(resolved_provider_model);
    candidate.supplier_type = supplier_type;
    candidate.billing_mode = billing_mode_for(catalog, candidate.account_id);
    candidate.billing_enabled = catalog.account_billing_enabled(candidate.account_id);
    candidate.mock_enabled = catalog.account_mock_enabled(candidate.account_id);
    candidate.circuit_failure_threshold =
        catalog.circuit_breaker_failure_threshold(candidate.account_id);
    Ok(candidate)
}

/// Finds the live account-route metadata for a selected model route.
fn find_upstream_account_route_metadata(
    model_route: &ModelUpstreamRoute,
    account_routes: &[UpstreamAccountRoute],
) -> Option<UpstreamAccountRoute> {
    let mut candidates = account_routes
        .iter()
        .filter(|route| {
            route.account_id == model_route.account_id
                && route.credential_id == model_route.credential_id
                && route.supplier_code == model_route.supplier_code
                && same_region(&route.region_code, &model_route.region_code)
        })
        .cloned()
        .collect::<Vec<_>>();
    candidates.sort_by_key(|route| {
        (
            route.credential_priority,
            std::cmp::Reverse(route.credential_weight),
            route.credential_id.unwrap_or(i64::MAX),
            route.region_code.clone(),
            route.supplier_code.clone(),
        )
    });
    candidates.into_iter().next()
}

/// 按请求资源能力与 LLM 协议判定最终调用 Base URL（详见
/// `application::upstream_base_url::resolve_upstream_base_url`）。
/// 优先级：账号配置 > 供应商配置 > 端点解析结果（`route_base_url` 已含
/// 端点 Base URL 与供应商默认 Base URL 兜底，见 rows.rs）。
fn model_candidate(
    selection: SelectedUpstreamModelRoute,
    capability: RoutingCapability,
    supplier_default_base_url: Option<String>,
    api_code: Option<&str>,
    account_config: Option<&AccountBaseUrlConfig>,
) -> InvocationRouteCandidate {
    let route = selection.route;
    InvocationRouteCandidate {
        kind: InvocationRouteCandidateKind::Model,
        supplier_code: route.supplier_code.clone(),
        account_id: route.account_id,
        account_group_id: Some(selection.group_id),
        account_group_code: Some(selection.group_code),
        pricing_plan_code: Some(selection.pricing_plan_code),
        api_code: route.api_code.clone().unwrap_or_default(),
        catalog_key: Some(route.catalog_key.clone()),
        requested_model: Some(route.model.clone()),
        provider_model: Some(route.provider_model.clone()),
        region_code: route.region_code.clone(),
        credential_id: route.credential_id,
        credential_rotation: Some(route.credential_rotation.clone()),
        base_url: resolve_upstream_base_url(
            capability,
            protocol_code_from_api_code(api_code),
            account_config,
            supplier_default_base_url,
            route.base_url.clone(),
        ),
        secret_ref: route.secret_ref.clone(),
        auth_profile: route.auth_profile.clone(),
        timeout_ms: route.timeout_ms,
        retry_policy: route.retry_policy.clone(),
        billing_mode: AccountBillingMode::default(),
        // Model routes are filled in by the caller, which has the catalog.
        billing_enabled: true,
        mock_enabled: false,
        circuit_failure_threshold: None,
        supplier_type: None,
    }
}

fn upstream_account_candidate<C>(
    selection: SelectedUpstreamAccountRoute,
    invocation: &Invocation,
    catalog: &C,
    media_catalog_key: Option<&str>,
) -> InvocationRouteCandidate
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let route = selection.route;
    let routing_organization_id = routing_organization_id_for_group(
        catalog,
        Some(selection.group_id),
        invocation.subject.organization_id,
    );
    let supplier_type = catalog.supplier_type(
        &route.supplier_code,
        invocation.subject.tenant_id,
        routing_organization_id,
    );
    InvocationRouteCandidate {
        kind: InvocationRouteCandidateKind::UpstreamAccount,
        supplier_code: route.supplier_code.clone(),
        account_id: route.account_id,
        account_group_id: Some(selection.group_id),
        account_group_code: Some(selection.group_code),
        pricing_plan_code: Some(selection.pricing_plan_code),
        api_code: invocation.resource.api_code.clone(),
        catalog_key: invocation.resource.requested_model_catalog_key.clone(),
        requested_model: invocation.resource.requested_model.clone(),
        provider_model: if media_catalog_key.is_some() {
            api_route_provider_model(
                &route.supplier_code,
                supplier_type.as_deref(),
                media_catalog_key,
                invocation.resource.requested_model.as_deref(),
            )
            .or_else(|| invocation.resource.provider_native_model.clone())
        } else {
            invocation.resource.provider_native_model.clone()
        },
        region_code: route.region_code.clone(),
        credential_id: route.credential_id,
        credential_rotation: Some(route.credential_rotation.clone()),
        base_url: resolve_upstream_base_url(
            invocation.resource.capability,
            protocol_code_from_api_code(Some(invocation.resource.api_code.as_str())),
            catalog.account_base_url_config(route.account_id).as_ref(),
            catalog.supplier_default_base_url(
                &route.supplier_code,
                invocation.subject.tenant_id,
                routing_organization_id,
            ),
            route.base_url.clone(),
        ),
        secret_ref: route.secret_ref.clone(),
        auth_profile: route.auth_profile.clone(),
        timeout_ms: route.timeout_ms,
        retry_policy: route.retry_policy.clone(),
        billing_mode: billing_mode_for(catalog, route.account_id),
        billing_enabled: catalog.account_billing_enabled(route.account_id),
        mock_enabled: catalog.account_mock_enabled(route.account_id),
        circuit_failure_threshold: catalog.circuit_breaker_failure_threshold(route.account_id),
        supplier_type,
    }
}

/// 故障转移候选：与 `upstream_account_candidate` 同构，用于无模型/账号路由
/// 路径的剩余账号。组身份取入选组（`selected_*`，与主候选同源），不取
/// invocation 主体组——主体组是凭据默认组，入选组可以是多绑定中靠后的组。
fn account_route_candidate<C>(
    route: UpstreamAccountRoute,
    invocation: &Invocation,
    catalog: &C,
    media_catalog_key: Option<&str>,
    selected_group_id: i64,
    selected_group_code: &str,
    selected_pricing_plan_code: &str,
) -> InvocationRouteCandidate
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let routing_organization_id = routing_organization_id_for_group(
        catalog,
        Some(selected_group_id),
        invocation.subject.organization_id,
    );
    let supplier_type = catalog.supplier_type(
        &route.supplier_code,
        invocation.subject.tenant_id,
        routing_organization_id,
    );
    InvocationRouteCandidate {
        kind: InvocationRouteCandidateKind::UpstreamAccount,
        supplier_code: route.supplier_code.clone(),
        account_id: route.account_id,
        account_group_id: Some(selected_group_id),
        account_group_code: Some(selected_group_code.to_owned()),
        pricing_plan_code: Some(selected_pricing_plan_code.to_owned()),
        api_code: invocation.resource.api_code.clone(),
        catalog_key: invocation.resource.requested_model_catalog_key.clone(),
        requested_model: invocation.resource.requested_model.clone(),
        provider_model: if media_catalog_key.is_some() {
            api_route_provider_model(
                &route.supplier_code,
                supplier_type.as_deref(),
                media_catalog_key,
                invocation.resource.requested_model.as_deref(),
            )
            .or_else(|| invocation.resource.provider_native_model.clone())
        } else {
            invocation.resource.provider_native_model.clone()
        },
        region_code: route.region_code.clone(),
        credential_id: route.credential_id,
        credential_rotation: Some(route.credential_rotation.clone()),
        base_url: resolve_upstream_base_url(
            invocation.resource.capability,
            protocol_code_from_api_code(Some(invocation.resource.api_code.as_str())),
            catalog.account_base_url_config(route.account_id).as_ref(),
            catalog.supplier_default_base_url(
                &route.supplier_code,
                invocation.subject.tenant_id,
                routing_organization_id,
            ),
            route.base_url.clone(),
        ),
        secret_ref: route.secret_ref.clone(),
        auth_profile: route.auth_profile.clone(),
        timeout_ms: route.timeout_ms,
        retry_policy: route.retry_policy.clone(),
        billing_mode: billing_mode_for(catalog, route.account_id),
        billing_enabled: catalog.account_billing_enabled(route.account_id),
        mock_enabled: catalog.account_mock_enabled(route.account_id),
        circuit_failure_threshold: catalog.circuit_breaker_failure_threshold(route.account_id),
        supplier_type,
    }
}

/// Resolves the organization scope that owns the selected routing group.
///
/// For the enterprise-subscription tenant-unified fallback this is the
/// tenant-global `0` scope, so tenant-owned supplier metadata, model access,
/// and base-URL configuration resolve against the group's own scope while the
/// invocation subject keeps the organization for billing and audit.
fn routing_organization_id_for_group<C>(
    catalog: &C,
    group_id: Option<i64>,
    fallback_organization_id: i64,
) -> i64
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    group_id
        .and_then(|group_id| catalog.find_upstream_account_group(group_id))
        .map(|group| group.organization_id)
        .unwrap_or(fallback_organization_id)
}

/// 从 catalog 读取账号计费模式；未配置/未知时回退默认（prepay 预扣）。
fn billing_mode_for<C>(catalog: &C, account_id: i64) -> AccountBillingMode
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    catalog
        .account_billing_mode(account_id)
        .map(|code| AccountBillingMode::from_code(&code))
        .unwrap_or_default()
}

fn authenticated_context(
    invocation: &Invocation,
) -> Result<AuthenticatedApiKeyContext, InvocationError> {
    let api_key_id = invocation
        .subject
        .api_key_id
        .ok_or_else(|| route_error("route planning requires api key context"))?;
    let group_id = invocation
        .subject
        .account_group_id
        .ok_or_else(|| route_error("route planning requires upstream account group context"))?;
    Ok(AuthenticatedApiKeyContext {
        api_key_id,
        tenant_id: invocation.subject.tenant_id,
        organization_id: invocation.subject.organization_id,
        user_id: invocation.subject.user_id,
        api_key_name_snapshot: invocation
            .subject
            .api_key_name_snapshot
            .clone()
            .unwrap_or_default(),
        group_id,
        group_code: invocation
            .subject
            .account_group_code
            .clone()
            .unwrap_or_default(),
        pricing_plan_code: invocation
            .subject
            .pricing_plan_code
            .clone()
            .unwrap_or_default(),
    })
}

fn resolve_mapped_catalog_key<C>(
    catalog: &C,
    invocation: &Invocation,
    requested_model: &str,
) -> Result<String, InvocationError>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let normalized = crate::domain::normalize_wire_model_id(requested_model);
    let mapping_source = if normalized.trim().is_empty() {
        requested_model.trim()
    } else {
        normalized.as_str()
    };
    let global_mapping =
        catalog.resolve_model_mapping(mapping_source, &ResolveModelMappingContext::new());
    let global_effective = global_mapping
        .as_ref()
        .map(|mapping| mapping.effective_catalog_key())
        .unwrap_or(mapping_source);
    let global_model = crate::application::resolve_catalog_model(catalog, global_effective)
        .or_else(|| crate::application::resolve_catalog_model(catalog, requested_model));
    let vendor_code = global_model
        .as_ref()
        .map(|model| model.vendor_code.as_str())
        .unwrap_or("");
    let vendor_mapping = if vendor_code.trim().is_empty() {
        None
    } else {
        catalog.resolve_model_mapping(
            mapping_source,
            &ResolveModelMappingContext::new().with_vendor_code(vendor_code),
        )
    };
    let mapped_effective = vendor_mapping
        .as_ref()
        .or(global_mapping.as_ref())
        .map(|mapping| mapping.effective_catalog_key());
    if let Some(effective) = mapped_effective {
        if let Some(mapped_model) = crate::application::resolve_catalog_model(catalog, effective) {
            return Ok(mapped_model.catalog_key);
        }
    }
    resolve_catalog_key(catalog, invocation, requested_model)
}

fn resolve_catalog_key<C>(
    catalog: &C,
    invocation: &Invocation,
    requested_model: &str,
) -> Result<String, InvocationError>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let preset_catalog_key = invocation
        .resource
        .requested_model_catalog_key
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty());
    // 目录级索引（快照加载时构建）按模型名 O(1) 解析，避免每个请求线性
    // 扫描全部模型。名称解析优先于 provider-native 预置 key
    // （`supplier/<model>`）：跨协议/映射模型（如 anthropic 协议请求
    // DeepSeek 目录中的模型）的预置 key 不在目录中，若短路会导致定价
    // 预检按不存在的 key 找价失败。
    let keys = catalog.model_catalog_keys_by_name(requested_model);
    match keys.as_slice() {
        [catalog_key] => return Ok(catalog_key.clone()),
        [] => {}
        resolved_keys => {
            if preset_catalog_key
                .is_some_and(|preset| resolved_keys.iter().any(|key| key == preset))
            {
                return Ok(preset_catalog_key.expect("preset checked above").to_owned());
            }
            return Err(route_error(format!(
                "model id is ambiguous for route planning: {requested_model}"
            )));
        }
    }
    if let Some(catalog_key) = preset_catalog_key {
        return Ok(catalog_key.to_owned());
    }
    Err(route_error(format!(
        "model is not available for route planning: {requested_model}; the model is not an \
         active/routable entry in the catalog (it may be retired or disabled) — request an \
         active catalog model"
    )))
}

fn matching_upstream_account_route<C>(
    catalog: &C,
    sticky_route: &StickyRouteConstraint,
) -> Option<UpstreamAccountRoute>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    catalog
        .shared_upstream_account_routes()
        .iter()
        .find(|route| {
            route.supplier_code == sticky_route.supplier_code
                && route.account_id == sticky_route.account_id
                && sticky_route
                    .region_code
                    .as_deref()
                    .map(|region| same_region(&route.region_code, region))
                    .unwrap_or(true)
        })
        .cloned()
}

/// Upstream supplier bound by the invocation's `ok-` API key. `None` means no
/// supplier binding; a malformed `ok-` prefix returns `i64::MAX` so it
/// authorizes no supplier.
fn ok_key_bound_upstream_id<C>(catalog: &C, invocation: &Invocation) -> Option<i64>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let api_key_id = invocation.subject.api_key_id?;
    catalog
        .find_api_key(api_key_id)
        .filter(|api_key| {
            api_key.tenant_id == invocation.subject.tenant_id
                && api_key.organization_id == invocation.subject.organization_id
                && api_key.user_id == invocation.subject.user_id
        })
        .and_then(|api_key| crate::domain::ok_api_key_bound_upstream_id(&api_key.key_prefix))
}

/// Validates a resolved sticky constraint before pinning the route plan.
///
/// A sticky binding may outlive its upstream account route: the admin can
/// remove the account from the bound group, disable it, mark it unhealthy,
/// or redeploy the pricing catalog so the bound route no longer resolves a
/// price. Pinning blindly would keep billing traffic on an account the group
/// no longer covers, or let an unpriced route reach dispatch and only fail
/// after the upstream call already happened, so the sticky target is
/// re-validated against the live catalog and the caller falls back to regular
/// route planning when invalid.
fn sticky_route_invalid_reason<C>(
    catalog: &C,
    invocation: &Invocation,
    sticky_route: &StickyRouteConstraint,
) -> Option<String>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let Some(account_route) = matching_upstream_account_route(catalog, sticky_route) else {
        return Some("sticky upstream account route not found".to_owned());
    };
    if let Some(upstream_id) = ok_key_bound_upstream_id(catalog, invocation) {
        if account_route.supplier_id != Some(upstream_id) {
            return Some(format!(
                "sticky upstream account supplier {} is not the upstream supplier {} bound to this api key",
                account_route.supplier_code, upstream_id
            ));
        }
    }
    if !account_route.is_account_healthy() {
        return Some("sticky upstream account is not healthy".to_owned());
    }
    if !crate::application::routing_policy::account_route_is_callable_for_routing(
        &account_route,
        catalog.account_mock_enabled(account_route.account_id),
    ) {
        return Some("sticky upstream account is not callable".to_owned());
    }
    if let Some(group_id) = sticky_route
        .account_group_id
        .or(invocation.subject.account_group_id)
    {
        let Some(group) = catalog.find_upstream_account_group(group_id) else {
            return Some("sticky upstream account group not found".to_owned());
        };
        let allow_tenant_unified = crate::domain::is_auth_token_session_organization_login(
            invocation.subject.api_key_id.unwrap_or_default(),
            invocation
                .subject
                .api_key_name_snapshot
                .as_deref()
                .unwrap_or_default(),
            invocation.subject.organization_id,
        );
        if !crate::domain::upstream_account_group_in_routing_scope(
            &group,
            invocation.subject.tenant_id,
            invocation.subject.organization_id,
            allow_tenant_unified,
        ) {
            return Some(
                "sticky upstream account group is outside the resolved tenant/organization scope"
                    .to_owned(),
            );
        }
        let routing_organization_id = group.organization_id;
        let group_code = group.code;
        let route_kind = RouteKind::of(&invocation.resource);
        let requested_model = invocation
            .resource
            .requested_model
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty());
        let catalog_key = sticky_route
            .catalog_key
            .clone()
            .or_else(|| invocation.resource.requested_model_catalog_key.clone())
            .or_else(|| {
                requested_model.and_then(|model| {
                    resolve_mapped_catalog_key(catalog, invocation, model).ok()
                })
            });
        let binding_matches = match route_kind {
            RouteKind::Model => {
                crate::application::routing_policy::account_route_binding_matches_model_request(
                    &account_route,
                    group_id,
                    catalog_key.as_deref().unwrap_or_default(),
                    &invocation.resource.api_code,
                    invocation.resource.capability,
                )
            }
            RouteKind::Api => {
                crate::application::routing_policy::account_route_binding_matches_api_request(
                    &account_route,
                    group_id,
                    &invocation.resource.api_code,
                    invocation.resource.capability,
                )
            }
        };
        if !binding_matches {
            return Some(
                "sticky upstream account binding no longer covers this account group and request"
                    .to_owned(),
            );
        }
        let entitlement_matches = match route_kind {
            RouteKind::Model => {
                crate::application::routing_policy::account_route_allows_model_entitlements(
                    &account_route,
                    group_id,
                    catalog_key.as_deref().unwrap_or_default(),
                    requested_model.unwrap_or_default(),
                    &invocation.resource.api_code,
                    invocation.resource.capability,
                )
            }
            RouteKind::Api => {
                crate::application::routing_policy::account_route_allows_api_entitlements(
                    &account_route,
                    group_id,
                    &invocation.resource.route_key,
                    &invocation.resource.api_code,
                    invocation.resource.capability,
                )
            }
        };
        if !entitlement_matches {
            return Some(
                "sticky upstream account is not entitled for this routing resource".to_owned(),
            );
        }
        // The group's model blacklist/whitelist also governs sticky routes:
        // a forbidden model invalidates the sticky route so the request falls
        // back to regular route planning, which rejects it with a
        // model-forbidden error.
        if let Some(requested_model) = requested_model {
            // 下面 vendor/spellings 只做一次，供分组声明、成员声明与供应商/账号黑名单共用。
            // 厂商与选路筛选同源解析：预置键不在目录时回退请求名/键前缀，
            // 否则厂商为 `None` 时黑名单永远不命中、sticky 会绕过分组门禁。
            let vendor_code =
                crate::application::upstream_route_selector::resolve_model_vendor_code(
                    catalog,
                    requested_model,
                    catalog_key.as_deref(),
                );
            // 黑白名单按全部拼写匹配：wire 格式请求名不得绕过黑名单或
            // 被白名单误拒。
            let spellings = crate::application::upstream_route_selector::model_access_spellings(
                catalog,
                requested_model,
                catalog_key.as_deref(),
            );
            if let Some(access) = catalog.account_group_model_access(group_id) {
                if let Some(rule) = crate::application::upstream_route_selector::model_access_forbidden_reason_for_spellings(
                    vendor_code.as_deref(),
                    &spellings,
                    &access,
                ) {
                    return Some(model_access_forbidden_message(
                        rule,
                        requested_model,
                        &group_code,
                    ));
                }
            }
            // 分组支持范围：声明外模型让 sticky 失效，回退常规规划后由
            // selector 返回明确的“该分组不提供此模型”错误。
            if let Some(message) =
                crate::application::upstream_route_selector::account_group_support_rejection(
                    catalog,
                    group_id,
                    &group_code,
                    requested_model,
                    catalog_key.as_deref(),
                )
            {
                return Some(message);
            }
            // 供应商/账号级黑白名单同样约束 sticky：命中即失效，回退后由
            // 过滤链挑一个未被禁止的账号。
            if !crate::application::upstream_route_selector::account_group_member_allows_model(
                catalog,
                group_id,
                account_route.account_id,
                vendor_code.as_deref(),
                &spellings,
            ) {
                return Some(format!(
                    "sticky upstream account {} is not allowed by account group member supported model list",
                    account_route.account_id
                ));
            }
            if let Some(access) = catalog.supplier_model_access(
                account_route.supplier_code.trim(),
                invocation.subject.tenant_id,
                routing_organization_id,
            ) {
                if model_access_forbidden_reason_lists(
                    vendor_code.as_deref(),
                    &spellings,
                    &access.blacklist,
                    &access.whitelist,
                )
                .is_some()
                {
                    return Some(format!(
                        "sticky upstream account is forbidden for model {requested_model} by upstream supplier {}",
                        account_route.supplier_code
                    ));
                }
            }
            if let Some(access) = catalog.account_model_access(account_route.account_id) {
                if model_access_forbidden_reason_lists(
                    vendor_code.as_deref(),
                    &spellings,
                    &access.blacklist,
                    &access.whitelist,
                )
                .is_some()
                {
                    return Some(format!(
                        "sticky upstream account {} is forbidden for model {requested_model}",
                        account_route.account_id
                    ));
                }
            }
        }
    }
    if let Some(reason) = sticky_route_unpriced_reason(catalog, invocation, sticky_route) {
        return Some(reason);
    }
    session_sticky_model_mismatch_reason(catalog, invocation, sticky_route)
}

/// Mirrors the model-path pricing gate (`ensure_route_is_priced`) for sticky
/// bindings. Regular route selection only dispatches model routes whose every
/// settled meter resolves a price; a sticky binding committed earlier must
/// pass the same gate, otherwise the pinned route reaches dispatch, the
/// upstream call succeeds, and pricing finalization fails the request
/// afterwards. Only model-type invocations are probed: model-less API
/// resource routes are not pricing-gated at selection time either.
fn sticky_route_unpriced_reason<C>(
    catalog: &C,
    invocation: &Invocation,
    sticky_route: &StickyRouteConstraint,
) -> Option<String>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let requested_model = invocation
        .resource
        .requested_model
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())?;
    let catalog_key = sticky_route
        .catalog_key
        .clone()
        .or_else(|| invocation.resource.requested_model_catalog_key.clone())
        .or_else(|| resolve_catalog_key(catalog, invocation, requested_model).ok())?;
    let account_route = matching_upstream_account_route(catalog, sticky_route)?;
    let region_code = sticky_route
        .region_code
        .clone()
        .or_else(|| Some(account_route.region_code.clone()))
        .unwrap_or_else(|| "global".to_owned());
    let billing_meter = invocation
        .billing
        .meter
        .clone()
        .unwrap_or(BillingMeter::LlmInputToken);
    let probe = RoutePricingProbe {
        catalog_key: catalog_key.as_str(),
        supplier_code: sticky_route.supplier_code.as_str(),
        account_id: sticky_route.account_id,
        region_code: region_code.as_str(),
        requested_model,
        api_code: invocation.resource.api_code.as_str(),
        tenant_id: invocation.subject.tenant_id,
        organization_id: invocation.subject.organization_id,
        api_key_id: invocation.subject.api_key_id.unwrap_or_default(),
        account_group_id: sticky_route
            .account_group_id
            .or(invocation.subject.account_group_id)
            .unwrap_or_default(),
        billing_meter: &billing_meter,
    };
    ensure_route_is_priced(catalog, &probe)
        .err()
        .map(|error| format!("sticky upstream route is not priced: {error}"))
}

/// 会话 sticky 绑定是按提交时的模型路由结果写入的 cache 亲和提示。客户端
/// 在同一会话中切换模型时，绑定账号/catalog 可能已无法服务当前请求模型，
/// 此时判定绑定失效：回退常规路由规划，成功后由 sticky_commit 以当前模型
/// 的账号重写会话绑定。
///
/// 注意必须用模型目录按请求模型重新解析 catalog key（`resolve_catalog_key`
/// 会直接返回 `apply_sticky_binding` 预先写入的绑定 catalog key，恒相等）。
fn session_sticky_model_mismatch_reason<C>(
    catalog: &C,
    invocation: &Invocation,
    sticky_route: &StickyRouteConstraint,
) -> Option<String>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    if sticky_route.sticky_scope.as_deref() != Some(STICKY_SCOPE_SESSION) {
        return None;
    }
    let requested_model = invocation.resource.requested_model.as_deref()?.trim();
    if requested_model.is_empty() {
        return None;
    }
    let binding_catalog_key = sticky_route.catalog_key.as_deref()?.trim();
    if binding_catalog_key.is_empty() {
        return None;
    }
    let normalized = crate::domain::normalize_wire_model_id(requested_model);
    let matches_request = requested_model.eq_ignore_ascii_case(binding_catalog_key)
        || normalized.eq_ignore_ascii_case(binding_catalog_key)
        || catalog
            .model_catalog_keys_by_name(requested_model)
            .iter()
            .any(|key| key.eq_ignore_ascii_case(binding_catalog_key))
        || catalog
            .model_catalog_keys_by_name(&normalized)
            .iter()
            .any(|key| key.eq_ignore_ascii_case(binding_catalog_key))
        || [
            crate::application::resolve_effective_catalog_model(catalog, requested_model),
            crate::application::resolve_effective_catalog_model(catalog, &normalized),
        ]
        .into_iter()
        .flatten()
        .any(|model| model.catalog_key.eq_ignore_ascii_case(binding_catalog_key));
    if matches_request {
        return None;
    }
    Some(format!(
        "session sticky binding was committed for a different model: binding catalog key \
         {binding_catalog_key} does not serve requested model {requested_model}"
    ))
}

fn same_region(left: &str, right: &str) -> bool {
    normalize_region(left).eq_ignore_ascii_case(&normalize_region(right))
}

fn sticky_provider_model_fallback(
    sticky_provider_model: Option<&str>,
    invocation: &Invocation,
) -> Option<String> {
    let trimmed = sticky_provider_model
        .map(str::trim)
        .filter(|v| !v.is_empty());
    if trimmed.is_some() {
        return trimmed.map(str::to_owned);
    }
    invocation
        .resource
        .provider_native_model
        .clone()
        .or_else(|| invocation.resource.requested_model.clone())
}

fn normalize_region(value: &str) -> String {
    let value = value.trim();
    if value.is_empty() {
        "global".to_owned()
    } else {
        value.to_owned()
    }
}

fn route_error(message: impl Into<String>) -> InvocationError {
    InvocationError::new(InvocationErrorKind::Routing, message)
}

#[cfg(test)]
mod tests {
    use super::session_sticky_model_mismatch_reason;
    use crate::application::invocation::{
        Invocation, InvocationBilling, InvocationRequest, InvocationResource, InvocationSubject,
        StickyRouteConstraint,
    };
    use crate::domain::{
        AiModel, AiRouteModelRequirement, BillingOwnerKind, ModelMappingBindingType,
        ModelMappingRule, RoutingCapability, resolve_provider_model_id,
    };
    use crate::infrastructure::InMemoryPricingCatalog;

    fn provider_model(catalog_key: &str, model: &str, provider_model: &str) -> String {
        resolve_provider_model_id(
            Some("official"),
            Some(catalog_key),
            Some(model),
            Some(provider_model),
        )
        .unwrap_or_default()
    }

    #[test]
    fn provider_model_derivation_strips_every_separator_spelling() {
        for provider_model_spelling in [
            "deepseek/deepseek-flash",
            "deepseek:deepseek-flash",
            "deepseek|deepseek-flash",
            "deepseek：deepseek-flash",
            "deepseek｜deepseek-flash",
        ] {
            assert_eq!(
                "deepseek-flash",
                provider_model(
                    "deepseek/deepseek-flash",
                    "deepseek-flash",
                    provider_model_spelling
                ),
                "provider model: {provider_model_spelling}"
            );
        }
    }

    #[test]
    fn media_route_provider_model_prefers_catalog_identity_and_strips_supplier_prefix() {
        // Catalog identity wins: official -> native, relay -> qualified.
        assert_eq!(
            Some("gpt-image-2".to_owned()),
            super::api_route_provider_model(
                "openai",
                None,
                Some("openai/gpt-image-2"),
                Some("openai/gpt-image-2"),
            )
        );
        assert_eq!(
            Some("openai/gpt-image-2".to_owned()),
            super::api_route_provider_model(
                "openrouter",
                Some("relay"),
                Some("openai/gpt-image-2"),
                Some("gpt-image-2"),
            )
        );
        // No catalog row: a supplier-owned vendor prefix is still stripped for
        // an official vendor (Seedance/Volcengine).
        assert_eq!(
            Some("seedance-1.0".to_owned()),
            super::api_route_provider_model(
                "volcengine",
                None,
                None,
                Some("volcengine/seedance-1.0"),
            )
        );
        // Dialect separators are normalized before the prefix check.
        assert_eq!(
            Some("seedance-1.0".to_owned()),
            super::api_route_provider_model(
                "volcengine",
                None,
                None,
                Some("volcengine:seedance-1.0"),
            )
        );
    }

    #[test]
    fn provider_model_derivation_keeps_deliberate_mappings() {
        // A provider model that is not a spelling of the catalog model is a
        // deliberate mapping (or a relay id) and must pass through untouched.
        assert_eq!(
            "deepseek-chat",
            provider_model("deepseek/deepseek-flash", "deepseek-flash", "deepseek-chat")
        );
        assert_eq!(
            "ft:gpt-4o-2024-08-13:org:abc",
            provider_model("openai/gpt-4o", "gpt-4o", "ft:gpt-4o-2024-08-13:org:abc")
        );
        // An empty provider model falls back to the catalog model, then to the
        // catalog key parsed as a wire id.
        assert_eq!(
            "deepseek-flash",
            provider_model("deepseek/deepseek-flash", "deepseek-flash", "")
        );
        assert_eq!(
            "deepseek-flash",
            provider_model("deepseek/deepseek-flash", "", "")
        );
    }

    #[test]
    fn session_sticky_accepts_wire_normalization_and_model_mapping() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_model(
            AiModel::new(
                "claude-opus-4-5",
                "Claude Opus 4.5",
                "anthropic",
                vec!["chat"],
            )
            .with_catalog_key("anthropic/claude-opus-4-5"),
        );
        catalog.add_model(
            AiModel::new("mapped-model", "Mapped Model", "openai", vec!["chat"])
                .with_catalog_key("openai/mapped-model"),
        );
        catalog.add_model_mapping(ModelMappingRule::new(
            1,
            ModelMappingBindingType::Global,
            "legacy-alias",
            "openai/mapped-model",
            10,
        ));

        let invocation_with = |model: &str| {
            Invocation::new(
                InvocationRequest::new(axum::http::Method::POST, "/v1/chat/completions"),
                InvocationSubject {
                    session_usage_attribution: None,
                    auth_type: crate::application::invocation::InvocationAuthType::GatewayApiKey,
                    api_key_id: Some(1),
                    api_key_name_snapshot: None,
                    tenant_id: 10,
                    organization_id: 20,
                    user_id: 30,
                    billing_organization_id: 0,
                    billing_owner: BillingOwnerKind::Personal,
                    account_group_id: Some(1),
                    account_group_code: Some("group-1".to_owned()),
                    pricing_plan_code: None,
                    roles: Vec::new(),
                    scopes: Vec::new(),
                },
                InvocationResource::model_call(
                    "openai/chat/completions",
                    "openai.chat_completions",
                    RoutingCapability::Chat,
                    AiRouteModelRequirement::Required,
                )
                .with_requested_model(model),
                InvocationBilling::free(),
            )
        };
        let session_sticky = |catalog_key: &str| StickyRouteConstraint {
            supplier_code: "openai".to_owned(),
            account_id: 1,
            account_group_id: Some(1),
            vendor_code: None,
            api_code: None,
            catalog_key: Some(catalog_key.to_owned()),
            provider_model: None,
            region_code: None,
            sticky_scope: Some(super::STICKY_SCOPE_SESSION.to_owned()),
        };

        let wire_alias = invocation_with("anthropic:claude-opus-4.5");
        assert_eq!(
            None,
            session_sticky_model_mismatch_reason(
                &catalog,
                &wire_alias,
                &session_sticky("anthropic/claude-opus-4-5"),
            )
        );

        let mapped = invocation_with("legacy-alias");
        assert_eq!(
            None,
            session_sticky_model_mismatch_reason(
                &catalog,
                &mapped,
                &session_sticky("openai/mapped-model"),
            )
        );
        assert!(
            session_sticky_model_mismatch_reason(
                &catalog,
                &mapped,
                &session_sticky("openai/other-model"),
            )
            .is_some(),
            "a binding committed for a different model must still invalidate the session sticky route"
        );
    }
}
