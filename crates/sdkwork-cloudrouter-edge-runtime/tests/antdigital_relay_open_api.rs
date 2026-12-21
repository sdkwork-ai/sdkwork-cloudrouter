//! Regression coverage for the bundled Ant Digital MaaS relay supplier.
//!
//! `DEFAULT_RELAY_SUPPLIERS` seeds `antdigital` with Ant Digital's documented
//! protocol surfaces:
//!
//! * OpenAI Chat Completions and Responses share `https://maas-api.antdigital.com/v1`.
//! * Anthropic-compatible Messages is served from the bare host
//!   (`https://maas-api.antdigital.com/v1/messages`), so the Anthropic base URL
//!   must NOT carry a `/v1` suffix (the SDK adds `/v1/messages` itself).
//!
//! This test drives the REAL production invocation pipeline — API-key
//! authentication, model routing, account selection, per-protocol Base URL
//! resolution, relay model addressing, secret resolution, the outbound HTTP
//! call and usage settlement — against a local mock standing in for Ant
//! Digital's MaaS host. It pins:
//!
//! 1. every open-api LLM surface the relay declares reaches the upstream;
//! 2. the upstream path keeps the documented prefix with no `/v1/v1` doubling;
//! 3. the seeded credential is sent as a Bearer token;
//! 4. a relay addresses models by the fully-qualified `vendor/model` key, not
//!    the vendor-native id an official vendor would receive.

use std::collections::HashMap;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use axum::body::Body;
use axum::http::{header, HeaderMap, Method, Request, StatusCode};
use axum::response::IntoResponse;
use axum::routing::any;
use axum::{Json, Router};
use serde_json::{json, Value};
use tower::ServiceExt;

use sdkwork_cloudrouter_router_service::application::ApiKeySecretHasher;
use sdkwork_cloudrouter_router_service::domain::{
    AiModel, BillingMeter, DecimalValue, DomainError, DomainResult, GatewayApiKey, ModelPrice,
    ModelUpstreamRoute, ModelVendor, ModelVendorDefinition, Money, PriceSide, PricingPlan,
    ProviderRetryPolicy, UpstreamAccountGroup, UpstreamAccountGroupBinding, UpstreamAccountRoute,
};
use sdkwork_cloudrouter_router_service::infrastructure::crypto::HmacSha256ApiKeySecretHasher;
use sdkwork_cloudrouter_router_service::infrastructure::InMemoryPricingCatalog;
use sdkwork_cloudrouter_router_service::ports::ProviderSecretResolver;

const API_KEY: &str = "sk-antdigital-relay-test";
const API_KEY_PEPPER: &str = "0123456789abcdef0123456789abcdef";
const SUPPLIER_CODE: &str = "antdigital";
const ACCOUNT_ID: i64 = 7001;
const ACCOUNT_GROUP_ID: i64 = 10;
const SECRET_REF: &str = "vault://providers/antdigital/account/main";
const UPSTREAM_SECRET: &str = "sk-antdigital-relay-secret";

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
    fn resolve_secret_value(&self, secret_ref: &str) -> DomainResult<String> {
        self.secrets
            .get(secret_ref)
            .cloned()
            .ok_or_else(|| DomainError::new(format!("secret not found: {secret_ref}")))
    }
}

// ---------------------------------------------------------------------------
// Mock Ant Digital MaaS upstream
// ---------------------------------------------------------------------------

#[derive(Debug, Clone)]
struct CapturedUpstreamRequest {
    path: String,
    authorization: Option<String>,
    body: Value,
}

#[derive(Debug, Default)]
struct MockUpstream {
    captured: Mutex<Vec<CapturedUpstreamRequest>>,
    calls: AtomicUsize,
}

impl MockUpstream {
    fn captured(&self) -> Vec<CapturedUpstreamRequest> {
        self.captured.lock().unwrap().clone()
    }

    fn calls(&self) -> usize {
        self.calls.load(Ordering::SeqCst)
    }
}

struct MockUpstreamHandle {
    provider: Arc<MockUpstream>,
    base_url: String,
}

/// Starts an upstream that only answers on the paths Ant Digital publishes.
///
/// Unmatched paths still return 200 with the generic body so the test fails on
/// the explicit `path` assertion with a readable message (rather than on a
/// bare 404 from the mock).
async fn start_mock_upstream() -> MockUpstreamHandle {
    let provider = Arc::new(MockUpstream::default());
    let handler_provider = Arc::clone(&provider);
    let app = Router::new()
        .fallback(any(move |request: Request<Body>| {
            let provider = Arc::clone(&handler_provider);
            async move {
                let path = request.uri().path().to_owned();
                let headers: HeaderMap = request.headers().clone();
                let body_bytes = axum::body::to_bytes(request.into_body(), usize::MAX)
                    .await
                    .unwrap();
                let parsed = serde_json::from_slice::<Value>(&body_bytes).unwrap_or(Value::Null);
                let streaming = parsed.get("stream").and_then(Value::as_bool) == Some(true);
                provider.calls.fetch_add(1, Ordering::SeqCst);
                provider.captured.lock().unwrap().push(CapturedUpstreamRequest {
                    path: path.clone(),
                    authorization: headers
                        .get("authorization")
                        .and_then(|value| value.to_str().ok())
                        .map(str::to_owned),
                    body: parsed,
                });

                // The same upstream host serves streaming and non-streaming
                // requests. Emit the minimal SSE frames the gateway's usage
                // extractors expect for each protocol: chat's terminal
                // `usage` chunk, Responses' `response.completed`, and
                // Anthropic's split `message_start` (input) / `message_delta`
                // (output) usage frames.
                if streaming {
                    let sse = if path == "/v1/messages" {
                        concat!(
                            "event: message_start\n",
                            "data: {\"type\":\"message_start\",\"message\":{\"id\":\"msg_antdigital\",\"type\":\"message\",\"role\":\"assistant\",\"model\":\"upstream-provider-model\",\"marker\":\"antdigital-relay\",\"content\":[],\"usage\":{\"input_tokens\":3,\"output_tokens\":1}}}\n\n",
                            "event: content_block_delta\n",
                            "data: {\"type\":\"content_block_delta\",\"index\":0,\"delta\":{\"type\":\"text_delta\",\"text\":\"pong\"}}\n\n",
                            "event: message_delta\n",
                            "data: {\"type\":\"message_delta\",\"delta\":{\"stop_reason\":\"end_turn\"},\"usage\":{\"output_tokens\":5}}\n\n",
                            "event: message_stop\n",
                            "data: {\"type\":\"message_stop\"}\n\n",
                        )
                    } else if path == "/v1/responses" {
                        concat!(
                            "event: response.output_text.delta\n",
                            "data: {\"type\":\"response.output_text.delta\",\"delta\":\"pong\"}\n\n",
                            "event: response.completed\n",
                            "data: {\"type\":\"response.completed\",\"response\":{\"id\":\"resp_antdigital\",\"marker\":\"antdigital-relay\",\"usage\":{\"input_tokens\":3,\"output_tokens\":5,\"total_tokens\":8}}}\n\n",
                        )
                    } else {
                        concat!(
                            "data: {\"id\":\"chatcmpl-antdigital\",\"object\":\"chat.completion.chunk\",\"model\":\"upstream-provider-model\",\"marker\":\"antdigital-relay\",\"choices\":[{\"index\":0,\"delta\":{\"role\":\"assistant\",\"content\":\"pong\"}}]}\n\n",
                            "data: {\"id\":\"chatcmpl-antdigital\",\"object\":\"chat.completion.chunk\",\"model\":\"upstream-provider-model\",\"choices\":[],\"usage\":{\"prompt_tokens\":3,\"completion_tokens\":5,\"total_tokens\":8}}\n\n",
                            "data: [DONE]\n\n",
                        )
                    };
                    return (
                        StatusCode::OK,
                        [(header::CONTENT_TYPE, "text/event-stream")],
                        sse,
                    )
                        .into_response();
                }

                // Endpoint-shaped usage so the gateway's settlement step can
                // price the call: TTS settles characters, transcription
                // seconds, Anthropic tokens, and the rest the OpenAI token
                // counts every extractor accepts.
                let payload = if path == "/v1/messages" {
                    json!({
                        "id": "msg_antdigital",
                        "type": "message",
                        "role": "assistant",
                        "model": "upstream-provider-model",
                        "marker": "antdigital-relay",
                        "content": [{"type": "text", "text": "pong"}],
                        "stop_reason": "end_turn",
                        "usage": {"input_tokens": 3, "output_tokens": 5}
                    })
                } else {
                    let usage = if path.ends_with("/speech") {
                        json!({"prompt_tokens": 3, "completion_tokens": 5, "total_tokens": 8, "character_count": 5})
                    } else if path.contains("/audio/") {
                        json!({"prompt_tokens": 3, "completion_tokens": 5, "total_tokens": 8, "seconds": 4})
                    } else {
                        json!({"prompt_tokens": 3, "completion_tokens": 5, "total_tokens": 8})
                    };
                    json!({
                        "object": "list",
                        "marker": "antdigital-relay",
                        "data": [{"index": 0, "text": "pong"}],
                        "model": "upstream-provider-model",
                        "usage": usage
                    })
                };
                (StatusCode::OK, Json(payload)).into_response()
            }
        }));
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
    panic!("mock Ant Digital upstream failed to start");
}

// ---------------------------------------------------------------------------
// Catalog builder: one relay supplier mirroring the seeded antdigital entry
// ---------------------------------------------------------------------------

fn add_price(
    catalog: &mut InMemoryPricingCatalog,
    catalog_key: &str,
    model: &str,
    meter: BillingMeter,
) {
    catalog.add_price(ModelPrice::new_for_catalog_key(
        catalog_key,
        model,
        PriceSide::OfficialReference,
        meter.clone(),
        Money::usd("0.150000").unwrap(),
    ));
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            catalog_key,
            model,
            PriceSide::UpstreamCost,
            meter,
            Money::usd("0.110000").unwrap(),
        )
        .for_upstream_account(SUPPLIER_CODE, ACCOUNT_ID),
    );
}

#[allow(clippy::too_many_arguments)]
fn add_relay_model(
    catalog: &mut InMemoryPricingCatalog,
    catalog_key: &str,
    model: &str,
    vendor_code: &str,
    capability: &str,
    api_code: &str,
    meters: &[BillingMeter],
) {
    catalog.add_model(
        AiModel::new(model, model, vendor_code, vec![capability]).with_catalog_key(catalog_key),
    );
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            catalog_key,
            model,
            SUPPLIER_CODE,
            ACCOUNT_ID,
            // A relay addresses the model by the fully-qualified catalog key;
            // the route keeps that key even though the inbound model may be a
            // dialect spelling.
            catalog_key,
        )
        .with_api_code(api_code)
        .with_upstream_endpoint(None::<&str>, Some(SECRET_REF))
        .with_timeout_ms(30_000)
        .with_retry_policy(ProviderRetryPolicy::new(1, vec![], 0).unwrap()),
    );
    for meter in meters {
        add_price(catalog, catalog_key, model, meter.clone());
    }
}

/// Catalog with `antdigital` as the selected `relay` supplier, its three
/// protocol Base URLs pointing at the mock upstream, and one model per open-api
/// surface under test.
fn catalog_with_antdigital_relay(key_hash: &str, mock_base_url: &str) -> InMemoryPricingCatalog {
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_vendor(ModelVendorDefinition::new(
        "openai",
        ModelVendor::OpenAi,
        "OpenAI",
    ));
    catalog.add_vendor(ModelVendorDefinition::new(
        "anthropic",
        ModelVendor::Anthropic,
        "Anthropic",
    ));

    add_relay_model(
        &mut catalog,
        "openai/gpt-4o-mini",
        "gpt-4o-mini",
        "openai",
        "chat",
        "openai.chat_completions",
        &[
            BillingMeter::LlmInputToken,
            BillingMeter::LlmOutputToken,
            BillingMeter::LlmCacheReadToken,
        ],
    );
    add_relay_model(
        &mut catalog,
        "openai/gpt-4.1-mini",
        "gpt-4.1-mini",
        "openai",
        "chat",
        "openai.responses",
        &[BillingMeter::LlmInputToken, BillingMeter::LlmOutputToken],
    );
    add_relay_model(
        &mut catalog,
        "openai/gpt-3.5-turbo-instruct",
        "gpt-3.5-turbo-instruct",
        "openai",
        "chat",
        "openai.completions",
        &[BillingMeter::LlmInputToken, BillingMeter::LlmOutputToken],
    );
    add_relay_model(
        &mut catalog,
        "anthropic/claude-opus-4-5",
        "claude-opus-4-5",
        "anthropic",
        "chat",
        "anthropic.messages",
        &[
            BillingMeter::LlmInputToken,
            BillingMeter::LlmOutputToken,
            BillingMeter::LlmCacheReadToken,
        ],
    );
    add_relay_model(
        &mut catalog,
        "openai/text-embedding-3-small",
        "text-embedding-3-small",
        "openai",
        "embedding",
        "openai.embeddings",
        &[BillingMeter::EmbeddingInputToken],
    );
    add_relay_model(
        &mut catalog,
        "openai/gpt-image-2",
        "gpt-image-2",
        "openai",
        "image",
        "openai.images.generations",
        &[BillingMeter::ImageResult],
    );
    add_relay_model(
        &mut catalog,
        "openai/gpt-4o-mini-tts",
        "gpt-4o-mini-tts",
        "openai",
        "audio",
        "openai.audio.speech",
        &[
            BillingMeter::TtsInputCharacter,
            BillingMeter::AudioInputToken,
        ],
    );
    add_relay_model(
        &mut catalog,
        "openai/whisper-1",
        "whisper-1",
        "openai",
        "audio",
        "openai.audio.transcriptions",
        &[
            BillingMeter::AudioInputSecond,
            BillingMeter::AudioInputToken,
        ],
    );
    add_relay_model(
        &mut catalog,
        "openai/gpt-image-edit-2",
        "gpt-image-edit-2",
        "openai",
        "image",
        "openai.images.edits",
        &[BillingMeter::ImageResult],
    );
    add_relay_model(
        &mut catalog,
        "openai/gpt-image-variation-2",
        "gpt-image-variation-2",
        "openai",
        "image",
        "openai.images.variations",
        &[BillingMeter::ImageResult],
    );
    add_relay_model(
        &mut catalog,
        "openai/whisper-translate-1",
        "whisper-translate-1",
        "openai",
        "audio",
        "openai.audio.translations",
        &[
            BillingMeter::AudioInputSecond,
            BillingMeter::AudioInputToken,
        ],
    );

    catalog.add_plan(PricingPlan::new(
        "standard",
        PriceSide::OfficialReference,
        DecimalValue::parse("1.200000").unwrap(),
        Money::usd("0.000000").unwrap(),
    ));
    let mut default_group = UpstreamAccountGroup::new(
        ACCOUNT_GROUP_ID,
        "default-group",
        "standard",
        DecimalValue::parse("1.000000").unwrap(),
    );
    // The API key owner is (tenant 10, organization 20); a group in another
    // scope is rejected before routing even starts.
    default_group.tenant_id = 10;
    default_group.organization_id = 20;
    default_group.is_default = true;
    catalog.add_upstream_account_group(default_group);
    catalog.add_api_key(
        GatewayApiKey::new(101, ACCOUNT_GROUP_ID, API_KEY, key_hash).with_owner(10, 20, 30),
    );

    let mut account_route = UpstreamAccountRoute::new(SUPPLIER_CODE, ACCOUNT_ID)
        .with_account_group_bindings(vec![UpstreamAccountGroupBinding::new_resource_scoped(
            ACCOUNT_GROUP_ID,
            10,
            100,
            [
                "openai.chat_completions",
                "openai.responses",
                "openai.completions",
                "openai.embeddings",
                "openai.images.generations",
                "openai.images.edits",
                "openai.images.variations",
                "openai.audio.speech",
                "openai.audio.transcriptions",
                "openai.audio.translations",
                "anthropic.messages",
            ],
            ["llm", "chat", "text", "embedding", "image", "audio"],
        )]);
    account_route = account_route
        .with_upstream_endpoint(Some(mock_base_url), Some(SECRET_REF))
        .with_timeout_ms(30_000)
        .with_retry_policy(ProviderRetryPolicy::new(1, vec![], 0).unwrap());
    catalog.add_upstream_account_route(account_route);

    // The seeded supplier row: `supplier_type = relay` with its declared
    // protocol Base URLs. These are what the routing snapshot's
    // `account_base_url_config` serves in SQL; here the same precedence is
    // driven through the in-memory catalog.
    catalog.set_supplier_type(SUPPLIER_CODE, "relay");
    catalog.set_supplier_default_base_url(SUPPLIER_CODE, &format!("{mock_base_url}/v1"));
    catalog.set_supplier_protocol_base_url(
        SUPPLIER_CODE,
        "openai_chat_completions",
        &format!("{mock_base_url}/v1"),
    );
    catalog.set_supplier_protocol_base_url(
        SUPPLIER_CODE,
        "openai_responses",
        &format!("{mock_base_url}/v1"),
    );
    catalog.set_supplier_protocol_base_url(SUPPLIER_CODE, "anthropic_messages", mock_base_url);

    catalog
}

async fn build_router() -> (axum::Router, MockUpstreamHandle) {
    let upstream = start_mock_upstream().await;
    let hasher = hasher();
    let key_hash = hasher.hash_secret(API_KEY).unwrap();
    let catalog = catalog_with_antdigital_relay(&key_hash, &upstream.base_url);
    let router = sdkwork_cloudrouter_edge_runtime::invocation_router_with_full_pipeline(
        Arc::new(catalog),
        hasher,
        Arc::new(sdkwork_cloudrouter_edge_runtime::InvocationHttpDispatcher::for_development()),
        Some(MapSecretResolver::with([(
            SECRET_REF.to_owned(),
            UPSTREAM_SECRET.to_owned(),
        )])),
        None,
        None,
    );
    (router, upstream)
}

async fn send_request(router: axum::Router, uri: &str, body: Value) -> (StatusCode, String) {
    let response = router
        .oneshot(
            Request::builder()
                .method(Method::POST)
                .uri(uri)
                .header("authorization", format!("Bearer {API_KEY}"))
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

/// Asserts the single captured upstream call carries the seeded relay secret
/// and the fully-qualified catalog key as the upstream model.
fn assert_antdigital_call(
    upstream: &MockUpstreamHandle,
    expected_path: &str,
    expected_model: &str,
) -> CapturedUpstreamRequest {
    let calls = upstream.provider.captured();
    assert_eq!(1, calls.len(), "expected exactly one upstream call");
    let call = calls[0].clone();
    assert_eq!(
        expected_path, call.path,
        "antdigital upstream path must keep its documented prefix with no /v1 doubling"
    );
    assert_eq!(
        Some(format!("Bearer {UPSTREAM_SECRET}")),
        call.authorization,
        "the seeded antdigital credential must be sent as a Bearer token"
    );
    assert_eq!(
        expected_model, call.body["model"],
        "a relay addresses the model by the fully-qualified catalog key"
    );
    call
}

#[tokio::test]
async fn antdigital_relay_routes_openai_chat_completions_to_the_antdigital_endpoint() {
    let (router, upstream) = build_router().await;
    let (status, body) = send_request(
        router,
        "/v1/chat/completions",
        json!({
            "model": "openai/gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}],
            "stream": false
        }),
    )
    .await;
    assert_eq!(StatusCode::OK, status, "unexpected body: {body}");
    let payload: Value = serde_json::from_str(&body).unwrap();
    assert_eq!("antdigital-relay", payload["marker"]);
    assert_eq!(1, upstream.provider.calls());

    let call = assert_antdigital_call(&upstream, "/v1/chat/completions", "openai/gpt-4o-mini");
    assert_eq!("ping", call.body["messages"][0]["content"]);
}

#[tokio::test]
async fn antdigital_relay_routes_openai_responses_to_the_antdigital_endpoint() {
    let (router, upstream) = build_router().await;
    let (status, body) = send_request(
        router,
        "/v1/responses",
        json!({"model": "openai/gpt-4.1-mini", "input": "ping", "stream": false}),
    )
    .await;
    assert_eq!(StatusCode::OK, status, "unexpected body: {body}");
    assert_eq!(1, upstream.provider.calls());
    assert_antdigital_call(&upstream, "/v1/responses", "openai/gpt-4.1-mini");
}

#[tokio::test]
async fn antdigital_relay_routes_anthropic_messages_to_the_antdigital_endpoint() {
    let (router, upstream) = build_router().await;
    let (status, body) = send_request(
        router,
        "/anthropic/v1/messages",
        json!({
            "model": "anthropic/claude-opus-4-5",
            "max_tokens": 32,
            "messages": [{"role": "user", "content": "ping"}]
        }),
    )
    .await;
    assert_eq!(StatusCode::OK, status, "unexpected body: {body}");
    assert_eq!(1, upstream.provider.calls());
    // The Anthropic base URL is the bare host; the SDK path is `/v1/messages`,
    // NOT `/v1/v1/messages` and NOT `/anthropic/v1/messages` (that prefix is
    // the gateway's own open-api namespace).
    let call = assert_antdigital_call(&upstream, "/v1/messages", "anthropic/claude-opus-4-5");
    assert_eq!("ping", call.body["messages"][0]["content"]);
}

/// The OpenAI-compatible sibling endpoints all resolve the supplier's
/// `openai_chat_completions` Base URL (`/v1`) and keep their own operation path.
#[tokio::test]
async fn antdigital_relay_routes_every_openai_compatible_surface_through_its_base_url() {
    let (router, upstream) = build_router().await;
    let cases = [
        (
            "/v1/completions",
            json!({"model": "openai/gpt-3.5-turbo-instruct", "prompt": "hello"}),
            "/v1/completions",
            "openai/gpt-3.5-turbo-instruct",
        ),
        (
            "/v1/embeddings",
            json!({"model": "openai/text-embedding-3-small", "input": "hello"}),
            "/v1/embeddings",
            "openai/text-embedding-3-small",
        ),
        (
            "/v1/images/generations",
            json!({"model": "openai/gpt-image-2", "prompt": "a red apple", "n": 1}),
            "/v1/images/generations",
            "openai/gpt-image-2",
        ),
        (
            "/v1/images/edits",
            json!({"model": "openai/gpt-image-edit-2", "image": "base64...", "prompt": "edit"}),
            "/v1/images/edits",
            "openai/gpt-image-edit-2",
        ),
        (
            "/v1/images/variations",
            json!({"model": "openai/gpt-image-variation-2", "image": "base64..."}),
            "/v1/images/variations",
            "openai/gpt-image-variation-2",
        ),
        (
            "/v1/audio/speech",
            json!({"model": "openai/gpt-4o-mini-tts", "input": "hello", "voice": "alloy"}),
            "/v1/audio/speech",
            "openai/gpt-4o-mini-tts",
        ),
        (
            "/v1/audio/transcriptions",
            json!({"model": "openai/whisper-1", "file": "base64audio...", "language": "en"}),
            "/v1/audio/transcriptions",
            "openai/whisper-1",
        ),
        (
            "/v1/audio/translations",
            json!({"model": "openai/whisper-translate-1", "file": "base64audio...", "language": "en"}),
            "/v1/audio/translations",
            "openai/whisper-translate-1",
        ),
    ];

    let mut captured_paths = Vec::new();
    for (index, (inbound_path, body, expected_upstream_path, expected_model)) in
        cases.into_iter().enumerate()
    {
        let (status, response_body) = send_request(router.clone(), inbound_path, body).await;
        assert_eq!(
            StatusCode::OK,
            status,
            "antdigital relay {inbound_path} failed: {response_body}"
        );
        let payload: Value = serde_json::from_str(&response_body).unwrap();
        assert_eq!("antdigital-relay", payload["marker"]);

        let calls = upstream.provider.captured();
        assert_eq!(index + 1, calls.len(), "one call per surface so far");
        let call = &calls[index];
        assert_eq!(expected_upstream_path, call.path, "inbound {inbound_path}");
        assert_eq!(
            Some(format!("Bearer {UPSTREAM_SECRET}")),
            call.authorization,
            "inbound {inbound_path}"
        );
        assert_eq!(
            expected_model, call.body["model"],
            "inbound {inbound_path} must carry the qualified catalog key"
        );
        captured_paths.push(call.path.clone());
    }

    assert_eq!(
        vec![
            "/v1/completions",
            "/v1/embeddings",
            "/v1/images/generations",
            "/v1/images/edits",
            "/v1/images/variations",
            "/v1/audio/speech",
            "/v1/audio/transcriptions",
            "/v1/audio/translations",
        ],
        captured_paths,
        "every OpenAI-compatible surface must land on its documented operation path"
    );
    assert!(
        captured_paths.iter().all(|path| !path.contains("/v1/v1/")),
        "the supplier protocol base URL must not duplicate the /v1 prefix: {captured_paths:?}"
    );
}

/// Streaming (SSE) is a separate delivery path in the invocation pipeline:
/// the upstream body is streamed through, and usage is only settled from the
/// protocol's terminal frames. Pin the three antdigital protocol surfaces in
/// streaming mode too.
#[tokio::test]
async fn antdigital_relay_streams_openai_chat_completions_from_the_antdigital_endpoint() {
    let (router, upstream) = build_router().await;
    let (status, body) = send_request(
        router,
        "/v1/chat/completions",
        json!({
            "model": "openai/gpt-4o-mini",
            "stream": true,
            "messages": [{"role": "user", "content": "ping"}]
        }),
    )
    .await;
    assert_eq!(StatusCode::OK, status, "unexpected body: {body}");
    assert!(
        body.contains("data: [DONE]"),
        "chat SSE must terminate with [DONE]: {body}"
    );
    assert!(
        body.contains("antdigital-relay"),
        "chat SSE must carry the upstream payload: {body}"
    );
    let call = assert_antdigital_call(&upstream, "/v1/chat/completions", "openai/gpt-4o-mini");
    assert_eq!(true, call.body["stream"]);
}

#[tokio::test]
async fn antdigital_relay_streams_openai_responses_from_the_antdigital_endpoint() {
    let (router, upstream) = build_router().await;
    let (status, body) = send_request(
        router,
        "/v1/responses",
        json!({"model": "openai/gpt-4.1-mini", "input": "ping", "stream": true}),
    )
    .await;
    assert_eq!(StatusCode::OK, status, "unexpected body: {body}");
    assert!(
        body.contains("response.completed"),
        "responses SSE must carry the terminal event: {body}"
    );
    assert!(
        body.contains("antdigital-relay"),
        "responses SSE must carry the upstream payload: {body}"
    );
    assert_antdigital_call(&upstream, "/v1/responses", "openai/gpt-4.1-mini");
}

#[tokio::test]
async fn antdigital_relay_streams_anthropic_messages_from_the_antdigital_endpoint() {
    let (router, upstream) = build_router().await;
    let (status, body) = send_request(
        router,
        "/anthropic/v1/messages",
        json!({
            "model": "anthropic/claude-opus-4-5",
            "max_tokens": 32,
            "stream": true,
            "messages": [{"role": "user", "content": "ping"}]
        }),
    )
    .await;
    assert_eq!(StatusCode::OK, status, "unexpected body: {body}");
    assert!(
        body.contains("message_start") && body.contains("message_delta"),
        "anthropic SSE must carry the split usage frames: {body}"
    );
    assert!(
        body.contains("antdigital-relay"),
        "anthropic SSE must carry the upstream payload: {body}"
    );
    assert_antdigital_call(&upstream, "/v1/messages", "anthropic/claude-opus-4-5");
}
