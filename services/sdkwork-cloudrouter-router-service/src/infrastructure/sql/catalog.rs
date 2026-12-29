use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::sync::Arc;

use arc_swap::ArcSwap;

use crate::domain::{
    has_text, model_alias_probes, model_alias_slug, model_id_segment, AccountRateCard, AiModel,
    BillingMeter, DecimalValue, DomainError, DomainResult, GatewayAccessPolicy, GatewayApiKey,
    GatewayRiskRule, ModelAliasProbe, ModelMappingRule, ModelPrice, ModelUpstreamRoute,
    ModelVendorDefinition, Money, PriceSide, PricingPlan, PricingRule, QuotaPolicy,
    ResolveModelMappingContext, UpstreamAccountGroup, UpstreamAccountGroupMetricSnapshot,
    UpstreamAccountRoute,
};
use crate::infrastructure::in_memory_pricing_catalog::resolve_model_mapping_from_rules;
use crate::infrastructure::sql::rows::{
    AccountRateCardRow, AiModelRow, GatewayAccessPolicyRow, GatewayApiKeyRow, GatewayRiskRuleRow,
    GroupResourcePriceRow, ModelApiEndpointRow, ModelMappingRuleRow, ModelPriceRow,
    ModelUpstreamRouteRow, ModelVendorRow, ModelVideoProfileRow, PricingDefaultRegionRow,
    PricingPlanRow, PricingRuleRow, QuotaPolicyRow, UpstreamAccountGroupMetricSnapshotRow,
    UpstreamAccountGroupMemberSupportScopeRow, UpstreamAccountGroupRow,
    UpstreamAccountModelAccessRow, UpstreamAccountRouteRow, UpstreamSupplierModelAccessRow,
};
use crate::ports::{
    AccountBaseUrlConfig, AccountGroupModelAccess, AccountModelAccess, AdminLlmProtocolConfig,
    PricingCatalog, PricingDefaultRegionProvider, SupplierModelAccess, UpstreamAccountRouteCatalog,
    UpstreamRouteGateDiagnosis, VendorModelListEntry, VideoPricingTierDecision,
    VideoPricingTierGap,
};

#[derive(Default)]
pub struct PricingCatalogRows {
    pub vendors: Vec<ModelVendorRow>,
    pub models: Vec<AiModelRow>,
    /// 目录声明的视频计价档位（`ai_model_video_profile`）。空 = 未加载或目录未声明；
    /// 后者会让条件费率无法计价，因此加载失败是硬错误而非降级。
    pub model_video_profiles: Vec<ModelVideoProfileRow>,
    pub model_upstream_routes: Vec<ModelUpstreamRouteRow>,
    pub upstream_account_routes: Vec<UpstreamAccountRouteRow>,
    pub model_mappings: Vec<ModelMappingRuleRow>,
    pub pricing_plans: Vec<PricingPlanRow>,
    pub pricing_rules: Vec<PricingRuleRow>,
    pub account_rate_cards: Vec<AccountRateCardRow>,
    pub upstream_account_groups: Vec<UpstreamAccountGroupRow>,
    /// Per-membership supported-model declarations
    /// (`ai_upstream_account_group_member.supported_models`).
    pub upstream_account_group_member_support_scopes:
        Vec<UpstreamAccountGroupMemberSupportScopeRow>,
    /// User-scoped model → account-group rules (`ai_user_account_group_route`).
    pub user_account_group_routes: Vec<crate::infrastructure::sql::rows::UserAccountGroupRouteRow>,
    pub upstream_supplier_model_access: Vec<UpstreamSupplierModelAccessRow>,
    pub upstream_account_model_access: Vec<UpstreamAccountModelAccessRow>,
    pub api_keys: Vec<GatewayApiKeyRow>,
    pub access_policies: Vec<GatewayAccessPolicyRow>,
    pub quota_policies: Vec<QuotaPolicyRow>,
    pub gateway_risk_rules: Vec<GatewayRiskRuleRow>,
    pub upstream_account_group_metric_snapshots: Vec<UpstreamAccountGroupMetricSnapshotRow>,
    pub prices: Vec<ModelPriceRow>,
    /// Per-resource prices an account group defines
    /// (`cloudrouter_group_resource_price`). This is the layer between the plan
    /// rules and the group-wide `sale_multiplier`; an empty list keeps pricing
    /// exactly as it was before the layer existed.
    pub group_resource_prices: Vec<GroupResourcePriceRow>,
    pub default_regions: Vec<PricingDefaultRegionRow>,
    /// API 端点 → catalog 模型键（`ai_model_api_endpoint`）。定价把 api code 换
    /// 成目录认得的模型键时必须靠它，见 `model_catalog_keys_for_endpoint`。
    pub model_api_endpoints: Vec<ModelApiEndpointRow>,
    /// Captured only when `upstream_account_routes` loads empty; explains
    /// which configuration gate blocked the whole account pool.
    pub upstream_route_gate_diagnosis: Option<UpstreamRouteGateDiagnosis>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SqlPricingCatalogSnapshotSummary {
    pub vendors: usize,
    pub models: usize,
    pub model_upstream_routes: usize,
    pub callable_model_upstream_routes: usize,
    pub upstream_account_routes: usize,
    pub callable_upstream_account_routes: usize,
    pub provider_upstream_account_group_bindings: usize,
    pub model_mappings: usize,
    pub pricing_plans: usize,
    pub pricing_rules: usize,
    pub upstream_account_groups: usize,
    pub upstream_suppliers: usize,
    pub api_keys: usize,
    pub prices: usize,
    pub managed_provider_secrets: usize,
}

#[derive(Clone)]
struct ScopedPricingPlan {
    id: i64,
    tenant_id: i64,
    organization_id: i64,
    value: PricingPlan,
}

#[derive(Clone)]
struct ScopedModelPrice {
    tenant_id: i64,
    organization_id: i64,
    value: ModelPrice,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
struct ModelPriceBusinessIdentity {
    catalog_key: String,
    region_code: String,
    price_side: PriceSide,
    billing_meter: BillingMeter,
    supplier_code: Option<String>,
    account_id: Option<i64>,
    pricing_plan_code: Option<String>,
    rate_hash: Option<String>,
}

impl From<&ModelPrice> for ModelPriceBusinessIdentity {
    fn from(price: &ModelPrice) -> Self {
        Self {
            catalog_key: price.catalog_key.clone(),
            region_code: price.region_code.clone(),
            price_side: price.price_side,
            billing_meter: price.billing_meter.clone(),
            supplier_code: price.supplier_code.clone(),
            account_id: price.account_id,
            pricing_plan_code: price.pricing_plan_code.clone(),
            rate_hash: price
                .rate_metadata
                .as_ref()
                .map(|metadata| metadata.rate_hash.clone()),
        }
    }
}

pub struct SqlPricingCatalogSnapshot {
    vendors: Vec<ModelVendorDefinition>,
    models: Vec<AiModel>,
    model_upstream_routes: Vec<ModelUpstreamRoute>,
    upstream_account_routes: Arc<[UpstreamAccountRoute]>,
    model_mappings: Vec<ModelMappingRule>,
    pricing_plans: Vec<ScopedPricingPlan>,
    pricing_rules: Vec<PricingRule>,
    account_rate_cards: Vec<AccountRateCard>,
    upstream_account_groups: Vec<UpstreamAccountGroup>,
    /// User-scoped model → account-group rules. Kept as a flat list: the
    /// resolver filters by `(tenant, organization, user)` and the console
    /// writes are low-volume, so a full scan per session request is cheaper
    /// than an index that would need invalidation on every page save.
    user_account_group_routes: Vec<crate::domain::UserAccountGroupRoute>,
    /// Modality scope (`group_type` / `modalities`) per account group id, used
    /// by session (auth-token) default-group selection.
    group_modality_scopes: HashMap<i64, crate::domain::AccountGroupModalityScope>,
    /// Support scope (`supported_vendors` / `supported_models`) declared by each
    /// account group. Unconstrained groups are stored too, so callers can tell
    /// "declares nothing" from "group absent".
    support_scope_by_group: HashMap<i64, crate::domain::AccountGroupSupportScope>,
    /// Support scope configured on one group membership, keyed by
    /// `(account_group_id, account_id)`. Only configured (non-unconstrained)
    /// memberships are stored, so absence means "the group declaration is the
    /// fallback".
    support_scope_by_group_member:
        HashMap<(i64, i64), crate::domain::AccountGroupSupportScope>,
    /// Model spelling (lowercase bare model id **and** `vendor/model` catalog
    /// key) → groups declaring support for it. Built once so the routing hot
    /// path turns "which pools can serve this model" into a hash lookup
    /// instead of rescanning every group against every account route.
    ///
    /// Entries whose model list is empty (whole-vendor declaration) are
    /// deliberately **not** expanded here: expanding them would index every
    /// catalog model against those groups and make the index as large as the
    /// catalog itself. They are covered by `supported_groups_by_vendor`,
    /// which holds **whole-vendor** declarations only (see
    /// [`index_account_group_support`]).
    supported_groups_by_model: HashMap<String, BTreeSet<i64>>,
    /// Vendor code (lowercase) → groups declaring **whole-vendor** support for
    /// it: a `supported_vendors` listing with no narrowing model entry for
    /// that vendor, or a model entry whose list is empty. A group that
    /// narrowed the vendor to specific models is *not* here — it is answered
    /// by `supported_groups_by_model` alone, so consulting this index can
    /// never widen a narrowed declaration to the whole vendor.
    supported_groups_by_vendor: HashMap<String, BTreeSet<i64>>,
    api_keys: Vec<GatewayApiKey>,
    access_policies: Vec<GatewayAccessPolicy>,
    quota_policies: Vec<QuotaPolicy>,
    gateway_risk_rules: Vec<GatewayRiskRule>,
    upstream_account_group_metric_snapshots: Vec<UpstreamAccountGroupMetricSnapshot>,
    prices: Vec<ScopedModelPrice>,
    /// Per-resource group prices plus their owning `(tenant_id, organization_id)`
    /// scope; the scope is kept so lookup cannot cross scopes even when a group
    /// id is supplied by an unvalidated caller.
    group_resource_prices: Vec<(i64, i64, crate::domain::GroupResourcePrice)>,
    /// Per-resource group prices, indexed by
    /// `(tenant_id, organization_id, account_group_id)`. The resolver asks for
    /// one group at a time, so the layer is bucketed once at snapshot build
    /// time instead of scanned per priced request.
    group_resource_prices_by_group:
        HashMap<(i64, i64, i64), Vec<crate::domain::GroupResourcePrice>>,
    managed_provider_secrets: BTreeMap<String, String>,
    upstream_route_gate_diagnosis: Option<UpstreamRouteGateDiagnosis>,
    account_group_model_access_by_id: HashMap<i64, AccountGroupModelAccess>,
    /// Scope-keyed by `(tenant_id, organization_id, supplier_code)` so two
    /// scopes that define the same supplier code never overwrite each other.
    supplier_model_access_by_code: HashMap<(i64, i64, String), SupplierModelAccess>,
    account_model_access_by_id: HashMap<i64, AccountModelAccess>,
    supplier_default_base_url_by_code: HashMap<(i64, i64, String), String>,
    /// Supplier type (`official` / `relay`), keyed by
    /// `(tenant_id, organization_id, lowercase supplier_code)`.
    supplier_type_by_code: HashMap<(i64, i64, String), String>,
    account_base_url_config_by_id: HashMap<i64, AccountBaseUrlConfig>,
    account_billing_modes: HashMap<i64, String>,
    /// Accounts that opted into the vendor-aligned mock profile. Populated only
    /// with the positive ids so the hot-path check is a set lookup.
    account_mock_enabled: HashSet<i64>,
    /// Accounts whose `billing_enabled = false`; absent accounts participate
    /// in billing. Stored as a set for the same reason as the mock opt-ins.
    account_billing_disabled: HashSet<i64>,
    /// Per-account circuit-breaker failure thresholds parsed from
    /// `ai_upstream_account.circuit_breaker_policy`. Accounts without a
    /// valid policy are absent (interceptor default applies).
    account_circuit_failure_thresholds: HashMap<i64, u32>,
    // --- Indexes for O(1) hot-path lookups ---
    models_by_key: HashMap<String, AiModel>,
    models_by_name: HashMap<String, Vec<String>>,
    /// OpenRouter 风格容错索引（整键 slug）：`model_alias_slug(catalog_key)` 与
    /// `model_alias_slug(model)` → catalog key 列表。仅在精确索引未命中时使用。
    models_by_alias_slug: HashMap<String, Vec<String>>,
    /// OpenRouter 风格容错索引（model 段 slug）：`model_alias_slug(最后一段)`
    /// → catalog key 列表，vendor 无关的最后一层兜底。仅在精确索引未命中时使用。
    models_by_model_id_slug: HashMap<String, Vec<String>>,
    api_keys_by_hash: HashMap<String, GatewayApiKey>,
    api_keys_by_id: HashMap<i64, GatewayApiKey>,
    upstream_account_groups_by_id: HashMap<i64, UpstreamAccountGroup>,
    pricing_plans_by_code: HashMap<String, Vec<ScopedPricingPlan>>,
    vendors_by_code: HashMap<String, ModelVendorDefinition>,
    model_upstream_routes_by_key: HashMap<String, Vec<ModelUpstreamRoute>>,
    prices_by_key: HashMap<String, Vec<ScopedModelPrice>>,
    /// Default billing region per (tenant, organization, catalog_key).
    default_regions_by_key: HashMap<(i64, i64, String), String>,
    /// 目录声明的视频计价档位，按模型 catalog key 索引。每个键下按
    /// (sort_order, 声明分辨率, 生成模式) 稳定排序，默认档位优先于其它档位。
    video_pricing_tiers_by_model: HashMap<String, Vec<VideoPricingTier>>,
    /// 目录**实际报价**的视频档位：`(catalog_key, meter_code)` → 费率里
    /// `tier_code` 条件的取值集合（均已小写化）。与声明侧取交集才得到可用的档位。
    priced_video_tier_codes_by_model_meter: HashMap<(String, String), BTreeSet<String>>,
    /// API 端点 → 挂载其上的 catalog 模型键（`ai_model_api_endpoint` 的反查索引）。
    ///
    /// 导入器按"模型 → 端点"写这张表（`kuaishou` 的模型绑 `kling.*`，`bytedance`
    /// 的绑 `jimeng.*`，`google` 的绑 `gemini.*`）。定价必须反向问："这条 api
    /// 端点上挂了哪些可售模型？"——否则只能拿 api code（`volcengine.video_generation`）
    /// 当模型键去查价，而价格行按模型落库，必然查空。
    model_keys_by_endpoint_code: HashMap<String, Vec<String>>,
}

/// 目录为某个视频模型声明的计价档位（`ai_model_video_profile` 的一行）。
#[derive(Debug, Clone)]
struct VideoPricingTier {
    generation_mode: Option<String>,
    resolution: Option<String>,
    /// 该 profile 声明的全部档位码，**主档位在前**：`resolutionTierCode`
    /// 优先，回落 `durationTierCode`，再并入 `pricingTierCodes` /
    /// `durationTierCodes`。目录里一个 profile 只声明一个主档位，但确实有把
    /// 附加档位写进 `pricingTierCodes` 的模型（`vidu/viduq3-pro`
    /// 的 `["dur_5s"]`），丢掉这些声明会让那些模型连"声明过的档位"都选不出来。
    tier_codes: Vec<String>,
    is_default: bool,
}

impl VideoPricingTier {
    /// 请求给出的分辨率是否命中本档位声明。目录里的 `resolution` 是
    /// `1080p` 这类短标签，请求可能给 `1080p` 或 `1920x1080`，因此同时接受
    /// 精确相等与出现在请求值中的形式。
    fn matches_resolution(&self, requested: &str) -> bool {
        let requested = requested.trim().to_ascii_lowercase();
        if requested.is_empty() {
            return false;
        }
        self.resolution.as_deref().is_some_and(|declared| {
            let declared = declared.trim().to_ascii_lowercase();
            !declared.is_empty() && (declared == requested || requested.contains(&declared))
        })
    }
}

/// 把厂商原生 api code 映射到目录的 `generationMode` 词汇表。
///
/// `kling.text_to_video` → `text_to_video`、`kling.image_to_video` →
/// `image_to_video`：厂商原生资源声明 api code，`ai_model_video_profile` 声明
/// 生成模式，两者对目录建模的这些模式用的是同一套名字，因此按 api code 的
/// 最后一段对齐即可，不需要另建映射表。
///
/// `avatar` / `motion_control` 与 `multi_shot` 同类：它们不是"输入模态"能推导
/// 出来的模式，而是厂商在同一个视频 API 面下另立的**生成模式**，各自有独立的
/// 计价档位（Kling 的费率表用 `motion_res_720p` / `motion_res_1080p` 报价动作
/// 模仿）。此前这个列表只有四种模式，于是 `kling.avatar` /
/// `kling.motion_control` 一律落进 `ApiCodeIsNotAGenerationMode`，而它们在
/// `pricing_rate` 里明明有价——档位价目成了孤儿，路由被计价的**词汇表**而不是
/// 数据挡住。目录补上对应 profile 后，这里必须能认出来，否则补了也白补。
///
/// `start_end_frame` 是同一形态的第三个受害者：`vidu/viduq3-pro` 用
/// `se2v_*` profile 声明它（首尾帧成片），api code 却写成
/// `vidu.start_end_to_video`。`ai_model_video_profile` 的 `generation_mode`
/// 实测全集是 7 种（`text_to_video`/`image_to_video`/`reference_to_video`/
/// `multi_shot`/`avatar`/`start_end_frame`/`motion_control`），本表**必须**与之
/// 逐一对齐；少一个就有一整类端点的 active 费率被词汇表挡在门外。
///
/// 仍然返回 `None` 的那些 api code（如 `kling.image_generation`）才真的是
/// 非视频档位模型，调用方据此报缺口。
fn video_generation_mode_for_api_code(api_code: &str) -> Option<&'static str> {
    const MODES: &[&str] = &[
        "text_to_video",
        "image_to_video",
        "reference_to_video",
        "multi_shot",
        "avatar",
        "motion_control",
        "start_end_frame",
    ];
    let api_code = api_code.trim();
    // 显式映射先于后缀匹配：有些端点的 api code 最后一段是**面名**而不是
    // 生成模式名（`volcengine.video_generation` / `jimeng.video_generation`
    // / `gemini.video_generation` 都叫 `video_generation`），后缀匹配永远
    // 命中不了。这类端点服务的是"该厂商的视频生成面"，目录为它们的模型声明
    // 的 profile 以 `text_to_video` 为主档（`bytedance/doubao-seedance-2-5-260628`
    // 的 profile 里 `text_to_video` 的 720p 行是 `is_default=t`），因此映射到
    // `text_to_video`；随后 `decide_video_pricing_tier` 仍会用请求分辨率在
    // 声明侧过滤，只有两侧都有的档位码才会被选中，不会"猜一个档位"。
    for (pattern, mode) in API_CODE_GENERATION_MODE_OVERRIDES {
        if api_code.eq_ignore_ascii_case(pattern) {
            return Some(mode);
        }
    }
    let suffix = api_code.rsplit('.').next()?.trim();
    MODES.iter().copied().find(|mode| *mode == suffix)
}

/// 后缀不是生成模式名、需要显式指认模式的端点。
///
/// 只登记**面名**（`video_generation`）或**同义名**（`start_end_to_video`
/// ↔ 目录的 `start_end_frame`）型 api code；能靠后缀对齐的端点一律不进这张表，
/// 避免把"词汇表对齐"退化成"人工逐个登记"。
///
/// `vidu.start_end_to_video` 是唯一的同义名实例：目录的生成模式叫
/// `start_end_frame`，厂商端点叫 `start_end_to_video`（首尾帧成片）。两者指同
/// 一件事，但后缀永远对不上，必须显式桥接——否则 `vidu/viduq3-pro` 那 3 条
/// `se2v_*` profile 与它对应的 active 费率都成了孤儿。
///
/// `vidu.motion_sync` 是同型第二例：模板成片（`/ent/v2/template`，场景模板 +
/// 参考图 + 提示词）在目录词汇里就是 `reference_to_video`，后缀 `motion_sync`
/// 对不上任何模式；且该端点刻意不绑模型（绑了会让所有 video 模型都答模板
/// 请求），定价只能走请求声明的模型键——词汇表对不上时，`vidu/viduq3` 已报价
/// 的 `ref_res_*` 档位也救不了它。
const API_CODE_GENERATION_MODE_OVERRIDES: &[(&str, &str)] = &[
    ("volcengine.video_generation", "text_to_video"),
    ("jimeng.video_generation", "text_to_video"),
    ("gemini.video_generation", "text_to_video"),
    ("vidu.start_end_to_video", "start_end_frame"),
    ("vidu.motion_sync", "reference_to_video"),
];

/// 把 `ai_model_video_profile` 行折叠成"模型 → 档位列表"的索引。
///
/// 没有声明任何档位码的行不产生候选——没有 `tier_code` 就没有可用的计价维度。
///
/// 一个 profile 的候选档位按**权威性递降**排列：`pricing_tier_codes`（目录显式
/// 指定的费率档位码）→ `resolution_tier_code` → 时长档位码。裁决时取首个"同时
/// 出现在费率表里"的候选，所以顺序即优先级；显式声明永远压过按形状推断。
fn index_video_pricing_tiers(
    rows: Vec<ModelVideoProfileRow>,
) -> HashMap<String, Vec<VideoPricingTier>> {
    let mut index: HashMap<String, Vec<VideoPricingTier>> = HashMap::new();
    for row in rows {
        let mut tier_codes = Vec::new();
        let mut push = |value: Option<&str>| {
            let Some(value) = value.map(str::trim).filter(|value| !value.is_empty()) else {
                return;
            };
            if !tier_codes.iter().any(|existing| existing == value) {
                tier_codes.push(value.to_owned());
            }
        };
        // `pricingTierCodes` 排在最前：目录用它显式写下"这个档位在费率表里叫
        // 什么"，`tools/seed-video-profiles.mjs` 正是从该模型定价文件的 `tierCode`
        // 集合里取的值。它一旦被填上，就是目录给出的权威答案，必须盖过下面按
        // 形状推断出来的规范档位——例如 1080p 的费率在费率表里叫 `audio_res_1080p`
        // 时，只有它能命中。
        for code in row.pricing_tier_codes.iter() {
            push(Some(code.as_str()));
        }
        // 规范档位：分辨率优先，回落时长——目录里确有只声明时长档位、由时长条件
        // 定价的模型（`luma_ai/ray-3`），丢掉这一支会让那些模型同样"明明有价
        // 却说无价"。
        push(row.resolution_tier_code.as_deref());
        push(row.duration_tier_code.as_deref());
        for code in row.duration_tier_codes.iter() {
            push(Some(code.as_str()));
        }
        if tier_codes.is_empty() {
            continue;
        }
        let key = row.model_catalog_key.trim();
        if key.is_empty() {
            continue;
        }
        index
            .entry(key.to_owned())
            .or_default()
            .push(VideoPricingTier {
                generation_mode: row.generation_mode,
                resolution: row.resolution,
                tier_codes,
                is_default: row.is_default,
            });
    }
    // 默认档位排在最前，其次分辨率更具体的档位，最后按主档位码稳定排序：调用方
    // 只需取首个满足条件的档位，结果与加载顺序无关。
    for tiers in index.values_mut() {
        tiers.sort_by(|left, right| {
            right
                .is_default
                .cmp(&left.is_default)
                .then_with(|| right.resolution.is_some().cmp(&left.resolution.is_some()))
                .then_with(|| left.tier_codes.cmp(&right.tier_codes))
        });
    }
    index
}

/// 目录**实际报价**的视频档位：`(catalog_key, meter_code)` → 费率里
/// `tier_code` 条件的取值集合。
///
/// 只取条件维度为 `tier_code` 的费率，且只取 `eq` 之外的比较符也一起收进来
/// （目录目前全是 `eq`）：这个索引的用途是"目录在这个计量单位上到底按哪些档位
/// 报价"，不是"某个请求会命中哪条费率"，所以条件操作符不影响取值集合。
/// Builds the model → account-group and vendor → account-group indexes from the
/// support scopes declared in the snapshot.
///
/// Each declared model is indexed under every spelling a request can arrive
/// as: the spelling as written, its bare segment (`gpt-4o` for a declared
/// `openai/gpt-4o`), and the canonical catalog key (`openai/gpt-4o` for a
/// declared bare `gpt-4o`). Indexing all three is what lets the routing hot
/// path resolve a candidate pool with one lookup regardless of how either
/// side spelled the model — mirroring
/// [`crate::domain::SupportedModelEntry::lists_model`], which accepts the
/// same equivalences. The two implementations must agree, or the session
/// path (index) and the API-key path (per-group `supports`) would narrow to
/// different pools for the same declaration.
///
/// The vendor index holds **whole-vendor** declarations only: a vendor in
/// `supported_vendors` with no model entry narrowing it, or a model entry
/// with an empty list. A narrowed entry (non-empty `models`) deliberately
/// stays out — putting it in the vendor index would let a vendor-level
/// lookup serve models the operator never declared. Whole-vendor entries
/// (`models: []`) never expand into the model index: expanding them would
/// index every catalog model against those groups and make the index as
/// large as the catalog itself (see the field docs on
/// [`SqlPricingCatalogSnapshot::supported_groups_by_model`]).
fn index_account_group_support(
    scopes: &HashMap<i64, crate::domain::AccountGroupSupportScope>,
) -> (
    HashMap<String, BTreeSet<i64>>,
    HashMap<String, BTreeSet<i64>>,
) {
    let mut by_model: HashMap<String, BTreeSet<i64>> = HashMap::new();
    let mut by_vendor: HashMap<String, BTreeSet<i64>> = HashMap::new();
    for (group_id, scope) in scopes {
        for entry in &scope.models {
            let vendor_code = entry.vendor_code.trim().to_ascii_lowercase();
            if vendor_code.is_empty() {
                continue;
            }
            if entry.covers_whole_vendor() {
                by_vendor
                    .entry(vendor_code)
                    .or_default()
                    .insert(*group_id);
                continue;
            }
            for model in &entry.models {
                let model = model.trim().to_ascii_lowercase();
                if model.is_empty() {
                    continue;
                }
                by_model.entry(model.clone()).or_default().insert(*group_id);
                // Bare segment: a qualified declaration (`openai/gpt-4o`)
                // must answer a bare request key (`gpt-4o`) and vice versa.
                let bare = model.rsplit('/').next().unwrap_or(model.as_str());
                if !bare.is_empty() {
                    by_model.entry(bare.to_owned()).or_default().insert(*group_id);
                }
                if model.contains('/') {
                    // Already qualified: the as-written key above is the
                    // catalog key (modulo a foreign prefix, which the bare
                    // segment and the vendor-qualified key below still cover).
                    by_model
                        .entry(format!("{vendor_code}/{bare}"))
                        .or_default()
                        .insert(*group_id);
                } else {
                    by_model
                        .entry(format!("{vendor_code}/{model}"))
                        .or_default()
                        .insert(*group_id);
                }
            }
        }
        // A `supported_vendors` listing is a whole-vendor declaration only
        // when no model entry narrows that vendor (the model-entry-wins rule
        // of `AccountGroupSupportScope::supports`).
        for vendor in &scope.vendors {
            let vendor = vendor.trim().to_ascii_lowercase();
            if vendor.is_empty() {
                continue;
            }
            let narrowed = scope
                .models
                .iter()
                .any(|entry| {
                    entry.vendor_code.eq_ignore_ascii_case(&vendor)
                        && !entry.covers_whole_vendor()
                });
            if !narrowed {
                by_vendor.entry(vendor).or_default().insert(*group_id);
            }
        }
    }
    (by_model, by_vendor)
}

fn index_priced_video_tier_codes(
    prices: &[ScopedModelPrice],
) -> HashMap<(String, String), BTreeSet<String>> {
    let mut index: HashMap<(String, String), BTreeSet<String>> = HashMap::new();
    for price in prices {
        let Some(metadata) = price.value.rate_metadata.as_ref() else {
            continue;
        };
        for condition in metadata.conditions.iter() {
            if !condition.dimension_code.eq_ignore_ascii_case("tier_code") {
                continue;
            }
            // 条件值以 JSON 承载（`PricingRateCondition.value`），档位是其中的
            // 字符串标量；非字符串取值不是档位，跳过而不是转成字面量。
            let Some(value) = condition.value.as_str() else {
                continue;
            };
            let value = value.trim();
            if value.is_empty() {
                continue;
            }
            index
                .entry((
                    price.value.catalog_key.trim().to_ascii_lowercase(),
                    price.value.billing_meter.code().trim().to_ascii_lowercase(),
                ))
                .or_default()
                .insert(value.to_owned());
        }
    }
    index
}

/// 把 `ai_model_api_endpoint` 折叠成 `endpoint_code → [catalog_key]` 索引。
///
/// 端点码与模型键统一小写去空白后建索引：端点码由导入器从
/// `model_endpoint_descriptor` 写出（`gemini.image_generation`），而调用方拿到
/// 的是资源表的 `api_code`（`gemini.image_generation`）或 route key，两侧大小写
/// 与空白不保证一致。重复的 catalog key 只保留一次，顺序按加载顺序稳定。
fn index_model_keys_by_endpoint(rows: &[ModelApiEndpointRow]) -> HashMap<String, Vec<String>> {
    let mut index: HashMap<String, Vec<String>> = HashMap::new();
    for row in rows {
        let endpoint_code = row.endpoint_code.trim().to_ascii_lowercase();
        let catalog_key = row.catalog_key.trim().to_owned();
        if endpoint_code.is_empty() || catalog_key.is_empty() {
            continue;
        }
        let keys = index.entry(endpoint_code).or_default();
        if !keys.contains(&catalog_key) {
            keys.push(catalog_key);
        }
    }
    index
}

/// 档位裁决的纯核心：输入声明侧候选、报价侧集合与请求事实，输出判决。
///
/// 抽成自由函数是为了让"两处目录数据取交集"这条规则可以被直接单测，而不必
/// 先搭一个完整快照。语义与 `SqlPricingCatalogSnapshot::resolve_video_pricing_tier`
/// 的文档一致，这里只重复两处判序原因：
///
/// * **报价侧为空先行判定**：该计量单位在这个模型下没有任何档位条件费率，此时
///   无论声明侧怎么写都无价可查，原因与声明无关；
/// * **声明侧命中后取首个「同在报价侧」的档位码**：`tier_codes` 已按
///   `is_default` → 有分辨率 → 档位码排序，因此结果与加载顺序无关。
fn decide_video_pricing_tier(
    api_code: &str,
    meter_code: &str,
    resolution: Option<&str>,
    tiers: Option<&Vec<VideoPricingTier>>,
    priced: &BTreeSet<String>,
) -> VideoPricingTierDecision {
    let mut decision = VideoPricingTierDecision {
        priced_tier_codes: priced.iter().cloned().collect(),
        ..VideoPricingTierDecision::default()
    };

    if priced.is_empty() {
        decision.gap = Some(VideoPricingTierGap::MeterHasNoTierConditionedRate {
            meter: meter_code.to_owned(),
        });
        return decision;
    }

    let Some(expected_mode) = video_generation_mode_for_api_code(api_code) else {
        decision.gap = Some(VideoPricingTierGap::ApiCodeIsNotAGenerationMode {
            api_code: api_code.trim().to_owned(),
        });
        return decision;
    };
    let mode_tiers = tiers
        .map(|tiers| {
            tiers
                .iter()
                .filter(|tier| tier.generation_mode.as_deref() == Some(expected_mode))
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();
    if mode_tiers.is_empty() {
        decision.gap = Some(VideoPricingTierGap::NoProfileForGenerationMode {
            generation_mode: expected_mode.to_owned(),
        });
        return decision;
    }

    // 请求声明了分辨率时只认目录为该分辨率声明的档位：借另一个分辨率的价格
    // 等于凭空捏造费率。未给分辨率时按目录的排序取默认档位优先者。
    let requested = resolution.map(str::trim).filter(|value| !value.is_empty());
    let ordered = match requested {
        Some(requested) => mode_tiers
            .into_iter()
            .filter(|tier| tier.matches_resolution(requested))
            .collect::<Vec<_>>(),
        None => mode_tiers,
    };
    decision.declared_tier_codes = ordered
        .iter()
        .flat_map(|tier| tier.tier_codes.iter().cloned())
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect();
    for tier in &ordered {
        if let Some(code) = tier.tier_codes.iter().find(|code| priced.contains(*code)) {
            decision.tier_code = Some(code.clone());
            return decision;
        }
    }
    decision.gap = Some(VideoPricingTierGap::DeclaredTierNotPriced {
        declared: decision.declared_tier_codes.clone(),
        priced: decision.priced_tier_codes.clone(),
    });
    decision
}

impl SqlPricingCatalogSnapshot {
    pub fn from_rows(rows: PricingCatalogRows) -> DomainResult<Self> {
        Self::from_rows_and_managed_provider_secrets(rows, BTreeMap::new())
    }

    /// 目录对「这个模型的这个计量单位」的视频计价档位裁决。共享给两个 trait 实现，
    /// 使进程内快照与可刷新包装器不可能给出不同答案。
    ///
    /// 判决完全由目录两处数据取交集得到，不做任何命名猜测：
    ///
    /// * **声明侧**（`ai_model_video_profile`）：api code 的最后一段必须是目录的
    ///   `generationMode` 词汇（`kling.text_to_video` → `text_to_video`），
    ///   在该模式下按请求分辨率挑 profile（未给分辨率则取 `isDefault`，
    ///   再退回首个），取它声明的全部档位码；
    /// * **报价侧**（`pricing_rate` 的 `tier_code` 条件）：该
    ///   `(catalog_key, meter)` 实际报价的档位码集合。
    ///
    /// 只有**同时出现在两侧**的档位码才会成为 `tier_code`。两侧不相交时返回
    /// 带具体原因的缺口，绝不回退到"该模型的某个 profile"：`kling.avatar` /
    /// `kling.motion_control` 由 `audio_res_*`/`motion_res_*` 档位定价，而没有任何
    /// profile 声明它们，按普通视频档位兜底会把它们按更低的单价计费。全库还有 41
    /// 个模型存在同类不相交（profile 声明 `res_1080p`、费率只报
    /// `audio_res_1080p` 之类），档位价差可达 50%，因此"报缺口"是唯一正确结果：
    /// 按错误的档位收费比有诊断的缺口更糟。
    pub(crate) fn resolve_video_pricing_tier(
        &self,
        catalog_key: &str,
        api_code: &str,
        meter: &BillingMeter,
        resolution: Option<&str>,
    ) -> VideoPricingTierDecision {
        let priced = self
            .priced_video_tier_codes_by_model_meter
            .get(&(
                catalog_key.trim().to_ascii_lowercase(),
                meter.code().to_ascii_lowercase(),
            ))
            .cloned()
            .unwrap_or_default();
        decide_video_pricing_tier(
            api_code,
            meter.code(),
            resolution,
            self.video_pricing_tiers_by_model.get(catalog_key.trim()),
            &priced,
        )
    }

    pub fn from_rows_and_managed_provider_secrets(
        mut rows: PricingCatalogRows,
        managed_provider_secrets: BTreeMap<String, String>,
    ) -> DomainResult<Self> {
        // Diagnosis only applies to an empty pool; take it out before the row
        // vectors are consumed below.
        let upstream_route_gate_diagnosis = if rows.upstream_account_routes.is_empty() {
            rows.upstream_route_gate_diagnosis.take()
        } else {
            None
        };
        let pricing_plans = scoped_pricing_plans_with_standard_fallback(rows.pricing_plans)?;
        let prices = map_scoped_model_prices(rows.prices)?;
        let group_resource_prices = rows
            .group_resource_prices
            .into_iter()
            .map(|row| (row.tenant_id, row.organization_id, row.value))
            .collect::<Vec<_>>();
        let account_group_model_access_by_id = rows
            .upstream_account_groups
            .iter()
            .map(|row| {
                Ok((
                    row.id,
                    AccountGroupModelAccess {
                        group_id: row.id,
                        blacklist: parse_vendor_model_list(&row.model_blacklist_json)?,
                        whitelist: parse_vendor_model_list(&row.model_whitelist_json)?,
                    },
                ))
            })
            .collect::<DomainResult<HashMap<_, _>>>()?;
        let supplier_model_access_by_code = rows
            .upstream_supplier_model_access
            .iter()
            .map(|row| {
                Ok((
                    (
                        row.tenant_id,
                        row.organization_id,
                        row.supplier_code.clone(),
                    ),
                    SupplierModelAccess {
                        supplier_code: row.supplier_code.clone(),
                        blacklist: parse_vendor_model_list(&row.model_blacklist_json)?,
                        whitelist: parse_vendor_model_list(&row.model_whitelist_json)?,
                    },
                ))
            })
            .collect::<DomainResult<HashMap<_, _>>>()?;
        // 账号级模型黑白名单（scope_type='account' 聚合）
        let account_model_access_by_id = rows
            .upstream_account_model_access
            .into_iter()
            .map(|row| {
                Ok((
                    row.account_id,
                    AccountModelAccess {
                        account_id: row.account_id,
                        blacklist: parse_vendor_model_list(&row.model_blacklist_json)?,
                        whitelist: parse_vendor_model_list(&row.model_whitelist_json)?,
                    },
                ))
            })
            .collect::<DomainResult<HashMap<_, _>>>()?;
        // 账号计费模式映射（prepay/postpay）；同一账号多行取同一值
        let account_billing_modes = rows
            .upstream_account_routes
            .iter()
            .filter_map(|row| {
                row.billing_mode
                    .trim()
                    .is_empty()
                    .then_some(())
                    .map(|_| (row.account_id, row.billing_mode.clone()))
            })
            .collect::<HashMap<_, _>>();
        // Accounts that answer with the mock vendor profile. Stored as a set
        // because the only question the hot path asks is "is this account
        // mocked", never "what profile does it use".
        let account_mock_enabled = rows
            .upstream_account_routes
            .iter()
            .filter(|row| row.mock_enabled)
            .map(|row| row.account_id)
            .collect::<HashSet<_>>();
        let account_billing_disabled = rows
            .upstream_account_routes
            .iter()
            .filter(|row| !row.billing_enabled)
            .map(|row| row.account_id)
            .collect::<HashSet<_>>();
        // Per-account circuit thresholds; invalid JSON is skipped with a
        // warning (the account keeps the interceptor default), mirroring
        // the legacy telemetry plugin's parser.
        let account_circuit_failure_thresholds = rows
            .upstream_account_routes
            .iter()
            .filter_map(|row| {
                let raw = row.circuit_breaker_policy_json.as_deref()?.trim();
                if raw.is_empty() {
                    return None;
                }
                match crate::domain::ProviderCircuitBreakerPolicy::from_json_str(raw) {
                    Ok(policy) => u32::try_from(policy.failure_threshold).ok(),
                    Err(error) => {
                        tracing::warn!(
                            account_id = row.account_id,
                            error = %error,
                            "invalid circuit breaker policy in catalog snapshot; using interceptor default"
                        );
                        None
                    }
                }
                .map(|threshold| (row.account_id, threshold))
            })
            .collect::<HashMap<_, _>>();
        // 默认计费 region 映射；按 tenant/org/catalog_key 唯一键组装。全局
        // (0,0) 配置作为未匹配时的兜底，具体租户配置优先。
        let default_regions_by_key = default_regions_by_key_from_rows(&rows.default_regions);
        // 供应商默认 Base URL 映射（非 LLM 资源请求走默认端点）；按作用域建键，
        // 避免不同 tenant/org 的同名供应商互相覆盖。
        let supplier_default_base_url_by_code = rows
            .upstream_account_routes
            .iter()
            .filter_map(|row| {
                row.supplier_default_base_url
                    .as_deref()
                    .map(str::trim)
                    .filter(|value| !value.is_empty())
                    .map(|value| {
                        (
                            (row.tenant_id, row.organization_id, row.supplier_code.clone()),
                            value.to_owned(),
                        )
                    })
            })
            .collect::<HashMap<_, _>>();
        // 供应商类型映射（official / relay）。路由决策据此选择模型寻址方式：
        // 官方直连用 vendor-native id，中转站用全限定 vendor/model。
        let supplier_type_by_code = rows
            .upstream_supplier_model_access
            .iter()
            .filter_map(|row| {
                let supplier_code = row.supplier_code.trim();
                let supplier_type = row.supplier_type.trim();
                if supplier_code.is_empty() || supplier_type.is_empty() {
                    return None;
                }
                Some((
                    (
                        row.tenant_id,
                        row.organization_id,
                        supplier_code.to_ascii_lowercase(),
                    ),
                    supplier_type.to_ascii_lowercase(),
                ))
            })
            .collect::<HashMap<_, _>>();
        // 账号 Base URL 配置映射（账号覆盖 + 供应商协议 URL；账号优先于供应商的解析数据源）
        let account_base_url_config_by_id = rows
            .upstream_account_routes
            .iter()
            .filter_map(|row| {
                let account_protocol_base_urls =
                    parse_protocol_configs(&row.account_protocols_json);
                let supplier_protocol_base_urls =
                    parse_protocol_configs(&row.supplier_protocols_json);
                let has_config = row
                    .account_default_base_url
                    .as_deref()
                    .map(str::trim)
                    .is_some_and(|value| !value.is_empty())
                    || !account_protocol_base_urls.is_empty()
                    || !supplier_protocol_base_urls.is_empty();
                if !has_config {
                    return None;
                }
                Some((
                    row.account_id,
                    AccountBaseUrlConfig {
                        account_default_base_url: row.account_default_base_url.clone(),
                        account_protocol_base_urls,
                        supplier_protocol_base_urls,
                    },
                ))
            })
            .collect::<HashMap<_, _>>();
        let video_pricing_tiers_by_model = index_video_pricing_tiers(rows.model_video_profiles);
        // 报价侧与声明侧在同一个快照里取交集：两者必须来自同一次加载，否则
        // 刷新期间会拿旧声明配新费率。
        let priced_video_tier_codes_by_model_meter = index_priced_video_tier_codes(&prices);
        let model_keys_by_endpoint_code = index_model_keys_by_endpoint(&rows.model_api_endpoints);
        let mut group_modality_scopes = HashMap::with_capacity(rows.upstream_account_groups.len());
        let mut upstream_account_groups = Vec::with_capacity(rows.upstream_account_groups.len());
        let mut support_scope_by_group =
            HashMap::with_capacity(rows.upstream_account_groups.len());
        for row in rows.upstream_account_groups {
            group_modality_scopes.insert(row.id, row.modality_scope());
            support_scope_by_group.insert(row.id, row.support_scope());
            upstream_account_groups.push(row.try_into_domain()?);
        }
        let (supported_groups_by_model, supported_groups_by_vendor) =
            index_account_group_support(&support_scope_by_group);
        // Membership-level supported models: only configured entries are kept,
        // so an absent key means "not configured" and never overrides the group.
        let support_scope_by_group_member = rows
            .upstream_account_group_member_support_scopes
            .iter()
            .filter_map(|row| {
                let scope = row.support_scope();
                (!scope.is_unconstrained())
                    .then_some(((row.account_group_id, row.account_id), scope))
            })
            .collect::<HashMap<_, _>>();
        // One corrupt rule must not fail the whole catalog: an unknown scope or
        // an out-of-scope row is dropped and routing falls back to the account
        // default, exactly as before the table existed.
        let user_account_group_routes = rows
            .user_account_group_routes
            .into_iter()
            .filter_map(|row| row.try_into_domain())
            .collect::<Vec<_>>();
        let mut snapshot = Self {
            vendors: map_rows(rows.vendors, ModelVendorRow::try_into_domain)?,
            models: map_rows(rows.models, AiModelRow::try_into_domain)?,
            model_upstream_routes: map_rows(
                rows.model_upstream_routes,
                ModelUpstreamRouteRow::try_into_domain,
            )?,
            upstream_account_routes: map_rows(
                rows.upstream_account_routes,
                UpstreamAccountRouteRow::try_into_domain,
            )?
            .into(),
            model_mappings: map_rows(rows.model_mappings, ModelMappingRuleRow::try_into_domain)?,
            pricing_plans,
            pricing_rules: rows
                .pricing_rules
                .into_iter()
                .map(|row| row.value)
                .collect(),
            account_rate_cards: rows
                .account_rate_cards
                .into_iter()
                .map(|row| row.value)
                .collect(),
            upstream_account_groups,
            user_account_group_routes,
            group_modality_scopes,
            support_scope_by_group,
            support_scope_by_group_member,
            supported_groups_by_model,
            supported_groups_by_vendor,
            api_keys: map_rows(rows.api_keys, GatewayApiKeyRow::try_into_domain)?,
            access_policies: map_rows(
                rows.access_policies,
                GatewayAccessPolicyRow::try_into_domain,
            )?,
            quota_policies: map_rows(rows.quota_policies, QuotaPolicyRow::try_into_domain)?,
            gateway_risk_rules: map_rows(
                rows.gateway_risk_rules,
                GatewayRiskRuleRow::try_into_domain,
            )?,
            upstream_account_group_metric_snapshots: map_rows(
                rows.upstream_account_group_metric_snapshots,
                UpstreamAccountGroupMetricSnapshotRow::try_into_domain,
            )?,
            prices,
            group_resource_prices,
            managed_provider_secrets,
            upstream_route_gate_diagnosis,
            account_group_model_access_by_id,
            supplier_model_access_by_code,
            account_model_access_by_id,
            supplier_default_base_url_by_code,
            supplier_type_by_code,
            account_base_url_config_by_id,
            account_billing_modes,
            account_mock_enabled,
            account_billing_disabled,
            account_circuit_failure_thresholds,
            models_by_key: HashMap::new(),
            models_by_name: HashMap::new(),
            models_by_alias_slug: HashMap::new(),
            models_by_model_id_slug: HashMap::new(),
            api_keys_by_hash: HashMap::new(),
            api_keys_by_id: HashMap::new(),
            upstream_account_groups_by_id: HashMap::new(),
            pricing_plans_by_code: HashMap::new(),
            vendors_by_code: HashMap::new(),
            model_upstream_routes_by_key: HashMap::new(),
            group_resource_prices_by_group: HashMap::new(),
            prices_by_key: HashMap::new(),
            default_regions_by_key,
            video_pricing_tiers_by_model,
            priced_video_tier_codes_by_model_meter,
            model_keys_by_endpoint_code,
        };
        snapshot.build_indexes();
        Ok(snapshot)
    }

    /// Build HashMap indexes from the Vec collections for O(1) hot-path
    /// lookups. Called once after snapshot creation; all subsequent
    /// `find_*` calls use these indexes instead of linear scans.
    fn build_indexes(&mut self) {
        self.models_by_key = self
            .models
            .iter()
            .map(|model| (model.catalog_key.clone(), model.clone()))
            .collect();
        self.models_by_name = self.models.iter().fold(HashMap::new(), |mut index, model| {
            for name in [&model.catalog_key, &model.model] {
                let keys = index.entry(name.clone()).or_default();
                if !keys.contains(&model.catalog_key) {
                    keys.push(model.catalog_key.clone());
                }
            }
            index
        });
        // OpenRouter 风格容错索引：与 `model_catalog_keys_by_name` 的 probe
        // 层级一一对应（整键 slug → model 段 slug），键统一小写化并把 `.` 折叠
        // 为 `-`（`anthropic/claude-opus-4.5` ↔ `anthropic/claude-opus-4-5`）。
        self.models_by_alias_slug = self.models.iter().fold(HashMap::new(), |mut index, model| {
            for slug_source in [&model.catalog_key, &model.model] {
                let slug = model_alias_slug(slug_source);
                if slug.is_empty() {
                    continue;
                }
                let keys = index.entry(slug).or_default();
                if !keys.contains(&model.catalog_key) {
                    keys.push(model.catalog_key.clone());
                }
            }
            index
        });
        self.models_by_model_id_slug =
            self.models.iter().fold(HashMap::new(), |mut index, model| {
                for slug_source in [model_id_segment(&model.catalog_key), model.model.as_str()] {
                    let slug = model_alias_slug(slug_source);
                    if slug.is_empty() {
                        continue;
                    }
                    let keys = index.entry(slug).or_default();
                    if !keys.contains(&model.catalog_key) {
                        keys.push(model.catalog_key.clone());
                    }
                }
                index
            });
        self.api_keys_by_hash = self
            .api_keys
            .iter()
            .map(|api_key| (api_key.key_hash.clone(), api_key.clone()))
            .collect();
        self.api_keys_by_id = self
            .api_keys
            .iter()
            .map(|api_key| (api_key.id, api_key.clone()))
            .collect();
        self.upstream_account_groups_by_id = self
            .upstream_account_groups
            .iter()
            .map(|group| (group.id, group.clone()))
            .collect();
        self.pricing_plans_by_code =
            self.pricing_plans
                .iter()
                .fold(HashMap::new(), |mut index, plan| {
                    index
                        .entry(plan.value.plan_code.clone())
                        .or_default()
                        .push(plan.clone());
                    index
                });
        self.vendors_by_code = self
            .vendors
            .iter()
            .map(|vendor| (vendor.vendor_code.clone(), vendor.clone()))
            .collect();
        self.model_upstream_routes_by_key =
            self.model_upstream_routes
                .iter()
                .fold(HashMap::new(), |mut acc, route| {
                    acc.entry(route.catalog_key.trim().to_owned())
                        .or_default()
                        .push(route.clone());
                    acc
                });
        self.prices_by_key = self.prices.iter().fold(HashMap::new(), |mut index, price| {
            index
                .entry(price.value.catalog_key.trim().to_owned())
                .or_default()
                .push(price.clone());
            index
        });
        self.group_resource_prices_by_group =
            self.group_resource_prices
                .iter()
                .fold(HashMap::new(), |mut index, (tenant_id, organization_id, price)| {
                    index
                        .entry((*tenant_id, *organization_id, price.account_group_id))
                        .or_default()
                        .push(price.clone());
                    index
                });
    }

    pub fn managed_provider_secrets(&self) -> BTreeMap<String, String> {
        self.managed_provider_secrets.clone()
    }

    pub fn summary(&self) -> SqlPricingCatalogSnapshotSummary {
        SqlPricingCatalogSnapshotSummary {
            vendors: self.vendors.len(),
            models: self.models.len(),
            model_upstream_routes: self.model_upstream_routes.len(),
            callable_model_upstream_routes: self
                .model_upstream_routes
                .iter()
                .filter(|route| {
                    has_text(route.base_url.as_deref()) && has_text(route.secret_ref.as_deref())
                })
                .count(),
            upstream_account_routes: self.upstream_account_routes.len(),
            callable_upstream_account_routes: self
                .upstream_account_routes
                .iter()
                .filter(|route| {
                    has_text(route.base_url.as_deref()) && has_text(route.secret_ref.as_deref())
                })
                .count(),
            provider_upstream_account_group_bindings: self
                .upstream_account_routes
                .iter()
                .map(|route| route.account_group_bindings.len())
                .sum(),
            model_mappings: self.model_mappings.len(),
            pricing_plans: self.pricing_plans.len(),
            pricing_rules: self.pricing_rules.len(),
            upstream_account_groups: self.upstream_account_groups.len(),
            upstream_suppliers: self.supplier_model_access_by_code.len(),
            api_keys: self.api_keys.len(),
            prices: self.prices.len(),
            managed_provider_secrets: self.managed_provider_secrets.len(),
        }
    }

    fn visible_model_prices(
        &self,
        tenant_id: i64,
        organization_id: i64,
        model: &str,
        matches: impl Fn(&ModelPrice) -> bool,
    ) -> Vec<ModelPrice> {
        let Some(prices) = self.prices_by_key.get(model.trim()) else {
            return Vec::new();
        };

        let mut best_specificity: HashMap<ModelPriceBusinessIdentity, u8> = HashMap::new();
        for price in prices {
            if !matches(&price.value) {
                continue;
            }
            let Some(specificity) = scope_specificity(
                price.tenant_id,
                price.organization_id,
                tenant_id,
                organization_id,
            ) else {
                continue;
            };
            let identity = ModelPriceBusinessIdentity::from(&price.value);
            best_specificity
                .entry(identity)
                .and_modify(|current| *current = (*current).max(specificity))
                .or_insert(specificity);
        }

        let mut emitted = HashSet::new();
        prices
            .iter()
            .filter_map(|price| {
                if !matches(&price.value) {
                    return None;
                }
                let specificity = scope_specificity(
                    price.tenant_id,
                    price.organization_id,
                    tenant_id,
                    organization_id,
                )?;
                let identity = ModelPriceBusinessIdentity::from(&price.value);
                if best_specificity.get(&identity) != Some(&specificity)
                    || !emitted.insert(identity)
                {
                    return None;
                }
                Some(price.value.clone())
            })
            .collect()
    }

    fn scoped_pricing_plan(
        &self,
        tenant_id: i64,
        organization_id: i64,
        plan_code: &str,
    ) -> Option<PricingPlan> {
        let plans = self.pricing_plans_by_code.get(plan_code.trim())?;
        let mut selected: Option<(u8, &PricingPlan)> = None;
        for plan in plans {
            let Some(specificity) = scope_specificity(
                plan.tenant_id,
                plan.organization_id,
                tenant_id,
                organization_id,
            ) else {
                continue;
            };
            if selected
                .as_ref()
                .map(|(current, _)| specificity > *current)
                .unwrap_or(true)
            {
                selected = Some((specificity, &plan.value));
            }
        }
        selected.map(|(_, plan)| plan.clone())
    }
}

tokio::task_local! {
    /// Snapshot generation pinned for the current request task; set by
    /// `RefreshableSqlPricingCatalog::with_pinned_snapshot` around the
    /// whole invocation pipeline execution.
    static PINNED_SNAPSHOT: Arc<SqlPricingCatalogSnapshot>;
}

pub struct RefreshableSqlPricingCatalog {
    snapshot: ArcSwap<SqlPricingCatalogSnapshot>,
}

impl RefreshableSqlPricingCatalog {
    pub fn new(snapshot: SqlPricingCatalogSnapshot) -> Self {
        Self {
            snapshot: ArcSwap::from_pointee(snapshot),
        }
    }

    pub fn replace_snapshot(&self, snapshot: SqlPricingCatalogSnapshot) {
        self.snapshot.store(Arc::new(snapshot));
    }

    fn current_snapshot(&self) -> Arc<SqlPricingCatalogSnapshot> {
        PINNED_SNAPSHOT
            .try_with(Arc::clone)
            .unwrap_or_else(|_| self.snapshot.load_full())
    }
}

impl UpstreamAccountRouteCatalog for RefreshableSqlPricingCatalog {
    fn shared_upstream_account_routes(&self) -> Arc<[UpstreamAccountRoute]> {
        Arc::clone(&self.current_snapshot().upstream_account_routes)
    }

    fn list_session_account_groups(&self) -> Vec<crate::domain::SessionAccountGroup> {
        self.current_snapshot().list_session_account_groups()
    }

    fn list_user_account_group_routes(&self) -> Vec<crate::domain::UserAccountGroupRoute> {
        self.current_snapshot().list_user_account_group_routes()
    }

    fn video_pricing_tier(
        &self,
        catalog_key: &str,
        api_code: &str,
        meter: &BillingMeter,
        resolution: Option<&str>,
    ) -> VideoPricingTierDecision {
        self.current_snapshot()
            .resolve_video_pricing_tier(catalog_key, api_code, meter, resolution)
    }

    fn upstream_route_gate_diagnosis(&self) -> Option<UpstreamRouteGateDiagnosis> {
        self.current_snapshot().upstream_route_gate_diagnosis()
    }

    fn account_group_model_access(&self, group_id: i64) -> Option<AccountGroupModelAccess> {
        self.current_snapshot().account_group_model_access(group_id)
    }

    fn supported_group_ids_for_model(&self, model_keys: &[&str]) -> BTreeSet<i64> {
        self.current_snapshot()
            .supported_group_ids_for_model(model_keys)
    }

    fn account_group_support_scope(
        &self,
        group_id: i64,
    ) -> Option<crate::domain::AccountGroupSupportScope> {
        self.current_snapshot().account_group_support_scope(group_id)
    }

    fn account_group_member_support_scope(
        &self,
        group_id: i64,
        account_id: i64,
    ) -> Option<crate::domain::AccountGroupSupportScope> {
        self.current_snapshot()
            .account_group_member_support_scope(group_id, account_id)
    }

    fn supplier_model_access(
        &self,
        supplier_code: &str,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<SupplierModelAccess> {
        self.current_snapshot().supplier_model_access(
            supplier_code,
            tenant_id,
            organization_id,
        )
    }

    fn supplier_default_base_url(
        &self,
        supplier_code: &str,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<String> {
        self.current_snapshot()
            .supplier_default_base_url_by_code
            .get(&(tenant_id, organization_id, supplier_code.to_owned()))
            .cloned()
    }

    fn supplier_type(
        &self,
        supplier_code: &str,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<String> {
        self.current_snapshot()
            .supplier_type_by_code
            .get(&(
                tenant_id,
                organization_id,
                supplier_code.trim().to_ascii_lowercase(),
            ))
            .cloned()
    }

    fn account_base_url_config(&self, account_id: i64) -> Option<AccountBaseUrlConfig> {
        self.current_snapshot()
            .account_base_url_config_by_id
            .get(&account_id)
            .cloned()
    }

    // NOTE: these three delegations were missing, so on the refreshable
    // (production) catalog the trait defaults silently applied — every
    // account billed as `prepay`, mock accounts never resolved, and sticky
    // model-access checks never fired. The snapshot implementations below
    // were correct; only the forwarding wrapper was incomplete.
    fn account_model_access(
        &self,
        account_id: i64,
    ) -> Option<crate::ports::AccountModelAccess> {
        self.current_snapshot().account_model_access(account_id)
    }

    fn account_billing_mode(&self, account_id: i64) -> Option<String> {
        self.current_snapshot().account_billing_mode(account_id)
    }

    fn account_mock_enabled(&self, account_id: i64) -> bool {
        self.current_snapshot().account_mock_enabled(account_id)
    }

    fn account_billing_enabled(&self, account_id: i64) -> bool {
        self.current_snapshot().account_billing_enabled(account_id)
    }

    fn circuit_breaker_failure_threshold(&self, account_id: i64) -> Option<u32> {
        self.current_snapshot()
            .circuit_breaker_failure_threshold(account_id)
    }

    fn with_pinned_snapshot<'a>(
        &'a self,
        fut: std::pin::Pin<Box<dyn std::future::Future<Output = ()> + Send + 'a>>,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = ()> + Send + 'a>> {
        let pinned = self.current_snapshot();
        Box::pin(PINNED_SNAPSHOT.scope(pinned, fut))
    }

    fn model_catalog_keys_by_name(&self, model_name: &str) -> Vec<String> {
        self.current_snapshot()
            .model_catalog_keys_by_name(model_name)
    }

    /// Forwards to the snapshot's name index.
    ///
    /// Without this override the trait default runs `visit_models` over the
    /// whole catalog and allocates a `format!("{model_name}/")` probe per
    /// model, and it sits on the mandatory route-planning path of every
    /// model-scoped open-api call (`route_planning` step 2).
    fn model_vendor_codes_by_name(&self, model_name: &str) -> Vec<String> {
        self.current_snapshot()
            .model_vendor_codes_by_name(model_name)
    }

    fn model_catalog_keys_for_endpoint(&self, endpoint_code: &str) -> Vec<String> {
        self.current_snapshot()
            .model_catalog_keys_for_endpoint(endpoint_code)
    }
}

impl PricingCatalog for RefreshableSqlPricingCatalog {
    fn visit_models(&self, vendor_code: Option<&str>, visitor: &mut dyn FnMut(&AiModel) -> bool) {
        self.current_snapshot().visit_models(vendor_code, visitor);
    }

    fn list_model_upstream_routes(&self, model: &str) -> Vec<ModelUpstreamRoute> {
        self.current_snapshot().list_model_upstream_routes(model)
    }

    fn list_upstream_account_routes(&self) -> Vec<UpstreamAccountRoute> {
        self.current_snapshot().list_upstream_account_routes()
    }

    fn list_model_mappings(&self) -> Vec<ModelMappingRule> {
        self.current_snapshot().list_model_mappings()
    }

    fn list_api_keys(&self) -> Vec<GatewayApiKey> {
        self.current_snapshot().list_api_keys()
    }

    fn list_upstream_account_groups(&self) -> Vec<UpstreamAccountGroup> {
        self.current_snapshot().list_upstream_account_groups()
    }

    fn list_model_prices(
        &self,
        model: &str,
        price_side: PriceSide,
        billing_meter: BillingMeter,
    ) -> Vec<ModelPrice> {
        self.current_snapshot()
            .list_model_prices(model, price_side, billing_meter)
    }

    fn list_model_prices_for_side(&self, model: &str, price_side: PriceSide) -> Vec<ModelPrice> {
        self.current_snapshot()
            .list_model_prices_for_side(model, price_side)
    }

    fn list_model_prices_for_scope(
        &self,
        tenant_id: i64,
        organization_id: i64,
        model: &str,
        price_side: PriceSide,
        billing_meter: BillingMeter,
    ) -> Vec<ModelPrice> {
        self.current_snapshot().list_model_prices_for_scope(
            tenant_id,
            organization_id,
            model,
            price_side,
            billing_meter,
        )
    }

    fn list_model_prices_for_scope_side(
        &self,
        tenant_id: i64,
        organization_id: i64,
        model: &str,
        price_side: PriceSide,
    ) -> Vec<ModelPrice> {
        self.current_snapshot().list_model_prices_for_scope_side(
            tenant_id,
            organization_id,
            model,
            price_side,
        )
    }

    fn find_api_key(&self, api_key_id: i64) -> Option<GatewayApiKey> {
        self.current_snapshot().find_api_key(api_key_id)
    }

    fn find_api_key_by_hash(&self, key_hash: &str) -> Option<GatewayApiKey> {
        self.current_snapshot().find_api_key_by_hash(key_hash)
    }

    fn find_upstream_account_group(&self, group_id: i64) -> Option<UpstreamAccountGroup> {
        self.current_snapshot()
            .find_upstream_account_group(group_id)
    }

    fn find_access_policy(&self, policy_id: i64) -> Option<GatewayAccessPolicy> {
        self.current_snapshot().find_access_policy(policy_id)
    }

    fn find_quota_policy(&self, policy_id: i64) -> Option<QuotaPolicy> {
        self.current_snapshot().find_quota_policy(policy_id)
    }

    fn list_gateway_risk_rules(&self) -> Vec<GatewayRiskRule> {
        self.current_snapshot().list_gateway_risk_rules()
    }

    fn find_latest_upstream_account_group_metric_snapshot(
        &self,
        group_id: i64,
    ) -> Option<UpstreamAccountGroupMetricSnapshot> {
        self.current_snapshot()
            .find_latest_upstream_account_group_metric_snapshot(group_id)
    }

    fn find_pricing_plan(&self, plan_code: &str) -> Option<PricingPlan> {
        self.current_snapshot().find_pricing_plan(plan_code)
    }

    fn list_pricing_rules_for_plan(
        &self,
        tenant_id: i64,
        organization_id: i64,
        pricing_plan_id: i64,
        plan_code: &str,
    ) -> Vec<PricingRule> {
        self.current_snapshot().list_pricing_rules_for_plan(
            tenant_id,
            organization_id,
            pricing_plan_id,
            plan_code,
        )
    }

    fn list_account_rate_cards(
        &self,
        tenant_id: i64,
        organization_id: i64,
    ) -> Vec<AccountRateCard> {
        self.current_snapshot()
            .list_account_rate_cards(tenant_id, organization_id)
    }

    fn list_group_resource_prices(
        &self,
        tenant_id: i64,
        organization_id: i64,
        account_group_id: i64,
    ) -> Vec<crate::domain::GroupResourcePrice> {
        self.current_snapshot().list_group_resource_prices(
            tenant_id,
            organization_id,
            account_group_id,
        )
    }

    fn find_pricing_plan_for_scope(
        &self,
        tenant_id: i64,
        organization_id: i64,
        plan_code: &str,
    ) -> Option<PricingPlan> {
        self.current_snapshot()
            .find_pricing_plan_for_scope(tenant_id, organization_id, plan_code)
    }

    fn find_pricing_plan_by_identity(
        &self,
        tenant_id: i64,
        organization_id: i64,
        pricing_plan_id: i64,
        plan_code: &str,
    ) -> Option<PricingPlan> {
        self.current_snapshot().find_pricing_plan_by_identity(
            tenant_id,
            organization_id,
            pricing_plan_id,
            plan_code,
        )
    }

    fn find_model(&self, model: &str) -> Option<AiModel> {
        self.current_snapshot().find_model(model)
    }

    fn find_vendor(&self, vendor_code: &str) -> Option<ModelVendorDefinition> {
        self.current_snapshot().find_vendor(vendor_code)
    }

    fn resolve_model_mapping(
        &self,
        source_model: &str,
        context: &ResolveModelMappingContext,
    ) -> Option<ModelMappingRule> {
        self.current_snapshot()
            .resolve_model_mapping(source_model, context)
    }

    fn find_model_upstream_route(
        &self,
        model: &str,
        supplier_code: &str,
    ) -> Option<ModelUpstreamRoute> {
        self.current_snapshot()
            .find_model_upstream_route(model, supplier_code)
    }

    fn find_model_price(
        &self,
        model: &str,
        price_side: PriceSide,
        billing_meter: BillingMeter,
        supplier_code: Option<&str>,
        pricing_plan_code: Option<&str>,
    ) -> Option<ModelPrice> {
        self.current_snapshot().find_model_price(
            model,
            price_side,
            billing_meter,
            supplier_code,
            pricing_plan_code,
        )
    }

    fn find_model_price_for_scope(
        &self,
        tenant_id: i64,
        organization_id: i64,
        model: &str,
        price_side: PriceSide,
        billing_meter: BillingMeter,
        supplier_code: Option<&str>,
        pricing_plan_code: Option<&str>,
    ) -> Option<ModelPrice> {
        self.current_snapshot().find_model_price_for_scope(
            tenant_id,
            organization_id,
            model,
            price_side,
            billing_meter,
            supplier_code,
            pricing_plan_code,
        )
    }
}

impl PricingDefaultRegionProvider for RefreshableSqlPricingCatalog {
    fn default_billing_region(
        &self,
        tenant_id: i64,
        organization_id: i64,
        catalog_key: &str,
    ) -> Option<String> {
        self.current_snapshot()
            .default_billing_region(tenant_id, organization_id, catalog_key)
    }
}

impl PricingCatalog for SqlPricingCatalogSnapshot {
    fn visit_models(&self, vendor_code: Option<&str>, visitor: &mut dyn FnMut(&AiModel) -> bool) {
        for model in self.models.iter().filter(|model| {
            vendor_code
                .map(|vendor_code| model.vendor_code == vendor_code)
                .unwrap_or(true)
        }) {
            if !visitor(model) {
                break;
            }
        }
    }

    fn list_model_upstream_routes(&self, model: &str) -> Vec<ModelUpstreamRoute> {
        self.model_upstream_routes_by_key
            .get(model.trim())
            .cloned()
            .unwrap_or_default()
    }

    fn list_upstream_account_routes(&self) -> Vec<UpstreamAccountRoute> {
        self.upstream_account_routes.to_vec()
    }

    fn list_model_mappings(&self) -> Vec<ModelMappingRule> {
        self.model_mappings.clone()
    }

    fn list_api_keys(&self) -> Vec<GatewayApiKey> {
        self.api_keys.clone()
    }

    fn list_upstream_account_groups(&self) -> Vec<UpstreamAccountGroup> {
        self.upstream_account_groups.clone()
    }

    fn list_model_prices(
        &self,
        model: &str,
        price_side: PriceSide,
        billing_meter: BillingMeter,
    ) -> Vec<ModelPrice> {
        self.visible_model_prices(0, 0, model, |price| {
            price.price_side == price_side && price.billing_meter == billing_meter
        })
    }

    fn list_model_prices_for_side(&self, model: &str, price_side: PriceSide) -> Vec<ModelPrice> {
        self.visible_model_prices(0, 0, model, |price| price.price_side == price_side)
    }

    fn list_model_prices_for_scope(
        &self,
        tenant_id: i64,
        organization_id: i64,
        model: &str,
        price_side: PriceSide,
        billing_meter: BillingMeter,
    ) -> Vec<ModelPrice> {
        self.visible_model_prices(tenant_id, organization_id, model, |price| {
            price.price_side == price_side && price.billing_meter == billing_meter
        })
    }

    fn list_model_prices_for_scope_side(
        &self,
        tenant_id: i64,
        organization_id: i64,
        model: &str,
        price_side: PriceSide,
    ) -> Vec<ModelPrice> {
        self.visible_model_prices(tenant_id, organization_id, model, |price| {
            price.price_side == price_side
        })
    }

    fn find_api_key(&self, api_key_id: i64) -> Option<GatewayApiKey> {
        self.api_keys_by_id.get(&api_key_id).cloned()
    }

    fn find_api_key_by_hash(&self, key_hash: &str) -> Option<GatewayApiKey> {
        self.api_keys_by_hash.get(key_hash).cloned()
    }

    fn find_upstream_account_group(&self, group_id: i64) -> Option<UpstreamAccountGroup> {
        self.upstream_account_groups_by_id.get(&group_id).cloned()
    }

    fn find_access_policy(&self, policy_id: i64) -> Option<GatewayAccessPolicy> {
        self.access_policies
            .iter()
            .find(|policy| policy.id == policy_id)
            .cloned()
    }

    fn find_quota_policy(&self, policy_id: i64) -> Option<QuotaPolicy> {
        self.quota_policies
            .iter()
            .find(|policy| policy.id == policy_id)
            .cloned()
    }

    fn list_gateway_risk_rules(&self) -> Vec<GatewayRiskRule> {
        self.gateway_risk_rules.clone()
    }

    fn find_latest_upstream_account_group_metric_snapshot(
        &self,
        group_id: i64,
    ) -> Option<UpstreamAccountGroupMetricSnapshot> {
        self.upstream_account_group_metric_snapshots
            .iter()
            .find(|snapshot| snapshot.account_group_id == group_id)
            .cloned()
    }

    fn find_pricing_plan(&self, plan_code: &str) -> Option<PricingPlan> {
        self.scoped_pricing_plan(0, 0, plan_code)
    }

    fn list_pricing_rules_for_plan(
        &self,
        tenant_id: i64,
        organization_id: i64,
        pricing_plan_id: i64,
        plan_code: &str,
    ) -> Vec<PricingRule> {
        self.pricing_rules
            .iter()
            .filter(|rule| {
                rule.tenant_id == tenant_id
                    && rule.organization_id == organization_id
                    && rule.pricing_plan_id == pricing_plan_id
                    && rule.plan_code == plan_code
            })
            .cloned()
            .collect()
    }

    fn list_account_rate_cards(
        &self,
        tenant_id: i64,
        organization_id: i64,
    ) -> Vec<AccountRateCard> {
        self.account_rate_cards
            .iter()
            .filter(|card| {
                (card.tenant_id == tenant_id && card.organization_id == organization_id)
                    || (card.tenant_id == 0 && card.organization_id == 0)
            })
            .cloned()
            .collect()
    }

    /// Returns the account-group per-resource price layer, filtered to the
    /// caller scope. A row owned by another tenant or organization is never
    /// returned, so one group id cannot leak pricing across scopes.
    fn list_group_resource_prices(
        &self,
        tenant_id: i64,
        organization_id: i64,
        account_group_id: i64,
    ) -> Vec<crate::domain::GroupResourcePrice> {
        self.group_resource_prices_by_group
            .get(&(tenant_id, organization_id, account_group_id))
            .cloned()
            .unwrap_or_default()
    }
    fn find_pricing_plan_for_scope(
        &self,
        tenant_id: i64,
        organization_id: i64,
        plan_code: &str,
    ) -> Option<PricingPlan> {
        self.scoped_pricing_plan(tenant_id, organization_id, plan_code)
    }

    fn find_pricing_plan_by_identity(
        &self,
        tenant_id: i64,
        organization_id: i64,
        pricing_plan_id: i64,
        plan_code: &str,
    ) -> Option<PricingPlan> {
        self.pricing_plans
            .iter()
            .find(|plan| {
                plan.id == pricing_plan_id
                    && plan.tenant_id == tenant_id
                    && plan.organization_id == organization_id
                    && plan.value.plan_code == plan_code
            })
            .map(|plan| plan.value.clone())
    }

    fn find_model(&self, model: &str) -> Option<AiModel> {
        self.models_by_key.get(model.trim()).cloned()
    }

    fn find_vendor(&self, vendor_code: &str) -> Option<ModelVendorDefinition> {
        self.vendors_by_code.get(vendor_code).cloned()
    }

    fn resolve_model_mapping(
        &self,
        source_model: &str,
        context: &ResolveModelMappingContext,
    ) -> Option<ModelMappingRule> {
        resolve_model_mapping_from_rules(&self.model_mappings, source_model, context)
    }

    fn find_model_upstream_route(
        &self,
        model: &str,
        supplier_code: &str,
    ) -> Option<ModelUpstreamRoute> {
        self.model_upstream_routes_by_key
            .get(model.trim())
            .and_then(|routes| {
                routes
                    .iter()
                    .find(|route| route.supplier_code == supplier_code)
                    .cloned()
            })
    }

    fn find_model_price(
        &self,
        model: &str,
        price_side: PriceSide,
        billing_meter: BillingMeter,
        supplier_code: Option<&str>,
        pricing_plan_code: Option<&str>,
    ) -> Option<ModelPrice> {
        self.find_model_price_for_scope(
            0,
            0,
            model,
            price_side,
            billing_meter,
            supplier_code,
            pricing_plan_code,
        )
    }

    fn find_model_price_for_scope(
        &self,
        tenant_id: i64,
        organization_id: i64,
        model: &str,
        price_side: PriceSide,
        billing_meter: BillingMeter,
        supplier_code: Option<&str>,
        pricing_plan_code: Option<&str>,
    ) -> Option<ModelPrice> {
        self.visible_model_prices(tenant_id, organization_id, model, |price| {
            price.price_side == price_side
                && price.billing_meter == billing_meter
                && option_matches(price.supplier_code.as_deref(), supplier_code)
                && option_matches(price.pricing_plan_code.as_deref(), pricing_plan_code)
        })
        .into_iter()
        .next()
    }
}

impl UpstreamAccountRouteCatalog for SqlPricingCatalogSnapshot {
    fn shared_upstream_account_routes(&self) -> Arc<[UpstreamAccountRoute]> {
        Arc::clone(&self.upstream_account_routes)
    }

    fn list_session_account_groups(&self) -> Vec<crate::domain::SessionAccountGroup> {
        self.upstream_account_groups
            .iter()
            .cloned()
            .map(|group| {
                let scope = self
                    .group_modality_scopes
                    .get(&group.id)
                    .cloned()
                    .unwrap_or_default();
                crate::domain::SessionAccountGroup::new(group, scope)
            })
            .collect()
    }

    fn list_user_account_group_routes(&self) -> Vec<crate::domain::UserAccountGroupRoute> {
        self.user_account_group_routes.clone()
    }

    fn video_pricing_tier(
        &self,
        catalog_key: &str,
        api_code: &str,
        meter: &BillingMeter,
        resolution: Option<&str>,
    ) -> VideoPricingTierDecision {
        self.resolve_video_pricing_tier(catalog_key, api_code, meter, resolution)
    }

    fn upstream_route_gate_diagnosis(&self) -> Option<UpstreamRouteGateDiagnosis> {
        self.upstream_route_gate_diagnosis
    }

    fn account_group_model_access(&self, group_id: i64) -> Option<AccountGroupModelAccess> {
        self.account_group_model_access_by_id
            .get(&group_id)
            .cloned()
    }

    fn supported_group_ids_for_model(&self, model_keys: &[&str]) -> BTreeSet<i64> {
        let mut ids: BTreeSet<i64> = BTreeSet::new();
        for key in model_keys {
            let key = key.trim().to_ascii_lowercase();
            if key.is_empty() {
                continue;
            }
            if let Some(groups) = self.supported_groups_by_model.get(&key) {
                ids.extend(groups.iter().copied());
            }
            // Whole-vendor declarations answer any qualified key of their
            // vendor. A bare key carries no vendor, so it cannot consult
            // this index — callers pass the catalog key alongside the bare
            // id (`narrow_candidates_to_declared_support` does), which is
            // what makes the whole-vendor answer reachable.
            if let Some((vendor, _)) = key.split_once('/') {
                if let Some(groups) = self.supported_groups_by_vendor.get(vendor) {
                    ids.extend(groups.iter().copied());
                }
            }
        }
        ids
    }

    fn account_group_support_scope(
        &self,
        group_id: i64,
    ) -> Option<crate::domain::AccountGroupSupportScope> {
        self.support_scope_by_group.get(&group_id).cloned()
    }

    fn account_group_member_support_scope(
        &self,
        group_id: i64,
        account_id: i64,
    ) -> Option<crate::domain::AccountGroupSupportScope> {
        self.support_scope_by_group_member
            .get(&(group_id, account_id))
            .cloned()
    }

    fn supplier_model_access(
        &self,
        supplier_code: &str,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<SupplierModelAccess> {
        self.supplier_model_access_by_code
            .get(&(tenant_id, organization_id, supplier_code.to_owned()))
            .cloned()
    }

    fn account_model_access(&self, account_id: i64) -> Option<AccountModelAccess> {
        self.account_model_access_by_id.get(&account_id).cloned()
    }

    fn supplier_default_base_url(
        &self,
        supplier_code: &str,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<String> {
        self.supplier_default_base_url_by_code
            .get(&(tenant_id, organization_id, supplier_code.to_owned()))
            .cloned()
    }

    fn supplier_type(
        &self,
        supplier_code: &str,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<String> {
        self.supplier_type_by_code
            .get(&(
                tenant_id,
                organization_id,
                supplier_code.trim().to_ascii_lowercase(),
            ))
            .cloned()
    }

    fn account_base_url_config(&self, account_id: i64) -> Option<AccountBaseUrlConfig> {
        self.account_base_url_config_by_id.get(&account_id).cloned()
    }

    fn account_billing_mode(&self, account_id: i64) -> Option<String> {
        self.account_billing_modes.get(&account_id).cloned()
    }

    fn account_mock_enabled(&self, account_id: i64) -> bool {
        self.account_mock_enabled.contains(&account_id)
    }

    fn account_billing_enabled(&self, account_id: i64) -> bool {
        !self.account_billing_disabled.contains(&account_id)
    }

    fn circuit_breaker_failure_threshold(&self, account_id: i64) -> Option<u32> {
        self.account_circuit_failure_thresholds
            .get(&account_id)
            .copied()
    }

    fn model_catalog_keys_by_name(&self, model_name: &str) -> Vec<String> {
        if let Some(keys) = self.models_by_name.get(model_name) {
            return keys.clone();
        }
        // 精确未命中：按 OpenRouter 风格 probe 走容错索引，首个非空层级生效
        // （多值仍返回，由调用方按歧义拒绝，与精确路径语义一致）。
        for probe in model_alias_probes(model_name) {
            let resolved = match &probe {
                ModelAliasProbe::Exact(exact) => self.models_by_name.get(exact).cloned(),
                ModelAliasProbe::FullSlug(slug) => self.models_by_alias_slug.get(slug).cloned(),
                ModelAliasProbe::PartSlug(slug) => self.models_by_model_id_slug.get(slug).cloned(),
            };
            if let Some(keys) = resolved.filter(|keys| !keys.is_empty()) {
                return keys;
            }
        }
        Vec::new()
    }

    fn model_catalog_keys_for_endpoint(&self, endpoint_code: &str) -> Vec<String> {
        self.model_keys_by_endpoint_code
            .get(&endpoint_code.trim().to_ascii_lowercase())
            .cloned()
            .unwrap_or_default()
    }

    fn model_vendor_codes_by_name(&self, model_name: &str) -> Vec<String> {
        let mut vendors = Vec::new();
        if let Some(keys) = self.models_by_name.get(model_name) {
            for key in keys {
                if let Some(model) = self.models_by_key.get(key) {
                    if !vendors.contains(&model.vendor_code) {
                        vendors.push(model.vendor_code.clone());
                    }
                }
            }
        }
        // 兜底：按 catalog key 前缀 "vendor/" 或完整模型名再扫描一次，
        // 覆盖 catalog key 恰好等于模型名的情形。
        if vendors.is_empty() {
            for model in self.models_by_key.values() {
                if (model.catalog_key == model_name
                    || model.catalog_key.starts_with(&format!("{model_name}/")))
                    && !vendors.contains(&model.vendor_code)
                {
                    vendors.push(model.vendor_code.clone());
                }
            }
        }
        vendors
    }
}

impl PricingDefaultRegionProvider for SqlPricingCatalogSnapshot {
    fn default_billing_region(
        &self,
        tenant_id: i64,
        organization_id: i64,
        catalog_key: &str,
    ) -> Option<String> {
        if let Some(region) = self
            .default_regions_by_key
            .get(&(tenant_id, organization_id, catalog_key.to_owned()))
        {
            return Some(region.clone());
        }
        if tenant_id > 0 && organization_id != 0 {
            if let Some(region) = self
                .default_regions_by_key
                .get(&(tenant_id, 0, catalog_key.to_owned()))
            {
                return Some(region.clone());
            }
        }
        self.default_regions_by_key
            .get(&(0, 0, catalog_key.to_owned()))
            .cloned()
    }
}

/// Builds a (tenant, organization, catalog_key) -> default region map from the
/// persisted `pricing_default_region` rows. The schema's unique constraint
/// guarantees at most one active default per catalog key within a scope, so the
/// later global-scope row only serves as a `(0,0)` fallback entry.
fn default_regions_by_key_from_rows(
    rows: &[PricingDefaultRegionRow],
) -> HashMap<(i64, i64, String), String> {
    rows.iter()
        .map(|row| {
            (
                (row.tenant_id, row.organization_id, row.catalog_key.clone()),
                row.default_region_code.clone(),
            )
        })
        .collect()
}

fn map_rows<R, T>(rows: Vec<R>, mapper: impl Fn(R) -> DomainResult<T>) -> DomainResult<Vec<T>> {
    rows.into_iter().map(mapper).collect()
}

/// 协议配置 JSON 字符串（[{"protocolCode","baseUrl"}]）→ 配置列表；解析失败/空串按空处理
/// （快照加载容错：管理面写入时已校验，这里仅作防御性解析）。
fn parse_protocol_configs(value: &str) -> Vec<AdminLlmProtocolConfig> {
    serde_json::from_str::<Vec<AdminLlmProtocolConfig>>(value).unwrap_or_default()
}

fn parse_vendor_model_list(value: &str) -> DomainResult<Vec<VendorModelListEntry>> {
    let items = serde_json::from_str::<Vec<serde_json::Value>>(value).map_err(|error| {
        DomainError::new(format!(
            "failed to parse upstream account group model list JSON: {error}"
        ))
    })?;
    items
        .into_iter()
        .map(|item| {
            let vendor_code = item
                .get("vendorCode")
                .and_then(|value| value.as_str())
                .map(str::trim)
                .filter(|value| !value.is_empty())
                .ok_or_else(|| {
                    DomainError::new(
                        "upstream account group model list entry requires a vendorCode",
                    )
                })?
                .to_owned();
            let models = item
                .get("models")
                .and_then(|value| value.as_array())
                .map(|models| {
                    models
                        .iter()
                        .filter_map(|value| value.as_str())
                        .map(str::trim)
                        .filter(|value| !value.is_empty())
                        .map(ToOwned::to_owned)
                        .collect::<Vec<_>>()
                })
                .unwrap_or_default();
            Ok(VendorModelListEntry {
                vendor_code,
                models,
            })
        })
        .collect()
}

fn scoped_pricing_plans_with_standard_fallback(
    rows: Vec<PricingPlanRow>,
) -> DomainResult<Vec<ScopedPricingPlan>> {
    let mut pricing_plans = rows
        .into_iter()
        .map(|row| {
            let tenant_id = row.tenant_id;
            let organization_id = row.organization_id;
            Ok(ScopedPricingPlan {
                id: row.id,
                tenant_id,
                organization_id,
                value: row.try_into_domain()?,
            })
        })
        .collect::<DomainResult<Vec<_>>>()?;
    if pricing_plans.iter().all(|plan| {
        plan.tenant_id != 0
            || plan.organization_id != 0
            || plan.value.plan_code.trim() != "standard"
    }) {
        pricing_plans.push(ScopedPricingPlan {
            id: 0,
            tenant_id: 0,
            organization_id: 0,
            value: PricingPlan::new(
                "standard",
                PriceSide::OfficialReference,
                DecimalValue::parse("1.000000")?,
                Money::usd("0.000000")?,
            ),
        });
    }
    Ok(pricing_plans)
}

fn map_scoped_model_prices(rows: Vec<ModelPriceRow>) -> DomainResult<Vec<ScopedModelPrice>> {
    rows.into_iter()
        .map(|row| {
            let tenant_id = row.tenant_id;
            let organization_id = row.organization_id;
            Ok(ScopedModelPrice {
                tenant_id,
                organization_id,
                value: row.try_into_domain()?,
            })
        })
        .collect()
}

fn scope_specificity(
    candidate_tenant_id: i64,
    candidate_organization_id: i64,
    tenant_id: i64,
    organization_id: i64,
) -> Option<u8> {
    if candidate_tenant_id == tenant_id && candidate_organization_id == organization_id {
        return Some(3);
    }
    if tenant_id > 0 && candidate_tenant_id == tenant_id && candidate_organization_id == 0 {
        return Some(2);
    }
    if candidate_tenant_id == 0 && candidate_organization_id == 0 {
        return Some(1);
    }
    None
}

fn option_matches(actual: Option<&str>, expected: Option<&str>) -> bool {
    match expected {
        Some(expected) => actual == Some(expected),
        None => actual.is_none(),
    }
}

#[cfg(test)]
mod video_pricing_tier_tests {
    use super::{
        decide_video_pricing_tier, index_video_pricing_tiers, video_generation_mode_for_api_code,
        VideoPricingTier, API_CODE_GENERATION_MODE_OVERRIDES,
    };
    use crate::infrastructure::sql::rows::ModelVideoProfileRow;
    use crate::ports::{VideoPricingTierDecision, VideoPricingTierGap};
    use std::collections::BTreeSet;

    fn tier(
        mode: &str,
        resolution: Option<&str>,
        codes: &[&str],
        is_default: bool,
    ) -> VideoPricingTier {
        VideoPricingTier {
            generation_mode: Some(mode.to_owned()),
            resolution: resolution.map(str::to_owned),
            tier_codes: codes.iter().map(|code| (*code).to_owned()).collect(),
            is_default,
        }
    }

    fn priced(codes: &[&str]) -> BTreeSet<String> {
        codes.iter().map(|code| (*code).to_owned()).collect()
    }

    #[test]
    fn declared_tier_that_is_also_priced_is_selected() {
        // 实况 `kuaishou/kling-v3`：profile 声明 `res_1080p`，费率确实报了
        // `res_1080p`（0.112/秒）与其它档位。这是唯一可以放心计价的形态。
        let tiers = vec![tier("text_to_video", Some("1080p"), &["res_1080p"], true)];
        let decision = decide_video_pricing_tier(
            "kling.text_to_video",
            "video_output_second",
            Some("1080p"),
            Some(&tiers),
            &priced(&["res_720p", "res_1080p", "res_4k", "audio_res_1080p"]),
        );
        assert_eq!(decision.tier_code(), Some("res_1080p"));
        assert!(decision.gap.is_none());
    }

    #[test]
    fn declared_tier_absent_from_the_rates_reports_a_gap_instead_of_guessing() {
        // 实况 `kuaishou/kling-3.0-turbo`：profile 声明 `res_1080p`，费率却只报
        // `audio_res_1080p` / `audio_res_720p`。此处绝不能挑 `audio_res_1080p`
        // 顶上——它正好是更贵的档位（0.168 vs 0.112），猜错就是按错误价收费。
        let tiers = vec![tier("text_to_video", Some("1080p"), &["res_1080p"], true)];
        let decision = decide_video_pricing_tier(
            "kling.text_to_video",
            "video_output_second",
            Some("1080p"),
            Some(&tiers),
            &priced(&["audio_res_720p", "audio_res_1080p"]),
        );
        assert_eq!(decision.tier_code(), None);
        assert_eq!(
            decision.gap,
            Some(VideoPricingTierGap::DeclaredTierNotPriced {
                declared: vec!["res_1080p".to_owned()],
                priced: vec!["audio_res_1080p".to_owned(), "audio_res_720p".to_owned()],
            })
        );
        let description = decision.gap_description().expect("gap description");
        assert!(description.contains("res_1080p"), "{description}");
        assert!(description.contains("audio_res_1080p"), "{description}");
    }

    #[test]
    fn avatar_and_motion_control_are_recognised_generation_modes() {
        // `kling.avatar` / `kling.motion_control` 曾经落进
        // `ApiCodeIsNotAGenerationMode`，于是目录为这两个能力发布的
        // `audio_res_*` / `motion_res_*` 费率永远选不中。它们不是"输入模态"
        // 推得出来的模式，但在目录里确实是一等生成模式（各自有独立档位），
        // 因此必须被词汇表认出来。
        //
        // 认出来之后，缺口形态变成"这个模型在这个模式下没有 profile"——这才是
        // 运维真正要做的事（补 profile），而不是去改 api code 映射。
        for (api_code, expected_mode) in [
            ("kling.avatar", "avatar"),
            ("kling.motion_control", "motion_control"),
        ] {
            let tiers = vec![tier("text_to_video", Some("1080p"), &["res_1080p"], true)];
            let decision = decide_video_pricing_tier(
                api_code,
                "video_output_second",
                None,
                Some(&tiers),
                &priced(&["motion_res_720p", "motion_res_1080p"]),
            );
            assert_eq!(decision.tier_code(), None, "{api_code}");
            assert_eq!(
                decision.gap,
                Some(VideoPricingTierGap::NoProfileForGenerationMode {
                    generation_mode: expected_mode.to_owned(),
                }),
                "{api_code}"
            );
        }
    }

    #[test]
    fn start_end_frame_is_a_recognised_generation_mode_and_selects_a_priced_tier() {
        // 实况 `vidu.start_end_to_video`：`ai_model_video_profile` 用
        // `start_end_frame` 声明 `vidu/viduq3-pro` 的首尾帧成片 profile
        // （`se2v_5s_{540p,720p,1080p}`，档位码 `["dur_5s"]`），但
        //   ① 词汇表缺 `start_end_frame`；
        //   ② 后缀是 `start_end_to_video`（同义名）也对不上。
        // 两者任一未修，所有带 `tier_code` 条件的 active 费率都会因
        // `select_rate` 的条件过滤被挡掉，只剩 retired 书里的无条件费率——
        // 表现为"明明有价却说无价"。
        assert_eq!(
            video_generation_mode_for_api_code("vidu.start_end_to_video"),
            Some("start_end_frame")
        );
        let tiers = vec![VideoPricingTier {
            generation_mode: Some("start_end_frame".to_owned()),
            resolution: Some("720p".to_owned()),
            tier_codes: vec!["dur_5s".to_owned()],
            is_default: true,
        }];
        let decision = decide_video_pricing_tier(
            "vidu.start_end_to_video",
            "video_output_second",
            Some("720p"),
            Some(&tiers),
            &priced(&["dur_5s", "res_720p"]),
        );
        assert_eq!(decision.tier_code(), Some("dur_5s"));
        assert!(decision.gap.is_none(), "{:?}", decision.gap);
    }

    #[test]
    fn generic_video_generation_surfaces_map_to_text_to_video() {
        // `volcengine.video_generation` 的最后一段是**面名**而不是生成模式名，
        // 后缀匹配永远命中不了，于是 `bytedance/doubao-seedance-2-5-260628`
        // 那批 active 的 `480p|720p|1080p` / `res_*` 费率全成了孤儿。
        //
        // 显式映射把它认到 `text_to_video`（该模型 profile 的主档；720p 行
        // `is_default=t`）。认出来之后仍要过分辨率过滤，所以不存在"猜档位"。
        for api_code in [
            "volcengine.video_generation",
            "jimeng.video_generation",
            "gemini.video_generation",
        ] {
            assert_eq!(
                video_generation_mode_for_api_code(api_code),
                Some("text_to_video"),
                "{api_code}"
            );
        }
        let tiers = vec![VideoPricingTier {
            generation_mode: Some("text_to_video".to_owned()),
            resolution: Some("720p".to_owned()),
            tier_codes: vec!["res_720p".to_owned()],
            is_default: true,
        }];
        let decision = decide_video_pricing_tier(
            "volcengine.video_generation",
            "video_output_second",
            Some("720p"),
            Some(&tiers),
            &priced(&["480p", "720p", "1080p", "res_480p", "res_720p", "res_1080p"]),
        );
        assert_eq!(decision.tier_code(), Some("res_720p"));
    }

    #[test]
    fn video_generation_mode_vocabulary_matches_the_catalog_profile_vocabulary() {
        // 门禁式断言：每一种目录生成模式都必须**有办法**被某个 api code 认出来
        // （后缀同名，或落在显式映射表里）。这条断言的作用是——目录侧新增一种
        // 生成模式时，这里的测试会红，逼着改的人同步词汇表/映射表，而不是让新
        // 模式的费率静默变成孤儿。
        //
        // 实测全集（2026-09-18）：text_to_video / image_to_video /
        // reference_to_video / multi_shot / avatar / start_end_frame /
        // motion_control。
        const CATALOG_GENERATION_MODES: &[&str] = &[
            "text_to_video",
            "image_to_video",
            "reference_to_video",
            "multi_shot",
            "avatar",
            "start_end_frame",
            "motion_control",
        ];
        for mode in CATALOG_GENERATION_MODES {
            // 后缀同名即可认出的那一类。
            let same_name_api_code = format!("vendor.{mode}");
            // 后缀对不上时，必须能在显式映射表里找到它。
            let bridged = API_CODE_GENERATION_MODE_OVERRIDES
                .iter()
                .any(|(_, target)| target == mode);
            assert!(
                video_generation_mode_for_api_code(&same_name_api_code) == Some(*mode) || bridged,
                "catalog mode {mode} is reachable by no api code: neither by suffix nor by \
                 API_CODE_GENERATION_MODE_OVERRIDES"
            );
        }
        // `start_end_frame` 只能经映射表到达：目录叫 `start_end_frame`，
        // 厂商端点叫 `start_end_to_video`，后缀同名那一支对它永远不成立。
        assert_eq!(
            video_generation_mode_for_api_code("vendor.start_end_frame"),
            Some("start_end_frame")
        );
        assert_eq!(
            video_generation_mode_for_api_code("vidu.start_end_to_video"),
            Some("start_end_frame")
        );
        assert_eq!(
            video_generation_mode_for_api_code("vidu.motion_sync"),
            Some("reference_to_video")
        );
    }

    #[test]
    fn avatar_generation_mode_selects_the_audio_tier_once_a_profile_declares_it() {
        // 补上 profile 之后就是完整闭环：`kling.avatar` 认到 `avatar` 模式，
        // 该模式的 `pricingTierCodes` 指向费率表里真实报价的 `audio_res_1080p`，
        // 于是档位被选中而不是报缺口。
        let tiers = vec![VideoPricingTier {
            generation_mode: Some("avatar".to_owned()),
            resolution: Some("1080p".to_owned()),
            tier_codes: vec!["audio_res_1080p".to_owned()],
            is_default: true,
        }];
        let decision = decide_video_pricing_tier(
            "kling.avatar",
            "video_output_second",
            Some("1080p"),
            Some(&tiers),
            &priced(&["audio_res_720p", "audio_res_1080p"]),
        );
        assert_eq!(decision.tier_code(), Some("audio_res_1080p"));
        assert!(decision.gap.is_none());
    }

    #[test]
    fn api_code_that_is_not_a_generation_mode_reports_that_specific_gap() {
        // `kling.image_generation` 是图片端点，永远不该按视频档位计价。词汇表
        // 扩容（新增 `avatar` / `motion_control`）不能顺手把非视频端点也吞进来，
        // 否则会拿视频单价去计图片调用。
        let tiers = vec![tier("text_to_video", Some("1080p"), &["res_1080p"], true)];
        let decision = decide_video_pricing_tier(
            "kling.image_generation",
            "video_output_second",
            None,
            Some(&tiers),
            &priced(&["audio_res_720p", "audio_res_1080p"]),
        );
        assert_eq!(decision.tier_code(), None);
        assert_eq!(
            decision.gap,
            Some(VideoPricingTierGap::ApiCodeIsNotAGenerationMode {
                api_code: "kling.image_generation".to_owned(),
            })
        );
    }

    #[test]
    fn meter_without_any_tier_conditioned_rate_reports_the_meter_gap_first() {
        // `video_result` 之类只在部分模型上按档位报价的计量单位：报价侧为空时
        // 原因与声明侧无关，先报计量单位这一条，避免把运维引向"改 profile"。
        let tiers = vec![tier("text_to_video", Some("1080p"), &["res_1080p"], true)];
        let decision = decide_video_pricing_tier(
            "kling.text_to_video",
            "video_result",
            None,
            Some(&tiers),
            &BTreeSet::new(),
        );
        assert_eq!(
            decision.gap,
            Some(VideoPricingTierGap::MeterHasNoTierConditionedRate {
                meter: "video_result".to_owned(),
            })
        );
    }

    #[test]
    fn extra_declared_tier_codes_are_considered_in_order() {
        // 实况 `vidu/viduq3-pro`：同一个计量单位既按分辨率档也按时长档报价，
        // profile 把时长档写进 `pricingTierCodes`。主档位对不上报价时，附加
        // 声明必须能被选中，否则这份目录声明等于被丢掉。
        let tiers = vec![VideoPricingTier {
            generation_mode: Some("text_to_video".to_owned()),
            resolution: Some("720p".to_owned()),
            tier_codes: vec![
                "res_720p".to_owned(),
                "dur_5s".to_owned(),
                "dur_10s".to_owned(),
            ],
            is_default: true,
        }];
        let decision = decide_video_pricing_tier(
            "kling.text_to_video",
            "video_result",
            Some("720p"),
            Some(&tiers),
            &priced(&["dur_5s", "dur_10s"]),
        );
        assert_eq!(decision.tier_code(), Some("dur_5s"));
        assert!(decision.gap.is_none());
    }

    #[test]
    fn resolution_filter_keeps_the_gap_when_no_profile_matches_the_requested_resolution() {
        // 请求 4k 而目录只声明 1080p 档位：既不能借 1080p 的价，也不能凭空报
        // 一个 4k 档位——两者都会把便宜档位的价格套到贵档位上。
        let tiers = vec![tier("text_to_video", Some("1080p"), &["res_1080p"], true)];
        let decision = decide_video_pricing_tier(
            "kling.text_to_video",
            "video_output_second",
            Some("4k"),
            Some(&tiers),
            &priced(&["res_1080p", "res_4k"]),
        );
        assert_eq!(decision.tier_code(), None);
        assert_eq!(
            decision.gap,
            Some(VideoPricingTierGap::DeclaredTierNotPriced {
                declared: Vec::new(),
                priced: vec!["res_1080p".to_owned(), "res_4k".to_owned()],
            })
        );
    }

    #[test]
    fn missing_profile_for_generation_mode_is_reported_separately() {
        // api code 对得上是生成模式，但该模型在这个模式下没有 profile。
        let tiers = vec![tier("image_to_video", Some("1080p"), &["res_1080p"], true)];
        let decision = decide_video_pricing_tier(
            "kling.text_to_video",
            "video_output_second",
            None,
            Some(&tiers),
            &priced(&["res_1080p"]),
        );
        assert_eq!(
            decision.gap,
            Some(VideoPricingTierGap::NoProfileForGenerationMode {
                generation_mode: "text_to_video".to_owned(),
            })
        );
    }

    #[test]
    fn unknown_catalog_entries_never_yield_a_tier() {
        // 内存目录默认实现（无档位表、无费率表）必须保持"未知"，而不是回退成
        // 某个可计价的档位。
        let decision: VideoPricingTierDecision = decide_video_pricing_tier(
            "kling.text_to_video",
            "video_output_second",
            None,
            None,
            &BTreeSet::new(),
        );
        assert_eq!(decision.tier_code(), None);
        assert!(decision.gap.is_some());
    }

    #[test]
    fn explicit_pricing_tier_codes_outrank_the_canonical_resolution_tier() {
        // `pricingTierCodes` 是目录从该模型定价文件的 `tierCode` 集合里取值的
        // 显式声明，必须排在按形状推断出来的 `resolutionTierCode` 之前。实况
        // `vidu/viduq3-pro`：profile 同时写了 `res_720p` 与 `pricingTierCodes:
        // ["dur_5s"]`，而 `video_result` 这个计量单位只按 `dur_5s`/`dur_10s` 报价。
        let row = ModelVideoProfileRow {
            model_catalog_key: "vidu/viduq3-pro".to_owned(),
            generation_mode: Some("text_to_video".to_owned()),
            resolution: Some("720p".to_owned()),
            resolution_tier_code: Some("res_720p".to_owned()),
            duration_tier_code: None,
            duration_tier_codes: Vec::new(),
            pricing_tier_codes: vec!["dur_5s".to_owned()],
            is_default: true,
            sort_order: 10,
        };
        let index = index_video_pricing_tiers(vec![row]);
        let tiers = index.get("vidu/viduq3-pro").expect("indexed");
        assert_eq!(tiers[0].tier_codes, vec!["dur_5s", "res_720p"]);

        let decision = decide_video_pricing_tier(
            "vidu.text_to_video",
            "video_result",
            None,
            Some(tiers),
            &priced(&["dur_5s", "dur_10s"]),
        );
        assert_eq!(decision.tier_code(), Some("dur_5s"));
        assert!(decision.gap.is_none());
    }
}

#[cfg(test)]
mod support_index_tests {
    use super::index_account_group_support;
    use crate::domain::{AccountGroupSupportScope, SupportedModelEntry};
    use std::collections::{BTreeSet, HashMap};

    fn scope(group_id: i64, scope: AccountGroupSupportScope) -> (i64, AccountGroupSupportScope) {
        (group_id, scope)
    }

    fn ids(groups: &BTreeSet<i64>) -> Vec<i64> {
        groups.iter().copied().collect()
    }

    #[test]
    fn whole_vendor_declarations_answer_qualified_keys_but_not_other_vendors() {
        // 回归：`supported_groups_by_vendor` 曾被构建却从未被查询，整厂商
        // 声明的分组在会话路径的模型→分组收窄中被误排除（503）。
        let scopes: HashMap<i64, AccountGroupSupportScope> = vec![
            scope(10, AccountGroupSupportScope::new(&["openai"], Vec::new())),
            scope(
                20,
                AccountGroupSupportScope::new(
                    &[],
                    vec![SupportedModelEntry::new("anthropic", Vec::new())],
                ),
            ),
        ]
        .into_iter()
        .collect();
        let (by_model, by_vendor) = index_account_group_support(&scopes);
        assert!(by_model.is_empty(), "whole-vendor declarations must not expand into the model index");
        assert_eq!(vec![10], ids(by_vendor.get("openai").expect("openai whole-vendor")));
        assert_eq!(vec![20], ids(by_vendor.get("anthropic").expect("anthropic whole-vendor")));
    }

    #[test]
    fn narrowed_model_entries_stay_out_of_the_vendor_index() {
        // 厂商列表 + 模型条目并存时模型条目赢：厂商索引若收录该组，厂商级
        // 查询会把未声明模型（gpt-4o-mini）放进候选池。
        let scopes: HashMap<i64, AccountGroupSupportScope> = vec![scope(
            10,
            AccountGroupSupportScope::new(
                &["openai"],
                vec![SupportedModelEntry::new("openai", vec!["gpt-4o".to_owned()])],
            ),
        )]
        .into_iter()
        .collect();
        let (by_model, by_vendor) = index_account_group_support(&scopes);
        assert!(by_vendor.get("openai").is_none_or(|groups| groups.is_empty()));
        assert_eq!(vec![10], ids(by_model.get("gpt-4o").expect("bare key")));
        assert_eq!(vec![10], ids(by_model.get("openai/gpt-4o").expect("qualified key")));
    }

    #[test]
    fn qualified_declared_models_answer_bare_keys() {
        // 运营按目录键配置（`openai/gpt-4o`）时，裸模型键（`gpt-4o`）查询
        // 必须同样命中——与 `lists_model` 的同厂商内徽标等价语义一致。
        let scopes: HashMap<i64, AccountGroupSupportScope> = vec![scope(
            10,
            AccountGroupSupportScope::new(
                &[],
                vec![SupportedModelEntry::new("openai", vec!["openai/gpt-4o".to_owned()])],
            ),
        )]
        .into_iter()
        .collect();
        let (by_model, _) = index_account_group_support(&scopes);
        assert_eq!(vec![10], ids(by_model.get("gpt-4o").expect("bare segment")));
        assert_eq!(vec![10], ids(by_model.get("openai/gpt-4o").expect("qualified key")));
    }

    #[test]
    fn declared_support_index_lookup_is_case_insensitive() {
        let scopes: HashMap<i64, AccountGroupSupportScope> = vec![
            scope(
                10,
                AccountGroupSupportScope::new(
                    &[],
                    vec![SupportedModelEntry::new(
                        "OpenAI",
                        vec!["GPT-4O".to_owned()],
                    )],
                ),
            ),
            scope(
                11,
                AccountGroupSupportScope::new(&["Anthropic"], Vec::new()),
            ),
        ]
        .into_iter()
        .collect();
        let (by_model, by_vendor) = index_account_group_support(&scopes);
        assert_eq!(
            vec![10],
            ids(by_model.get("gpt-4o").expect("lowercase bare key"))
        );
        assert_eq!(
            vec![10],
            ids(by_model.get("openai/gpt-4o").expect("lowercase qualified key"))
        );
        assert_eq!(
            vec![11],
            ids(by_vendor.get("anthropic").expect("lowercase vendor key"))
        );
    }
}
