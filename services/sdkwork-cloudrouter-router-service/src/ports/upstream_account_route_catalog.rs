use std::sync::Arc;

use crate::domain::{
    model_alias_probes, model_matches_alias_probe, normalize_wire_model_id, AiModel, BillingMeter,
    ModelMappingRule, ResolveModelMappingContext, UpstreamAccountRoute,
};
use crate::ports::AdminLlmProtocolConfig;

use super::{PricingCatalog, PricingDefaultRegionProvider};

/// 账号级 Base URL 配置快照：账号覆盖（默认 + 各协议）与供应商协议 URL。
/// 运行时按「账号配置 > 供应商配置 > 端点」的优先级解析调用地址：
/// - LLM（协议 P）：account.protocols[P] → account.default → supplier.protocols[P] → 端点解析结果
/// - 非 LLM / 无协议：account.default → supplier.default → 端点解析结果
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct AccountBaseUrlConfig {
    pub account_default_base_url: Option<String>,
    pub account_protocol_base_urls: Vec<AdminLlmProtocolConfig>,
    pub supplier_protocol_base_urls: Vec<AdminLlmProtocolConfig>,
}

/// Cumulative per-gate account counts describing why
/// `load_upstream_account_routes` returned no rows.
///
/// Each count follows the same dependency chain as the snapshot load SQL and
/// is cumulative: an account must pass every preceding gate to be counted in
/// a later one. The first count that drops below its predecessor marks the
/// gate blocking the whole pool (most often: zero active credentials).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct UpstreamRouteGateDiagnosis {
    pub enabled_suppliers: i64,
    pub enabled_accounts: i64,
    pub auth_method_matched_accounts: i64,
    pub active_credential_accounts: i64,
    pub group_member_accounts: i64,
    pub base_url_resolvable_accounts: i64,
}

impl UpstreamRouteGateDiagnosis {
    /// `(label, count)` pairs in gate order, matching the load-SQL join chain.
    pub fn gates(&self) -> [(&'static str, i64); 6] {
        [
            ("enabled_suppliers", self.enabled_suppliers),
            ("enabled_accounts", self.enabled_accounts),
            ("auth_method_matches", self.auth_method_matched_accounts),
            ("active_credentials", self.active_credential_accounts),
            ("group_members", self.group_member_accounts),
            ("base_url_resolvable", self.base_url_resolvable_accounts),
        ]
    }

    /// First gate whose count reaches zero after a non-zero predecessor, plus
    /// the operator-facing remediation hint for it. `None` means no single
    /// gate explains the empty pool (either everything is zero — nothing was
    /// configured at all — or every gate passes, which points at a data
    /// inconsistency worth escalating).
    pub fn blocking_gate(&self) -> Option<(&'static str, &'static str)> {
        let mut previous_count: Option<i64> = None;
        for (label, count) in self.gates() {
            let blocked_by_this_gate = count == 0 && previous_count.is_some_and(|c| c > 0);
            if blocked_by_this_gate {
                return Some((label, Self::hint_for(label)));
            }
            if count == 0 {
                return None;
            }
            previous_count = Some(count);
        }
        None
    }

    /// Compact operator-facing summary appended to the empty-snapshot error.
    pub fn summary(&self) -> String {
        let chain = self
            .gates()
            .iter()
            .map(|(label, count)| format!("{label}={count}"))
            .collect::<Vec<_>>()
            .join(", ");
        match self.blocking_gate() {
            Some((label, hint)) => {
                format!("routing account-pool gates [{chain}] block at '{label}'; {hint}")
            }
            // No single blocking gate: report the raw chain without a cache
            // hint so operators investigate data/SQL consistency instead.
            None => format!("routing account-pool gates [{chain}]"),
        }
    }

    fn hint_for(label: &str) -> &'static str {
        match label {
            "enabled_suppliers" => "enable an upstream supplier (status=1) that can serve requests",
            "enabled_accounts" => "create or enable an upstream account under an enabled supplier",
            "auth_method_matches" => {
                "enable a matching auth method on the supplier \
                 (account.auth_method_code must equal an enabled supplier auth method)"
            }
            "active_credentials" => {
                "create an active credential for the upstream account \
                 (non-expiring or valid expiresAt, non-blank secret)"
            }
            "group_members" => {
                "add the account to an account group as an enabled member \
                 within its effective period"
            }
            "base_url_resolvable" => {
                "configure a base_url via an enabled endpoint, the supplier \
                 default/protocols, or the account default/protocols"
            }
            _ => "inspect the routing catalog configuration",
        }
    }
}

/// One vendor + model list entry of an account group's model access rule:
/// `vendor_code` is the model vendor, `models` are the model names (an empty
/// list means every model of the vendor).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct VendorModelListEntry {
    pub vendor_code: String,
    pub models: Vec<String>,
}

/// Group-level model access control loaded from `ai_model_access_policy`
/// (`scope_type = 'account_group'`; `deny` rows aggregate to `blacklist`,
/// `allow` rows to `whitelist`). The blacklist forbids the whole group from
/// serving matching models; the whitelist (when non-empty) restricts the
/// group to matching models only. The blacklist wins over the whitelist.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AccountGroupModelAccess {
    pub group_id: i64,
    pub blacklist: Vec<VendorModelListEntry>,
    pub whitelist: Vec<VendorModelListEntry>,
}

/// Supplier-level model access control loaded from `ai_model_access_policy`
/// (`scope_type = 'supplier'`; `deny` rows → `blacklist`, `allow` rows →
/// `whitelist`). Same shape and semantics as the group level, scoped to the
/// supplier: models denied for the supplier cannot be routed through any of
/// its accounts.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SupplierModelAccess {
    pub supplier_code: String,
    pub blacklist: Vec<VendorModelListEntry>,
    pub whitelist: Vec<VendorModelListEntry>,
}

/// Account-level model access control loaded from `ai_model_access_policy`
/// (`scope_type = 'account'`; `deny` rows → `blacklist`, `allow` rows →
/// `whitelist`). Same shape and semantics as the group/supplier levels, scoped
/// to the single upstream account: models denied for the account cannot be
/// served by it even when the group and supplier allow them.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AccountModelAccess {
    pub account_id: i64,
    pub blacklist: Vec<VendorModelListEntry>,
    pub whitelist: Vec<VendorModelListEntry>,
}

/// 目录对「某个模型的某个计量单位」的视频计价档位裁决结果。
///
/// 由 `UpstreamAccountRouteCatalog::video_pricing_tier` 返回。`tier_code` 非空
/// 当且仅当目录的档位声明与费率报价**相交**；否则 `gap` 说明两处目录数据哪里
/// 对不上，调用方据此报精确缺口，而不是猜一个档位。
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct VideoPricingTierDecision {
    /// 目录声明且该计量单位确有费率的档位。`None` = 无法确定。
    pub tier_code: Option<String>,
    /// 该计量单位下目录实际报价的档位全集（已排序），仅供诊断。
    pub priced_tier_codes: Vec<String>,
    /// 该模型该生成模式下目录声明的档位全集（已排序），仅供诊断。
    pub declared_tier_codes: Vec<String>,
    /// 无法确定档位的原因。`tier_code` 为 `Some` 时必为 `None`。
    pub gap: Option<VideoPricingTierGap>,
}

impl VideoPricingTierDecision {
    /// 目录未携带档位/费率表时的"未知"结果（内存目录默认实现）。
    pub fn unknown() -> Self {
        Self::default()
    }

    pub fn tier_code(&self) -> Option<&str> {
        self.tier_code.as_deref()
    }

    /// 面向调用失败信息的一句话缺口说明。已确定档位时返回 `None`。
    pub fn gap_description(&self) -> Option<String> {
        let gap = self.gap.as_ref()?;
        let priced = join_tier_codes(&self.priced_tier_codes);
        let declared = join_tier_codes(&self.declared_tier_codes);
        Some(match gap {
            VideoPricingTierGap::ApiCodeIsNotAGenerationMode { api_code } => format!(
                "sdkwork-models models no generation mode for api code {api_code}, so no video pricing profile can match it"
            ),
            VideoPricingTierGap::NoProfileForGenerationMode { generation_mode } => format!(
                "sdkwork-models declares no video pricing profile for generation mode {generation_mode} on this model"
            ),
            VideoPricingTierGap::MeterHasNoTierConditionedRate { meter } => format!(
                "sdkwork-models publishes no tier_code-conditioned rate for meter {meter} on this model, so every declared tier ({declared}) is unpriceable"
            ),
            VideoPricingTierGap::DeclaredTierNotPriced { .. } => format!(
                "sdkwork-models declares tier(s) {declared} for this generation mode but publishes rates only for tier(s) {priced}, so no declared tier can be selected"
            ),
        })
    }
}

/// 目录两处档位数据对不上的具体形态。
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum VideoPricingTierGap {
    /// api code 的最后一段不是目录的 `generationMode` 词汇（例如
    /// `kling.avatar`、`kling.motion_control`）。目录没有为这类端点建模档位。
    ApiCodeIsNotAGenerationMode { api_code: String },
    /// api code 对应上了生成模式，但该模型在这个模式下没有 profile。
    NoProfileForGenerationMode { generation_mode: String },
    /// 该计量单位在该模型下没有任何带 `tier_code` 条件的费率。
    MeterHasNoTierConditionedRate { meter: String },
    /// profile 声明的档位与费率报价的档位不相交。
    DeclaredTierNotPriced {
        declared: Vec<String>,
        priced: Vec<String>,
    },
}

/// `["a", "b"]`、`[]`、`["a", …+3]`：既给出可核对的前几项，又不让错误信息无界。
fn join_tier_codes(codes: &[String]) -> String {
    const SHOWN: usize = 6;
    if codes.is_empty() {
        return "[]".to_owned();
    }
    let head = codes
        .iter()
        .take(SHOWN)
        .cloned()
        .collect::<Vec<_>>()
        .join(", ");
    if codes.len() > SHOWN {
        format!("[{head}, …+{}]", codes.len() - SHOWN)
    } else {
        format!("[{head}]")
    }
}

pub trait UpstreamAccountRouteCatalog: PricingCatalog + PricingDefaultRegionProvider {
    fn shared_upstream_account_routes(&self) -> Arc<[UpstreamAccountRoute]>;

    /// Returns every upstream account group together with the modality scope it
    /// declares (`ai_upstream_account_group.group_type` / `modalities`).
    ///
    /// Session (auth-token) traffic uses this to pick the subject's default
    /// account pool **for the requested modality**; the API-key channel keeps
    /// using the key's own bound group. The default implementation degrades
    /// every group to the `mixed` scope, which preserves the pre-modality
    /// behaviour for catalogs that do not expose the columns (in-memory test
    /// catalogs, compatibility wrappers).
    fn list_session_account_groups(&self) -> Vec<crate::domain::SessionAccountGroup> {
        self.list_upstream_account_groups()
            .into_iter()
            .map(crate::domain::SessionAccountGroup::from_group)
            .collect()
    }

    /// Returns the user-scoped model → account-group rules
    /// (`ai_user_account_group_route`) loaded into the snapshot.
    ///
    /// Session traffic consults them before the account-level default group;
    /// the default implementation returns an empty list so catalogs that do not
    /// carry the table (in-memory test catalogs, compatibility wrappers) keep
    /// the pre-existing routing behaviour exactly.
    fn list_user_account_group_routes(&self) -> Vec<crate::domain::UserAccountGroupRoute> {
        Vec::new()
    }

    /// Ids of the account groups that **declare support** for any of
    /// `model_keys` (a request's bare model id and/or catalog key spellings).
    ///
    /// This is the routing hot path's candidate pool: a group that does not
    /// declare the model is simply not a place this request can be served, so
    /// the selector narrows to these groups before touching account routes.
    ///
    /// An **empty** result means "no group declares anything for this model" —
    /// callers must treat that as "unconstrained" and fall back to the previous
    /// behaviour instead of failing. A deployment that never configured support
    /// ranges therefore routes exactly as it did before the feature existed.
    ///
    /// This is a supply declaration, not access control: exclusion here never
    /// produces a `ModelForbidden`. The model blacklist/whitelist still decides
    /// rejection once a group is chosen.
    fn supported_group_ids_for_model(&self, model_keys: &[&str]) -> std::collections::BTreeSet<i64> {
        let _ = model_keys;
        std::collections::BTreeSet::new()
    }

    /// The support scope an account group declares, or `None` when this catalog
    /// does not carry support scopes at all.
    ///
    /// Catalogs that return `None` are treated as "every group is
    /// unconstrained", which preserves the pre-feature behaviour for in-memory
    /// test catalogs and compatibility wrappers.
    fn account_group_support_scope(
        &self,
        group_id: i64,
    ) -> Option<crate::domain::AccountGroupSupportScope> {
        let _ = group_id;
        None
    }

    /// The supported-model declaration configured on one group membership
    /// (`ai_upstream_account_group_member.supported_models`), or `None` when the
    /// membership does not narrow its account.
    ///
    /// Same shape and semantics as [`Self::account_group_support_scope`]: an
    /// empty declaration is "not configured" and the group-level declaration
    /// stays the fallback, while a configured membership list overrides the
    /// group for that account inside that group.
    fn account_group_member_support_scope(
        &self,
        group_id: i64,
        account_id: i64,
    ) -> Option<crate::domain::AccountGroupSupportScope> {
        let _ = (group_id, account_id);
        None
    }

    /// Returns the per-gate account-pool diagnosis captured while loading the
    /// snapshot when zero upstream account routes were loaded, so selection
    /// errors can state exactly which configuration gate blocks the pool.
    /// `None` when the pool is non-empty (no diagnosis needed) or the
    /// implementation does not capture one.
    fn upstream_route_gate_diagnosis(&self) -> Option<UpstreamRouteGateDiagnosis> {
        None
    }

    /// Returns the model blacklist/whitelist configured for the account group,
    /// or `None` when the group has no model access restriction configured.
    fn account_group_model_access(&self, group_id: i64) -> Option<AccountGroupModelAccess> {
        let _ = group_id;
        None
    }

    /// Returns the model blacklist/whitelist configured for the upstream
    /// supplier in the resolved tenant/organization scope, or `None` when the
    /// supplier has no model access restriction. The lookup is exact-scope:
    /// routing configuration never falls back across organizations.
    fn supplier_model_access(
        &self,
        supplier_code: &str,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<SupplierModelAccess> {
        let _ = (supplier_code, tenant_id, organization_id);
        None
    }

    /// Returns the model blacklist/whitelist configured for the upstream
    /// account, or `None` when the account has no model access restriction.
    fn account_model_access(&self, account_id: i64) -> Option<AccountModelAccess> {
        let _ = account_id;
        None
    }

    /// Returns the supplier-level default Base URL used when an invocation
    /// resource (e.g. image, video, audio APIs) does not match any configured
    /// LLM API protocol endpoint. The lookup is exact-scope (`tenant_id`,
    /// `organization_id`); a same-coded supplier in another scope is never
    /// returned.
    fn supplier_default_base_url(
        &self,
        supplier_code: &str,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<String> {
        let _ = (supplier_code, tenant_id, organization_id);
        None
    }

    /// Returns the supplier business type (`official` / `relay`) in the
    /// resolved tenant/organization scope.
    ///
    /// The distinction drives model addressing: an official vendor receives its
    /// vendor-native model id (`deepseek-flash`), while a relay is a different
    /// vendor reselling the same catalog and addresses models by the
    /// fully-qualified catalog key (`deepseek/deepseek-flash`). Unknown
    /// suppliers keep the official behavior. The lookup is exact-scope so two
    /// scopes that both define a supplier code cannot affect each other.
    fn supplier_type(
        &self,
        supplier_code: &str,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<String> {
        let _ = (supplier_code, tenant_id, organization_id);
        None
    }

    /// Returns the account-level Base URL configuration (account default +
    /// per-protocol overrides, plus the supplier per-protocol URLs) used to
    /// resolve the callable Base URL with account-first priority. `None` when
    /// the account declares neither overrides nor supplier protocol URLs.
    fn account_base_url_config(&self, account_id: i64) -> Option<AccountBaseUrlConfig> {
        let _ = account_id;
        None
    }

    /// Returns the account-level billing mode code (`"prepay"` / `"postpay"`).
    /// `None` means the caller falls back to prepay (default).
    fn account_billing_mode(&self, _account_id: i64) -> Option<String> {
        None
    }

    /// Returns whether the upstream account participates in billing and may
    /// deduct Token Bank balance. Effective billing requires both
    /// `ai_upstream_account.billing_enabled = true` and
    /// `organization_id = 0`: only tenant-global default accounts bill Token
    /// Bank, while organization-scoped accounts remain routable and record
    /// zero-charge usage facts for organization statistics.
    ///
    /// Defaults to `true`: a catalog that predates the flag keeps charging
    /// every account. When `false`, invocations through the account are waived
    /// without Token Bank holds, debits, or customer charges.
    fn account_billing_enabled(&self, _account_id: i64) -> bool {
        true
    }

    /// Returns whether the account opted into the vendor-aligned mock profile.
    ///
    /// Defaults to `false`: a catalog that predates the mock feature keeps
    /// dispatching every call to the real vendor.
    fn account_mock_enabled(&self, _account_id: i64) -> bool {
        false
    }

    /// Per-account circuit-breaker failure threshold from
    /// `ai_upstream_account.circuit_breaker_policy` (loaded into the SQL
    /// snapshot). `None` means the account has no explicit policy and the
    /// interceptor's configured default applies — previously the snapshot
    /// dropped this column entirely, so operator-tuned per-account
    /// thresholds had no effect on `/v1` pipeline traffic.
    fn circuit_breaker_failure_threshold(&self, _account_id: i64) -> Option<u32> {
        None
    }

    /// Runs `fut` against one pinned catalog generation, so every catalog
    /// read inside a single request observes the same immutable snapshot
    /// even when a refresh publishes a new generation mid-request.
    /// Default: no pinning (static catalogs already are one generation).
    /// The future/output are type-erased to keep the trait dyn-compatible
    /// (existing `&dyn UpstreamAccountRouteCatalog` consumers).
    fn with_pinned_snapshot<'a>(
        &'a self,
        fut: std::pin::Pin<Box<dyn std::future::Future<Output = ()> + Send + 'a>>,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = ()> + Send + 'a>> {
        fut
    }

    /// 按模型名（catalog key 或展示名，精确匹配优先）解析可能的 catalog key
    /// 列表。索引实现为 O(1)；默认实现线性扫描回退（兼容非索引实现）。
    ///
    /// 精确未命中时按 OpenRouter 风格 wire 格式做容错解析
    /// （`domain::model_request_alias`：relay 前缀剥离 → 整键 slug →
    /// model 段 slug），首个非空层级生效；命中多个 catalog key 仍然返回
    /// 多值，由调用方按歧义拒绝（路由不猜）。空列表 = 未知模型。
    fn model_catalog_keys_by_name(&self, model_name: &str) -> Vec<String> {
        let mut keys = Vec::new();
        self.visit_models(None, &mut |model| {
            if (model.catalog_key == model_name || model.model == model_name)
                && !keys.contains(&model.catalog_key)
            {
                keys.push(model.catalog_key.clone());
            }
            true
        });
        if !keys.is_empty() {
            return keys;
        }
        resolve_model_alias_catalog_keys(self, model_name)
    }

    /// 按模型名解析**支持该模型的所有 vendor 代码**（去重、保序）。
    ///
    /// 对应模型类路由流程第 2 步"根据模型通过 sdkwork-models 解析出支持该
    /// 模型的 vendor 列表"。一个模型名可能被多个 vendor 提供（catalog key
    /// 不同），返回这些 vendor 的并集，供后续 supplier 收敛（supplier 通过
    /// `ai_resource_binding` 声明自持资源）使用。
    fn model_vendor_codes_by_name(&self, model_name: &str) -> Vec<String> {
        let mut vendors = Vec::new();
        self.visit_models(None, &mut |model| {
            let name_matches = model.catalog_key == model_name || model.model == model_name;
            let key_matches = model.catalog_key.starts_with(&format!("{model_name}/"))
                || model.model == model_name;
            if (name_matches || key_matches) && !vendors.contains(&model.vendor_code) {
                vendors.push(model.vendor_code.clone());
            }
            true
        });
        vendors
    }

    /// 解析资源在 sdkwork-models 目录里声明的**计价档位**（`tier_code`）。
    ///
    /// 目录把视频类费率条件化在 `tier_code` 维度上（实测目录内 520 条费率带该
    /// 条件），例如 `kuaishou/kling-v3` 的 global 费率全部要求
    /// `tier_code ∈ {res_720p, res_1080p, res_4k, ...}`。调用方若不提供该维度，
    /// `select_rate` 会把全部候选过滤干净，最终报
    /// `official reference price not found ... meter video_output_second`——明明
    /// 有价却说无价。
    ///
    /// 档位不是一个可以猜的字符串：它同时由**两处目录数据**共同决定，缺一不可。
    ///
    /// * `ai_model_video_profile` 声明这个模型在这个生成模式下有哪些档位
    ///   （`resolutionTierCode` / `durationTierCode` / `durationTierCodes` /
    ///   `pricingTierCodes`）；
    /// * `pricing_rate` 的 `tier_code` 条件值声明这个**计量单位**实际按哪些档位
    ///   报价。
    ///
    /// 两处对不上时目录本身是坏的，而恰恰有大量模型对不上：全库有 41 个视频模型
    /// 的 profile 声明档位与费率档位不相交（例如 `kuaishou/kling-3.0-turbo` 声明
    /// `res_1080p`，费率却只报 `audio_res_1080p`/`audio_res_720p`）。此时**只能
    /// 报缺口、不能选一个**——按错误的档位计价比"有诊断的缺口"更糟，何况档位之间
    /// 单价差异很大（`res_1080p` 0.112/秒 vs `audio_res_1080p` 0.168/秒）。
    ///
    /// 因此返回值是 `VideoPricingTierDecision`：档位 + 双方集合 + 缺口原因。档位
    /// 非空当且仅当「目录声明的档位确实被该计量单位报价」。
    ///
    /// 默认实现返回"未知"：内存目录（测试用）不携带档位表与费率表，行为与改动前
    /// 一致。
    fn video_pricing_tier(
        &self,
        _catalog_key: &str,
        _api_code: &str,
        _meter: &BillingMeter,
        _resolution: Option<&str>,
    ) -> VideoPricingTierDecision {
        VideoPricingTierDecision::unknown()
    }

    /// 解析 API 资源**挂载的 catalog 模型键**列表（`ai_model_api_endpoint` 的反查）。
    ///
    /// 这是 `model_endpoint_descriptor` 的逆映射：导入器按"模型 → 端点"写
    /// `ai_model_api_endpoint`，把每个模型绑到它自己的厂商原生端点上（`kuaishou`
    /// 的模型绑 `kling.*`，`bytedance` 的绑 `jimeng.*`，`google` 的绑 `gemini.*`）。
    /// 定价侧要问的是反向问题：**这条 api 端点上到底挂了哪些可售模型？** 拿到它们
    /// 的 catalog key 才能用目录真正认得的键去查价。
    ///
    /// 为什么必须走这条反查：API 资源类路由的 route key 是 api code
    /// （`volcengine.video_generation`），而目录的价格行按**模型**落库
    /// （`bytedance/doubao-seedance-2-5-260628`）。两者之间唯一的权威关联就是这张
    /// 表；不查它就只能拿 api code 去当模型键，结果必然"有价报无价"。
    ///
    /// 默认实现返回空列表，与改动前行为一致（内存目录不携带该表）。
    fn model_catalog_keys_for_endpoint(&self, _endpoint_code: &str) -> Vec<String> {
        Vec::new()
    }

    /// 解析资源的**持久化路由类型**（`ai_resource.route_kind`）。
    ///
    /// 对应模型/API 资源类路由流程第 1 步：资源管理显式标记了 `route_kind`
    /// （`model` 或 `api`）时，路由决策必须以它为准，覆盖运行时按表面推导
    /// 的结果。实现扫描全部账号路由的 `resource_entitlements`，按
    /// `resource_code`/`api_code`/`catalog_key` 精确匹配归一化后的 route key，
    /// 命中显式标记即返回。未命中或无标记返回 `None`。
    fn resource_route_kind(&self, route_key: &str, api_code: &str) -> Option<String> {
        let normalized_route_key = normalize_resource_key(route_key);
        let normalized_api_code = api_code.trim().to_owned();
        for route in self.shared_upstream_account_routes().iter() {
            for binding in route.account_group_bindings.iter() {
                let Some(entitlements) = binding.resource_entitlements.as_ref() else {
                    continue;
                };
                for entitlement in entitlements.iter() {
                    let entitlement_code = entitlement.resource_code.trim();
                    let matches_code = entitlement_code == normalized_route_key
                        || (normalized_route_key.is_empty()
                            && entitlement_code == normalized_api_code)
                        || (entitlement.api_code.as_deref().map(str::trim)
                            == Some(&normalized_api_code))
                        || (normalized_api_code.is_empty()
                            && entitlement.api_code.as_deref().map(str::trim)
                                == Some(&normalized_route_key));
                    if matches_code {
                        if let Some(kind) = entitlement.route_kind.as_deref() {
                            return Some(kind.to_owned());
                        }
                    }
                }
            }
        }
        None
    }
}

/// 将资源路径归一化为 resource_code 匹配键（与分类器 `normalize_key` 同构）：
/// 去前后斜杠、小写、把 `/` `:` `-` 替换为 `.`。空输入保持空。
fn normalize_resource_key(value: &str) -> String {
    value
        .trim()
        .trim_matches('/')
        .to_ascii_lowercase()
        .replace(['/', ':', '-'], ".")
        .trim_matches('.')
        .to_owned()
}

/// OpenRouter 风格容错解析的共享扫描实现：逐个 probe 扫描目录模型，
/// 返回首个非空层级的 catalog key 列表（可能多值，调用方按歧义拒绝）。
///
/// 供 trait 默认实现（`UpstreamAccountRouteCatalog`）与只依赖
/// `PricingCatalog` 的计价侧（`pricing_identity`）/模型查询侧
/// （`openai_models`）复用，保证三处容错语义同源。
pub(crate) fn resolve_model_alias_catalog_keys<C>(catalog: &C, requested_model: &str) -> Vec<String>
where
    C: PricingCatalog + ?Sized,
{
    for probe in model_alias_probes(requested_model) {
        let mut keys: Vec<String> = Vec::new();
        catalog.visit_models(None, &mut |model: &AiModel| {
            if model_matches_alias_probe(&model.catalog_key, &model.model, &probe)
                && !keys.contains(&model.catalog_key)
            {
                keys.push(model.catalog_key.clone());
            }
            true
        });
        if !keys.is_empty() {
            return keys;
        }
    }
    Vec::new()
}

/// 模型映射规则的容错源候选解析：按 `原始请求名 → 分隔符归一化名 →
/// 目录键 → 规范裸模型名` 的顺序尝试，首个命中的规则生效。
///
/// 管理端按规范名（目录键或裸模型名）配置映射规则；客户端却可能以
/// OpenRouter/冒号等 wire 格式传模型名。只按原始名查会让这些请求静默
/// 漏掉映射（provider model 覆盖、账号改道全部失效）。规范名候选只在
/// 原始名未命中时尝试，规范拼写请求的既有行为不变。
pub(crate) fn resolve_model_mapping_with_aliases<C>(
    catalog: &C,
    requested_model: &str,
    catalog_key: &str,
    canonical_model: &str,
    context: &ResolveModelMappingContext,
) -> Option<ModelMappingRule>
where
    C: PricingCatalog + ?Sized,
{
    let normalized = normalize_wire_model_id(requested_model);
    for source in [
        requested_model.trim(),
        normalized.as_str(),
        catalog_key.trim(),
        canonical_model.trim(),
    ] {
        if source.is_empty() {
            continue;
        }
        if let Some(rule) = catalog.resolve_model_mapping(source, context) {
            return Some(rule);
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::UpstreamRouteGateDiagnosis;
    use super::*;

    #[test]
    fn model_mapping_resolution_accepts_wire_format_aliases() {
        use crate::domain::{
            AiModel, ModelMappingBindingType, ModelMappingRule, ResolveModelMappingContext,
        };
        use crate::infrastructure::InMemoryPricingCatalog;

        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_model(AiModel::new(
            "claude-opus-4-5",
            "Claude Opus 4.5",
            "anthropic",
            vec!["chat"],
        ));
        // 管理端按规范裸模型名配置映射：请求改道到映射目标模型。
        catalog.add_model_mapping(ModelMappingRule::new(
            1,
            ModelMappingBindingType::Global,
            "claude-opus-4-5",
            "anthropic/claude-opus-4-5-mapped",
            0,
        ));
        let context = ResolveModelMappingContext::new();
        // 规范名请求命中（既有行为）。
        assert!(catalog
            .resolve_model_mapping("claude-opus-4-5", &context)
            .is_some());
        // 冒号/全角冒号/点号 wire 格式经候选级联同样命中，不再静默漏映射。
        for source in [
            "anthropic:claude-opus-4.5",
            "anthropic：claude-opus-4.5",
            "claude-opus-4.5",
        ] {
            let rule = resolve_model_mapping_with_aliases(
                &catalog,
                source,
                "anthropic/claude-opus-4-5",
                "claude-opus-4-5",
                &context,
            );
            assert!(rule.is_some(), "mapping source: {source}");
            assert_eq!(
                "anthropic/claude-opus-4-5-mapped",
                rule.unwrap().effective_catalog_key()
            );
        }
        // 无规则的模型保持 None。
        assert!(resolve_model_mapping_with_aliases(
            &catalog,
            "anthropic:claude-opus-9-9",
            "anthropic/claude-opus-9-9",
            "claude-opus-9-9",
            &context,
        )
        .is_none());
    }

    #[test]
    fn diagnosis_blocks_at_the_first_zero_after_a_nonzero_prefix() {
        // Everything configured except credentials (the historically most
        // common deployment gap) must name the credential gate.
        let diagnosis = UpstreamRouteGateDiagnosis {
            enabled_suppliers: 1,
            enabled_accounts: 2,
            auth_method_matched_accounts: 2,
            active_credential_accounts: 0,
            group_member_accounts: 0,
            base_url_resolvable_accounts: 0,
        };
        let (label, hint) = diagnosis.blocking_gate().unwrap();
        assert_eq!("active_credentials", label);
        assert!(hint.contains("credential"));
        assert!(diagnosis.summary().contains("active_credentials=0"));
    }

    #[test]
    fn diagnosis_without_any_configuration_has_no_single_blocker() {
        let diagnosis = UpstreamRouteGateDiagnosis {
            enabled_suppliers: 0,
            enabled_accounts: 0,
            auth_method_matched_accounts: 0,
            active_credential_accounts: 0,
            group_member_accounts: 0,
            base_url_resolvable_accounts: 0,
        };
        assert!(diagnosis.blocking_gate().is_none());
        // Still prints the raw chain for operators.
        assert!(diagnosis.summary().contains("enabled_suppliers=0"));
        // ...and must NOT blame the routing cache.
        assert!(!diagnosis.summary().contains("cache"));
    }

    #[test]
    fn diagnosis_reports_group_membership_as_blocking_gate() {
        let diagnosis = UpstreamRouteGateDiagnosis {
            enabled_suppliers: 1,
            enabled_accounts: 1,
            auth_method_matched_accounts: 1,
            active_credential_accounts: 1,
            group_member_accounts: 0,
            base_url_resolvable_accounts: 0,
        };
        assert_eq!(
            Some("group_members"),
            diagnosis.blocking_gate().map(|(l, _)| l)
        );
        assert!(diagnosis
            .blocking_gate()
            .is_some_and(|(_, hint)| hint.contains("account group")));
    }

    #[test]
    fn fully_satisfied_gates_report_no_blocker() {
        let diagnosis = UpstreamRouteGateDiagnosis {
            enabled_suppliers: 1,
            enabled_accounts: 3,
            auth_method_matched_accounts: 2,
            active_credential_accounts: 2,
            group_member_accounts: 2,
            base_url_resolvable_accounts: 2,
        };
        assert!(diagnosis.blocking_gate().is_none());
    }
}
