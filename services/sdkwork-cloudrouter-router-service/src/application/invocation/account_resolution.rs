use std::sync::Arc;

use sdkwork_utils_rust::is_blank;

use super::{
    apply_account_billing_waiver, apply_pricing_identity, mock_enabled_for_dispatch,
    resolve_pricing_identity, routing_filter_context, DispatchMode, FilterRejectionKind,
    Invocation, InvocationAccount, InvocationError, InvocationErrorKind, InvocationFuture,
    InvocationInterceptor, InvocationRouteCandidate, InvocationRouteCandidateKind,
    InvocationSurface, MockVendorDispatch, RoutingFilterChain,
};
use crate::ports::UpstreamAccountRouteCatalog;

#[derive(Clone)]
pub struct AccountResolutionInterceptor<C>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    catalog: Arc<C>,
}

impl<C> AccountResolutionInterceptor<C>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    pub fn new(catalog: Arc<C>) -> Self {
        Self { catalog }
    }
}

impl<C> InvocationInterceptor for AccountResolutionInterceptor<C>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    fn name(&self) -> &str {
        "account_resolution"
    }

    fn before<'a>(&'a self, invocation: &'a mut Invocation) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            if invocation.dispatch.mode == DispatchMode::SyntheticLocalResponse {
                return Ok(());
            }
            let Some(plan) = invocation.routing.route_plan.as_mut() else {
                return Ok(());
            };
            // 路由过滤链：候选 → 最终账号（模型黑白名单/健康/可调用性统一门禁，
            // 模型路由与账号路由（含 provider-native）走同一套过滤）。
            // 请求未带模型名但目录键已解析出模型时，以目录键的模型段作筛选
            // 模型：与选路筛选（`select_account_route`）同口径兜底，避免
            // ModelAccessFilter 因 requested_model 缺失整体跳过门禁。
            let screening_model = invocation
                .resource
                .requested_model
                .as_deref()
                .map(str::trim)
                .filter(|value| !value.is_empty())
                .map(str::to_owned)
                .or_else(|| {
                    invocation
                        .resource
                        .requested_model_catalog_key
                        .as_deref()
                        .and_then(|key| crate::domain::parse_model_catalog_identity(key.trim()))
                        .map(|identity| identity.model_id())
                        .filter(|model| !model.trim().is_empty())
                });
            let routing_organization_id = plan
                .candidates
                .first()
                .and_then(|candidate| candidate.account_group_id)
                .and_then(|group_id| self.catalog.find_upstream_account_group(group_id))
                .map(|group| group.organization_id)
                .unwrap_or(invocation.subject.organization_id);
            let ctx = routing_filter_context(
                self.catalog.as_ref(),
                invocation.subject.tenant_id,
                routing_organization_id,
                screening_model.as_deref(),
                invocation.resource.requested_model_catalog_key.as_deref(),
            );
            let selected = RoutingFilterChain::new()
                .select_account(&ctx, plan.candidates.clone())
                .map_err(|rejection| match rejection.kind {
                    FilterRejectionKind::ModelForbidden => {
                        InvocationError::new(InvocationErrorKind::ModelForbidden, rejection.message)
                    }
                    FilterRejectionKind::RouteUnavailable => account_error(rejection.message),
                })?;
            // 最终账号 + 故障转移序列回写 plan：dispatch 的重试/故障转移继续使用
            // 剩余候选，避免账号解析与调度各自独立选择造成不一致。
            plan.candidates = std::iter::once(selected.account.clone())
                .chain(selected.failover_candidates)
                .collect();
            plan.selected_index = 0;
            let candidate = &selected.account;
            validate_callable_candidate(candidate)?;

            invocation.account = Some(InvocationAccount {
                supplier_code: candidate.supplier_code.clone(),
                account_id: candidate.account_id,
                region_code: candidate.region_code.clone(),
                credential_id: candidate.credential_id,
                credential_rotation: candidate.credential_rotation.clone(),
                base_url: candidate.base_url.clone(),
                secret_ref: candidate.secret_ref.clone(),
                auth_profile: candidate.auth_profile.clone(),
                timeout_ms: candidate.timeout_ms,
                retry_policy: candidate.retry_policy.clone(),
                provider_model: candidate.provider_model.clone(),
                // 计费模式由路由规划时从账号配置解析并携带到候选。
                billing_mode: candidate.billing_mode,
                account_group_id: candidate.account_group_id,
                account_group_code: candidate.account_group_code.clone(),
                pricing_plan_code: candidate.pricing_plan_code.clone(),
            });
            apply_account_billing_waiver(invocation, candidate.billing_enabled);
            invocation.dispatch.mock =
                mock_enabled_for_dispatch(candidate.mock_enabled).then(|| MockVendorDispatch {
                    supplier_code: candidate.supplier_code.clone(),
                    account_id: candidate.account_id,
                });
            let previous_catalog_key =
                invocation.resource.requested_model_catalog_key.clone();
            if invocation.resource.surface == InvocationSurface::ProviderNative {
                if let Some(model) = invocation
                    .resource
                    .requested_model
                    .as_deref()
                    .filter(|value| !is_blank(Some(value)))
                {
                    // A relay is not a catalog vendor: prefixing its supplier
                    // code would turn a real catalog key into a synthetic
                    // `relay/vendor/model` identity that has no price or model
                    // row (for example an Anthropic Messages request routed to
                    // the Ant Digital relay became
                    // `antdigital/anthropic/claude-opus-4-5`). Model-routed
                    // candidates already carry the authoritative catalog key;
                    // keep it for a relay, and keep the official
                    // `vendor/model` projection for an official vendor.
                    let relay_catalog_key = candidate
                        .supplier_type
                        .as_deref()
                        .is_some_and(|kind| kind.trim().eq_ignore_ascii_case("relay"))
                        .then(|| match candidate.kind {
                            InvocationRouteCandidateKind::Model
                            | InvocationRouteCandidateKind::Sticky => candidate.catalog_key.clone(),
                            InvocationRouteCandidateKind::UpstreamAccount => None,
                        })
                        .flatten();
                    invocation.resource.requested_model_catalog_key =
                        relay_catalog_key.or_else(|| {
                            Some(canonical_provider_catalog_key(
                                &candidate.supplier_code,
                                model,
                            ))
                        });
                } else if let Some(catalog_key) = candidate.catalog_key.as_ref() {
                    invocation.resource.requested_model_catalog_key = Some(catalog_key.clone());
                }
            } else if let Some(catalog_key) = candidate.catalog_key.as_ref() {
                invocation.resource.requested_model_catalog_key = Some(catalog_key.clone());
            }
            // `catalog_key` is a real catalog identity for model/sticky
            // candidates, but a synthetic `supplier/model` key for API-resource
            // (provider-native/media) candidates. Only the real key may
            // upgrade a relay's native model id to the qualified catalog key.
            let provider_catalog_key = match candidate.kind {
                InvocationRouteCandidateKind::Model | InvocationRouteCandidateKind::Sticky => {
                    candidate.catalog_key.as_deref()
                }
                InvocationRouteCandidateKind::UpstreamAccount => None,
            };
            if let Some(provider_model) = crate::domain::resolve_provider_model_id(
                candidate.supplier_type.as_deref(),
                provider_catalog_key,
                candidate.requested_model.as_deref(),
                candidate.provider_model.as_deref(),
            ) {
                invocation.resource.provider_native_model = Some(provider_model);
            }
            // Account-scoped model mappings and fallback candidates can resolve
            // a different catalog model than the one the planning framework
            // stamped before account selection. Rebase pricing identity onto
            // the resolved catalog key so preflight, settlement, and usage
            // extraction keep one authority for this dispatch.
            if invocation.resource.requested_model_catalog_key != previous_catalog_key {
                let identity = resolve_pricing_identity(self.catalog.as_ref(), invocation);
                apply_pricing_identity(invocation, &identity);
            }
            Ok(())
        })
    }
}

fn canonical_provider_catalog_key(supplier_code: &str, model: &str) -> String {
    let supplier_code = supplier_code.trim();
    let model = model.trim();
    let model_provider = model
        .split('/')
        .map(str::trim)
        .find(|part| !is_blank(Some(part)));
    if model_provider == Some(supplier_code) {
        model.to_owned()
    } else {
        format!("{supplier_code}/{model}")
    }
}

fn validate_callable_candidate(
    candidate: &InvocationRouteCandidate,
) -> Result<(), InvocationError> {
    if is_blank(Some(candidate.supplier_code.as_str())) {
        return Err(account_error(
            "resolved route candidate is missing provider code",
        ));
    }
    if candidate.account_id <= 0 {
        return Err(account_error(
            "resolved route candidate is missing upstream account id",
        ));
    }
    // A mock account is answered inside the gateway: it needs neither a vendor
    // host nor a credential, only a healthy route (already enforced upstream).
    // Outside development/test environments the mock marker is ignored
    // entirely, so a stray/admin-set `mock_enabled` on a production-like
    // install fails closed here instead of fabricating (and billing) a
    // synthetic response.
    if candidate.mock_enabled {
        if mock_enabled_for_dispatch(true) {
            return Ok(());
        }
        return Err(account_error(format!(
            "mock account {}:{} is not callable outside development/test environments",
            candidate.supplier_code, candidate.account_id
        )));
    }
    if is_blank(candidate.base_url.as_deref()) {
        return Err(account_error(format!(
            "resolved route candidate {}:{} is missing base URL",
            candidate.supplier_code, candidate.account_id
        )));
    }
    if is_blank(candidate.secret_ref.as_deref())
        && candidate.auth_profile.default_headers.is_empty()
    {
        return Err(account_error(format!(
            "resolved route candidate {}:{} is missing secret ref",
            candidate.supplier_code, candidate.account_id
        )));
    }
    Ok(())
}

fn account_error(message: impl Into<String>) -> InvocationError {
    InvocationError::new(InvocationErrorKind::Routing, message)
}
