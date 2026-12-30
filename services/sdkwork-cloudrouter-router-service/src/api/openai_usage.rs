use std::sync::Arc;
use std::sync::OnceLock;

use axum::http::StatusCode;
use serde_json::Value;

use crate::api::openai_invocation::{
    OpenAiInvocationContext, OpenAiInvocationEndpoint, OpenAiInvocationFault,
    OpenAiInvocationPluginError, OpenAiInvocationRelayOutcome,
};
use crate::api::openai_runtime::ResolvedOpenAiUpstreamRoute;
use crate::application::{
    AuthenticatedApiKeyContext, GatewayPricingDecision, PriceResolution, PriceService,
};
use crate::domain::{
    provider_native_model_id, BillingMeter, BillingOwnerKind, DecimalValue, DomainError,
    DomainResult, ResourceDefinition,
};
use crate::ports::{
    now_epoch_millis, GatewayRequestTraceCommand, GatewayUsageAttribution,
    GatewayUsageAttributionStatus, GatewayUsageQuantity, GatewayUsageRecordCommand,
    GatewayUsageRecorder, PricingCatalog, PricingDefaultRegionProvider,
};

const MODALITY_TEXT: i64 = 1;
const MODALITY_EMBEDDING: i64 = 6;
const USAGE_TYPE_INPUT: i64 = 1;
const USAGE_TYPE_OUTPUT: i64 = 2;
const USAGE_TYPE_CACHE_READ: i64 = 3;
const MAX_TRACE_ERROR_MESSAGE_LEN: usize = 1024;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct OpenAiUsageBillingProfile {
    input_meter: BillingMeter,
    output_meter: Option<BillingMeter>,
    cache_read_meter: Option<BillingMeter>,
    modality: i64,
}

impl OpenAiUsageBillingProfile {
    fn chat() -> Self {
        Self {
            input_meter: BillingMeter::LlmInputToken,
            output_meter: Some(BillingMeter::LlmOutputToken),
            cache_read_meter: Some(BillingMeter::LlmCacheReadToken),
            modality: MODALITY_TEXT,
        }
    }

    fn responses() -> Self {
        Self::chat()
    }

    fn embeddings() -> Self {
        Self {
            input_meter: BillingMeter::EmbeddingInputToken,
            output_meter: None,
            cache_read_meter: None,
            modality: MODALITY_EMBEDDING,
        }
    }

    fn for_endpoint(endpoint: OpenAiInvocationEndpoint) -> Self {
        match endpoint {
            OpenAiInvocationEndpoint::ChatCompletions => Self::chat(),
            OpenAiInvocationEndpoint::Responses => Self::responses(),
            OpenAiInvocationEndpoint::Embeddings => Self::embeddings(),
        }
    }
}

pub struct OpenAiUsageRecorder<C> {
    catalog: Arc<C>,
    usage_recorder: Arc<dyn GatewayUsageRecorder + Send + Sync>,
}

impl<C> OpenAiUsageRecorder<C> {
    pub fn new(
        catalog: Arc<C>,
        usage_recorder: Arc<dyn GatewayUsageRecorder + Send + Sync>,
    ) -> Self {
        Self {
            catalog,
            usage_recorder,
        }
    }
}

impl<C> OpenAiUsageRecorder<C>
where
    C: PricingCatalog + PricingDefaultRegionProvider + Send + Sync + 'static,
{
    /// Preflight: resolves every billing quote for this route exactly once,
    /// before any upstream traffic is dispatched. The returned builder is the
    /// single source of prices for the whole invocation — the usage recording
    /// phase must only read it and never re-resolve, so the price used for
    /// billing is exactly the price validated before upstream tokens were
    /// consumed. Fails closed when pricing cannot be loaded or validated.
    pub(crate) fn prepare_usage_command_builder(
        &self,
        context: &OpenAiInvocationContext,
        route: &ResolvedOpenAiUpstreamRoute,
        streaming: bool,
    ) -> DomainResult<GatewayUsageRecordCommandBuilder> {
        let builder = build_usage_record_command_builder(
            self.catalog.as_ref(),
            context,
            &context.api_key_context,
            route,
            0,
            streaming,
            OpenAiUsageBillingProfile::for_endpoint(context.endpoint),
        )?;
        validate_prebuilt_quotes(&builder)?;
        Ok(builder)
    }

    pub(crate) async fn record_after_relay(
        &self,
        context: &OpenAiInvocationContext,
        outcome: &OpenAiInvocationRelayOutcome,
        prebuilt: GatewayUsageRecordCommandBuilder,
    ) -> Result<(), OpenAiInvocationPluginError> {
        if context.stream || !(200..=299).contains(&outcome.status_code) {
            return Ok(());
        }
        let body = outcome.response_body.as_ref().ok_or_else(|| {
            provider_usage_missing_error(
                context.endpoint,
                format!(
                    "provider {} response body is missing for usage recording",
                    endpoint_label(context.endpoint)
                ),
            )
        })?;
        if body.get("usage").filter(|usage| !usage.is_null()).is_none() {
            return Err(provider_usage_missing_error(
                context.endpoint,
                format!(
                    "provider {} response is missing usage",
                    endpoint_label(context.endpoint)
                ),
            ));
        }
        let usage =
            usage_from_response(context.endpoint, body).map_err(provider_usage_record_error)?;
        // The recorded prices come exclusively from the preflight builder that
        // was resolved and validated before the upstream relay. Re-resolving
        // here would race catalog changes and could silently bill zero.
        let mut commands = prebuilt
            .with_http_status(outcome.status_code)
            .build(usage)
            .map_err(provider_usage_record_error)?;
        for command in &mut commands {
            command.latency_ms = outcome.latency_ms;
        }
        self.usage_recorder
            .record_gateway_usage_batch(commands)
            .await
            .map_err(provider_usage_record_error)?;
        Ok(())
    }

    pub(crate) async fn record_after_success(
        &self,
        context: &OpenAiInvocationContext,
        outcome: &OpenAiInvocationRelayOutcome,
        prebuilt: Option<GatewayUsageRecordCommandBuilder>,
    ) -> Result<(), OpenAiInvocationFault> {
        let prebuilt = prebuilt.ok_or_else(|| {
            OpenAiInvocationFault::usage_recording(
                "usage pricing was not preloaded before the relay; refusing to record usage without preflight quotes"
                    .to_owned(),
            )
        })?;
        self.record_after_relay(context, outcome, prebuilt)
            .await
            .map_err(|error| {
                if error.code == "provider_usage_missing" {
                    OpenAiInvocationFault::provider_usage_missing(error.message)
                } else {
                    OpenAiInvocationFault::usage_recording(error.message)
                }
            })
    }
}

#[derive(Debug, Clone)]
pub(crate) struct GatewayUsageRecordCommandBuilder {
    request_id: String,
    trace_id: Option<String>,
    tenant_id: i64,
    organization_id: i64,
    usage_attribution: GatewayUsageAttribution,
    user_id: i64,
    billing_owner: BillingOwnerKind,
    billing_owner_name: Option<String>,
    api_key_id: i64,
    api_key_name_snapshot: String,
    account_group_id: i64,
    upstream_account_group_snapshot: String,
    catalog_key: String,
    requested_model: String,
    requested_model_catalog_key: String,
    supplier_code: String,
    account_id: i64,
    provider_model: String,
    provider_native_model: String,
    region_code: String,
    request_path: String,
    http_method: String,
    user_agent: Option<String>,
    client_ip: Option<String>,
    http_status: u16,
    streaming: bool,
    latency_ms: Option<i64>,
    ttft_ms: Option<i64>,
    provider_error_code: Option<String>,
    error_type: Option<String>,
    error_message_masked: Option<String>,
    modality: i64,
    input_quote: PriceResolution,
    output_quote: Option<PriceResolution>,
    cache_read_quote: Option<PriceResolution>,
    /// The account billing policy explicitly classified this subject as BYOK.
    /// Usage is still recorded as evidence, but the customer charge and the
    /// Token Bank debit must be zero.
    billing_waived: bool,
}

impl GatewayUsageRecordCommandBuilder {
    pub(crate) fn build(
        &self,
        usage: OpenAiTokenUsage,
    ) -> DomainResult<Vec<GatewayUsageRecordCommand>> {
        // 目录里没有缓存读费率时，缓存命中部分**并入输入**按输入价结算。
        // 按 `prompt - cached` 计费会把命中部分永久留成 0 元——上游对缓存命中
        // 仍然收费（OpenAI 约 0.25–0.5×、Anthropic 约 0.1×），长上下文场景下
        // 命中常占 prompt 的 50%–95%，等于整条请求按输入价的零头收费。
        // 上限是 1× 输入价（目录补数据后自动回到真实缓存价），下限不能是 0。
        let cache_read_priced = self
            .cache_read_quote
            .as_ref()
            .is_some_and(|quote| quote.resolved_price.is_some());
        let input_tokens =
            input_tokens_for_billing(usage.prompt_tokens, usage.cached_tokens, cache_read_priced)?;
        let mut commands = Vec::with_capacity(3);
        commands.push(self.build_line(
            &self.input_quote,
            input_tokens,
            USAGE_TYPE_INPUT,
            input_tokens,
            0,
            0,
            true,
        )?);
        if let Some(output_quote) = self.output_quote.as_ref() {
            commands.push(self.build_line(
                output_quote,
                usage.completion_tokens,
                USAGE_TYPE_OUTPUT,
                0,
                usage.completion_tokens,
                0,
                false,
            )?);
        }
        if let Some(cache_read_quote) = self.cache_read_quote.as_ref() {
            commands.push(self.build_line(
                cache_read_quote,
                usage.cached_tokens,
                USAGE_TYPE_CACHE_READ,
                0,
                0,
                usage.cached_tokens,
                false,
            )?);
        }
        Ok(commands)
    }

    #[allow(clippy::too_many_arguments)]
    fn build_line(
        &self,
        quoted_resolution: &PriceResolution,
        measured_quantity: i64,
        usage_type: i64,
        prompt_tokens: i64,
        completion_tokens: i64,
        cached_tokens: i64,
        owns_request_count: bool,
    ) -> DomainResult<GatewayUsageRecordCommand> {
        let resolution = rate_price_resolution(quoted_resolution, measured_quantity)?;
        let pricing = GatewayPricingDecision::from_resolution(&resolution)?;
        let quantity = GatewayUsageQuantity::tokens(measured_quantity)?;
        let zero = "0.000000000000".to_owned();
        let (base_input_unit_price, base_output_unit_price, cache_read_unit_price) =
            match usage_type {
                USAGE_TYPE_OUTPUT => (zero.clone(), pricing.base_unit_price.clone(), zero.clone()),
                USAGE_TYPE_CACHE_READ => {
                    (zero.clone(), zero.clone(), pricing.base_unit_price.clone())
                }
                _ => (pricing.base_unit_price.clone(), zero.clone(), zero),
            };
        let mut command = GatewayUsageRecordCommand {
            request_id: self.request_id.clone(),
            trace_id: self.trace_id.clone(),
            tenant_id: self.tenant_id,
            organization_id: self.organization_id,
            usage_attribution: self.usage_attribution.clone(),
            user_id: self.user_id,
            billing_owner: self.billing_owner,
            billing_owner_name: self.billing_owner_name.clone(),
            api_key_id: self.api_key_id,
            api_key_name_snapshot: self.api_key_name_snapshot.clone(),
            account_group_id: self.account_group_id,
            upstream_account_group_snapshot: self.upstream_account_group_snapshot.clone(),
            catalog_key: self.catalog_key.clone(),
            requested_model: self.requested_model.clone(),
            requested_model_catalog_key: self.requested_model_catalog_key.clone(),
            supplier_code: self.supplier_code.clone(),
            account_id: self.account_id,
            provider_model: self.provider_model.clone(),
            provider_native_model: self.provider_native_model.clone(),
            region_code: self.region_code.clone(),
            request_path: self.request_path.clone(),
            http_method: self.http_method.clone(),
            user_agent: self.user_agent.clone(),
            client_ip: self.client_ip.clone(),
            http_status: self.http_status,
            streaming: self.streaming,
            modality: self.modality,
            usage_type,
            billing_meter_code: resolution.audit_snapshot.resource.meter.code().to_owned(),
            unit_size: pricing.unit_size,
            billable_quantity: quantity.billable_quantity.clone(),
            rated_quantity: pricing.rated_quantity,
            prompt_tokens,
            completion_tokens,
            cached_tokens,
            total_tokens: measured_quantity,
            request_count: if owns_request_count { 1 } else { 0 },
            result_count: quantity.result_count,
            item_count: quantity.item_count,
            character_count: quantity.character_count,
            image_count: quantity.image_count,
            audio_seconds: quantity.audio_seconds,
            video_seconds: quantity.video_seconds,
            latency_ms: self.latency_ms,
            ttft_ms: self.ttft_ms,
            provider_error_code: self.provider_error_code.clone(),
            error_type: self.error_type.clone(),
            error_message_masked: self.error_message_masked.clone(),
            decision_status: pricing.decision_status,
            billability: pricing.billability,
            reason_code: pricing.reason_code,
            strategy_code: pricing.strategy_code,
            base_input_unit_price,
            base_output_unit_price,
            cache_read_unit_price,
            rate_multiplier: pricing.rate_multiplier,
            reference_multiplier: pricing.reference_multiplier,
            official_reference_amount: pricing.official_reference_amount,
            customer_charge_amount: pricing.customer_charge_amount,
            upstream_cost_amount: pricing.upstream_cost_amount,
            currency: pricing.currency,
            debit_points: None,
            pricing_plan_code: pricing.pricing_plan_code,
            billing_components: pricing.billing_components,
            pricing_snapshot: openai_pricing_snapshot(self, &resolution),
            pricing_layer: pricing.pricing_layer,
            official_rate: pricing.official_rate,
        };
        if self.billing_waived {
            command.customer_charge_amount = "0.000000000000".to_owned();
            command.debit_points = Some(0);
        }
        Ok(command)
    }

    pub(crate) fn trace_command(&self) -> GatewayRequestTraceCommand {
        GatewayRequestTraceCommand {
            request_id: self.request_id.clone(),
            trace_id: self.trace_id.clone(),
            tenant_id: self.tenant_id,
            organization_id: self.organization_id,
            usage_attribution: self.usage_attribution.clone(),
            user_id: self.user_id,
            api_key_id: self.api_key_id,
            api_key_name_snapshot: self.api_key_name_snapshot.clone(),
            account_group_id: self.account_group_id,
            upstream_account_group_snapshot: self.upstream_account_group_snapshot.clone(),
            catalog_key: self.catalog_key.clone(),
            requested_model: self.requested_model.clone(),
            requested_model_catalog_key: self.requested_model_catalog_key.clone(),
            supplier_code: self.supplier_code.clone(),
            account_id: self.account_id,
            provider_model: self.provider_model.clone(),
            provider_native_model: self.provider_native_model.clone(),
            region_code: self.region_code.clone(),
            request_path: self.request_path.clone(),
            http_method: self.http_method.clone(),
            user_agent: self.user_agent.clone(),
            client_ip: self.client_ip.clone(),
            http_status: Some(self.http_status),
            streaming: self.streaming,
            prompt_tokens: 0,
            completion_tokens: 0,
            cached_tokens: 0,
            total_tokens: 0,
            latency_ms: self.latency_ms,
            ttft_ms: self.ttft_ms,
            provider_error_code: self.provider_error_code.clone(),
            error_type: self.error_type.clone(),
            error_message_masked: self.error_message_masked.clone(),
            billing_owner: self.billing_owner,
            billing_owner_name: self.billing_owner_name.clone(),
        }
    }

    pub(crate) fn with_http_status(mut self, http_status: u16) -> Self {
        self.http_status = http_status;
        self
    }

    pub(crate) fn with_latency_ms(mut self, latency_ms: Option<i64>) -> Self {
        self.latency_ms = latency_ms.map(|value| value.max(0));
        self
    }

    pub(crate) fn with_error(
        mut self,
        provider_error_code: Option<String>,
        error_type: Option<String>,
        error_message_masked: Option<String>,
    ) -> Self {
        self.provider_error_code = provider_error_code;
        self.error_type = error_type;
        self.error_message_masked = error_message_masked;
        self
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub(crate) struct OpenAiTokenUsage {
    pub(crate) prompt_tokens: i64,
    pub(crate) completion_tokens: i64,
    pub(crate) cached_tokens: i64,
    pub(crate) total_tokens: i64,
}

pub(crate) fn usage_from_response(
    endpoint: OpenAiInvocationEndpoint,
    body: &Value,
) -> DomainResult<OpenAiTokenUsage> {
    match endpoint {
        OpenAiInvocationEndpoint::ChatCompletions => chat_usage_from_response(body),
        OpenAiInvocationEndpoint::Responses => responses_usage_from_response(body),
        OpenAiInvocationEndpoint::Embeddings => embeddings_usage_from_response(body),
    }
}

pub(crate) fn chat_usage_from_response(body: &Value) -> DomainResult<OpenAiTokenUsage> {
    let usage = body
        .get("usage")
        .ok_or_else(|| DomainError::new("provider chat completion response is missing usage"))?;
    usage_from_fields(
        usage,
        "prompt_tokens",
        "completion_tokens",
        "prompt_tokens_details",
    )
}

pub(crate) fn chat_usage_from_stream_event(body: &Value) -> DomainResult<Option<OpenAiTokenUsage>> {
    let Some(usage) = body.get("usage") else {
        return Ok(None);
    };
    if usage.is_null() {
        return Ok(None);
    }
    usage_from_fields(
        usage,
        "prompt_tokens",
        "completion_tokens",
        "prompt_tokens_details",
    )
    .map(Some)
}

/// Extracts token usage from an OpenAI Responses API SSE event.
///
/// The standard upstream reports usage only on the terminal
/// `response.completed` event, nested as `response.usage`. Some aggregating
/// suppliers instead emit a top-level `usage` field on that event, so both
/// locations are checked; earlier events without usage yield `Ok(None)`.
pub(crate) fn responses_usage_from_stream_event(
    body: &Value,
) -> DomainResult<Option<OpenAiTokenUsage>> {
    let usage = body
        .get("response")
        .and_then(|response| response.get("usage"))
        .or_else(|| body.get("usage"));
    let Some(usage) = usage else {
        return Ok(None);
    };
    if usage.is_null() {
        return Ok(None);
    }
    usage_from_fields(
        usage,
        "input_tokens",
        "output_tokens",
        "input_tokens_details",
    )
    .map(Some)
}

fn responses_usage_from_response(body: &Value) -> DomainResult<OpenAiTokenUsage> {
    let usage = body
        .get("usage")
        .ok_or_else(|| DomainError::new("provider response is missing usage"))?;
    usage_from_fields(
        usage,
        "input_tokens",
        "output_tokens",
        "input_tokens_details",
    )
}

fn embeddings_usage_from_response(body: &Value) -> DomainResult<OpenAiTokenUsage> {
    let usage = body
        .get("usage")
        .ok_or_else(|| DomainError::new("provider embedding response is missing usage"))?;
    let prompt_tokens = required_integer_field(usage, "prompt_tokens")?;
    let total_tokens = required_integer_field(usage, "total_tokens")?;
    Ok(OpenAiTokenUsage {
        prompt_tokens,
        completion_tokens: 0,
        cached_tokens: 0,
        total_tokens,
    })
}

fn usage_from_fields(
    usage: &Value,
    input_field: &str,
    output_field: &str,
    input_details_field: &str,
) -> DomainResult<OpenAiTokenUsage> {
    let prompt_tokens = required_integer_field(usage, input_field)?;
    let completion_tokens = required_integer_field(usage, output_field)?;
    let cached_tokens = usage
        .get(input_details_field)
        .map(|details| optional_integer_field(details, "cached_tokens"))
        .transpose()?
        .unwrap_or(0);
    let total_tokens = required_integer_field(usage, "total_tokens")?;

    // Providers disagree on whether `prompt_tokens` includes cache-hit tokens.
    // Standard OpenAI semantics: prompt_tokens covers hits + misses, so the
    // billable (miss) input is `prompt_tokens - cached_tokens`. Some upstreams
    // (observed with aggregating suppliers) report `prompt_tokens` as the
    // miss-only count and put the cache hits solely into
    // `prompt_tokens_details.cached_tokens`; `cached_tokens > prompt_tokens`
    // is impossible under the inclusive semantics, so it identifies the
    // miss-only reporting unambiguously. Normalizing here keeps the billable
    // input non-negative for every downstream consumer — without it,
    // `billable_input_tokens` underflows and the whole usage fact is dropped,
    // silently billing zero for every cache-hit request.
    let prompt_tokens = if cached_tokens > prompt_tokens {
        prompt_tokens + cached_tokens
    } else {
        prompt_tokens
    };

    Ok(OpenAiTokenUsage {
        prompt_tokens,
        completion_tokens,
        cached_tokens,
        total_tokens,
    })
}

fn required_integer_field(value: &Value, field: &str) -> DomainResult<i64> {
    let integer = value
        .get(field)
        .and_then(Value::as_i64)
        .ok_or_else(|| DomainError::new(format!("provider usage.{field} is required")))?;
    non_negative_integer(field, integer)
}

fn optional_integer_field(value: &Value, field: &str) -> DomainResult<i64> {
    let Some(integer) = value.get(field).and_then(Value::as_i64) else {
        return Ok(0);
    };
    non_negative_integer(field, integer)
}

fn non_negative_integer(field: &str, integer: i64) -> DomainResult<i64> {
    if integer < 0 {
        return Err(DomainError::new(format!(
            "provider usage.{field} must be non-negative"
        )));
    }
    Ok(integer)
}

/// Fails closed when any required quote resolved without a concrete rate
/// (`unrated`). Recording such a fact would persist zero amounts — the exact
/// failure mode that silently dropped billing — so the request is rejected
/// before the upstream relay instead of being billed at zero afterwards.
fn validate_prebuilt_quotes(builder: &GatewayUsageRecordCommandBuilder) -> DomainResult<()> {
    let mut quotes: Vec<(&str, &PriceResolution)> = Vec::new();
    quotes.push(("input", &builder.input_quote));
    if let Some(output_quote) = builder.output_quote.as_ref() {
        quotes.push(("output", output_quote));
    }
    if let Some(cache_read_quote) = builder.cache_read_quote.as_ref() {
        quotes.push(("cache_read", cache_read_quote));
    }
    for (label, quote) in quotes {
        if quote.resolved_price.is_none() {
            return Err(DomainError::new(format!(
                "pricing catalog has no resolved {} rate for {} in region {} (supplier {}, account {}); refusing to relay unbilled traffic",
                label,
                builder.catalog_key,
                builder.region_code,
                builder.supplier_code,
                builder.account_id,
            )));
        }
    }
    Ok(())
}

pub(crate) fn build_request_trace_command(
    invocation_context: &OpenAiInvocationContext,
    route: Option<&ResolvedOpenAiUpstreamRoute>,
    http_status: Option<u16>,
    latency_ms: Option<i64>,
    provider_error_code: Option<String>,
    error_type: Option<String>,
    error_message: Option<String>,
) -> GatewayRequestTraceCommand {
    let context = &invocation_context.api_key_context;
    // usage 归因 organization_id = 计费主体组织（与钱包扣费一致）。
    let attribution_organization_id = match invocation_context.billing.kind {
        BillingOwnerKind::Organization => invocation_context.billing.organization_id,
        BillingOwnerKind::Personal => context.organization_id,
    };
    let requested_model_catalog_key = route
        .map(|route| route.catalog_key.clone())
        .unwrap_or_else(|| invocation_context.requested_model.clone());
    let provider_native_model = route
        .map(|route| provider_native_model_id(&route.provider_model))
        .unwrap_or_else(|| provider_native_model_id(&invocation_context.requested_model));
    GatewayRequestTraceCommand {
        request_id: invocation_context.request_id.clone(),
        trace_id: invocation_context.trace_id.clone(),
        tenant_id: context.tenant_id,
        organization_id: attribution_organization_id,
        usage_attribution: openai_usage_attribution(
            invocation_context,
            context.organization_id,
            attribution_organization_id,
            now_epoch_millis() as i64,
        ),
        user_id: context.user_id,
        billing_owner: invocation_context.billing.kind,
        billing_owner_name: invocation_context
            .billing
            .organization_name_snapshot
            .clone(),
        api_key_id: context.api_key_id,
        api_key_name_snapshot: context.api_key_name_snapshot.clone(),
        // Attribute the trace to the account group that actually routed the
        // request, matching the usage fact attribution (`route.group_id`).
        // This keeps error traces and bills aligned for multi-group keys.
        account_group_id: route
            .map(|route| route.group_id)
            .unwrap_or(context.group_id),
        upstream_account_group_snapshot: route
            .map(|route| route.group_code.clone())
            .unwrap_or_else(|| context.group_code.clone()),
        catalog_key: requested_model_catalog_key.clone(),
        requested_model: invocation_context.requested_model.clone(),
        requested_model_catalog_key,
        supplier_code: route
            .map(|route| route.supplier_code.clone())
            .unwrap_or_default(),
        account_id: route.map(|route| route.account_id).unwrap_or_default(),
        provider_model: provider_native_model.clone(),
        provider_native_model,
        region_code: route
            .map(|route| route.region_code.clone())
            .unwrap_or_else(|| "global".to_owned()),
        request_path: invocation_context.request_path.clone(),
        http_method: invocation_context.http_method.clone(),
        user_agent: invocation_context.user_agent.clone(),
        client_ip: invocation_context.client_ip.clone(),
        http_status,
        streaming: invocation_context.stream,
        prompt_tokens: 0,
        completion_tokens: 0,
        cached_tokens: 0,
        total_tokens: 0,
        latency_ms: latency_ms.map(|value| value.max(0)),
        ttft_ms: None,
        provider_error_code: normalize_optional_trace_text(provider_error_code, 128),
        error_type: normalize_optional_trace_text(error_type, 128)
            .or_else(|| inferred_error_type(http_status)),
        error_message_masked: normalize_optional_trace_text(
            error_message,
            MAX_TRACE_ERROR_MESSAGE_LEN,
        ),
    }
}

fn openai_usage_attribution(
    invocation_context: &OpenAiInvocationContext,
    authorization_organization_id: i64,
    billing_organization_id: i64,
    resolved_at_epoch_millis: i64,
) -> GatewayUsageAttribution {
    let mut attribution =
        if let Some(mut attribution) = invocation_context.session_usage_attribution.clone() {
            attribution.authorization_organization_id = authorization_organization_id;
            attribution.billing_organization_id = billing_organization_id;
            // The session attribution is built from the verified IAM seat projection,
            // which carries no billing organization name. Fill the denormalized name
            // from the resolved billing subject so seat-attributed usage keeps the
            // same human-readable organization snapshot as API-key usage.
            if attribution.billing_organization_name_snapshot.is_none() {
                attribution.billing_organization_name_snapshot = invocation_context
                    .billing
                    .organization_name_snapshot
                    .clone();
            }
            if attribution.authorization_organization_name_snapshot.is_none()
                && authorization_organization_id == billing_organization_id
            {
                attribution.authorization_organization_name_snapshot = invocation_context
                    .billing
                    .organization_name_snapshot
                    .clone();
            }
            if attribution.status == GatewayUsageAttributionStatus::Resolved {
                attribution.resolved_at_epoch_millis = Some(resolved_at_epoch_millis);
            }
            attribution
        } else {
            let mut attribution = GatewayUsageAttribution::resolved(
                authorization_organization_id,
                billing_organization_id,
                resolved_at_epoch_millis,
            );
            attribution.billing_organization_name_snapshot = invocation_context
                .billing
                .organization_name_snapshot
                .clone();
            if authorization_organization_id == billing_organization_id {
                attribution.authorization_organization_name_snapshot = invocation_context
                    .billing
                    .organization_name_snapshot
                    .clone();
            }
            attribution
        };
    if let Some(admission) = invocation_context.billing.team_seat_admission.as_ref() {
        attribution.apply_membership_team_seat(admission);
    }
    attribution
}

pub(crate) async fn record_request_trace(
    usage_recorder: Option<&Arc<dyn GatewayUsageRecorder + Send + Sync>>,
    command: GatewayRequestTraceCommand,
) {
    let Some(usage_recorder) = usage_recorder else {
        return;
    };
    if let Err(error) = usage_recorder.record_gateway_trace(command).await {
        tracing::warn!(error = %error, "failed to record gateway request trace");
    }
}

pub(crate) fn provider_error_code_from_body(body: &Value, fallback: &str) -> String {
    body.get("error")
        .and_then(|error| error.get("code"))
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or(fallback)
        .to_owned()
}

pub(crate) fn provider_error_type_from_body(body: &Value, status_code: u16) -> String {
    body.get("error")
        .and_then(|error| error.get("type"))
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(ToOwned::to_owned)
        .or_else(|| inferred_error_type(Some(status_code)))
        .unwrap_or_else(|| "provider_error".to_owned())
}

pub(crate) fn provider_error_message_from_body(body: &Value, fallback: &str) -> String {
    body.get("error")
        .and_then(|error| error.get("message"))
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or(fallback)
        .to_owned()
}

pub(crate) fn build_usage_record_command_builder<C>(
    catalog: &C,
    invocation_context: &OpenAiInvocationContext,
    context: &AuthenticatedApiKeyContext,
    route: &ResolvedOpenAiUpstreamRoute,
    http_status: u16,
    streaming: bool,
    billing_profile: OpenAiUsageBillingProfile,
) -> DomainResult<GatewayUsageRecordCommandBuilder>
where
    C: PricingCatalog + PricingDefaultRegionProvider + Send + Sync,
{
    let price_service = PriceService::new();
    let occurred_at = chrono::Utc::now();
    let input_quote = resolve_openai_price(
        &price_service,
        catalog,
        invocation_context,
        context,
        route,
        billing_profile.input_meter.clone(),
        occurred_at,
    )?;
    let output_price = match billing_profile.output_meter.clone() {
        Some(output_meter) => Some(resolve_openai_price(
            &price_service,
            catalog,
            invocation_context,
            context,
            route,
            output_meter,
            occurred_at,
        )?),
        None => None,
    };
    let cache_read_price = match billing_profile.cache_read_meter.clone() {
        Some(cache_read_meter) => Some(resolve_openai_price(
            &price_service,
            catalog,
            invocation_context,
            context,
            route,
            cache_read_meter,
            occurred_at,
        )?),
        None => None,
    };

    let requested_model_catalog_key = route.catalog_key.clone();
    let provider_native_model = provider_native_model_id(&route.provider_model);
    // The usage fact must carry the billing region that actually priced the
    // request (route region with the admin default-region override applied),
    // not the raw routing region. The recorder validates the persisted official
    // rate against `command.region_code`; a `global` stamp on a request priced
    // by a `cn` regional rate fails that validation and the usage fact would
    // never reach the billing ledger.
    let billing_region_code = usage_billing_region(catalog, context, route);
    // usage 归因 organization_id = 计费主体组织（与钱包扣费一致）。
    let billing_organization_id = match invocation_context.billing.kind {
        BillingOwnerKind::Organization => invocation_context.billing.organization_id,
        BillingOwnerKind::Personal => context.organization_id,
    };
    Ok(GatewayUsageRecordCommandBuilder {
        request_id: invocation_context.request_id.clone(),
        trace_id: invocation_context.trace_id.clone(),
        tenant_id: context.tenant_id,
        organization_id: billing_organization_id,
        usage_attribution: openai_usage_attribution(
            invocation_context,
            context.organization_id,
            billing_organization_id,
            occurred_at.timestamp_millis(),
        ),
        user_id: context.user_id,
        billing_owner: invocation_context.billing.kind,
        billing_owner_name: invocation_context
            .billing
            .organization_name_snapshot
            .clone(),
        api_key_id: context.api_key_id,
        api_key_name_snapshot: context.api_key_name_snapshot.clone(),
        account_group_id: route.group_id,
        upstream_account_group_snapshot: route.group_code.clone(),
        catalog_key: route.catalog_key.clone(),
        requested_model: invocation_context.requested_model.clone(),
        requested_model_catalog_key,
        supplier_code: route.supplier_code.clone(),
        account_id: route.account_id,
        provider_model: provider_native_model.clone(),
        provider_native_model,
        region_code: billing_region_code,
        request_path: invocation_context.request_path.clone(),
        http_method: invocation_context.http_method.clone(),
        user_agent: invocation_context.user_agent.clone(),
        client_ip: invocation_context.client_ip.clone(),
        http_status,
        streaming,
        latency_ms: None,
        ttft_ms: None,
        provider_error_code: None,
        error_type: None,
        error_message_masked: None,
        modality: billing_profile.modality,
        input_quote,
        output_quote: output_price,
        cache_read_quote: cache_read_price,
        billing_waived: usage_billing_waived(invocation_context, route),
    })
}

/// Whether a relay usage fact is a zero-charge waiver while still being
/// recorded for organization/member/seat statistics.
///
/// Two server-owned classifications waive the Token Bank charge:
/// - an explicit account billing policy `ChargeMode::Byok` for the subject;
/// - a routed upstream account that does not participate in Token Bank billing
///   (`organization_id > 0` organization-owned accounts or `billing_enabled =
///   false`), for example the external accounts configured for `ok-` API keys.
fn usage_billing_waived(
    invocation_context: &OpenAiInvocationContext,
    route: &ResolvedOpenAiUpstreamRoute,
) -> bool {
    invocation_context.billing.byok_exempt || !route.billing_enabled
}

fn resolve_openai_price<C>(
    price_service: &PriceService,
    catalog: &C,
    invocation_context: &OpenAiInvocationContext,
    context: &AuthenticatedApiKeyContext,
    route: &ResolvedOpenAiUpstreamRoute,
    meter: BillingMeter,
    occurred_at: chrono::DateTime<chrono::Utc>,
) -> DomainResult<PriceResolution>
where
    C: PricingCatalog + PricingDefaultRegionProvider + Send + Sync,
{
    price_service.resolve(
        catalog,
        openai_resource_definition(
            catalog,
            invocation_context,
            context,
            route,
            meter,
            occurred_at,
        ),
    )
}

/// Resolves the billing region for an OpenAI usage resource. The upstream route
/// already folds model-route/tenant/account/deployment regions into
/// `route.region_code`, which lands on the generic `global` bucket when nothing
/// pins a specific region. In that case the configured default billing region
/// for the catalog key (admin "default region" setting) takes effect, so
/// multi-region models like deepseek-v4-flash rate against the correct
/// regional price (e.g. `cn`/CNY) instead of the `global`/USD bucket. When no
/// default is configured the route region is kept unchanged, preserving legacy
/// resolution behavior.
fn usage_billing_region<C>(
    catalog: &C,
    context: &AuthenticatedApiKeyContext,
    route: &ResolvedOpenAiUpstreamRoute,
) -> String
where
    C: PricingCatalog + PricingDefaultRegionProvider + Send + Sync,
{
    let region = route.region_code.trim();
    if !region.is_empty() && !region.eq_ignore_ascii_case("global") {
        return route.region_code.clone();
    }
    catalog
        .default_billing_region(
            context.tenant_id,
            context.organization_id,
            &route.catalog_key,
        )
        .unwrap_or_else(|| route.region_code.clone())
}

fn openai_resource_definition<C>(
    catalog: &C,
    invocation_context: &OpenAiInvocationContext,
    context: &AuthenticatedApiKeyContext,
    route: &ResolvedOpenAiUpstreamRoute,
    meter: BillingMeter,
    occurred_at: chrono::DateTime<chrono::Utc>,
) -> ResourceDefinition
where
    C: PricingCatalog + PricingDefaultRegionProvider + Send + Sync,
{
    let region_code = usage_billing_region(catalog, context, route);
    // The configured default billing region joins the resolver's region
    // fallback chain (requested -> default -> global), so a usage line pinned
    // to a region the price book does not carry still rates against the
    // model's default regional price instead of borrowing `global`.
    let configured_default_region = catalog.default_billing_region(
        context.tenant_id,
        context.organization_id,
        &route.catalog_key,
    );
    ResourceDefinition::new(route.catalog_key.clone(), meter, occurred_at)
        .with_pricing_subject(context.api_key_id, Some(route.group_id))
        .with_vendor_code(catalog_vendor_code(&route.catalog_key))
        .with_provider(route.supplier_code.clone(), Some(route.account_id))
        .with_region_code(region_code)
        .with_default_billing_region(configured_default_region)
        .with_model(invocation_context.requested_model.clone())
        .with_api_code(openai_usage_api_code(invocation_context.endpoint))
}

fn openai_usage_api_code(endpoint: OpenAiInvocationEndpoint) -> &'static str {
    match endpoint {
        OpenAiInvocationEndpoint::ChatCompletions => "openai.chat.completions",
        OpenAiInvocationEndpoint::Responses => "openai.responses",
        OpenAiInvocationEndpoint::Embeddings => "openai.embeddings",
    }
}

fn catalog_vendor_code(catalog_key: &str) -> &str {
    catalog_key
        .split_once('/')
        .map(|(vendor_code, _)| vendor_code)
        .unwrap_or("")
}

fn rate_price_resolution(
    resolution: &PriceResolution,
    measured_quantity: i64,
) -> DomainResult<PriceResolution> {
    let resource = resolution
        .audit_snapshot
        .resource
        .clone()
        .with_measured_quantity(DecimalValue::parse(&measured_quantity.to_string())?);
    if let Some(resolved_price) = resolution.resolved_price.as_ref() {
        return PriceService::new().rate_resolved(resource, resolved_price.clone());
    }
    let mut unrated = resolution.clone();
    unrated.audit_snapshot.resource = resource;
    Ok(unrated)
}

fn openai_pricing_snapshot(
    builder: &GatewayUsageRecordCommandBuilder,
    resolution: &PriceResolution,
) -> String {
    serde_json::json!({
        "source": "price_service",
        "invocation": {
            "requestId": builder.request_id.as_str(),
            "path": builder.request_path.as_str(),
        },
        "resource": {
            "catalogKey": builder.catalog_key.as_str(),
            "requestedModel": builder.requested_model.as_str(),
            "providerNativeModel": builder.provider_native_model.as_str(),
            "meterCode": resolution.audit_snapshot.resource.meter.code(),
            "measuredQuantity": resolution
                .audit_snapshot
                .resource
                .measured_quantity
                .map(|quantity| quantity.to_fixed_string(12)),
        },
        "supplier": {
            "code": builder.supplier_code.as_str(),
            "accountId": builder.account_id,
            "regionCode": builder.region_code.as_str(),
        },
        "pricing": {
            "serviceAudit": resolution.audit_snapshot.to_json_value(),
        },
    })
    .to_string()
}

/// 计入输入（全价）的 prompt token 数。
///
/// 目录给缓存读定价时，缓存命中部分单独成行（`cached_tokens` 列），输入只收未命中；
/// 目录没有缓存读费率时，命中部分**并入输入**按输入价收——不能让那部分落成 0 元。
fn input_tokens_for_billing(
    prompt_tokens: i64,
    cached_tokens: i64,
    cache_read_priced: bool,
) -> DomainResult<i64> {
    let miss_tokens = billable_input_tokens(prompt_tokens, cached_tokens)?;
    Ok(if cache_read_priced {
        miss_tokens
    } else {
        prompt_tokens
    })
}

fn billable_input_tokens(prompt_tokens: i64, cached_tokens: i64) -> DomainResult<i64> {
    // `checked_sub` 只在整数溢出时返回 None，`cached > prompt` 会安静地得到**负数**
    // 计费量——那不是溢出而是脏数据，必须显式拒掉：负数量进账本比少收更难修。
    prompt_tokens
        .checked_sub(cached_tokens)
        .filter(|miss_tokens| *miss_tokens >= 0)
        .ok_or_else(|| {
        DomainError::new(format!(
            "provider usage.cached_tokens must not exceed prompt_tokens: cached_tokens={cached_tokens}, prompt_tokens={prompt_tokens}"
        ))
    })
}

fn normalize_optional_trace_text(value: Option<String>, max_len: usize) -> Option<String> {
    let value = value?.trim().to_owned();
    if value.is_empty() {
        return None;
    }
    Some(truncate_chars(&value, max_len))
}

fn truncate_chars(value: &str, max_len: usize) -> String {
    let mut truncated = value.chars().take(max_len).collect::<String>();
    if value.chars().count() > max_len {
        truncated.push_str("...");
    }
    truncated
}

fn inferred_error_type(http_status: Option<u16>) -> Option<String> {
    let status = http_status?;
    if status >= 500 {
        return Some("server_error".to_owned());
    }
    if status >= 400 {
        return Some("invalid_request_error".to_owned());
    }
    None
}

pub(crate) fn chat_usage_billing_profile() -> OpenAiUsageBillingProfile {
    OpenAiUsageBillingProfile::chat()
}

pub(crate) fn responses_usage_billing_profile() -> OpenAiUsageBillingProfile {
    OpenAiUsageBillingProfile::responses()
}

pub(crate) fn provider_usage_record_error(error: DomainError) -> OpenAiInvocationPluginError {
    OpenAiInvocationPluginError::new(
        StatusCode::BAD_GATEWAY,
        "provider_usage_record_failed",
        "server_error",
        error.to_string(),
    )
}

pub(crate) fn provider_usage_plugin_error_from_fault(
    fault: OpenAiInvocationFault,
) -> OpenAiInvocationPluginError {
    let code = if fault.error_code == "provider_usage_missing" {
        "provider_usage_missing"
    } else {
        "provider_usage_record_failed"
    };
    OpenAiInvocationPluginError::new(StatusCode::BAD_GATEWAY, code, "server_error", fault.message)
}

fn provider_usage_missing_error(
    endpoint: OpenAiInvocationEndpoint,
    message: impl Into<String>,
) -> OpenAiInvocationPluginError {
    observe_provider_usage_missing(endpoint, false);
    OpenAiInvocationPluginError::new(
        StatusCode::BAD_GATEWAY,
        "provider_usage_missing",
        "server_error",
        message,
    )
}

pub(crate) fn observe_provider_usage_missing(endpoint: OpenAiInvocationEndpoint, streaming: bool) {
    provider_usage_missing_counter()
        .with_label_values(&[
            endpoint_metric_label(endpoint),
            if streaming { "true" } else { "false" },
        ])
        .inc();
}

fn provider_usage_missing_counter() -> prometheus::IntCounterVec {
    static METRIC: OnceLock<prometheus::IntCounterVec> = OnceLock::new();
    METRIC
        .get_or_init(|| {
            let metric = prometheus::IntCounterVec::new(
                prometheus::Opts::new(
                    "cloudrouter_gateway_missing_usage_total",
                    "Successful provider responses missing required usage facts.",
                ),
                &["endpoint", "streaming"],
            )
            .expect("provider missing usage metric");
            let _ = prometheus::register(Box::new(metric.clone()));
            metric
        })
        .clone()
}

fn endpoint_metric_label(endpoint: OpenAiInvocationEndpoint) -> &'static str {
    match endpoint {
        OpenAiInvocationEndpoint::ChatCompletions => "chat_completions",
        OpenAiInvocationEndpoint::Responses => "responses",
        OpenAiInvocationEndpoint::Embeddings => "embeddings",
    }
}

fn endpoint_label(endpoint: OpenAiInvocationEndpoint) -> &'static str {
    match endpoint {
        OpenAiInvocationEndpoint::ChatCompletions => "chat completion",
        OpenAiInvocationEndpoint::Responses => "response",
        OpenAiInvocationEndpoint::Embeddings => "embedding",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::{HeaderMap, Uri};
    use crate::ports::{
        BillingSubjectSource, GatewaySeatAttributionStatus, ResolvedBillingSubject,
        TeamSeatAdmission,
    };
    use crate::infrastructure::InMemoryPricingCatalog;

    fn seat_admission() -> TeamSeatAdmission {
        TeamSeatAdmission {
            subscription_id: "subscription-7".to_owned(),
            seat_assignment_id: "seat-assignment-7".to_owned(),
            seat_no: 3,
            subscription_status: "active".to_owned(),
            organization_member_id: Some("org-member-7".to_owned()),
        }
    }

    fn context(tenant_id: i64, organization_id: i64) -> AuthenticatedApiKeyContext {
        AuthenticatedApiKeyContext {
            api_key_id: 9001,
            tenant_id,
            organization_id,
            user_id: 7001,
            api_key_name_snapshot: "test-key".to_owned(),
            group_id: 5001,
            group_code: "test-group".to_owned(),
            pricing_plan_code: "test-plan".to_owned(),
        }
    }

    fn route(catalog_key: &str, region_code: &str) -> ResolvedOpenAiUpstreamRoute {
        ResolvedOpenAiUpstreamRoute {
            catalog_key: catalog_key.to_owned(),
            group_id: 5001,
            group_code: "test-group".to_owned(),
            pricing_plan_code: "test-plan".to_owned(),
            supplier_code: "deepseek".to_owned(),
            region_code: region_code.to_owned(),
            account_id: 3001,
            provider_model: "deepseek-v4-flash".to_owned(),
            provider_base_url: Some("https://api.deepseek.com".to_owned()),
            provider_secret_ref: Some("secret-ref".to_owned()),
            provider_auth_profile: Default::default(),
            provider_timeout_ms: None,
            provider_retry_policy: None,
            billing_enabled: true,
        }
    }

    #[test]
    fn unresolved_session_attribution_is_not_promoted_to_resolved() {
        let mut attribution =
            GatewayUsageAttribution::unresolved(2, 9, "active_enterprise_seat_unresolved");
        attribution.seat_status = GatewaySeatAttributionStatus::Unresolved;
        let headers = HeaderMap::new();
        let uri: Uri = "/v1/chat/completions".parse().expect("uri");
        let invocation = OpenAiInvocationContext::new(
            OpenAiInvocationEndpoint::ChatCompletions,
            context(1, 2),
            "gpt-4o-mini",
            false,
            serde_json::json!({"model": "gpt-4o-mini"}),
            &headers,
            &uri,
        )
        .with_session_usage_attribution(Some(attribution));

        let usage = openai_usage_attribution(&invocation, 2, 9, 2_000);

        assert_eq!(usage.status, GatewayUsageAttributionStatus::Unresolved);
        assert_eq!(usage.seat_status, GatewaySeatAttributionStatus::Unresolved);
        assert_eq!(usage.resolved_at_epoch_millis, None);
        assert_eq!(
            usage.reason_code.as_deref(),
            Some("active_enterprise_seat_unresolved")
        );
    }

    #[test]
    fn unpriced_cache_reads_fold_into_the_billed_input() {
        assert_eq!(
            100,
            input_tokens_for_billing(100, 20, false).expect("fold"),
            "without a cache-read rate the cached prompt tokens must still be billed as input"
        );
        assert_eq!(
            80,
            input_tokens_for_billing(100, 20, true).expect("separate"),
            "with a cache-read rate the cached share stays on its own meter"
        );
        assert_eq!(
            100,
            input_tokens_for_billing(100, 0, false).expect("no cache hits"),
            "a cache-less prompt is unaffected"
        );
        // 命中数超过 prompt（miss-only 上报已被上游归一，这里只验证不会 panic/溢出）
        assert!(input_tokens_for_billing(20, 128, false).is_err());
    }

    #[test]
    fn resolved_session_attribution_survives_usage_and_trace_builders() {
        let mut attribution = GatewayUsageAttribution::resolved(2, 2, 1_000);
        attribution.application_id = Some("app-1".to_owned());
        attribution.enterprise_order_id = Some("order-1".to_owned());
        attribution.seat_id = Some("seat-1".to_owned());
        attribution.seat_name_snapshot = Some("Alice".to_owned());
        attribution.seat_status = GatewaySeatAttributionStatus::Resolved;
        attribution.seat_assigned_at_epoch_millis = Some(900);
        attribution.seat_allocation_method = Some("manual".to_owned());
        attribution.organization_member_id = Some("org-member-2".to_owned());
        let headers = HeaderMap::new();
        let uri: Uri = "/v1/chat/completions".parse().expect("uri");
        let invocation = OpenAiInvocationContext::new(
            OpenAiInvocationEndpoint::ChatCompletions,
            context(1, 2),
            "gpt-4o-mini",
            false,
            serde_json::json!({"model": "gpt-4o-mini"}),
            &headers,
            &uri,
        )
        .with_session_usage_attribution(Some(attribution));

        let trace =
            build_request_trace_command(&invocation, None, Some(200), None, None, None, None);
        let usage = openai_usage_attribution(&invocation, 2, 9, 2_000);
        assert_eq!(trace.usage_attribution.billing_organization_id, 2);
        assert_eq!(usage.billing_organization_id, 9);
        assert_eq!(usage.resolved_at_epoch_millis, Some(2_000));
        assert!(trace.usage_attribution.resolved_at_epoch_millis.is_some());

        for actual in [trace.usage_attribution, usage] {
            assert_eq!(actual.authorization_organization_id, 2);
            assert_eq!(actual.seat_id.as_deref(), Some("seat-1"));
            assert_eq!(actual.enterprise_order_id.as_deref(), Some("order-1"));
            assert_eq!(actual.application_id.as_deref(), Some("app-1"));
            assert_eq!(
                actual.organization_member_id.as_deref(),
                Some("org-member-2")
            );
            actual.validate().expect("valid attribution");
        }
    }

    #[test]
    fn tenant_unified_route_keeps_organization_billing_usage_and_trace_attribution() {
        let mut auth_context = context(100, 7);
        auth_context.api_key_id = 0;
        auth_context.api_key_name_snapshot =
            crate::api::AUTH_TOKEN_SESSION_NAME_SNAPSHOT.to_owned();
        auth_context.group_id = 10;
        auth_context.group_code = "tenant-default".to_owned();
        let mut attribution = GatewayUsageAttribution::resolved(7, 7, 1_000);
        attribution.organization_member_id = Some("org-member-7".to_owned());
        let headers = HeaderMap::new();
        let uri: Uri = "/v1/chat/completions".parse().expect("uri");
        let invocation = OpenAiInvocationContext::new(
            OpenAiInvocationEndpoint::ChatCompletions,
            auth_context,
            "gpt-4o-mini",
            false,
            serde_json::json!({"model": "gpt-4o-mini"}),
            &headers,
            &uri,
        )
        .with_billing(
            ResolvedBillingSubject::team(
                7,
                Some("Acme Org".to_owned()),
                BillingSubjectSource::KeyBound,
            )
            .with_team_seat_admission(seat_admission()),
        )
        .with_session_usage_attribution(Some(attribution));

        let mut tenant_route = route("openai/gpt-4o-mini", "global");
        tenant_route.group_id = 10;
        tenant_route.group_code = "tenant-default".to_owned();
        let trace = build_request_trace_command(
            &invocation,
            Some(&tenant_route),
            Some(200),
            None,
            None,
            None,
            None,
        );
        assert_eq!(trace.organization_id, 7);
        assert_eq!(trace.billing_owner, BillingOwnerKind::Organization);
        assert_eq!(trace.account_group_id, 10);
        assert_eq!(trace.upstream_account_group_snapshot, "tenant-default");
        assert_eq!(trace.usage_attribution.authorization_organization_id, 7);
        assert_eq!(trace.usage_attribution.billing_organization_id, 7);
        assert_eq!(
            trace.usage_attribution.organization_member_id.as_deref(),
            Some("org-member-7")
        );
        assert_eq!(
            trace
                .usage_attribution
                .billing_organization_name_snapshot
                .as_deref(),
            Some("Acme Org")
        );
        assert_eq!(
            trace
                .usage_attribution
                .authorization_organization_name_snapshot
                .as_deref(),
            Some("Acme Org")
        );
        assert_eq!(
            trace.usage_attribution.membership_subscription_id.as_deref(),
            Some("subscription-7")
        );
        assert_eq!(
            trace
                .usage_attribution
                .membership_seat_assignment_id
                .as_deref(),
            Some("seat-assignment-7")
        );
        assert_eq!(trace.usage_attribution.membership_seat_no, Some(3));
        assert_eq!(
            trace
                .usage_attribution
                .membership_subscription_status
                .as_deref(),
            Some("active")
        );
        trace.usage_attribution.validate().expect("valid attribution");
    }

    #[test]
    fn ok_key_external_account_usage_and_trace_keep_organization_seat_and_key_attribution() {
        let mut auth_context = context(100, 7);
        auth_context.api_key_id = 501;
        auth_context.api_key_name_snapshot = "ok-42-".to_owned();
        auth_context.group_id = 20;
        auth_context.group_code = "org-7-default".to_owned();
        let headers = HeaderMap::new();
        let uri: Uri = "/v1/chat/completions".parse().expect("uri");
        let invocation = OpenAiInvocationContext::new(
            OpenAiInvocationEndpoint::ChatCompletions,
            auth_context,
            "gpt-4o-mini",
            false,
            serde_json::json!({"model": "gpt-4o-mini"}),
            &headers,
            &uri,
        )
        .with_billing(
            ResolvedBillingSubject::team(
                7,
                Some("Acme Org".to_owned()),
                BillingSubjectSource::KeyBound,
            )
            .with_team_seat_admission(seat_admission()),
        );

        let mut organization_route = route("openai/gpt-4o-mini", "global");
        organization_route.group_id = 20;
        organization_route.group_code = "org-7-default".to_owned();
        organization_route.billing_enabled = false;
        assert!(
            usage_billing_waived(&invocation, &organization_route),
            "an organization-owned external account must be zero-charge while still recorded"
        );
        assert!(
            !usage_billing_waived(&invocation, &route("openai/gpt-4o-mini", "global")),
            "a tenant-global billing-enabled account remains Token Bank chargeable"
        );

        let trace = build_request_trace_command(
            &invocation,
            Some(&organization_route),
            Some(200),
            Some(12),
            None,
            None,
            None,
        );
        assert_eq!(7, trace.organization_id);
        assert_eq!(BillingOwnerKind::Organization, trace.billing_owner);
        assert_eq!(trace.billing_owner_name.as_deref(), Some("Acme Org"));
        assert_eq!(501, trace.api_key_id);
        assert_eq!("ok-42-", trace.api_key_name_snapshot);
        assert_eq!(20, trace.account_group_id);
        assert_eq!("org-7-default", trace.upstream_account_group_snapshot);
        assert_eq!("deepseek", trace.supplier_code);
        assert_eq!(3001, trace.account_id);
        assert_eq!(7, trace.usage_attribution.authorization_organization_id);
        assert_eq!(7, trace.usage_attribution.billing_organization_id);
        assert_eq!(
            trace
                .usage_attribution
                .billing_organization_name_snapshot
                .as_deref(),
            Some("Acme Org")
        );
        assert_eq!(
            trace
                .usage_attribution
                .authorization_organization_name_snapshot
                .as_deref(),
            Some("Acme Org")
        );
        assert_eq!(
            trace.usage_attribution.membership_subscription_id.as_deref(),
            Some("subscription-7")
        );
        assert_eq!(
            trace
                .usage_attribution
                .membership_seat_assignment_id
                .as_deref(),
            Some("seat-assignment-7")
        );
        assert_eq!(trace.usage_attribution.membership_seat_no, Some(3));
        assert_eq!(
            trace
                .usage_attribution
                .organization_member_id
                .as_deref(),
            Some("org-member-7")
        );
        trace.usage_attribution.validate().expect("valid attribution");
    }

    #[test]
    fn session_attribution_inherits_the_billing_organization_name_snapshot() {
        let mut attribution = GatewayUsageAttribution::resolved(2, 2, 1_000);
        attribution.application_id = Some("app-1".to_owned());
        attribution.enterprise_order_id = Some("order-1".to_owned());
        attribution.seat_id = Some("seat-1".to_owned());
        attribution.seat_status = GatewaySeatAttributionStatus::Resolved;
        attribution.seat_assigned_at_epoch_millis = Some(900);
        attribution.seat_allocation_method = Some("manual".to_owned());
        let headers = HeaderMap::new();
        let uri: Uri = "/v1/chat/completions".parse().expect("uri");
        let invocation = OpenAiInvocationContext::new(
            OpenAiInvocationEndpoint::ChatCompletions,
            context(1, 2),
            "gpt-4o-mini",
            false,
            serde_json::json!({"model": "gpt-4o-mini"}),
            &headers,
            &uri,
        )
        .with_billing(ResolvedBillingSubject::team(
            2,
            Some("Acme".to_owned()),
            BillingSubjectSource::KeyBound,
        ))
        .with_session_usage_attribution(Some(attribution));

        let usage = openai_usage_attribution(&invocation, 2, 2, 2_000);

        assert_eq!(
            usage.billing_organization_name_snapshot.as_deref(),
            Some("Acme"),
            "seat-attributed usage must keep the resolved billing organization name"
        );
        usage.validate().expect("valid attribution");
    }

    /// Explicit regional routes must keep their region untouched — the usage
    /// billing region only kicks in for the empty/`global` route buckets.
    #[test]
    fn usage_billing_region_keeps_an_explicit_regional_route() {
        let catalog = InMemoryPricingCatalog::default();
        let ctx = context(7, 8);
        let regional = route("deepseek/deepseek-v4-flash", "cn");

        assert_eq!(
            "cn",
            usage_billing_region(&catalog, &ctx, &regional),
            "an explicit cn route region must not be replaced by any default"
        );
    }

    /// `global` routes resolve to the configured default billing region for
    /// the catalog key when the account has no explicit region — this is the
    /// core fix for usage stats pricing deepseek-v4-flash in USD instead of
    /// the configured CNY default.
    #[test]
    fn usage_billing_region_falls_back_to_catalog_default_for_global_route() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.set_default_billing_region(7, 8, "deepseek/deepseek-v4-flash", "cn");
        let ctx = context(7, 8);
        let global = route("deepseek/deepseek-v4-flash", "global");

        assert_eq!(
            "cn",
            usage_billing_region(&catalog, &ctx, &global),
            "a global route must fall back to the catalog default billing region"
        );
    }

    /// The same fallback applies when the route region is entirely empty.
    #[test]
    fn usage_billing_region_falls_back_to_catalog_default_for_empty_route_region() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.set_default_billing_region(7, 8, "deepseek/deepseek-v4-flash", "cn");
        let ctx = context(7, 8);
        let empty_region = route("deepseek/deepseek-v4-flash", "");

        assert_eq!(
            "cn",
            usage_billing_region(&catalog, &ctx, &empty_region),
            "an empty route region must fall back to the catalog default billing region"
        );
    }

    /// Scoped defaults win over the global `(0, 0)` row, mirroring the
    /// `SqlPricingCatalogSnapshot` lookup order.
    #[test]
    fn usage_billing_region_prefers_scoped_default_over_global_default() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.set_default_billing_region(0, 0, "deepseek/deepseek-v4-flash", "us");
        catalog.set_default_billing_region(7, 8, "deepseek/deepseek-v4-flash", "cn");
        let ctx = context(7, 8);
        let global = route("deepseek/deepseek-v4-flash", "global");

        assert_eq!(
            "cn",
            usage_billing_region(&catalog, &ctx, &global),
            "the tenant/organization scoped default must shadow the global default"
        );
    }

    /// The tenant-global (`organization_id = 0`) default sits between the
    /// organization-owned default and the platform-global `(0, 0)` default.
    #[test]
    fn usage_billing_region_falls_back_to_tenant_default_before_global() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.set_default_billing_region(0, 0, "deepseek/deepseek-v4-flash", "us");
        catalog.set_default_billing_region(7, 0, "deepseek/deepseek-v4-flash", "cn");
        let ctx = context(7, 8);
        let global = route("deepseek/deepseek-v4-flash", "global");

        assert_eq!(
            "cn",
            usage_billing_region(&catalog, &ctx, &global),
            "an organization without its own default falls back to the tenant-global default"
        );
    }

    /// With no default configured the route region is preserved unchanged —
    /// legacy behavior stays intact for models that only price `global`.
    #[test]
    fn usage_billing_region_preserves_route_region_when_no_default_configured() {
        let catalog = InMemoryPricingCatalog::default();
        let ctx = context(7, 8);
        let global = route("openai/legacy-model", "global");

        assert_eq!(
            "global",
            usage_billing_region(&catalog, &ctx, &global),
            "without a configured default the global route region must be preserved"
        );
    }

    /// Some upstream suppliers report `prompt_tokens` as the cache-miss-only
    /// count with cache hits solely in `cached_tokens`
    /// (`cached_tokens > prompt_tokens` identifies this unambiguously). The
    /// parser must normalize to inclusive semantics, otherwise the billable
    /// input underflows and the entire usage fact is dropped — silently
    /// billing zero for every cache-hit request.
    #[test]
    fn usage_from_fields_normalizes_miss_only_cached_reporting() {
        let usage = serde_json::json!({
            "usage": {
                "prompt_tokens": 33,
                "completion_tokens": 119,
                "total_tokens": 280,
                "prompt_tokens_details": { "cached_tokens": 128 }
            }
        });

        let parsed = usage_from_response(OpenAiInvocationEndpoint::ChatCompletions, &usage)
            .expect("usage must parse");

        assert_eq!(161, parsed.prompt_tokens, "33 miss + 128 cache hit");
        assert_eq!(128, parsed.cached_tokens);
        assert_eq!(119, parsed.completion_tokens);
        assert_eq!(280, parsed.total_tokens);
        assert_eq!(
            33,
            billable_input_tokens(parsed.prompt_tokens, parsed.cached_tokens)
                .expect("normalized usage must yield a non-negative billable input"),
            "billable input must be the cache-miss share"
        );
    }

    /// Standard inclusive reporting (cached subset of prompt) must stay
    /// untouched by the normalization.
    #[test]
    fn usage_from_fields_keeps_inclusive_cached_reporting() {
        let usage = serde_json::json!({
            "usage": {
                "prompt_tokens": 161,
                "completion_tokens": 119,
                "total_tokens": 280,
                "prompt_tokens_details": { "cached_tokens": 128 }
            }
        });

        let parsed = usage_from_response(OpenAiInvocationEndpoint::ChatCompletions, &usage)
            .expect("usage must parse");

        assert_eq!(161, parsed.prompt_tokens);
        assert_eq!(128, parsed.cached_tokens);
        assert_eq!(280, parsed.total_tokens);
    }

    /// Usage without cache details is unaffected by the normalization.
    #[test]
    fn usage_from_fields_keeps_plain_reporting() {
        let usage = serde_json::json!({
            "usage": {
                "prompt_tokens": 146,
                "completion_tokens": 52,
                "total_tokens": 198
            }
        });

        let parsed = usage_from_response(OpenAiInvocationEndpoint::ChatCompletions, &usage)
            .expect("usage must parse");

        assert_eq!(146, parsed.prompt_tokens);
        assert_eq!(0, parsed.cached_tokens);
    }

    /// Responses API SSE events nest usage inside the terminal
    /// `response.completed` event as `response.usage`.
    #[test]
    fn responses_usage_from_stream_event_reads_nested_response_usage() {
        let event = serde_json::json!({
            "type": "response.completed",
            "response": {
                "id": "resp-1",
                "usage": {
                    "input_tokens": 12,
                    "output_tokens": 5,
                    "input_tokens_details": { "cached_tokens": 4 },
                    "total_tokens": 17
                }
            }
        });

        let parsed = responses_usage_from_stream_event(&event).expect("usage must parse");

        let parsed = parsed.expect("terminal event must carry usage");
        assert_eq!(12, parsed.prompt_tokens);
        assert_eq!(4, parsed.cached_tokens);
        assert_eq!(5, parsed.completion_tokens);
        assert_eq!(17, parsed.total_tokens);
    }

    /// Aggregating suppliers sometimes emit a top-level `usage` on the event;
    /// both locations must be honored.
    #[test]
    fn responses_usage_from_stream_event_falls_back_to_top_level_usage() {
        let event = serde_json::json!({
            "type": "response.completed",
            "usage": {
                "input_tokens": 33,
                "output_tokens": 119,
                "input_tokens_details": { "cached_tokens": 128 },
                "total_tokens": 280
            }
        });

        let parsed = responses_usage_from_stream_event(&event).expect("usage must parse");

        let parsed = parsed.expect("terminal event must carry usage");
        // Miss-only reporting is normalized to inclusive semantics.
        assert_eq!(161, parsed.prompt_tokens);
        assert_eq!(128, parsed.cached_tokens);
        assert_eq!(119, parsed.completion_tokens);
        assert_eq!(280, parsed.total_tokens);
    }

    /// Events before the terminal one carry no usage and must yield `None`
    /// without an error.
    #[test]
    fn responses_usage_from_stream_event_returns_none_when_usage_absent() {
        let event = serde_json::json!({
            "type": "response.output_text.delta",
            "delta": "pong"
        });

        let parsed = responses_usage_from_stream_event(&event).expect("parse must not fail");

        assert!(parsed.is_none());
    }
}
