use super::invocation::{context_tier_code, single_catalog_tier_code};
use crate::application::{
    upstream_account_route_planner::plan_upstream_account_routes, AuthenticatedApiKeyContext,
    PriceResolution, PriceResolutionStatus, PriceService,
};
use chrono::Utc;
use std::cmp::Reverse;
use std::collections::BTreeMap;
use std::fmt::{Display, Formatter};

use crate::domain::{
    has_text, model_route_identities, normalize_wire_model_id, parse_model_catalog_identity,
    provider_native_model_id, BillingMeter, DecimalValue, DomainError, DomainResult,
    GatewayApiKeyAccountGroupBinding, ModelUpstreamRoute, PriceSide, PricingDimensionContext,
    ResourceDefinition, RouteCandidate, RoutingCapability, UpstreamAccountGroup,
    UpstreamAccountGroupBinding, UpstreamAccountRoute, UpstreamAccountRoutingStrategy,
};
use crate::ports::{
    AccountGroupModelAccess, UpstreamAccountRouteCatalog, UpstreamRouteGateDiagnosis,
    VideoPricingTierDecision,
};

#[derive(Debug, Clone, Default)]
struct UpstreamAccountGroupBindings {
    selected_account_group_id: Option<i64>,
    by_account: BTreeMap<i64, Vec<UpstreamAccountGroupBinding>>,
}

impl UpstreamAccountGroupBindings {
    fn contains_account(&self, account_id: i64) -> bool {
        self.by_account.contains_key(&account_id)
    }

    fn best_binding_for_group(
        &self,
        account_group_id: i64,
    ) -> Option<&UpstreamAccountGroupBinding> {
        self.by_account
            .values()
            .flatten()
            .filter(|binding| binding.account_group_id == account_group_id)
            .min_by_key(|binding| (binding.priority, Reverse(binding.weight)))
    }

    fn matched_account_count(&self) -> usize {
        self.by_account.len()
    }
}

pub struct UpstreamRouteSelector<'a, C: UpstreamAccountRouteCatalog> {
    catalog: &'a C,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SelectUpstreamModelRouteQuery {
    pub context: AuthenticatedApiKeyContext,
    pub catalog_key: String,
    pub requested_model: String,
    pub api_code: String,
    pub capability: RoutingCapability,
    pub billing_meter: BillingMeter,
    /// 该调用是否需要完整定价。免费计费的管理面（`/v1/files`、
    /// `/v1/assistants` 等）要派发上游但不扣费，定价预门必须放行——
    /// 把"免费计费"当"缺价"会让所有管理调用 502（计费口径与路由口径分离，
    /// 见 route_planning 的规划跳过条件）。
    pub pricing_required: bool,
    /// 调用方显式指定的首选分组（仅诊断/解释路径使用）：排在绑定候选首位，
    /// 其余绑定仍按优先级作故障转移。普通流量不设此字段，走绑定优先级序
    /// （头部覆盖的显式选组通过上下文组与默认组的差异识别）。
    pub preferred_group_id: Option<i64>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SelectedUpstreamModelRoute {
    pub route: ModelUpstreamRoute,
    pub group_id: i64,
    pub group_code: String,
    pub pricing_plan_code: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SelectedUpstreamModelRoutePlan {
    pub routes: Vec<SelectedUpstreamModelRoute>,
}

/// Outcome of two-stage model routing: the selected plan plus the catalog key
/// that actually supplied it.
///
/// `catalog_key` differs from the query's preferred key when the
/// vendor-qualified route could not be selected and routing fell back to the
/// bare model id. Callers must persist the returned key (resource identity,
/// pricing, activity/usage attribution) instead of the requested one.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SelectedUpstreamModelRoutePlanWithIdentity {
    pub plan: SelectedUpstreamModelRoutePlan,
    pub catalog_key: String,
    /// True when the vendor-qualified route failed and the bare model id was
    /// routed instead.
    pub fallback_used: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SelectUpstreamAccountRouteQuery {
    pub context: AuthenticatedApiKeyContext,
    pub route_key: String,
    pub api_code: String,
    pub capability: RoutingCapability,
    /// 调用定价身份解析出的定价资源键。厂商原生媒体路由的 `route_key` 是
    /// api code（如 `kling.text_to_video`），而 sdkwork-models 目录对这些
    /// 能力计价的对象是模型（`kuaishou/kling-v3`）；拿 api code 去目录查价
    /// 必然 `model not found`。由 `pricing_identity` 统一解析后传入，使预检
    /// 与调用层结算读同一个键。
    pub pricing_catalog_key: Option<String>,
    /// 该定价资源要核价的计量单位集合（路由声明 ∩ 目录定义，或目录定义）。
    /// `None` 表示调用方未解析身份，退化为按 api-request 单档核价。
    pub pricing_meters: Option<Vec<BillingMeter>>,
    /// 请求携带的原始模型名，供费率条件（`model` 维度）匹配。
    pub requested_model: Option<String>,
    /// 该调用是否需要完整定价。免费计费的管理面要派发上游但不扣费，
    /// 定价预门必须放行（与 `SelectUpstreamModelRouteQuery::pricing_required`
    /// 同一口径）。
    pub pricing_required: bool,
    /// 请求携带的原始分辨率（`/resolution`、`/size`、`/output/size`），供预检
    /// 从目录声明里挑视频计价档位。
    ///
    /// 这里传**原始请求值**而不是解析好的档位：档位要按计量单位分别解析，而
    /// 预检是对 `pricing_meters` 逐个计量单位核价的。同一个模型的不同计量单位
    /// 挂在不同的档位维度上（`video_output_second` 按分辨率档、`video_result`
    /// 按时长档），一个解析结果覆盖全部计量单位会把其中一支的费率全部过滤掉。
    /// `None` = 请求没给分辨率，由目录的默认档位声明决定。
    pub pricing_resolution: Option<String>,
    /// 调用方显式指定的首选分组（仅诊断/解释路径使用），语义同
    /// [`SelectUpstreamModelRouteQuery::preferred_group_id`]。
    pub preferred_group_id: Option<i64>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SelectedUpstreamAccountRoute {
    pub route: UpstreamAccountRoute,
    /// 故障转移序列（planner 排序 + fallback 截断后的其余账号）
    pub failover_routes: Vec<UpstreamAccountRoute>,
    pub group_id: i64,
    pub group_code: String,
    pub pricing_plan_code: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UpstreamRouteSelectionError {
    kind: UpstreamRouteSelectionErrorKind,
    message: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum UpstreamRouteSelectionErrorKind {
    UpstreamRouteUnavailable,
    PricingUnavailable,
    /// 没有任何绑定分组能服务请求的模型：分组黑名单命中、白名单未覆盖，或
    /// 供应范围（`supported_vendors` / `supported_models`）未声明该模型。
    ///
    /// 这是**全部**绑定分组都拒绝之后才给出的结论——单个分组不服务某个模型
    /// 只淘汰该分组，不会替其它绑定分组做拒绝决定（见
    /// [`UpstreamRouteSelector::screen_model_supporting_contexts`]）。
    ModelForbidden,
}

impl UpstreamRouteSelectionError {
    pub fn upstream_route_unavailable(message: impl Into<String>) -> Self {
        Self {
            kind: UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
            message: message.into(),
        }
    }

    pub fn pricing_unavailable(message: impl Into<String>) -> Self {
        Self {
            kind: UpstreamRouteSelectionErrorKind::PricingUnavailable,
            message: message.into(),
        }
    }

    pub fn model_forbidden(message: impl Into<String>) -> Self {
        Self {
            kind: UpstreamRouteSelectionErrorKind::ModelForbidden,
            message: message.into(),
        }
    }

    pub fn kind(&self) -> UpstreamRouteSelectionErrorKind {
        self.kind
    }
}

impl Display for UpstreamRouteSelectionError {
    fn fmt(&self, f: &mut Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.message)
    }
}

impl std::error::Error for UpstreamRouteSelectionError {}

#[derive(Debug, Clone, PartialEq, Eq)]
enum CandidateUpstreamModelRouteEvaluation {
    Planned(Vec<ModelUpstreamRoute>),
    PricingUnavailable(DomainError),
    RoutingInvalid(DomainError),
    NoCallableCandidate,
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum CandidateUpstreamAccountRouteEvaluation {
    Selected(Box<UpstreamAccountRoute>, Vec<UpstreamAccountRoute>),
    PricingUnavailable(DomainError),
    RoutingInvalid(DomainError),
    NoCallableCandidate,
}

/// 一个绑定分组为什么不服务请求的模型（模型优先的分组筛选结论）。
///
/// 三种原因的作用域都是**单个分组**：它们回答的是"这个池子里有没有这个
/// 模型"，而不是"这个模型在整个网关是否被允许"。
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum GroupModelRejectionReason {
    /// 分组模型黑名单显式禁止该模型。
    Blacklisted,
    /// 分组配置了非空白名单，但没有任何条目覆盖该模型。
    NotWhitelisted,
    /// 分组声明了供应范围（`supported_vendors` / `supported_models`），该模型不在其中。
    OutsideSupportScope,
}

impl GroupModelRejectionReason {
    /// 错误归因强弱（数值越小越强）：显式禁止 > 未允许 > 未声明。
    ///
    /// 全部绑定分组都拒绝时只回一条错误，必须挑最强的那条：把"黑名单禁止"
    /// 报成"未声明供应范围"会让运营去改供应声明，而真正卡住请求的是黑名单。
    fn severity(self) -> u8 {
        match self {
            Self::Blacklisted => 0,
            Self::NotWhitelisted => 1,
            Self::OutsideSupportScope => 2,
        }
    }

    fn code(self) -> &'static str {
        match self {
            Self::Blacklisted => "blacklist",
            Self::NotWhitelisted => "whitelist",
            Self::OutsideSupportScope => "support_scope",
        }
    }
}

/// 模型优先筛选阶段淘汰的一个分组：分组身份 + 原因 + 面向运营的说明。
#[derive(Debug, Clone, PartialEq, Eq)]
struct GroupModelRejection {
    group_id: i64,
    group_code: String,
    reason: GroupModelRejectionReason,
    message: String,
}

impl<'a, C: UpstreamAccountRouteCatalog> UpstreamRouteSelector<'a, C> {
    pub fn new(catalog: &'a C) -> Self {
        Self { catalog }
    }

    pub fn select_model_route(
        &self,
        query: SelectUpstreamModelRouteQuery,
    ) -> Result<SelectedUpstreamModelRoute, UpstreamRouteSelectionError> {
        self.select_model_route_plan(query)?
            .first_route()
            .ok_or_else(|| {
                UpstreamRouteSelectionError::upstream_route_unavailable(
                    "selected upstream model route plan contains no routes",
                )
            })
    }

    pub fn select_model_route_plan(
        &self,
        query: SelectUpstreamModelRouteQuery,
    ) -> Result<SelectedUpstreamModelRoutePlan, UpstreamRouteSelectionError> {
        // 模型优先的分组筛选：先把 api key 绑定的分组收敛成「支持该模型的
        // 分组列表」，再逐个做账号路由。分组顺序沿用绑定优先级，因此换池
        // 只在更高优先级的分组明确不服务该模型时发生。
        let contexts = self.screen_model_supporting_contexts(
            self.route_contexts(&query.context, query.preferred_group_id)?,
            Some(&query.requested_model),
            Some(&query.catalog_key),
        )?;
        let mut last_unavailable = None;
        let mut last_pricing_unavailable = None;
        for context in contexts {
            let scoped_query = SelectUpstreamModelRouteQuery {
                context,
                ..query.clone()
            };
            match self.select_model_route_plan_for_context(scoped_query) {
                Ok(selection) => return Ok(selection),
                Err(error)
                    if error.kind() == UpstreamRouteSelectionErrorKind::PricingUnavailable =>
                {
                    // A pricing gap in one bound group must not fail the whole
                    // request: another bound group may have a priced account
                    // for the same model. Prefer the pricing error if every
                    // group fails, because it is the most actionable signal;
                    // keep the first (highest-priority group) error.
                    if last_pricing_unavailable.is_none() {
                        last_pricing_unavailable = Some(error);
                    }
                }
                Err(error) => {
                    // 保留首个（最高优先级分组）的错误：后续分组的失败多为
                    // 派生结果，最后一条会把运营引去看无关的池子。
                    if last_unavailable.is_none() {
                        last_unavailable = Some(error);
                    }
                }
            }
        }

        Err(last_pricing_unavailable
            .or(last_unavailable)
            .unwrap_or_else(|| {
                UpstreamRouteSelectionError::upstream_route_unavailable(format!(
                    "upstream route is not available for model: {}",
                    query.catalog_key
                ))
            }))
    }

    /// Selects a model route with two-stage identity fallback:
    ///
    /// 1. Route by the caller's preferred catalog key — every model-related
    ///    open-api resolves `vendor/model` to a catalog key before calling here.
    /// 2. If that route cannot be selected (unknown model route, empty account
    ///    snapshot, no priced account, …), retry by the bare model id
    ///    (`deepseek/deepseek-flash` → `deepseek-flash`) against the catalog.
    ///
    /// A `ModelForbidden` result from either stage is returned immediately:
    /// at that point **every** bound account group has rejected the model, and
    /// falling back to another spelling must never re-open a pool. The
    /// blacklist itself matches every spelling, but the fail-closed behaviour
    /// must not depend on that.
    ///
    /// The bare identity may match several catalog keys (the same model served
    /// by several vendors). Routing only takes the fallback when exactly one
    /// *other* key remains; with more than one it reports the primary error
    /// instead of guessing a vendor.
    pub fn select_model_route_plan_with_fallback(
        &self,
        query: SelectUpstreamModelRouteQuery,
    ) -> Result<SelectedUpstreamModelRoutePlanWithIdentity, UpstreamRouteSelectionError> {
        let primary_catalog_key = query.catalog_key.clone();
        let primary_error = match self.select_model_route_plan(query.clone()) {
            Ok(plan) => {
                return Ok(SelectedUpstreamModelRoutePlanWithIdentity {
                    plan,
                    catalog_key: primary_catalog_key,
                    fallback_used: false,
                });
            }
            Err(error) if error.kind() == UpstreamRouteSelectionErrorKind::ModelForbidden => {
                return Err(error);
            }
            Err(error) => error,
        };

        for fallback_catalog_key in
            self.bare_model_route_fallback_keys(&query, &primary_catalog_key)
        {
            let mut fallback_query = query.clone();
            fallback_query.catalog_key = fallback_catalog_key.clone();
            match self.select_model_route_plan(fallback_query) {
                Ok(plan) => {
                    tracing::info!(
                        requested_model = %query.requested_model,
                        primary_catalog_key = %primary_catalog_key,
                        fallback_catalog_key = %fallback_catalog_key,
                        api_key_id = query.context.api_key_id,
                        group_id = query.context.group_id,
                        group_code = %query.context.group_code,
                        "model route selected by bare-model-id fallback after the \
                         vendor-qualified route was unavailable"
                    );
                    return Ok(SelectedUpstreamModelRoutePlanWithIdentity {
                        plan,
                        catalog_key: fallback_catalog_key,
                        fallback_used: true,
                    });
                }
                Err(error) if error.kind() == UpstreamRouteSelectionErrorKind::ModelForbidden => {
                    // The fallback spelling is a different model identity that
                    // every bound group rejected as well; never let it re-open
                    // a pool the group's blacklist/whitelist closed.
                    return Err(error);
                }
                Err(error) => {
                    tracing::warn!(
                        requested_model = %query.requested_model,
                        primary_catalog_key = %primary_catalog_key,
                        primary_error = %primary_error,
                        fallback_catalog_key = %fallback_catalog_key,
                        fallback_error = %error,
                        "bare-model-id route fallback also failed"
                    );
                }
            }
        }

        // Prefer the most specific failure: the caller's explicit
        // `vendor/model` identity. The fallback diagnostics are already logged.
        Err(primary_error)
    }

    /// Catalog keys the bare model id of the selected identity can route by,
    /// excluding the preferred key and any duplicate.
    ///
    /// The bare identity is derived from the preferred catalog key's model
    /// segment (`deepseek/deepseek-flash` → `deepseek-flash`): that is the
    /// model id the vendor-qualified route resolved to, and it keeps model
    /// mappings authoritative (a mapped `openai/gpt-4o` target falls back to
    /// `gpt-4o`, never to the un-mapped request id). When the preferred key is
    /// not a canonical catalog key (a provider-native preset, for example), the
    /// request's bare identity is used instead. Returns empty when there is
    /// nothing to fall back to or when the bare id is ambiguous.
    fn bare_model_route_fallback_keys(
        &self,
        query: &SelectUpstreamModelRouteQuery,
        primary_catalog_key: &str,
    ) -> Vec<String> {
        let primary_catalog_key = primary_catalog_key.trim();
        let Some(bare_identity) = parse_model_catalog_identity(primary_catalog_key)
            .map(|identity| identity.model_id())
            .filter(|value| !value.is_empty())
            .or_else(|| model_route_identities(&query.requested_model).pop())
        else {
            return Vec::new();
        };
        if bare_identity.eq_ignore_ascii_case(primary_catalog_key) {
            return Vec::new();
        }
        let mut fallback_keys: Vec<String> = Vec::new();
        for key in self.catalog.model_catalog_keys_by_name(&bare_identity) {
            let key = key.trim();
            if key.is_empty()
                || key.eq_ignore_ascii_case(primary_catalog_key)
                || fallback_keys
                    .iter()
                    .any(|existing| existing.eq_ignore_ascii_case(key))
            {
                continue;
            }
            fallback_keys.push(key.to_owned());
        }
        if fallback_keys.len() > 1 {
            tracing::warn!(
                requested_model = %query.requested_model,
                bare_model_id = %bare_identity,
                primary_catalog_key,
                candidate_count = fallback_keys.len(),
                "bare model id matches several catalog keys; routing does not guess a vendor"
            );
            return Vec::new();
        }
        fallback_keys
    }

    /// 模型优先的分组筛选（路由第一段）：把候选分组收敛成「支持该模型的
    /// 分组列表」，后续账号路由只在这个列表里进行。
    ///
    /// 分组级模型访问策略（`model_blacklist` / `model_whitelist`）与供应声明
    /// （`supported_vendors` / `supported_models`）都是**分组作用域**的判断：
    /// 一个分组不服务某模型，只说明它不是这次请求的候选池，不能替其它绑定
    /// 分组做拒绝决定。因此这里淘汰分组而不短路请求；只有**全部**候选分组
    /// 都拒绝时才返回 `ModelForbidden`，并优先给出最强的原因
    /// （黑名单 > 白名单 > 供应范围）。
    ///
    /// 没有请求模型（无模型的 api 资源调用）时原样返回候选分组，保持历史
    /// 行为。候选顺序即绑定优先级顺序，筛选不改写顺序。
    fn screen_model_supporting_contexts(
        &self,
        contexts: Vec<AuthenticatedApiKeyContext>,
        requested_model: Option<&str>,
        catalog_key: Option<&str>,
    ) -> Result<Vec<AuthenticatedApiKeyContext>, UpstreamRouteSelectionError> {
        let Some(requested_model) = requested_model
            .map(str::trim)
            .filter(|value| !value.is_empty())
        else {
            return Ok(contexts);
        };
        // 请求级一次提取：模型拼写集与厂商代码与分组无关，逐组重算等于
        // O(分组数 × 目录查询) 的重复劳动；筛选只做判定，不再碰目录解析。
        let vendor_code = resolve_model_vendor_code(self.catalog, requested_model, catalog_key);
        let spellings = model_access_spellings(self.catalog, requested_model, catalog_key);
        let mut supporting = Vec::with_capacity(contexts.len());
        let mut rejections: Vec<GroupModelRejection> = Vec::new();
        for context in contexts {
            match self.group_model_rejection(
                context.group_id,
                &context.group_code,
                requested_model,
                vendor_code.as_deref(),
                &spellings,
            ) {
                Some(rejection) => rejections.push(rejection),
                None => supporting.push(context),
            }
        }
        if !rejections.is_empty() {
            // 逐分组记录淘汰原因：运营排查"为什么换池/为什么拒绝"时需要看到
            // 每个绑定分组的结论，而不只是最终那一条错误。
            let excluded = rejections
                .iter()
                .map(|rejection| {
                    format!(
                        "{}#{}={}",
                        rejection.group_code,
                        rejection.group_id,
                        rejection.reason.code()
                    )
                })
                .collect::<Vec<_>>()
                .join(",");
            tracing::debug!(
                requested_model,
                supporting_group_count = supporting.len(),
                rejected_group_count = rejections.len(),
                rejected_groups = %excluded,
                "model-first account group screening excluded bound groups"
            );
        }
        if supporting.is_empty() && !rejections.is_empty() {
            let strongest = rejections
                .iter()
                .min_by_key(|rejection| rejection.reason.severity())
                .expect("rejections is non-empty");
            return Err(UpstreamRouteSelectionError::model_forbidden(
                strongest.message.clone(),
            ));
        }
        Ok(supporting)
    }

    /// 单个分组为什么不服务请求的模型；`None` 表示该分组可以服务。
    ///
    /// 判定顺序：黑名单/白名单（访问控制）在前，供应范围（供应声明）在后。
    /// 这样——与路由层的错误语义一致——即便一个模型既被黑名单禁止、又不在
    /// 供应范围内，报出的也是"被禁止"而不是"未声明"。
    fn group_model_rejection(
        &self,
        group_id: i64,
        group_code: &str,
        requested_model: &str,
        vendor_code: Option<&str>,
        spellings: &[String],
    ) -> Option<GroupModelRejection> {
        if let Some(access) = self.catalog.account_group_model_access(group_id) {
            // 黑白名单按全部拼写匹配：wire 格式请求名不得绕过黑名单或被
            // 白名单误拒。
            if let Some(rule) =
                model_access_forbidden_reason_for_spellings(vendor_code, spellings, &access)
            {
                return Some(GroupModelRejection {
                    group_id,
                    group_code: group_code.to_owned(),
                    reason: if rule == "blacklist" {
                        GroupModelRejectionReason::Blacklisted
                    } else {
                        GroupModelRejectionReason::NotWhitelisted
                    },
                    message: model_access_forbidden_message(rule, requested_model, group_code),
                });
            }
        }
        account_group_support_rejection_for_spellings(
            self.catalog,
            group_id,
            group_code,
            requested_model,
            vendor_code,
            spellings,
        )
        .map(|message| GroupModelRejection {
            group_id,
            group_code: group_code.to_owned(),
            reason: GroupModelRejectionReason::OutsideSupportScope,
            message,
        })
    }

    fn select_model_route_plan_for_context(
        &self,
        query: SelectUpstreamModelRouteQuery,
    ) -> Result<SelectedUpstreamModelRoutePlan, UpstreamRouteSelectionError> {
        let account_routes = self.catalog.shared_upstream_account_routes();
        let account_routes_loaded = account_routes.len();
        let api_scope_keys =
            model_route_api_scope_keys(query.api_code.as_str(), query.catalog_key.as_str());
        let api_scope_key_refs = api_scope_keys
            .iter()
            .map(String::as_str)
            .collect::<Vec<_>>();
        let account_group_bindings = upstream_account_group_bindings(
            &account_routes,
            query.context.group_id,
            &api_scope_key_refs,
            query.capability,
        );

        let model_routes = self.catalog.list_model_upstream_routes(&query.catalog_key);
        let model_routes_loaded = model_routes.len();
        // 分组筛选通过后，再按分组成员的“支持模型”声明过滤该分组内的账号：
        // 成员未配置 → 全部支持（分组声明兜底）；已配置 → 以成员声明为准。
        let member_vendor_code = resolve_model_vendor_code(
            self.catalog,
            &query.requested_model,
            Some(&query.catalog_key),
        );
        let member_spellings = model_access_spellings(
            self.catalog,
            &query.requested_model,
            Some(&query.catalog_key),
        );
        let member_allows = |account_id: i64| {
            account_group_member_allows_model(
                self.catalog,
                query.context.group_id,
                account_id,
                member_vendor_code.as_deref(),
                &member_spellings,
            )
        };
        let group_scoped_model_routes =
            self.group_scoped_model_routes(model_routes, &account_routes, &account_group_bindings);
        let group_scoped_account_routes =
            self.group_scoped_account_routes(&account_routes, &account_group_bindings);
        let member_filter_removed_candidates = !group_scoped_model_routes.is_empty()
            || !group_scoped_account_routes.is_empty();
        let routes = group_scoped_model_routes
            .into_iter()
            .filter(|route| member_allows(route.account_id))
            .collect::<Vec<_>>();
        let account_routes = group_scoped_account_routes
            .into_iter()
            .filter(|route| member_allows(route.account_id))
            .collect::<Vec<_>>();
        if routes.is_empty() && account_routes.is_empty() {
            if member_filter_removed_candidates {
                return Err(UpstreamRouteSelectionError::upstream_route_unavailable(
                    with_organization_scope_hint(
                        format!(
                            "upstream route is not available for model {}: every group-bound account route in account group {} (id {}) is excluded by its member-level supportedModels declaration",
                            query.catalog_key, query.context.group_code, query.context.group_id,
                        ),
                        query.context.organization_id,
                    ),
                ));
            }
            log_unavailable_model_route_diagnostics(
                &query,
                model_routes_loaded,
                account_routes_loaded,
                &account_group_bindings,
                routes.len(),
                account_routes.len(),
            );
            let diagnosis = self.catalog.upstream_route_gate_diagnosis();
            if let Some(diagnosis) = &diagnosis {
                tracing::warn!(
                    requested_model = %query.requested_model,
                    catalog_key = %query.catalog_key,
                    diagnosis = %diagnosis.summary(),
                    "empty upstream route snapshot diagnosed against catalog inputs"
                );
            }
            let message = with_organization_scope_hint(
                unavailable_model_route_message(
                    &query,
                    model_routes_loaded,
                    account_routes_loaded,
                    &account_group_bindings,
                    routes.len(),
                    account_routes.len(),
                    diagnosis.as_ref(),
                ),
                query.context.organization_id,
            );
            crate::application::log_selector_route_selection_failed(
                crate::application::classify_route_selection_failure(&message),
                query.context.api_key_id,
                query.context.tenant_id,
                query.context.organization_id,
                query.context.group_id,
                &query.context.group_code,
                &query.catalog_key,
                &query.requested_model,
                &message,
            );
            return Err(UpstreamRouteSelectionError::upstream_route_unavailable(
                message,
            ));
        }

        // Account-resource gate: the selected account group must contain at
        // least one callable account whose resource bindings (resource
        // entitlements) cover the requested model/api. When the group has no
        // supporting account, fail fast with a clear error instead of falling
        // through the policy scopes and reporting a misleading
        // "routing policy scope is required" error.
        let supporting_account_routes = account_routes
            .iter()
            .filter(|route| {
                self.account_route_is_callable(route)
                    && account_route_allows_model_request(
                        route,
                        &RouteCandidate::new(query.context.group_id, 1),
                        &query,
                    )
            })
            .cloned()
            .collect::<Vec<_>>();
        if supporting_account_routes.is_empty() {
            let mut all_unhealthy_or_not_callable = !account_routes.is_empty();
            for route in &account_routes {
                let callable = self.account_route_is_callable(route);
                let allows_model = account_route_allows_model_request(
                    route,
                    &RouteCandidate::new(query.context.group_id, 1),
                    &query,
                );
                if callable {
                    all_unhealthy_or_not_callable = false;
                }
                crate::application::log_rejected_group_account(
                    query.context.api_key_id,
                    query.context.tenant_id,
                    query.context.group_id,
                    &query.context.group_code,
                    &query.catalog_key,
                    &query.requested_model,
                    &query.api_code,
                    &crate::application::RejectedGroupAccount {
                        account_id: route.account_id,
                        supplier_code: route.supplier_code.clone(),
                        callable,
                        healthy: route.is_account_healthy(),
                        has_base_url: has_text(route.base_url.as_deref()),
                        has_credential: has_text(route.secret_ref.as_deref())
                            || !route.auth_profile.default_headers.is_empty(),
                        allows_model,
                        account_health_status: route.account_health_status,
                        credential_health_status: route.credential_health_status,
                        endpoint_health_status: route.endpoint_health_status,
                    },
                );
            }
            let stage = if all_unhealthy_or_not_callable {
                crate::application::RouteSelectionFailureStage::AccountNotCallable
            } else {
                crate::application::RouteSelectionFailureStage::ResourceNotEntitled
            };
            let message = with_organization_scope_hint(
                if all_unhealthy_or_not_callable {
                    format!(
                        "no upstream account in account group {} supports model {} for api {} \
                         (all {} group-bound account(s) are unhealthy or missing callable base url or credential)",
                        query.context.group_code,
                        query.catalog_key,
                        query.api_code,
                        account_routes.len()
                    )
                } else {
                    format!(
                        "no upstream account in account group {} supports model {} for api {}",
                        query.context.group_code, query.catalog_key, query.api_code
                    )
                },
                query.context.organization_id,
            );
            crate::application::log_selector_route_selection_failed(
                stage,
                query.context.api_key_id,
                query.context.tenant_id,
                query.context.organization_id,
                query.context.group_id,
                &query.context.group_code,
                &query.catalog_key,
                &query.requested_model,
                &message,
            );
            return Err(UpstreamRouteSelectionError::upstream_route_unavailable(
                message,
            ));
        }

        if let Some(selection) = self.select_group_bound_account_route_plan(
            &query,
            &routes,
            &account_routes,
            &account_group_bindings,
        )? {
            return Ok(selection);
        }

        let message = with_organization_scope_hint(
            format!(
                "upstream route is not available for configured upstream account route: no group-bound callable priced candidate upstream account is available for model {}",
                query.catalog_key
            ),
            query.context.organization_id,
        );
        crate::application::log_selector_route_selection_failed(
            crate::application::classify_route_selection_failure(&message),
            query.context.api_key_id,
            query.context.tenant_id,
            query.context.organization_id,
            query.context.group_id,
            &query.context.group_code,
            &query.catalog_key,
            &query.requested_model,
            &message,
        );
        Err(UpstreamRouteSelectionError::upstream_route_unavailable(
            message,
        ))
    }

    pub fn select_account_route(
        &self,
        query: SelectUpstreamAccountRouteQuery,
    ) -> Result<SelectedUpstreamAccountRoute, UpstreamRouteSelectionError> {
        // 同为模型优先：携带模型的账号资源调用（provider-native 媒体等）也
        // 只在不服务该模型的分组之外挑选，避免一条分组的白名单拒掉整单。
        // 请求未带模型名但定价身份已解析出模型时，以定价目录键的模型段为
        // 筛选模型——否则支持范围/黑白名单会被整体跳过（此前行为）。
        // 两者皆无的才是真无模型 api 资源调用，保持原有分组顺序。
        let screening_model = query
            .requested_model
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_owned)
            .or_else(|| {
                query
                    .pricing_catalog_key
                    .as_deref()
                    .and_then(|key| parse_model_catalog_identity(key.trim()))
                    .map(|identity| identity.model_id())
                    .filter(|model| !model.trim().is_empty())
            });
        let contexts = self.screen_model_supporting_contexts(
            self.route_contexts(&query.context, query.preferred_group_id)?,
            screening_model.as_deref(),
            query.pricing_catalog_key.as_deref(),
        )?;
        let mut last_unavailable = None;
        let mut last_pricing_unavailable = None;
        for context in contexts {
            let scoped_query = SelectUpstreamAccountRouteQuery {
                context,
                ..query.clone()
            };
            match self.select_account_route_for_context(scoped_query) {
                Ok(selection) => return Ok(selection),
                Err(error)
                    if error.kind() == UpstreamRouteSelectionErrorKind::PricingUnavailable =>
                {
                    // See `select_model_route_plan`: a pricing gap in one
                    // bound group must not fail the whole request. Keep the
                    // first (highest-priority group) pricing error.
                    if last_pricing_unavailable.is_none() {
                        last_pricing_unavailable = Some(error);
                    }
                }
                Err(error) => {
                    // 保留首个（最高优先级分组）的错误：后续分组的失败多为
                    // 派生结果，最后一条会把运营引去看无关的池子。
                    if last_unavailable.is_none() {
                        last_unavailable = Some(error);
                    }
                }
            }
        }

        Err(last_pricing_unavailable.or(last_unavailable).unwrap_or_else(|| {
            UpstreamRouteSelectionError::upstream_route_unavailable(format!(
                "upstream route is not available for configured upstream account route: routing policy scope is required for route {}",
                query.route_key
            ))
        }))
    }

    fn select_account_route_for_context(
        &self,
        query: SelectUpstreamAccountRouteQuery,
    ) -> Result<SelectedUpstreamAccountRoute, UpstreamRouteSelectionError> {
        let account_routes = self.catalog.shared_upstream_account_routes();
        let api_scope_keys = [query.api_code.as_str()];
        let account_group_bindings = upstream_account_group_bindings(
            &account_routes,
            query.context.group_id,
            &api_scope_keys,
            query.capability,
        );
        let routes = self.group_scoped_account_routes(&account_routes, &account_group_bindings);
        let scoped_route_count = routes.len();
        // 先分组、后成员：分组通过后按成员级支持模型声明过滤账号；成员未配置
        // 表示全部支持，配置后覆盖分组声明。
        let screening_model = query
            .requested_model
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_owned)
            .or_else(|| {
                query
                    .pricing_catalog_key
                    .as_deref()
                    .and_then(|key| parse_model_catalog_identity(key.trim()))
                    .map(|identity| identity.model_id())
                    .filter(|model| !model.trim().is_empty())
            });
        let routes = match screening_model.as_deref() {
            Some(model) => {
                let vendor_code = resolve_model_vendor_code(
                    self.catalog,
                    model,
                    query.pricing_catalog_key.as_deref(),
                );
                let spellings = model_access_spellings(
                    self.catalog,
                    model,
                    query.pricing_catalog_key.as_deref(),
                );
                routes
                    .into_iter()
                    .filter(|route| {
                        account_group_member_allows_model(
                            self.catalog,
                            query.context.group_id,
                            route.account_id,
                            vendor_code.as_deref(),
                            &spellings,
                        )
                    })
                    .collect::<Vec<_>>()
            }
            None => routes,
        };
        if routes.is_empty() {
            if scoped_route_count > 0 {
                let member_model = screening_model.as_deref().unwrap_or(query.api_code.as_str());
                return Err(UpstreamRouteSelectionError::upstream_route_unavailable(
                    with_organization_scope_hint(
                        format!(
                            "upstream route is not available for configured upstream account route: all {} upstream account route(s) in account group {} (id {}) on api scope {} are excluded by member-level supportedModels for model {}",
                            scoped_route_count,
                            query.context.group_code,
                            query.context.group_id,
                            query.api_code,
                            member_model,
                        ),
                        query.context.organization_id,
                    ),
                ));
            }
            // Name the group the request actually resolved to. This is the
            // symptom operators hit hardest: a session whose group grants only
            // some vendors gets here for every other vendor's api scope, and
            // without the group identity the message reads as if no account
            // existed at all. The group is resolved semantically (see
            // `domain::select_default_account_group_for_subject`), so the code
            // is what tells an operator which rule step picked the pool.
            let message = with_organization_scope_hint(
                format!(
                    "upstream route is not available for configured upstream account route: no upstream account routes are configured for account group {} (id {}) on api scope {} (verify an allow binding for this scope, group membership, and an enabled upstream account credential)",
                    query.context.group_code, query.context.group_id, query.api_code,
                ),
                query.context.organization_id,
            );
            return Err(UpstreamRouteSelectionError::upstream_route_unavailable(
                message,
            ));
        }

        // Account-resource gate: the selected account group must contain at
        // least one callable account whose resource bindings cover the
        // requested api resource. When the group has no supporting account,
        // fail fast with a clear error instead of reporting a misleading
        // "routing policy scope is required" error.
        let supporting_account_routes = routes
            .iter()
            .filter(|route| {
                self.account_route_is_callable(route)
                    && account_route_allows_api_resource(route, &query)
            })
            .cloned()
            .collect::<Vec<_>>();
        if supporting_account_routes.is_empty() {
            let mut all_unhealthy_or_not_callable = !routes.is_empty();
            for route in &routes {
                let callable = self.account_route_is_callable(route);
                if callable {
                    all_unhealthy_or_not_callable = false;
                }
                crate::application::log_rejected_group_account(
                    query.context.api_key_id,
                    query.context.tenant_id,
                    query.context.group_id,
                    &query.context.group_code,
                    &query.route_key,
                    &query.route_key,
                    &query.api_code,
                    &crate::application::RejectedGroupAccount {
                        account_id: route.account_id,
                        supplier_code: route.supplier_code.clone(),
                        callable,
                        healthy: route.is_account_healthy(),
                        has_base_url: has_text(route.base_url.as_deref()),
                        has_credential: has_text(route.secret_ref.as_deref())
                            || !route.auth_profile.default_headers.is_empty(),
                        allows_model: account_route_allows_api_resource(route, &query),
                        account_health_status: route.account_health_status,
                        credential_health_status: route.credential_health_status,
                        endpoint_health_status: route.endpoint_health_status,
                    },
                );
            }
            let message = with_organization_scope_hint(
                if all_unhealthy_or_not_callable {
                    format!(
                        "no upstream account in account group {} supports api resource {} \
                         (all {} group-bound account(s) are unhealthy or missing callable base url or credential)",
                        query.context.group_code,
                        query.api_code,
                        routes.len()
                    )
                } else {
                    format!(
                        "no upstream account in account group {} supports api resource {}",
                        query.context.group_code, query.api_code
                    )
                },
                query.context.organization_id,
            );
            crate::application::log_selector_route_selection_failed(
                crate::application::classify_route_selection_failure(&message),
                query.context.api_key_id,
                query.context.tenant_id,
                query.context.organization_id,
                query.context.group_id,
                &query.context.group_code,
                &query.route_key,
                &query.route_key,
                &message,
            );
            return Err(UpstreamRouteSelectionError::upstream_route_unavailable(
                message,
            ));
        }

        if let Some(selection) =
            self.select_group_bound_account_route(&routes, &account_group_bindings, &query)?
        {
            return Ok(selection);
        }

        let message = with_organization_scope_hint(
            format!(
                "upstream route is not available for configured upstream account route: no group-bound callable priced candidate upstream account is available for route {}",
                query.route_key
            ),
            query.context.organization_id,
        );
        crate::application::log_selector_route_selection_failed(
            crate::application::classify_route_selection_failure(&message),
            query.context.api_key_id,
            query.context.tenant_id,
            query.context.organization_id,
            query.context.group_id,
            &query.context.group_code,
            &query.route_key,
            &query.route_key,
            &message,
        );
        Err(UpstreamRouteSelectionError::upstream_route_unavailable(
            message,
        ))
    }

    fn route_contexts(
        &self,
        context: &AuthenticatedApiKeyContext,
        preferred_group_id: Option<i64>,
    ) -> Result<Vec<AuthenticatedApiKeyContext>, UpstreamRouteSelectionError> {
        let api_key = self.catalog.find_api_key(context.api_key_id);
        if let Some(api_key) = api_key.as_ref() {
            if api_key.tenant_id != context.tenant_id
                || api_key.organization_id != context.organization_id
                || api_key.user_id != context.user_id
            {
                return Err(UpstreamRouteSelectionError::upstream_route_unavailable(
                    "authenticated api key context does not match catalog ownership",
                ));
            }
        }
        // The context's group is the routing entry point. Before expanding API
        // key bindings, verify that this group belongs to the caller's resolved
        // tenant/organization scope. This closes the legacy-key hole where an
        // ORGANIZATION key's default group still points at a tenant-level
        // (organization_id == 0) or foreign-organization group: the selector
        // would otherwise match that group's bound accounts by id alone.
        if let Some(group) = self.catalog.find_upstream_account_group(context.group_id) {
            if !crate::domain::upstream_account_group_in_subject_scope(
                &group,
                context.tenant_id,
                context.organization_id,
            ) {
                let scope = if context.organization_id > 0 {
                    "organization login scope".to_owned()
                } else {
                    "tenant-level login scope".to_owned()
                };
                return Err(UpstreamRouteSelectionError::upstream_route_unavailable(
                    format!(
                        "account group {} (id {}) is not owned by the resolved {scope}; \
                         the request is rejected instead of borrowing another scope's \
                         account group",
                        context.group_code, group.id
                    ),
                ));
            }
        }
        let Some(api_key) = api_key else {
            return Ok(vec![context.clone()]);
        };

        let route_bindings: Vec<_> = api_key
            .effective_account_group_bindings()
            .into_iter()
            .filter(|binding| binding.binding_role.trim().eq_ignore_ascii_case("route"))
            .collect();
        let mut contexts = route_bindings
            .iter()
            .filter_map(|binding| self.context_from_group_binding(context, binding))
            .collect::<Vec<_>>();

        if contexts.is_empty() {
            // 绑定存在却全部解析失败（组已删除/不在目录/跨租户）时回退到
            // 认证上下文组，但必须留痕：静默回退会让「绑定的组不见了」看起来
            // 像普通路由不可用，排查时无从下手。
            if !route_bindings.is_empty() {
                let bound_group_ids = route_bindings
                    .iter()
                    .map(|binding| binding.account_group_id.to_string())
                    .collect::<Vec<_>>()
                    .join(",");
                tracing::warn!(
                    api_key_id = context.api_key_id,
                    tenant_id = context.tenant_id,
                    organization_id = context.organization_id,
                    bound_group_ids = %bound_group_ids,
                    fallback_group_id = context.group_id,
                    "no bound account group resolved from the catalog; falling back to the authenticated context group"
                );
            }
            contexts.push(context.clone());
        } else {
            // 调用方显式选定的分组必须排在候选列表首位。来源有二：
            // ① 查询显式携带的 `preferred_group_id`（路由解释指定组；与默认
            //    组相同也必须提前——解释的就是该组，不靠启发式猜测）；
            // ② `x-sdkwork-account-group` 头部覆盖把目标组写进
            //    `context.group_id` 且与 Key 默认组不同。
            // 重建绑定列表时丢弃显式选组会让它完全失效——绑定优先级第一位
            // 永远先被尝试。普通流量下两者皆无：保留绑定优先级顺序（运营
            // 配置的故障转移序），不能让默认组无条件插队。
            let explicit_group_id = preferred_group_id.or_else(|| {
                (context.group_id != api_key.default_account_group_id).then_some(context.group_id)
            });
            if let Some(group_id) = explicit_group_id {
                let preferred = contexts
                    .iter()
                    .position(|candidate| candidate.group_id == group_id);
                if let Some(index) = preferred {
                    if index > 0 {
                        let chosen = contexts.remove(index);
                        contexts.insert(0, chosen);
                    }
                }
            }
        }
        Ok(contexts)
    }

    fn context_from_group_binding(
        &self,
        context: &AuthenticatedApiKeyContext,
        binding: &GatewayApiKeyAccountGroupBinding,
    ) -> Option<AuthenticatedApiKeyContext> {
        let group = self
            .catalog
            .find_upstream_account_group(binding.account_group_id)?;
        // Verify the bound account group belongs to the same tenant/organization,
        // or is a platform-global resource (tenant_id == 0). The organization
        // dimension is exact: an ORGANIZATION login may only route through its
        // own organization's groups, never a tenant-level or foreign-org group.
        if group.tenant_id != 0 && group.tenant_id != context.tenant_id {
            return None;
        }
        if group.organization_id != context.organization_id {
            return None;
        }
        Some(AuthenticatedApiKeyContext {
            api_key_id: context.api_key_id,
            tenant_id: context.tenant_id,
            organization_id: context.organization_id,
            user_id: context.user_id,
            api_key_name_snapshot: context.api_key_name_snapshot.clone(),
            group_id: group.id,
            group_code: normalized_text_or(&binding.account_group_code, &group.code),
            pricing_plan_code: normalized_text_or(
                &binding.pricing_plan_code,
                &group.pricing_plan_code,
            ),
        })
    }

    /// Resolves the per-key binding routing strategy for a bound group.
    /// Returns `None` when the api key or binding is absent, or when the
    /// persisted strategy is the legacy `auto` value — the caller then falls
    /// back to the group default strategy.
    fn binding_strategy_for_group(
        &self,
        api_key_id: i64,
        account_group_id: i64,
    ) -> Option<UpstreamAccountRoutingStrategy> {
        let api_key = self.catalog.find_api_key(api_key_id)?;
        api_key
            .effective_account_group_bindings()
            .iter()
            // Only the route binding carries routing semantics. The binding
            // table's unique key includes `binding_role`, so a settlement (or
            // any other) binding for the same group must not override the
            // per-key routing strategy.
            .filter(|binding| binding.binding_role.trim().eq_ignore_ascii_case("route"))
            .find(|binding| binding.account_group_id == account_group_id)
            .and_then(|binding| {
                crate::application::resolve_account_routing_strategy(&binding.routing_strategy)
            })
    }

    fn evaluate_candidate_route_plan(
        &self,
        query: &SelectUpstreamModelRouteQuery,
        routes: &[ModelUpstreamRoute],
        account_routes: &[UpstreamAccountRoute],
        candidates: Vec<RouteCandidate>,
    ) -> CandidateUpstreamModelRouteEvaluation {
        let mut pricing_error = None;
        let mut selected_routes = Vec::new();
        for candidate in candidates {
            let candidate_routes = match self.resolve_candidate_model_routes(
                query,
                routes,
                account_routes,
                &candidate,
            ) {
                Ok(routes) => routes,
                Err(error) => return CandidateUpstreamModelRouteEvaluation::RoutingInvalid(error),
            };
            if candidate_routes.is_empty() {
                continue;
            }
            // `least_cost` ranks what the account actually costs the platform,
            // not just its static contract multiplier. The procurement price is
            // read from the very same resolution the pricing gate performs, so
            // ranking adds no extra pricing work. Candidates without a published
            // procurement price keep their relative order behind priced ones.
            let least_cost = self.candidate_uses_least_cost(query, &candidate);
            let mut priced_routes: Vec<(Option<RouteProcurementCost>, ModelUpstreamRoute)> =
                Vec::with_capacity(candidate_routes.len());
            for route in candidate_routes {
                if !self.route_is_callable(&route) {
                    continue;
                }
                if !query.pricing_required {
                    // 免费计费：不扣费的调用不做定价预门，路由可达即可。
                    priced_routes.push((None, route));
                    continue;
                }
                match self.ensure_route_is_priced(query, &route) {
                    Ok(cost) => priced_routes.push((cost, route)),
                    Err(error) => {
                        pricing_error.get_or_insert(error);
                    }
                }
            }
            if least_cost {
                order_routes_by_procurement_cost(&mut priced_routes);
            }
            for (_, route) in priced_routes {
                push_unique_model_route(&mut selected_routes, route);
            }
        }
        if selected_routes.is_empty() {
            pricing_error
                .map(CandidateUpstreamModelRouteEvaluation::PricingUnavailable)
                .unwrap_or(CandidateUpstreamModelRouteEvaluation::NoCallableCandidate)
        } else {
            CandidateUpstreamModelRouteEvaluation::Planned(selected_routes)
        }
    }

    /// Whether the candidate's account group is ranked by real procurement cost.
    ///
    /// The per-API-key route binding overrides the group default, mirroring
    /// [`Self::binding_strategy_for_group`] in the account planner.
    fn candidate_uses_least_cost(
        &self,
        query: &SelectUpstreamModelRouteQuery,
        candidate: &RouteCandidate,
    ) -> bool {
        let strategy = self
            .binding_strategy_for_group(query.context.api_key_id, candidate.account_group_id)
            .or_else(|| {
                self.catalog
                    .find_upstream_account_group(candidate.account_group_id)
                    .map(|group| group.routing_strategy)
            });
        matches!(strategy, Some(UpstreamAccountRoutingStrategy::LeastCost))
    }

    fn select_group_bound_account_route_plan(
        &self,
        query: &SelectUpstreamModelRouteQuery,
        routes: &[ModelUpstreamRoute],
        account_routes: &[UpstreamAccountRoute],
        account_group_bindings: &UpstreamAccountGroupBindings,
    ) -> Result<Option<SelectedUpstreamModelRoutePlan>, UpstreamRouteSelectionError> {
        let candidates =
            group_bound_account_route_candidates(account_routes, account_group_bindings);
        if candidates.is_empty() {
            return Ok(None);
        }

        match self.evaluate_candidate_route_plan(query, routes, account_routes, candidates) {
            CandidateUpstreamModelRouteEvaluation::Planned(routes) => Ok(Some(SelectedUpstreamModelRoutePlan {
                routes: routes
                    .into_iter()
                    .map(|route| selected_upstream_model_route(route, &query.context))
                    .collect(),
            })),
            CandidateUpstreamModelRouteEvaluation::PricingUnavailable(error) => {
                Err(UpstreamRouteSelectionError::pricing_unavailable(format!(
                    "pricing is not available for group-bound upstream account route for model {}: {}",
                    query.catalog_key, error
                )))
            }
            CandidateUpstreamModelRouteEvaluation::RoutingInvalid(error) => Err(
                UpstreamRouteSelectionError::upstream_route_unavailable(format!(
                    "upstream account routing configuration is invalid for group-bound route: {}",
                    error
                )),
            ),
            CandidateUpstreamModelRouteEvaluation::NoCallableCandidate => Ok(None),
        }
    }

    fn resolve_candidate_model_routes(
        &self,
        query: &SelectUpstreamModelRouteQuery,
        routes: &[ModelUpstreamRoute],
        account_routes: &[UpstreamAccountRoute],
        candidate: &RouteCandidate,
    ) -> DomainResult<Vec<ModelUpstreamRoute>> {
        let group = self.require_account_group(candidate.account_group_id)?;
        // Candidate-group accounts are collected before filtering so a
        // failed routing decision can log *why* each bound account was
        // rejected (missing base_url/credential, unhealthy, model not
        // allowed by the group binding). Without this the strategy-route
        // path degrades to a bare "no callable priced candidate" message.
        let candidate_group_accounts = account_routes
            .iter()
            .filter(|route| account_route_matches_candidate_group(route, candidate))
            .cloned()
            .collect::<Vec<_>>();
        let member_vendor_code = resolve_model_vendor_code(
            self.catalog,
            &query.requested_model,
            Some(&query.catalog_key),
        );
        let member_spellings = model_access_spellings(
            self.catalog,
            &query.requested_model,
            Some(&query.catalog_key),
        );
        let account_routes = candidate_group_accounts
            .iter()
            .filter(|route| {
                account_route_allows_model_request(route, candidate, query)
                    && candidate_region_matches(
                        &route.region_code,
                        candidate.region_code.as_deref(),
                    )
                    && account_group_member_allows_model(
                        self.catalog,
                        candidate.account_group_id,
                        route.account_id,
                        member_vendor_code.as_deref(),
                        &member_spellings,
                    )
            })
            .filter(|route| self.account_route_is_callable(route))
            .cloned()
            .collect::<Vec<_>>();
        if account_routes.is_empty() && !candidate_group_accounts.is_empty() {
            for route in &candidate_group_accounts {
                crate::application::log_rejected_group_account(
                    query.context.api_key_id,
                    query.context.tenant_id,
                    query.context.group_id,
                    &query.context.group_code,
                    &query.catalog_key,
                    &query.requested_model,
                    &query.api_code,
                    &crate::application::RejectedGroupAccount {
                        account_id: route.account_id,
                        supplier_code: route.supplier_code.clone(),
                        callable: self.account_route_is_callable(route),
                        healthy: route.is_account_healthy(),
                        has_base_url: has_text(route.base_url.as_deref()),
                        has_credential: has_text(route.secret_ref.as_deref())
                            || !route.auth_profile.default_headers.is_empty(),
                        allows_model: account_route_allows_model_request(route, candidate, query),
                        account_health_status: route.account_health_status,
                        credential_health_status: route.credential_health_status,
                        endpoint_health_status: route.endpoint_health_status,
                    },
                );
            }
        }
        let mut account_routes = plan_upstream_account_routes(
            &group,
            self.binding_strategy_for_group(query.context.api_key_id, candidate.account_group_id),
            account_routes,
        )?;
        // 同账户多 region 部署：默认计费 region 的部署优先（见
        // `prefer_default_region_variants`），与定价的 region 作用域一致。
        let preferred_region = self.default_billing_region_for(&query.context, &query.catalog_key);
        account_routes =
            prefer_default_region_variants(account_routes, preferred_region.as_deref());
        let mut resolved = Vec::new();
        for account_route in account_routes {
            let matching_model_routes = routes.iter().filter(|route| {
                route.account_id == account_route.account_id
                    && route.supplier_code == account_route.supplier_code
                    && same_region(&account_route.region_code, &route.region_code)
                    && candidate_region_matches(
                        &route.region_code,
                        candidate.region_code.as_deref(),
                    )
                    && model_route_matches_request_api(route, &query.api_code)
            });
            let mut matched_model_route = false;
            for route in matching_model_routes {
                matched_model_route = true;
                push_unique_model_route(
                    &mut resolved,
                    apply_upstream_account_route(route.clone(), &account_route),
                );
            }
            if !matched_model_route {
                push_unique_model_route(
                    &mut resolved,
                    synthetic_model_route_from_account_route(
                        query,
                        &account_route,
                        candidate.account_group_id,
                    ),
                );
            }
        }
        Ok(resolved)
    }

    fn route_is_callable(&self, route: &ModelUpstreamRoute) -> bool {
        if self.catalog.account_mock_enabled(route.account_id) {
            // A mock account never dials the vendor; the project's callability
            // gate must not reject it for missing transport configuration.
            return true;
        }
        has_text(route.base_url.as_deref())
            && (has_text(route.secret_ref.as_deref())
                || !route.auth_profile.default_headers.is_empty())
    }

    /// 资源级默认计费 region（`pricing_default_region`，先租户作用域再回退
    /// (0,0) 全局）。选路与定价共用同一 region 作用域来源。
    fn default_billing_region_for(
        &self,
        context: &AuthenticatedApiKeyContext,
        catalog_key: &str,
    ) -> Option<String> {
        self.catalog
            .default_billing_region(context.tenant_id, context.organization_id, catalog_key)
    }

    fn evaluate_candidate_account_routes(
        &self,
        routes: &[UpstreamAccountRoute],
        candidates: Vec<RouteCandidate>,
        query: &SelectUpstreamAccountRouteQuery,
    ) -> CandidateUpstreamAccountRouteEvaluation {
        if let Some(candidate) = candidates.into_iter().next() {
            let candidate_group_accounts = routes
                .iter()
                .filter(|route| account_route_matches_candidate_group(route, &candidate))
                .cloned()
                .collect::<Vec<_>>();
            let candidate_routes = candidate_group_accounts
                .iter()
                .filter(|route| {
                    account_route_allows_api_resource(route, query)
                        && candidate_region_matches(
                            &route.region_code,
                            candidate.region_code.as_deref(),
                        )
                })
                .filter(|route| self.account_route_is_callable(route))
                .cloned()
                .collect::<Vec<_>>();
            if candidate_routes.is_empty() && !candidate_group_accounts.is_empty() {
                for route in &candidate_group_accounts {
                    crate::application::log_rejected_group_account(
                        query.context.api_key_id,
                        query.context.tenant_id,
                        query.context.group_id,
                        &query.context.group_code,
                        &query.route_key,
                        &query.route_key,
                        &query.api_code,
                        &crate::application::RejectedGroupAccount {
                            account_id: route.account_id,
                            supplier_code: route.supplier_code.clone(),
                            callable: self.account_route_is_callable(route),
                            healthy: route.is_account_healthy(),
                            has_base_url: has_text(route.base_url.as_deref()),
                            has_credential: has_text(route.secret_ref.as_deref())
                                || !route.auth_profile.default_headers.is_empty(),
                            allows_model: account_route_allows_api_resource(route, query),
                            account_health_status: route.account_health_status,
                            credential_health_status: route.credential_health_status,
                            endpoint_health_status: route.endpoint_health_status,
                        },
                    );
                }
            }
            let group = match self.require_account_group(candidate.account_group_id) {
                Ok(group) => group,
                Err(error) => {
                    return CandidateUpstreamAccountRouteEvaluation::RoutingInvalid(error)
                }
            };
            let mut routes = match plan_upstream_account_routes(
                &group,
                self.binding_strategy_for_group(
                    query.context.api_key_id,
                    candidate.account_group_id,
                ),
                candidate_routes,
            ) {
                Ok(routes) => routes,
                Err(error) => {
                    return CandidateUpstreamAccountRouteEvaluation::RoutingInvalid(error)
                }
            };
            // 同账户多 region 部署：默认计费 region 的部署优先（model-less
            // 路径以 route_key 为资源键，与定价资源键保持一致）。
            let preferred_region =
                self.default_billing_region_for(&query.context, &query.route_key);
            routes = prefer_default_region_variants(routes, preferred_region.as_deref());
            // 首个**可核价**的账号为最终账号，其余为故障转移序列（planner 已按
            // 策略排序并按 fallback mode 截断），供 dispatch 的 failover 使用。
            //
            // 为什么不能直接取 `routes[0]`：`default-group` 这类混合分组里同时
            // 住着多个供应商的账号，而 API 资源类路由的定价键是目录模型键
            // （`vidu.start_end_to_video` → `vidu/viduq3`）。分组里的
            // `alibaba-default` 对该资源有资格（它在同一分组的并集里）却没有
            // 对应价格；取首个账号会把整条请求判死，把实际持有价格的
            // `vidu-default` 白白挡在后面——症状是「某 API 永远 502
            // routing_failed」，而价格其实在库里。
            //
            // 因此按 planner 给出的优先级顺序挑第一个能核价的账号；只有**全部**
            // 账号都不可核价时才上报定价缺口（此时才是真的缺价）。
            if !query.pricing_required {
                // 免费计费：不扣费的调用不做定价预门，按 planner 优先级取
                // 首个可调用账号（与模型路由的放行口径一致）。
                let primary_index = routes
                    .iter()
                    .position(|route| self.account_route_is_callable(route));
                if let Some(index) = primary_index {
                    let primary = routes[index].clone();
                    let failover = routes[index + 1..].to_vec();
                    return CandidateUpstreamAccountRouteEvaluation::Selected(
                        Box::new(primary),
                        failover,
                    );
                }
                return CandidateUpstreamAccountRouteEvaluation::NoCallableCandidate;
            }
            let mut priceable_index = None;
            let mut unpriced_failure = None;
            for (index, route) in routes.iter().enumerate() {
                match self.ensure_account_route_is_priced(query, route) {
                    Ok(()) => {
                        priceable_index = Some(index);
                        break;
                    }
                    Err(error) => {
                        if unpriced_failure.is_none() {
                            unpriced_failure = Some(error);
                        }
                    }
                }
            }
            let Some(index) = priceable_index else {
                let error = unpriced_failure.unwrap_or_else(|| {
                    DomainError::new(format!(
                        "no upstream account route in account group {} carries a price for route {}",
                        candidate.account_group_id, query.route_key
                    ))
                });
                return CandidateUpstreamAccountRouteEvaluation::PricingUnavailable(error);
            };
            // 被跳过的账号不再作为故障转移目标：它们持有同一个资源但缺价，
            // 放进 failover 只会把同一个失败在下游重演一遍。
            let primary = routes[index].clone();
            let failover = routes[index + 1..].to_vec();
            return CandidateUpstreamAccountRouteEvaluation::Selected(Box::new(primary), failover);
        }
        CandidateUpstreamAccountRouteEvaluation::NoCallableCandidate
    }

    /// Verifies the account route is priceable **for customer billing**.
    ///
    /// Two decisions were needed here, and both are now anchored on the
    /// sdkwork-models pricing contract rather than on assumptions:
    ///
    /// 1. **Which resource and meters.** The preflight must mirror the resource
    ///    identity the invocation pipeline will price with, otherwise a route
    ///    can pass here and still fail pricing after dispatch. For API-resource
    ///    class routes the `route_key` is an api code, so the caller supplies
    ///    the catalog-backed pricing key and meter set resolved by
    ///    `pricing_identity`; a raw api code can never be a model catalog key.
    ///    Meters come from the catalog too: the taxonomy's declared meter is
    ///    only a default, and the catalog is the authority on what a model is
    ///    priced per (`openai/gpt-image-2` is billed per image *token*, not per
    ///    image result; `kuaishou/kling-v3` per output second, not per video
    ///    result).
    /// 2. **What "priced" means.** This gate used to require a *procurement
    ///    cost* (an upstream-cost price for the exact supplier+account). The
    ///    sdkwork-models pricing domain states the opposite contract:
    ///    `PricingResolver` downgrades a missing upstream cost to "no
    ///    procurement cost" and explicitly must never fail customer billing
    ///    (`price_service_tests::missing_upstream_route_hint_does_not_fail_the_resolution`).
    ///    Requiring it made every direct-official account unrouteable whenever
    ///    the catalog shipped only the `official` price side — which is exactly
    ///    what `sdkwork-models` ships today (1245 `official` + 13 `reference`
    ///    prices, zero `upstream`). The gate now asks the real question: does
    ///    the catalog publish a rate for this resource and meter, so the
    ///    customer charge can be derived? Procurement cost is still reported on
    ///    the resolution (and still drives gross margin) whenever it exists.
    fn ensure_account_route_is_priced(
        &self,
        query: &SelectUpstreamAccountRouteQuery,
        route: &UpstreamAccountRoute,
    ) -> DomainResult<()> {
        let pricing_catalog_key = query
            .pricing_catalog_key
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .unwrap_or_else(|| query.route_key.trim());
        // 调用方未解析身份时退化为 api-request 单档（模型无关的 API 资源），
        // 与历史行为一致。
        let meters = query
            .pricing_meters
            .clone()
            .filter(|meters| !meters.is_empty())
            .unwrap_or_else(|| vec![BillingMeter::ApiRequest]);
        let configured_default_region = self.catalog.default_billing_region(
            query.context.tenant_id,
            query.context.organization_id,
            pricing_catalog_key,
        );
        // A model-keyed resource (`kuaishou/kling-v3`) can be priced directly.
        // An *api-keyed* resource (`volcengine.video_generation`) cannot: the
        // price book publishes rates per model, and an api code is not a model.
        // Resolve the endpoints the api code is served from back to the catalog
        // keys bound to them, then price against those. See
        // `resolve_pricing_catalog_keys` for why this direction is the only
        // correct one.
        let catalog_keys = resolve_pricing_catalog_keys(self.catalog, query, pricing_catalog_key);
        let mut last_failure = None;
        for catalog_key in &catalog_keys {
            let catalog_key = catalog_key.as_str();
            for meter in &meters {
                // 档位只对**视频计量单位**有意义：目录把档位声明在
                // `ai_model_video_profile` 里，把它的报价写在 `pricing_rate` 的
                // `tier_code` 条件里，两者取交集才是可用档位。缺这一维度时解析器
                // 会把带条件的候选全部过滤干净，报"有模型无价格"——而价格其实在库里。
                //
                // 反之，对图像/音频/LLM 计量单位去问视频档位**只会产出噪音缺口**
                // （实况 `nano_banana.image_generation`：图像模型没有
                // `ai_model_video_profile`，于是拿到
                // `MeterHasNoTierConditionedRate`，而该模型的 active 费率其实
                // 用 `output_type eq image` 条件报价，与 video 档位毫无关系）。
                let tier_decision = if is_video_meter(meter) {
                    self.catalog.video_pricing_tier(
                        catalog_key,
                        &query.api_code,
                        meter,
                        query.pricing_resolution.as_deref(),
                    )
                } else {
                    VideoPricingTierDecision::unknown()
                };
                // 图像模型的费率也可能条件化在 `tier_code` 上，而请求 schema
                // 不暴露档位。目录对该计量单位只有唯一档位时注入它（不会改变
                // 价格）；多档位继续 fail-closed。
                let single_tier = if is_video_meter(meter) {
                    None
                } else {
                    // 资格预检没有响应上下文；上下文分档模型返回最低档，仅用于
                    // 证明"该模型有价"，真实档位由调用层按请求/用量解析。
                    context_tier_code(
                        self.catalog,
                        query.context.tenant_id,
                        query.context.organization_id,
                        catalog_key,
                        meter,
                        None,
                    )
                    .or_else(|| {
                        single_catalog_tier_code(
                            self.catalog,
                            query.context.tenant_id,
                            query.context.organization_id,
                            catalog_key,
                            meter,
                        )
                    })
                };
                let mut dimensions = PricingDimensionContext::new();
                if let Some(tier_code) = tier_decision.tier_code().or(single_tier.as_deref()) {
                    dimensions = dimensions.with_value("tier_code", serde_json::json!(tier_code));
                }
                // 图像计量单位的费率常以 `output_type` 条件区分输入/输出
                // （实况 `google/gemini-3-pro-image`：`image_output_token` 的
                // active 费率带 `output_type eq image`）。不注入这个维度时，
                // 那些费率会被条件过滤挡掉，表现为"明明有价却说无价"。
                // 计量单位本身已经蕴含了输出类型，所以这里由计量单位推导，
                // 而不是从请求体里猜。
                if let Some(output_type) = output_type_for_meter(meter) {
                    dimensions =
                        dimensions.with_value("output_type", serde_json::json!(output_type));
                }
                let mut resource = ResourceDefinition::new(catalog_key, meter.clone(), Utc::now())
                    .with_pricing_subject(query.context.api_key_id, Some(query.context.group_id))
                    .with_provider(&route.supplier_code, Some(route.account_id))
                    .with_region_code(&route.region_code)
                    .with_default_billing_region(configured_default_region.clone())
                    .with_api_code(&query.api_code);
                resource = resource.with_dimensions(dimensions);
                if let Some(requested_model) = query
                    .requested_model
                    .as_deref()
                    .map(str::trim)
                    .filter(|value| !value.is_empty())
                {
                    resource = resource.with_model(requested_model);
                }
                if let Some(identity) = parse_model_catalog_identity(catalog_key) {
                    resource = resource.with_vendor_code(identity.vendor_code);
                }
                let resolution = PriceService::new().resolve(self.catalog, resource)?;
                if resource_is_priced_for_billing(&resolution) {
                    return Ok(());
                }
                last_failure = Some((
                    format!(
                        "model {catalog_key}, meter {}: {}{}",
                        resolution.audit_snapshot.resource.meter.code(),
                        resolution
                            .failure
                            .as_ref()
                            .map(|failure| failure.message.as_str())
                            .unwrap_or("no quoted rate"),
                        resolution
                            .failure
                            .as_ref()
                            .map(|failure| format!(" ({})", failure.code.code()))
                            .unwrap_or_default()
                    ),
                    tier_decision.gap_description(),
                ));
            }
        }
        let (failure_detail, tier_gap) =
            last_failure.unwrap_or_else(|| ("no meters to price".to_owned(), None));
        // 这条失败信息是运维唯一能看到的线索，因此把**定价身份**一并写出：
        // 解析出的目录键候选、实际参与核价的计量单位、api code、请求声明的模型、
        // 以及所在账号分组。缺了这些，"no price is published" 只能让人去猜是
        // 目录缺口、别名没桥上、还是分组选错了账号。
        Err(DomainError::new(format!(
            "no price is published for route {}, pricing resource {}, supplier {}, account {}, and region {}: {}{}{}; resolved catalog keys {:?} for meters {:?} (api code {}, requested model {:?}, account group {})",
            query.route_key,
            pricing_catalog_key,
            route.supplier_code,
            route.account_id,
            route.region_code,
            failure_detail,
            tier_gap
                .filter(|_| failure_detail.contains("price_not_found"))
                .map(|gap| format!("; {gap}"))
                .unwrap_or_default(),
            direct_official_cost_gap_hint(&route.supplier_code),
            catalog_keys,
            meters.iter().map(|meter| meter.code()).collect::<Vec<_>>(),
            query.api_code,
            query.requested_model,
            query.context.group_code,
        )))
    }

    fn select_group_bound_account_route(
        &self,
        routes: &[UpstreamAccountRoute],
        account_group_bindings: &UpstreamAccountGroupBindings,
        query: &SelectUpstreamAccountRouteQuery,
    ) -> Result<Option<SelectedUpstreamAccountRoute>, UpstreamRouteSelectionError> {
        let candidates = group_bound_account_route_candidates(routes, account_group_bindings);
        match self.evaluate_candidate_account_routes(routes, candidates, query) {
            CandidateUpstreamAccountRouteEvaluation::Selected(primary, failover) => {
                Ok(Some(selected_upstream_account_route(
                    *primary,
                    failover,
                    &query.context,
                )))
            }
            CandidateUpstreamAccountRouteEvaluation::PricingUnavailable(error) => {
                Err(UpstreamRouteSelectionError::pricing_unavailable(format!(
                    "pricing is not available for group-bound upstream account route for route {}: {}",
                    query.route_key, error
                )))
            }
            CandidateUpstreamAccountRouteEvaluation::RoutingInvalid(error) => Err(
                UpstreamRouteSelectionError::upstream_route_unavailable(format!(
                    "upstream account routing configuration is invalid for the selected account group: {error}"
                )),
            ),
            CandidateUpstreamAccountRouteEvaluation::NoCallableCandidate => Ok(None),
        }
    }

    fn group_scoped_account_routes(
        &self,
        routes: &[UpstreamAccountRoute],
        account_group_bindings: &UpstreamAccountGroupBindings,
    ) -> Vec<UpstreamAccountRoute> {
        routes
            .iter()
            .filter(|route| account_group_bindings.contains_account(route.account_id))
            .cloned()
            .collect()
    }

    fn group_scoped_model_routes(
        &self,
        routes: Vec<ModelUpstreamRoute>,
        account_routes: &[UpstreamAccountRoute],
        account_group_bindings: &UpstreamAccountGroupBindings,
    ) -> Vec<ModelUpstreamRoute> {
        routes
            .into_iter()
            .filter(|route| {
                account_routes.iter().any(|account_route| {
                    account_route.account_id == route.account_id
                        && account_route.supplier_code == route.supplier_code
                        && account_group_bindings.contains_account(account_route.account_id)
                        && self.account_route_is_callable(account_route)
                })
            })
            .collect()
    }

    fn account_route_is_callable(&self, route: &UpstreamAccountRoute) -> bool {
        // A mock account answers inside the gateway, so the vendor host and
        // credential are never dialled. Requiring either would make an
        // admin-created mock-only account unroutable while the seeded accounts
        // (which carry placeholder credentials) worked by accident.
        if self.catalog.account_mock_enabled(route.account_id) {
            return route.is_account_healthy();
        }
        has_text(route.base_url.as_deref())
            && (has_text(route.secret_ref.as_deref())
                || !route.auth_profile.default_headers.is_empty())
            && route.is_account_healthy()
    }

    fn require_account_group(&self, account_group_id: i64) -> DomainResult<UpstreamAccountGroup> {
        self.catalog
            .find_upstream_account_group(account_group_id)
            .ok_or_else(|| {
                DomainError::new(format!(
                    "upstream account group not found: {account_group_id}"
                ))
            })
    }

    /// Verifies the candidate can be priced for every meter the invocation
    /// will settle, not just the input meter.
    ///
    /// Chat (composite) billing resolves input, output, and cache-read prices;
    /// checking only the input meter here would let a candidate reach
    /// pricing preflight with a missing output price, failing the whole
    /// request instead of letting another priced candidate win. Cache-read is
    /// optional: a missing cache price only disables cache-meter billing.
    fn ensure_route_is_priced(
        &self,
        query: &SelectUpstreamModelRouteQuery,
        route: &ModelUpstreamRoute,
    ) -> DomainResult<Option<RouteProcurementCost>> {
        resolve_route_procurement_cost(
            self.catalog,
            &RoutePricingProbe {
                catalog_key: &route.catalog_key,
                supplier_code: &route.supplier_code,
                account_id: route.account_id,
                region_code: &route.region_code,
                requested_model: &query.requested_model,
                api_code: &query.api_code,
                tenant_id: query.context.tenant_id,
                organization_id: query.context.organization_id,
                api_key_id: query.context.api_key_id,
                account_group_id: query.context.group_id,
                billing_meter: &query.billing_meter,
            },
        )
    }
}

/// Inputs for the pricing pre-gate shared by model route selection and
/// sticky-binding validation. Mirrors the resource identity the invocation
/// pipeline will price with, so a route passing this gate cannot later fail
/// pricing resolution for the same subject.
pub(crate) struct RoutePricingProbe<'a> {
    pub catalog_key: &'a str,
    pub supplier_code: &'a str,
    pub account_id: i64,
    pub region_code: &'a str,
    pub requested_model: &'a str,
    pub api_code: &'a str,
    pub tenant_id: i64,
    pub organization_id: i64,
    pub api_key_id: i64,
    pub account_group_id: i64,
    pub billing_meter: &'a BillingMeter,
}

pub(crate) fn ensure_route_is_priced<C>(
    catalog: &C,
    probe: &RoutePricingProbe<'_>,
) -> DomainResult<()>
where
    C: UpstreamAccountRouteCatalog,
{
    resolve_route_procurement_cost(catalog, probe).map(|_| ())
}

/// Aggregate procurement (upstream cost) unit price of a priced candidate.
///
/// Customer billing never depends on this value (see
/// [`resource_is_priced_for_billing`]); it exists so `least_cost` can compare
/// what an account actually costs the platform instead of only a static
/// contract multiplier. The first priced meter's cost is used: every meter of
/// one request is quoted in the same currency, and the input meter is the
/// representative dimension.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct RouteProcurementCost {
    pub currency: String,
    pub unit_price: DecimalValue,
}

/// Resolves whether the candidate can be priced and, when the price book
/// publishes an upstream cost side, its procurement unit price.
pub(crate) fn resolve_route_procurement_cost<C>(
    catalog: &C,
    probe: &RoutePricingProbe<'_>,
) -> DomainResult<Option<RouteProcurementCost>>
where
    C: UpstreamAccountRouteCatalog,
{
    // 复合展开后与目录对账：目录未定义的档位不参与核价。嵌入模型目录只发
    // 布输入档（无输出 token 可量），对 `LlmInputToken` 的复合展开若不裁剪，
    // 定价门会要求一个目录永远不会有 `llm_output_token` 价——比运行时计价
    // （declared ∩ catalog 对账）更严，把可计价的嵌入调用判死。对账后一档
    // 都没定义时回落声明档，保持"目录完全不认"的 fail-closed 语义。
    let declared_meters = composite_pricing_meters(probe.billing_meter);
    let defined_meters: Vec<BillingMeter> = declared_meters
        .iter()
        .filter(|meter| {
            catalog
                .find_model_price(
                    probe.catalog_key,
                    PriceSide::OfficialReference,
                    (*meter).clone(),
                    None,
                    None,
                )
                .is_some()
        })
        .cloned()
        .collect();
    let meters = if defined_meters.is_empty() {
        declared_meters
    } else {
        defined_meters
    };
    let configured_default_region =
        catalog.default_billing_region(probe.tenant_id, probe.organization_id, probe.catalog_key);
    let mut procurement: Option<RouteProcurementCost> = None;
    for meter in meters {
        // 同一档位解析也用在 sticky 路径上：目录对视频模型的条件费率同样需要
        // `tier_code`，两条核价路径的身份必须一致。这里同样按计量单位分别解析：
        // 视频计量单位才问视频档位，其余计量单位按自身蕴含的 `output_type` 注入
        // 维度。预检侧（`ensure_account_route_is_priced`）用同一套规则，
        // 否则会出现"预检过、调用期被挡"或反之的错配。
        let tier_decision = if is_video_meter(&meter) {
            catalog.video_pricing_tier(probe.catalog_key, probe.api_code, &meter, None)
        } else {
            VideoPricingTierDecision::unknown()
        };
        let single_tier = if is_video_meter(&meter) {
            None
        } else {
            context_tier_code(
                catalog,
                probe.tenant_id,
                probe.organization_id,
                probe.catalog_key,
                &meter,
                None,
            )
            .or_else(|| {
                single_catalog_tier_code(
                    catalog,
                    probe.tenant_id,
                    probe.organization_id,
                    probe.catalog_key,
                    &meter,
                )
            })
        };
        let mut dimensions = PricingDimensionContext::new();
        if let Some(tier_code) = tier_decision.tier_code().or(single_tier.as_deref()) {
            dimensions = dimensions.with_value("tier_code", serde_json::json!(tier_code));
        }
        if let Some(output_type) = output_type_for_meter(&meter) {
            dimensions = dimensions.with_value("output_type", serde_json::json!(output_type));
        }
        let mut resource = ResourceDefinition::new(probe.catalog_key, meter.clone(), Utc::now())
            .with_pricing_subject(probe.api_key_id, Some(probe.account_group_id))
            .with_provider(probe.supplier_code, Some(probe.account_id))
            .with_region_code(probe.region_code)
            .with_default_billing_region(configured_default_region.clone())
            .with_model(probe.requested_model)
            .with_api_code(probe.api_code);
        resource = resource.with_dimensions(dimensions);
        if let Some(identity) = parse_model_catalog_identity(probe.catalog_key) {
            resource = resource.with_vendor_code(identity.vendor_code);
        }
        let resolution = PriceService::new().resolve(catalog, resource);
        match resolution {
            Ok(resolution) if resource_is_priced_for_billing(&resolution) => {
                if procurement.is_none() {
                    procurement = resolution
                        .resolved_price
                        .as_ref()
                        .and_then(|price| price.procurement_cost.as_ref())
                        .map(|cost| RouteProcurementCost {
                            currency: cost.currency.clone(),
                            unit_price: cost.unit_price,
                        });
                }
            }
            Ok(resolution) if meter == BillingMeter::LlmCacheReadToken => {
                let _ = resolution;
            }
            Ok(resolution) => {
                return Err(DomainError::new(format!(
                    "no price is published for model {}, supplier {}, account {}, and region {}{}{}",
                    probe.catalog_key,
                    probe.supplier_code,
                    probe.account_id,
                    probe.region_code,
                    price_resolution_failure_suffix(&resolution),
                    direct_official_cost_gap_hint(probe.supplier_code),
                )));
            }
            Err(_) if meter == BillingMeter::LlmCacheReadToken => {}
            Err(error) => return Err(error),
        }
    }
    Ok(procurement)
}

/// Whether the resolved resource is priced for **customer billing**.
///
/// `Quoted` (chargeable rate, no measured quantity yet) and `Rated` both carry
/// a resolved price, and `NonChargeable` is a legitimate zero price (the
/// catalog marked the rate `free` / `not_applicable`). Only `Unrated` — no rate
/// at all, or an unusable one — is a routing-time pricing gap.
///
/// This deliberately does **not** require a procurement (upstream cost) price.
/// See `ensure_account_route_is_priced` for why: the sdkwork-models pricing
/// contract states a missing upstream cost must degrade to "no procurement
/// cost" and never block customer billing, and the shipped catalog has no
/// `upstream` price side at all.
fn resource_is_priced_for_billing(resolution: &PriceResolution) -> bool {
    match resolution.status {
        PriceResolutionStatus::Quoted | PriceResolutionStatus::Rated => {
            resolution.resolved_price.is_some()
        }
        PriceResolutionStatus::NonChargeable => true,
        PriceResolutionStatus::Unrated => false,
    }
}

/// Operator hint appended when a *direct official* account cannot be priced.
///
/// A direct official account's procurement cost is the vendor's own published
/// price, so the only reason it can be unpriced is a catalog gap: the vendor's
/// models for that capability are not routable/priced in sdkwork-models (this
/// is the live state of `suno/*`: `status = 0`, `routing_state = 0`,
/// `shelf_state = hidden`, `release_stage = deprecated`), or the request
/// omitted the model and no catalog default exists.
///
/// 视频类资源的"缺档位"提示不在这里，而在
/// `VideoPricingTierDecision::gap_description`：档位缺口有四种互不相同的形态
/// （api code 不对应生成模式 / 该模式没有 profile / 该计量单位没有档位条件费率 /
/// 声明档位与报价档位不相交），只有目录两侧数据都拿到才说得准。这段提示只负责
/// "供应商自持资源是否整体不可路由"这一层。
fn direct_official_cost_gap_hint(supplier_code: &str) -> String {
    if supplier_code.trim().is_empty() {
        return String::new();
    }
    format!(
        "; if supplier {} is a direct official account, check that sdkwork-models publishes a routable model with a price for this capability (catalog-only / hidden / deprecated models carry no routable price)",
        supplier_code.trim()
    )
}

fn price_resolution_failure_suffix(resolution: &PriceResolution) -> String {
    resolution
        .failure
        .as_ref()
        .map(|failure| format!(": {} ({})", failure.message, failure.code.code()))
        .unwrap_or_default()
}

/// 该计量单位是否由目录的视频档位（`ai_model_video_profile`）定价。
///
/// 只有这些计量单位才该去问 `video_pricing_tier`：档位维度是为视频成片
/// （按秒/按条、分辨率与时长分档）建模的，图像、音频、LLM 计量单位的费率
/// 不按视频档位报价，问错地方只会产出误导性的缺口描述。
fn is_video_meter(meter: &BillingMeter) -> bool {
    matches!(
        meter,
        BillingMeter::VideoOutputSecond
            | BillingMeter::VideoInputSecond
            | BillingMeter::VideoOutputToken
            | BillingMeter::VideoInputToken
            | BillingMeter::VideoResult
    )
}

/// 计量单位蕴含的 `output_type` 定价维度。
///
/// 目录对"同一个计量单位、不同输出形态"的费率用 `output_type` 条件区分
/// （实况 `google/gemini-3-pro-image` 的 `image_output_token` 带
/// `output_type eq image`）。计价预检必须注入与计量单位一致的值，否则这些
/// 费率会被条件过滤挡掉，而失败信息只会说"某模型某计量单位无价"——读起来像
/// 目录缺口，实际是预检少给了一个维度。
///
/// 只映射语义确定的几项：`*_output_*` 是产出侧，`*_input_*` 是投入侧。返回
/// `None` 表示该计量单位的费率不带这一维度，无需注入。
fn output_type_for_meter(meter: &BillingMeter) -> Option<&'static str> {
    match meter {
        BillingMeter::ImageOutputToken
        | BillingMeter::ImageResult
        | BillingMeter::ImagePixel
        | BillingMeter::ImageMegapixel => Some("image"),
        BillingMeter::ImageInputToken | BillingMeter::EmbeddingImage => Some("image_input"),
        BillingMeter::VideoResult
        | BillingMeter::VideoOutputSecond
        | BillingMeter::VideoOutputToken => Some("video"),
        BillingMeter::VideoInputSecond | BillingMeter::VideoInputToken => Some("video_input"),
        BillingMeter::AudioOutputSecond
        | BillingMeter::AudioOutputMinute
        | BillingMeter::AudioOutputToken
        | BillingMeter::SfxResult
        | BillingMeter::MusicOutputSecond => Some("audio"),
        BillingMeter::AudioInputSecond
        | BillingMeter::AudioInputMinute
        | BillingMeter::AudioInputToken
        | BillingMeter::SttAudioMinute => Some("audio_input"),
        _ => None,
    }
}

/// Meters that must be priced for a route candidate before dispatch.
///
/// Mirrors the invocation-layer composite billing profile: chat calls settle
/// input/output/cache-read meters while single-meter surfaces (embeddings,
/// images, audio, video) settle only their own meter.
fn composite_pricing_meters(meter: &BillingMeter) -> Vec<BillingMeter> {
    if *meter == BillingMeter::LlmInputToken {
        vec![
            BillingMeter::LlmInputToken,
            BillingMeter::LlmOutputToken,
            BillingMeter::LlmCacheReadToken,
        ]
    } else {
        vec![meter.clone()]
    }
}

impl SelectedUpstreamModelRoutePlan {
    pub fn first_route(&self) -> Option<SelectedUpstreamModelRoute> {
        self.routes.first().cloned()
    }
}

fn selected_upstream_model_route(
    route: ModelUpstreamRoute,
    context: &AuthenticatedApiKeyContext,
) -> SelectedUpstreamModelRoute {
    SelectedUpstreamModelRoute {
        route,
        group_id: context.group_id,
        group_code: context.group_code.clone(),
        pricing_plan_code: context.pricing_plan_code.clone(),
    }
}

fn selected_upstream_account_route(
    route: UpstreamAccountRoute,
    failover_routes: Vec<UpstreamAccountRoute>,
    context: &AuthenticatedApiKeyContext,
) -> SelectedUpstreamAccountRoute {
    SelectedUpstreamAccountRoute {
        route,
        failover_routes,
        group_id: context.group_id,
        group_code: context.group_code.clone(),
        pricing_plan_code: context.pricing_plan_code.clone(),
    }
}

fn group_bound_account_route_candidates(
    routes: &[UpstreamAccountRoute],
    account_group_bindings: &UpstreamAccountGroupBindings,
) -> Vec<RouteCandidate> {
    let Some(account_group_id) = account_group_bindings.selected_account_group_id else {
        return Vec::new();
    };
    let Some(binding) = account_group_bindings.best_binding_for_group(account_group_id) else {
        return Vec::new();
    };
    let has_callable_account = routes.iter().any(|route| {
        account_group_bindings.contains_account(route.account_id)
            && route
                .account_group_bindings
                .iter()
                .any(|route_binding| route_binding.account_group_id == account_group_id)
    });
    if !has_callable_account {
        return Vec::new();
    }
    vec![RouteCandidate::new(
        account_group_id,
        i64::from(binding.weight),
    )]
}

/// Ordered catalog keys to attempt pricing against for one account route.
///
/// The price book publishes rates against **models** (`kuaishou/kling-v3`,
/// `bytedance/doubao-seedance-2-5-260628`), while a provider-native media route
/// arrives as an **api code** (`volcengine.video_generation`,
/// `vidu.reference_to_image`). An api code is not a model, so asking the price
/// book for it can only ever miss — and the miss is reported as
/// `no price is published`, which reads like a catalog gap rather than a
/// vocabulary mismatch.
///
/// Three sources are consulted, in decreasing authority:
///
/// 1. **The key already being a model key.** `kuaishou/kling-v3` needs no
///    translation; this is the common case for model-class routes.
/// 2. **The api endpoint → model binding** (`ai_model_api_endpoint`), which the
///    importer writes from `model_endpoint_descriptor`. This is the only
///    authoritative answer to "which sellable models does this api code serve?",
///    and it is what makes `volcengine.*` resolve to the `bytedance` models and
///    `vidu.start_end_to_video` resolve to the `vidu/viduq3*` models.
/// 3. **The route-side vendor alias.** An endpoint lookup can legitimately come
///    back empty (a surface that publishes a route before any model binds to
///    it). The alias table still names the catalog vendor the surface belongs
///    to, so the *requested* model can be looked up under it.
///
/// Every candidate is returned so the caller can try each; the first priced one
/// wins. Returning the whole list rather than a single guess is deliberate — a
/// mis-resolved single key would price a request against the wrong model, which
/// is worse than the honest "no candidate was priced" gap.
fn resolve_pricing_catalog_keys<C>(
    catalog: &C,
    query: &SelectUpstreamAccountRouteQuery,
    pricing_catalog_key: &str,
) -> Vec<String>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let mut keys: Vec<String> = Vec::new();
    let push = |candidate: String, keys: &mut Vec<String>| {
        let candidate = candidate.trim().to_owned();
        if !candidate.is_empty() && !keys.contains(&candidate) {
            keys.push(candidate);
        }
    };

    // 1. Already a catalog model key — nothing to translate.
    if parse_model_catalog_identity(pricing_catalog_key).is_some()
        && catalog
            .model_catalog_keys_by_name(pricing_catalog_key)
            .is_empty()
    {
        // Not a *known* model, but still shaped like one; keep it as the first
        // candidate so an unknown-but-model-shaped key fails with the key the
        // caller supplied rather than a translated one.
        push(pricing_catalog_key.to_owned(), &mut keys);
    }

    // 2. Endpoint-bound models. The api code is the endpoint code
    //    (`volcengine.video_generation`); resource codes may carry an `api.`
    //    prefix (`api.volcengine.video_generation`).
    for endpoint_code in endpoint_code_candidates(query) {
        for key in catalog.model_catalog_keys_for_endpoint(&endpoint_code) {
            push(key, &mut keys);
        }
    }

    // 3. Translate the route's vendor through the surface→catalog alias table
    //    and look the requested model up under that vendor.
    if let Some(requested_model) = query
        .requested_model
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        let requested = requested_model
            .rsplit('/')
            .next()
            .unwrap_or(requested_model)
            .trim();
        for vendor in vendor_code_candidates(query, pricing_catalog_key) {
            let catalog_vendor = crate::domain::catalog_vendor_code(&vendor);
            let prefixed = format!("{catalog_vendor}/{requested}");
            if !catalog.model_catalog_keys_by_name(&prefixed).is_empty() {
                push(prefixed, &mut keys);
            }
        }
        // 3.5 通用兼容面（`openai.video`、`suno.music` 等）服务跨厂商模型：
        //     供应商（openai/suno）与模型真实厂商（minimax/mureka）不同，
        //     第 3 步的 vendor 翻译全部落空。直接按裸模型名做别名解析
        //     （OpenRouter/冒号/点号容错同一套），命中目录即为目标键。
        for key in catalog.model_catalog_keys_by_name(requested) {
            push(key, &mut keys);
        }
    }

    // 4. Last resort: the caller-supplied key, so the failure names it.
    push(pricing_catalog_key.to_owned(), &mut keys);
    keys
}

/// Endpoint codes a route may be published under.
///
/// The resource table uses `api.<vendor>.<name>` as its `resource_code` while
/// `ai_api_endpoint.endpoint_code` is `<vendor>.<name>`, and `ai_resource.api_code`
/// is the bare code. All three spellings reach this function depending on the
/// caller, so all three are offered.
fn endpoint_code_candidates(query: &SelectUpstreamAccountRouteQuery) -> Vec<String> {
    let mut candidates: Vec<String> = Vec::new();
    for raw in [query.api_code.as_str(), query.route_key.as_str()] {
        let raw = raw.trim();
        if raw.is_empty() {
            continue;
        }
        for candidate in [
            raw.to_owned(),
            raw.strip_prefix("api.").unwrap_or(raw).to_owned(),
        ] {
            if !candidate.is_empty() && !candidates.contains(&candidate) {
                candidates.push(candidate);
            }
        }
    }
    candidates
}

/// Route-side vendors a route may be attributed to.
///
/// The api code's leading segment is the surface vendor
/// (`volcengine.video_generation` → `volcengine`); the route key carries the
/// same information for media routes. Both are offered so the alias table gets a
/// chance regardless of which spelling the caller populated.
fn vendor_code_candidates(
    query: &SelectUpstreamAccountRouteQuery,
    pricing_catalog_key: &str,
) -> Vec<String> {
    let mut candidates: Vec<String> = Vec::new();
    for raw in [
        query.api_code.as_str(),
        query.route_key.as_str(),
        pricing_catalog_key,
    ] {
        let vendor = raw
            .trim()
            .trim_start_matches("api.")
            .split(['.', '/'])
            .next()
            .unwrap_or("")
            .trim();
        if !vendor.is_empty() && !candidates.contains(&vendor.to_owned()) {
            candidates.push(vendor.to_owned());
        }
    }
    candidates
}

fn normalized_text_or(value: &str, fallback: &str) -> String {
    let value = value.trim();
    if value.is_empty() {
        fallback.to_owned()
    } else {
        value.to_owned()
    }
}

fn account_route_matches_candidate_group(
    route: &UpstreamAccountRoute,
    candidate: &RouteCandidate,
) -> bool {
    route
        .account_group_bindings
        .iter()
        .any(|binding| binding.account_group_id == candidate.account_group_id)
}

fn candidate_region_matches(route_region_code: &str, candidate_region_code: Option<&str>) -> bool {
    candidate_region_code
        .map(|candidate_region_code| same_region(route_region_code, candidate_region_code))
        .unwrap_or(true)
}

/// 同账户多 region 部署共享 endpoint/credential 排序，其相对顺序即目录插入
/// 顺序。资源声明了默认计费 region 时，把该 region 的部署稳定地排到最前，
/// 使选路的 region 作用域与定价一致。仅在账户分组内部重排（planner 输出按
/// 账户相邻），不改变策略层（priority/轮询）确定的账户顺序与 failover 序列。
fn prefer_default_region_variants(
    routes: Vec<UpstreamAccountRoute>,
    preferred_region: Option<&str>,
) -> Vec<UpstreamAccountRoute> {
    let Some(preferred) = preferred_region
        .map(str::trim)
        .filter(|value| !value.is_empty())
    else {
        return routes;
    };
    let mut result = Vec::with_capacity(routes.len());
    let mut index = 0;
    while index < routes.len() {
        let key = (
            routes[index].supplier_code.clone(),
            routes[index].account_id,
        );
        let run_end = index
            + routes[index..]
                .iter()
                .take_while(|route| route.supplier_code == key.0 && route.account_id == key.1)
                .count();
        let run = &routes[index..run_end];
        result.extend(
            run.iter()
                .filter(|route| same_region(&route.region_code, preferred))
                .cloned(),
        );
        result.extend(
            run.iter()
                .filter(|route| !same_region(&route.region_code, preferred))
                .cloned(),
        );
        index = run_end;
    }
    result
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

/// Appends the resolved login scope to a routing failure so an ORGANIZATION
/// login's error names the scope whose data was insufficient. It deliberately
/// carries no raw tenant/organization identifiers: those stay in server logs
/// and traces, while the client message identifies the scope and remediation.
/// Tenant-level logins (`organization_id == 0`) keep the existing message
/// unchanged.
fn with_organization_scope_hint(message: impl Into<String>, organization_id: i64) -> String {
    let message = message.into();
    if organization_id > 0 {
        format!("{message}; loginScope=ORGANIZATION")
    } else {
        message
    }
}

fn unavailable_model_route_message(
    query: &SelectUpstreamModelRouteQuery,
    model_routes_loaded: usize,
    account_routes_loaded: usize,
    account_group_bindings: &UpstreamAccountGroupBindings,
    scoped_model_routes: usize,
    scoped_account_routes: usize,
    gate_diagnosis: Option<&UpstreamRouteGateDiagnosis>,
) -> String {
    let model = &query.catalog_key;
    let group = &query.context.group_code;
    let group_id = query.context.group_id;

    if model_routes_loaded == 0 && account_routes_loaded == 0 {
        // With a captured pool diagnosis the blocking configuration gate is
        // known exactly: report it instead of the generic (and frequently
        // wrong) cache-refresh hint. The "snapshot is empty" prefix stays
        // stable so failure-stage classification is unaffected.
        if let Some(diagnosis) = gate_diagnosis {
            return format!(
                "upstream route snapshot is empty for model: {model} \
                 ({})",
                diagnosis.summary()
            );
        }
        return format!(
            "upstream route snapshot is empty for model: {model} \
             (no model routes and no account routes loaded in routing catalog; \
             the routing cache may not have refreshed after admin configuration)"
        );
    }

    if account_group_bindings.matched_account_count() == 0 {
        return format!(
            "upstream route is not available for model: {model} \
             (account group '{group}' [id={group_id}] has no accounts bound \
             for api='{}' capability={:?}; {model_routes_loaded} model routes \
             and {account_routes_loaded} account routes are loaded in catalog, \
             but none are bound to this group with matching scope/capability)",
            query.api_code, query.capability
        );
    }

    if scoped_model_routes == 0 && scoped_account_routes == 0 {
        return format!(
            "upstream route is not available for model: {model} \
             (account group '{group}' [id={group_id}] has \
             {} bound accounts, but none have model routes or \
             account routes scoped to model '{model}')",
            account_group_bindings.matched_account_count()
        );
    }

    format!(
        "upstream route is not available for model: {model} \
         (group='{group}' [id={group_id}], \
         model_routes_loaded={model_routes_loaded}, \
         account_routes_loaded={account_routes_loaded}, \
         group_bound_accounts={}, \
         scoped_model_routes={scoped_model_routes}, \
         scoped_account_routes={scoped_account_routes})",
        account_group_bindings.matched_account_count()
    )
}

fn log_unavailable_model_route_diagnostics(
    query: &SelectUpstreamModelRouteQuery,
    model_routes_loaded: usize,
    account_routes_loaded: usize,
    account_group_bindings: &UpstreamAccountGroupBindings,
    scoped_model_routes: usize,
    scoped_account_routes: usize,
) {
    tracing::warn!(
        requested_model = %query.requested_model,
        catalog_key = %query.catalog_key,
        api_key_id = query.context.api_key_id,
        tenant_id = query.context.tenant_id,
        organization_id = query.context.organization_id,
        user_id = query.context.user_id,
        account_group_id = query.context.group_id,
        account_group_code = %query.context.group_code,
        capability = ?query.capability,
        model_routes_loaded,
        account_routes_loaded,
        matching_group_bound_accounts = account_group_bindings.matched_account_count(),
        scoped_model_routes,
        scoped_account_routes,
        "upstream route selection found no available model or upstream account route"
    );
}

fn upstream_account_group_bindings(
    routes: &[UpstreamAccountRoute],
    group_id: i64,
    api_scope_keys: &[&str],
    capability: RoutingCapability,
) -> UpstreamAccountGroupBindings {
    let mut bindings = UpstreamAccountGroupBindings {
        selected_account_group_id: Some(group_id),
        ..UpstreamAccountGroupBindings::default()
    };
    for route in routes {
        let route_bindings = route
            .account_group_bindings
            .iter()
            .filter(|binding| {
                if binding.account_group_id != group_id {
                    return false;
                }
                binding_matches_api_scope(binding, api_scope_keys)
                    && binding_matches_capability(binding, capability)
            })
            .cloned()
            .collect::<Vec<_>>();
        if !route_bindings.is_empty() {
            bindings.by_account.insert(route.account_id, route_bindings);
        }
    }
    bindings
}

fn binding_matches_api_scope(
    binding: &UpstreamAccountGroupBinding,
    api_scope_keys: &[&str],
) -> bool {
    if binding.api_scope.is_empty() {
        return true;
    }
    if api_scope_keys.is_empty() {
        return false;
    }
    binding.api_scope.iter().any(|scope| {
        api_scope_keys
            .iter()
            .any(|key| api_scope_value_matches_key(scope, key))
    })
}

fn api_scope_value_matches_key(scope: &str, key: &str) -> bool {
    let scope = normalize_api_scope_value(scope);
    let key = normalize_api_scope_value(key);
    if scope.is_empty() || key.is_empty() {
        return false;
    }
    if scope == "*" || scope == "all" || scope == key {
        return true;
    }
    key.starts_with(&format!("{scope}.")) || scope.starts_with(&format!("{key}."))
}

fn normalize_api_scope_value(value: &str) -> String {
    let normalized = value
        .trim()
        .trim_matches('/')
        .to_ascii_lowercase()
        .replace(['/', ':', '-'], ".");
    normalized
        .strip_prefix("api.")
        .unwrap_or(&normalized)
        .trim_matches('.')
        .to_owned()
}

/// Resource-scope keys a model-routed request may match.
///
/// The wire surface names the protocol (`openai.chat_completions`), while an
/// account group binding is authorized with the vendor-native resource code
/// (`deepseek.chat_completions`). Comparing only the wire code filters every
/// non-OpenAI vendor account out *before* the credential gate, so a fully
/// configured account is reported as "not bound for api=..." even though its
/// credential and membership are valid. Keep the wire code first (OpenAI /
/// relay accounts) and append the vendor-native equivalent derived from the
/// catalog key's vendor segment.
fn model_route_api_scope_keys(api_code: &str, catalog_key: &str) -> Vec<String> {
    let mut keys = vec![api_code.to_owned()];
    let Some(identity) = parse_model_catalog_identity(catalog_key) else {
        return keys;
    };
    let Some(suffix) = vendor_native_api_scope_suffix(api_code) else {
        return keys;
    };
    let native = format!("{}.{suffix}", identity.vendor_code.to_ascii_lowercase());
    if !keys.iter().any(|key| key.eq_ignore_ascii_case(&native)) {
        keys.push(native);
    }
    keys
}

/// Vendor-native suffix for a protocol-surface API code. Codes outside the
/// standardized chat/responses/embeddings/messages surfaces have no
/// vendor-native equivalent and must not be broadened (media routes already
/// use their own vendor-native api codes and selector).
fn vendor_native_api_scope_suffix(api_code: &str) -> Option<&'static str> {
    let normalized = api_code.trim().to_ascii_lowercase();
    match normalized.as_str() {
        "openai.chat_completions" | "chat_completions" => Some("chat_completions"),
        "openai.responses" | "responses" => Some("responses"),
        "openai.embeddings" | "embeddings" => Some("embeddings"),
        "anthropic.messages" | "messages" => Some("anthropic_messages"),
        _ => None,
    }
}

fn binding_matches_capability(
    binding: &UpstreamAccountGroupBinding,
    capability: RoutingCapability,
) -> bool {
    if binding.capabilities.is_empty() {
        return true;
    }
    let expected = capability_binding_codes(capability);
    binding.capabilities.iter().any(|value| {
        expected
            .iter()
            .any(|expected| value.trim().eq_ignore_ascii_case(expected))
    })
}

fn capability_binding_codes(capability: RoutingCapability) -> &'static [&'static str] {
    match capability {
        RoutingCapability::Chat => &["llm", "chat", "text"],
        RoutingCapability::Image => &["image"],
        RoutingCapability::Audio => &["audio", "sfx", "speech"],
        RoutingCapability::Music => &["music"],
        RoutingCapability::Video => &["video"],
        RoutingCapability::Embedding => &["llm", "embedding", "embeddings"],
        RoutingCapability::Rerank => &["llm", "rerank", "ranking"],
        RoutingCapability::Network => &["network", "http"],
    }
}

fn synthetic_model_route_from_account_route(
    query: &SelectUpstreamModelRouteQuery,
    route: &UpstreamAccountRoute,
    account_group_id: i64,
) -> ModelUpstreamRoute {
    let provider_model = matching_resource_entitlement(route, account_group_id, query)
        .and_then(|entitlement| entitlement.provider_native_model.as_deref())
        .map(str::to_owned)
        .unwrap_or_else(|| provider_native_model_from_query(query));
    let mut model_route = ModelUpstreamRoute::new_for_catalog_key(
        &query.catalog_key,
        &query.requested_model,
        &route.supplier_code,
        route.account_id,
        &provider_model,
    )
    .with_region_code(&route.region_code)
    .with_api_code(&query.api_code)
    .with_credential(
        route.credential_id,
        route.credential_rotation.clone(),
        route.credential_priority,
        route.credential_weight,
    )
    .with_upstream_endpoint(route.base_url.clone(), route.secret_ref.clone())
    .with_auth_profile(route.auth_profile.clone());
    model_route.timeout_ms = route.timeout_ms;
    model_route.retry_policy = route.retry_policy.clone();
    model_route
}

fn apply_upstream_account_route(
    route: ModelUpstreamRoute,
    account_route: &UpstreamAccountRoute,
) -> ModelUpstreamRoute {
    let mut route = route
        .with_region_code(&account_route.region_code)
        .with_credential(
            account_route.credential_id,
            account_route.credential_rotation.clone(),
            account_route.credential_priority,
            account_route.credential_weight,
        )
        .with_upstream_endpoint(
            account_route.base_url.clone(),
            account_route.secret_ref.clone(),
        )
        .with_auth_profile(account_route.auth_profile.clone());
    route.timeout_ms = account_route.timeout_ms;
    route.retry_policy = account_route.retry_policy.clone();
    route
}

/// Stable-orders priced candidates by upstream procurement cost.
///
/// Candidates without a published procurement price keep their planner order
/// behind the priced ones, so a price-book gap degrades to the previous
/// behavior instead of reordering traffic arbitrarily. Prices quoted in
/// different currencies are not comparable without an FX rate; the planner
/// order is then kept as-is.
fn order_routes_by_procurement_cost(
    routes: &mut [(Option<RouteProcurementCost>, ModelUpstreamRoute)],
) {
    let mut currencies = routes
        .iter()
        .filter_map(|(cost, _)| cost.as_ref().map(|cost| cost.currency.as_str()));
    let Some(currency) = currencies.next() else {
        return;
    };
    if currencies.any(|other| other != currency) {
        return;
    }
    routes.sort_by(|left, right| match (&left.0, &right.0) {
        (Some(left), Some(right)) => left.unit_price.cmp(&right.unit_price),
        (Some(_), None) => std::cmp::Ordering::Less,
        (None, Some(_)) => std::cmp::Ordering::Greater,
        (None, None) => std::cmp::Ordering::Equal,
    });
}

fn push_unique_model_route(routes: &mut Vec<ModelUpstreamRoute>, route: ModelUpstreamRoute) {
    if routes
        .iter()
        .any(|existing| same_model_route_target(existing, &route))
    {
        return;
    }
    routes.push(route);
}

fn same_model_route_target(left: &ModelUpstreamRoute, right: &ModelUpstreamRoute) -> bool {
    left.account_id == right.account_id
        && left.credential_id == right.credential_id
        && left.region_code == right.region_code
        && left.supplier_code == right.supplier_code
        && left.catalog_key == right.catalog_key
        && left.api_code == right.api_code
        && left.provider_model == right.provider_model
        && left.base_url == right.base_url
        && left.secret_ref == right.secret_ref
}

fn account_route_allows_model_request(
    route: &UpstreamAccountRoute,
    candidate: &RouteCandidate,
    query: &SelectUpstreamModelRouteQuery,
) -> bool {
    let Some(binding) = route
        .account_group_bindings
        .iter()
        .find(|binding| binding.account_group_id == candidate.account_group_id)
    else {
        return false;
    };
    match binding.resource_entitlements.as_deref() {
        None => true,
        Some(resource_entitlements) => resource_entitlements
            .iter()
            .any(|entitlement| resource_entitlement_matches_request(entitlement, query)),
    }
}

/// Model-less request path: the account's resource bindings must cover the
/// requested api resource. Model-scoped entitlements cannot be verified
/// without a model, so an account whose entitlements only name models is
/// never selected for an api-request-metered call (fail closed).
fn account_route_allows_api_resource(
    route: &UpstreamAccountRoute,
    query: &SelectUpstreamAccountRouteQuery,
) -> bool {
    let Some(binding) = route
        .account_group_bindings
        .iter()
        .find(|binding| binding.account_group_id == query.context.group_id)
    else {
        return false;
    };
    match binding.resource_entitlements.as_deref() {
        None => true,
        Some(resource_entitlements) => resource_entitlements
            .iter()
            .any(|entitlement| resource_entitlement_matches_api_request(entitlement, query)),
    }
}

fn resource_entitlement_matches_api_request(
    entitlement: &crate::domain::UpstreamResourceEntitlement,
    query: &SelectUpstreamAccountRouteQuery,
) -> bool {
    // Model-scoped constraints cannot be verified on a model-less request:
    // fail closed so an account whose entitlements only name models is never
    // picked for an api-request-metered call.
    if non_blank(entitlement.catalog_key.as_deref())
        || non_blank(entitlement.model.as_deref())
        || non_blank(entitlement.provider_native_model.as_deref())
    {
        return false;
    }
    let mut constrained = false;
    if let Some(vendor_code) = entitlement
        .vendor_code
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        let matches = parse_model_catalog_identity(&query.route_key)
            .map(|identity| {
                identity
                    .vendor_code
                    .eq_ignore_ascii_case(vendor_code.trim())
            })
            .unwrap_or(false);
        if !matches {
            return false;
        }
    }
    if let Some(api_code) = entitlement
        .api_code
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        if normalize_api_scope_value(api_code) != normalize_api_scope_value(&query.api_code) {
            return false;
        }
    }
    if let Some(modality) = entitlement
        .modality_code
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        if !capability_binding_codes(query.capability)
            .iter()
            .any(|expected| modality.trim().eq_ignore_ascii_case(expected))
        {
            return false;
        }
    }
    constrained
}

fn non_blank(value: Option<&str>) -> bool {
    value.map(str::trim).is_some_and(|value| !value.is_empty())
}

fn matching_resource_entitlement<'a>(
    route: &'a UpstreamAccountRoute,
    account_group_id: i64,
    query: &SelectUpstreamModelRouteQuery,
) -> Option<&'a crate::domain::UpstreamResourceEntitlement> {
    route
        .account_group_bindings
        .iter()
        .find(|binding| binding.account_group_id == account_group_id)?
        .resource_entitlements
        .as_deref()?
        .iter()
        .find(|entitlement| resource_entitlement_matches_request(entitlement, query))
}

fn resource_entitlement_matches_request(
    entitlement: &crate::domain::UpstreamResourceEntitlement,
    query: &SelectUpstreamModelRouteQuery,
) -> bool {
    let catalog_key = query.catalog_key.trim();
    let requested_model = query.requested_model.trim();
    let native_model = provider_native_model_from_query(query);
    let mut constrained = false;

    if let Some(value) = entitlement
        .catalog_key
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        let value = value.trim();
        // A resource entitlement may name the model by its canonical catalog
        // key (`deepseek/deepseek-flash`), by the bare model id operators often
        // configure for a vendor (`deepseek-flash`), or by the wire spelling
        // the request used. Matching only the exact catalog key would reject a
        // correctly configured bare-model entitlement as soon as routing is
        // addressed by `vendor/model`; a different *qualified* vendor key must
        // still not match, so the bare-model equivalence is limited to values
        // without a vendor segment.
        let bare_value = parse_model_catalog_identity(value).is_none();
        if !value.eq_ignore_ascii_case(catalog_key)
            && !value.eq_ignore_ascii_case(requested_model)
            && !(bare_value && value.eq_ignore_ascii_case(&native_model))
        {
            return false;
        }
    }
    if let Some(value) = entitlement
        .model
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        let value = value.trim();
        if !value.eq_ignore_ascii_case(requested_model)
            && !value.eq_ignore_ascii_case(catalog_key)
            && !value.eq_ignore_ascii_case(&native_model)
        {
            return false;
        }
    }
    if let Some(value) = entitlement
        .provider_native_model
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        if !value.trim().eq_ignore_ascii_case(&native_model) {
            return false;
        }
    }
    if let Some(vendor_code) = entitlement
        .vendor_code
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        let matches = parse_model_catalog_identity(catalog_key)
            .map(|identity| {
                identity
                    .vendor_code
                    .eq_ignore_ascii_case(vendor_code.trim())
            })
            .unwrap_or(false);
        if !matches {
            return false;
        }
    }
    if let Some(api_code) = entitlement
        .api_code
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        if normalize_api_scope_value(api_code) != normalize_api_scope_value(&query.api_code) {
            return false;
        }
    }
    if let Some(modality) = entitlement
        .modality_code
        .as_deref()
        .filter(|value| !value.trim().is_empty())
    {
        constrained = true;
        if !capability_binding_codes(query.capability)
            .iter()
            .any(|expected| modality.trim().eq_ignore_ascii_case(expected))
        {
            return false;
        }
    }

    constrained
}

fn model_route_matches_request_api(route: &ModelUpstreamRoute, requested_api_code: &str) -> bool {
    route
        .api_code
        .as_deref()
        .map(|api_code| api_scope_value_matches_key(api_code, requested_api_code))
        .unwrap_or(true)
}

fn provider_native_model_from_query(query: &SelectUpstreamModelRouteQuery) -> String {
    if let Some(native_model) = native_model_from_base_catalog_key(&query.catalog_key) {
        return native_model;
    }
    provider_native_model_id(&query.catalog_key)
}

fn native_model_from_base_catalog_key(value: &str) -> Option<String> {
    parse_model_catalog_identity(value).map(|identity| identity.model_id())
}

/// Returns `Some(rule)` when the account group's model access rules reject
/// the requested model (`"blacklist"` when a blacklist entry matches,
/// `"whitelist"` when a non-empty whitelist does not match), or `None` when
/// the request is allowed. The blacklist wins over the whitelist. An entry
/// with an empty `models` list covers every model of the vendor, and an
/// entry matches only when the request's model vendor is known and equals the
/// entry vendor; model names compare case-insensitively against the requested
/// model.
///
/// 请求侧判定请使用 [`model_access_forbidden_reason_for_spellings`]：黑白名单
/// 按**全部拼写**匹配，防止冒号/OpenRouter wire 格式绕过黑名单或被白名单误拒。
pub fn model_access_forbidden_reason(
    vendor_code: Option<&str>,
    requested_model: &str,
    access: &AccountGroupModelAccess,
) -> Option<&'static str> {
    model_access_forbidden_reason_lists(
        vendor_code,
        &[requested_model.to_owned()],
        &access.blacklist,
        &access.whitelist,
    )
}

/// 请求侧黑白名单判定：条目模型名与请求的**全部拼写**做不区分大小写比较
/// （原始请求名、分隔符归一化名、目录键、规范裸模型名）。名单由管理端按
/// 规范名配置，而客户端可能以任意 wire 格式传同一模型——只按原始名匹配
/// 会让别名拼写绕过黑名单（访问控制失效）或被白名单误拒。
pub fn model_access_forbidden_reason_for_spellings(
    vendor_code: Option<&str>,
    requested_model_spellings: &[String],
    access: &AccountGroupModelAccess,
) -> Option<&'static str> {
    model_access_forbidden_reason_lists(
        vendor_code,
        requested_model_spellings,
        &access.blacklist,
        &access.whitelist,
    )
}

/// 底层判定：黑名单命中返回 "blacklist"；白名单非空且未覆盖返回 "whitelist"。
/// 分组级与供应商级黑白名单共用（两者条目结构与语义一致）。条目命中 =
/// vendor 相等且（条目 models 为空或与**任一**请求拼写匹配）。
pub fn model_access_forbidden_reason_lists(
    vendor_code: Option<&str>,
    requested_model_spellings: &[String],
    blacklist: &[crate::ports::VendorModelListEntry],
    whitelist: &[crate::ports::VendorModelListEntry],
) -> Option<&'static str> {
    let entry_matches = |entry: &crate::ports::VendorModelListEntry| {
        vendor_code
            .map(|vendor| vendor.trim().eq_ignore_ascii_case(entry.vendor_code.trim()))
            .unwrap_or(false)
            && (entry.models.is_empty()
                || entry.models.iter().any(|model| {
                    requested_model_spellings
                        .iter()
                        .any(|requested| model.trim().eq_ignore_ascii_case(requested.trim()))
                }))
    };
    if blacklist.iter().any(entry_matches) {
        return Some("blacklist");
    }
    if !whitelist.is_empty() && !whitelist.iter().any(entry_matches) {
        return Some("whitelist");
    }
    None
}

/// 请求模型名的**全部可匹配拼写**（去重、保序）：原始请求名 → 分隔符归一
/// 化名 → 目录键（显式传入或按归一化名唯一解析）→ 规范裸模型名。
///
/// 黑白名单与映射规则等按模型名匹配的面都应使用全集匹配：管理端按规范
/// 名配置，客户端却可能以任意 wire 格式传同一模型。
pub(crate) fn model_access_spellings<C>(
    catalog: &C,
    requested_model: &str,
    catalog_key: Option<&str>,
) -> Vec<String>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let requested_model = requested_model.trim();
    let mut spellings: Vec<String> = Vec::new();
    let push = |spellings: &mut Vec<String>, value: &str| {
        let value = value.trim();
        if !value.is_empty() && !spellings.iter().any(|existing| existing == value) {
            spellings.push(value.to_owned());
        }
    };
    push(&mut spellings, requested_model);
    let normalized = normalize_wire_model_id(requested_model);
    push(&mut spellings, &normalized);
    let key = catalog_key
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_owned)
        .or_else(|| {
            let keys = catalog.model_catalog_keys_by_name(&normalized);
            (keys.len() == 1).then(|| keys.into_iter().next().expect("len checked"))
        });
    if let Some(key) = key {
        push(&mut spellings, &key);
        if let Some(model) = catalog.find_model(&key) {
            push(&mut spellings, &model.model);
        }
    }
    spellings
}

pub fn model_access_forbidden_message(
    rule: &str,
    requested_model: &str,
    group_code: &str,
) -> String {
    match rule {
        "blacklist" => format!(
            "model {requested_model} is forbidden by account group {group_code} (model blacklist)"
        ),
        _ => format!(
            "model {requested_model} is not allowed by account group {group_code} (model whitelist)"
        ),
    }
}

/// 请求模型的厂商代码（请求级一次解析；所有按模型匹配的门禁共用）。
///
/// 解析顺序：显式目录键 → 请求名唯一解析的目录模型 → 目录键/归一化请求名
/// 的 `vendor/model` 前缀。第三步是此前缺失的兜底：provider-native 预置键
/// （`supplier/<model>`）或已下线目录行时 `find_model` 落空，厂商仍可从键
/// 前缀得到；此前厂商为 `None` 会让黑名单条目永远不命中（条目匹配要求
/// vendor 相等），等于别名绕过访问控制。仍解析不出时返回 `None`，由调用方
/// 按各自语义处理（支持范围放行、黑名单不命中、白名单非空则拒绝）。
pub(crate) fn resolve_model_vendor_code<C>(
    catalog: &C,
    requested_model: &str,
    catalog_key: Option<&str>,
) -> Option<String>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let key = catalog_key.map(str::trim).filter(|value| !value.is_empty());
    if let Some(vendor) = key
        .and_then(|key| catalog.find_model(key))
        .map(|model| model.vendor_code)
        .filter(|vendor| !vendor.trim().is_empty())
    {
        return Some(vendor);
    }
    let normalized = normalize_wire_model_id(requested_model);
    let keys = catalog.model_catalog_keys_by_name(&normalized);
    if keys.len() == 1 {
        if let Some(vendor) = catalog
            .find_model(&keys[0])
            .map(|model| model.vendor_code)
            .filter(|vendor| !vendor.trim().is_empty())
        {
            return Some(vendor);
        }
    }
    key.and_then(parse_model_catalog_identity)
        .map(|identity| identity.vendor_code)
        .filter(|vendor| !vendor.trim().is_empty())
        .or_else(|| {
            parse_model_catalog_identity(&normalized)
                .map(|identity| identity.vendor_code)
                .filter(|vendor| !vendor.trim().is_empty())
        })
}

/// 分组支持范围（`supported_vendors` / `supported_models`）门禁。
///
/// 固定分组请求没有“换一个分组再试”的余地：当分组声明了供应范围、而请求
/// 模型不在其中时，直接返回“该分组不提供此模型”的失败，避免把请求派发到
/// 一个并不供应此模型的分组账号上。未声明范围（`unconstrained`）继续放行，
/// 保持历史行为。vendor 无法解析时同样放行：支持范围是供应声明，不是封禁，
/// 解析失败不应把请求误判为禁止。
pub fn account_group_support_rejection<C>(
    catalog: &C,
    group_id: i64,
    group_code: &str,
    requested_model: &str,
    catalog_key: Option<&str>,
) -> Option<String>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let scope = catalog.account_group_support_scope(group_id)?;
    if scope.is_unconstrained() {
        return None;
    }
    let vendor_code = resolve_model_vendor_code(catalog, requested_model, catalog_key)?;
    let mut spellings = model_access_spellings(catalog, requested_model, catalog_key);
    let key = catalog_key
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_owned)
        .or_else(|| {
            let normalized = normalize_wire_model_id(requested_model);
            let keys = catalog.model_catalog_keys_by_name(&normalized);
            (keys.len() == 1).then(|| keys[0].clone())
        });
    if let Some(canonical) = key
        .as_deref()
        .and_then(|key| catalog.find_model(key))
        .map(|model| model.model.clone())
    {
        if !spellings.iter().any(|spelling| spelling == &canonical) {
            spellings.push(canonical);
        }
    }
    account_group_support_rejection_for_spellings(
        catalog,
        group_id,
        group_code,
        requested_model,
        Some(&vendor_code),
        &spellings,
    )
}

/// [`account_group_support_rejection`] 的判定本体：厂商与拼写由调用方一次
/// 提取后传入（模型优先筛选逐组调用时避免重复解析目录）。
fn account_group_support_rejection_for_spellings<C>(
    catalog: &C,
    group_id: i64,
    group_code: &str,
    requested_model: &str,
    vendor_code: Option<&str>,
    spellings: &[String],
) -> Option<String>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let scope = catalog.account_group_support_scope(group_id)?;
    if scope.is_unconstrained() {
        return None;
    }
    let vendor_code = vendor_code
        .map(str::trim)
        .filter(|value| !value.is_empty())?;
    if spellings.is_empty() {
        return None;
    }
    if spellings
        .iter()
        .any(|spelling| scope.allows(vendor_code, spelling))
    {
        return None;
    }
    Some(format!(
        "model {requested_model} is not declared in account group {group_code} supported model list (vendor {vendor_code})"
    ))
}

/// 分组成员级支持模型（`ai_upstream_account_group_member.supported_models`）
/// 门禁：分组已通过支持范围筛选后，再按成员声明决定哪些账号留在候选池里。
///
/// * 成员未配置（`None` 或空声明）→ 全部支持，分组声明继续兜底；
/// * 成员已配置 → 以成员声明为准：只有声明覆盖该模型的账号才可用。
///
/// 与分组级支持范围一致，这是供应声明而不是封禁：vendor 或模型拼写无法解析
/// 时放行，避免把未知模型误判为“不提供”。
pub(crate) fn account_group_member_allows_model<C>(
    catalog: &C,
    group_id: i64,
    account_id: i64,
    vendor_code: Option<&str>,
    spellings: &[String],
) -> bool
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let Some(scope) = catalog.account_group_member_support_scope(group_id, account_id) else {
        return true;
    };
    if scope.is_unconstrained() {
        return true;
    }
    let Some(vendor_code) = vendor_code.map(str::trim).filter(|value| !value.is_empty()) else {
        return true;
    };
    if spellings.is_empty() {
        return true;
    }
    spellings
        .iter()
        .any(|spelling| scope.allows(vendor_code, spelling))
}

#[cfg(test)]
mod pricing_dimension_tests {
    use super::{is_video_meter, output_type_for_meter};
    use crate::domain::BillingMeter;

    #[test]
    fn only_video_meters_consult_the_video_tier_table() {
        // 视频档位（`ai_model_video_profile`）只为视频成片建模。图像、音频、
        // LLM 计量单位去问它只会拿到误导性的"该计量单位无档位条件费率"缺口——
        // 实况 `nano_banana.image_generation` 就是这样被引偏的：模型是图像模型
        // （没有 video profile），而它的费率按 `output_type` 而不是视频档位报价。
        for meter in [
            BillingMeter::VideoOutputSecond,
            BillingMeter::VideoInputSecond,
            BillingMeter::VideoOutputToken,
            BillingMeter::VideoInputToken,
            BillingMeter::VideoResult,
        ] {
            assert!(is_video_meter(&meter), "{}", meter.code());
        }
        for meter in [
            BillingMeter::ImageOutputToken,
            BillingMeter::ImageResult,
            BillingMeter::LlmInputToken,
            BillingMeter::LlmOutputToken,
            BillingMeter::AudioOutputSecond,
            BillingMeter::TtsInputCharacter,
            BillingMeter::ApiRequest,
        ] {
            assert!(!is_video_meter(&meter), "{}", meter.code());
        }
    }

    #[test]
    fn image_output_meters_inject_the_image_output_type_dimension() {
        // 实况 `google/gemini-3-pro-image`：`image_output_token` 的 active 费率带
        // `output_type eq image`。不注入这一维度时费率被条件过滤挡掉，失败信息只说
        // "某模型某计量单位无价"，读起来像目录缺口，实际是预检少给了一个维度。
        assert_eq!(
            output_type_for_meter(&BillingMeter::ImageOutputToken),
            Some("image")
        );
        assert_eq!(
            output_type_for_meter(&BillingMeter::ImageResult),
            Some("image")
        );
        assert_eq!(
            output_type_for_meter(&BillingMeter::ImageInputToken),
            Some("image_input")
        );
        assert_eq!(
            output_type_for_meter(&BillingMeter::VideoOutputSecond),
            Some("video")
        );
        assert_eq!(
            output_type_for_meter(&BillingMeter::VideoInputSecond),
            Some("video_input")
        );
        assert_eq!(
            output_type_for_meter(&BillingMeter::AudioOutputSecond),
            Some("audio")
        );
        // LLM / API 类计量单位的费率不带这一维度，返回 `None` 以免凭空注入条件
        // 把本来无条件的费率过滤掉。
        for meter in [
            BillingMeter::LlmInputToken,
            BillingMeter::LlmOutputToken,
            BillingMeter::ApiRequest,
            BillingMeter::EmbeddingInputToken,
            BillingMeter::RerankSearch,
        ] {
            assert_eq!(output_type_for_meter(&meter), None, "{}", meter.code());
        }
    }
}

#[cfg(test)]
mod model_access_spellings_tests {
    use super::{
        account_group_member_allows_model, account_group_support_rejection,
        model_access_forbidden_reason_for_spellings, model_access_spellings, AccountGroupModelAccess,
    };
    use crate::domain::{AccountGroupSupportScope, AiModel, SupportedModelEntry};
    use crate::infrastructure::InMemoryPricingCatalog;
    use crate::ports::VendorModelListEntry;

    fn access_with_blacklist_entry(entry: VendorModelListEntry) -> AccountGroupModelAccess {
        AccountGroupModelAccess {
            group_id: 10,
            blacklist: vec![entry],
            whitelist: Vec::new(),
        }
    }

    #[test]
    fn wire_format_spellings_match_access_lists() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_model(AiModel::new(
            "claude-opus-4-5",
            "Claude Opus 4.5",
            "anthropic",
            vec!["chat"],
        ));
        // 名单按规范裸模型名配置（管理端口径）。
        let access = access_with_blacklist_entry(VendorModelListEntry {
            vendor_code: "anthropic".to_owned(),
            models: vec!["claude-opus-4-5".to_owned()],
        });

        // 冒号/全角冒号/点号 wire 格式与规范拼写同样命中黑名单——别名拼写
        // 不得绕过访问控制。
        for requested in [
            "claude-opus-4-5",
            "anthropic:claude-opus-4.5",
            "anthropic：claude-opus-4.5",
            "anthropic/claude-opus-4.5",
        ] {
            let spellings = model_access_spellings(&catalog, requested, None);
            assert_eq!(
                Some("blacklist"),
                model_access_forbidden_reason_for_spellings(Some("anthropic"), &spellings, &access),
                "requested: {requested}"
            );
        }
        // 目录外模型不误伤。
        let spellings = model_access_spellings(&catalog, "anthropic:claude-opus-9-9", None);
        assert_eq!(
            None,
            model_access_forbidden_reason_for_spellings(Some("anthropic"), &spellings, &access)
        );
        // vendor 大小写/空白由同一条名单判定吸收（历史数据可能未归一化）。
        assert_eq!(
            Some("blacklist"),
            model_access_forbidden_reason_for_spellings(
                Some(" Anthropic "),
                &model_access_spellings(&catalog, "claude-opus-4-5", None),
                &access
            )
        );
    }

    #[test]
    fn support_scope_checks_declared_vendor_and_model() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_model(AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]));
        catalog.add_model(AiModel::new(
            "gpt-4o-mini",
            "GPT-4o mini",
            "openai",
            vec!["chat"],
        ));
        catalog.set_account_group_support_scope(
            10,
            AccountGroupSupportScope::new(
                &[],
                vec![SupportedModelEntry::new(
                    "openai",
                    vec!["gpt-4o".to_owned()],
                )],
            ),
        );
        assert_eq!(
            None,
            account_group_support_rejection(
                &catalog,
                10,
                "group-a",
                "gpt-4o",
                Some("openai/gpt-4o"),
            )
        );
        let rejection = account_group_support_rejection(
            &catalog,
            10,
            "group-a",
            "gpt-4o-mini",
            Some("openai/gpt-4o-mini"),
        )
        .expect("unlisted model is outside the declared support scope");
        assert!(rejection.contains("not declared in account group group-a"));

        // vendor-only entry covers every model of that vendor.
        catalog.set_account_group_support_scope(
            10,
            AccountGroupSupportScope::new(&["openai"], Vec::new()),
        );
        assert_eq!(
            None,
            account_group_support_rejection(
                &catalog,
                10,
                "group-a",
                "gpt-4o-mini",
                Some("openai/gpt-4o-mini"),
            )
        );
        // 未声明任何范围时永远放行。
        catalog.set_account_group_support_scope(10, AccountGroupSupportScope::unconstrained());
        assert_eq!(
            None,
            account_group_support_rejection(
                &catalog,
                10,
                "group-a",
                "some-unknown-model",
                Some("openai/some-unknown-model"),
            )
        );
    }

    #[test]
    fn spellings_collect_raw_normalized_key_and_bare_forms() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_model(AiModel::new(
            "claude-opus-4-5",
            "Claude Opus 4.5",
            "anthropic",
            vec!["chat"],
        ));
        // 显式目录键：四段拼写齐全。
        let spellings = model_access_spellings(
            &catalog,
            "anthropic:claude-opus-4.5",
            Some("anthropic/claude-opus-4-5"),
        );
        assert_eq!(
            vec![
                "anthropic:claude-opus-4.5".to_owned(),
                "anthropic/claude-opus-4.5".to_owned(),
                "anthropic/claude-opus-4-5".to_owned(),
                "claude-opus-4-5".to_owned(),
            ],
            spellings
        );
        // 无目录键时按归一化名唯一解析补全。
        let spellings = model_access_spellings(&catalog, "anthropic：claude-opus-4.5", None);
        assert!(spellings.contains(&"anthropic/claude-opus-4-5".to_owned()));
        assert!(spellings.contains(&"claude-opus-4-5".to_owned()));
        // 空请求名保持空。
        assert!(model_access_spellings(&catalog, "   ", None).is_empty());
    }

    #[test]
    fn member_support_scope_narrows_only_configured_memberships() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_model(AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]));
        catalog.set_account_group_member_support_scope(
            10,
            1,
            AccountGroupSupportScope::new(
                &[],
                vec![SupportedModelEntry::new(
                    "openai",
                    vec!["gpt-4o".to_owned()],
                )],
            ),
        );
        let allowed = model_access_spellings(&catalog, "gpt-4o", Some("openai/gpt-4o"));
        let denied = model_access_spellings(&catalog, "gpt-4", Some("openai/gpt-4"));
        assert!(account_group_member_allows_model(
            &catalog,
            10,
            1,
            Some("openai"),
            &allowed
        ));
        assert!(!account_group_member_allows_model(
            &catalog,
            10,
            1,
            Some("openai"),
            &denied
        ));
        // A membership without its own declaration keeps the group fallback.
        assert!(account_group_member_allows_model(
            &catalog,
            10,
            2,
            Some("openai"),
            &denied
        ));
        // An unresolvable vendor/model is a supply declaration, not a ban.
        assert!(account_group_member_allows_model(
            &catalog,
            10,
            1,
            None,
            &denied
        ));
    }
}

#[cfg(test)]
mod model_route_scope_key_tests {
    use super::model_route_api_scope_keys;

    #[test]
    fn openai_chat_surface_also_matches_the_vendor_native_chat_scope() {
        // The regression: a DeepSeek account authorized with
        // `deepseek.chat_completions` must remain selectable when the
        // OpenAI-compatible `/v1/chat/completions` surface names
        // `openai.chat_completions`.
        assert_eq!(
            vec![
                "openai.chat_completions".to_owned(),
                "deepseek.chat_completions".to_owned(),
            ],
            model_route_api_scope_keys("openai.chat_completions", "deepseek/deepseek-flash")
        );
    }

    #[test]
    fn anthropic_surface_also_matches_the_vendor_native_messages_scope() {
        assert_eq!(
            vec![
                "anthropic.messages".to_owned(),
                "deepseek.anthropic_messages".to_owned(),
            ],
            model_route_api_scope_keys("anthropic.messages", "deepseek/deepseek-flash")
        );
    }

    #[test]
    fn openai_vendor_does_not_duplicate_the_wire_code() {
        assert_eq!(
            vec!["openai.chat_completions".to_owned()],
            model_route_api_scope_keys("openai.chat_completions", "openai/gpt-5.5")
        );
    }

    #[test]
    fn non_protocol_api_code_keeps_only_the_wire_key() {
        // Media / vendor-native surfaces must not be broadened: they already
        // select with the vendor-native api code.
        assert_eq!(
            vec!["deepseek.web_search".to_owned()],
            model_route_api_scope_keys("deepseek.web_search", "deepseek/deepseek-flash")
        );
    }

    #[test]
    fn non_catalog_key_keeps_only_the_wire_key() {
        assert_eq!(
            vec!["openai.chat_completions".to_owned()],
            model_route_api_scope_keys("openai.chat_completions", "deepseek-flash")
        );
    }
}

#[cfg(test)]
mod procurement_cost_ordering_tests {
    use super::{order_routes_by_procurement_cost, RouteProcurementCost};
    use crate::domain::{DecimalValue, ModelUpstreamRoute};

    fn route(account_id: i64) -> ModelUpstreamRoute {
        ModelUpstreamRoute::new_for_catalog_key(
            "deepseek/deepseek-flash",
            "deepseek-flash",
            "deepseek",
            account_id,
            "deepseek-flash",
        )
    }

    fn cost(currency: &str, unit_price: &str) -> RouteProcurementCost {
        RouteProcurementCost {
            currency: currency.to_owned(),
            unit_price: DecimalValue::parse(unit_price).expect("decimal"),
        }
    }

    fn account_order(routes: &[(Option<RouteProcurementCost>, ModelUpstreamRoute)]) -> Vec<i64> {
        routes.iter().map(|(_, route)| route.account_id).collect()
    }

    #[test]
    fn cheapest_procurement_price_wins_and_unpriced_candidates_trail() {
        let mut routes = vec![
            (Some(cost("USD", "0.90")), route(11)),
            (None, route(12)),
            (Some(cost("USD", "0.30")), route(13)),
            (Some(cost("USD", "0.60")), route(14)),
        ];

        order_routes_by_procurement_cost(&mut routes);

        assert_eq!(vec![13, 14, 11, 12], account_order(&routes));
    }

    #[test]
    fn candidates_share_the_planner_order_when_no_procurement_price_exists() {
        let mut routes = vec![(None, route(21)), (None, route(22)), (None, route(23))];

        order_routes_by_procurement_cost(&mut routes);

        assert_eq!(vec![21, 22, 23], account_order(&routes));
    }

    #[test]
    fn mixed_currency_prices_are_not_ranked() {
        // Comparing USD and CNY unit prices without an FX rate would silently
        // prefer whichever number is smaller; keep the planner order instead.
        let mut routes = vec![
            (Some(cost("USD", "0.90")), route(31)),
            (Some(cost("CNY", "0.10")), route(32)),
        ];

        order_routes_by_procurement_cost(&mut routes);

        assert_eq!(vec![31, 32], account_order(&routes));
    }
}
