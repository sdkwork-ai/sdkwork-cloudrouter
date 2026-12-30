use axum::http::{HeaderName, HeaderValue, StatusCode};
use axum::response::Response;
use sdkwork_cloudrouter_http::ApiKeyIdentity;
use std::sync::Arc;

use crate::api::openai_error::openai_error;
use crate::application::{
    admit_team_service_credit, describe_base_url_missing, protocol_code_from_api_code,
    resolve_upstream_overrides, ApiKeyAuthenticator, ApiKeySecretHasher, AuthenticateApiKeyQuery,
    AuthenticatedApiKeyContext, SelectUpstreamModelRouteQuery, SelectedUpstreamModelRoute,
    TeamServiceCreditAdmission, TeamServiceCreditDenial, UpstreamRouteSelectionError,
    UpstreamRouteSelectionErrorKind, UpstreamRouteSelector,
};
use crate::domain::{
    has_text, normalize_wire_model_id, AiModel, BillingMeter, BillingOwnerKind, ModelMappingRule,
    ProviderAuthProfile, ProviderRetryPolicy, ResolveModelMappingContext, RoutingCapability,
};
use crate::ports::{
    GatewayBillingContext, PricingCatalog, TeamServiceCreditQuery, UpstreamAccountRouteCatalog,
};

pub(crate) type OpenAiRouteError = Box<Response>;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ResolvedOpenAiUpstreamRoute {
    pub catalog_key: String,
    pub group_id: i64,
    pub group_code: String,
    pub pricing_plan_code: String,
    pub supplier_code: String,
    pub region_code: String,
    pub account_id: i64,
    pub provider_model: String,
    pub provider_base_url: Option<String>,
    pub provider_secret_ref: Option<String>,
    pub provider_auth_profile: ProviderAuthProfile,
    pub provider_timeout_ms: Option<u64>,
    pub provider_retry_policy: Option<ProviderRetryPolicy>,
    /// Whether the selected upstream account participates in billing / Token
    /// Bank deductions (`ai_upstream_account.billing_enabled`). False means the
    /// relay records the usage fact with zero customer charge and zero debit.
    pub billing_enabled: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ResolvedOpenAiUpstreamRoutePlan {
    pub catalog_key: String,
    pub routes: Vec<ResolvedOpenAiUpstreamRoute>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum OpenAiRuntimeFailureStrategy {
    #[default]
    Failover,
    FailClosed,
}

impl OpenAiRuntimeFailureStrategy {
    pub fn should_try_next_route(self, is_last_route: bool) -> bool {
        matches!(self, Self::Failover) && !is_last_route
    }
}

#[derive(Clone, Default)]
pub struct OpenAiRuntimeRouteConfig {
    pub default_retry_policy: ProviderRetryPolicy,
    pub failure_strategy: OpenAiRuntimeFailureStrategy,
    /// Optional tenant runtime region settings store (REGION_SPEC §9 step 2).
    /// When present, route planning prefetches the tenant's configured region
    /// and prefers it over the deployment region default.
    pub region_settings_store:
        Option<Arc<dyn crate::ports::RuntimeRegionSettingsStore + Send + Sync>>,
    /// Optional 计费主体解析器（团队计费）。`None` 保持个人主体既有行为。
    pub billing_subject_resolver: Option<Arc<dyn crate::ports::BillingSubjectResolver>>,
    /// Account-owned team Credits availability used by the OpenAI relay channel.
    pub team_service_credit_store:
        Option<Arc<dyn crate::ports::GatewayBillingStore + Send + Sync>>,
}

impl OpenAiRuntimeRouteConfig {
    pub fn new(
        default_retry_policy: ProviderRetryPolicy,
        failure_strategy: OpenAiRuntimeFailureStrategy,
    ) -> Self {
        Self {
            default_retry_policy,
            failure_strategy,
            region_settings_store: None,
            billing_subject_resolver: None,
            team_service_credit_store: None,
        }
    }

    pub fn with_region_settings_store(
        mut self,
        region_settings_store: Option<
            Arc<dyn crate::ports::RuntimeRegionSettingsStore + Send + Sync>,
        >,
    ) -> Self {
        self.region_settings_store = region_settings_store;
        self
    }

    pub fn with_billing_subject_resolver(
        mut self,
        billing_subject_resolver: Option<Arc<dyn crate::ports::BillingSubjectResolver>>,
    ) -> Self {
        self.billing_subject_resolver = billing_subject_resolver;
        self
    }

    pub fn with_team_service_credit_store(
        mut self,
        team_service_credit_store: Option<
            Arc<dyn crate::ports::GatewayBillingStore + Send + Sync>,
        >,
    ) -> Self {
        self.team_service_credit_store = team_service_credit_store;
        self
    }
}

pub(super) fn authenticate_api_key<C>(
    catalog: &C,
    api_key_hasher: &(dyn ApiKeySecretHasher + Send + Sync),
    identity: &ApiKeyIdentity,
) -> Result<AuthenticatedApiKeyContext, OpenAiRouteError>
where
    C: PricingCatalog,
{
    let Some(credential_secret) = identity.credential_secret() else {
        return Err(Box::new(openai_error(
            StatusCode::UNAUTHORIZED,
            "invalid_api_key",
            "invalid_request_error",
            "missing api key credential",
        )));
    };
    let authenticator = ApiKeyAuthenticator::new(catalog, api_key_hasher);
    let context = authenticator
        .authenticate(AuthenticateApiKeyQuery { credential_secret })
        .map_err(|_| {
            Box::new(openai_error(
                StatusCode::UNAUTHORIZED,
                "invalid_api_key",
                "invalid_request_error",
                "api key credential is invalid",
            ))
        })?;
    crate::api::validate_api_key_context_scope(catalog, &context).map_err(|message| {
        Box::new(openai_error(
            StatusCode::FORBIDDEN,
            "invalid_api_key_scope",
            "invalid_request_error",
            message,
        ))
    })?;
    Ok(context)
}

/// 鉴权成功后解析计费主体（团队计费）。
///
/// - `MembershipRequired`：key 绑定组织但用户已不是成员 → 显式 403。
/// - `TeamSeatRequired`：组织团队流量缺少有效的商业会员团队席位 → 显式 403。
/// - `TeamSeatUnavailable`：席位解析器缺失/不可用 → 组织流量 fail-closed 503。
/// - `Transient`：未绑定组织的流量维持既有个人降级；显式绑定组织的流量
///   属于团队/组织流量，无法验证时 fail-closed 503。
/// - 组合未注入解析器：保持个人主体既有行为。
pub(super) async fn resolve_billing_subject_or_personal(
    resolver: Option<&Arc<dyn crate::ports::BillingSubjectResolver>>,
    team_service_credit_store: Option<
        &Arc<dyn crate::ports::GatewayBillingStore + Send + Sync>,
    >,
    context: &AuthenticatedApiKeyContext,
) -> Result<crate::ports::ResolvedBillingSubject, OpenAiRouteError> {
    let mut resolved = resolve_billing_subject_without_credit_gate(resolver, context).await?;
    apply_team_service_credit_for_route(
        team_service_credit_store,
        context,
        &mut resolved,
        true,
    )
    .await?;
    Ok(resolved)
}

/// Resolves the billing subject and validates seat admission without evaluating
/// the team Credits gate. Relay handlers use this before route selection and
/// call [`apply_team_service_credit_for_route`] once the route's account
/// billing participation is known.
pub(super) async fn resolve_billing_subject_without_credit_gate(
    resolver: Option<&Arc<dyn crate::ports::BillingSubjectResolver>>,
    context: &AuthenticatedApiKeyContext,
) -> Result<crate::ports::ResolvedBillingSubject, OpenAiRouteError> {
    let Some(resolver) = resolver else {
        return Ok(crate::ports::ResolvedBillingSubject::personal());
    };
    match resolver.resolve(context).await {
        Ok(resolved) => {
            if resolved.kind == BillingOwnerKind::Organization
                && resolved.team_seat_admission.is_none()
            {
                // Defense in depth: seat admission must succeed before the
                // team credit gate is allowed to consider Credits.
                return Err(Box::new(openai_error(
                    StatusCode::FORBIDDEN,
                    "team_seat_required",
                    "permission_error",
                    format!(
                        "organization {} team traffic requires an active commercial membership team seat",
                        resolved.organization_id
                    ),
                )));
            }
            Ok(resolved)
        }
        Err(crate::ports::BillingSubjectError::MembershipRequired { organization_id }) => {
            Err(Box::new(openai_error(
                StatusCode::FORBIDDEN,
                "billing_subject_membership_required",
                "invalid_request_error",
                format!(
                    "api key is bound to organization {organization_id} but the user is no longer an active member"
                ),
            )))
        }
        Err(crate::ports::BillingSubjectError::TeamSeatRequired {
            organization_id,
            reason_code,
        }) => Err(Box::new(openai_error(
            StatusCode::FORBIDDEN,
            "team_seat_required",
            "permission_error",
            format!(
                "organization {organization_id} team traffic requires an active commercial membership team seat ({reason_code})"
            ),
        ))),
        Err(crate::ports::BillingSubjectError::TeamSeatUnavailable {
            organization_id,
            message,
        }) => {
            tracing::warn!(
                error = %message,
                organization_id,
                "membership team seat admission unavailable; failing closed for organization traffic"
            );
            Err(Box::new(openai_error(
                StatusCode::SERVICE_UNAVAILABLE,
                "team_seat_unavailable",
                "server_error",
                "organization team seat admission is temporarily unavailable",
            )))
        }
        Err(crate::ports::BillingSubjectError::Transient(message)) => {
            if context.organization_id != 0 {
                tracing::warn!(
                    error = %message,
                    tenant_id = context.tenant_id,
                    user_id = context.user_id,
                    organization_id = context.organization_id,
                    "billing subject resolution failed for organization team traffic; failing closed"
                );
                return Err(Box::new(openai_error(
                    StatusCode::SERVICE_UNAVAILABLE,
                    "team_seat_unavailable",
                    "server_error",
                    "organization team seat admission is temporarily unavailable",
                )));
            }
            tracing::warn!(
                error = %message,
                tenant_id = context.tenant_id,
                user_id = context.user_id,
                "billing subject resolution failed; falling back to personal billing"
            );
            Ok(crate::ports::ResolvedBillingSubject::personal())
        }
    }
}

/// Applies the team usable-Credits / BYOK gate after route selection.
///
/// `route_billing_enabled` is true when at least one planned route can still
/// charge Token Bank; it is false only when every planned account opted out of
/// billing (`billing_enabled = false`), in which case the seat was already
/// admitted and no Credits need to be reserved. A BYOK-exempt account policy
/// marks the resolved subject so the relay usage fact carries zero charge.
pub(super) async fn apply_team_service_credit_for_route(
    team_service_credit_store: Option<
        &Arc<dyn crate::ports::GatewayBillingStore + Send + Sync>,
    >,
    context: &AuthenticatedApiKeyContext,
    resolved: &mut crate::ports::ResolvedBillingSubject,
    route_billing_enabled: bool,
) -> Result<(), OpenAiRouteError> {
    if resolved.kind != BillingOwnerKind::Organization {
        return Ok(());
    }
    let organization_id = resolved.organization_id;
    if resolved.team_seat_admission.is_none() {
        return Err(Box::new(openai_error(
            StatusCode::FORBIDDEN,
            "team_seat_required",
            "permission_error",
            format!(
                "organization {organization_id} team traffic requires an active commercial membership team seat"
            ),
        )));
    }
    if !route_billing_enabled {
        return Ok(());
    }
    let credit_admission = admit_team_service_credit(
        team_service_credit_store,
        TeamServiceCreditQuery {
            tenant_id: context.tenant_id,
            organization_id,
        },
        GatewayBillingContext {
            tenant_id: context.tenant_id,
            organization_id,
            user_id: context.user_id,
            api_key_id: Some(context.api_key_id),
            // The account policy resolver does not key on a request id; the
            // relay handler has not generated its invocation request id yet.
            request_id: String::new(),
            pricing_plan_code: context.pricing_plan_code.clone(),
            billing_owner: BillingOwnerKind::Organization,
        },
    )
    .await;
    match credit_admission {
        Ok(TeamServiceCreditAdmission::CreditsAvailable) => Ok(()),
        Ok(TeamServiceCreditAdmission::ByokExempt) => {
            // Server-owned account billing policy BYOK: the seat was admitted
            // above, no Credits are required, and the relay usage recorder must
            // not produce a customer charge.
            resolved.byok_exempt = true;
            Ok(())
        }
        Err(denial) => Err(Box::new(team_service_credit_openai_error(denial))),
    }
}

fn team_service_credit_openai_error(denial: TeamServiceCreditDenial) -> Response {
    match denial {
        TeamServiceCreditDenial::Required { organization_id } => openai_error(
            StatusCode::FORBIDDEN,
            "team_credits_required",
            "permission_error",
            format!(
                "organization {organization_id} team traffic requires usable Credits; no usable unreserved Token Bank Credits remain for this billing period"
            ),
        ),
        TeamServiceCreditDenial::Unavailable {
            organization_id,
            message,
        } => {
            tracing::warn!(
                error = %message,
                organization_id,
                "team credit availability unavailable; failing closed for organization traffic"
            );
            openai_error(
                StatusCode::SERVICE_UNAVAILABLE,
                "team_credits_unavailable",
                "server_error",
                "organization team credit availability is temporarily unavailable",
            )
        }
    }
}

pub(super) fn find_catalog_model<C>(catalog: &C, model: &str) -> Result<AiModel, OpenAiRouteError>
where
    C: PricingCatalog,
{
    let model = model.trim();
    if let Some(catalog_model) = catalog.find_model(model) {
        return Ok(catalog_model);
    }

    let mut first_match = None;
    let mut second_catalog_key = None;
    catalog.visit_models(None, &mut |candidate| {
        if candidate.model != model {
            return true;
        }
        if first_match.is_none() {
            first_match = Some(candidate.clone());
            return true;
        }
        second_catalog_key = Some(candidate.catalog_key.clone());
        false
    });
    match (first_match, second_catalog_key) {
        (Some(model), None) => Ok(model),
        (Some(first), Some(second_catalog_key)) => Err(Box::new(openai_error(
            StatusCode::BAD_REQUEST,
            "ambiguous_model",
            "invalid_request_error",
            format!(
                "model id is ambiguous: {}. Use a catalog key such as {} or {}",
                model, first.catalog_key, second_catalog_key
            ),
        ))),
        // 精确未命中：接受 OpenRouter/冒号等 wire 格式（`anthropic:claude-
        // opus-4.5` → `anthropic/claude-opus-4-5`），与路由期解析同一容错
        // 语义。多值命中按歧义拒绝，路由不猜。
        (None, _) => {
            let alias_keys = crate::ports::resolve_model_alias_catalog_keys(catalog, model);
            match alias_keys.as_slice() {
                [catalog_key] => catalog
                    .find_model(catalog_key)
                    .ok_or_else(|| model_not_found(model)),
                [] => Err(model_not_found(model)),
                keys => Err(Box::new(openai_error(
                    StatusCode::BAD_REQUEST,
                    "ambiguous_model",
                    "invalid_request_error",
                    format!(
                        "model id is ambiguous: {model}. Use a catalog key such as {} or {}",
                        keys[0], keys[1]
                    ),
                ))),
            }
        }
    }
}

fn model_not_found(model: &str) -> OpenAiRouteError {
    Box::new(openai_error(
        StatusCode::NOT_FOUND,
        "model_not_found",
        "invalid_request_error",
        format!("model is not available: {model}"),
    ))
}

pub(super) fn ensure_model_capability(
    model: &AiModel,
    accepted_capabilities: &[&str],
    capability_label: &str,
) -> Result<(), OpenAiRouteError> {
    let supported = model.capabilities.iter().any(|capability| {
        let normalized = capability.trim().to_ascii_lowercase();
        accepted_capabilities
            .iter()
            .any(|accepted| normalized == *accepted)
    });
    if supported {
        return Ok(());
    }
    Err(Box::new(openai_error(
        StatusCode::BAD_REQUEST,
        "model_capability_not_supported",
        "invalid_request_error",
        format!("model does not support {capability_label}: {}", model.model),
    )))
}

#[allow(dead_code)]
pub(super) fn resolve_openai_upstream_route<C>(
    catalog: &C,
    context: &AuthenticatedApiKeyContext,
    model: &str,
    accepted_capabilities: &[&str],
    capability_label: &str,
    capability: RoutingCapability,
    billing_meter: BillingMeter,
) -> Result<ResolvedOpenAiUpstreamRoute, OpenAiRouteError>
where
    C: UpstreamAccountRouteCatalog,
{
    Ok(resolve_openai_upstream_route_plan(
        catalog,
        context,
        model,
        accepted_capabilities,
        capability_label,
        capability,
        billing_meter,
        None,
    )?
    .first_route()
    .ok_or_else(|| {
        openai_error(
            StatusCode::INTERNAL_SERVER_ERROR,
            "route_plan_empty",
            "internal_error",
            "resolved route plan contains no routes",
        )
    })?)
}

pub(crate) fn resolve_openai_upstream_route_plan<C>(
    catalog: &C,
    context: &AuthenticatedApiKeyContext,
    model: &str,
    accepted_capabilities: &[&str],
    capability_label: &str,
    capability: RoutingCapability,
    billing_meter: BillingMeter,
    tenant_region_code: Option<&str>,
) -> Result<ResolvedOpenAiUpstreamRoutePlan, OpenAiRouteError>
where
    C: UpstreamAccountRouteCatalog,
{
    // 入口分隔符归一化：全角/半角冒号改写为 `/`（`anthropic:claude-opus-
    // 4.5` → `anthropic/claude-opus-4.5`）。规范拼写的 id 原样通过，既有
    // 行为不变；变体后缀（`:free` 等）保留给后续层处理。映射、目录检索、
    // 路由选择与下游映射统一使用归一化拼写。
    let model = normalize_wire_model_id(model);
    let global_mapping = catalog.resolve_model_mapping(&model, &ResolveModelMappingContext::new());
    let global_effective_model = global_mapping
        .as_ref()
        .map(ModelMappingRule::effective_catalog_key)
        .unwrap_or(model.as_str());
    let global_catalog_model = find_catalog_model(catalog, global_effective_model)?;
    let vendor_mapping = catalog.resolve_model_mapping(
        &model,
        &ResolveModelMappingContext::new()
            .with_vendor_code(global_catalog_model.vendor_code.as_str()),
    );
    let effective_model = vendor_mapping
        .as_ref()
        .or(global_mapping.as_ref())
        .map(ModelMappingRule::effective_catalog_key)
        .unwrap_or(global_effective_model);
    let catalog_model = if effective_model == global_catalog_model.catalog_key
        || effective_model == global_catalog_model.model
    {
        global_catalog_model
    } else {
        find_catalog_model(catalog, effective_model)?
    };
    ensure_model_capability(&catalog_model, accepted_capabilities, capability_label)?;
    let model_catalog_key = catalog_model.catalog_key.as_str();
    let routing_catalog_key = route_scope_catalog_key(effective_model, model_catalog_key);
    // 两段式路由：先按 `vendor/model`（或映射后的目录键）路由；该身份无法
    // 成路由时，按同一请求的裸模型 ID 再试一次（见
    // `select_model_route_plan_with_fallback`）。选中后必须用实际命中的
    // catalog key 重新取目录模型，否则供应商标识、能力与出站模型会继续
    // 引用第一段身份。
    let selection = UpstreamRouteSelector::new(catalog)
        .select_model_route_plan_with_fallback(SelectUpstreamModelRouteQuery { preferred_group_id: None,
            context: context.clone(),
            catalog_key: routing_catalog_key.clone(),
            requested_model: model.to_owned(),
            api_code: openai_api_code(capability_label).to_owned(),
            capability,
            billing_meter,
            pricing_required: true,
        })
        .map_err(upstream_route_selection_error)?;
    let routing_catalog_key = selection.catalog_key;
    let selected_primary_catalog_key = routing_catalog_key == catalog_model.catalog_key;
    let catalog_model = if selected_primary_catalog_key {
        catalog_model
    } else {
        find_catalog_model(catalog, &routing_catalog_key)?
    };
    ensure_model_capability(&catalog_model, accepted_capabilities, capability_label)?;
    let account_routes = catalog.shared_upstream_account_routes();
    let routes = selection
        .plan
        .routes
        .into_iter()
        .map(|selection| {
            resolve_model_route(
                catalog,
                context,
                &model,
                catalog_model.vendor_code.as_str(),
                routing_catalog_key.as_str(),
                selection,
                &account_routes,
                tenant_region_code,
            )
        })
        .collect::<Result<Vec<_>, _>>()?;
    if routes.is_empty() {
        return Err(upstream_route_selection_error(
            UpstreamRouteSelectionError::upstream_route_unavailable(format!(
                "upstream route is not available for configured upstream account route: route plan is empty for model {}",
                routing_catalog_key
            )),
        ));
    }
    Ok(ResolvedOpenAiUpstreamRoutePlan {
        catalog_key: routing_catalog_key,
        routes,
    })
}

fn route_scope_catalog_key(requested_model: &str, model_catalog_key: &str) -> String {
    if requested_model.trim() == model_catalog_key.trim() {
        requested_model.trim().to_owned()
    } else {
        model_catalog_key.to_owned()
    }
}

fn openai_api_code(capability_label: &str) -> &'static str {
    match capability_label {
        "responses" | "response" => "openai.responses",
        "embeddings" | "embedding" => "openai.embeddings",
        _ => "openai.chat_completions",
    }
}

fn resolve_model_route(
    catalog: &(impl UpstreamAccountRouteCatalog + ?Sized),
    context: &AuthenticatedApiKeyContext,
    requested_model: &str,
    vendor_code: &str,
    catalog_key: &str,
    selection: SelectedUpstreamModelRoute,
    account_routes: &[crate::domain::UpstreamAccountRoute],
    tenant_region_code: Option<&str>,
) -> Result<ResolvedOpenAiUpstreamRoute, OpenAiRouteError> {
    let model_route = selection.route;
    let account_metadata =
        find_selected_upstream_account_route_metadata(&model_route, account_routes);
    if account_metadata
        .as_ref()
        .map(|route| route.supplier_code.as_str())
        .is_some_and(|supplier_code| supplier_code != model_route.supplier_code)
    {
        return Err(upstream_route_selection_error(
            UpstreamRouteSelectionError::upstream_route_unavailable(format!(
                "upstream route is not available for configured upstream account route: selected upstream account {} supplier mismatch for model {}",
                model_route.account_id, catalog_key
            )),
        ));
    }

    // 映射源候选：归一化请求名优先，其后补目录键与规范裸模型名，保证
    // wire 格式请求也能命中按规范名配置的账号级映射规则。
    let account_mapping = crate::ports::resolve_model_mapping_with_aliases(
        catalog,
        requested_model,
        catalog_key,
        &model_route.model,
        &ResolveModelMappingContext::new()
            .with_vendor_code(vendor_code)
            .with_account_id(model_route.account_id)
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
    let model_route = match account_mapping.as_ref() {
        Some(rule) if rule.effective_catalog_key() != model_route.catalog_key => catalog
            .list_model_upstream_routes(rule.effective_catalog_key())
            .into_iter()
            .find(|candidate| {
                candidate.account_id == model_route.account_id
                    && candidate.supplier_code == model_route.supplier_code
            })
            .map(|candidate| apply_selected_route_account(candidate, &model_route))
            .ok_or_else(|| {
                upstream_route_selection_error(UpstreamRouteSelectionError::upstream_route_unavailable(
                    format!(
                        "upstream route is not available for configured upstream account route: upstream account {} has no mapped route for model {}",
                        model_route.account_id,
                        rule.effective_catalog_key()
                    ),
                ))
            })?,
        _ => model_route,
    };
    if account_metadata
        .as_ref()
        .map(|route| route.supplier_code.as_str())
        .is_some_and(|supplier_code| supplier_code != model_route.supplier_code)
    {
        return Err(upstream_route_selection_error(
            UpstreamRouteSelectionError::upstream_route_unavailable(format!(
                "upstream route is not available for configured upstream account route: selected upstream account {} supplier mismatch for model {}",
                model_route.account_id, model_route.catalog_key
            )),
        ));
    }

    let routing_organization_id = catalog
        .find_upstream_account_group(selection.group_id)
        .map(|group| group.organization_id)
        .unwrap_or(context.organization_id);
    let supplier_type = catalog.supplier_type(
        &model_route.supplier_code,
        context.tenant_id,
        routing_organization_id,
    );
    let provider_model = account_mapping
        .as_ref()
        .and_then(|rule| rule.effective_provider_model().map(str::to_owned))
        .or_else(|| {
            crate::domain::resolve_provider_model_id(
                supplier_type.as_deref(),
                Some(model_route.catalog_key.as_str()),
                Some(model_route.model.as_str()),
                Some(model_route.provider_model.as_str()),
            )
        })
        .unwrap_or_default();
    let region_code = resolved_deployment_region_code(
        &model_route.region_code,
        account_metadata.as_ref(),
        tenant_region_code,
    );
    // 账号级 Base URL 覆盖优先（账号配置 > 供应商配置 > 端点解析结果），
    // 与 route_planning 的解析链保持一致（见 application::upstream_base_url）。
    // 账号接入区分官方/中转站：账号未配置则采用供应商配置；供应商也未配置则报具体 base_url 错误。
    let account_config = account_metadata
        .as_ref()
        .map(|route| route.account_id)
        .and_then(|account_id| catalog.account_base_url_config(account_id));
    let supplier_default_base_url = catalog.supplier_default_base_url(
        &model_route.supplier_code,
        context.tenant_id,
        routing_organization_id,
    );
    let protocol = protocol_code_from_api_code(model_route.api_code.as_deref());
    let provider_base_url = resolve_upstream_overrides(
        protocol,
        account_config.as_ref(),
        supplier_default_base_url.as_deref(),
    )
    .or_else(|| model_route.base_url.clone());
    if !has_text(provider_base_url.as_deref()) {
        let message = describe_base_url_missing(
            model_route.account_id,
            &model_route.supplier_code,
            Some(vendor_code),
            catalog_key,
            account_config.as_ref(),
            supplier_default_base_url.as_deref(),
            model_route.base_url.as_deref(),
            protocol,
        );
        return Err(Box::new(openai_error(
            StatusCode::BAD_REQUEST,
            "provider_base_url_unconfigured",
            "invalid_request_error",
            message,
        )));
    }
    if !has_text(model_route.secret_ref.as_deref()) {
        return Err(upstream_route_selection_error(
            UpstreamRouteSelectionError::upstream_route_unavailable(format!(
                "upstream route is not available for configured upstream account route: selected upstream account {} is missing a credential for model {}",
                model_route.account_id, model_route.catalog_key
            )),
        ));
    }

    Ok(ResolvedOpenAiUpstreamRoute {
        catalog_key: model_route.catalog_key,
        group_id: selection.group_id,
        group_code: selection.group_code,
        pricing_plan_code: selection.pricing_plan_code,
        supplier_code: model_route.supplier_code,
        region_code,
        account_id: model_route.account_id,
        provider_model,
        provider_base_url,
        provider_secret_ref: model_route.secret_ref,
        provider_auth_profile: model_route.auth_profile,
        provider_timeout_ms: model_route.timeout_ms,
        provider_retry_policy: model_route.retry_policy,
        billing_enabled: catalog.account_billing_enabled(model_route.account_id),
    })
}

fn find_selected_upstream_account_route_metadata(
    model_route: &crate::domain::ModelUpstreamRoute,
    account_routes: &[crate::domain::UpstreamAccountRoute],
) -> Option<crate::domain::UpstreamAccountRoute> {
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

    if has_text(model_route.base_url.as_deref()) || has_text(model_route.secret_ref.as_deref()) {
        if let Some(route) = candidates.iter().find(|route| {
            same_optional_text(route.base_url.as_deref(), model_route.base_url.as_deref())
                && same_optional_text(
                    route.secret_ref.as_deref(),
                    model_route.secret_ref.as_deref(),
                )
        }) {
            return Some(route.clone());
        }
    }

    candidates.into_iter().next()
}

fn apply_selected_route_account(
    mut model_route: crate::domain::ModelUpstreamRoute,
    selected_route: &crate::domain::ModelUpstreamRoute,
) -> crate::domain::ModelUpstreamRoute {
    model_route.region_code = selected_route.region_code.clone();
    model_route.credential_id = selected_route.credential_id;
    model_route.credential_rotation = selected_route.credential_rotation.clone();
    model_route.credential_priority = selected_route.credential_priority;
    model_route.credential_weight = selected_route.credential_weight;
    model_route.base_url = selected_route.base_url.clone();
    model_route.secret_ref = selected_route.secret_ref.clone();
    model_route.auth_profile = selected_route.auth_profile.clone();
    model_route.timeout_ms = selected_route.timeout_ms;
    model_route.retry_policy = selected_route.retry_policy.clone();
    model_route
}

fn same_optional_text(left: Option<&str>, right: Option<&str>) -> bool {
    match (left, right) {
        (Some(left), Some(right)) => left.trim() == right.trim(),
        (None, None) => true,
        _ => false,
    }
}

fn same_region(left: &str, right: &str) -> bool {
    normalize_region_code(left).eq_ignore_ascii_case(&normalize_region_code(right))
}

fn normalize_region_code(value: &str) -> String {
    let value = value.trim();
    if value.is_empty() {
        "global".to_owned()
    } else {
        value.to_owned()
    }
}

/// REGION_SPEC §9 resolution order: explicit model route region → tenant
/// runtime region settings → account route region → deployment region
/// (SDKWORK_CLOUDROUTER_ROUTER_REGION_CODE) → global default. The resolved
/// code is validated against the active region registry; codes outside the
/// registry fall back to global with a diagnostic.
fn resolved_deployment_region_code(
    model_route_region: &str,
    account_metadata: Option<&crate::domain::UpstreamAccountRoute>,
    tenant_region_code: Option<&str>,
) -> String {
    let model_route_region = model_route_region.trim();
    if !model_route_region.is_empty() {
        return active_region_or_global(model_route_region);
    }
    let tenant_region = tenant_region_code.unwrap_or_default().trim();
    if !tenant_region.is_empty() {
        return active_region_or_global(tenant_region);
    }
    let account_route_region = account_metadata
        .map(|route| route.region_code.as_str())
        .unwrap_or_default()
        .trim();
    if !account_route_region.is_empty() {
        return active_region_or_global(account_route_region);
    }
    match sdkwork_cloudrouter_config::resolve_region_code() {
        Ok(deployment_region) if !deployment_region.is_empty() => {
            active_region_or_global(&deployment_region)
        }
        _ => "global".to_owned(),
    }
}

fn active_region_or_global(region: &str) -> String {
    if sdkwork_cloudrouter_config::is_active_region_code(region) {
        region.to_owned()
    } else {
        tracing::warn!(
            region_code = region,
            "resolved region is not an active REGION_SPEC registry code; falling back to global"
        );
        "global".to_owned()
    }
}

impl ResolvedOpenAiUpstreamRoutePlan {
    pub fn first_route(&self) -> Option<ResolvedOpenAiUpstreamRoute> {
        self.routes.first().cloned()
    }
}

pub(super) fn route_http_status_is_retryable(
    route: &ResolvedOpenAiUpstreamRoute,
    default_retry_policy: &ProviderRetryPolicy,
    status_code: u16,
) -> bool {
    route
        .provider_retry_policy
        .as_ref()
        .unwrap_or(default_retry_policy)
        .is_retryable_status(status_code)
}

pub(super) fn provider_relay_attempt_retry_policy(
    route: &ResolvedOpenAiUpstreamRoute,
    _failure_strategy: OpenAiRuntimeFailureStrategy,
    route_count: usize,
) -> Option<ProviderRetryPolicy> {
    if route_count > 1 {
        return Some(ProviderRetryPolicy {
            max_attempts: 1,
            retryable_status_codes: Vec::new(),
            backoff_ms: 0,
        });
    }
    route.provider_retry_policy.clone()
}

fn upstream_route_selection_error(error: UpstreamRouteSelectionError) -> OpenAiRouteError {
    let message = error.to_string();
    let stage = crate::application::classify_route_selection_failure(&message);
    tracing::warn!(
        call_chain_stage = "openai_runtime",
        operation_id = "createChatCompletion",
        route = "/v1/chat/completions",
        stage = stage.code(),
        kind = ?error.kind(),
        error = %message,
        "openai runtime mapped route selection failure to http error"
    );
    let mut response = match error.kind() {
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable => openai_error(
            StatusCode::SERVICE_UNAVAILABLE,
            if message.contains("upstream route snapshot is empty") {
                "upstream_route_snapshot_empty"
            } else {
                "upstream_route_not_available"
            },
            "server_error",
            message.as_str(),
        ),
        UpstreamRouteSelectionErrorKind::PricingUnavailable => openai_error(
            StatusCode::BAD_REQUEST,
            "pricing_unavailable",
            "invalid_request_error",
            message.as_str(),
        ),
        UpstreamRouteSelectionErrorKind::ModelForbidden => openai_error(
            StatusCode::FORBIDDEN,
            "model_forbidden",
            "invalid_request_error",
            message.as_str(),
        ),
    };
    attach_route_selection_debug_headers(&mut response, stage.code(), &message);
    Box::new(response)
}

/// Attaches `x-sdkwork-route-stage` and `x-sdkwork-route-reason` to the
/// generated error response so a gateway that remaps the OpenAI body to a
/// generic `50301` ProblemDetail (which drops the selector reason) can still
/// surface the exact cause to operators debugging "账号池网关暂不可用".
///
/// The reason header value is scrubbed to visible ASCII and length-capped so
/// a provider-echoed value cannot leak credentials or exceed header limits.
fn attach_route_selection_debug_headers(response: &mut Response, stage: &str, message: &str) {
    const HEADER_NAME: &str = "x-sdkwork-route-reason";
    let header_name = HeaderName::from_static(HEADER_NAME);
    if let Ok(value) = HeaderValue::from_str(stage) {
        response
            .headers_mut()
            .insert("x-sdkwork-route-stage", value);
    }
    if let Ok(value) = HeaderValue::from_str(&sanitize_reason_header(message)) {
        response.headers_mut().insert(header_name, value);
    }
}

fn sanitize_reason_header(message: &str) -> String {
    const MAX_HEADER_BYTES: usize = 2000;
    let sanitized: String = message
        .chars()
        .map(|c| if c.is_ascii_control() { ' ' } else { c })
        .collect::<String>()
        .trim()
        .chars()
        .take(MAX_HEADER_BYTES)
        .collect();
    sanitized
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;

    use axum::http::StatusCode;

    use super::{
        apply_team_service_credit_for_route, resolve_billing_subject_or_personal,
        resolve_billing_subject_without_credit_gate,
    };
    use crate::application::AuthenticatedApiKeyContext;
    use crate::domain::{BillingOwnerKind, DomainError};
    use crate::ports::{
        BillingSubjectFuture, BillingSubjectResolver, BillingSubjectSource, CustomerChargeMode,
        GatewayBillingAmount, GatewayBillingContext, GatewayBillingFuture, GatewayBillingStore,
        RechargeSettingsModel, ResolvedBillingSubject, TeamSeatAdmission,
    };
    use sdkwork_contract_service::{BillingPolicyParams, ChargeMode};

    const TENANT_ID: i64 = 100_001;
    const ORGANIZATION_ID: i64 = 3001;
    const USER_ID: i64 = 42;
    const API_KEY_ID: i64 = 100;

    fn context() -> AuthenticatedApiKeyContext {
        AuthenticatedApiKeyContext {
            tenant_id: TENANT_ID,
            organization_id: 0,
            user_id: USER_ID,
            api_key_id: API_KEY_ID,
            api_key_name_snapshot: "Team key".to_owned(),
            group_id: 200,
            group_code: "standard-group".to_owned(),
            pricing_plan_code: "standard".to_owned(),
        }
    }

    fn team_subject(with_seat: bool) -> ResolvedBillingSubject {
        let mut resolved = ResolvedBillingSubject::team(
            ORGANIZATION_ID,
            Some("Team".to_owned()),
            BillingSubjectSource::KeyBound,
        );
        if with_seat {
            resolved = resolved.with_team_seat_admission(TeamSeatAdmission {
                subscription_id: "subscription-1".to_owned(),
                seat_assignment_id: "seat-1".to_owned(),
                seat_no: 1,
                subscription_status: "active".to_owned(),
                organization_member_id: Some("org-member-1".to_owned()),
            });
        }
        resolved
    }

    struct FixedSubjectResolver {
        subject: Result<ResolvedBillingSubject, crate::ports::BillingSubjectError>,
    }

    impl BillingSubjectResolver for FixedSubjectResolver {
        fn resolve<'a>(
            &'a self,
            _context: &'a AuthenticatedApiKeyContext,
        ) -> BillingSubjectFuture<'a> {
            let subject = self.subject.clone();
            Box::pin(async move { subject })
        }
    }

    struct RelayCreditStore {
        usable_points: i64,
        usable_calls: AtomicUsize,
        policy_calls: AtomicUsize,
        policy: ChargeMode,
    }

    impl RelayCreditStore {
        fn new(policy: ChargeMode) -> Self {
            Self {
                usable_points: 0,
                usable_calls: AtomicUsize::new(0),
                policy_calls: AtomicUsize::new(0),
                policy,
            }
        }
    }

    impl GatewayBillingStore for RelayCreditStore {
        fn customer_charge_mode<'a>(
            &'a self,
            _context: GatewayBillingContext,
        ) -> GatewayBillingFuture<'a, CustomerChargeMode> {
            Box::pin(async { Ok(CustomerChargeMode::PrepaidAdjustment) })
        }

        fn load_cash_to_points_settings<'a>(
            &'a self,
            _context: GatewayBillingContext,
        ) -> GatewayBillingFuture<'a, RechargeSettingsModel> {
            Box::pin(async {
                Ok(RechargeSettingsModel {
                    base_currency_code: "CNY".to_owned(),
                    base_points_per_cny: "1".to_owned(),
                    currency_to_cny_rates: BTreeMap::new(),
                })
            })
        }

        fn precharge_hold<'a>(
            &'a self,
            _context: GatewayBillingContext,
            _amount: GatewayBillingAmount,
        ) -> GatewayBillingFuture<'a, String> {
            Box::pin(async { Err(DomainError::new("unexpected precharge hold")) })
        }

        fn settle_hold<'a>(
            &'a self,
            _context: GatewayBillingContext,
            _hold_id: String,
            _actual: GatewayBillingAmount,
        ) -> GatewayBillingFuture<'a, ()> {
            Box::pin(async { Err(DomainError::new("unexpected settle hold")) })
        }

        fn release_hold<'a>(
            &'a self,
            _context: GatewayBillingContext,
            _hold_id: String,
        ) -> GatewayBillingFuture<'a, ()> {
            Box::pin(async { Err(DomainError::new("unexpected release hold")) })
        }

        fn precharge<'a>(
            &'a self,
            _context: GatewayBillingContext,
            _amount: GatewayBillingAmount,
        ) -> GatewayBillingFuture<'a, ()> {
            Box::pin(async { Err(DomainError::new("unexpected precharge")) })
        }

        fn refund<'a>(
            &'a self,
            _context: GatewayBillingContext,
            _reserved: GatewayBillingAmount,
        ) -> GatewayBillingFuture<'a, ()> {
            Box::pin(async { Err(DomainError::new("unexpected refund")) })
        }

        fn charge_postpaid<'a>(
            &'a self,
            _context: GatewayBillingContext,
            _actual: GatewayBillingAmount,
        ) -> GatewayBillingFuture<'a, ()> {
            Box::pin(async { Err(DomainError::new("unexpected postpaid charge")) })
        }

        fn billing_policy<'a>(
            &'a self,
            _context: GatewayBillingContext,
        ) -> GatewayBillingFuture<'a, BillingPolicyParams> {
            self.policy_calls.fetch_add(1, Ordering::SeqCst);
            let charge_mode = self.policy;
            Box::pin(async move {
                Ok(BillingPolicyParams {
                    charge_mode,
                    ..BillingPolicyParams::default()
                })
            })
        }

        fn team_service_credit_usable_points<'a>(
            &'a self,
            _query: crate::ports::TeamServiceCreditQuery,
        ) -> GatewayBillingFuture<'a, i64> {
            self.usable_calls.fetch_add(1, Ordering::SeqCst);
            let usable = self.usable_points;
            Box::pin(async move { Ok(usable) })
        }
    }

    #[tokio::test]
    async fn relay_account_byok_policy_with_zero_credits_and_valid_seat_is_admitted() {
        let resolver: Arc<dyn BillingSubjectResolver> =
            Arc::new(FixedSubjectResolver {
                subject: Ok(team_subject(true)),
            });
        let store = Arc::new(RelayCreditStore::new(ChargeMode::Byok));
        let store_port: Arc<dyn GatewayBillingStore + Send + Sync> = store.clone();
        let resolved = resolve_billing_subject_or_personal(
            Some(&resolver),
            Some(&store_port),
            &context(),
        )
        .await
        .expect("BYOK with a valid membership seat must pass the relay credit gate");
        assert_eq!(BillingOwnerKind::Organization, resolved.kind);
        assert!(resolved.byok_exempt);
        assert_eq!(1, store.policy_calls.load(Ordering::SeqCst));
        assert_eq!(0, store.usable_calls.load(Ordering::SeqCst));
    }

    #[tokio::test]
    async fn relay_non_billing_route_skips_credits_gate_with_valid_seat() {
        let resolver: Arc<dyn BillingSubjectResolver> =
            Arc::new(FixedSubjectResolver {
                subject: Ok(team_subject(true)),
            });
        let store = Arc::new(RelayCreditStore::new(ChargeMode::PrepaidBalance));
        let store_port: Arc<dyn GatewayBillingStore + Send + Sync> = store.clone();
        let mut resolved = resolve_billing_subject_without_credit_gate(
            Some(&resolver),
            &context(),
        )
        .await
        .expect("valid membership seat resolves before route selection");
        apply_team_service_credit_for_route(
            Some(&store_port),
            &context(),
            &mut resolved,
            false,
        )
        .await
        .expect("a non-billing route must not require usable Credits");
        assert_eq!(BillingOwnerKind::Organization, resolved.kind);
        assert!(!resolved.byok_exempt);
        assert_eq!(0, store.policy_calls.load(Ordering::SeqCst));
        assert_eq!(0, store.usable_calls.load(Ordering::SeqCst));
    }

    #[tokio::test]
    async fn relay_ordinary_billable_with_zero_credits_is_denied_before_dispatch() {
        for policy in [
            ChargeMode::PrepaidBalance,
            ChargeMode::CreditLine,
            ChargeMode::PostpaidInvoice,
        ] {
            let resolver: Arc<dyn BillingSubjectResolver> =
                Arc::new(FixedSubjectResolver {
                    subject: Ok(team_subject(true)),
                });
            let store = Arc::new(RelayCreditStore::new(policy));
            let store_port: Arc<dyn GatewayBillingStore + Send + Sync> = store.clone();
            let error = resolve_billing_subject_or_personal(
                Some(&resolver),
                Some(&store_port),
                &context(),
            )
            .await
            .expect_err("ordinary billable team traffic must fail closed at zero Credits");
            assert_eq!(StatusCode::FORBIDDEN, error.status(), "{policy:?}");
            assert_eq!(1, store.usable_calls.load(Ordering::SeqCst), "{policy:?}");
        }
    }

    #[tokio::test]
    async fn relay_byok_without_a_membership_seat_is_denied_before_policy_or_credits() {
        let resolver: Arc<dyn BillingSubjectResolver> =
            Arc::new(FixedSubjectResolver {
                subject: Ok(team_subject(false)),
            });
        let store = Arc::new(RelayCreditStore::new(ChargeMode::Byok));
        let store_port: Arc<dyn GatewayBillingStore + Send + Sync> = store.clone();
        let error = resolve_billing_subject_or_personal(
            Some(&resolver),
            Some(&store_port),
            &context(),
        )
        .await
        .expect_err("BYOK must never waive the membership seat");
        assert_eq!(StatusCode::FORBIDDEN, error.status());
        assert_eq!(0, store.policy_calls.load(Ordering::SeqCst));
        assert_eq!(0, store.usable_calls.load(Ordering::SeqCst));
    }

    #[tokio::test]
    async fn relay_personal_traffic_is_unaffected_by_the_team_byok_gate() {
        let resolver: Arc<dyn BillingSubjectResolver> =
            Arc::new(FixedSubjectResolver {
                subject: Ok(ResolvedBillingSubject::personal()),
            });
        let store = Arc::new(RelayCreditStore::new(ChargeMode::Byok));
        let store_port: Arc<dyn GatewayBillingStore + Send + Sync> = store.clone();
        let resolved = resolve_billing_subject_or_personal(
            Some(&resolver),
            Some(&store_port),
            &context(),
        )
        .await
        .expect("personal traffic stays on the existing path");
        assert_eq!(BillingOwnerKind::Personal, resolved.kind);
        assert!(!resolved.byok_exempt);
        assert_eq!(0, store.policy_calls.load(Ordering::SeqCst));
        assert_eq!(0, store.usable_calls.load(Ordering::SeqCst));
    }
}
