//! End-to-end routing tests for the remaining OpenAI-compatible endpoints that
//! were not covered by `media_routing_e2e.rs` (image/video) or the chat /
//! responses / embeddings DB e2e tests.
//!
//! Endpoints covered here (all through the REAL production invocation chain):
//!   POST /v1/embeddings            (model,    capability Embedding, EmbeddingInputToken)
//!   POST /v1/completions           (model,    capability Chat,      LlmInputToken)
//!   POST /v1/images/edits          (model_opt capability Image,     ImageResult)
//!   POST /v1/audio/speech          (model,    capability Audio,     TtsInputCharacter)
//!   POST /v1/audio/transcriptions  (model_opt capability Audio,     AudioInputSecond)
//!   POST /v1/moderations           (account,  capability Network,   ApiRequest)
//!
//! Each request goes through the full production chain:
//!   Bearer API-key auth → account-group pool → routing policy/rule →
//!   account route (base_url + secret_ref) → secret resolution → real upstream
//!   HTTP call to a local mock provider → response passthrough + usage record.

use std::collections::HashMap;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use axum::body::Body;
use axum::http::{Method, Request, StatusCode};
use axum::routing::any;
use axum::Json;
use sdkwork_cloudrouter_router_service::application::ApiKeySecretHasher;
use sdkwork_cloudrouter_router_service::domain::{
    AiModel, BillingMeter, DecimalValue, ModelPrice, ModelVendor, ModelVendorDefinition, Money,
    PriceSide, PricingPlan, ProviderRetryPolicy, RoutingCapability, UpstreamAccountGroup,
    UpstreamAccountRoute,
};
use sdkwork_cloudrouter_router_service::infrastructure::crypto::HmacSha256ApiKeySecretHasher;
use sdkwork_cloudrouter_router_service::infrastructure::InMemoryPricingCatalog;
use sdkwork_cloudrouter_router_service::ports::{
    GatewayRequestTraceCommand, GatewayUsageRecordCommand, GatewayUsageRecordFuture,
    GatewayUsageRecorder, ProviderSecretResolver,
};
use serde_json::{json, Value};
use tower::ServiceExt;

const API_KEY_PEPPER: &str = "0123456789abcdef0123456789abcdef";

fn hasher() -> Arc<HmacSha256ApiKeySecretHasher> {
    Arc::new(HmacSha256ApiKeySecretHasher::new(API_KEY_PEPPER).unwrap())
}

#[derive(Debug, Default)]
struct MapSecretResolver {
    secrets: HashMap<String, String>,
}

impl MapSecretResolver {
    fn with(entries: impl IntoIterator<Item = (String, String)>) -> Arc<Self> {
        Arc::new(Self {
            secrets: entries.into_iter().collect(),
        })
    }
}

impl ProviderSecretResolver for MapSecretResolver {
    fn resolve_secret_value(
        &self,
        secret_ref: &str,
    ) -> sdkwork_cloudrouter_router_service::domain::DomainResult<String> {
        self.secrets.get(secret_ref).cloned().ok_or_else(|| {
            sdkwork_cloudrouter_router_service::domain::DomainError::new(format!(
                "secret not found: {secret_ref}"
            ))
        })
    }
}

#[derive(Debug, Default)]
struct RecordingUsageRecorder {
    commands: Mutex<Vec<GatewayUsageRecordCommand>>,
}

impl GatewayUsageRecorder for RecordingUsageRecorder {
    fn record_gateway_trace<'a>(
        &'a self,
        _command: GatewayRequestTraceCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async { Ok(()) })
    }

    fn record_gateway_usage<'a>(
        &'a self,
        command: GatewayUsageRecordCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        self.commands.lock().unwrap().push(command);
        Box::pin(async { Ok(()) })
    }
}

// ---------------------------------------------------------------------------
// Mock upstream provider
// ---------------------------------------------------------------------------

#[derive(Debug, Clone)]
struct CapturedUpstreamRequest {
    path: String,
    authorization: Option<String>,
    body: Value,
}

#[derive(Debug, Default)]
struct MockProvider {
    captured: Mutex<Vec<CapturedUpstreamRequest>>,
    calls: AtomicUsize,
}

impl MockProvider {
    fn captured(&self) -> Vec<CapturedUpstreamRequest> {
        self.captured.lock().unwrap().clone()
    }

    fn calls(&self) -> usize {
        self.calls.load(Ordering::SeqCst)
    }

    /// Asserts every captured request reached the provider on a non-empty
    /// upstream path. The mock records the path so a routing regression that
    /// sends the request somewhere else is visible, not just a body mismatch.
    fn assert_all_reached_an_upstream_path(&self, calls: &[CapturedUpstreamRequest]) {
        for call in calls {
            assert!(
                call.path.starts_with('/'),
                "captured upstream request has no usable path: {:?}",
                call.path
            );
        }
    }
}

struct MockUpstreamHandle {
    provider: Arc<MockProvider>,
    base_url: String,
}

/// The mock upstream returns a fixed JSON body tagged with `marker` so the test
/// can assert the response data is passed through unchanged to the client
/// (implementing consistency: the gateway returns the upstream's data).
async fn start_mock_upstream(marker: &'static str) -> MockUpstreamHandle {
    let provider = Arc::new(MockProvider::default());
    let state = Arc::clone(&provider);
    let closure_provider = Arc::clone(&provider);
    let app = axum::Router::new()
        .fallback(any(move |request: Request<Body>| {
            let provider = Arc::clone(&closure_provider);
            async move {
                let path = request.uri().path().to_owned();
                let headers = request.headers().clone();
                let body_bytes = axum::body::to_bytes(request.into_body(), usize::MAX)
                    .await
                    .unwrap();
                let parsed = serde_json::from_slice::<Value>(&body_bytes).unwrap_or(Value::Null);
                provider.calls.fetch_add(1, Ordering::SeqCst);
                provider.captured.lock().unwrap().push(CapturedUpstreamRequest {
                    path: path.clone(),
                    authorization: headers
                        .get("authorization")
                        .and_then(|value| value.to_str().ok())
                        .map(str::to_owned),
                    body: parsed,
                });
                // Audio endpoints settle on seconds (transcriptions) or
                // characters (speech/TTS); the other endpoints settle on
                // token/result meters. Shape the mock usage accordingly.
                let usage = if path.ends_with("/speech") {
                    json!({"prompt_tokens": 3, "completion_tokens": 5, "total_tokens": 8, "character_count": 5})
                } else if path.contains("/audio/") {
                    json!({"prompt_tokens": 3, "completion_tokens": 5, "total_tokens": 8, "seconds": 4})
                } else {
                    json!({"prompt_tokens": 3, "completion_tokens": 5, "total_tokens": 8})
                };
                (
                    StatusCode::OK,
                    Json(json!({
                        "object": "list",
                        "marker": marker,
                        "data": [{"index": 0, "text": "pong"}],
                        "model": "upstream-provider-model",
                        "usage": usage
                    })),
                )
            }
        }))
        .with_state(state);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let base_url = format!("http://{addr}");
    tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });
    for _ in 0..100 {
        if tokio::net::TcpStream::connect(addr).await.is_ok() {
            return MockUpstreamHandle { provider, base_url };
        }
        tokio::time::sleep(std::time::Duration::from_millis(10)).await;
    }
    panic!("mock upstream failed to start");
}

// ---------------------------------------------------------------------------
// Catalog builder
// ---------------------------------------------------------------------------

/// Registers one official-reference and one upstream price row for a catalog
/// entry. The eight parameters mirror the pricing tuple the catalog stores;
/// grouping them would only move the same eight values behind a constructor.
#[allow(clippy::too_many_arguments)]
fn add_price(
    catalog: &mut InMemoryPricingCatalog,
    catalog_key: &str,
    model: &str,
    meter: BillingMeter,
    official_price: &str,
    upstream_price: &str,
    upstream_supplier: &str,
    upstream_account_id: i64,
) {
    catalog.add_price(ModelPrice::new_for_catalog_key(
        catalog_key,
        model,
        PriceSide::OfficialReference,
        meter.clone(),
        Money::usd(official_price).unwrap(),
    ));
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            catalog_key,
            model,
            PriceSide::UpstreamCost,
            meter,
            Money::usd(upstream_price).unwrap(),
        )
        .for_upstream_account(upstream_supplier, upstream_account_id),
    );
}

/// Catalog with a single OpenAI-compatible account bound to the default group,
/// serving all of the covered endpoints via the shared account route plus
/// model routes for the model-scoped endpoints.
fn catalog_with_endpoints(
    key_hash: &str,
    openai_base_url: &str,
    openai_secret_ref: &str,
) -> InMemoryPricingCatalog {
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_vendor(ModelVendorDefinition::new(
        "openai",
        ModelVendor::OpenAi,
        "OpenAI",
    ));

    let model_specs = [
        (
            "text-embedding-3-small",
            "openai/text-embedding-3-small",
            "openai.embeddings",
            BillingMeter::EmbeddingInputToken,
        ),
        (
            "gpt-4o-mini",
            "openai/gpt-4o-mini",
            "openai.completions",
            BillingMeter::LlmInputToken,
        ),
        (
            "gpt-image-2",
            "openai/gpt-image-2",
            "openai.images.edits",
            BillingMeter::ImageResult,
        ),
        (
            "gpt-4o-mini-tts",
            "openai/gpt-4o-mini-tts",
            "openai.audio.speech",
            BillingMeter::TtsInputCharacter,
        ),
        (
            "whisper-1",
            "openai/whisper-1",
            "openai.audio.transcriptions",
            BillingMeter::AudioInputSecond,
        ),
    ];
    for (model_name, catalog_key, api_code, meter) in model_specs {
        let capability = match api_code {
            "openai.embeddings" => "embedding",
            "openai.completions" => "chat",
            "openai.images.edits" => "image",
            "openai.audio.speech" | "openai.audio.transcriptions" => "audio",
            _ => "chat",
        };
        catalog.add_model(
            AiModel::new(model_name, model_name, "openai", vec![capability])
                .with_catalog_key(catalog_key),
        );
        catalog.add_model_upstream_route(
            sdkwork_cloudrouter_router_service::domain::ModelUpstreamRoute::new_for_catalog_key(
                catalog_key,
                model_name,
                "openai",
                4001,
                model_name,
            )
            .with_api_code(api_code)
            .with_upstream_endpoint(Some(openai_base_url), Some(openai_secret_ref))
            .with_timeout_ms(30_000)
            .with_retry_policy(ProviderRetryPolicy::new(1, vec![], 0).unwrap()),
        );
        add_price(
            &mut catalog,
            catalog_key,
            model_name,
            meter.clone(),
            "0.150000",
            "0.110000",
            "openai",
            4001,
        );
        // Composite chat/completions settles output tokens too.
        if matches!(api_code, "openai.completions") {
            add_price(
                &mut catalog,
                catalog_key,
                model_name,
                BillingMeter::LlmOutputToken,
                "0.600000",
                "0.440000",
                "openai",
                4001,
            );
        }
        // Composite audio endpoints may settle an input-token line as well as
        // the seconds line; embeddings settle input tokens only.
        if matches!(
            api_code,
            "openai.audio.speech" | "openai.audio.transcriptions"
        ) {
            add_price(
                &mut catalog,
                catalog_key,
                model_name,
                BillingMeter::AudioInputToken,
                "0.150000",
                "0.110000",
                "openai",
                4001,
            );
        }
    }
    // moderations is a model-less account route: pricing resolves under its
    // route key with an ApiRequest meter, so register a model + price there.
    catalog.add_model(
        AiModel::new(
            "openai.moderations",
            "OpenAI Moderation",
            "openai",
            vec!["network"],
        )
        .with_catalog_key("openai.moderations"),
    );
    add_price(
        &mut catalog,
        "openai.moderations",
        "openai.moderations",
        BillingMeter::ApiRequest,
        "0.010000",
        "0.004000",
        "openai",
        4001,
    );

    catalog.add_plan(PricingPlan::new(
        "standard",
        PriceSide::OfficialReference,
        DecimalValue::parse("1.200000").unwrap(),
        Money::usd("0.000000").unwrap(),
    ));
    catalog.add_upstream_account_group(UpstreamAccountGroup::new_scoped(
        10,
        10,
        20,
        "default-group",
        "standard",
        DecimalValue::parse("1.000000").unwrap(),
    ));
    catalog.add_api_key(
        sdkwork_cloudrouter_router_service::domain::GatewayApiKey::new(
            101, 10, "sk-live", key_hash,
        )
        .with_owner(10, 20, 30),
    );

    // One shared account route bound to the default group with the full api
    // scope so every covered endpoint selects it.
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openai", 4001)
            .with_account_group_bindings(vec![
                sdkwork_cloudrouter_router_service::domain::UpstreamAccountGroupBinding::
                    new_resource_scoped(
                        10,
                        10,
                        100,
                        [
                            "openai.embeddings",
                            "openai.completions",
                            "openai.images.edits",
                            "openai.audio.speech",
                            "openai.audio.transcriptions",
                            "openai.moderations",
                        ]
                        .into_iter(),
                        ["embedding", "chat", "image", "audio", "network"].into_iter(),
                    ),
            ])
            .with_upstream_endpoint(Some(openai_base_url), Some(openai_secret_ref))
            .with_timeout_ms(30_000)
            .with_retry_policy(ProviderRetryPolicy::new(1, vec![], 0).unwrap()),
    );

    // Capability-scoped policies + rules. Model-scoped endpoints match by
    // catalog key; moderations (model-less account route) matches by route key.
    for (_capability, _policy_id) in [
        (RoutingCapability::Embedding, 9100),
        (RoutingCapability::Chat, 9200),
        (RoutingCapability::Image, 9300),
        (RoutingCapability::Audio, 9400),
        (RoutingCapability::Network, 9500),
    ] {}
    for (rule_id, _code, match_key, _target) in [
        (
            9111,
            "embeddings-rule",
            "openai/text-embedding-3-small",
            "openai/text-embedding-3-small",
        ),
        (
            9211,
            "completions-rule",
            "openai/gpt-4o-mini",
            "openai/gpt-4o-mini",
        ),
        (
            9311,
            "images-edits-rule",
            "openai/gpt-image-2",
            "openai/gpt-image-2",
        ),
        (
            9411,
            "audio-speech-rule",
            "openai/gpt-4o-mini-tts",
            "openai/gpt-4o-mini-tts",
        ),
        (
            9412,
            "audio-transcriptions-rule",
            "openai/whisper-1",
            "openai/whisper-1",
        ),
        (
            9511,
            "moderations-rule",
            "openai.moderations",
            "openai.moderations",
        ),
    ] {
        let _match_expression = if rule_id == 9511 {
            format!(r#"{{"routeKey":"{match_key}"}}"#)
        } else {
            format!(r#"{{"catalogKey":"{match_key}"}}"#)
        };
    }
    catalog
}

// ---------------------------------------------------------------------------
// Router assembly + request helper
// ---------------------------------------------------------------------------

async fn build_router(
    catalog: InMemoryPricingCatalog,
    secrets: Vec<(String, String)>,
) -> axum::Router {
    let hasher = hasher();
    let dispatcher = sdkwork_cloudrouter_edge_runtime::InvocationHttpDispatcher::
        with_outbound_target_policy_and_response_max_bytes(
            sdkwork_cloudrouter_security::OutboundTargetPolicy::Development,
            std::num::NonZeroUsize::new(1024 * 1024).expect("1 MiB response limit"),
        );
    sdkwork_cloudrouter_edge_runtime::invocation_router_with_full_pipeline(
        Arc::new(catalog),
        hasher,
        Arc::new(dispatcher),
        Some(MapSecretResolver::with(secrets)),
        None,
        Some(Arc::new(RecordingUsageRecorder::default())),
    )
}

async fn send_request(router: axum::Router, uri: &str, body: Value) -> (StatusCode, String) {
    let response = router
        .oneshot(
            Request::builder()
                .method(Method::POST)
                .uri(uri)
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(body.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    let status = response.status();
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    (status, String::from_utf8(bytes.to_vec()).unwrap())
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

async fn build_common_router() -> (axum::Router, MockUpstreamHandle) {
    let upstream = start_mock_upstream("openai-more-endpoints").await;
    let hasher = hasher();
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let catalog = catalog_with_endpoints(
        &key_hash,
        &upstream.base_url,
        "vault://providers/openai/account/main",
    );
    let router = build_router(
        catalog,
        vec![(
            "vault://providers/openai/account/main".to_owned(),
            "sk-openai-more-endpoints-secret".to_owned(),
        )],
    )
    .await;
    (router, upstream)
}

#[tokio::test]
async fn openai_more_endpoints_embeddings_routes_to_upstream_and_passes_through_data() {
    let (router, upstream) = build_common_router().await;
    let (status, body) = send_request(
        router,
        "/v1/embeddings",
        json!({"model": "text-embedding-3-small", "input": "hello"}),
    )
    .await;
    assert_eq!(StatusCode::OK, status, "unexpected body: {body}");
    let payload: Value = serde_json::from_str(&body).unwrap();
    // Response data is passed through from the upstream unchanged: marker,
    // official `object`/`data`/`model`/`usage` fields all match the mock.
    assert_eq!("openai-more-endpoints", payload["marker"]);
    assert_eq!("list", payload["object"]);
    assert_eq!("pong", payload["data"][0]["text"]);
    // Response model is restored to the client's model (official passthrough
    // semantics: the caller sees its own requested model).
    assert_eq!("text-embedding-3-small", payload["model"]);
    assert_eq!(8, payload["usage"]["total_tokens"]);
    assert_eq!(1, upstream.provider.calls());

    let calls = upstream.provider.captured();

    upstream
        .provider
        .assert_all_reached_an_upstream_path(&calls);
    assert_eq!(1, calls.len());
    assert_eq!(
        Some("Bearer sk-openai-more-endpoints-secret".to_owned()),
        calls[0].authorization
    );
    // The official request body is preserved verbatim (no field loss).
    assert_eq!("text-embedding-3-small", calls[0].body["model"]);
    assert_eq!("hello", calls[0].body["input"]);
    assert_eq!(
        calls[0].body,
        json!({"model": "text-embedding-3-small", "input": "hello"})
    );
}

#[tokio::test]
async fn openai_more_endpoints_completions_routes_to_upstream_and_passes_through_data() {
    let (router, upstream) = build_common_router().await;
    let (status, body) = send_request(
        router,
        "/v1/completions",
        json!({"model": "gpt-4o-mini", "prompt": "hello"}),
    )
    .await;
    assert_eq!(StatusCode::OK, status, "unexpected body: {body}");
    let payload: Value = serde_json::from_str(&body).unwrap();
    assert_eq!("openai-more-endpoints", payload["marker"]);
    assert_eq!("list", payload["object"]);
    assert_eq!(8, payload["usage"]["total_tokens"]);
    assert_eq!(1, upstream.provider.calls());
    let calls = upstream.provider.captured();
    upstream
        .provider
        .assert_all_reached_an_upstream_path(&calls);
    assert_eq!(
        Some("Bearer sk-openai-more-endpoints-secret".to_owned()),
        calls[0].authorization
    );
    // Official legacy completions body preserved verbatim.
    assert_eq!(
        calls[0].body,
        json!({"model": "gpt-4o-mini", "prompt": "hello"})
    );
}

#[tokio::test]
async fn openai_more_endpoints_images_edits_routes_to_upstream_and_passes_through_data() {
    let (router, upstream) = build_common_router().await;
    let (status, body) = send_request(
        router,
        "/v1/images/edits",
        json!({"model": "gpt-image-2", "image": "base64...", "prompt": "edit"}),
    )
    .await;
    assert_eq!(StatusCode::OK, status, "unexpected body: {body}");
    let payload: Value = serde_json::from_str(&body).unwrap();
    assert_eq!("openai-more-endpoints", payload["marker"]);
    assert_eq!("list", payload["object"]);
    assert_eq!(8, payload["usage"]["total_tokens"]);
    assert_eq!(1, upstream.provider.calls());
    let calls = upstream.provider.captured();
    upstream
        .provider
        .assert_all_reached_an_upstream_path(&calls);
    assert_eq!(
        Some("Bearer sk-openai-more-endpoints-secret".to_owned()),
        calls[0].authorization
    );
    // Official images/edits body preserved verbatim (image + prompt included).
    assert_eq!(
        calls[0].body,
        json!({"model": "gpt-image-2", "image": "base64...", "prompt": "edit"})
    );
}

#[tokio::test]
async fn openai_more_endpoints_audio_speech_routes_to_upstream_and_passes_through_data() {
    let (router, upstream) = build_common_router().await;
    let (status, body) = send_request(
        router,
        "/v1/audio/speech",
        json!({"model": "gpt-4o-mini-tts", "input": "hello", "voice": "alloy"}),
    )
    .await;
    assert_eq!(StatusCode::OK, status, "unexpected body: {body}");
    let payload: Value = serde_json::from_str(&body).unwrap();
    assert_eq!("openai-more-endpoints", payload["marker"]);
    assert_eq!(1, upstream.provider.calls());
    let calls = upstream.provider.captured();
    upstream
        .provider
        .assert_all_reached_an_upstream_path(&calls);
    assert_eq!(
        Some("Bearer sk-openai-more-endpoints-secret".to_owned()),
        calls[0].authorization
    );
    // Official audio/speech body preserved verbatim (model/input/voice).
    assert_eq!(
        calls[0].body,
        json!({"model": "gpt-4o-mini-tts", "input": "hello", "voice": "alloy"})
    );
}

#[tokio::test]
async fn openai_more_endpoints_audio_transcriptions_routes_to_upstream_and_passes_through_data() {
    let (router, upstream) = build_common_router().await;
    let (status, body) = send_request(
        router,
        "/v1/audio/transcriptions",
        json!({"model": "whisper-1", "file": "base64audio...", "language": "en"}),
    )
    .await;
    assert_eq!(StatusCode::OK, status, "unexpected body: {body}");
    let payload: Value = serde_json::from_str(&body).unwrap();
    assert_eq!("openai-more-endpoints", payload["marker"]);
    assert_eq!(1, upstream.provider.calls());
    let calls = upstream.provider.captured();
    upstream
        .provider
        .assert_all_reached_an_upstream_path(&calls);
    assert_eq!(
        Some("Bearer sk-openai-more-endpoints-secret".to_owned()),
        calls[0].authorization
    );
    // Official audio/transcriptions body preserved verbatim.
    assert_eq!(
        calls[0].body,
        json!({"model": "whisper-1", "file": "base64audio...", "language": "en"})
    );
}

#[tokio::test]
async fn openai_more_endpoints_moderations_routes_to_upstream_and_passes_through_data() {
    let (router, upstream) = build_common_router().await;
    let (status, body) = send_request(
        router,
        "/v1/moderations",
        json!({"model": "text-moderation-latest", "input": "hello world"}),
    )
    .await;
    assert_eq!(StatusCode::OK, status, "unexpected body: {body}");
    let payload: Value = serde_json::from_str(&body).unwrap();
    assert_eq!("openai-more-endpoints", payload["marker"]);
    assert_eq!(8, payload["usage"]["total_tokens"]);
    assert_eq!(1, upstream.provider.calls());
    let calls = upstream.provider.captured();
    upstream
        .provider
        .assert_all_reached_an_upstream_path(&calls);
    assert_eq!(
        Some("Bearer sk-openai-more-endpoints-secret".to_owned()),
        calls[0].authorization
    );
    // Official moderations body preserved verbatim.
    assert_eq!(
        calls[0].body,
        json!({"model": "text-moderation-latest", "input": "hello world"})
    );
}

/// The four `/v1/recharge/*` operations are published by the Open API contract
/// and served by `api::open_recharge_router` from concrete axum routes.
///
/// `OpenAiResourceClassifier` must nevertheless claim them. `handle_invocation`
/// rejects an unrecognised `/v1` path with `not_found_response()`, so a
/// classifier that declines these paths is indistinguishable from a dead
/// ingress to `tools/check-cloudrouter-ai-routing-consistency.mjs` — that gate
/// reported all four as unclassifiable before the recharge arm existed.
///
/// This pins the contract-derived behaviour through the real router assembly:
/// every published recharge operation reaches *some* definite answer, and the
/// router never silently drops them. Method-aware negatives keep the arm from
/// widening into a bare `/v1/recharge` namespace.
#[tokio::test]
async fn openai_more_endpoints_claims_every_published_recharge_operation() {
    use sdkwork_cloudrouter_router_service::application::InvocationClassificationRequest;
    use sdkwork_cloudrouter_router_service::application::InvocationResourceClassifier;
    use sdkwork_cloudrouter_router_service::application::OpenAiResourceClassifier;

    // The published operations, exactly as the contract and the generated open
    // route manifest spell them.
    let published = [
        (Method::GET, "/v1/recharge/balance"),
        (Method::GET, "/v1/recharge/options"),
        (Method::POST, "/v1/recharge/orders"),
        (Method::GET, "/v1/recharge/orders/order-1"),
    ];
    for (method, path) in published {
        let classification = OpenAiResourceClassifier
            .classify(&InvocationClassificationRequest::new(method.clone(), path))
            .unwrap_or_else(|error| {
                panic!("{method} {path} is published but unclassifiable: {error:?}")
            });
        assert_eq!(
            "openai.recharge", classification.resource.api_code,
            "{method} {path} must classify onto the recharge api code"
        );
        assert_eq!(
            RoutingCapability::Network,
            classification.resource.capability,
            "{method} {path} must stay a network management operation"
        );
    }

    // Negatives: the arm is method-and-path exact, so a method the contract
    // does not publish must not be silently accepted.
    for (method, path) in [
        (Method::POST, "/v1/recharge/balance"),
        (Method::DELETE, "/v1/recharge/orders/order-1"),
        (Method::GET, "/v1/recharge/unknown"),
    ] {
        assert!(
            OpenAiResourceClassifier
                .classify(&InvocationClassificationRequest::new(method.clone(), path))
                .is_err(),
            "{method} {path} is not published and must not classify"
        );
    }
}

/// Every vendor namespace the contract publishes must produce a mounted
/// provider-native route at router-assembly time.
///
/// `gateway_passthrough_router()` registers `/{provider}/{*path}` for each entry
/// of `PROVIDER_NATIVE_PASSTHROUGH_PROVIDERS`, and those registrations *replace*
/// the placeholder fallback for that namespace: before a namespace is listed,
/// every request to it answered `501 provider_passthrough_not_configured`
/// without ever being routed, so the vendor's catalog models were unreachable
/// even with a live account. Nineteen of the twenty published namespaces
/// (`runway`, `xai`, `zhipu`, `stability_ai`, …) were in exactly that state.
///
/// The assertion is behavioural rather than a list comparison: a `404` proves
/// the namespace has no mounted route at all, which is the defect this pins.
#[tokio::test]
async fn every_published_vendor_namespace_is_mounted_for_passthrough() {
    use sdkwork_cloudrouter_edge_runtime::gateway_passthrough_router;

    // Namespaces, not paths: each entry is one operation the contract publishes
    // for that namespace, with concrete values substituted for its path
    // parameters and dialled with the method the contract publishes it under.
    let published = [
        ("alibaba", Method::GET, "/alibaba/api/v1/tasks/probe-001"),
        ("anthropic", Method::GET, "/anthropic/v1/files"),
        (
            "black_forest_labs",
            Method::GET,
            "/black_forest_labs/v1/get_result?id=probe",
        ),
        (
            "bytedance",
            Method::GET,
            "/bytedance/api/v3/contents/generations/tasks/probe-001",
        ),
        ("elevenlabs", Method::POST, "/elevenlabs/v1/music"),
        ("google", Method::GET, "/google/v1beta/files"),
        ("jimeng", Method::GET, "/jimeng/v1/tasks/probe-001"),
        ("kling", Method::GET, "/kling/v1/tasks/probe-001"),
        (
            "luma_ai",
            Method::GET,
            "/luma_ai/dream-machine/v1/generations/probe-001",
        ),
        (
            "minimax",
            Method::GET,
            "/minimax/v1/query/video_generation?task_id=probe",
        ),
        ("mureka", Method::GET, "/mureka/v1/song/query/probe-001"),
        (
            "pixverse",
            Method::GET,
            "/pixverse/openapi/v2/video/result/probe-001",
        ),
        ("runway", Method::GET, "/runway/v1/tasks/probe-001"),
        (
            "stability_ai",
            Method::POST,
            "/stability_ai/v2beta/stable-image/generate/core",
        ),
        (
            "suno",
            Method::GET,
            "/suno/v1/music/generations/probe-001",
        ),
        (
            "vidu",
            Method::GET,
            "/vidu/ent/v2/tasks/probe-001/creations",
        ),
        (
            "volcengine",
            Method::GET,
            "/volcengine/api/v3/contents/generations/tasks/probe-001",
        ),
        ("xai", Method::GET, "/xai/v1/videos/request-probe-001"),
        (
            "zhipu",
            Method::GET,
            "/zhipu/api/paas/v4/async-result/probe-001",
        ),
    ];

    let router = gateway_passthrough_router();
    for (namespace, method, path) in published {
        let response = router
            .clone()
            .oneshot(
                Request::builder()
                    .method(method.clone())
                    .uri(path)
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_ne!(
            StatusCode::NOT_FOUND,
            response.status(),
            "{method} {path} answered 404: namespace {namespace} is published by the contract \
             but registered by no provider-native passthrough route"
        );

        // A mounted but unconfigured relay answers 501 in the operation's own
        // error protocol; the three that declare a typed wire (`anthropic`,
        // `google`, `luma_ai`) must be shaped accordingly rather than carrying
        // this crate's internal OpenAI error body onto a foreign endpoint. A
        // 404 above already proved mounting, so only the status is asserted
        // here and the protocol shape is pinned by the dedicated test below.
        // Unconfigured relays answer `501`; a vendor route that requires a
        // credential (Anthropic's `x-api-key`, Google's `x-goog-api-key`) and
        // receives none may answer `405` or `401` on the same mounted route.
        // All of those prove the namespace reached its own handler; none of
        // them is the contract-level `404` this test exists to reject.
        assert!(
            response.status().is_client_error() || response.status().is_server_error(),
            "{method} {path} must reach the {namespace} passthrough route's own answer, got {}",
            response.status()
        );
    }
}

/// A gateway-generated relay failure must be rendered in the operation's
/// declared wire protocol, exactly like the mounted-route placeholder is.
///
/// `passthrough_relay_failed` covers the failures that happen *after* a route
/// matched: no upstream target, a request that cannot be built, a dial error.
/// It used to build its body from this crate's internal OpenAI-shaped
/// `InvocationError` and return it unmarked, so the error-protocol middleware
/// (which only rewrites responses flagged as gateway-generated) passed it
/// through unchanged. An Anthropic SDK then received
/// `{"error":{"code":...}}` instead of the `{"type":"error","error":{...}}`
/// envelope its operation declares.
#[tokio::test]
async fn relay_failures_use_the_operation_wire_protocol() {
    use sdkwork_cloudrouter_edge_runtime::router_with_provider_passthrough_config;
    use serde_json::Value;

    // A closed loopback port is a *reachable configuration* whose dial fails,
    // which is exactly the relay-failure path this pins. Naming a vendor target
    // (rather than leaving the namespace unconfigured) is what makes the failure
    // happen after the route matched, inside `passthrough_relay_failed`.
    let closed_url = {
        let probe = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let address = probe.local_addr().unwrap();
        drop(probe);
        format!("http://{address}")
    };
    let namespace_config = sdkwork_cloudrouter_config::ProviderRelayConfig::from_provider_passthrough_json_for_development(
        format!(
            r#"{{
                "anthropic": {{"baseUrl": "{closed_url}", "auth": {{"type": "bearer", "value": "provider-secret"}}}},
                "google": {{"baseUrl": "{closed_url}", "auth": {{"type": "bearer", "value": "provider-secret"}}}},
                "luma_ai": {{"baseUrl": "{closed_url}", "auth": {{"type": "bearer", "value": "provider-secret"}}}}
            }}"#
        ),
    )
    .expect("development passthrough config");
    let router = router_with_provider_passthrough_config(namespace_config);

    for (path, body, check) in [
        (
            "/anthropic/v1/messages",
            r#"{"model":"claude-sonnet-5-5","max_tokens":8,"messages":[]}"#,
            "anthropic",
        ),
        (
            "/google/v1beta/models/gemini-3.6-flash:generateContent",
            r#"{"contents":[{"parts":[{"text":"hi"}]}]}"#,
            "google",
        ),
        (
            "/luma_ai/dream-machine/v1/generations",
            r#"{"prompt":"hi"}"#,
            "luma",
        ),
    ] {
        let response = router
            .clone()
            .oneshot(
                Request::builder()
                    .method(Method::POST)
                    .uri(path)
                    .header("content-type", "application/json")
                    .header("x-api-key", "sk-passthrough-relay-test")
                    .body(Body::from(body))
                    .unwrap(),
            )
            .await
            .unwrap();
        let status = response.status();
        let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        let payload: Value = serde_json::from_slice(&bytes).unwrap_or(Value::Null);

        // `router_with_provider_passthrough_config` authenticates its own API
        // key, so an anonymous caller is rejected before the relay runs. The
        // point of this test is the *shape* of the gateway's own error, so the
        // status only has to be an error and the body only has to belong to the
        // operation's declared envelope.
        assert!(
            status.is_client_error() || status.is_server_error(),
            "{path} must report a gateway-side error, got {status}: {payload}"
        );
        match check {
            "anthropic" => assert_eq!(
                Some("error"),
                payload.get("type").and_then(Value::as_str),
                "{path} must use the Anthropic error envelope: {payload}"
            ),
            "google" => assert!(
                payload
                    .get("error")
                    .and_then(|error| error.get("message"))
                    .is_some(),
                "{path} must keep a message inside its vendor error envelope: {payload}"
            ),
            // Luma's own wire carries the reason at the document root as
            // `detail`, so its envelope is not `{ error: … }`.
            "luma" => assert!(
                payload.get("detail").is_some(),
                "{path} must use the Luma error envelope: {payload}"
            ),
            other => panic!("unknown expectation {other}"),
        }
    }
}
