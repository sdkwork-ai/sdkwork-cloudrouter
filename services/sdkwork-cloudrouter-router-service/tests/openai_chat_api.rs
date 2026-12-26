use std::sync::Arc;
use std::sync::Mutex;

use axum::body::Body;
use axum::http::{Request, StatusCode};
use sdkwork_cloudrouter_router_service::api::{
    OpenAiInvocationContext, OpenAiInvocationFault, OpenAiInvocationPlugin,
    OpenAiInvocationPluginError, OpenAiInvocationPluginFuture, OpenAiInvocationRelayOutcome,
    OpenAiRuntimeFailureStrategy, OpenAiRuntimeRouteConfig, OpenAiUpstreamRoute,
};
use sdkwork_cloudrouter_router_service::application::{
    ApiKeySecretHasher, AuthenticatedApiKeyContext, SelectUpstreamModelRouteQuery,
    UpstreamRouteSelector,
};
use sdkwork_cloudrouter_router_service::domain::{
    AiModel, BillingMeter, DecimalValue, GatewayApiKey, ModelMappingBindingType, ModelMappingRule,
    ModelPrice, ModelUpstreamRoute, ModelVendor, ModelVendorDefinition, Money, PriceSide,
    PricingPlan, ProviderAuthProfile, ProviderRetryPolicy, RoutingCapability, UpstreamAccountGroup,
    UpstreamAccountRoute, UpstreamAccountRoutingStrategy,
};
use sdkwork_cloudrouter_router_service::infrastructure::crypto::HmacSha256ApiKeySecretHasher;
use sdkwork_cloudrouter_router_service::infrastructure::InMemoryPricingCatalog;
use sdkwork_cloudrouter_router_service::ports::{
    ChatCompletionRelay, ChatCompletionRelayRequest, ChatCompletionRelayResponse,
    ChatCompletionStreamRelay, ChatCompletionStreamRelayResponse, GatewayRequestTraceCommand,
    GatewayUsageRecordCommand, GatewayUsageRecorder,
};
use sdkwork_cloudrouter_test_support::assert_server_generated_request_id;
use tower::ServiceExt;

fn assert_chat_meter_records(records: &[GatewayUsageRecordCommand]) {
    assert_eq!(3, records.len());
    for meter_code in [
        "llm_input_token",
        "llm_output_token",
        "llm_cache_read_token",
    ] {
        assert_eq!(
            1,
            records
                .iter()
                .filter(|record| record.billing_meter_code == meter_code)
                .count(),
            "expected exactly one {meter_code} usage record"
        );
    }
}

fn usage_record_for_meter<'a>(
    records: &'a [GatewayUsageRecordCommand],
    meter_code: &str,
) -> &'a GatewayUsageRecordCommand {
    records
        .iter()
        .find(|record| record.billing_meter_code == meter_code)
        .unwrap_or_else(|| panic!("missing {meter_code} usage record"))
}

fn catalog_with_hashed_api_key(key_hash: String) -> InMemoryPricingCatalog {
    catalog_with_hashed_api_key_without_routing(key_hash)
}

fn catalog_with_hashed_api_key_missing_billing_subject(key_hash: String) -> InMemoryPricingCatalog {
    // Keep the key/group in one exact scope so the fixture reaches the
    // billing-subject validation stage (tenant/user gaps) instead of failing
    // the API key scope guard.
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_upstream_account_group(UpstreamAccountGroup::new(
        10,
        "standard-group",
        "standard",
        DecimalValue::parse("1.100000").unwrap(),
    ));
    catalog.add_api_key(GatewayApiKey::new(101, 10, "sk-live", &key_hash));
    catalog
}

fn catalog_with_hashed_api_key_without_routing(key_hash: String) -> InMemoryPricingCatalog {
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_vendor(ModelVendorDefinition::new(
        "openai",
        ModelVendor::OpenAi,
        "OpenAI",
    ));
    catalog.add_model(AiModel::new(
        "gpt-4o-mini",
        "GPT-4o mini",
        "openai",
        vec!["chat", "tools"],
    ));
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "openrouter",
            3001,
            "openai/gpt-4o-mini",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/openrouter"),
            Some("vault://providers/openrouter/account/main"),
        )
        .with_timeout_ms(30_000)
        .with_retry_policy(ProviderRetryPolicy::new(3, vec![429, 503], 0).unwrap()),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter", 3001)
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/openrouter"),
                Some("vault://providers/openrouter/account/main"),
            )
            .with_timeout_ms(30_000)
            .with_retry_policy(ProviderRetryPolicy::new(3, vec![429, 503], 0).unwrap())
            .with_account_group_binding(10, 100, 100),
    );
    catalog.add_plan(PricingPlan::new(
        "standard",
        PriceSide::OfficialReference,
        DecimalValue::parse("1.200000").unwrap(),
        Money::usd("0.000000").unwrap(),
    ));
    catalog.add_upstream_account_group(
        UpstreamAccountGroup::new_scoped(
            10,
            10,
            20,
            "standard-group",
            "standard",
            DecimalValue::parse("1.100000").unwrap(),
        )
        .with_routing_strategy(UpstreamAccountRoutingStrategy::Failover),
    );
    catalog.add_api_key(GatewayApiKey::new(101, 10, "sk-live", &key_hash).with_owner(10, 20, 30));
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openai/gpt-4o-mini",
        "gpt-4o-mini",
        PriceSide::OfficialReference,
        BillingMeter::LlmInputToken,
        Money::usd("0.150000").unwrap(),
    ));
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmInputToken,
            Money::usd("0.110000").unwrap(),
        )
        .for_upstream_account("openrouter", 3001),
    );
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openai/gpt-4o-mini",
        "gpt-4o-mini",
        PriceSide::OfficialReference,
        BillingMeter::LlmCacheReadToken,
        Money::usd("0.075000").unwrap(),
    ));
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmCacheReadToken,
            Money::usd("0.055000").unwrap(),
        )
        .for_upstream_account("openrouter", 3001),
    );
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openai/gpt-4o-mini",
        "gpt-4o-mini",
        PriceSide::OfficialReference,
        BillingMeter::LlmOutputToken,
        Money::usd("0.600000").unwrap(),
    ));
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmOutputToken,
            Money::usd("0.440000").unwrap(),
        )
        .for_upstream_account("openrouter", 3001),
    );
    catalog
}

fn catalog_with_hashed_api_key_without_upstream_route_snapshot(
    key_hash: String,
) -> InMemoryPricingCatalog {
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_vendor(ModelVendorDefinition::new(
        "openai",
        ModelVendor::OpenAi,
        "OpenAI",
    ));
    catalog.add_model(AiModel::new(
        "gpt-4o-mini",
        "GPT-4o mini",
        "openai",
        vec!["chat", "tools"],
    ));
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
        "standard-group",
        "standard",
        DecimalValue::parse("1.100000").unwrap(),
    ));
    catalog.add_api_key(GatewayApiKey::new(101, 10, "sk-live", &key_hash).with_owner(10, 20, 30));
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openai/gpt-4o-mini",
        "gpt-4o-mini",
        PriceSide::OfficialReference,
        BillingMeter::LlmInputToken,
        Money::usd("0.150000").unwrap(),
    ));
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openai/gpt-4o-mini",
        "gpt-4o-mini",
        PriceSide::OfficialReference,
        BillingMeter::LlmCacheReadToken,
        Money::usd("0.075000").unwrap(),
    ));
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openai/gpt-4o-mini",
        "gpt-4o-mini",
        PriceSide::OfficialReference,
        BillingMeter::LlmOutputToken,
        Money::usd("0.600000").unwrap(),
    ));
    catalog
}

fn add_openrouter_fallback_prices(catalog: &mut InMemoryPricingCatalog) {
    for (meter, unit_price) in [
        (BillingMeter::LlmInputToken, "0.120000"),
        (BillingMeter::LlmOutputToken, "0.480000"),
        (BillingMeter::LlmCacheReadToken, "0.060000"),
    ] {
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "openai/gpt-4o-mini",
                "gpt-4o-mini",
                PriceSide::UpstreamCost,
                meter,
                Money::usd(unit_price).unwrap(),
            )
            .for_upstream_account("openrouter-fallback", 3002),
        );
    }
}

/// Official and upstream prices for every composite billing meter so route
/// planning (which requires input, output, and cache-read prices) succeeds.
fn add_composite_prices(
    catalog: &mut InMemoryPricingCatalog,
    catalog_key: &str,
    model: &str,
    supplier: &str,
    account_id: i64,
    official_input: &str,
    upstream_input: &str,
) {
    for (meter, official, upstream) in [
        (BillingMeter::LlmInputToken, official_input, upstream_input),
        (BillingMeter::LlmOutputToken, "0.600000", "0.440000"),
        (BillingMeter::LlmCacheReadToken, "0.030000", "0.022000"),
    ] {
        catalog.add_price(ModelPrice::new_for_catalog_key(
            catalog_key,
            model,
            PriceSide::OfficialReference,
            meter.clone(),
            Money::usd(official).unwrap(),
        ));
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                catalog_key,
                model,
                PriceSide::UpstreamCost,
                meter,
                Money::usd(upstream).unwrap(),
            )
            .for_upstream_account(supplier, account_id),
        );
    }
}

fn catalog_with_group_channel_routes(
    standard_key_hash: String,
    premium_key_hash: String,
) -> InMemoryPricingCatalog {
    let mut catalog = catalog_with_hashed_api_key(standard_key_hash);
    catalog.add_upstream_account_group(UpstreamAccountGroup::new_scoped(
        20,
        10,
        20,
        "premium-group",
        "standard",
        DecimalValue::parse("1.000000").unwrap(),
    ));
    catalog.add_api_key(
        GatewayApiKey::new(202, 20, "sk-premium", &premium_key_hash).with_owner(10, 20, 31),
    );
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "openrouter-premium",
            3002,
            "openai/gpt-4o-mini-premium",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/openrouter-premium"),
            Some("vault://providers/openrouter/account/premium"),
        )
        .with_timeout_ms(20_000),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter-premium", 3002)
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/openrouter-premium"),
                Some("vault://providers/openrouter/account/premium"),
            )
            .with_timeout_ms(20_000)
            .with_account_group_binding(20, 100, 100),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmInputToken,
            Money::usd("0.115000").unwrap(),
        )
        .for_upstream_account("openrouter-premium", 3002),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmOutputToken,
            Money::usd("0.460000").unwrap(),
        )
        .for_upstream_account("openrouter-premium", 3002),
    );
    catalog
}

fn catalog_with_regional_minimax_pricing_and_routes(key_hash: String) -> InMemoryPricingCatalog {
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_vendor(ModelVendorDefinition::new(
        "minimax",
        ModelVendor::MiniMax,
        "MiniMax China",
    ));
    catalog.add_vendor(ModelVendorDefinition::new(
        "minimax",
        ModelVendor::MiniMax,
        "MiniMax Global",
    ));
    catalog.add_model(
        AiModel::new(
            "MiniMax-M2.7",
            "MiniMax M2.7",
            "minimax",
            vec!["chat", "tools"],
        )
        .with_catalog_key("minimax/MiniMax-M2.7"),
    );
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            "minimax_direct",
            4001,
            "MiniMax-M2.7",
        )
        .with_region_code("cn")
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/minimax"),
            Some("vault://providers/minimax/account/cn"),
        ),
    );
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            "minimax_global_direct",
            4002,
            "MiniMax-M2.7",
        )
        .with_region_code("global")
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/minimax-global"),
            Some("vault://providers/minimax/account/global"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("minimax_direct", 4001)
            .with_region_code("cn")
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/minimax"),
                Some("vault://providers/minimax/account/cn"),
            )
            .with_account_group_binding(10, 100, 100),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("minimax_global_direct", 4002)
            .with_region_code("global")
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/minimax-global"),
                Some("vault://providers/minimax/account/global"),
            )
            .with_account_group_binding(10, 100, 100),
    );
    catalog.add_plan(PricingPlan::new(
        "standard",
        PriceSide::OfficialReference,
        DecimalValue::parse("1.000000").unwrap(),
        Money::cny("0.000000").unwrap(),
    ));
    catalog.add_upstream_account_group(UpstreamAccountGroup::new_scoped(
        10,
        10,
        20,
        "standard-group",
        "standard",
        DecimalValue::parse("1.000000").unwrap(),
    ));
    catalog.add_api_key(GatewayApiKey::new(101, 10, "sk-live", &key_hash).with_owner(10, 20, 30));
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            PriceSide::OfficialReference,
            BillingMeter::LlmInputToken,
            Money::cny("0.004000").unwrap(),
        )
        .with_region_code("cn"),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            PriceSide::UpstreamCost,
            BillingMeter::LlmInputToken,
            Money::cny("0.004000").unwrap(),
        )
        .with_region_code("cn")
        .for_upstream_account("minimax_direct", 4001),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            PriceSide::OfficialReference,
            BillingMeter::LlmOutputToken,
            Money::cny("0.016000").unwrap(),
        )
        .with_region_code("cn"),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            PriceSide::UpstreamCost,
            BillingMeter::LlmOutputToken,
            Money::cny("0.016000").unwrap(),
        )
        .with_region_code("cn")
        .for_upstream_account("minimax_direct", 4001),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            PriceSide::OfficialReference,
            BillingMeter::LlmCacheReadToken,
            Money::cny("0.002000").unwrap(),
        )
        .with_region_code("cn"),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            PriceSide::UpstreamCost,
            BillingMeter::LlmCacheReadToken,
            Money::cny("0.002000").unwrap(),
        )
        .with_region_code("cn")
        .for_upstream_account("minimax_direct", 4001),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            PriceSide::OfficialReference,
            BillingMeter::LlmInputToken,
            Money::cny("0.006000").unwrap(),
        )
        .with_region_code("global"),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            PriceSide::UpstreamCost,
            BillingMeter::LlmInputToken,
            Money::cny("0.006000").unwrap(),
        )
        .with_region_code("global")
        .for_upstream_account("minimax_global_direct", 4002),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            PriceSide::OfficialReference,
            BillingMeter::LlmOutputToken,
            Money::cny("0.024000").unwrap(),
        )
        .with_region_code("global"),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            PriceSide::UpstreamCost,
            BillingMeter::LlmOutputToken,
            Money::cny("0.024000").unwrap(),
        )
        .with_region_code("global")
        .for_upstream_account("minimax_global_direct", 4002),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            PriceSide::OfficialReference,
            BillingMeter::LlmCacheReadToken,
            Money::cny("0.003000").unwrap(),
        )
        .with_region_code("global"),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "minimax/MiniMax-M2.7",
            "MiniMax-M2.7",
            PriceSide::UpstreamCost,
            BillingMeter::LlmCacheReadToken,
            Money::cny("0.003000").unwrap(),
        )
        .with_region_code("global")
        .for_upstream_account("minimax_global_direct", 4002),
    );
    catalog
}

#[tokio::test]
async fn openai_chat_completions_authenticates_and_returns_honest_relay_not_implemented() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router(
        Arc::new(catalog_with_hashed_api_key(key_hash)),
        hasher,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::SERVICE_UNAVAILABLE, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let body = String::from_utf8(body.to_vec()).unwrap();
    let payload: serde_json::Value = serde_json::from_str(&body).unwrap();

    assert_eq!(
        "provider_relay_not_configured",
        payload["error"]["code"].as_str().unwrap()
    );
    assert_eq!("server_error", payload["error"]["type"]);
    assert!(!body.contains("sk-live-secret"));
}

#[tokio::test]
async fn openai_chat_completions_rejects_api_key_without_billing_subject_before_relay() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog_with_hashed_api_key_missing_billing_subject(
            key_hash,
        )),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::INTERNAL_SERVER_ERROR, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let body = String::from_utf8(body.to_vec()).unwrap();
    let payload: serde_json::Value = serde_json::from_str(&body).unwrap();

    assert_eq!(
        "billing_subject_missing",
        payload["error"]["code"].as_str().unwrap()
    );
    assert_eq!("server_error", payload["error"]["type"]);
    let message = payload["error"]["message"].as_str().unwrap();
    assert!(message.contains("tenant"));
    assert!(message.contains("user"));
    // organization_id == 0 is a valid tenant-scoped billing subject, so a
    // missing-subject catalog must not report organization as missing.
    assert!(!message.contains("organization"));
    assert!(!body.contains("sk-live-secret"));
    assert!(captured.lock().unwrap().is_empty());
}

#[tokio::test]
async fn openai_chat_completions_rejects_unknown_model_after_authentication() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router(
        Arc::new(catalog_with_hashed_api_key(key_hash)),
        hasher,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"missing-model","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::NOT_FOUND, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let payload: serde_json::Value = serde_json::from_slice(&body).unwrap();

    assert_eq!(
        "model_not_found",
        payload["error"]["code"].as_str().unwrap()
    );
}

#[tokio::test]
async fn openai_chat_completions_accepts_official_model_id_when_model_is_not_region_scoped() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router(
        Arc::new(catalog_with_regional_minimax_pricing_and_routes(key_hash)),
        hasher,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"MiniMax-M2.7","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::SERVICE_UNAVAILABLE, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let payload: serde_json::Value = serde_json::from_slice(&body).unwrap();

    assert_eq!(
        "provider_relay_not_configured",
        payload["error"]["code"].as_str().unwrap()
    );
}

#[tokio::test]
async fn openai_chat_completions_accepts_base_catalog_key_for_region_scoped_price_route() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router(
        Arc::new(catalog_with_regional_minimax_pricing_and_routes(key_hash)),
        hasher,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"minimax/MiniMax-M2.7","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::SERVICE_UNAVAILABLE, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let payload: serde_json::Value = serde_json::from_slice(&body).unwrap();

    assert_eq!(
        "provider_relay_not_configured",
        payload["error"]["code"].as_str().unwrap()
    );
}

#[tokio::test]
async fn openai_chat_completions_routes_each_upstream_account_group_to_its_configured_channel_route(
) {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let standard_key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let premium_key_hash = hasher.hash_secret("sk-premium-secret").unwrap();
    let catalog = catalog_with_group_channel_routes(standard_key_hash, premium_key_hash);

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    for api_key in ["sk-standard-secret", "sk-premium-secret"] {
        let response = router
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/v1/chat/completions")
                    .header("authorization", format!("Bearer {api_key}"))
                    .header("content-type", "application/json")
                    .body(Body::from(
                        r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(StatusCode::OK, response.status());
    }

    let captured = captured.lock().unwrap();
    assert_eq!(2, captured.len());
    assert_eq!(101, captured[0].api_key_id);
    assert_eq!(10, captured[0].group_id);
    assert_eq!("openrouter", captured[0].supplier_code);
    assert_eq!(
        Some("http://provider-proxy.internal/openrouter"),
        captured[0].provider_base_url.as_deref()
    );
    assert_eq!(
        Some("vault://providers/openrouter/account/main"),
        captured[0].provider_secret_ref.as_deref()
    );
    assert_eq!(202, captured[1].api_key_id);
    assert_eq!(20, captured[1].group_id);
    assert_eq!("openrouter-premium", captured[1].supplier_code);
    assert_eq!(
        Some("http://provider-proxy.internal/openrouter-premium"),
        captured[1].provider_base_url.as_deref()
    );
    assert_eq!(
        Some("vault://providers/openrouter/account/premium"),
        captured[1].provider_secret_ref.as_deref()
    );
    assert_eq!("openai/gpt-4o-mini-premium", captured[1].provider_model);
}

#[tokio::test]
async fn openai_chat_completions_uses_group_channel_route_endpoint_for_selected_model_route() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter", 3001)
            .with_endpoint(Some(1), Some("test-override"))
            .with_endpoint_routing(0, 100, 1)
            .with_upstream_endpoint(
                Some("http://upstream-account-group.internal/openrouter-standard"),
                Some("vault://providers/openrouter/account/standard-pool"),
            )
            .with_auth_profile(ProviderAuthProfile::header("x-api-key"))
            .with_timeout_ms(45_000)
            .with_retry_policy(ProviderRetryPolicy::new(4, vec![408, 429, 503], 50).unwrap())
            .with_account_group_binding(10, 0, 100),
    );
    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!("openrouter", captured[0].supplier_code);
    assert_eq!("gpt-4o-mini", captured[0].provider_model);
    assert_eq!(
        Some("http://upstream-account-group.internal/openrouter-standard"),
        captured[0].provider_base_url.as_deref()
    );
    assert_eq!(
        Some("vault://providers/openrouter/account/standard-pool"),
        captured[0].provider_secret_ref.as_deref()
    );
    assert_eq!(
        ProviderAuthProfile::header("x-api-key"),
        captured[0].provider_auth_profile
    );
    assert_eq!(Some(45_000), captured[0].provider_timeout_ms);
    assert_eq!(
        Some(ProviderRetryPolicy::new(1, Vec::new(), 0).unwrap()),
        captured[0].provider_retry_policy
    );
}

#[tokio::test]
async fn openai_chat_completions_applies_model_mapping_before_provider_relay() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key(key_hash);
    catalog.add_model_mapping(
        ModelMappingRule::new(
            1,
            ModelMappingBindingType::Global,
            "openai-fast",
            "openai/gpt-4o-mini",
            100,
        )
        .with_target_provider_model("openrouter/gpt-4o-mini-fast"),
    );
    catalog.add_model_mapping(
        ModelMappingRule::new(
            2,
            ModelMappingBindingType::UpstreamAccount,
            "openai-fast",
            "openai/gpt-4o-mini",
            10,
        )
        .with_binding_id(3001)
        .with_target_provider_model("openrouter/gpt-4o-mini-account"),
    );
    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"openai-fast","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!("openai-fast", captured[0].model);
    assert_eq!("openai-fast", captured[0].request_body["model"]);
    assert_eq!("openrouter/gpt-4o-mini-account", captured[0].provider_model);
}

#[tokio::test]
async fn openai_chat_completions_account_scoped_mapping_switches_target_route_on_same_account() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key(key_hash);
    catalog.add_model(
        AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat", "tools"])
            .with_catalog_key("openai/gpt-4o"),
    );
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o",
            "gpt-4o",
            "openrouter",
            3001,
            "openrouter/gpt-4o-account",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/openrouter"),
            Some("vault://providers/openrouter/account/main"),
        ),
    );
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openai/gpt-4o",
        "gpt-4o",
        PriceSide::OfficialReference,
        BillingMeter::LlmInputToken,
        Money::usd("2.500000").unwrap(),
    ));
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o",
            "gpt-4o",
            PriceSide::UpstreamCost,
            BillingMeter::LlmInputToken,
            Money::usd("2.000000").unwrap(),
        )
        .for_upstream_account("openrouter", 3001),
    );
    catalog.add_model_mapping(
        ModelMappingRule::new(
            3,
            ModelMappingBindingType::UpstreamAccount,
            "gpt-4o-mini",
            "openai/gpt-4o",
            10,
        )
        .with_binding_id(3001),
    );
    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!("gpt-4o-mini", captured[0].model);
    assert_eq!("openrouter/gpt-4o-account", captured[0].provider_model);
}

#[tokio::test]
async fn openai_chat_completions_routes_catalog_model_through_channel_route_without_model_route() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_model(
        AiModel::new("gpt-5.5", "GPT-5.5", "openai", vec!["chat"])
            .with_catalog_key("openai/gpt-5.5"),
    );
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openai/gpt-5.5",
        "gpt-5.5",
        PriceSide::OfficialReference,
        BillingMeter::LlmInputToken,
        Money::usd("1.250000").unwrap(),
    ));
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-5.5",
            "gpt-5.5",
            PriceSide::UpstreamCost,
            BillingMeter::LlmInputToken,
            Money::usd("0.900000").unwrap(),
        )
        .for_upstream_account("openrouter-gpt55", 3002),
    );
    add_composite_prices(
        &mut catalog,
        "openai/gpt-5.5",
        "gpt-5.5",
        "openrouter-gpt55",
        3002,
        "1.250000",
        "0.900000",
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter-gpt55", 3002)
            .with_upstream_endpoint(
                Some("http://upstream-account-group.internal/openrouter-gpt55"),
                Some("vault://providers/openrouter-gpt55/account/group-10"),
            )
            .with_resource_scoped_account_group_binding(
                10,
                1,
                100,
                Vec::<String>::new(),
                vec!["llm"],
            ),
    );

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"openai/gpt-5.5","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!(10, captured[0].group_id);
    assert_eq!(3002, captured[0].provider_account_id);
    assert_eq!("openrouter-gpt55", captured[0].supplier_code);
    assert_eq!("gpt-5.5", captured[0].provider_model);
    assert_eq!(
        Some("http://upstream-account-group.internal/openrouter-gpt55"),
        captured[0].provider_base_url.as_deref()
    );
    assert_eq!(
        Some("vault://providers/openrouter-gpt55/account/group-10"),
        captured[0].provider_secret_ref.as_deref()
    );
}

#[tokio::test]
async fn openai_chat_completions_accepts_slash_native_model_and_sends_native_model_upstream() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_vendor(ModelVendorDefinition::new(
        "openrouter",
        ModelVendor::Unknown,
        "OpenRouter",
    ));
    catalog.add_model(
        AiModel::new(
            "anthropic/claude-3-opus",
            "Claude 3 Opus via OpenRouter",
            "openrouter",
            vec!["chat"],
        )
        .with_catalog_key("openrouter/anthropic/claude-3-opus"),
    );
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openrouter/anthropic/claude-3-opus",
        "anthropic/claude-3-opus",
        PriceSide::OfficialReference,
        BillingMeter::LlmInputToken,
        Money::usd("1.250000").unwrap(),
    ));
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openrouter/anthropic/claude-3-opus",
            "anthropic/claude-3-opus",
            PriceSide::UpstreamCost,
            BillingMeter::LlmInputToken,
            Money::usd("0.900000").unwrap(),
        )
        .for_upstream_account("openrouter", 3003),
    );
    add_composite_prices(
        &mut catalog,
        "openrouter/anthropic/claude-3-opus",
        "anthropic/claude-3-opus",
        "openrouter",
        3003,
        "1.250000",
        "0.900000",
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter", 3003)
            .with_upstream_endpoint(
                Some("http://upstream-account-group.internal/openrouter"),
                Some("vault://providers/openrouter/account/group-10"),
            )
            .with_resource_scoped_account_group_binding(
                10,
                1,
                100,
                Vec::<String>::new(),
                vec!["llm"],
            ),
    );

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"anthropic/claude-3-opus","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!("openrouter", captured[0].supplier_code);
    assert_eq!("anthropic/claude-3-opus", captured[0].provider_model);
    assert_eq!(
        Some("http://upstream-account-group.internal/openrouter"),
        captured[0].provider_base_url.as_deref()
    );
}

#[tokio::test]
async fn openai_chat_completions_openrouter_alias_routes_to_the_catalog_qualified_id() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_vendor(ModelVendorDefinition::new(
        "anthropic",
        ModelVendor::Anthropic,
        "Anthropic",
    ));
    catalog.add_model(
        AiModel::new(
            "claude-opus-4-5",
            "Claude Opus 4.5",
            "anthropic",
            vec!["chat"],
        )
        .with_catalog_key("anthropic/claude-opus-4-5"),
    );
    add_composite_prices(
        &mut catalog,
        "anthropic/claude-opus-4-5",
        "claude-opus-4-5",
        "openrouter",
        3004,
        "1.250000",
        "0.900000",
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter", 3004)
            .with_upstream_endpoint(
                Some("http://upstream-account-group.internal/openrouter"),
                Some("vault://providers/openrouter/account/group-10"),
            )
            .with_resource_scoped_account_group_binding(
                10,
                1,
                100,
                Vec::<String>::new(),
                vec!["llm"],
            ),
    );
    // An OpenRouter-style relay addresses models by the fully-qualified
    // catalog key, while the inbound id uses the dotted OpenRouter spelling.
    catalog.set_supplier_type("openrouter", "relay");

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"anthropic/claude-opus-4.5","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    let status = response.status();
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    assert_eq!(
        StatusCode::OK,
        status,
        "unexpected body: {}",
        String::from_utf8_lossy(&body)
    );
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!("openrouter", captured[0].supplier_code);
    assert_eq!("anthropic/claude-opus-4-5", captured[0].provider_model);
}

#[tokio::test]
async fn openai_chat_completions_routes_alibaba_regional_model_through_region_scoped_group_channel_route(
) {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_vendor(ModelVendorDefinition::new(
        "alibaba",
        ModelVendor::Alibaba,
        "Alibaba",
    ));
    catalog.add_model(
        AiModel::new(
            "qwen3.6-max-preview",
            "Qwen3.6 Max Preview",
            "alibaba",
            vec!["chat"],
        )
        .with_catalog_key("alibaba/qwen3.6-max-preview"),
    );
    add_composite_prices(
        &mut catalog,
        "alibaba/qwen3.6-max-preview",
        "qwen3.6-max-preview",
        "dashscope",
        3101,
        "1.500000",
        "1.000000",
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("dashscope", 3101)
            .with_upstream_endpoint(
                Some("http://upstream-account-group.internal/dashscope-cn"),
                Some("vault://providers/dashscope/account/group-10"),
            )
            .with_resource_scoped_account_group_binding(
                10,
                1,
                100,
                Vec::<String>::new(),
                vec!["llm"],
            ),
    );

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"alibaba/qwen3.6-max-preview","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!(10, captured[0].group_id);
    assert_eq!(3101, captured[0].provider_account_id);
    assert_eq!("dashscope", captured[0].supplier_code);
    assert_eq!("qwen3.6-max-preview", captured[0].provider_model);
    assert_eq!(
        Some("http://upstream-account-group.internal/dashscope-cn"),
        captured[0].provider_base_url.as_deref()
    );
    assert_eq!(
        Some("vault://providers/dashscope/account/group-10"),
        captured[0].provider_secret_ref.as_deref()
    );
}

#[tokio::test]
async fn openai_chat_completions_routes_group_bound_channel_route_without_explicit_policy_rule() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_vendor(ModelVendorDefinition::new(
        "alibaba",
        ModelVendor::Alibaba,
        "Alibaba",
    ));
    catalog.add_model(
        AiModel::new(
            "qwen3.6-max-preview",
            "Qwen3.6 Max Preview",
            "alibaba",
            vec!["chat"],
        )
        .with_catalog_key("alibaba/qwen3.6-max-preview"),
    );
    add_composite_prices(
        &mut catalog,
        "alibaba/qwen3.6-max-preview",
        "qwen3.6-max-preview",
        "dashscope",
        3101,
        "1.500000",
        "1.000000",
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("dashscope", 3101)
            .with_upstream_endpoint(
                Some("http://upstream-account-group.internal/dashscope-cn"),
                Some("vault://providers/dashscope/account/group-10"),
            )
            .with_resource_scoped_account_group_binding(
                10,
                1,
                100,
                Vec::<String>::new(),
                vec!["llm"],
            ),
    );

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"alibaba/qwen3.6-max-preview","messages":[{"role":"user","content":"ping"}],"temperature":0.2}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!(10, captured[0].group_id);
    assert_eq!(3101, captured[0].provider_account_id);
    assert_eq!("dashscope", captured[0].supplier_code);
    assert_eq!("qwen3.6-max-preview", captured[0].provider_model);
    assert_eq!(
        Some("http://upstream-account-group.internal/dashscope-cn"),
        captured[0].provider_base_url.as_deref()
    );
    assert_eq!(
        Some("vault://providers/dashscope/account/group-10"),
        captured[0].provider_secret_ref.as_deref()
    );
    assert_eq!(
        serde_json::json!({
            "model": "alibaba/qwen3.6-max-preview",
            "messages": [{"role":"user","content":"ping"}],
            "temperature": 0.2
        }),
        captured[0].request_body
    );
}

#[tokio::test]
async fn openai_chat_completions_routes_model_candidates_through_bound_group_channel_route() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "openrouter-unbound",
            3001,
            "gpt-4o-mini-unbound",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/openrouter-unbound"),
            Some("vault://providers/openrouter-unbound/account/main"),
        ),
    );
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "openrouter-bound",
            3002,
            "gpt-4o-mini-bound",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/openrouter-bound"),
            Some("vault://providers/openrouter-bound/account/main"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter-unbound", 3001).with_upstream_endpoint(
            Some("http://upstream-account-group.internal/openrouter-unbound"),
            Some("vault://providers/openrouter-unbound/account/main"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter-bound", 3002)
            .with_upstream_endpoint(
                Some("http://upstream-account-group.internal/openrouter-bound"),
                Some("vault://providers/openrouter-bound/account/group-10"),
            )
            .with_resource_scoped_account_group_binding(
                10,
                1,
                100,
                Vec::<String>::new(),
                vec!["llm"],
            ),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmInputToken,
            Money::usd("0.120000").unwrap(),
        )
        .for_upstream_account("openrouter-bound", 3002),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmOutputToken,
            Money::usd("0.480000").unwrap(),
        )
        .for_upstream_account("openrouter-bound", 3002),
    );
    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!(10, captured[0].group_id);
    assert_eq!(3002, captured[0].provider_account_id);
    assert_eq!("openrouter-bound", captured[0].supplier_code);
    assert_eq!("gpt-4o-mini-bound", captured[0].provider_model);
    assert_eq!(
        Some("http://upstream-account-group.internal/openrouter-bound"),
        captured[0].provider_base_url.as_deref()
    );
    assert_eq!(
        Some("vault://providers/openrouter-bound/account/group-10"),
        captured[0].provider_secret_ref.as_deref()
    );
}

#[tokio::test]
async fn openai_chat_completions_prefers_supplier_protocol_over_default_on_the_selected_account() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    for (account_id, supplier, endpoint, credential, model) in [
        (
            3003,
            "protocol-default",
            "http://provider-proxy.internal/protocol-default",
            "vault://providers/protocol-default/account/main",
            "gpt-4o-mini-default",
        ),
        (
            3004,
            "protocol-chat",
            "http://provider-proxy.internal/protocol-chat",
            "vault://providers/protocol-chat/account/main",
            "gpt-4o-mini-chat",
        ),
    ] {
        catalog.add_model_upstream_route(
            ModelUpstreamRoute::new_for_catalog_key(
                "openai/gpt-4o-mini",
                "gpt-4o-mini",
                supplier,
                account_id,
                model,
            )
            .with_upstream_endpoint(Some(endpoint), Some(credential)),
        );
        catalog.add_upstream_account_route(
            UpstreamAccountRoute::new(supplier, account_id).with_upstream_endpoint(
                Some(endpoint),
                Some(credential),
            ),
        );
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "openai/gpt-4o-mini",
                "gpt-4o-mini",
                PriceSide::UpstreamCost,
                BillingMeter::LlmInputToken,
                Money::usd("0.120000").unwrap(),
            )
            .for_upstream_account(supplier, account_id),
        );
    }
    catalog.set_supplier_default_base_url(
        "protocol-default",
        "http://provider-proxy.internal/supplier-default",
    );
    catalog.set_supplier_protocol_base_url(
        "protocol-default",
        "openai_chat_completions",
        "http://provider-proxy.internal/supplier-chat",
    );
    catalog.set_supplier_default_base_url(
        "protocol-chat",
        "http://provider-proxy.internal/chat-supplier-default",
    );
    catalog.set_supplier_protocol_base_url(
        "protocol-chat",
        "openai_chat_completions",
        "http://provider-proxy.internal/supplier-protocol-chat",
    );
    catalog.set_account_default_base_url(3003, "");

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );
    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!(
        Some("http://provider-proxy.internal/supplier-chat"),
        captured[0].provider_base_url.as_deref()
    );
}

#[tokio::test]
async fn openai_chat_completions_routes_vendor_qualified_model_by_bare_model_fallback() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let mut catalog = InMemoryPricingCatalog::default();
    for (code, vendor) in [
        ("deepseek", ModelVendor::DeepSeek),
        ("fallback", ModelVendor::Custom),
    ] {
        catalog.add_vendor(ModelVendorDefinition::new(code, vendor, code));
    }
    // The vendor-qualified catalog identity exists, but has no price/route for
    // the group: this is the shape that used to 503 before the fallback.
    catalog.add_model(
        AiModel::new("deepseek-flash", "DeepSeek Flash", "deepseek", vec!["chat"])
            .with_catalog_key("deepseek/deepseek-flash"),
    );
    // The same bare model id is served by another catalog key, which is
    // routable and priced.
    catalog.add_model(
        AiModel::new("deepseek-flash", "DeepSeek Flash", "fallback", vec!["chat"])
            .with_catalog_key("fallback/deepseek-flash"),
    );
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "fallback/deepseek-flash",
            "deepseek-flash",
            "fallback",
            4001,
            "deepseek-flash",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/fallback"),
            Some("vault://providers/fallback/account/main"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("fallback", 4001)
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/fallback"),
                Some("vault://providers/fallback/account/main"),
            )
            .with_account_group_binding(10, 100, 100),
    );
    catalog.add_plan(PricingPlan::new(
        "standard",
        PriceSide::OfficialReference,
        DecimalValue::parse("1.200000").unwrap(),
        Money::usd("0.000000").unwrap(),
    ));
    catalog.add_upstream_account_group(
        UpstreamAccountGroup::new_scoped(
            10,
            10,
            20,
            "standard-group",
            "standard",
            DecimalValue::parse("1.100000").unwrap(),
        )
        .with_routing_strategy(UpstreamAccountRoutingStrategy::Failover),
    );
    catalog.add_api_key(GatewayApiKey::new(101, 10, "sk-live", &key_hash).with_owner(10, 20, 30));
    for meter in [
        BillingMeter::LlmInputToken,
        BillingMeter::LlmOutputToken,
        BillingMeter::LlmCacheReadToken,
    ] {
        catalog.add_price(ModelPrice::new_for_catalog_key(
            "fallback/deepseek-flash",
            "deepseek-flash",
            PriceSide::OfficialReference,
            meter.clone(),
            Money::usd("0.150000").unwrap(),
        ));
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "fallback/deepseek-flash",
                "deepseek-flash",
                PriceSide::UpstreamCost,
                meter,
                Money::usd("0.100000").unwrap(),
            )
            .for_upstream_account("fallback", 4001),
        );
    }

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"deepseek/deepseek-flash","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!(4001, captured[0].provider_account_id);
    // Official/unknown suppliers receive the vendor-native model id: the
    // fallback catalog key's vendor head must never reach the upstream call.
    assert_eq!("deepseek-flash", captured[0].provider_model);
}

#[tokio::test]
async fn openai_chat_completions_sends_relay_suppliers_the_qualified_catalog_key() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_vendor(ModelVendorDefinition::new(
        "deepseek",
        ModelVendor::DeepSeek,
        "DeepSeek",
    ));
    catalog.add_model(
        AiModel::new("deepseek-flash", "DeepSeek Flash", "deepseek", vec!["chat"])
            .with_catalog_key("deepseek/deepseek-flash"),
    );
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "deepseek/deepseek-flash",
            "deepseek/deepseek-flash",
            "relay-account",
            4002,
            "deepseek-flash",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/relay"),
            Some("vault://providers/relay/account/main"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("relay-account", 4002)
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/relay"),
                Some("vault://providers/relay/account/main"),
            )
            .with_account_group_binding(10, 100, 100),
    );
    catalog.add_plan(PricingPlan::new(
        "standard",
        PriceSide::OfficialReference,
        DecimalValue::parse("1.200000").unwrap(),
        Money::usd("0.000000").unwrap(),
    ));
    catalog.add_upstream_account_group(
        UpstreamAccountGroup::new_scoped(
            10,
            10,
            20,
            "standard-group",
            "standard",
            DecimalValue::parse("1.100000").unwrap(),
        )
        .with_routing_strategy(UpstreamAccountRoutingStrategy::Failover),
    );
    catalog.add_api_key(GatewayApiKey::new(101, 10, "sk-live", &key_hash).with_owner(10, 20, 30));
    // A relay resells the catalog and addresses models by the fully-qualified
    // catalog key; it is not an official vendor that owns a bare model id.
    catalog.set_supplier_type("relay-account", "relay");
    for meter in [
        BillingMeter::LlmInputToken,
        BillingMeter::LlmOutputToken,
        BillingMeter::LlmCacheReadToken,
    ] {
        catalog.add_price(ModelPrice::new_for_catalog_key(
            "deepseek/deepseek-flash",
            "deepseek-flash",
            PriceSide::OfficialReference,
            meter.clone(),
            Money::usd("0.150000").unwrap(),
        ));
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "deepseek/deepseek-flash",
                "deepseek-flash",
                PriceSide::UpstreamCost,
                meter,
                Money::usd("0.100000").unwrap(),
            )
            .for_upstream_account("relay-account", 4002),
        );
    }

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"deepseek/deepseek-flash","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!(4002, captured[0].provider_account_id);
    assert_eq!("deepseek/deepseek-flash", captured[0].provider_model);
}

#[tokio::test]
async fn openai_chat_completions_sanitizes_empty_route_snapshot_errors() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog_with_hashed_api_key_without_upstream_route_snapshot(
            key_hash,
        )),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::SERVICE_UNAVAILABLE, response.status());
    assert!(captured.lock().unwrap().is_empty());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let payload: serde_json::Value = serde_json::from_slice(&body).unwrap();
    let message = payload["error"]["message"].as_str().unwrap();

    assert_eq!(
        "upstream_route_snapshot_empty",
        payload["error"]["code"].as_str().unwrap()
    );
    assert!(message.contains("upstream route snapshot is empty for model"));
    assert!(!message.contains("route diagnostics"), "{message}");
    assert!(!message.contains("api_key_id"), "{message}");
    assert!(!message.contains("tenant_id"), "{message}");
    assert!(!message.contains("organization_id"), "{message}");
    assert!(!message.contains("user_id"), "{message}");
    assert!(!message.contains("account_group_code"), "{message}");
}

/// Legacy routing policy/rule data (retired `ai_routing_policy/profile/rule`)
/// is inert: group-bound routing selects the bound priced account regardless
/// of any leftover policy candidates.
#[tokio::test]
async fn openai_chat_completions_ignores_retired_policy_rule_candidates() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    // Retired routing policy/rule rows no longer affect the group-bound decision.

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!(10, captured[0].group_id);
    assert_eq!(3001, captured[0].provider_account_id);
    assert_eq!("openrouter", captured[0].supplier_code);
}

#[tokio::test]
async fn openai_chat_completions_reports_pricing_unavailable_for_callable_route_without_price() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_vendor(ModelVendorDefinition::new(
        "openai",
        ModelVendor::OpenAi,
        "OpenAI",
    ));
    catalog.add_model(AiModel::new(
        "gpt-4o-mini",
        "GPT-4o mini",
        "openai",
        vec!["chat", "tools"],
    ));
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "openrouter",
            3001,
            "openai/gpt-4o-mini",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/openrouter"),
            Some("vault://providers/openrouter/account/main"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter", 3001)
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/openrouter"),
                Some("vault://providers/openrouter/account/main"),
            )
            .with_account_group_binding(10, 100, 100),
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
        "standard-group",
        "standard",
        DecimalValue::parse("1.100000").unwrap(),
    ));
    catalog.add_api_key(GatewayApiKey::new(101, 10, "sk-live", &key_hash).with_owner(10, 20, 30));

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::BAD_REQUEST, response.status());
    assert!(captured.lock().unwrap().is_empty());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let payload: serde_json::Value = serde_json::from_slice(&body).unwrap();

    assert_eq!(
        "pricing_unavailable",
        payload["error"]["code"].as_str().unwrap()
    );
    assert!(payload["error"]["message"]
        .as_str()
        .unwrap()
        .contains("official reference price"));
}

#[tokio::test]
async fn openai_chat_completions_rejects_group_policy_missing_chat_capability_without_global_fallback(
) {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "global-openrouter",
            3003,
            "openai/gpt-4o-mini-global",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/global-openrouter"),
            Some("vault://providers/openrouter/account/global"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("global-openrouter", 3003).with_upstream_endpoint(
            Some("http://provider-proxy.internal/global-openrouter"),
            Some("vault://providers/openrouter/account/global"),
        ),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmInputToken,
            Money::usd("0.120000").unwrap(),
        )
        .for_upstream_account("global-openrouter", 3003),
    );

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    // Retired policy capability gating no longer blocks: the group-bound
    // priced account (3001) is selected directly.
    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!(10, captured[0].group_id);
    assert_eq!(3001, captured[0].provider_account_id);
    assert_eq!("openrouter", captured[0].supplier_code);
}

#[tokio::test]
async fn openai_chat_completions_rejects_configured_group_policy_without_matching_rule() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-standard-secret").unwrap();
    let catalog = catalog_with_hashed_api_key_without_routing(key_hash);

    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-standard-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    // Retired policy rule matching (a rule for a different model) no longer
    // gates routing: the group-bound priced account (3001) is selected.
    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!(10, captured[0].group_id);
    assert_eq!(3001, captured[0].provider_account_id);
    assert_eq!("openrouter", captured[0].supplier_code);
}

#[derive(Debug)]
struct RecordingRelay {
    captured: Arc<Mutex<Vec<ChatCompletionRelayRequest>>>,
}

impl RecordingRelay {
    fn new(captured: Arc<Mutex<Vec<ChatCompletionRelayRequest>>>) -> Self {
        Self { captured }
    }
}

impl ChatCompletionRelay for RecordingRelay {
    fn create_chat_completion<'a>(
        &'a self,
        request: ChatCompletionRelayRequest,
    ) -> std::pin::Pin<
        Box<
            dyn std::future::Future<
                    Output = sdkwork_cloudrouter_router_service::domain::DomainResult<
                        ChatCompletionRelayResponse,
                    >,
                > + Send
                + 'a,
        >,
    > {
        self.captured.lock().unwrap().push(request);
        Box::pin(async {
            Ok(ChatCompletionRelayResponse::json(
                200,
                serde_json::json!({
                    "id": "chatcmpl-test",
                    "object": "chat.completion",
                    "model": "gpt-4o-mini",
                    "choices": [
                        {
                            "index": 0,
                            "message": {"role": "assistant", "content": "pong"},
                            "finish_reason": "stop"
                        }
                    ],
                    "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}
                }),
            ))
        })
    }
}

#[derive(Debug)]
struct CachedUsageRelay;

impl ChatCompletionRelay for CachedUsageRelay {
    fn create_chat_completion<'a>(
        &'a self,
        _request: ChatCompletionRelayRequest,
    ) -> std::pin::Pin<
        Box<
            dyn std::future::Future<
                    Output = sdkwork_cloudrouter_router_service::domain::DomainResult<
                        ChatCompletionRelayResponse,
                    >,
                > + Send
                + 'a,
        >,
    > {
        Box::pin(async {
            Ok(ChatCompletionRelayResponse::json(
                200,
                serde_json::json!({
                    "id": "chatcmpl-cached-usage",
                    "object": "chat.completion",
                    "model": "gpt-4o-mini",
                    "choices": [
                        {
                            "index": 0,
                            "message": {"role": "assistant", "content": "pong"},
                            "finish_reason": "stop"
                        }
                    ],
                    "usage": {
                        "prompt_tokens": 1_000_000,
                        "completion_tokens": 500_000,
                        "total_tokens": 1_500_000,
                        "prompt_tokens_details": {"cached_tokens": 250_000}
                    }
                }),
            ))
        })
    }
}

#[derive(Debug)]
struct FailingRelay;

impl ChatCompletionRelay for FailingRelay {
    fn create_chat_completion<'a>(
        &'a self,
        _request: ChatCompletionRelayRequest,
    ) -> std::pin::Pin<
        Box<
            dyn std::future::Future<
                    Output = sdkwork_cloudrouter_router_service::domain::DomainResult<
                        ChatCompletionRelayResponse,
                    >,
                > + Send
                + 'a,
        >,
    > {
        Box::pin(async {
            Err(
                sdkwork_cloudrouter_router_service::domain::DomainError::new(
                    "upstream connection failed",
                ),
            )
        })
    }
}

#[derive(Debug)]
struct FailingPrimaryRelay {
    captured: Arc<Mutex<Vec<ChatCompletionRelayRequest>>>,
    failing_supplier_code: &'static str,
}

impl FailingPrimaryRelay {
    fn new(
        captured: Arc<Mutex<Vec<ChatCompletionRelayRequest>>>,
        failing_supplier_code: &'static str,
    ) -> Self {
        Self {
            captured,
            failing_supplier_code,
        }
    }
}

#[derive(Debug)]
struct RetryableStatusPrimaryRelay {
    captured: Arc<Mutex<Vec<ChatCompletionRelayRequest>>>,
    failing_supplier_code: &'static str,
}

impl RetryableStatusPrimaryRelay {
    fn new(
        captured: Arc<Mutex<Vec<ChatCompletionRelayRequest>>>,
        failing_supplier_code: &'static str,
    ) -> Self {
        Self {
            captured,
            failing_supplier_code,
        }
    }
}

impl ChatCompletionRelay for RetryableStatusPrimaryRelay {
    fn create_chat_completion<'a>(
        &'a self,
        request: ChatCompletionRelayRequest,
    ) -> std::pin::Pin<
        Box<
            dyn std::future::Future<
                    Output = sdkwork_cloudrouter_router_service::domain::DomainResult<
                        ChatCompletionRelayResponse,
                    >,
                > + Send
                + 'a,
        >,
    > {
        let supplier_code = request.supplier_code.clone();
        self.captured.lock().unwrap().push(request);
        Box::pin(async move {
            if supplier_code == self.failing_supplier_code {
                return Ok(ChatCompletionRelayResponse::json(
                    503,
                    serde_json::json!({
                        "error": {
                            "message": "upstream overloaded",
                            "type": "server_error",
                            "code": "overloaded"
                        }
                    }),
                ));
            }
            Ok(ChatCompletionRelayResponse::json(
                200,
                serde_json::json!({
                    "id": "chatcmpl-fallback",
                    "object": "chat.completion",
                    "model": "gpt-4o-mini",
                    "choices": [
                        {
                            "index": 0,
                            "message": {"role": "assistant", "content": "pong"},
                            "finish_reason": "stop"
                        }
                    ],
                    "usage": {"prompt_tokens": 2, "completion_tokens": 3, "total_tokens": 5}
                }),
            ))
        })
    }
}

impl ChatCompletionRelay for FailingPrimaryRelay {
    fn create_chat_completion<'a>(
        &'a self,
        request: ChatCompletionRelayRequest,
    ) -> std::pin::Pin<
        Box<
            dyn std::future::Future<
                    Output = sdkwork_cloudrouter_router_service::domain::DomainResult<
                        ChatCompletionRelayResponse,
                    >,
                > + Send
                + 'a,
        >,
    > {
        let supplier_code = request.supplier_code.clone();
        self.captured.lock().unwrap().push(request);
        Box::pin(async move {
            if supplier_code == self.failing_supplier_code {
                return Err(
                    sdkwork_cloudrouter_router_service::domain::DomainError::new(
                        "upstream connection failed",
                    ),
                );
            }
            Ok(ChatCompletionRelayResponse::json(
                200,
                serde_json::json!({
                    "id": "chatcmpl-fallback",
                    "object": "chat.completion",
                    "model": "gpt-4o-mini",
                    "choices": [
                        {
                            "index": 0,
                            "message": {"role": "assistant", "content": "pong"},
                            "finish_reason": "stop"
                        }
                    ],
                    "usage": {"prompt_tokens": 2, "completion_tokens": 3, "total_tokens": 5}
                }),
            ))
        })
    }
}

#[derive(Debug)]
struct RecordingStreamRelay {
    captured: Arc<Mutex<Vec<ChatCompletionRelayRequest>>>,
    body: String,
}

impl RecordingStreamRelay {
    fn new(captured: Arc<Mutex<Vec<ChatCompletionRelayRequest>>>) -> Self {
        Self {
            captured,
            body: "data: {\"id\":\"chatcmpl-stream\",\"choices\":[{\"delta\":{\"content\":\"pong\"}}]}\n\ndata: {\"id\":\"chatcmpl-stream\",\"choices\":[],\"usage\":{\"prompt_tokens\":1,\"completion_tokens\":1,\"total_tokens\":2}}\n\ndata: [DONE]\n\n".to_owned(),
        }
    }

    fn with_body(
        captured: Arc<Mutex<Vec<ChatCompletionRelayRequest>>>,
        body: impl Into<String>,
    ) -> Self {
        Self {
            captured,
            body: body.into(),
        }
    }
}

impl ChatCompletionStreamRelay for RecordingStreamRelay {
    fn create_chat_completion_stream<'a>(
        &'a self,
        request: ChatCompletionRelayRequest,
    ) -> std::pin::Pin<
        Box<
            dyn std::future::Future<
                    Output = sdkwork_cloudrouter_router_service::domain::DomainResult<
                        ChatCompletionStreamRelayResponse,
                    >,
                > + Send
                + 'a,
        >,
    > {
        self.captured.lock().unwrap().push(request);
        let body = self.body.clone();
        Box::pin(async move {
            Ok(ChatCompletionStreamRelayResponse::new(
                200,
                Some("text/event-stream".to_owned()),
                axum::body::Body::from(body),
            ))
        })
    }
}

#[derive(Debug)]
struct FailingPrimaryStreamRelay {
    captured: Arc<Mutex<Vec<ChatCompletionRelayRequest>>>,
    failing_supplier_code: &'static str,
}

impl FailingPrimaryStreamRelay {
    fn new(
        captured: Arc<Mutex<Vec<ChatCompletionRelayRequest>>>,
        failing_supplier_code: &'static str,
    ) -> Self {
        Self {
            captured,
            failing_supplier_code,
        }
    }
}

impl ChatCompletionStreamRelay for FailingPrimaryStreamRelay {
    fn create_chat_completion_stream<'a>(
        &'a self,
        request: ChatCompletionRelayRequest,
    ) -> std::pin::Pin<
        Box<
            dyn std::future::Future<
                    Output = sdkwork_cloudrouter_router_service::domain::DomainResult<
                        ChatCompletionStreamRelayResponse,
                    >,
                > + Send
                + 'a,
        >,
    > {
        let supplier_code = request.supplier_code.clone();
        self.captured.lock().unwrap().push(request);
        Box::pin(async move {
            if supplier_code == self.failing_supplier_code {
                return Err(
                    sdkwork_cloudrouter_router_service::domain::DomainError::new(
                        "upstream stream connection failed",
                    ),
                );
            }
            Ok(ChatCompletionStreamRelayResponse::new(
                200,
                Some("text/event-stream".to_owned()),
                axum::body::Body::from(
                    "data: {\"id\":\"chatcmpl-stream-fallback\",\"choices\":[{\"delta\":{\"content\":\"pong\"}}]}\n\ndata: {\"id\":\"chatcmpl-stream-fallback\",\"choices\":[],\"usage\":{\"prompt_tokens\":2,\"completion_tokens\":3,\"total_tokens\":5}}\n\ndata: [DONE]\n\n",
                ),
            ))
        })
    }
}

#[derive(Debug)]
struct MissingUsageRelay;

impl ChatCompletionRelay for MissingUsageRelay {
    fn create_chat_completion<'a>(
        &'a self,
        _request: ChatCompletionRelayRequest,
    ) -> std::pin::Pin<
        Box<
            dyn std::future::Future<
                    Output = sdkwork_cloudrouter_router_service::domain::DomainResult<
                        ChatCompletionRelayResponse,
                    >,
                > + Send
                + 'a,
        >,
    > {
        Box::pin(async {
            Ok(ChatCompletionRelayResponse::json(
                200,
                serde_json::json!({
                    "id": "chatcmpl-missing-usage",
                    "object": "chat.completion",
                    "model": "gpt-4o-mini",
                    "choices": [
                        {
                            "index": 0,
                            "message": {"role": "assistant", "content": "pong"},
                            "finish_reason": "stop"
                        }
                    ]
                }),
            ))
        })
    }
}

#[derive(Debug)]
struct RecordingUsageRecorder {
    captured: Arc<Mutex<Vec<GatewayUsageRecordCommand>>>,
    traces: Arc<Mutex<Vec<GatewayRequestTraceCommand>>>,
}

impl RecordingUsageRecorder {
    fn new(captured: Arc<Mutex<Vec<GatewayUsageRecordCommand>>>) -> Self {
        Self {
            captured,
            traces: Arc::new(Mutex::new(Vec::new())),
        }
    }

    fn with_traces(
        captured: Arc<Mutex<Vec<GatewayUsageRecordCommand>>>,
        traces: Arc<Mutex<Vec<GatewayRequestTraceCommand>>>,
    ) -> Self {
        Self { captured, traces }
    }
}

impl GatewayUsageRecorder for RecordingUsageRecorder {
    fn record_gateway_trace<'a>(
        &'a self,
        command: GatewayRequestTraceCommand,
    ) -> std::pin::Pin<
        Box<
            dyn std::future::Future<
                    Output = sdkwork_cloudrouter_router_service::domain::DomainResult<()>,
                > + Send
                + 'a,
        >,
    > {
        self.traces.lock().unwrap().push(command);
        Box::pin(async { Ok(()) })
    }

    fn record_gateway_usage<'a>(
        &'a self,
        command: GatewayUsageRecordCommand,
    ) -> std::pin::Pin<
        Box<
            dyn std::future::Future<
                    Output = sdkwork_cloudrouter_router_service::domain::DomainResult<()>,
                > + Send
                + 'a,
        >,
    > {
        self.captured.lock().unwrap().push(command);
        Box::pin(async { Ok(()) })
    }
}

#[derive(Debug)]
struct RecordingInvocationPlugin {
    events: Arc<Mutex<Vec<String>>>,
}

impl RecordingInvocationPlugin {
    fn new(events: Arc<Mutex<Vec<String>>>) -> Self {
        Self { events }
    }
}

impl OpenAiInvocationPlugin for RecordingInvocationPlugin {
    fn before_route_selection<'a>(
        &'a self,
        context: &'a OpenAiInvocationContext,
    ) -> OpenAiInvocationPluginFuture<'a> {
        self.events.lock().unwrap().push(format!(
            "before_route_selection:{}",
            context.requested_model
        ));
        Box::pin(async { Ok(()) })
    }

    fn after_route_selection<'a>(
        &'a self,
        _context: &'a OpenAiInvocationContext,
        route: &'a mut OpenAiUpstreamRoute,
    ) -> OpenAiInvocationPluginFuture<'a> {
        self.events.lock().unwrap().push(format!(
            "after_route_selection:{}:{}",
            route.supplier_code, route.account_id
        ));
        Box::pin(async { Ok(()) })
    }

    fn before_relay<'a>(
        &'a self,
        _context: &'a OpenAiInvocationContext,
        route: &'a mut OpenAiUpstreamRoute,
    ) -> OpenAiInvocationPluginFuture<'a> {
        self.events.lock().unwrap().push(format!(
            "before_relay:{}",
            route.provider_base_url.as_deref().unwrap_or_default()
        ));
        Box::pin(async { Ok(()) })
    }

    fn after_relay<'a>(
        &'a self,
        _context: &'a OpenAiInvocationContext,
        _route: &'a OpenAiUpstreamRoute,
        outcome: &'a OpenAiInvocationRelayOutcome,
    ) -> OpenAiInvocationPluginFuture<'a> {
        self.events
            .lock()
            .unwrap()
            .push(format!("after_relay:{}", outcome.status_code));
        Box::pin(async { Ok(()) })
    }

    fn on_route_fault<'a>(
        &'a self,
        _context: &'a OpenAiInvocationContext,
        route: &'a OpenAiUpstreamRoute,
        fault: &'a OpenAiInvocationFault,
    ) -> OpenAiInvocationPluginFuture<'a> {
        self.events.lock().unwrap().push(format!(
            "route_fault:{}:{}",
            route.supplier_code, fault.error_code
        ));
        Box::pin(async { Ok(()) })
    }

    fn on_route_success<'a>(
        &'a self,
        _context: &'a OpenAiInvocationContext,
        route: &'a OpenAiUpstreamRoute,
        outcome: &'a OpenAiInvocationRelayOutcome,
    ) -> OpenAiInvocationPluginFuture<'a> {
        self.events.lock().unwrap().push(format!(
            "route_success:{}:{}",
            route.supplier_code, outcome.status_code
        ));
        Box::pin(async { Ok(()) })
    }
}

#[derive(Debug)]
struct BlockingInvocationPlugin {
    events: Arc<Mutex<Vec<String>>>,
}

impl BlockingInvocationPlugin {
    fn new(events: Arc<Mutex<Vec<String>>>) -> Self {
        Self { events }
    }
}

impl OpenAiInvocationPlugin for BlockingInvocationPlugin {
    fn before_relay<'a>(
        &'a self,
        _context: &'a OpenAiInvocationContext,
        route: &'a mut OpenAiUpstreamRoute,
    ) -> OpenAiInvocationPluginFuture<'a> {
        self.events
            .lock()
            .unwrap()
            .push(format!("blocked_before_relay:{}", route.supplier_code));
        Box::pin(async {
            Err(OpenAiInvocationPluginError::new(
                StatusCode::TOO_MANY_REQUESTS,
                "quota_exceeded",
                "rate_limit_error",
                "request quota is exhausted",
            ))
        })
    }
}

#[derive(Debug)]
struct FailingAfterRelayInvocationPlugin {
    events: Arc<Mutex<Vec<String>>>,
}

impl FailingAfterRelayInvocationPlugin {
    fn new(events: Arc<Mutex<Vec<String>>>) -> Self {
        Self { events }
    }
}

impl OpenAiInvocationPlugin for FailingAfterRelayInvocationPlugin {
    fn after_relay<'a>(
        &'a self,
        _context: &'a OpenAiInvocationContext,
        _route: &'a OpenAiUpstreamRoute,
        outcome: &'a OpenAiInvocationRelayOutcome,
    ) -> OpenAiInvocationPluginFuture<'a> {
        self.events
            .lock()
            .unwrap()
            .push(format!("after_relay_failed:{}", outcome.status_code));
        Box::pin(async {
            Err(OpenAiInvocationPluginError::new(
                StatusCode::BAD_GATEWAY,
                "monitoring_failed",
                "server_error",
                "monitoring sink is unavailable",
            ))
        })
    }

    fn on_error<'a>(
        &'a self,
        _context: &'a OpenAiInvocationContext,
        _route: Option<&'a OpenAiUpstreamRoute>,
        error: &'a OpenAiInvocationPluginError,
    ) -> OpenAiInvocationPluginFuture<'a> {
        self.events
            .lock()
            .unwrap()
            .push(format!("observed_error:{}", error.code));
        Box::pin(async { Ok(()) })
    }
}

#[derive(Debug)]
struct RecordingErrorInvocationPlugin {
    events: Arc<Mutex<Vec<String>>>,
}

impl RecordingErrorInvocationPlugin {
    fn new(events: Arc<Mutex<Vec<String>>>) -> Self {
        Self { events }
    }
}

impl OpenAiInvocationPlugin for RecordingErrorInvocationPlugin {
    fn on_error<'a>(
        &'a self,
        _context: &'a OpenAiInvocationContext,
        route: Option<&'a OpenAiUpstreamRoute>,
        error: &'a OpenAiInvocationPluginError,
    ) -> OpenAiInvocationPluginFuture<'a> {
        self.events.lock().unwrap().push(format!(
            "error:{}:{}:{}",
            error.status_code.as_u16(),
            error.code,
            route
                .map(|route| route.supplier_code.as_str())
                .unwrap_or("unrouted")
        ));
        Box::pin(async { Ok(()) })
    }
}

#[derive(Debug)]
struct AccountOverrideInvocationPlugin;

impl OpenAiInvocationPlugin for AccountOverrideInvocationPlugin {
    fn before_relay<'a>(
        &'a self,
        _context: &'a OpenAiInvocationContext,
        route: &'a mut OpenAiUpstreamRoute,
    ) -> OpenAiInvocationPluginFuture<'a> {
        route.provider_base_url =
            Some("http://plugin-upstream-account-group.internal/openrouter".to_owned());
        route.provider_secret_ref = Some("vault://providers/openrouter/account/plugin".to_owned());
        route.provider_auth_profile = ProviderAuthProfile::header("x-api-key");
        route.provider_timeout_ms = Some(12_000);
        Box::pin(async { Ok(()) })
    }
}

#[tokio::test]
async fn openai_chat_completions_fails_over_to_next_account_after_primary_relay_failure() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "openrouter-fallback",
            3002,
            "openai/gpt-4o-mini-fallback",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/openrouter-fallback"),
            Some("vault://providers/openrouter/account/fallback"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter-fallback", 3002)
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/openrouter-fallback"),
                Some("vault://providers/openrouter/account/fallback"),
            )
            .with_account_group_binding(10, 200, 100),
    );
    add_openrouter_fallback_prices(&mut catalog);

    let route_plan = UpstreamRouteSelector::new(&catalog)
        .select_model_route_plan(SelectUpstreamModelRouteQuery {
            preferred_group_id: None,
            context: AuthenticatedApiKeyContext {
                api_key_id: 101,
                tenant_id: 10,
                organization_id: 20,
                user_id: 30,
                api_key_name_snapshot: "sk-live".to_owned(),
                group_id: 10,
                group_code: "standard-group".to_owned(),
                pricing_plan_code: "standard".to_owned(),
            },
            catalog_key: "openai/gpt-4o-mini".to_owned(),
            requested_model: "gpt-4o-mini".to_owned(),
            api_code: "openai.chat_completions".to_owned(),
            capability: RoutingCapability::Chat,
            billing_meter: BillingMeter::LlmInputToken,
            pricing_required: true,
        })
        .unwrap();
    assert_eq!(
        vec![3001, 3002],
        route_plan
            .routes
            .iter()
            .map(|route| route.route.account_id)
            .collect::<Vec<_>>()
    );

    let captured = Arc::new(Mutex::new(Vec::new()));
    let usage_records = Arc::new(Mutex::new(Vec::new()));
    let error_events = Arc::new(Mutex::new(Vec::new()));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_and_usage_recorder_and_plugins(
        Arc::new(catalog),
        hasher,
        Arc::new(FailingPrimaryRelay::new(Arc::clone(&captured), "openrouter")),
        Arc::new(RecordingUsageRecorder::new(Arc::clone(&usage_records))),
        vec![Arc::new(RecordingErrorInvocationPlugin::new(Arc::clone(&error_events)))],
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .header("x-request-id", "req-failover")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(2, captured.len());
    assert_eq!("openrouter", captured[0].supplier_code);
    assert_eq!("openrouter-fallback", captured[1].supplier_code);

    let usage_records = usage_records.lock().unwrap();
    assert_chat_meter_records(&usage_records);
    for command in usage_records.iter() {
        assert_server_generated_request_id(&command.request_id, "req-failover");
        assert_eq!("openrouter-fallback", command.supplier_code);
        assert_eq!(3002, command.account_id);
    }
    assert_eq!(
        2,
        usage_record_for_meter(&usage_records, "llm_input_token").prompt_tokens
    );
    assert_eq!(
        3,
        usage_record_for_meter(&usage_records, "llm_output_token").completion_tokens
    );

    assert_eq!(
        vec!["error:502:provider_relay_failed:openrouter"],
        *error_events.lock().unwrap()
    );
}

#[tokio::test]
async fn openai_chat_completions_fails_over_after_retryable_provider_status() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "openrouter-fallback",
            3002,
            "openai/gpt-4o-mini-fallback",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/openrouter-fallback"),
            Some("vault://providers/openrouter/account/fallback"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter-fallback", 3002)
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/openrouter-fallback"),
                Some("vault://providers/openrouter/account/fallback"),
            )
            .with_account_group_binding(10, 200, 100),
    );
    add_openrouter_fallback_prices(&mut catalog);

    let captured = Arc::new(Mutex::new(Vec::new()));
    let usage_records = Arc::new(Mutex::new(Vec::new()));
    let router =
        sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_and_usage_recorder(
            Arc::new(catalog),
            hasher,
            Arc::new(RetryableStatusPrimaryRelay::new(
                Arc::clone(&captured),
                "openrouter",
            )),
            Arc::new(RecordingUsageRecorder::new(Arc::clone(&usage_records))),
        );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .header("x-request-id", "req-http-failover")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(2, captured.len());
    assert_eq!("openrouter", captured[0].supplier_code);
    assert_eq!("openrouter-fallback", captured[1].supplier_code);
    assert_eq!(3002, usage_records.lock().unwrap()[0].account_id);
}

#[tokio::test]
async fn openai_chat_completions_uses_runtime_default_retry_policy_for_status_failover() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter", 3001)
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/openrouter"),
                Some("vault://providers/openrouter/account/main"),
            )
            .with_timeout_ms(30_000)
            .with_account_group_binding(10, 100, 100),
    );
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "openrouter-fallback",
            3002,
            "openai/gpt-4o-mini-fallback",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/openrouter-fallback"),
            Some("vault://providers/openrouter/account/fallback"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter-fallback", 3002)
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/openrouter-fallback"),
                Some("vault://providers/openrouter/account/fallback"),
            )
            .with_account_group_binding(10, 200, 100),
    );
    add_openrouter_fallback_prices(&mut catalog);

    let captured = Arc::new(Mutex::new(Vec::new()));
    let usage_records = Arc::new(Mutex::new(Vec::new()));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_usage_recorder_plugins_and_runtime_config(
        Arc::new(catalog),
        hasher,
        Arc::new(RetryableStatusPrimaryRelay::new(
            Arc::clone(&captured),
            "openrouter",
        )),
        Arc::new(RecordingUsageRecorder::new(Arc::clone(&usage_records))),
        Vec::new(),
        OpenAiRuntimeRouteConfig::new(
            ProviderRetryPolicy::new(2, vec![429], 0).unwrap(),
            OpenAiRuntimeFailureStrategy::Failover,
        ),
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .header("x-request-id", "req-http-runtime-retry-policy")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::SERVICE_UNAVAILABLE, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!("openrouter", captured[0].supplier_code);
    assert!(usage_records.lock().unwrap().is_empty());
}

#[tokio::test]
async fn openai_chat_completions_fail_closed_strategy_stops_after_retryable_provider_status() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "openrouter-fallback",
            3002,
            "openai/gpt-4o-mini-fallback",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/openrouter-fallback"),
            Some("vault://providers/openrouter/account/fallback"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter-fallback", 3002)
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/openrouter-fallback"),
                Some("vault://providers/openrouter/account/fallback"),
            )
            .with_account_group_binding(10, 200, 100),
    );
    add_openrouter_fallback_prices(&mut catalog);

    let captured = Arc::new(Mutex::new(Vec::new()));
    let usage_records = Arc::new(Mutex::new(Vec::new()));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_usage_recorder_plugins_and_failure_strategy(
        Arc::new(catalog),
        hasher,
        Arc::new(RetryableStatusPrimaryRelay::new(
            Arc::clone(&captured),
            "openrouter",
        )),
        Arc::new(RecordingUsageRecorder::new(Arc::clone(&usage_records))),
        Vec::new(),
        OpenAiRuntimeFailureStrategy::FailClosed,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .header("x-request-id", "req-http-fail-closed")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::SERVICE_UNAVAILABLE, response.status());
    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!("openrouter", captured[0].supplier_code);
    assert!(usage_records.lock().unwrap().is_empty());
}

#[tokio::test]
async fn openai_chat_completions_stream_fails_over_to_next_account_before_response_start() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let mut catalog = catalog_with_hashed_api_key_without_routing(key_hash);
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "openrouter-fallback",
            3002,
            "openai/gpt-4o-mini-fallback",
        )
        .with_upstream_endpoint(
            Some("http://provider-proxy.internal/openrouter-fallback"),
            Some("vault://providers/openrouter/account/fallback"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter-fallback", 3002)
            .with_upstream_endpoint(
                Some("http://provider-proxy.internal/openrouter-fallback"),
                Some("vault://providers/openrouter/account/fallback"),
            )
            .with_account_group_binding(10, 200, 100),
    );
    add_openrouter_fallback_prices(&mut catalog);

    let captured = Arc::new(Mutex::new(Vec::new()));
    let usage_records = Arc::new(Mutex::new(Vec::new()));
    let events = Arc::new(Mutex::new(Vec::new()));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relays_and_usage_recorder_and_plugins(
        Arc::new(catalog),
        hasher,
        Arc::new(RecordingRelay::new(Arc::new(Mutex::new(Vec::new())))),
        Arc::new(FailingPrimaryStreamRelay::new(Arc::clone(&captured), "openrouter")),
        Arc::new(RecordingUsageRecorder::new(Arc::clone(&usage_records))),
        vec![Arc::new(RecordingInvocationPlugin::new(Arc::clone(&events)))],
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .header("x-request-id", "req-stream-failover")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}],"stream":true}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let body = String::from_utf8(body.to_vec()).unwrap();
    assert!(body.contains("chatcmpl-stream-fallback"));

    let captured = captured.lock().unwrap();
    assert_eq!(2, captured.len());
    assert_eq!("openrouter", captured[0].supplier_code);
    assert_eq!("openrouter-fallback", captured[1].supplier_code);

    let usage_records = usage_records.lock().unwrap();
    assert_chat_meter_records(&usage_records);
    for command in usage_records.iter() {
        assert_server_generated_request_id(&command.request_id, "req-stream-failover");
        assert!(command.streaming);
        assert_eq!("openrouter-fallback", command.supplier_code);
        assert_eq!(3002, command.account_id);
    }

    let events = events.lock().unwrap();
    assert!(events.contains(&"route_fault:openrouter:provider_relay_failed".to_owned()));
    assert!(events.contains(&"route_success:openrouter-fallback:200".to_owned()));
}

#[tokio::test]
async fn openai_chat_invocation_plugins_observe_route_and_relay_lifecycle() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let captured = Arc::new(Mutex::new(Vec::new()));
    let events = Arc::new(Mutex::new(Vec::new()));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_and_plugins(
        Arc::new(catalog_with_hashed_api_key(key_hash)),
        hasher,
        Arc::new(RecordingRelay::new(Arc::clone(&captured))),
        vec![Arc::new(RecordingInvocationPlugin::new(Arc::clone(
            &events,
        )))],
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    assert_eq!(
        vec![
            "before_route_selection:gpt-4o-mini",
            "after_route_selection:openrouter:3001",
            "before_relay:http://provider-proxy.internal/openrouter",
            "route_success:openrouter:200",
            "after_relay:200",
        ],
        *events.lock().unwrap()
    );
    assert_eq!(1, captured.lock().unwrap().len());
}

#[tokio::test]
async fn openai_chat_invocation_plugin_can_short_circuit_before_relay_without_calling_provider() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let captured = Arc::new(Mutex::new(Vec::new()));
    let events = Arc::new(Mutex::new(Vec::new()));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_and_plugins(
        Arc::new(catalog_with_hashed_api_key(key_hash)),
        hasher,
        Arc::new(RecordingRelay::new(Arc::clone(&captured))),
        vec![Arc::new(BlockingInvocationPlugin::new(Arc::clone(&events)))],
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::TOO_MANY_REQUESTS, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let payload: serde_json::Value = serde_json::from_slice(&body).unwrap();
    assert_eq!("quota_exceeded", payload["error"]["code"].as_str().unwrap());
    assert_eq!(
        vec!["blocked_before_relay:openrouter"],
        *events.lock().unwrap()
    );
    assert!(captured.lock().unwrap().is_empty());
}

#[tokio::test]
async fn openai_chat_invocation_plugin_observes_provider_relay_errors() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let events = Arc::new(Mutex::new(Vec::new()));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_and_plugins(
        Arc::new(catalog_with_hashed_api_key(key_hash)),
        hasher,
        Arc::new(FailingRelay),
        vec![Arc::new(RecordingErrorInvocationPlugin::new(Arc::clone(
            &events,
        )))],
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::BAD_GATEWAY, response.status());
    assert_eq!(
        vec!["error:502:provider_relay_failed:openrouter"],
        *events.lock().unwrap()
    );
}

#[tokio::test]
async fn openai_chat_invocation_plugin_cannot_override_selected_provider_account_before_relay() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let captured = Arc::new(Mutex::new(Vec::new()));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_and_plugins(
        Arc::new(catalog_with_hashed_api_key(key_hash)),
        hasher,
        Arc::new(RecordingRelay::new(Arc::clone(&captured))),
        vec![Arc::new(AccountOverrideInvocationPlugin)],
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::INTERNAL_SERVER_ERROR, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let payload: serde_json::Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(
        "upstream_route_mutation_not_allowed",
        payload["error"]["code"]
    );
    assert!(payload["error"]["message"]
        .as_str()
        .unwrap()
        .contains("plugin mutated the selected upstream route"));

    let captured = captured.lock().unwrap();
    assert!(captured.is_empty());
}

#[tokio::test]
async fn openai_chat_completions_relays_non_stream_request_after_auth_model_and_price_validation() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog_with_hashed_api_key(key_hash)),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let payload: serde_json::Value = serde_json::from_slice(&body).unwrap();

    assert_eq!("chatcmpl-test", payload["id"]);
    assert_eq!("pong", payload["choices"][0]["message"]["content"]);

    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!(101, captured[0].api_key_id);
    assert_eq!(10, captured[0].tenant_id);
    assert_eq!(20, captured[0].organization_id);
    assert_eq!(30, captured[0].user_id);
    assert_eq!("standard-group", captured[0].group_code);
    assert_eq!("standard", captured[0].pricing_plan_code);
    assert_eq!("gpt-4o-mini", captured[0].model);
    assert_eq!("openrouter", captured[0].supplier_code);
    assert_eq!("gpt-4o-mini", captured[0].provider_model);
    assert_eq!(
        Some("http://provider-proxy.internal/openrouter"),
        captured[0].provider_base_url.as_deref()
    );
    assert_eq!(
        Some("vault://providers/openrouter/account/main"),
        captured[0].provider_secret_ref.as_deref()
    );
    assert_eq!(Some(30_000), captured[0].provider_timeout_ms);
    assert_eq!(
        Some(ProviderRetryPolicy::new(3, vec![429, 503], 0).unwrap()),
        captured[0].provider_retry_policy
    );
    assert_eq!("ping", captured[0].request_body["messages"][0]["content"]);
}

#[tokio::test]
async fn openai_chat_completions_carries_channel_retry_policy_to_non_stream_relay() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay(
        Arc::new(catalog_with_hashed_api_key(key_hash)),
        hasher,
        relay,
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());

    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!("openrouter", captured[0].supplier_code);
    assert_eq!(Some(30_000), captured[0].provider_timeout_ms);
    assert_eq!(
        Some(ProviderRetryPolicy::new(3, vec![429, 503], 0).unwrap()),
        captured[0].provider_retry_policy
    );
}

#[tokio::test]
async fn openai_chat_completions_records_non_stream_usage_after_provider_success() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let relay_captured = Arc::new(Mutex::new(Vec::new()));
    let usage_captured = Arc::new(Mutex::new(Vec::new()));
    let relay = Arc::new(RecordingRelay::new(Arc::clone(&relay_captured)));
    let recorder = Arc::new(RecordingUsageRecorder::new(Arc::clone(&usage_captured)));
    let router =
        sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_and_usage_recorder(
            Arc::new(catalog_with_hashed_api_key(key_hash)),
            hasher,
            relay,
            recorder,
        );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .header("x-request-id", "req-chat-usage-1")
                .header("x-trace-id", "trace-chat-usage-1")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());

    let captured = usage_captured.lock().unwrap();
    assert_chat_meter_records(&captured);
    let command = usage_record_for_meter(&captured, "llm_input_token");
    let output = usage_record_for_meter(&captured, "llm_output_token");
    let cache = usage_record_for_meter(&captured, "llm_cache_read_token");
    assert_server_generated_request_id(&command.request_id, "req-chat-usage-1");
    assert_eq!(Some("trace-chat-usage-1"), command.trace_id.as_deref());
    assert_eq!(10, command.tenant_id);
    assert_eq!(20, command.organization_id);
    assert_eq!(30, command.user_id);
    assert_eq!(101, command.api_key_id);
    assert_eq!(10, command.account_group_id);
    assert_eq!("standard-group", command.upstream_account_group_snapshot);
    assert_eq!("sk-live", command.api_key_name_snapshot);
    assert_eq!("openai/gpt-4o-mini", command.catalog_key);
    assert_eq!("gpt-4o-mini", command.requested_model);
    assert_eq!("openai/gpt-4o-mini", command.requested_model_catalog_key);
    assert_eq!("openrouter", command.supplier_code);
    assert_eq!(3001, command.account_id);
    assert_eq!("gpt-4o-mini", command.provider_model);
    assert_eq!("gpt-4o-mini", command.provider_native_model);
    assert_eq!("/v1/chat/completions", command.request_path);
    assert_eq!("POST", command.http_method);
    assert_eq!(200, command.http_status);
    assert!(!command.streaming);
    assert_eq!(1, command.prompt_tokens);
    assert_eq!(1, output.completion_tokens);
    assert_eq!(0, command.cached_tokens);
    assert_eq!(0, cache.cached_tokens);
    assert_eq!(
        2,
        captured
            .iter()
            .map(|record| record.total_tokens)
            .sum::<i64>()
    );
    assert_eq!("0.180000000000", command.base_input_unit_price);
    assert_eq!("0.720000000000", output.base_output_unit_price);
    assert_eq!("0.090000000000", cache.cache_read_unit_price);
    assert_eq!("1.100000", command.rate_multiplier);
    assert_eq!("1.200000", command.reference_multiplier);
    assert_eq!("0.000000150000", command.official_reference_amount);
    assert_eq!("0.000000198000", command.customer_charge_amount);
    assert_eq!("0.000000110000", command.upstream_cost_amount);
    assert_eq!("0.000000600000", output.official_reference_amount);
    assert_eq!("0.000000792000", output.customer_charge_amount);
    assert_eq!("0.000000440000", output.upstream_cost_amount);
    assert_eq!("0.000000000000", cache.customer_charge_amount);
    assert_eq!("USD", command.currency);
    assert_eq!("standard", command.pricing_plan_code);
    let pricing_snapshot: serde_json::Value =
        serde_json::from_str(&command.pricing_snapshot).unwrap();
    assert_eq!(
        "price_service",
        pricing_snapshot["source"].as_str().unwrap()
    );
    assert_eq!(
        "openai/gpt-4o-mini",
        pricing_snapshot["resource"]["catalogKey"].as_str().unwrap()
    );
    assert_eq!(
        "llm_input_token",
        pricing_snapshot["resource"]["meterCode"].as_str().unwrap()
    );
}

#[tokio::test]
async fn openai_chat_completions_records_spend_per_million_with_cache_read_price() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let usage_captured = Arc::new(Mutex::new(Vec::new()));
    let recorder = Arc::new(RecordingUsageRecorder::new(Arc::clone(&usage_captured)));
    let router =
        sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_and_usage_recorder(
            Arc::new(catalog_with_hashed_api_key(key_hash)),
            hasher,
            Arc::new(CachedUsageRelay),
            recorder,
        );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .header("x-request-id", "req-chat-cached-usage")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());

    let captured = usage_captured.lock().unwrap();
    assert_chat_meter_records(&captured);
    let input = usage_record_for_meter(&captured, "llm_input_token");
    let output = usage_record_for_meter(&captured, "llm_output_token");
    let cache = usage_record_for_meter(&captured, "llm_cache_read_token");
    assert_eq!(750_000, input.prompt_tokens);
    assert_eq!(250_000, cache.cached_tokens);
    assert_eq!(500_000, output.completion_tokens);
    assert_eq!("0.180000000000", input.base_input_unit_price);
    assert_eq!("0.090000000000", cache.cache_read_unit_price);
    assert_eq!("0.720000000000", output.base_output_unit_price);
    assert_eq!("0.148500000000", input.customer_charge_amount);
    assert_eq!("0.024750000000", cache.customer_charge_amount);
    assert_eq!("0.396000000000", output.customer_charge_amount);
    assert_eq!("0.082500000000", input.upstream_cost_amount);
    assert_eq!("0.013750000000", cache.upstream_cost_amount);
    assert_eq!("0.220000000000", output.upstream_cost_amount);
}

#[tokio::test]
async fn openai_chat_completions_records_usage_even_when_after_relay_observer_fails() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let usage_captured = Arc::new(Mutex::new(Vec::new()));
    let events = Arc::new(Mutex::new(Vec::new()));
    let recorder = Arc::new(RecordingUsageRecorder::new(Arc::clone(&usage_captured)));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_and_usage_recorder_and_plugins(
        Arc::new(catalog_with_hashed_api_key(key_hash)),
        hasher,
        Arc::new(RecordingRelay::new(Arc::new(Mutex::new(Vec::new())))),
        recorder,
        vec![Arc::new(FailingAfterRelayInvocationPlugin::new(Arc::clone(&events)))],
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .header("x-request-id", "req-chat-after-relay-observer-fails")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    assert_eq!(
        vec!["after_relay_failed:200", "observed_error:monitoring_failed"],
        *events.lock().unwrap()
    );
    let captured = usage_captured.lock().unwrap();
    assert_chat_meter_records(&captured);
    for command in captured.iter() {
        assert_server_generated_request_id(
            &command.request_id,
            "req-chat-after-relay-observer-fails",
        );
    }
    assert_eq!(
        "0.000000198000",
        usage_record_for_meter(&captured, "llm_input_token").customer_charge_amount
    );
    assert_eq!(
        "0.000000792000",
        usage_record_for_meter(&captured, "llm_output_token").customer_charge_amount
    );
}

#[tokio::test]
async fn openai_chat_completions_rejects_usage_recording_when_success_response_omits_usage() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let usage_captured = Arc::new(Mutex::new(Vec::new()));
    let trace_captured = Arc::new(Mutex::new(Vec::new()));
    let events = Arc::new(Mutex::new(Vec::new()));
    let recorder = Arc::new(RecordingUsageRecorder::with_traces(
        Arc::clone(&usage_captured),
        Arc::clone(&trace_captured),
    ));
    let router = sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_and_usage_recorder_and_plugins(
        Arc::new(catalog_with_hashed_api_key(key_hash)),
        hasher,
        Arc::new(MissingUsageRelay),
        recorder,
        vec![Arc::new(RecordingInvocationPlugin::new(Arc::clone(&events)))],
    );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::BAD_GATEWAY, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let payload: serde_json::Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(
        "provider_usage_missing",
        payload["error"]["code"].as_str().unwrap()
    );
    assert!(usage_captured.lock().unwrap().is_empty());
    let traces = trace_captured.lock().unwrap();
    assert_eq!(1, traces.len());
    assert_eq!(
        Some("provider_usage_missing"),
        traces[0].provider_error_code.as_deref()
    );
    let events = events.lock().unwrap();
    assert!(events.contains(&"route_fault:openrouter:provider_usage_missing".to_owned()));
    assert!(!events.contains(&"route_success:openrouter:200".to_owned()));
    assert!(!events.contains(&"after_relay:200".to_owned()));
}

#[tokio::test]
async fn openai_chat_completions_relays_stream_request_after_auth_model_and_price_validation() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let captured = Arc::new(Mutex::new(Vec::new()));
    let stream_relay = Arc::new(RecordingStreamRelay::new(Arc::clone(&captured)));
    let router =
        sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_streaming_relay(
            Arc::new(catalog_with_hashed_api_key(key_hash)),
            hasher,
            stream_relay,
        );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}],"stream":true}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    assert_eq!(
        Some("text/event-stream"),
        response
            .headers()
            .get("content-type")
            .and_then(|value| value.to_str().ok())
    );
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let body = String::from_utf8(body.to_vec()).unwrap();

    assert!(body.contains("data: "));
    assert!(body.contains("chatcmpl-stream"));
    assert!(body.contains("data: [DONE]"));

    let captured = captured.lock().unwrap();
    assert_eq!(1, captured.len());
    assert_eq!(101, captured[0].api_key_id);
    assert_eq!("standard-group", captured[0].group_code);
    assert_eq!("openrouter", captured[0].supplier_code);
    assert_eq!("gpt-4o-mini", captured[0].provider_model);
    assert_eq!(Some(30_000), captured[0].provider_timeout_ms);
    assert_eq!(true, captured[0].request_body["stream"]);
    assert_eq!(
        true,
        captured[0].request_body["stream_options"]["include_usage"]
    );
    assert_eq!("ping", captured[0].request_body["messages"][0]["content"]);
}

#[tokio::test]
async fn openai_chat_completions_records_failed_provider_status_trace_without_usage_fact() {
    let hasher = HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap();
    let key_hash = hasher.hash_secret("sk-live").unwrap();
    let catalog = Arc::new(catalog_with_hashed_api_key(key_hash));
    let usage_captured = Arc::new(Mutex::new(Vec::new()));
    let trace_captured = Arc::new(Mutex::new(Vec::new()));
    let recorder = Arc::new(RecordingUsageRecorder::with_traces(
        Arc::clone(&usage_captured),
        Arc::clone(&trace_captured),
    ));
    let router =
        sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relay_and_usage_recorder(
            catalog,
            Arc::new(hasher),
            Arc::new(RetryableStatusPrimaryRelay::new(
                Arc::new(Mutex::new(Vec::new())),
                "openrouter",
            )),
            recorder,
        );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live")
                .header("x-request-id", "req-chat-upstream-503")
                .header("x-trace-id", "trace-chat-upstream-503")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::SERVICE_UNAVAILABLE, response.status());
    assert!(usage_captured.lock().unwrap().is_empty());
    let traces = trace_captured.lock().unwrap();
    assert_eq!(1, traces.len());
    let trace = &traces[0];
    assert_server_generated_request_id(&trace.request_id, "req-chat-upstream-503");
    assert_eq!(Some("trace-chat-upstream-503"), trace.trace_id.as_deref());
    assert_eq!(10, trace.tenant_id);
    assert_eq!(20, trace.organization_id);
    assert_eq!(30, trace.user_id);
    assert_eq!(101, trace.api_key_id);
    assert_eq!("standard-group", trace.upstream_account_group_snapshot);
    assert_eq!("gpt-4o-mini", trace.requested_model);
    assert_eq!("openai/gpt-4o-mini", trace.requested_model_catalog_key);
    assert_eq!("openrouter", trace.supplier_code);
    assert_eq!(3001, trace.account_id);
    assert_eq!("gpt-4o-mini", trace.provider_model);
    assert_eq!("gpt-4o-mini", trace.provider_native_model);
    assert_eq!(Some(503), trace.http_status);
    assert_eq!(Some("overloaded"), trace.provider_error_code.as_deref());
    assert_eq!(Some("server_error"), trace.error_type.as_deref());
    assert_eq!(
        Some("upstream overloaded"),
        trace.error_message_masked.as_deref()
    );
    assert_eq!(0, trace.total_tokens);
    assert!(!trace.streaming);
    assert!(trace.latency_ms.is_some_and(|value| value >= 1));
}

#[tokio::test]
async fn openai_chat_completions_records_stream_usage_after_provider_success() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let relay_captured = Arc::new(Mutex::new(Vec::new()));
    let usage_captured = Arc::new(Mutex::new(Vec::new()));
    let stream_relay = Arc::new(RecordingStreamRelay::new(Arc::clone(&relay_captured)));
    let recorder = Arc::new(RecordingUsageRecorder::new(Arc::clone(&usage_captured)));
    let router =
        sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relays_and_usage_recorder(
            Arc::new(catalog_with_hashed_api_key(key_hash)),
            hasher,
            Arc::new(RecordingRelay::new(Arc::new(Mutex::new(Vec::new())))),
            stream_relay,
            recorder,
        );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .header("x-request-id", "req-chat-stream-usage-1")
                .header("x-trace-id", "trace-chat-stream-usage-1")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}],"stream":true}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let body = String::from_utf8(body.to_vec()).unwrap();
    assert!(body.contains("chatcmpl-stream"));

    let captured = usage_captured.lock().unwrap();
    assert_chat_meter_records(&captured);
    let command = usage_record_for_meter(&captured, "llm_input_token");
    let output = usage_record_for_meter(&captured, "llm_output_token");
    assert_server_generated_request_id(&command.request_id, "req-chat-stream-usage-1");
    assert_eq!(
        Some("trace-chat-stream-usage-1"),
        command.trace_id.as_deref()
    );
    assert!(command.streaming);
    assert_eq!(1, command.prompt_tokens);
    assert_eq!(1, output.completion_tokens);
    assert_eq!("0.000000198000", command.customer_charge_amount);
    assert_eq!("0.000000110000", command.upstream_cost_amount);
    assert_eq!("0.000000792000", output.customer_charge_amount);
    assert_eq!("0.000000440000", output.upstream_cost_amount);
}

#[tokio::test]
async fn openai_chat_completions_records_stream_usage_from_crlf_sse_events() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let relay_captured = Arc::new(Mutex::new(Vec::new()));
    let usage_captured = Arc::new(Mutex::new(Vec::new()));
    let stream_relay = Arc::new(RecordingStreamRelay::with_body(
        Arc::clone(&relay_captured),
        "data: {\"id\":\"chatcmpl-stream-crlf\",\"choices\":[{\"delta\":{\"content\":\"pong\"}}]}\r\n\r\ndata: {\"id\":\"chatcmpl-stream-crlf\",\"choices\":[],\"usage\":{\"prompt_tokens\":3,\"completion_tokens\":5,\"total_tokens\":8}}\r\n\r\ndata: [DONE]\r\n\r\n",
    ));
    let recorder = Arc::new(RecordingUsageRecorder::new(Arc::clone(&usage_captured)));
    let router =
        sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relays_and_usage_recorder(
            Arc::new(catalog_with_hashed_api_key(key_hash)),
            hasher,
            Arc::new(RecordingRelay::new(Arc::new(Mutex::new(Vec::new())))),
            stream_relay,
            recorder,
        );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .header("x-request-id", "req-chat-stream-usage-crlf-1")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}],"stream":true}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let body = String::from_utf8(body.to_vec()).unwrap();
    assert!(body.contains("chatcmpl-stream-crlf"));

    let captured = usage_captured.lock().unwrap();
    assert_chat_meter_records(&captured);
    let command = usage_record_for_meter(&captured, "llm_input_token");
    let output = usage_record_for_meter(&captured, "llm_output_token");
    assert_server_generated_request_id(&command.request_id, "req-chat-stream-usage-crlf-1");
    assert!(command.streaming);
    assert_eq!(3, command.prompt_tokens);
    assert_eq!(5, output.completion_tokens);
    assert_eq!("0.000000594000", command.customer_charge_amount);
    assert_eq!("0.000000330000", command.upstream_cost_amount);
    assert_eq!("0.000003960000", output.customer_charge_amount);
    assert_eq!("0.000002200000", output.upstream_cost_amount);
}

#[tokio::test]
async fn openai_chat_completions_accepts_large_chunks_composed_of_bounded_sse_events() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let relay_captured = Arc::new(Mutex::new(Vec::new()));
    let usage_captured = Arc::new(Mutex::new(Vec::new()));
    let mut stream_body = String::with_capacity(300 * 1024);
    while stream_body.len() <= 256 * 1024 {
        stream_body.push_str(
            "data: {\"id\":\"chatcmpl-aggregate\",\"choices\":[{\"delta\":{\"content\":\"x\"}}]}\n\n",
        );
    }
    stream_body.push_str(
        "data: {\"id\":\"chatcmpl-aggregate\",\"choices\":[],\"usage\":{\"prompt_tokens\":3,\"completion_tokens\":5,\"total_tokens\":8}}\n\ndata: [DONE]\n\n",
    );
    let stream_relay = Arc::new(RecordingStreamRelay::with_body(
        Arc::clone(&relay_captured),
        stream_body,
    ));
    let recorder = Arc::new(RecordingUsageRecorder::new(Arc::clone(&usage_captured)));
    let router =
        sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relays_and_usage_recorder(
            Arc::new(catalog_with_hashed_api_key(key_hash)),
            hasher,
            Arc::new(RecordingRelay::new(Arc::new(Mutex::new(Vec::new())))),
            stream_relay,
            recorder,
        );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}],"stream":true}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let body = axum::body::to_bytes(response.into_body(), 512 * 1024)
        .await
        .unwrap();
    assert!(body.len() > 256 * 1024);
    let captured = usage_captured.lock().unwrap();
    assert_chat_meter_records(&captured);
    assert_eq!(
        8,
        captured
            .iter()
            .map(|record| record.total_tokens)
            .sum::<i64>()
    );
}

#[tokio::test]
async fn openai_chat_completions_forwards_an_oversized_single_sse_event_without_failing_the_stream()
{
    // A single provider frame may legitimately be very large (a non-streamed tool
    // call, a long delta, an inline attachment). Usage always arrives in a small
    // terminal frame, so an oversized content frame must be forwarded byte for
    // byte instead of cutting the client stream mid-answer.
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let relay_captured = Arc::new(Mutex::new(Vec::new()));
    let usage_captured = Arc::new(Mutex::new(Vec::new()));
    let trace_captured = Arc::new(Mutex::new(Vec::new()));
    let stream_body = format!(
        "data: {{\"padding\":\"{}\"}}\n\n",
        "x".repeat(256 * 1024 + 1)
    );
    let stream_relay = Arc::new(RecordingStreamRelay::with_body(
        Arc::clone(&relay_captured),
        stream_body.clone(),
    ));
    let recorder = Arc::new(RecordingUsageRecorder::with_traces(
        Arc::clone(&usage_captured),
        Arc::clone(&trace_captured),
    ));
    let router =
        sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relays_and_usage_recorder(
            Arc::new(catalog_with_hashed_api_key(key_hash)),
            hasher,
            Arc::new(RecordingRelay::new(Arc::new(Mutex::new(Vec::new())))),
            stream_relay,
            recorder,
        );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}],"stream":true}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let body = axum::body::to_bytes(response.into_body(), 1024 * 1024)
        .await
        .expect("an oversized content frame must not fail the client stream");
    assert_eq!(
        body.len(),
        stream_body.len(),
        "every provider byte reaches the client"
    );
    assert_eq!(String::from_utf8(body.to_vec()).unwrap(), stream_body);

    // The provider sent no usage frame at all, so the recorder reports the
    // missing usage instead of a failed stream.
    assert!(usage_captured.lock().unwrap().is_empty());
    let traces = trace_captured.lock().unwrap();
    assert_eq!(1, traces.len());
    assert_eq!(
        Some("provider_usage_missing"),
        traces[0].provider_error_code.as_deref()
    );
}

#[tokio::test]
async fn openai_chat_completions_records_fault_trace_when_stream_provider_omits_usage() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let relay_captured = Arc::new(Mutex::new(Vec::new()));
    let usage_captured = Arc::new(Mutex::new(Vec::new()));
    let trace_captured = Arc::new(Mutex::new(Vec::new()));
    let stream_relay = Arc::new(RecordingStreamRelay::with_body(
        Arc::clone(&relay_captured),
        "data: {\"id\":\"chatcmpl-stream-missing-usage\",\"choices\":[{\"delta\":{\"content\":\"pong\"}}]}\n\ndata: [DONE]\n\n",
    ));
    let recorder = Arc::new(RecordingUsageRecorder::with_traces(
        Arc::clone(&usage_captured),
        Arc::clone(&trace_captured),
    ));
    let router =
        sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relays_and_usage_recorder(
            Arc::new(catalog_with_hashed_api_key(key_hash)),
            hasher,
            Arc::new(RecordingRelay::new(Arc::new(Mutex::new(Vec::new())))),
            stream_relay,
            recorder,
        );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .header("x-request-id", "req-chat-stream-missing-usage-1")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}],"stream":true}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let body = String::from_utf8(body.to_vec()).unwrap();
    assert!(body.contains("chatcmpl-stream-missing-usage"), "{body}");
    assert!(body.ends_with("data: [DONE]\n\n"), "{body}");

    assert!(usage_captured.lock().unwrap().is_empty());
    let traces = trace_captured.lock().unwrap();
    assert_eq!(1, traces.len());
    let trace = &traces[0];
    assert_server_generated_request_id(&trace.request_id, "req-chat-stream-missing-usage-1");
    assert!(trace.streaming);
    assert_eq!(Some(200), trace.http_status);
    assert_eq!(
        Some("provider_usage_missing"),
        trace.provider_error_code.as_deref()
    );
    assert_eq!(Some("server_error"), trace.error_type.as_deref());
    assert!(trace
        .error_message_masked
        .as_deref()
        .is_some_and(|message| message.contains("missing terminal usage")));
}

#[tokio::test]
async fn openai_chat_completions_reports_stream_missing_usage_as_plugin_fault() {
    let hasher =
        Arc::new(HmacSha256ApiKeySecretHasher::new("0123456789abcdef0123456789abcdef").unwrap());
    let key_hash = hasher.hash_secret("sk-live-secret").unwrap();
    let relay_captured = Arc::new(Mutex::new(Vec::new()));
    let usage_captured = Arc::new(Mutex::new(Vec::new()));
    let trace_captured = Arc::new(Mutex::new(Vec::new()));
    let events = Arc::new(Mutex::new(Vec::new()));
    let stream_relay = Arc::new(RecordingStreamRelay::with_body(
        Arc::clone(&relay_captured),
        "data: {\"id\":\"chatcmpl-stream-missing-usage\",\"choices\":[{\"delta\":{\"content\":\"pong\"}}]}\n\ndata: [DONE]\n\n",
    ));
    let recorder = Arc::new(RecordingUsageRecorder::with_traces(
        Arc::clone(&usage_captured),
        Arc::clone(&trace_captured),
    ));
    let router =
        sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_relays_and_usage_recorder_and_plugins(
            Arc::new(catalog_with_hashed_api_key(key_hash)),
            hasher,
            Arc::new(RecordingRelay::new(Arc::new(Mutex::new(Vec::new())))),
            stream_relay,
            recorder,
            vec![Arc::new(RecordingInvocationPlugin::new(Arc::clone(&events)))],
        );

    let response = router
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .header("authorization", "Bearer sk-live-secret")
                .header("content-type", "application/json")
                .header("x-request-id", "req-chat-stream-missing-usage-plugin")
                .body(Body::from(
                    r#"{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}],"stream":true}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(StatusCode::OK, response.status());
    let body = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .unwrap();
    let body = String::from_utf8(body.to_vec()).unwrap();
    assert!(body.contains("chatcmpl-stream-missing-usage"), "{body}");
    assert!(usage_captured.lock().unwrap().is_empty());
    let traces = trace_captured.lock().unwrap();
    assert_eq!(1, traces.len());
    assert_eq!(
        Some("provider_usage_missing"),
        traces[0].provider_error_code.as_deref()
    );

    let events = events.lock().unwrap();
    assert!(events.contains(&"route_fault:openrouter:provider_usage_missing".to_owned()));
    assert!(!events.contains(&"route_success:openrouter:200".to_owned()));
    assert!(!events.contains(&"after_relay:200".to_owned()));
}
