use std::future::Future;
use std::pin::Pin;

use crate::domain::DomainResult;

pub type AdminUpstreamFuture<'a, T> = Pin<Box<dyn Future<Output = DomainResult<T>> + Send + 'a>>;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamSubject {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub operator_id: i64,
    pub operator_type: i32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamListQuery {
    pub subject: AdminUpstreamSubject,
    pub q: Option<String>,
    /// Supplier-only filter: keep suppliers whose supported-vendor
    /// declaration contains this vendor code. Other lists ignore it.
    pub vendor_code: Option<String>,
    /// Supplier-only filter: keep suppliers of this type (`official` or
    /// `relay`). Other lists ignore it.
    pub supplier_type: Option<String>,
    pub page: i64,
    pub page_size: i64,
    pub offset: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamPage<T> {
    pub items: Vec<T>,
    pub page: i64,
    pub page_size: i64,
    pub total: i64,
}

/// LLM API 协议枚举。工具（OpenAI Codex、Claude Code）运行在底层协议之上，
/// 不属于协议值本身；历史数据中的 `openai_compatible` 仅保留在旧记录列上。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "snake_case")]
pub enum LlmProtocolCode {
    OpenaiChatCompletions,
    OpenaiResponses,
    AnthropicMessages,
}

impl LlmProtocolCode {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::OpenaiChatCompletions => "openai_chat_completions",
            Self::OpenaiResponses => "openai_responses",
            Self::AnthropicMessages => "anthropic_messages",
        }
    }

    pub fn parse(value: &str) -> Option<Self> {
        match value {
            "openai_chat_completions" => Some(Self::OpenaiChatCompletions),
            "openai_responses" => Some(Self::OpenaiResponses),
            "anthropic_messages" => Some(Self::AnthropicMessages),
            _ => None,
        }
    }
}

/// 单个协议的配置：协议代码 + 该协议独立的 Base URL。
#[derive(Debug, Clone, PartialEq, Eq, serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminLlmProtocolConfig {
    pub protocol_code: LlmProtocolCode,
    pub base_url: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamSupplierItem {
    pub id: i64,
    pub uuid: String,
    pub supplier_code: String,
    pub supplier_name: String,
    pub display_name: String,
    pub description: Option<String>,
    pub supplier_type: String,
    pub default_vendor_code: Option<String>,
    /// Declared vendors this supplier can serve, normalized (trimmed,
    /// lowercased, deduplicated). An official supplier declares exactly its
    /// `default_vendor_code`; a relay supplier declares every vendor it
    /// relays for. Empty means "not declared" on legacy rows.
    pub supported_vendor_codes: Vec<String>,
    pub default_base_url: Option<String>,
    pub adapter_code: String,
    pub protocol_code: String,
    pub protocols: Vec<AdminLlmProtocolConfig>,
    pub model_blacklist: Vec<AdminUpstreamModelListEntry>,
    pub model_whitelist: Vec<AdminUpstreamModelListEntry>,
    pub website_url: Option<String>,
    pub docs_url: Option<String>,
    pub region_code: Option<String>,
    pub environment: i32,
    pub health_status: i32,
    pub sort_order: i32,
    pub status: i32,
    pub version: i64,
    pub updated_at: String,
    /// Sum of the supplier accounts' cached upstream balances, decimal string.
    /// `None` until an account reports a balance through the recharge surface.
    pub balance_amount: Option<String>,
    /// Currency of `balance_amount`; `None` when accounts report mixed
    /// currencies (or none reported yet), so the UI never adds unlike amounts.
    pub balance_currency: Option<String>,
    /// Most recent account balance check, RFC 3339.
    pub balance_checked_at: Option<String>,
}

/// Result of the idempotent supplier initialization command.
///
/// `created` counts rows inserted from the bundled catalog, `updated` counts
/// legacy rows whose missing vendor/protocol fields were backfilled, and
/// `skipped` counts rows that already carried the complete canonical fields or
/// were soft-deleted.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AdminUpstreamSupplierInitialization {
    pub total: i32,
    pub created: i32,
    pub updated: i32,
    pub skipped: i32,
}

/// Everything needed to call one supplier's relay recharge API.
///
/// The API key is decrypted from the supplier account credential inside the
/// store; it never enters a list response or a log line. `base_url` is already
/// normalized to the relay origin (protocol path stripped).
#[derive(Clone, PartialEq, Eq)]
pub struct AdminUpstreamRechargeBinding {
    pub supplier_id: i64,
    pub supplier_name: String,
    pub supplier_type: String,
    pub account_id: i64,
    pub account_code: String,
    pub base_url: String,
    pub api_key: String,
    pub currency_code: Option<String>,
}

impl std::fmt::Debug for AdminUpstreamRechargeBinding {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("AdminUpstreamRechargeBinding")
            .field("supplier_id", &self.supplier_id)
            .field("supplier_name", &self.supplier_name)
            .field("account_id", &self.account_id)
            .field("account_code", &self.account_code)
            .field("base_url", &self.base_url)
            .field("api_key", &"[redacted]")
            .field("currency_code", &self.currency_code)
            .finish()
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SaveAdminUpstreamSupplierCommand {
    pub subject: AdminUpstreamSubject,
    pub supplier_id: Option<i64>,
    pub expected_version: Option<i64>,
    pub uuid: String,
    pub supplier_code: String,
    pub supplier_name: String,
    pub display_name: String,
    pub description: Option<String>,
    pub supplier_type: String,
    pub default_vendor_code: Option<String>,
    /// Declared vendors this supplier can serve, normalized (trimmed,
    /// lowercased, deduplicated). An official supplier declares exactly its
    /// `default_vendor_code`; a relay supplier declares every vendor it
    /// relays for. Empty means "not declared" on legacy rows.
    pub supported_vendor_codes: Vec<String>,
    pub default_base_url: Option<String>,
    pub adapter_code: String,
    pub protocol_code: String,
    pub protocols: Vec<AdminLlmProtocolConfig>,
    pub model_blacklist: Vec<AdminUpstreamModelListEntry>,
    pub model_whitelist: Vec<AdminUpstreamModelListEntry>,
    pub website_url: Option<String>,
    pub docs_url: Option<String>,
    pub region_code: Option<String>,
    pub environment: i32,
    pub sort_order: i32,
    pub status: i32,
    pub requested_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamSupplierEndpointItem {
    pub id: i64,
    pub endpoint_code: String,
    pub endpoint_name: String,
    pub base_url: String,
    pub protocol_code: Option<String>,
    pub region_code: Option<String>,
    pub environment: i32,
    pub priority: i32,
    pub routing_weight: i32,
    pub timeout_ms: Option<i32>,
    pub health_status: i32,
    pub status: i32,
    pub vendor_codes: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamSupplierEndpointInput {
    pub endpoint_code: String,
    pub endpoint_name: String,
    pub base_url: String,
    pub protocol_code: Option<String>,
    pub region_code: Option<String>,
    pub environment: i32,
    pub priority: i32,
    pub routing_weight: i32,
    pub timeout_ms: Option<i32>,
    pub status: i32,
    pub vendor_codes: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamSupplierAuthMethodItem {
    pub id: i64,
    pub auth_method_code: String,
    pub auth_method_name: String,
    pub auth_type: String,
    pub config_schema: serde_json::Value,
    pub runtime_auth_config: serde_json::Value,
    pub priority: i32,
    pub status: i32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamSupplierAuthMethodInput {
    pub auth_method_code: String,
    pub auth_method_name: String,
    pub auth_type: String,
    pub config_schema: serde_json::Value,
    pub runtime_auth_config: serde_json::Value,
    pub priority: i32,
    pub status: i32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamResourceItem {
    pub id: i64,
    pub resource_code: String,
    pub resource_group_code: String,
    pub grant_type: String,
    pub priority: i32,
    pub status: i32,
}

/// One per-resource price an account group defines.
///
/// `price_mode` is the closed set `multiplier | markup | unit_price | free`;
/// only the payload of the selected mode is meaningful, mirroring the
/// database payload constraint.
///
/// `billing_schedule` optionally overrides the group's peak/off-peak schedule
/// for this row only, so one model can follow its vendor's regional peak hours
/// while the rest of the group keeps the group default. An empty tuple
/// (`time_zone` blank, both JSON lists `[]`) means "inherit the group default".
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminGroupResourcePriceItem {
    pub id: i64,
    pub uuid: String,
    pub account_group_id: i64,
    pub account_group_code_snapshot: String,
    pub resource_type: String,
    pub catalog_key: String,
    pub operation_code: String,
    pub meter_code: String,
    pub region_code: String,
    pub provider_code: String,
    pub price_mode: String,
    pub multiplier: String,
    pub markup_amount: String,
    pub unit_price_override: Option<String>,
    pub currency_code: String,
    pub effective_from: String,
    pub effective_to: Option<String>,
    pub billing_schedule: GroupBillingScheduleColumns,
    pub status: i32,
}

/// Persisted form of one peak/off-peak schedule, shared by the account-group
/// default policy and the per-price override.
///
/// The three values map 1:1 onto the `billing_time_zone` /
/// `billing_peak_windows` / `billing_holiday_dates` columns. They are already
/// locale-free at this boundary: an IANA zone identifier, ISO weekdays, and
/// `HH:mm:ss` wall-clock strings that `serde_json` can round-trip unchanged.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GroupBillingScheduleColumns {
    /// Canonical IANA zone; blank means "no schedule configured".
    pub time_zone: String,
    /// JSON array of peak windows; always a JSON array, never null.
    pub peak_windows: String,
    /// JSON array of `YYYY-MM-DD` holiday dates; always a JSON array.
    pub holiday_dates: String,
}

impl Default for GroupBillingScheduleColumns {
    fn default() -> Self {
        Self {
            time_zone: String::new(),
            // These columns are JSONB. An empty Rust string is not valid JSON,
            // so the persisted default must be the empty JSON array.
            peak_windows: "[]".to_owned(),
            holiday_dates: "[]".to_owned(),
        }
    }
}

/// A price definition supplied by the admin surface. `id` is absent for a new
/// row and present to update an existing one in place.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminGroupResourcePriceInput {
    pub id: Option<i64>,
    pub resource_type: String,
    pub catalog_key: String,
    pub operation_code: String,
    pub meter_code: String,
    pub region_code: String,
    pub provider_code: String,
    pub price_mode: String,
    pub multiplier: String,
    pub markup_amount: String,
    pub unit_price_override: Option<String>,
    pub currency_code: String,
    pub effective_from: String,
    pub effective_to: Option<String>,
    /// Per-row schedule override; `Default` (blank zone, empty lists) inherits
    /// the group default.
    pub billing_schedule: GroupBillingScheduleColumns,
}

pub struct AdminUpstreamResourceInput {
    pub resource_code: String,
    pub resource_group_code: String,
    pub grant_type: String,
    pub priority: i32,
    pub status: i32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamAccountItem {
    pub id: i64,
    pub uuid: String,
    /// Organization scope (`ai_upstream_account.organization_id`); every
    /// account read by an organization-scoped admin carries this value.
    pub organization_id: i64,
    pub supplier_id: i64,
    pub supplier_code: String,
    pub preferred_endpoint_id: Option<i64>,
    /// 账号级默认 Base URL（非 LLM 资源及兜底）；账号配置优先于供应商配置。
    pub default_base_url: Option<String>,
    /// 账号级各 LLM 协议独立 Base URL 覆盖；空列表 = 继承供应商配置。
    pub protocols: Vec<AdminLlmProtocolConfig>,
    pub account_code: String,
    pub account_name: String,
    pub account_type: String,
    pub auth_method_code: String,
    pub external_account_id: Option<String>,
    pub environment: Option<i32>,
    pub region_code: Option<String>,
    pub quota_limit: Option<String>,
    pub quota_used: Option<String>,
    pub upstream_balance_amount: Option<String>,
    pub upstream_balance_currency: Option<String>,
    pub contract_cost_multiplier: String,
    pub rpm_limit: Option<i64>,
    pub timeout_ms: Option<i32>,
    /// 计费模式（prepay/postpay）。
    pub billing_mode: String,
    /// Whether invocations through this account participate in billing and may
    /// deduct Token Bank balance. Defaults to true.
    pub billing_enabled: bool,
    /// 账号是否使用厂商对齐的 Mock 调用（默认 false）。
    pub mock_enabled: bool,
    /// Whether the account currently owns an active, unexpired credential with
    /// a non-empty secret. Batched into the account read model so clients can
    /// tell routable accounts without issuing per-account credential requests.
    pub has_active_credential: bool,
    /// Whether the most recent account test passed (`health_status = 1`).
    pub test_passed: bool,
    /// Most recent account test timestamp (RFC 3339 UTC), if ever tested.
    pub last_tested_at: Option<String>,
    /// 账号级模型黑白名单（`ai_model_access_policy` scope_type='account' 聚合）。
    pub model_blacklist: Vec<AdminUpstreamModelListEntry>,
    pub model_whitelist: Vec<AdminUpstreamModelListEntry>,
    /// 账号当前所属的有效分组（多对多）；按分组 id 升序，供管理端默认勾选与分组管理使用。
    pub group_ids: Vec<i64>,
    /// 账号当前的有效分组隶属关系（含成员级配置）；按分组 id 升序，
    /// 与 `group_ids` 同源，随账号列表/详情一次批量读回。
    pub memberships: Vec<AdminUpstreamAccountMembershipItem>,
    pub health_status: i32,
    pub status: i32,
    pub version: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SaveAdminUpstreamAccountCommand {
    pub subject: AdminUpstreamSubject,
    pub account_id: Option<i64>,
    pub expected_version: Option<i64>,
    pub uuid: String,
    pub supplier_id: i64,
    pub preferred_endpoint_id: Option<i64>,
    /// 账号级默认 Base URL；None = 未配置（继承供应商默认）。
    pub default_base_url: Option<String>,
    /// 账号级各 LLM 协议独立 Base URL 覆盖；空列表 = 继承供应商配置。
    pub protocols: Vec<AdminLlmProtocolConfig>,
    pub account_code: String,
    pub account_name: String,
    pub account_type: String,
    pub auth_method_code: String,
    pub external_account_id: Option<String>,
    pub environment: Option<i32>,
    pub region_code: Option<String>,
    pub quota_limit: Option<String>,
    pub upstream_balance_currency: Option<String>,
    pub contract_cost_multiplier: String,
    pub rpm_limit: Option<i64>,
    pub timeout_ms: Option<i32>,
    pub status: i32,
    /// 计费模式（prepay/postpay，默认 prepay）。
    pub billing_mode: String,
    /// Whether the account participates in billing / Token Bank deductions;
    /// `None` = new accounts default true, updates keep the current value.
    pub billing_enabled: Option<bool>,
    /// 账号是否使用厂商对齐的 Mock 调用；None = 新建默认 false / 更新保持。
    pub mock_enabled: Option<bool>,
    /// 账号级模型黑白名单（`ai_model_access_policy` scope_type='account'）。
    pub model_blacklist: Vec<AdminUpstreamModelListEntry>,
    pub model_whitelist: Vec<AdminUpstreamModelListEntry>,
    /// 创建时随账号一并保存的初始密钥（如 API Key）；更新时恒为 None。
    pub api_key: Option<String>,
    /// `None` = 保持当前分组隶属关系；`Some(items)` = 在同一事务内将账号的
    /// 分组隶属关系全量替换为 `items`（`Some([])` 即移出全部分组）。创建时
    /// `Some(items)` 表示初始隶属关系。
    pub memberships: Option<Vec<AdminUpstreamAccountMembershipInput>>,
    pub requested_at: String,
}

/// 创建账号时加入某个账号分组的隶属关系声明（一个账号可声明多条，分别对应多个分组）。
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamAccountMembershipInput {
    pub group_id: i64,
    pub priority: i32,
    pub routing_weight: i32,
    pub enabled: bool,
    pub supported_models: Vec<AdminUpstreamModelListEntry>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamAccountCredentialItem {
    pub id: i64,
    pub auth_method_code: String,
    pub credential_name: String,
    pub masked_label: Option<String>,
    pub credential_version: i64,
    pub priority: i32,
    pub is_active: bool,
    pub expires_at: Option<String>,
    pub last_rotated_at: Option<String>,
    pub last_verified_at: Option<String>,
    pub last_used_at: Option<String>,
    pub status: i32,
}

/// 单条凭据的明文读取结果（管理面编辑场景的显式读取路径）。
///
/// 明文只在「读取单条凭据明文」这一条显式路径上产出；列表读取与其他任何
/// 读表面都只暴露 `masked_label` 元数据。
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamAccountCredentialSecretItem {
    pub id: i64,
    pub account_id: i64,
    pub credential_name: String,
    pub auth_method_code: String,
    pub masked_label: Option<String>,
    pub credential_version: i64,
    pub is_active: bool,
    pub status: i32,
    /// 解密后的明文密钥。
    pub secret: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CreateAdminUpstreamAccountCredentialCommand {
    pub subject: AdminUpstreamSubject,
    pub account_id: i64,
    pub uuid: String,
    pub credential_name: String,
    pub secret: String,
    pub priority: i32,
    pub expires_at: Option<String>,
    pub requested_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamModelListEntry {
    pub vendor_code: String,
    pub models: Vec<String>,
}

/// One entry of the account-group tag dictionary (`ai_account_group_tag`).
///
/// `label_i18n` is the JSON object of translated labels (`{"zh-CN":"稳定"}`),
/// mirroring how account groups already carry `group_name_i18n`: the console
/// renders the active locale with a fallback chain instead of looking the code
/// up in a frontend enum.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamAccountGroupTagItem {
    pub id: i64,
    pub uuid: String,
    pub tag_code: String,
    /// Serialized JSON object of locale → label. Always a JSON object, never null.
    pub label_i18n: String,
    /// Colour token understood by the console (`emerald`, `orange`, …).
    pub color_token: String,
    pub sort_order: i32,
    /// Built-in tags cannot be deleted, only disabled: historical group rows
    /// still reference their codes.
    pub system: bool,
    pub status: i32,
    pub version: i64,
    pub updated_at: String,
}

/// Command that upserts one dictionary entry. `account_group_tag_id = None`
/// creates; `Some` updates the existing row identified by that id.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SaveAdminUpstreamAccountGroupTagCommand {
    pub subject: AdminUpstreamSubject,
    pub account_group_tag_id: Option<i64>,
    pub expected_version: Option<i64>,
    pub uuid: String,
    pub tag_code: String,
    pub label_i18n: String,
    pub color_token: String,
    pub sort_order: i32,
    pub status: i32,
    pub requested_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamAccountGroupItem {
    pub id: i64,
    pub uuid: String,
    pub group_code: String,
    pub group_name: String,
    pub group_name_i18n: Option<String>,
    pub description: Option<String>,
    pub group_type: String,
    pub routing_strategy: String,
    pub fallback_mode: String,
    pub priority: i32,
    pub sale_multiplier: String,
    pub environment: Option<i32>,
    /// Vendor codes this group declares it serves. Empty means unconstrained.
    pub supported_vendors: Vec<String>,
    /// Per-vendor model lists this group declares it serves. An entry with an
    /// empty `models` list means every model of that vendor.
    pub supported_models: Vec<AdminUpstreamModelListEntry>,
    pub modalities: Vec<String>,
    pub tags: Vec<String>,
    pub model_blacklist: Vec<AdminUpstreamModelListEntry>,
    pub model_whitelist: Vec<AdminUpstreamModelListEntry>,
    /// Peak/off-peak billing policy stored in group metadata (`metadata.billingPolicy`).
    pub billing_policy: Option<serde_json::Value>,
    /// Structured, constrained peak/off-peak schedule (time zone, peak windows,
    /// holiday dates). This is the authoritative copy; `billing_policy` remains
    /// for `mode` and the peak/off-peak multipliers.
    pub billing_schedule: GroupBillingScheduleColumns,
    /// Accounts currently bound to this group, counted the same way the member
    /// list counts them. Zero for a freshly created group.
    pub member_count: i64,
    pub is_default: bool,
    pub status: i32,
    pub version: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SaveAdminUpstreamAccountGroupCommand {
    pub subject: AdminUpstreamSubject,
    pub account_group_id: Option<i64>,
    pub expected_version: Option<i64>,
    pub uuid: String,
    pub group_code: String,
    pub group_name: String,
    pub description: Option<String>,
    pub group_type: String,
    pub routing_strategy: String,
    pub fallback_mode: String,
    pub priority: i32,
    pub sale_multiplier: String,
    pub environment: Option<i32>,
    /// Vendor codes this group declares it serves. Empty means unconstrained.
    pub supported_vendors: Vec<String>,
    /// Per-vendor model lists this group declares it serves.
    pub supported_models: Vec<AdminUpstreamModelListEntry>,
    pub modalities: Vec<String>,
    pub tags: Vec<String>,
    pub model_blacklist: Vec<AdminUpstreamModelListEntry>,
    pub model_whitelist: Vec<AdminUpstreamModelListEntry>,
    /// Peak/off-peak billing policy stored in group metadata (`metadata.billingPolicy`).
    pub billing_policy: Option<serde_json::Value>,
    /// Validated schedule columns; `Default` clears any stored schedule.
    pub billing_schedule: GroupBillingScheduleColumns,
    pub is_default: bool,
    pub status: i32,
    pub requested_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamAccountMembershipItem {
    pub id: i64,
    pub account_group_id: i64,
    pub priority: i32,
    pub routing_weight: i32,
    pub enabled: bool,
    pub status: i32,
    /// Per-membership supported model lists. Empty means the membership does
    /// not narrow its account (the group declaration stays the fallback).
    pub supported_models: Vec<AdminUpstreamModelListEntry>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamAccountGroupMemberItem {
    pub id: i64,
    pub account_id: i64,
    pub account_code: String,
    pub account_name: String,
    pub priority: i32,
    pub routing_weight: i32,
    pub enabled: bool,
    pub status: i32,
    /// Per-membership supported model lists. Empty means the membership does
    /// not narrow its account (the group declaration stays the fallback).
    pub supported_models: Vec<AdminUpstreamModelListEntry>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamAccountGroupMemberInput {
    pub account_id: i64,
    pub priority: i32,
    pub routing_weight: i32,
    pub enabled: bool,
    pub status: i32,
    /// Per-membership supported model lists. Empty means "not configured".
    pub supported_models: Vec<AdminUpstreamModelListEntry>,
}

pub trait AdminUpstreamStore: Send + Sync {
    fn list_suppliers<'a>(
        &'a self,
        query: AdminUpstreamListQuery,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamPage<AdminUpstreamSupplierItem>>;
    fn get_supplier<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamSupplierItem>>;
    fn save_supplier<'a>(
        &'a self,
        command: SaveAdminUpstreamSupplierCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamSupplierItem>;
    /// Seed every bundled official vendor supplier and the configured
    /// third-party relay suppliers into the caller's tenant + organization.
    ///
    /// The command is idempotent: an existing supplier is never overwritten,
    /// and only canonical fields that are still empty are backfilled. It is
    /// scoped by `subject` and never crosses tenants or organizations.
    fn initialize_suppliers<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamSupplierInitialization>;
    fn delete_supplier<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
        expected_version: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool>;
    fn list_supplier_endpoints<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamSupplierEndpointItem>>;
    fn replace_supplier_endpoints<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
        expected_version: i64,
        items: Vec<AdminUpstreamSupplierEndpointInput>,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamSupplierEndpointItem>>;
    fn list_supplier_auth_methods<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamSupplierAuthMethodItem>>;
    fn replace_supplier_auth_methods<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
        expected_version: i64,
        items: Vec<AdminUpstreamSupplierAuthMethodInput>,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamSupplierAuthMethodItem>>;
    fn list_supplier_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>>;
    fn replace_supplier_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
        expected_version: i64,
        items: Vec<AdminUpstreamResourceInput>,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>>;
    fn list_accounts<'a>(
        &'a self,
        query: AdminUpstreamListQuery,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamPage<AdminUpstreamAccountItem>>;
    /// Lists every account code in the subject scope, including soft-deleted
    /// rows. The account-code unique index is scope-wide, so idempotent
    /// initialization must avoid those codes rather than colliding with them
    /// or reviving a deliberately deleted account.
    fn list_account_codes_including_deleted<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
    ) -> AdminUpstreamFuture<'a, Vec<String>>;
    fn get_account<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamAccountItem>>;
    fn save_account<'a>(
        &'a self,
        command: SaveAdminUpstreamAccountCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountItem>;
    fn delete_account<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        expected_version: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool>;
    fn list_account_credentials<'a>(
        &'a self,
        query: AdminUpstreamListQuery,
        account_id: i64,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamPage<AdminUpstreamAccountCredentialItem>>;
    /// 读取单条凭据的明文密钥（管理面编辑场景显式调用）。
    ///
    /// 这是唯一会把 `secret_ciphertext` 解密进读表面的入口；列表接口永不返回
    /// 明文，调用方不得把它缓存进列表状态。
    fn reveal_account_credential_secret<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        credential_id: i64,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountCredentialSecretItem>;
    /// 服务端凭据重激活：把源凭据的密钥在服务端解码后按新凭据上下文重新
    /// 编码，生成一条新的启用凭据行（保留源行作审计）。
    ///
    /// 重激活等"需要同一密钥再建一行"的管理动作必须走本方法在服务端克隆；
    /// 明文读取只走 [`Self::reveal_account_credential_secret`] 显式端点。
    fn reactivate_account_credential<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        source_credential_id: i64,
        uuid: String,
        credential_name: String,
        priority: i32,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountCredentialItem>;
    fn create_account_credential<'a>(
        &'a self,
        command: CreateAdminUpstreamAccountCredentialCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountCredentialItem>;
    fn deactivate_account_credential<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        credential_id: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool>;
    fn list_account_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>>;
    fn replace_account_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        expected_version: i64,
        items: Vec<AdminUpstreamResourceInput>,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>>;
    fn list_account_groups<'a>(
        &'a self,
        query: AdminUpstreamListQuery,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamPage<AdminUpstreamAccountGroupItem>>;
    /// Lists every account-group code in the subject scope, including
    /// soft-deleted rows. The group-code unique index is scope-wide, so
    /// idempotent initialization must pick a fresh suffixed code instead of
    /// colliding with a deleted group or reviving an operator-deleted one.
    fn list_account_group_codes_including_deleted<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
    ) -> AdminUpstreamFuture<'a, Vec<String>>;

    /// Lists the account-group tag dictionary of one subject scope.
    ///
    /// `include_disabled = false` returns only selectable entries (the picker);
    /// `true` also returns disabled ones, which the console needs to render a
    /// historical group whose tag has since been retired.
    fn list_account_group_tags<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        include_disabled: bool,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamAccountGroupTagItem>>;

    /// Reads one dictionary entry by id.
    ///
    /// Update/delete preconditions need a single row; going through `list` and
    /// filtering in the caller made every edit scan the whole dictionary.
    fn get_account_group_tag<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_tag_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamAccountGroupTagItem>>;

    fn save_account_group_tag<'a>(
        &'a self,
        command: SaveAdminUpstreamAccountGroupTagCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountGroupTagItem>;

    /// Removes a dictionary entry. Built-in (`system`) entries reject with a
    /// domain error rather than silently succeeding, so a caller can tell the
    /// difference between "deleted" and "must disable instead".
    fn delete_account_group_tag<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_tag_id: i64,
        expected_version: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool>;
    fn get_account_group<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamAccountGroupItem>>;
    fn save_account_group<'a>(
        &'a self,
        command: SaveAdminUpstreamAccountGroupCommand,
    ) -> AdminUpstreamFuture<'a, AdminUpstreamAccountGroupItem>;
    /// Inserts all planned official account groups atomically.
    ///
    /// The plan itself is computed by the backend from the sdkwork-models
    /// catalog; this method only persists it. A group code that already exists
    /// in the scope (including a concurrently committed one) is skipped, which
    /// keeps repeated initialization calls idempotent.
    fn initialize_official_account_groups<'a>(
        &'a self,
        commands: Vec<SaveAdminUpstreamAccountGroupCommand>,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamAccountGroupItem>>;
    fn delete_account_group<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
        expected_version: i64,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, bool>;
    fn list_account_group_members<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamAccountGroupMemberItem>>;
    fn replace_account_group_members<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
        expected_version: i64,
        items: Vec<AdminUpstreamAccountGroupMemberInput>,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamAccountGroupMemberItem>>;
    fn list_account_group_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>>;
    fn list_account_group_resource_prices<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
    ) -> AdminUpstreamFuture<'a, Vec<AdminGroupResourcePriceItem>>;
    fn replace_account_group_resource_prices<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
        expected_version: i64,
        items: Vec<AdminGroupResourcePriceInput>,
    ) -> AdminUpstreamFuture<'a, Vec<AdminGroupResourcePriceItem>>;

    fn replace_account_group_resources<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_group_id: i64,
        expected_version: i64,
        items: Vec<AdminUpstreamResourceInput>,
        requested_at: String,
    ) -> AdminUpstreamFuture<'a, Vec<AdminUpstreamResourceItem>>;

    /// Resolves the relay recharge connection of one supplier.
    ///
    /// The first active account (by credential priority, then id) that owns an
    /// unexpired active credential is selected. Returns `None` when the
    /// supplier has no rechargeable account, so the handler can explain the
    /// missing relay API key instead of calling an unauthenticated endpoint.
    fn load_supplier_recharge_binding<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        supplier_id: i64,
    ) -> AdminUpstreamFuture<'a, Option<AdminUpstreamRechargeBinding>>;

    /// Caches a balance reported by the relay on the account that produced it.
    ///
    /// The write reuses the existing `upstream_balance_*` columns, so the
    /// supplier list can render the last known balance without a live relay
    /// call per row.
    fn record_supplier_account_balance<'a>(
        &'a self,
        subject: AdminUpstreamSubject,
        account_id: i64,
        amount: String,
        currency_code: Option<String>,
        checked_at: String,
    ) -> AdminUpstreamFuture<'a, ()>;
}
