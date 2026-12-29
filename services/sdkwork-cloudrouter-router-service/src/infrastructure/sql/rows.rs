use crate::application::is_token_meter;
use crate::domain::{
    ensure_canonical_model_catalog_key, AccountRateCard, AiModel, AiModelPublicMetadata,
    BillingMeter, DecimalValue, DomainError, DomainResult, GatewayAccessPolicy, GatewayApiKey,
    GatewayApiKeyAccountGroupBinding, GatewayRiskRule, GroupResourcePrice, ModelMappingBindingType,
    ModelMappingRule, ModelPrice, ModelUpstreamRoute, ModelVendor, ModelVendorDefinition, Money,
    PriceSide, PricingPlan, PricingRateMetadata, PricingRule, ProviderRetryPolicy, QuotaPolicy,
    UpstreamAccountGroup, UpstreamAccountGroupBinding, UpstreamAccountGroupMetricSnapshot,
    UpstreamAccountRoute, UpstreamResourceEntitlement,
};

#[derive(Clone)]
pub struct ModelVendorRow {
    pub vendor_code: String,
    pub display_name: String,
}

/// One `ai_model_api_endpoint` row, reduced to the fields that answer "which
/// sellable models does this api endpoint expose?".
///
/// The importer writes this table forward (`model_endpoint_descriptor` maps each
/// model onto the vendor-native endpoint it is served from). Pricing needs the
/// reverse direction: an api-route arrives as an api code
/// (`volcengine.video_generation`) while `pricing_rate` publishes rates per
/// *model* (`bytedance/doubao-seedance-2-5-260628`). This row is the only
/// authoritative link between the two vocabularies.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ModelApiEndpointRow {
    pub endpoint_code: String,
    pub catalog_key: String,
    /// The model's *catalog* vendor, which is what rates are keyed by. Not the
    /// route's surface vendor (`gemini`/`kling`/`volcengine`) — those are the
    /// router's own names, translated by `domain::catalog_vendor_code`.
    pub vendor_code: String,
    pub supported: bool,
}

/// One `ai_model_video_profile` row, reduced to the fields that decide which
/// pricing tier a video request is billed against.
///
/// The catalog conditions most video rates on the `tier_code` dimension
/// (`res_1080p`, `audio_res_1080p`, ...). The profile table is the catalog's own
/// declaration of how a requested resolution maps onto that tier, so it — and
/// not a naming convention guessed at the call site — is the authority.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ModelVideoProfileRow {
    /// Owning model's catalog key (`kuaishou/kling-v3`), the key rates are
    /// published under. The table's own `catalog_key` is the *profile* key
    /// (`kuaishou/kling-v3/t2v_range_1080p`), which no rate uses.
    pub model_catalog_key: String,
    /// 生成模式（`text_to_video` / `image_to_video` / `multi_shot` / ...）。
    pub generation_mode: Option<String>,
    /// 声明分辨率（`1080p`），与请求里的 `resolution` 对账。
    pub resolution: Option<String>,
    /// 目录为此档位命名的计价档位（`res_1080p`），即费率条件里的 `tier_code`。
    pub resolution_tier_code: Option<String>,
    /// 目录为此档位命名的时长档位，条件费率有时只用它。
    pub duration_tier_code: Option<String>,
    /// 目录在 `durationTierCodes` 里声明的附加时长档位（jsonb 字符串数组）。
    pub duration_tier_codes: Vec<String>,
    /// 目录在 `pricingTierCodes` 里声明的附加计价档位（jsonb 字符串数组）。
    /// 目录确实用这个字段声明主档位之外的档位（`vidu/viduq3-pro` 的 `dur_5s`），
    /// 丢掉它就等于丢掉目录已经给出的答案。
    pub pricing_tier_codes: Vec<String>,
    pub is_default: bool,
    pub sort_order: i32,
}

impl ModelVendorRow {
    pub fn try_into_domain(self) -> DomainResult<ModelVendorDefinition> {
        Ok(ModelVendorDefinition {
            vendor: ModelVendor::from_code(&self.vendor_code),
            vendor_code: self.vendor_code,
            display_name: self.display_name,
        })
    }
}

#[derive(Clone)]
pub struct AiModelRow {
    pub catalog_key: String,
    pub model: String,
    pub display_name: String,
    pub vendor_code: String,
    pub capabilities_json: String,
    pub description: Option<String>,
    pub modalities_json: String,
    pub input_modalities_json: String,
    pub output_modalities_json: String,
    pub api_format: Option<String>,
    pub capability_intro: Option<String>,
    pub limitations_json: String,
    pub supported_languages_json: String,
    pub use_cases_json: String,
    pub training_data_cutoff: Option<String>,
    pub context_tokens: Option<i64>,
    pub max_output_tokens: Option<i64>,
    pub supports_streaming: bool,
    pub supports_tools: bool,
    pub supports_json_schema: bool,
    pub usage_scopes_json: String,
    pub coding_visible: bool,
    pub release_stage: Option<i32>,
    pub shelf_state: Option<i32>,
    pub routing_state: Option<i32>,
    pub replacement_model: Option<String>,
}

impl AiModelRow {
    pub fn try_into_domain(self) -> DomainResult<AiModel> {
        ensure_base_catalog_key(
            &self.catalog_key,
            "ai_model.catalog_key must use vendor/model identity",
        )?;
        let model = AiModel {
            catalog_key: self.catalog_key,
            model: self.model,
            display_name: self.display_name,
            vendor_code: self.vendor_code,
            capabilities: parse_string_array(&self.capabilities_json, "capabilities")?,
            description: None,
            modalities: Vec::new(),
            input_modalities: Vec::new(),
            output_modalities: Vec::new(),
            api_format: None,
            capability_intro: None,
            limitations: Vec::new(),
            supported_languages: Vec::new(),
            use_cases: Vec::new(),
            training_data_cutoff: None,
            context_tokens: None,
            max_output_tokens: None,
            supports_streaming: false,
            supports_tools: false,
            supports_json_schema: false,
            usage_scopes: parse_string_array(&self.usage_scopes_json, "usage_scopes")?,
            coding_visible: self.coding_visible,
            release_stage: None,
            shelf_state: None,
            routing_state: None,
            replacement_model: None,
        };
        Ok(model.with_public_metadata(AiModelPublicMetadata {
            description: self.description,
            modalities: parse_string_array(&self.modalities_json, "modalities")?,
            input_modalities: parse_string_array(&self.input_modalities_json, "input_modalities")?,
            output_modalities: parse_string_array(
                &self.output_modalities_json,
                "output_modalities",
            )?,
            api_format: self.api_format,
            capability_intro: self.capability_intro,
            limitations: parse_string_array(&self.limitations_json, "limitations")?,
            supported_languages: parse_string_array(
                &self.supported_languages_json,
                "supported_languages",
            )?,
            use_cases: parse_string_array(&self.use_cases_json, "use_cases")?,
            training_data_cutoff: self.training_data_cutoff,
            context_tokens: self.context_tokens,
            max_output_tokens: self.max_output_tokens,
            supports_streaming: self.supports_streaming,
            supports_tools: self.supports_tools,
            supports_json_schema: self.supports_json_schema,
            usage_scopes: parse_string_array(&self.usage_scopes_json, "usage_scopes")?,
            coding_visible: self.coding_visible,
            release_stage: self.release_stage,
            shelf_state: self.shelf_state,
            routing_state: self.routing_state,
            replacement_model: self.replacement_model,
        }))
    }
}

pub struct ModelUpstreamRouteRow {
    pub catalog_key: String,
    pub model: String,
    pub api_code: Option<String>,
    pub region_code: String,
    pub supplier_code: String,
    pub account_id: i64,
    pub credential_id: Option<i64>,
    pub credential_rotation: String,
    pub credential_priority: i32,
    pub credential_weight: i32,
    pub provider_model: String,
    pub base_url: Option<String>,
    pub secret_ref: Option<String>,
    pub auth_type: Option<String>,
    pub runtime_auth_config_json: String,
    pub timeout_ms: Option<i32>,
    pub retry_policy_json: Option<String>,
}

pub struct UpstreamAccountRouteRow {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub supplier_code: String,
    pub account_id: i64,
    pub credential_id: Option<i64>,
    pub credential_rotation: String,
    pub credential_priority: i32,
    pub credential_weight: i32,
    pub contract_cost_multiplier: String,
    pub last_latency_ms: Option<i32>,
    pub account_consecutive_error_count: Option<i64>,
    pub account_code: Option<String>,
    pub region_code: String,
    /// 账号级计费模式：prepay（预扣）| postpay（后扣）。
    pub billing_mode: String,
    /// Whether invocations through this account participate in billing and
    /// may deduct Token Bank balance (`ai_upstream_account.billing_enabled`).
    pub billing_enabled: bool,
    /// Whether the account answers with the vendor-aligned mock profile.
    pub mock_enabled: bool,
    /// Raw `ai_upstream_account.circuit_breaker_policy` JSON (failure
    /// threshold); parsed into the snapshot's per-account threshold map.
    pub circuit_breaker_policy_json: Option<String>,
    pub supplier_id: i64,
    pub endpoint_id: Option<i64>,
    pub endpoint_code: Option<String>,
    pub endpoint_priority: i32,
    pub endpoint_weight: i32,
    pub endpoint_health_status: i32,
    pub base_url: Option<String>,
    /// 账号级默认 Base URL（优先于供应商默认）；仅参与调用面解析，不改变领域路由行的 base_url。
    pub account_default_base_url: Option<String>,
    /// 账号级各 LLM 协议独立 Base URL 覆盖 JSON（[{"protocolCode","baseUrl"}]，空数组 = 未覆盖）。
    pub account_protocols_json: String,
    pub supplier_default_base_url: Option<String>,
    /// 供应商级各 LLM 协议独立 Base URL JSON（账号覆盖缺省时作为第二优先级）。
    pub supplier_protocols_json: String,
    pub secret_ref: Option<String>,
    pub secret_ciphertext: Option<String>,
    pub secret_key_id: Option<String>,
    pub auth_type: Option<String>,
    pub runtime_auth_config_json: String,
    pub timeout_ms: Option<i32>,
    pub retry_policy_json: Option<String>,
    pub account_group_bindings_json: String,
    pub account_health_status: i32,
    pub credential_health_status: i32,
}

pub struct ModelMappingRuleRow {
    pub id: i64,
    pub binding_type: String,
    pub binding_id: Option<i64>,
    pub binding_code: Option<String>,
    pub source_model: String,
    pub source_catalog_key: Option<String>,
    pub target_model: String,
    pub target_catalog_key: Option<String>,
    pub target_vendor_code: Option<String>,
    pub target_provider_model: Option<String>,
    pub target_provider_native_model: Option<String>,
    pub binding_sort_order: i32,
    pub item_sort_order: i32,
}

impl ModelMappingRuleRow {
    pub fn try_into_domain(self) -> DomainResult<ModelMappingRule> {
        if let Some(source_catalog_key) = self.source_catalog_key.as_deref() {
            ensure_base_catalog_key(
                source_catalog_key,
                "ai_model_mapping_rule_item.source_catalog_key must use vendor/model identity",
            )?;
        }
        if let Some(target_catalog_key) = self.target_catalog_key.as_deref() {
            ensure_base_catalog_key(
                target_catalog_key,
                "ai_model_mapping_rule_item.target_catalog_key must use vendor/model identity",
            )?;
        }
        let mut rule = ModelMappingRule::new(
            self.id,
            ModelMappingBindingType::from_str(&self.binding_type)?,
            &self.source_model,
            &self.target_model,
            self.binding_sort_order,
        );
        rule.binding_id = self.binding_id;
        rule.binding_code = self.binding_code.filter(|value| !value.trim().is_empty());
        rule.source_catalog_key = self
            .source_catalog_key
            .filter(|value| !value.trim().is_empty());
        rule.target_catalog_key = self
            .target_catalog_key
            .filter(|value| !value.trim().is_empty());
        rule.target_vendor_code = self
            .target_vendor_code
            .filter(|value| !value.trim().is_empty());
        rule.target_provider_model = self
            .target_provider_model
            .filter(|value| !value.trim().is_empty());
        rule.target_provider_native_model = self
            .target_provider_native_model
            .filter(|value| !value.trim().is_empty());
        rule.item_sort_order = self.item_sort_order;
        Ok(rule)
    }
}

impl UpstreamAccountRouteRow {
    pub fn try_into_domain(self) -> DomainResult<UpstreamAccountRoute> {
        let timeout_ms = parse_timeout_ms(self.timeout_ms)?;
        let retry_policy = parse_retry_policy(self.retry_policy_json)?;
        let auth_profile = crate::domain::resolve_upstream_runtime_auth_profile(
            self.auth_type.as_deref().unwrap_or_default(),
            &self.runtime_auth_config_json,
        )?;
        let last_latency_ms = self
            .last_latency_ms
            .map(u64::try_from)
            .transpose()
            .map_err(|error| {
                DomainError::new(format!(
                    "ai_upstream_account_health_state.last_latency_ms must be non-negative: {error}"
                ))
            })?;
        let account_consecutive_error_count = self
            .account_consecutive_error_count
            .map(u64::try_from)
            .transpose()
            .map_err(|error| {
                DomainError::new(format!(
                    "ai_upstream_account_health_state.consecutive_error_count must be non-negative: {error}"
                ))
            })?;

        Ok(UpstreamAccountRoute {
            supplier_code: self.supplier_code,
            account_id: self.account_id,
            credential_id: self.credential_id.filter(|value| *value > 0),
            credential_rotation: normalized_credential_rotation(self.credential_rotation),
            credential_priority: self.credential_priority,
            credential_weight: self.credential_weight.max(0),
            contract_cost_multiplier: DecimalValue::parse(&self.contract_cost_multiplier)?,
            last_latency_ms,
            account_consecutive_error_count,
            account_code: self.account_code.filter(|value| !value.trim().is_empty()),
            region_code: normalized_region_code(self.region_code),
            supplier_id: (self.supplier_id > 0).then_some(self.supplier_id),
            endpoint_id: self.endpoint_id,
            endpoint_code: self.endpoint_code.filter(|value| !value.trim().is_empty()),
            endpoint_priority: self.endpoint_priority.max(0),
            endpoint_weight: self.endpoint_weight.max(0),
            endpoint_health_status: self.endpoint_health_status,
            // 端点 Base URL 优先；无端点/端点无 URL 时以供应商默认 Base URL 兜底，
            // 保证「非 LLM 资源走默认端点」的路由行始终可调用（callable 判定不变）。
            base_url: self.base_url.or(self.supplier_default_base_url),
            secret_ref: self.secret_ref,
            auth_profile,
            timeout_ms,
            retry_policy,
            account_group_bindings: parse_provider_upstream_account_group_bindings(
                &self.account_group_bindings_json,
            )?,
            account_health_status: self.account_health_status,
            credential_health_status: self.credential_health_status,
        })
    }
}

impl ModelUpstreamRouteRow {
    pub fn try_into_domain(self) -> DomainResult<ModelUpstreamRoute> {
        ensure_base_catalog_key(
            &self.catalog_key,
            "upstream route catalog_key must use vendor/model identity",
        )?;
        let timeout_ms = parse_timeout_ms(self.timeout_ms)?;
        let retry_policy = parse_retry_policy(self.retry_policy_json)?;
        let auth_profile = crate::domain::resolve_upstream_runtime_auth_profile(
            self.auth_type.as_deref().unwrap_or_default(),
            &self.runtime_auth_config_json,
        )?;
        let provider_model =
            normalized_provider_model(&self.catalog_key, &self.model, &self.provider_model);

        Ok(ModelUpstreamRoute {
            catalog_key: self.catalog_key,
            model: self.model,
            api_code: normalized_optional_api_code(self.api_code),
            region_code: normalized_region_code(self.region_code),
            supplier_code: self.supplier_code,
            account_id: self.account_id,
            credential_id: self.credential_id.filter(|value| *value > 0),
            credential_rotation: normalized_credential_rotation(self.credential_rotation),
            credential_priority: self.credential_priority,
            credential_weight: self.credential_weight.max(0),
            provider_model,
            base_url: self.base_url,
            secret_ref: self.secret_ref,
            auth_profile,
            timeout_ms,
            retry_policy,
        })
    }
}

fn normalized_optional_api_code(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn ensure_base_catalog_key(catalog_key: &str, message: &str) -> DomainResult<()> {
    ensure_canonical_model_catalog_key(catalog_key, message)
        .map_err(|_| DomainError::new(format!("{message}: {catalog_key}")))
}

fn normalized_provider_model(catalog_key: &str, model: &str, provider_model: &str) -> String {
    // The SQL row has no supplier type context; unknown/official is the safe
    // default and the route layer re-resolves with the live supplier type. The
    // shared resolver still preserves an explicit provider-model override and
    // strips a catalog-spelling vendor head structurally.
    crate::domain::resolve_provider_model_id(
        None,
        Some(catalog_key),
        Some(model),
        Some(provider_model),
    )
    .unwrap_or_default()
}

fn normalized_credential_rotation(value: String) -> String {
    match value.trim().to_ascii_lowercase().as_str() {
        "priority" => "priority".to_owned(),
        "round_robin" => "round_robin".to_owned(),
        "weighted_round_robin" => "weighted_round_robin".to_owned(),
        "random" => "random".to_owned(),
        _ => "default".to_owned(),
    }
}

fn parse_timeout_ms(timeout_ms: Option<i32>) -> DomainResult<Option<u64>> {
    match timeout_ms {
        Some(timeout_ms) if timeout_ms <= 0 => Err(DomainError::new(format!(
            "ai_upstream_account.timeout_ms must be positive when configured: {timeout_ms}"
        ))),
        Some(timeout_ms) => Ok(Some(timeout_ms as u64)),
        None => Ok(None),
    }
}

fn parse_retry_policy(
    retry_policy_json: Option<String>,
) -> DomainResult<Option<ProviderRetryPolicy>> {
    retry_policy_json
        .filter(|value| !value.trim().is_empty())
        .map(|value| ProviderRetryPolicy::from_json_str(&value))
        .transpose()
}

#[derive(Clone)]
pub struct GatewayApiKeyRow {
    pub id: i64,
    pub tenant_id: i64,
    pub organization_id: i64,
    pub user_id: i64,
    pub group_id: i64,
    pub account_group_bindings_json: String,
    pub name: String,
    pub key_prefix: String,
    pub key_display_masked: String,
    pub key_hash: String,
    pub key_secret_mode: String,
    // Deliberately no plaintext column: the catalog authenticates by hash
    // lookup, so raw key material must never be loaded for every tenant.
    // Owner-scoped reveal lives in `api_key_command_store` only.
    pub key_secret_ciphertext: Option<String>,
    pub key_secret_key_id: Option<String>,
    pub policy_id: Option<i64>,
    pub quota_policy_id: Option<i64>,
    pub created_at: String,
    pub expire_at: Option<String>,
    pub status_code: i32,
    pub default_for_runtime: bool,
}

impl GatewayApiKeyRow {
    pub fn try_into_domain(self) -> DomainResult<GatewayApiKey> {
        Ok(GatewayApiKey {
            id: self.id,
            tenant_id: self.tenant_id,
            organization_id: self.organization_id,
            user_id: self.user_id,
            default_account_group_id: self.group_id,
            name: self.name,
            key_prefix: self.key_prefix,
            key_display_masked: self.key_display_masked,
            key_hash: self.key_hash,
            raw_key: None,
            policy_id: self.policy_id,
            quota_policy_id: self.quota_policy_id,
            created_at: self.created_at,
            expire_at: self.expire_at,
            status_code: self.status_code,
            default_for_runtime: self.default_for_runtime,
            account_group_bindings: parse_gateway_api_key_upstream_account_group_bindings(
                &self.account_group_bindings_json,
            )?,
        })
    }
}

fn parse_gateway_api_key_upstream_account_group_bindings(
    value: &str,
) -> DomainResult<Vec<GatewayApiKeyAccountGroupBinding>> {
    let value = parse_json_value(value, "gateway API key upstream account group bindings")?;
    let serde_json::Value::Array(items) = value else {
        return Err(DomainError::new(
            "gateway API key upstream account group bindings must be a JSON array",
        ));
    };

    let mut bindings = items
        .into_iter()
        .enumerate()
        .map(|(index, value)| parse_gateway_api_key_upstream_account_group_binding(value, index))
        .collect::<DomainResult<Vec<_>>>()?;
    bindings.sort_by_key(|binding| {
        (
            binding.priority,
            std::cmp::Reverse(binding.weight),
            binding.account_group_id,
        )
    });
    bindings.dedup_by_key(|binding| binding.account_group_id);
    Ok(bindings)
}

fn parse_gateway_api_key_upstream_account_group_binding(
    value: serde_json::Value,
    index: usize,
) -> DomainResult<GatewayApiKeyAccountGroupBinding> {
    let serde_json::Value::Object(object) = value else {
        return Err(DomainError::new(format!(
            "gateway API key upstream account group bindings[{index}] must be a JSON object"
        )));
    };
    let group_id = object
        .get("groupId")
        .or_else(|| object.get("group_id"))
        .and_then(serde_json::Value::as_i64)
        .ok_or_else(|| {
            DomainError::new(format!(
                "gateway API key upstream account group bindings[{index}] must contain integer groupId"
            ))
        })?;
    if group_id <= 0 {
        return Err(DomainError::new(format!(
            "gateway API key upstream account group bindings[{index}].groupId must be positive"
        )));
    }
    let group_code =
        parse_optional_object_string(&object, "groupCode", "group_code").unwrap_or_default();
    let pricing_plan_code =
        parse_optional_object_string(&object, "pricingPlanCode", "pricing_plan_code")
            .unwrap_or_default();
    let binding_role = parse_optional_object_string(&object, "bindingRole", "binding_role")
        .unwrap_or_else(|| "route".to_owned());
    let routing_strategy =
        parse_optional_object_string(&object, "routingStrategy", "routing_strategy")
            .unwrap_or_else(|| "auto".to_owned());
    let priority = parse_optional_i32(&object, "priority", index)?.unwrap_or(100);
    let weight = parse_optional_i32(&object, "weight", index)?.unwrap_or(100);
    Ok(GatewayApiKeyAccountGroupBinding::new(
        group_id,
        &group_code,
        &pricing_plan_code,
        priority,
        weight,
    )
    .with_binding_role(&binding_role)
    .with_routing_strategy(&routing_strategy))
}

fn parse_optional_object_string(
    object: &serde_json::Map<String, serde_json::Value>,
    camel_key: &str,
    snake_key: &str,
) -> Option<String> {
    object
        .get(camel_key)
        .or_else(|| object.get(snake_key))
        .and_then(serde_json::Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_owned)
}

fn parse_optional_i32(
    object: &serde_json::Map<String, serde_json::Value>,
    key: &str,
    index: usize,
) -> DomainResult<Option<i32>> {
    object
        .get(key)
        .and_then(serde_json::Value::as_i64)
        .map(i32::try_from)
        .transpose()
        .map_err(|error| {
            DomainError::new(format!(
                "gateway API key upstream account group bindings[{index}].{key} is invalid: {error}"
            ))
        })
}

pub struct UpstreamAccountGroupRow {
    pub id: i64,
    pub tenant_id: i64,
    pub organization_id: i64,
    pub name: String,
    pub code: String,
    pub is_default: bool,
    /// `ai_upstream_account_group.group_type` (`mixed`/`llm`/`image`/`video`/
    /// `audio`/`music`/`other`); drives per-modality default-group selection.
    pub group_type: String,
    /// `ai_upstream_account_group.modalities` as the raw JSON text.
    pub modalities_json: String,
    pub pricing_plan_tenant_id: i64,
    pub pricing_plan_organization_id: i64,
    pub pricing_plan_id: i64,
    pub pricing_plan_code: String,
    pub routing_strategy: String,
    pub fallback_mode: String,
    pub priority: i32,
    pub sale_multiplier: String,
    /// `ai_upstream_account_group.supported_vendors` as the raw JSON text.
    pub supported_vendors_json: String,
    /// `ai_upstream_account_group.supported_models` as the raw JSON text.
    pub supported_models_json: String,
    pub model_blacklist_json: String,
    pub model_whitelist_json: String,
}

impl UpstreamAccountGroupRow {
    /// The modality scope declared by the row, for session default-group
    /// selection. A malformed `modalities` payload degrades to "not explicitly
    /// scoped" (group type only) instead of failing the whole catalog load: the
    /// column is operator-authored free JSON and routing must stay available.
    pub fn modality_scope(&self) -> crate::domain::AccountGroupModalityScope {
        let modalities = serde_json::from_str::<Vec<String>>(&self.modalities_json)
            .unwrap_or_default()
            .into_iter()
            .map(|value| value.trim().to_owned())
            .filter(|value| !value.is_empty())
            .collect::<Vec<_>>();
        let group_type = self.group_type.trim();
        crate::domain::AccountGroupModalityScope::new(
            if group_type.is_empty() {
                "mixed"
            } else {
                group_type
            },
            modalities,
        )
    }

    /// The support scope declared by the row.
    ///
    /// Malformed payloads degrade to "unconstrained" with a warning instead of
    /// failing the whole catalog load: the columns are operator-authored JSON,
    /// and one bad group must not take every account pool offline. Degrading
    /// widens the group back to the fallback path, which is the safe direction.
    pub fn support_scope(&self) -> crate::domain::AccountGroupSupportScope {
        let vendors = match serde_json::from_str::<Vec<String>>(&self.supported_vendors_json) {
            Ok(values) => values,
            Err(error) => {
                tracing::warn!(
                    account_group_code = %self.code,
                    %error,
                    "account group supported_vendors is malformed; degrading to an unconstrained scope"
                );
                return crate::domain::AccountGroupSupportScope::unconstrained();
            }
        };
        let models = match serde_json::from_str::<Vec<crate::domain::SupportedModelEntry>>(
            &self.supported_models_json,
        ) {
            Ok(entries) => entries,
            Err(error) => {
                tracing::warn!(
                    account_group_code = %self.code,
                    %error,
                    "account group supported_models is malformed; degrading to an unconstrained scope"
                );
                return crate::domain::AccountGroupSupportScope::unconstrained();
            }
        };
        let vendor_refs = vendors.iter().map(String::as_str).collect::<Vec<_>>();
        crate::domain::AccountGroupSupportScope::new(&vendor_refs, models)
    }
}

/// One configured membership-level supported-model declaration
/// (`ai_upstream_account_group_member.supported_models`).
pub struct UpstreamAccountGroupMemberSupportScopeRow {
    pub account_group_id: i64,
    pub account_id: i64,
    /// `ai_upstream_account_group_member.supported_models` as the raw JSON
    /// text. An empty array means the membership is not configured.
    pub supported_models_json: String,
}

impl UpstreamAccountGroupMemberSupportScopeRow {
    /// The support scope the membership declares. Malformed payloads degrade to
    /// "unconstrained" (not configured) with a warning instead of failing the
    /// whole catalog load, mirroring the group-level parsing rule.
    pub fn support_scope(&self) -> crate::domain::AccountGroupSupportScope {
        let models = match serde_json::from_str::<Vec<crate::domain::SupportedModelEntry>>(
            &self.supported_models_json,
        ) {
            Ok(entries) => entries,
            Err(error) => {
                tracing::warn!(
                    account_group_id = self.account_group_id,
                    account_id = self.account_id,
                    %error,
                    "account group member supported_models is malformed; treating the membership as unconfigured"
                );
                return crate::domain::AccountGroupSupportScope::unconstrained();
            }
        };
        crate::domain::AccountGroupSupportScope::new(&[], models)
    }
}

/// One user-scoped model → account-group routing rule
/// (`ai_user_account_group_route`). Modality / vendor / model are stored as the
/// exact catalog vocabulary so the snapshot resolver can compare them without
/// a second lookup.
pub struct UserAccountGroupRouteRow {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub user_id: i64,
    pub scope_type: String,
    pub modality: String,
    pub vendor_code: String,
    pub model: String,
    pub account_group_id: i64,
    pub account_group_code: String,
    pub priority: i32,
}

impl UserAccountGroupRouteRow {
    /// Converts to the domain rule, rejecting an unknown `scope_type` instead of
    /// inventing a catch-all scope. `None` lets the snapshot drop one corrupt
    /// row without failing the whole catalog load.
    pub fn try_into_domain(self) -> Option<crate::domain::UserAccountGroupRoute> {
        let scope = crate::domain::AccountGroupRouteScope::parse(&self.scope_type)?;
        Some(crate::domain::UserAccountGroupRoute {
            tenant_id: self.tenant_id,
            organization_id: self.organization_id,
            user_id: self.user_id,
            scope,
            modality: self.modality,
            vendor_code: self.vendor_code,
            model: self.model,
            account_group_id: self.account_group_id,
            account_group_code: self.account_group_code,
            priority: self.priority,
        })
    }
}

/// 供应商级模型黑白名单（从 ai_model_access_policy 聚合），JSON 列在快照构建时
/// 解析为 SupplierModelAccess。
///
/// `supplier_type`（`official` / `relay`）同源加载，供路由决策区分"厂商直连"
/// 与"中转站"两类上游：中转站按全限定 `vendor/model` 寻址模型，官方按
/// vendor-native id 寻址。与访问策略同行读取避免多一条快照查询。
pub struct UpstreamSupplierModelAccessRow {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub supplier_id: i64,
    pub supplier_code: String,
    pub supplier_type: String,
    pub model_blacklist_json: String,
    pub model_whitelist_json: String,
}

/// 账号级模型黑白名单（从 ai_model_access_policy scope_type='account' 聚合），
/// JSON 列在快照构建时解析为 AccountModelAccess。
pub struct UpstreamAccountModelAccessRow {
    pub account_id: i64,
    pub account_code: String,
    pub model_blacklist_json: String,
    pub model_whitelist_json: String,
}

pub struct GatewayAccessPolicyRow {
    pub id: i64,
    pub allowed_capabilities_json: String,
    pub ip_allowlist_json: String,
}

impl GatewayAccessPolicyRow {
    pub fn try_into_domain(self) -> DomainResult<GatewayAccessPolicy> {
        Ok(GatewayAccessPolicy {
            id: self.id,
            allowed_capabilities: parse_string_array(
                &self.allowed_capabilities_json,
                "allowed_capabilities",
            )?,
            ip_allowlist: parse_string_array(&self.ip_allowlist_json, "ip_allowlist")?,
        })
    }
}

pub struct QuotaPolicyRow {
    pub id: i64,
    pub quota_limit: Option<String>,
    pub requests_per_second: Option<i64>,
    pub requests_per_day: Option<i64>,
    pub burst_limit: Option<String>,
}

impl QuotaPolicyRow {
    pub fn try_into_domain(self) -> DomainResult<QuotaPolicy> {
        Ok(QuotaPolicy {
            id: self.id,
            quota_limit: parse_optional_decimal(self.quota_limit)?,
            requests_per_second: self.requests_per_second,
            requests_per_day: self.requests_per_day,
            burst_limit: parse_optional_decimal(self.burst_limit)?,
        })
    }
}

pub struct GatewayRiskRuleRow {
    pub id: i64,
    pub tenant_id: i64,
    pub organization_id: i64,
    pub rule_category: i32,
    pub rule_type: i32,
    pub scope_type: Option<i32>,
    pub scope_id: Option<i64>,
    pub target_type: i32,
    pub target_value: String,
    pub match_mode: i32,
    pub action: i32,
    pub priority: i32,
    pub requests_per_second: Option<i64>,
    pub requests_per_minute: Option<i64>,
    pub requests_per_day: Option<i64>,
    pub burst_limit: Option<String>,
    pub block_duration_seconds: Option<i64>,
}

impl GatewayRiskRuleRow {
    pub fn try_into_domain(self) -> DomainResult<GatewayRiskRule> {
        Ok(GatewayRiskRule {
            id: self.id,
            tenant_id: self.tenant_id,
            organization_id: self.organization_id,
            rule_category: self.rule_category,
            rule_type: self.rule_type,
            scope_type: self.scope_type,
            scope_id: self.scope_id,
            target_type: self.target_type,
            target_value: self.target_value,
            match_mode: self.match_mode,
            action: self.action,
            priority: self.priority,
            requests_per_second: self.requests_per_second,
            requests_per_minute: self.requests_per_minute,
            requests_per_day: self.requests_per_day,
            burst_limit: parse_optional_decimal(self.burst_limit)?,
            block_duration_seconds: self.block_duration_seconds,
        })
    }
}

pub struct UpstreamAccountGroupMetricSnapshotRow {
    pub group_id: i64,
    pub capacity_used: Option<String>,
    pub capacity_limit: Option<String>,
    pub usage_amount_total: Option<String>,
    pub snapshot_at: Option<String>,
}

impl UpstreamAccountGroupMetricSnapshotRow {
    pub fn try_into_domain(self) -> DomainResult<UpstreamAccountGroupMetricSnapshot> {
        Ok(UpstreamAccountGroupMetricSnapshot {
            account_group_id: self.group_id,
            capacity_used: parse_optional_decimal(self.capacity_used)?,
            capacity_limit: parse_optional_decimal(self.capacity_limit)?,
            usage_amount_total: parse_optional_decimal(self.usage_amount_total)?,
            snapshot_at: self.snapshot_at,
        })
    }
}

impl UpstreamAccountGroupRow {
    pub fn try_into_domain(self) -> DomainResult<UpstreamAccountGroup> {
        Ok(UpstreamAccountGroup {
            id: self.id,
            tenant_id: self.tenant_id,
            organization_id: self.organization_id,
            name: if self.name.trim().is_empty() {
                self.code.clone()
            } else {
                self.name
            },
            code: self.code,
            is_default: self.is_default,
            pricing_plan_tenant_id: self.pricing_plan_tenant_id,
            pricing_plan_organization_id: self.pricing_plan_organization_id,
            pricing_plan_id: self.pricing_plan_id,
            pricing_plan_code: self.pricing_plan_code,
            routing_strategy: crate::domain::UpstreamAccountRoutingStrategy::from_code(
                &self.routing_strategy,
            )?,
            fallback_mode: crate::domain::UpstreamAccountFallbackMode::from_code(
                &self.fallback_mode,
            )?,
            priority: self.priority.max(0),
            sale_multiplier: DecimalValue::parse(&self.sale_multiplier)?,
        })
    }
}

pub struct PricingPlanRow {
    pub id: i64,
    pub tenant_id: i64,
    pub organization_id: i64,
    pub plan_code: String,
    pub base_price_side_code: String,
    pub default_multiplier: String,
    pub default_markup_amount: String,
    pub currency: String,
    pub rounding_mode: String,
    pub minimum_charge_amount: String,
    pub fallback_policy: String,
}

impl PricingPlanRow {
    pub fn try_into_domain(self) -> DomainResult<PricingPlan> {
        Ok(PricingPlan {
            id: self.id,
            tenant_id: self.tenant_id,
            organization_id: self.organization_id,
            plan_code: self.plan_code,
            base_price_side: parse_price_side(&self.base_price_side_code)?,
            default_multiplier: DecimalValue::parse(&self.default_multiplier)?,
            default_markup_amount: money_from_decimal(
                self.currency.clone(),
                self.default_markup_amount,
            )?,
            rounding_mode: self.rounding_mode,
            minimum_charge_amount: money_from_decimal(self.currency, self.minimum_charge_amount)?,
            fail_closed: self.fallback_policy == "fail_closed",
        })
    }
}

#[derive(Clone)]
pub struct PricingRuleRow {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub value: PricingRule,
}

#[derive(Clone)]
pub struct AccountRateCardRow {
    pub value: AccountRateCard,
}

/// One per-resource price an account group defines (
/// cloudrouter_group_resource_price). Scoped by tenant and organization so
/// the loader can filter the whole layer in one pass.
#[derive(Clone)]
pub struct GroupResourcePriceRow {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub value: GroupResourcePrice,
}

#[derive(Clone)]
pub struct ModelPriceRow {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub catalog_key: String,
    pub model: String,
    pub region_code: String,
    pub price_side_code: String,
    pub billing_meter_code: String,
    pub unit_size: String,
    pub unit_price: String,
    pub currency: String,
    pub supplier_code: Option<String>,
    pub account_id: Option<i64>,
    pub pricing_plan_code: Option<String>,
    pub rate_metadata: Option<PricingRateMetadata>,
}

/// A persisted default billing region for a model (`catalog_key`) within a
/// tenant/organization scope. Consumed by the billing engine to select the
/// invoice region when an account carries no explicit region.
#[derive(Clone)]
pub struct PricingDefaultRegionRow {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub catalog_key: String,
    pub default_region_code: String,
}

impl ModelPriceRow {
    pub fn try_into_domain(self) -> DomainResult<ModelPrice> {
        ensure_base_catalog_key(
            &self.catalog_key,
            "pricing_rate.catalog_key must use vendor/model identity",
        )?;
        let billing_meter = BillingMeter::from_code(&self.billing_meter_code);
        let unit_size = normalized_unit_size(&billing_meter, DecimalValue::parse(&self.unit_size)?);
        Ok(ModelPrice {
            catalog_key: self.catalog_key,
            model: self.model,
            region_code: normalized_region_code(self.region_code),
            price_side: parse_price_side(&self.price_side_code)?,
            billing_meter,
            unit_size,
            unit_price: money_from_decimal(self.currency, self.unit_price)?,
            supplier_code: self.supplier_code,
            account_id: self.account_id,
            pricing_plan_code: self.pricing_plan_code,
            rate_metadata: self.rate_metadata,
        })
    }
}

/// Token-based billing meters are priced per million tokens. A persisted
/// `unit_size` that is missing, zero, or collapsed to one (the legacy
/// per-token default) would divide the rate by 1 instead of 1_000_000 and
/// over-charge the customer ~1M×. Normalize so the rating computation
/// `unit_price × rated_quantity / unit_size` matches the per-million contract.
fn normalized_unit_size(meter: &BillingMeter, unit_size: DecimalValue) -> DecimalValue {
    if is_token_meter(meter) && unit_size <= DecimalValue::ONE {
        DecimalValue::parse("1000000").expect("per-million token unit size is valid")
    } else {
        unit_size
    }
}

fn normalized_region_code(value: String) -> String {
    let value = value.trim();
    if value.is_empty() {
        "global".to_owned()
    } else {
        value.to_owned()
    }
}

fn parse_string_array(value: &str, field_name: &str) -> DomainResult<Vec<String>> {
    serde_json::from_str(value).map_err(|error| {
        DomainError::new(format!(
            "invalid {field_name} json array from database row: {error}"
        ))
    })
}

fn parse_json_value(value: &str, field_name: &str) -> DomainResult<serde_json::Value> {
    serde_json::from_str(value).map_err(|error| {
        DomainError::new(format!(
            "invalid {field_name} json value from database row: {error}"
        ))
    })
}

fn parse_provider_upstream_account_group_bindings(
    value: &str,
) -> DomainResult<Vec<UpstreamAccountGroupBinding>> {
    let value = parse_json_value(value, "route candidate group bindings")?;
    let serde_json::Value::Array(items) = value else {
        return Err(DomainError::new(
            "route candidate group bindings must be a json array",
        ));
    };

    items
        .into_iter()
        .enumerate()
        .map(|(index, value)| parse_upstream_account_route_group_binding(value, index))
        .collect()
}

fn parse_upstream_account_route_group_binding(
    value: serde_json::Value,
    index: usize,
) -> DomainResult<UpstreamAccountGroupBinding> {
    let serde_json::Value::Object(object) = value else {
        return Err(DomainError::new(format!(
            "route candidate group bindings[{index}] must be a json object"
        )));
    };
    let account_group_id = object
        .get("accountGroupId")
        .and_then(serde_json::Value::as_i64)
        .ok_or_else(|| {
            DomainError::new(format!(
                "route candidate group bindings[{index}] must contain integer accountGroupId"
            ))
        })?;
    if account_group_id <= 0 {
        return Err(DomainError::new(format!(
            "route candidate group bindings[{index}].accountGroupId must be positive"
        )));
    }
    let priority = object
        .get("priority")
        .and_then(serde_json::Value::as_i64)
        .map(i32::try_from)
        .transpose()
        .map_err(|error| {
            DomainError::new(format!(
                "route candidate group bindings[{index}].priority is invalid: {error}"
            ))
        })?
        .unwrap_or(100);
    let weight = object
        .get("weight")
        .and_then(serde_json::Value::as_i64)
        .map(i32::try_from)
        .transpose()
        .map_err(|error| {
            DomainError::new(format!(
                "route candidate group bindings[{index}].weight is invalid: {error}"
            ))
        })?
        .unwrap_or(100);
    let api_scope = parse_binding_string_array(&object, "apiScope", "api_scope", index)?;
    let capabilities = parse_binding_string_array(&object, "capabilities", "capabilities", index)?;
    let resource_entitlements = parse_binding_entitlements(
        &object,
        "resourceEntitlements",
        "resource_entitlements",
        index,
    )?;
    let effective_resource_entitlements = parse_binding_entitlements(
        &object,
        "effectiveResourceEntitlements",
        "effective_resource_entitlements",
        index,
    )?;
    let mut binding = UpstreamAccountGroupBinding::new_resource_scoped(
        account_group_id,
        priority,
        weight,
        api_scope,
        capabilities,
    );
    if let Some(resource_entitlements) = resource_entitlements {
        binding = binding.with_resource_entitlements(resource_entitlements);
    }
    if let Some(effective_resource_entitlements) = effective_resource_entitlements {
        binding = binding.with_effective_resource_entitlements(effective_resource_entitlements);
    }
    Ok(binding)
}

fn parse_binding_entitlements(
    object: &serde_json::Map<String, serde_json::Value>,
    field_camel_key: &str,
    field_snake_key: &str,
    binding_index: usize,
) -> DomainResult<Option<Vec<UpstreamResourceEntitlement>>> {
    let Some(value) = object
        .get(field_camel_key)
        .or_else(|| object.get(field_snake_key))
    else {
        return Ok(None);
    };
    // JSON null means the account has no explicit resource bindings (the
    // snapshot emits null instead of an empty array so accounts without
    // bindings stay unrestricted, matching "accounts without bindings stay
    // unrestricted" in the 0015 migration).
    if value.is_null() {
        return Ok(None);
    }
    let serde_json::Value::Array(items) = value else {
        return Err(DomainError::new(format!(
            "route candidate group bindings[{binding_index}].{field_camel_key} must be a json array"
        )));
    };

    items
        .iter()
        .enumerate()
        .map(|(resource_index, value)| {
            let serde_json::Value::Object(resource) = value else {
                return Err(DomainError::new(format!(
                    "route candidate group bindings[{binding_index}].{field_camel_key}[{resource_index}] must be a json object"
                )));
            };
            let required_text = |camel_key: &str, snake_key: &str| {
                resource
                    .get(camel_key)
                    .or_else(|| resource.get(snake_key))
                    .and_then(serde_json::Value::as_str)
                    .map(str::trim)
                    .filter(|value| !value.is_empty())
                    .map(str::to_owned)
                    .ok_or_else(|| {
                        DomainError::new(format!(
                            "route candidate group bindings[{binding_index}].{field_camel_key}[{resource_index}].{camel_key} is required"
                        ))
                    })
            };
            let optional_text = |camel_key: &str, snake_key: &str| {
                resource
                    .get(camel_key)
                    .or_else(|| resource.get(snake_key))
                    .and_then(serde_json::Value::as_str)
                    .map(str::trim)
                    .filter(|value| !value.is_empty())
                    .map(str::to_owned)
            };
            let mut entitlement = UpstreamResourceEntitlement::new(
                required_text("resourceCode", "resource_code")?,
                required_text("resourceType", "resource_type")?,
            );
            entitlement.route_kind = optional_text("routeKind", "route_kind");
            entitlement.vendor_code = optional_text("vendorCode", "vendor_code");
            entitlement.modality_code = optional_text("modalityCode", "modality_code");
            entitlement.api_code = optional_text("apiCode", "api_code");
            entitlement.catalog_key = optional_text("catalogKey", "catalog_key");
            entitlement.model = optional_text("model", "model");
            entitlement.provider_native_model =
                optional_text("providerNativeModel", "provider_native_model");
            Ok(entitlement)
        })
        .collect::<DomainResult<Vec<_>>>()
        .map(Some)
}

fn parse_binding_string_array(
    object: &serde_json::Map<String, serde_json::Value>,
    camel_key: &str,
    snake_key: &str,
    index: usize,
) -> DomainResult<Vec<String>> {
    let Some(value) = object.get(camel_key).or_else(|| object.get(snake_key)) else {
        return Ok(Vec::new());
    };
    if value.is_null() {
        return Ok(Vec::new());
    }
    let serde_json::Value::Array(items) = value else {
        return Err(DomainError::new(format!(
            "route candidate group bindings[{index}].{camel_key} must be a json array"
        )));
    };
    let mut seen = std::collections::BTreeSet::new();
    let mut normalized = Vec::new();
    for item in items {
        let Some(value) = item.as_str() else {
            return Err(DomainError::new(format!(
                "route candidate group bindings[{index}].{camel_key} must contain only strings"
            )));
        };
        let value = value.trim();
        if value.is_empty() {
            continue;
        }
        if seen.insert(value.to_owned()) {
            normalized.push(value.to_owned());
        }
    }
    Ok(normalized)
}

fn parse_price_side(value: &str) -> DomainResult<PriceSide> {
    match value {
        "official_reference" => Ok(PriceSide::OfficialReference),
        "upstream_cost" => Ok(PriceSide::UpstreamCost),
        "customer_charge" => Ok(PriceSide::CustomerCharge),
        "internal_transfer" => Ok(PriceSide::InternalTransfer),
        _ => Err(DomainError::new(format!(
            "unknown price side code: {value}"
        ))),
    }
}

fn money_from_decimal(currency: String, value: String) -> DomainResult<Money> {
    Ok(Money {
        currency,
        unit_price: DecimalValue::parse(&value)?,
    })
}

fn parse_optional_decimal(value: Option<String>) -> DomainResult<Option<DecimalValue>> {
    value
        .filter(|value| !value.trim().is_empty())
        .map(|value| DecimalValue::parse(&value))
        .transpose()
}

#[cfg(test)]
mod price_row_unit_size_tests {
    use super::{is_token_meter, normalized_unit_size};
    use crate::domain::{BillingMeter, DecimalValue};

    fn decimal(value: &str) -> DecimalValue {
        DecimalValue::parse(value).expect("valid decimal")
    }

    #[test]
    fn token_meter_normalizes_unit_size_one_to_per_million() {
        for meter in [
            BillingMeter::LlmInputToken,
            BillingMeter::LlmOutputToken,
            BillingMeter::LlmCacheReadToken,
            BillingMeter::EmbeddingInputToken,
        ] {
            assert_eq!(
                decimal("1000000"),
                normalized_unit_size(&meter, decimal("1"))
            );
            assert_eq!(
                decimal("1000000"),
                normalized_unit_size(&meter, DecimalValue::ZERO)
            );
        }
    }

    #[test]
    fn token_meter_preserves_an_explicit_positive_unit_size() {
        let meter = BillingMeter::LlmInputToken;
        assert_eq!(
            decimal("500000"),
            normalized_unit_size(&meter, decimal("500000"))
        );
        assert_eq!(
            decimal("1000000"),
            normalized_unit_size(&meter, decimal("1000000"))
        );
    }

    #[test]
    fn non_token_meter_keeps_its_unit_size_unchanged() {
        let meter = BillingMeter::ApiRequest;
        assert_eq!(
            DecimalValue::ONE,
            normalized_unit_size(&meter, DecimalValue::ONE)
        );
        assert_eq!(
            decimal("1000000"),
            normalized_unit_size(&meter, decimal("1000000"))
        );
    }

    #[test]
    fn token_meter_classification_covers_all_token_meters() {
        for meter in [
            BillingMeter::LlmInputToken,
            BillingMeter::LlmOutputToken,
            BillingMeter::LlmReasoningToken,
            BillingMeter::LlmCacheWriteToken,
            BillingMeter::LlmCacheReadToken,
            BillingMeter::EmbeddingInputToken,
            BillingMeter::AudioInputToken,
            BillingMeter::AudioOutputToken,
            BillingMeter::ImageInputToken,
            BillingMeter::ImageOutputToken,
            BillingMeter::VideoInputToken,
            BillingMeter::VideoOutputToken,
        ] {
            assert!(is_token_meter(&meter), "{meter:?} must be a token meter");
        }
        assert!(!is_token_meter(&BillingMeter::ApiRequest));
        assert!(!is_token_meter(&BillingMeter::ImageResult));
    }
}
