use std::sync::{Arc, Mutex};

use axum::http::Method;
use sdkwork_cloudrouter_router_service::application::{
    AccountBillingMode, AuthenticatedApiKeyContext, BillingMode, BillingQuantitySource,
    BillingResultGate, Invocation, InvocationAccount, InvocationBilling, InvocationBody,
    InvocationDispatch, InvocationError, InvocationErrorKind, InvocationFuture,
    InvocationInterceptor, InvocationPipeline, InvocationRequest, InvocationResource,
    InvocationSubject, InvocationSurface, InvocationUsageLine, ResourceType,
    ResponseNormalizationInterceptor, TraceTelemetryInterceptor, UsageRecordingInterceptor,
};
use sdkwork_cloudrouter_router_service::domain::{
    AiRouteModelRequirement, BillingMeter, BillingOwnerKind, DomainError, RoutingCapability,
};
use sdkwork_cloudrouter_router_service::ports::{
    GatewayOfficialRateReference, GatewayRequestTraceCommand, GatewayUsageQuantity,
    GatewayUsageRecordCommand, GatewayUsageRecordFuture, GatewayUsageRecorder,
};
use serde_json::json;

#[derive(Debug, Default)]
struct RecordingGatewayUsageRecorder {
    usage_commands: Mutex<Vec<GatewayUsageRecordCommand>>,
    trace_commands: Mutex<Vec<GatewayRequestTraceCommand>>,
}

#[derive(Debug, Clone)]
struct FailingDispatchInterceptor;

#[derive(Debug, Default)]
struct FailingGatewayUsageRecorder;

#[derive(Debug)]
struct OrderedGatewayUsageRecorder {
    events: Mutex<Vec<String>>,
    failing_usage_type: i64,
}

impl InvocationInterceptor for FailingDispatchInterceptor {
    fn name(&self) -> &str {
        "failing_dispatch"
    }

    fn before<'a>(&'a self, _invocation: &'a mut Invocation) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            // Hyphenated key body: the redactor must collapse the whole
            // `sk-provider-secret` token, matching redaction.rs's vendor key
            // family semantics (`sk-proj-...` style separators stay inside
            // the secret).
            Err(InvocationError::new(
                InvocationErrorKind::Dispatch,
                "provider returned HTTP 503 for sk-provider-secret",
            ))
        })
    }
}

impl RecordingGatewayUsageRecorder {
    fn usage_commands(&self) -> Vec<GatewayUsageRecordCommand> {
        self.usage_commands.lock().expect("usage commands").clone()
    }

    fn trace_commands(&self) -> Vec<GatewayRequestTraceCommand> {
        self.trace_commands.lock().expect("trace commands").clone()
    }
}

impl GatewayUsageRecorder for RecordingGatewayUsageRecorder {
    fn record_gateway_trace<'a>(
        &'a self,
        command: GatewayRequestTraceCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async move {
            self.trace_commands
                .lock()
                .expect("trace commands")
                .push(command);
            Ok(())
        })
    }

    fn record_gateway_usage<'a>(
        &'a self,
        command: GatewayUsageRecordCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async move {
            self.usage_commands
                .lock()
                .expect("usage commands")
                .push(command);
            Ok(())
        })
    }
}

impl GatewayUsageRecorder for FailingGatewayUsageRecorder {
    fn record_gateway_trace<'a>(
        &'a self,
        _command: GatewayRequestTraceCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async { Err(DomainError::new("database unavailable")) })
    }

    fn record_gateway_usage<'a>(
        &'a self,
        _command: GatewayUsageRecordCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async { Err(DomainError::new("database unavailable")) })
    }
}

impl OrderedGatewayUsageRecorder {
    fn new(failing_usage_type: i64) -> Self {
        Self {
            events: Mutex::new(Vec::new()),
            failing_usage_type,
        }
    }

    fn events(&self) -> Vec<String> {
        self.events.lock().expect("recording events").clone()
    }
}

impl GatewayUsageRecorder for OrderedGatewayUsageRecorder {
    fn record_gateway_trace<'a>(
        &'a self,
        _command: GatewayRequestTraceCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async move {
            self.events
                .lock()
                .expect("recording events")
                .push("trace".to_owned());
            Ok(())
        })
    }

    fn record_gateway_usage<'a>(
        &'a self,
        command: GatewayUsageRecordCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async move {
            self.events
                .lock()
                .expect("recording events")
                .push(format!("usage:{}", command.usage_type));
            if command.usage_type == self.failing_usage_type {
                return Err(DomainError::new("database unavailable"));
            }
            Ok(())
        })
    }
}

fn subject() -> InvocationSubject {
    InvocationSubject::from_api_key_context(AuthenticatedApiKeyContext {
        tenant_id: 100001,
        organization_id: 0,
        user_id: 30,
        api_key_id: 101,
        api_key_name_snapshot: "Owner Usage Key".to_owned(),
        group_id: 10,
        group_code: "standard-group".to_owned(),
        pricing_plan_code: "standard".to_owned(),
    })
}

fn account() -> InvocationAccount {
    InvocationAccount {
        supplier_code: "openrouter".to_owned(),
        account_id: 3001,
        region_code: "global".to_owned(),
        credential_id: None,
        credential_rotation: None,
        base_url: Some("https://provider.example/openrouter".to_owned()),
        secret_ref: Some("vault://provider/openrouter".to_owned()),
        auth_profile: Default::default(),
        timeout_ms: None,
        retry_policy: None,
        provider_model: Some("gpt-4o-mini-upstream".to_owned()),
        billing_mode: AccountBillingMode::Prepay,
        account_group_id: None,
        account_group_code: None,
        pricing_plan_code: None,
    }
}

fn model_invocation() -> Invocation {
    let mut resource = InvocationResource::model_call(
        "openai/model/chat_completions",
        "openai.chat_completions",
        RoutingCapability::Chat,
        AiRouteModelRequirement::Required,
    );
    resource.requested_model = Some("gpt-4o-mini".to_owned());
    resource.requested_model_catalog_key = Some("openai/gpt-4o-mini".to_owned());
    resource.provider_native_model = Some("gpt-4o-mini-upstream".to_owned());

    let mut invocation = Invocation::new(
        InvocationRequest::new(Method::POST, "/v1/chat/completions")
            .with_request_id("req-usage-recording")
            .with_body(InvocationBody::json(json!({
                "model": "gpt-4o-mini",
                "messages": [{"role": "user", "content": "ping"}]
            }))),
        subject(),
        resource,
        InvocationBilling::composite(BillingMeter::LlmInputToken),
    );
    invocation.request.trace_id = Some("trace-usage-recording".to_owned());
    invocation.request.user_agent = Some("sdkwork-test-agent".to_owned());
    invocation.account = Some(account());
    invocation.dispatch = InvocationDispatch::json_response(
        200,
        json!({
            "id": "chatcmpl-usage-recording",
            "usage": {"prompt_tokens": 3, "completion_tokens": 2, "total_tokens": 5}
        }),
    );
    invocation.telemetry.latency_ms = Some(42);
    invocation
}

fn provider_native_invocation() -> Invocation {
    let resource = InvocationResource {
        surface: InvocationSurface::ProviderNative,
        provider_family: None,
        supplier_code: Some("kling".to_owned()),
        route_key: "kling.text_to_video".to_owned(),
        api_code: "kling.text_to_video".to_owned(),
        endpoint_key: Some("kling.text_to_video".to_owned()),
        operation_id: None,
        resource_type: ResourceType::ProviderNativeApi,
        resource_id: None,
        parent_resource_type: None,
        parent_resource_id: None,
        capability: RoutingCapability::Video,
        model_requirement: AiRouteModelRequirement::Optional,
        route_kind: None,
        requested_model: None,
        requested_model_catalog_key: Some("kling.text_to_video".to_owned()),
        resolved_vendor_codes: Vec::new(),
        provider_native_model: None,
    };
    let mut invocation = Invocation::new(
        InvocationRequest::new(Method::POST, "/v1/videos/text2video")
            .with_request_id("req-provider-native-trace")
            .with_body(InvocationBody::json(json!({"prompt": "city skyline"}))),
        subject(),
        resource,
        InvocationBilling {
            mode: BillingMode::ExternalUsageLine,
            meter: None,
            quantity_source: BillingQuantitySource::AdapterUsageLines,
            pricing_required: true,
            settlement_required: true,
            result_gate: BillingResultGate::Any,
        },
    );
    invocation.account = Some(InvocationAccount {
        supplier_code: "openrouter".to_owned(),
        provider_model: None,
        ..account()
    });
    invocation.dispatch = InvocationDispatch::json_response(
        200,
        json!({
            "id": "provider-native",
            "_gateway_usage": {"lines": [{"meter": "api_result", "quantity": "1"}]}
        }),
    );
    invocation
}

fn usage_command() -> GatewayUsageRecordCommand {
    GatewayUsageRecordCommand {
        usage_attribution: Default::default(),
        request_id: "req-usage-recording".to_owned(),
        trace_id: Some("trace-usage-recording".to_owned()),
        tenant_id: 100001,
        organization_id: 0,
        user_id: 30,
        billing_owner: BillingOwnerKind::Personal,
        billing_owner_name: None,
        api_key_id: 101,
        api_key_name_snapshot: "Owner Usage Key".to_owned(),
        account_group_id: 10,
        upstream_account_group_snapshot: "standard-group".to_owned(),
        catalog_key: "openai/gpt-4o-mini".to_owned(),
        requested_model: "gpt-4o-mini".to_owned(),
        requested_model_catalog_key: "openai/gpt-4o-mini".to_owned(),
        supplier_code: "openrouter".to_owned(),
        account_id: 3001,
        provider_model: "gpt-4o-mini-upstream".to_owned(),
        provider_native_model: "gpt-4o-mini-upstream".to_owned(),
        region_code: "global".to_owned(),
        request_path: "/v1/chat/completions".to_owned(),
        http_method: "POST".to_owned(),
        user_agent: Some("sdkwork-test-agent".to_owned()),
        client_ip: None,
        http_status: 200,
        streaming: false,
        modality: 1,
        usage_type: 1,
        billing_meter_code: "llm_input_token".to_owned(),
        unit_size: "1000000".to_owned(),
        billable_quantity: "3".to_owned(),
        rated_quantity: "3".to_owned(),
        prompt_tokens: 3,
        completion_tokens: 0,
        cached_tokens: 0,
        total_tokens: 3,
        request_count: 1,
        result_count: 0,
        item_count: 0,
        character_count: 0,
        image_count: 0,
        audio_seconds: None,
        video_seconds: None,
        latency_ms: Some(42),
        ttft_ms: None,
        provider_error_code: None,
        error_type: None,
        error_message_masked: None,
        decision_status: "rated".to_owned(),
        billability: "chargeable".to_owned(),
        reason_code: "price_service_rated".to_owned(),
        strategy_code: Some("token_usage".to_owned()),
        base_input_unit_price: "0.150000".to_owned(),
        base_output_unit_price: "0.000000".to_owned(),
        cache_read_unit_price: "0.000000".to_owned(),
        rate_multiplier: "1.000000".to_owned(),
        reference_multiplier: "1.000000".to_owned(),
        official_reference_amount: "0.000000450000".to_owned(),
        customer_charge_amount: "0.000000450000".to_owned(),
        upstream_cost_amount: "0.000000330000".to_owned(),
        currency: "USD".to_owned(),
        debit_points: None,
        pricing_plan_code: "standard".to_owned(),
        billing_components: "[]".to_owned(),
        pricing_snapshot: "{}".to_owned(),
        pricing_layer: String::new(),
        official_rate: Some(GatewayOfficialRateReference {
            record_identity: Some(
                sdkwork_cloudrouter_router_service::ports::GatewayRatingRecordIdentity {
                    price_book_tenant_id: 0,
                    price_book_organization_id: 0,
                    price_book_id: 101,
                    rate_id: 102,
                    account_rate_card_tenant_id: 100,
                    account_rate_card_organization_id: 200,
                    account_rate_card_id: 103,
                    pricing_plan_tenant_id: 100,
                    pricing_plan_organization_id: 200,
                    pricing_plan_id: 104,
                    pricing_rule_tenant_id: 100,
                    pricing_rule_organization_id: 200,
                    pricing_rule_id: 105,
                },
            ),
            price_book_code: "test-official-book".to_owned(),
            rate_hash: "test-rate-hash".to_owned(),
            product_code: "model-inference".to_owned(),
            operation_code: "chat-completions".to_owned(),
            billability: "chargeable".to_owned(),
            charge_timing: "usage_reported".to_owned(),
            calculation_mode: "per_unit".to_owned(),
            quantity_aggregation: "sum".to_owned(),
            unit_size: "1000000".to_owned(),
            unit_price: "0.150000".to_owned(),
            plan_unit_price: "0.150000".to_owned(),
            rated_reference_unit_price: "0.150000".to_owned(),
            rated_unit_price: "0.150000".to_owned(),
            rated_procurement_unit_price: Some("0.110000".to_owned()),
            minimum_quantity: "0".to_owned(),
            quantity_step: None,
            conditions: Vec::new(),
            tiers: Vec::new(),
            formula: None,
        }),
    }
}

#[tokio::test]
async fn usage_recording_records_settlement_commands_and_final_aggregate_trace() {
    let recorder = Arc::new(RecordingGatewayUsageRecorder::default());
    let mut invocation = model_invocation();
    invocation.usage.lines.push(InvocationUsageLine::new(
        BillingMeter::LlmInputToken,
        GatewayUsageQuantity::tokens(3).unwrap(),
    ));
    invocation.usage.settlement_commands.push(usage_command());

    UsageRecordingInterceptor::new(recorder.clone())
        .after(&mut invocation)
        .await
        .expect("record usage");

    assert_eq!(1, recorder.usage_commands().len());
    let traces = recorder.trace_commands();
    assert_eq!(1, traces.len());
    assert_eq!(3, traces[0].prompt_tokens);
    assert_eq!(0, traces[0].completion_tokens);
    assert_eq!(3, traces[0].total_tokens);
    assert!(invocation.usage.trace_recorded);
}

#[tokio::test]
async fn usage_recording_projects_multi_line_tokens_into_one_complete_trace() {
    let recorder = Arc::new(RecordingGatewayUsageRecorder::default());
    let mut invocation = model_invocation();
    for (meter, tokens) in [
        (BillingMeter::LlmInputToken, 3),
        (BillingMeter::LlmCacheReadToken, 1),
        (BillingMeter::LlmOutputToken, 2),
    ] {
        invocation.usage.lines.push(InvocationUsageLine::new(
            meter,
            GatewayUsageQuantity::tokens(tokens).unwrap(),
        ));
    }

    let input = usage_command();
    let mut cache = input.clone();
    cache.usage_type = 3;
    cache.billing_meter_code = "llm_cache_read_token".to_owned();
    cache.apply_quantity(GatewayUsageQuantity::tokens(1).unwrap());
    cache.prompt_tokens = 0;
    cache.cached_tokens = 1;
    cache.total_tokens = 1;
    let mut output = input.clone();
    output.usage_type = 2;
    output.billing_meter_code = "llm_output_token".to_owned();
    output.apply_quantity(GatewayUsageQuantity::tokens(2).unwrap());
    output.prompt_tokens = 0;
    output.completion_tokens = 2;
    output.total_tokens = 2;
    invocation
        .usage
        .settlement_commands
        .extend([input, cache, output]);

    UsageRecordingInterceptor::new(recorder.clone())
        .after(&mut invocation)
        .await
        .expect("record multi-line usage and trace");

    assert_eq!(3, recorder.usage_commands().len());
    let traces = recorder.trace_commands();
    assert_eq!(1, traces.len());
    assert_eq!(3, traces[0].prompt_tokens);
    assert_eq!(1, traces[0].cached_tokens);
    assert_eq!(2, traces[0].completion_tokens);
    assert_eq!(6, traces[0].total_tokens);
    assert!(invocation.usage.trace_recorded);
}

#[tokio::test]
async fn usage_recording_attempts_commands_in_order_after_an_individual_failure() {
    let recorder = Arc::new(OrderedGatewayUsageRecorder::new(2));
    let mut invocation = model_invocation();
    let mut first = usage_command();
    first.usage_type = 1;
    let mut failing = first.clone();
    failing.usage_type = 2;
    let mut last = first.clone();
    last.usage_type = 3;
    invocation
        .usage
        .settlement_commands
        .extend([first, failing, last]);

    UsageRecordingInterceptor::new(recorder.clone())
        .after(&mut invocation)
        .await
        .expect("recording failure must not replace a successful provider response");

    assert_eq!(
        vec!["usage:1", "usage:2", "usage:3", "trace"],
        recorder.events()
    );
    assert_eq!(1, invocation.usage.recording_failure_count);
    assert!(invocation.usage.trace_recorded);
}

#[tokio::test]
async fn usage_recording_failure_does_not_replace_a_successful_provider_response() {
    let pipeline = InvocationPipeline::new().with_interceptor(UsageRecordingInterceptor::new(
        Arc::new(FailingGatewayUsageRecorder),
    ));
    let mut invocation = model_invocation();
    invocation.usage.settlement_commands.push(usage_command());

    pipeline
        .execute(&mut invocation)
        .await
        .expect("accounting persistence must fail open after provider success");

    assert_eq!(2, invocation.usage.recording_failure_count);
    assert!(!invocation.usage.trace_recorded);
    assert_eq!(
        Some(200),
        invocation
            .dispatch
            .response
            .as_ref()
            .map(|response| response.status_code)
    );
}

#[tokio::test]
async fn trace_only_recording_failure_is_observable_but_non_fatal() {
    let mut invocation = model_invocation();

    UsageRecordingInterceptor::new(Arc::new(FailingGatewayUsageRecorder))
        .after(&mut invocation)
        .await
        .expect("trace persistence must not replace a successful response");

    assert_eq!(1, invocation.usage.recording_failure_count);
    assert!(!invocation.usage.trace_recorded);
}

#[tokio::test]
async fn usage_recording_records_trace_only_when_no_settlement_command_exists() {
    let recorder = Arc::new(RecordingGatewayUsageRecorder::default());
    let mut invocation = model_invocation();
    invocation.charging.billing_wallet_id = Some("wallet-uuid-1".to_owned());
    invocation.usage.lines.push(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmInputToken,
            GatewayUsageQuantity::tokens(3).unwrap(),
        ),
    );

    UsageRecordingInterceptor::new(recorder.clone())
        .after(&mut invocation)
        .await
        .expect("record trace");

    assert!(recorder.usage_commands().is_empty());
    let traces = recorder.trace_commands();
    assert_eq!(1, traces.len());
    let trace = traces.first().unwrap();
    assert_eq!("req-usage-recording", trace.request_id);
    assert_eq!(Some("trace-usage-recording"), trace.trace_id.as_deref());
    assert_eq!(100001, trace.tenant_id);
    assert_eq!(0, trace.organization_id);
    assert_eq!(30, trace.user_id);
    assert_eq!(
        trace.usage_attribution.billing_wallet_id.as_deref(),
        Some("wallet-uuid-1")
    );
    assert_eq!(101, trace.api_key_id);
    assert_eq!("openai/gpt-4o-mini", trace.catalog_key);
    assert_eq!("gpt-4o-mini", trace.requested_model);
    assert_eq!("openrouter", trace.supplier_code);
    assert_eq!(3001, trace.account_id);
    assert_eq!("gpt-4o-mini-upstream", trace.provider_model);
    assert_eq!("gpt-4o-mini-upstream", trace.provider_native_model);
    assert_eq!("/v1/chat/completions", trace.request_path);
    assert_eq!("POST", trace.http_method);
    assert_eq!(Some(200), trace.http_status);
    assert_eq!(3, trace.prompt_tokens);
    assert_eq!(0, trace.completion_tokens);
    assert_eq!(3, trace.total_tokens);
    assert_eq!(Some(42), trace.latency_ms);
    assert!(invocation.usage.trace_recorded);
}

#[tokio::test]
async fn usage_recording_excludes_embedding_image_counts_from_trace_tokens() {
    let recorder = Arc::new(RecordingGatewayUsageRecorder::default());
    let mut invocation = model_invocation();
    invocation.usage.lines.push(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::EmbeddingImage,
            GatewayUsageQuantity::images(2).unwrap(),
        ),
    );

    UsageRecordingInterceptor::new(recorder.clone())
        .after(&mut invocation)
        .await
        .expect("record trace");

    let trace = recorder.trace_commands().pop().unwrap();
    assert_eq!(0, trace.prompt_tokens);
    assert_eq!(0, trace.completion_tokens);
    assert_eq!(0, trace.cached_tokens);
    assert_eq!(0, trace.total_tokens);
}

#[tokio::test]
async fn usage_recording_records_error_trace_as_pipeline_observer() {
    let recorder = Arc::new(RecordingGatewayUsageRecorder::default());
    let pipeline = InvocationPipeline::new()
        .with_interceptor(ResponseNormalizationInterceptor)
        .with_interceptor(FailingDispatchInterceptor)
        .with_interceptor(UsageRecordingInterceptor::new(recorder.clone()))
        .with_interceptor(TraceTelemetryInterceptor);
    let mut invocation = model_invocation();

    let error = pipeline.execute(&mut invocation).await.unwrap_err();

    assert_eq!(InvocationErrorKind::Dispatch, error.kind);
    assert!(recorder.usage_commands().is_empty());
    let traces = recorder.trace_commands();
    assert_eq!(1, traces.len());
    let trace = traces.first().unwrap();
    assert_eq!("req-usage-recording", trace.request_id);
    assert_eq!(Some(502), trace.http_status);
    assert_eq!(Some("dispatch_failed"), trace.error_type.as_deref());
    assert_eq!(
        Some("provider returned HTTP 503 for sk-[REDACTED]"),
        trace.error_message_masked.as_deref()
    );
    assert!(invocation.usage.trace_recorded);
}

#[tokio::test]
async fn usage_recording_derives_trace_status_from_error_when_no_normalized_response_exists() {
    let recorder = Arc::new(RecordingGatewayUsageRecorder::default());
    let mut invocation = model_invocation();
    invocation.dispatch.response = None;
    invocation.telemetry.normalized_response = None;
    let error = InvocationError::new(InvocationErrorKind::Routing, "no route");

    UsageRecordingInterceptor::new(recorder.clone())
        .on_error(&mut invocation, &error)
        .await
        .expect("record error trace");

    let traces = recorder.trace_commands();
    assert_eq!(1, traces.len());
    let trace = traces.first().unwrap();
    // Routing (no routable upstream account/model) maps to HTTP 503, matching
    // the HTTP surface and the router-service explicit routers.
    assert_eq!(Some(503), trace.http_status);
    assert!(invocation.usage.trace_recorded);
}

#[tokio::test]
async fn usage_recording_uses_endpoint_key_for_provider_native_trace_model() {
    let recorder = Arc::new(RecordingGatewayUsageRecorder::default());
    let mut invocation = provider_native_invocation();

    UsageRecordingInterceptor::new(recorder.clone())
        .after(&mut invocation)
        .await
        .expect("record trace");

    let traces = recorder.trace_commands();
    assert_eq!(1, traces.len());
    let trace = traces.first().unwrap();
    assert_eq!("req-provider-native-trace", trace.request_id);
    assert_eq!("kling.text_to_video", trace.catalog_key);
    assert_eq!("kling.text_to_video", trace.requested_model);
    assert_eq!("openrouter", trace.supplier_code);
    assert_eq!(3001, trace.account_id);
    assert_eq!("/v1/videos/text2video", trace.request_path);
    assert_eq!(Some(200), trace.http_status);
}
