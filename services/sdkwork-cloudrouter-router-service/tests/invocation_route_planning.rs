use axum::http::Method;
use sdkwork_cloudrouter_router_service::application::{
    AccountResolutionInterceptor, AuthenticatedApiKeyContext, Invocation, InvocationBody,
    InvocationClassificationRequest, InvocationInterceptor, InvocationRequest,
    InvocationResourceClassifier, InvocationRouteCandidateKind, OpenAiResourceClassifier,
    ProviderNativeResourceClassifier, RoutePlanningInterceptor, StickyRouteConstraint,
    StickyRouting,
};
use sdkwork_cloudrouter_router_service::domain::{
    AccountGroupSupportScope, AiModel, BillingMeter, DecimalValue, GatewayApiKey,
    GatewayApiKeyAccountGroupBinding, ModelMappingBindingType, ModelMappingRule, ModelPrice,
    ModelUpstreamRoute, ModelVendor, ModelVendorDefinition, Money, PriceSide, PricingPlan,
    RoutingCapability, SupportedModelEntry, UpstreamAccountFallbackMode, UpstreamAccountGroup,
    UpstreamAccountGroupBinding, UpstreamAccountRoute, UpstreamAccountRoutingStrategy,
    UpstreamResourceEntitlement,
};
use sdkwork_cloudrouter_router_service::ports::{AccountGroupModelAccess, VendorModelListEntry};
use sdkwork_cloudrouter_router_service::infrastructure::InMemoryPricingCatalog;
use serde_json::json;
use std::sync::Arc;

fn base_catalog() -> InMemoryPricingCatalog {
    base_catalog_with_group_strategy(UpstreamAccountRoutingStrategy::Weighted)
}

fn base_catalog_with_group_strategy(
    routing_strategy: UpstreamAccountRoutingStrategy,
) -> InMemoryPricingCatalog {
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_vendor(ModelVendorDefinition::new(
        "openai",
        ModelVendor::OpenAi,
        "OpenAI",
    ));
    catalog.add_vendor(ModelVendorDefinition::new(
        "kling",
        ModelVendor::from_code("kling"),
        "Kling",
    ));
    catalog.add_model(
        AiModel::new("gpt-4o-mini", "GPT-4o mini", "openai", vec!["chat"])
            .with_catalog_key("openai/gpt-4o-mini"),
    );
    catalog.add_plan(PricingPlan::new(
        "standard",
        PriceSide::OfficialReference,
        DecimalValue::parse("1.000000").unwrap(),
        Money::usd("0.000000").unwrap(),
    ));
    catalog.add_upstream_account_group(
        UpstreamAccountGroup::new_scoped(
            10,
            10,
            20,
            "standard-group",
            "standard",
            DecimalValue::parse("1.000000").unwrap(),
        )
        .with_routing_strategy(routing_strategy),
    );
    catalog
        .add_api_key(GatewayApiKey::new(100, 10, "sk-test", "hash:sk-test").with_owner(10, 20, 30));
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
        BillingMeter::LlmOutputToken,
        Money::usd("0.600000").unwrap(),
    ));
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openai/gpt-4o-mini",
        "gpt-4o-mini",
        PriceSide::OfficialReference,
        BillingMeter::LlmCacheReadToken,
        Money::usd("0.030000").unwrap(),
    ));
    // Model-less route pricing resolves the route key as the catalog key with
    // the ApiRequest meter; the fixtures need model entries and official
    // prices for the route keys used by provider-native/management tests.
    catalog.add_model(
        AiModel::new(
            "kling.text_to_video",
            "Kling text to video",
            "kling",
            vec!["video"],
        )
        .with_catalog_key("kling.text_to_video"),
    );
    catalog.add_model(
        AiModel::new(
            "openai/management/files",
            "Management files",
            "openai",
            vec!["management"],
        )
        .with_catalog_key("openai/management/files"),
    );
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "kling.text_to_video",
        "kling.text_to_video",
        PriceSide::OfficialReference,
        BillingMeter::ApiRequest,
        Money::usd("0.100000").unwrap(),
    ));
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openai/management/files",
        "openai/management/files",
        PriceSide::OfficialReference,
        BillingMeter::ApiRequest,
        Money::usd("0.010000").unwrap(),
    ));
    catalog
}

fn add_model_route(
    catalog: &mut InMemoryPricingCatalog,
    account_id: i64,
    supplier_code: &str,
    provider_model: &str,
    api_code: &str,
    unit_price: &str,
) {
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            supplier_code,
            account_id,
            provider_model,
        )
        .with_api_code(api_code)
        .with_upstream_endpoint(
            Some(format!("https://provider.example/{supplier_code}")),
            Some(format!("vault://providers/{supplier_code}/main")),
        ),
    );
    add_account_route(catalog, account_id, supplier_code);
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmInputToken,
            Money::usd(unit_price).unwrap(),
        )
        .for_upstream_account(supplier_code, account_id),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmOutputToken,
            Money::usd(unit_price).unwrap(),
        )
        .for_upstream_account(supplier_code, account_id),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmCacheReadToken,
            Money::usd(unit_price).unwrap(),
        )
        .for_upstream_account(supplier_code, account_id),
    );
}

fn add_account_route(catalog: &mut InMemoryPricingCatalog, account_id: i64, supplier_code: &str) {
    add_account_route_with_priority(catalog, account_id, supplier_code, 100);
}

fn add_supplier_account_route(
    catalog: &mut InMemoryPricingCatalog,
    account_id: i64,
    supplier_code: &str,
    supplier_id: i64,
    priority: i32,
) {
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new(supplier_code, account_id)
            .with_supplier_id(supplier_id)
            .with_upstream_endpoint(
                Some(format!("https://provider.example/{supplier_code}")),
                Some(format!("vault://providers/{supplier_code}/main")),
            )
            .with_account_group_binding(10, priority, 100),
    );
}

fn set_api_key_prefix(catalog: &mut InMemoryPricingCatalog, key_prefix: &str) {
    catalog.add_api_key(
        GatewayApiKey::new(100, 10, key_prefix, "hash:sk-test").with_owner(10, 20, 30),
    );
}

fn add_account_route_with_priority(
    catalog: &mut InMemoryPricingCatalog,
    account_id: i64,
    supplier_code: &str,
    priority: i32,
) {
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new(supplier_code, account_id)
            .with_upstream_endpoint(
                Some(format!("https://provider.example/{supplier_code}")),
                Some(format!("vault://providers/{supplier_code}/main")),
            )
            .with_account_group_binding(10, priority, 100),
    );
}

/// Upstream ApiRequest cost for the model-less route-key pricing path.
fn add_route_key_upstream_cost(
    catalog: &mut InMemoryPricingCatalog,
    route_key: &str,
    supplier_code: &str,
    account_id: i64,
) {
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            route_key,
            route_key,
            PriceSide::UpstreamCost,
            BillingMeter::ApiRequest,
            Money::usd("0.050000").unwrap(),
        )
        .for_upstream_account(supplier_code, account_id),
    );
}

fn subject() -> sdkwork_cloudrouter_router_service::application::InvocationSubject {
    sdkwork_cloudrouter_router_service::application::InvocationSubject::from_api_key_context(
        AuthenticatedApiKeyContext {
            tenant_id: 10,
            organization_id: 20,
            user_id: 30,
            api_key_id: 100,
            api_key_name_snapshot: "Test key".to_owned(),
            group_id: 10,
            group_code: "standard-group".to_owned(),
            pricing_plan_code: "standard".to_owned(),
        },
    )
}

fn openai_invocation(method: Method, path: &str, body: InvocationBody) -> Invocation {
    let classification = OpenAiResourceClassifier
        .classify(&InvocationClassificationRequest::new(method.clone(), path))
        .expect("classification");
    let (resource, billing, routing) = classification.into_parts();
    let mut invocation = Invocation::new(
        InvocationRequest::new(method, path)
            .with_request_id("req-route")
            .with_body(body),
        subject(),
        resource,
        billing,
    );
    invocation.routing = routing;
    invocation
}

fn provider_native_invocation(
    supplier_code: &str,
    path: &str,
    capability: RoutingCapability,
) -> Invocation {
    let classification = ProviderNativeResourceClassifier
        .classify(
            &InvocationClassificationRequest::new(Method::POST, path)
                .with_supplier_code(supplier_code)
                .with_capability(capability),
        )
        .expect("provider-native classification");
    let (resource, billing, routing) = classification.into_parts();
    let mut invocation = Invocation::new(
        InvocationRequest::new(Method::POST, path)
            .with_request_id("req-provider-native-route")
            .with_body(InvocationBody::json(json!({"prompt": "city skyline"}))),
        subject(),
        resource,
        billing,
    );
    invocation.routing = routing;
    invocation
}

#[tokio::test]
async fn plans_model_route_and_resolves_account() {
    let mut catalog = base_catalog();
    add_model_route(
        &mut catalog,
        3001,
        "openrouter-main",
        "gpt-4o-mini-main",
        "openai.chat_completions",
        "0.110000",
    );
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("route planning");

    let plan = invocation.routing.route_plan.as_ref().expect("route plan");
    assert_eq!(1, plan.candidates.len());
    assert_eq!(
        Some("openai/gpt-4o-mini"),
        invocation.resource.requested_model_catalog_key.as_deref()
    );

    AccountResolutionInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("account resolution");

    let account = invocation.account.expect("account");
    assert_eq!("openrouter-main", account.supplier_code);
    assert_eq!(3001, account.account_id);
    assert_eq!(Some("gpt-4o-mini-main"), account.provider_model.as_deref());
    assert_eq!(
        Some("https://provider.example/openrouter-main"),
        account.base_url.as_deref()
    );
    assert_eq!(
        Some("vault://providers/openrouter-main/main"),
        account.secret_ref.as_deref()
    );
}

#[tokio::test]
async fn applies_global_model_mapping_before_invocation_route_planning() {
    let mut catalog = base_catalog();
    add_model_route(
        &mut catalog,
        3001,
        "openrouter-main",
        "gpt-4o-mini-main",
        "openai.chat_completions",
        "0.110000",
    );
    catalog.add_model_mapping(
        ModelMappingRule::new(
            1,
            ModelMappingBindingType::Global,
            "openai-fast",
            "openai/gpt-4o-mini",
            10,
        )
        .with_target_provider_model("mapped-fast-model"),
    );
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "openai-fast",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("openai-fast".to_owned());

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("route planning");

    assert_eq!(
        Some("openai/gpt-4o-mini"),
        invocation.resource.requested_model_catalog_key.as_deref()
    );
    let plan = invocation.routing.route_plan.as_ref().expect("route plan");
    assert_eq!(
        Some("mapped-fast-model"),
        plan.candidates[0].provider_model.as_deref()
    );
    AccountResolutionInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("account resolution");
    assert_eq!(
        Some("mapped-fast-model"),
        invocation.account.expect("account").provider_model.as_deref()
    );
}

#[tokio::test]
async fn applies_account_scoped_model_mapping_to_the_invocation_route_plan() {
    let mut catalog = base_catalog();
    add_model_route(
        &mut catalog,
        3001,
        "openrouter-main",
        "gpt-4o-mini-main",
        "openai.chat_completions",
        "0.110000",
    );
    catalog.add_model(
        AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"])
            .with_catalog_key("openai/gpt-4o"),
    );
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openai/gpt-4o",
        "gpt-4o",
        PriceSide::OfficialReference,
        BillingMeter::ApiRequest,
        Money::usd("0.020000").unwrap(),
    ));
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o",
            "gpt-4o",
            "openrouter-main",
            3001,
            "gpt-4o-mapped",
        )
        .with_api_code("openai.chat_completions")
        .with_upstream_endpoint(
            Some("https://provider.example/openrouter-main".to_owned()),
            Some("vault://providers/openrouter-main/main".to_owned()),
        ),
    );
    catalog.add_model_mapping(
        ModelMappingRule::new(
            2,
            ModelMappingBindingType::UpstreamAccount,
            "gpt-4o-mini",
            "openai/gpt-4o",
            10,
        )
        .with_binding_id(3001),
    );
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("route planning");

    let plan = invocation.routing.route_plan.as_ref().expect("route plan");
    assert_eq!(1, plan.candidates.len());
    assert_eq!(
        Some("openai/gpt-4o"),
        plan.candidates[0].catalog_key.as_deref()
    );
    assert_eq!(
        Some("gpt-4o-mapped"),
        plan.candidates[0].provider_model.as_deref()
    );
    AccountResolutionInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("account resolution rebases the mapped catalog identity");
    assert_eq!(
        Some("openai/gpt-4o"),
        invocation.resource.requested_model_catalog_key.as_deref()
    );
    assert_eq!(
        Some(BillingMeter::ApiRequest),
        invocation.billing.meter,
        "pricing identity must follow the account-mapped catalog model"
    );
    assert_eq!(vec![BillingMeter::ApiRequest], invocation.usage.pricing_meters);
}

#[tokio::test]
async fn plans_management_api_account_route() {
    let mut catalog = base_catalog();
    add_account_route(&mut catalog, 3002, "openrouter-files");
    add_route_key_upstream_cost(
        &mut catalog,
        "openai/management/files",
        "openrouter-files",
        3002,
    );
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(Method::POST, "/v1/files", InvocationBody::Empty);

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("route planning");
    AccountResolutionInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("account resolution");

    let account = invocation.account.expect("account");
    assert_eq!("openrouter-files", account.supplier_code);
    assert_eq!(3002, account.account_id);
}

#[tokio::test]
async fn plans_provider_native_account_route_and_resolves_account() {
    let mut catalog = base_catalog();
    add_account_route(&mut catalog, 4001, "kling");
    add_route_key_upstream_cost(&mut catalog, "kling.text_to_video", "kling", 4001);
    let catalog = Arc::new(catalog);
    let mut invocation =
        provider_native_invocation("kling", "/v1/videos/text2video", RoutingCapability::Video);

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("route planning");
    AccountResolutionInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("account resolution");

    let account = invocation.account.expect("account");
    assert_eq!("kling", account.supplier_code);
    assert_eq!(4001, account.account_id);
    assert_eq!("kling.text_to_video", invocation.resource.route_key);
    assert_eq!(
        Some("https://provider.example/kling"),
        account.base_url.as_deref()
    );
    assert_eq!(
        Some("vault://providers/kling/main"),
        account.secret_ref.as_deref()
    );
}

#[tokio::test]
async fn plans_provider_native_account_route_even_when_request_contains_model_metadata() {
    let mut catalog = base_catalog();
    add_account_route(&mut catalog, 4001, "kling");
    add_route_key_upstream_cost(&mut catalog, "kling.text_to_video", "kling", 4001);
    let catalog = Arc::new(catalog);
    let mut invocation =
        provider_native_invocation("kling", "/v1/videos/text2video", RoutingCapability::Video);
    invocation.resource.requested_model = Some("kling-v2".to_owned());
    invocation.resource.provider_native_model = Some("kling-v2".to_owned());
    invocation.resource.requested_model_catalog_key = Some("kling/kling-v2".to_owned());

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("route planning");
    AccountResolutionInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("account resolution");

    let account = invocation.account.expect("account");
    assert_eq!("kling", account.supplier_code);
    assert_eq!(4001, account.account_id);
    assert_eq!("kling.text_to_video", invocation.resource.route_key);
    assert_eq!(
        Some("kling-v2"),
        invocation.resource.provider_native_model.as_deref()
    );
}

/// anthropic.messages 是 taxonomy 声明的 Required 模型类路由：带模型名的
/// 请求必须走模型类规划（按 catalog key + 模型找上游成本价），而不是被
/// 硬编码进无模型账号路由后按 route_key 找价（price_not_found/50201）。
#[tokio::test]
async fn plans_provider_native_model_route_for_anthropic_messages() {
    let mut catalog = base_catalog();
    catalog.add_vendor(ModelVendorDefinition::new(
        "anthropic",
        ModelVendor::from_code("anthropic"),
        "Anthropic",
    ));
    catalog.add_model(
        AiModel::new(
            "claude-sonnet-4-5",
            "Claude Sonnet 4.5",
            "anthropic",
            vec!["chat"],
        )
        .with_catalog_key("anthropic/claude-sonnet-4-5"),
    );
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "anthropic/claude-sonnet-4-5",
            "claude-sonnet-4-5",
            "anthropic-main",
            5001,
            "claude-sonnet-4-5",
        )
        .with_api_code("anthropic.messages")
        .with_upstream_endpoint(
            Some("https://provider.example/anthropic-main".to_owned()),
            Some("vault://providers/anthropic-main/main".to_owned()),
        ),
    );
    add_account_route(&mut catalog, 5001, "anthropic-main");
    for meter in [
        BillingMeter::LlmInputToken,
        BillingMeter::LlmOutputToken,
        BillingMeter::LlmCacheReadToken,
    ] {
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "anthropic/claude-sonnet-4-5",
                "claude-sonnet-4-5",
                PriceSide::UpstreamCost,
                meter,
                Money::usd("0.100000").unwrap(),
            )
            .for_upstream_account("anthropic-main", 5001),
        );
    }
    for meter in [BillingMeter::LlmInputToken, BillingMeter::LlmOutputToken] {
        catalog.add_price(ModelPrice::new_for_catalog_key(
            "anthropic/claude-sonnet-4-5",
            "claude-sonnet-4-5",
            PriceSide::OfficialReference,
            meter,
            Money::usd("0.150000").unwrap(),
        ));
    }
    let catalog = Arc::new(catalog);

    let mut invocation = provider_native_invocation(
        "anthropic",
        "/anthropic/v1/messages",
        RoutingCapability::Chat,
    );
    // payload 提取拦截器在本测试未运行；这里手工模拟其结果
    // （provider-native 预置 catalog key = supplier/<model>）。
    invocation.resource.requested_model = Some("claude-sonnet-4-5".to_owned());
    invocation.resource.requested_model_catalog_key =
        Some("anthropic/claude-sonnet-4-5".to_owned());

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("model route planning");

    let plan = invocation.routing.route_plan.as_ref().expect("route plan");
    assert_eq!(1, plan.candidates.len());
    assert_eq!(
        Some("anthropic/claude-sonnet-4-5"),
        invocation.resource.requested_model_catalog_key.as_deref()
    );
    assert_eq!(
        "anthropic.messages", plan.candidates[0].api_code,
        "anthropic.messages 的模型类候选必须保留内建 api_code"
    );
}

/// 跨协议/映射模型：anthropic 协议请求 DeepSeek 目录中的模型时，预置的
/// provider-native key（`anthropic/deepseek-chat`）不在模型目录中；目录
/// 名称解析必须优先于预置 key，否则定价预检按不存在的 key 找价失败。
#[tokio::test]
async fn provider_native_model_route_resolves_cross_vendor_model_by_catalog_name() {
    let mut catalog = base_catalog();
    catalog.add_vendor(ModelVendorDefinition::new(
        "deepseek",
        ModelVendor::from_code("deepseek"),
        "DeepSeek",
    ));
    catalog.add_model(
        AiModel::new("deepseek-chat", "DeepSeek Chat", "deepseek", vec!["chat"])
            .with_catalog_key("deepseek/deepseek-chat"),
    );
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "deepseek/deepseek-chat",
            "deepseek-chat",
            "deepseek-main",
            6001,
            "deepseek-chat",
        )
        .with_api_code("anthropic.messages")
        .with_upstream_endpoint(
            Some("https://provider.example/deepseek-main".to_owned()),
            Some("vault://providers/deepseek-main/main".to_owned()),
        ),
    );
    add_account_route(&mut catalog, 6001, "deepseek-main");
    for meter in [
        BillingMeter::LlmInputToken,
        BillingMeter::LlmOutputToken,
        BillingMeter::LlmCacheReadToken,
    ] {
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "deepseek/deepseek-chat",
                "deepseek-chat",
                PriceSide::UpstreamCost,
                meter,
                Money::usd("0.020000").unwrap(),
            )
            .for_upstream_account("deepseek-main", 6001),
        );
    }
    for meter in [BillingMeter::LlmInputToken, BillingMeter::LlmOutputToken] {
        catalog.add_price(ModelPrice::new_for_catalog_key(
            "deepseek/deepseek-chat",
            "deepseek-chat",
            PriceSide::OfficialReference,
            meter,
            Money::usd("0.030000").unwrap(),
        ));
    }
    let catalog = Arc::new(catalog);

    let mut invocation = provider_native_invocation(
        "anthropic",
        "/anthropic/v1/messages",
        RoutingCapability::Chat,
    );
    invocation.resource.requested_model = Some("deepseek-chat".to_owned());
    // payload 提取对 provider-native 请求预置 supplier/<model> key；
    // 该 key 不在目录中，规划必须回退到目录名称解析结果。
    invocation.resource.requested_model_catalog_key = Some("anthropic/deepseek-chat".to_owned());

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("model route planning");

    let plan = invocation.routing.route_plan.as_ref().expect("route plan");
    assert_eq!(1, plan.candidates.len());
    assert_eq!(
        Some("deepseek/deepseek-chat"),
        invocation.resource.requested_model_catalog_key.as_deref(),
        "目录名称解析结果必须覆盖不在目录中的预置 provider-native key"
    );
}

#[tokio::test]
async fn pipeline_model_route_falls_back_to_the_bare_model_id() {
    let mut catalog = base_catalog();
    catalog.add_vendor(ModelVendorDefinition::new(
        "deepseek",
        ModelVendor::from_code("deepseek"),
        "DeepSeek",
    ));
    catalog.add_vendor(ModelVendorDefinition::new(
        "deepseek-relay",
        ModelVendor::from_code("deepseek"),
        "DeepSeek relay",
    ));
    // The qualified identity exists but is unpriced; the same bare model id
    // under another catalog key is routable.
    catalog.add_model(
        AiModel::new("deepseek-flash", "DeepSeek Flash", "deepseek", vec!["chat"])
            .with_catalog_key("deepseek/deepseek-flash"),
    );
    catalog.add_model(
        AiModel::new(
            "deepseek-flash",
            "DeepSeek Flash",
            "deepseek-relay",
            vec!["chat"],
        )
        .with_catalog_key("deepseek-relay/deepseek-flash"),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("deepseek-relay", 7001)
            .with_upstream_endpoint(
                Some("https://provider.example/deepseek-relay".to_owned()),
                Some("vault://providers/deepseek-relay/main".to_owned()),
            )
            .with_account_group_binding(10, 100, 100),
    );
    for meter in [
        BillingMeter::LlmInputToken,
        BillingMeter::LlmOutputToken,
        BillingMeter::LlmCacheReadToken,
    ] {
        catalog.add_price(ModelPrice::new_for_catalog_key(
            "deepseek-relay/deepseek-flash",
            "deepseek-flash",
            PriceSide::OfficialReference,
            meter.clone(),
            Money::usd("0.030000").unwrap(),
        ));
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "deepseek-relay/deepseek-flash",
                "deepseek-flash",
                PriceSide::UpstreamCost,
                meter,
                Money::usd("0.020000").unwrap(),
            )
            .for_upstream_account("deepseek-relay", 7001),
        );
    }
    let catalog = Arc::new(catalog);

    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "deepseek/deepseek-flash",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("deepseek/deepseek-flash".to_owned());

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("model route planning must fall back to the bare model id");

    let plan = invocation.routing.route_plan.as_ref().expect("route plan");
    assert_eq!(1, plan.candidates.len());
    assert_eq!(7001, plan.candidates[0].account_id);
    assert_eq!(
        Some("deepseek-relay/deepseek-flash"),
        invocation.resource.requested_model_catalog_key.as_deref(),
        "the fallback catalog key must be written back for pricing and usage"
    );
}

#[tokio::test]
async fn sticky_route_constraint_overrides_normal_route_selection() {
    let mut catalog = base_catalog();
    add_account_route(&mut catalog, 3003, "sticky-provider");
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::GET,
        "/v1/files/file_123/content",
        InvocationBody::Empty,
    );
    invocation.routing.sticky_route = Some(StickyRouteConstraint {
        supplier_code: "sticky-provider".to_owned(),
        account_id: 3003,
        account_group_id: Some(10),
        vendor_code: Some("sticky-provider".to_owned()),
        api_code: Some("openai.files".to_owned()),
        catalog_key: Some("openai/gpt-4o-mini".to_owned()),
        provider_model: Some("sticky-model".to_owned()),
        region_code: Some("global".to_owned()),
        sticky_scope: Some("object".to_owned()),
    });

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("route planning");
    AccountResolutionInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("account resolution");

    let account = invocation.account.expect("account");
    assert_eq!("sticky-provider", account.supplier_code);
    assert_eq!(3003, account.account_id);
    assert_eq!(Some("sticky-model"), account.provider_model.as_deref());
}

/// Sticky affinity is a preference, not a pin: the plan keeps the sticky target
/// first and also carries the regularly planned accounts, so a sticky account
/// that turns circuit-open degrades to another account instead of failing every
/// request that carries the affinity key.
#[tokio::test]
async fn sticky_preference_keeps_regular_candidates_as_failover() {
    let mut catalog = base_catalog();
    add_model_route(
        &mut catalog,
        3001,
        "priced-provider",
        "gpt-4o-mini-priced",
        "openai.chat_completions",
        "0.110000",
    );
    add_model_route(
        &mut catalog,
        3006,
        "sticky-preferred",
        "gpt-4o-mini-sticky",
        "openai.chat_completions",
        "0.110000",
    );
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());
    invocation.routing.sticky = Some(StickyRouting::session("session", "sess-1"));
    invocation.routing.sticky_route = Some(StickyRouteConstraint {
        supplier_code: "sticky-preferred".to_owned(),
        account_id: 3006,
        account_group_id: Some(10),
        vendor_code: Some("sticky-preferred".to_owned()),
        api_code: Some("openai.chat_completions".to_owned()),
        catalog_key: Some("openai/gpt-4o-mini".to_owned()),
        provider_model: Some("gpt-4o-mini-sticky".to_owned()),
        region_code: Some("global".to_owned()),
        sticky_scope: Some("session".to_owned()),
    });

    RoutePlanningInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("route planning");

    let plan = invocation.routing.route_plan.expect("route plan");
    assert_eq!(0, plan.selected_index);
    assert_eq!(
        InvocationRouteCandidateKind::Sticky,
        plan.candidates[0].kind
    );
    assert_eq!("sticky-preferred", plan.candidates[0].supplier_code);
    assert!(
        plan.candidates.len() >= 2,
        "regular candidates must remain as failover: {:?}",
        plan.candidates
            .iter()
            .map(|candidate| candidate.supplier_code.as_str())
            .collect::<Vec<_>>()
    );
}

/// A lookup addresses an object that lives on one exact account; falling back to
/// another account would query the wrong upstream, so a lookup stays pinned.
#[tokio::test]
async fn lookup_sticky_remains_a_hard_pin() {
    let mut catalog = base_catalog();
    add_model_route(
        &mut catalog,
        3001,
        "priced-provider",
        "gpt-4o-mini-priced",
        "openai.chat_completions",
        "0.110000",
    );
    add_model_route(
        &mut catalog,
        3006,
        "sticky-preferred",
        "gpt-4o-mini-sticky",
        "openai.chat_completions",
        "0.110000",
    );
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());
    invocation.routing.sticky = Some(StickyRouting::lookup("response", "resp_1"));
    invocation.routing.sticky_route = Some(StickyRouteConstraint {
        supplier_code: "sticky-preferred".to_owned(),
        account_id: 3006,
        account_group_id: Some(10),
        vendor_code: Some("sticky-preferred".to_owned()),
        api_code: Some("openai.chat_completions".to_owned()),
        catalog_key: Some("openai/gpt-4o-mini".to_owned()),
        provider_model: Some("gpt-4o-mini-sticky".to_owned()),
        region_code: Some("global".to_owned()),
        sticky_scope: Some("object".to_owned()),
    });

    RoutePlanningInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("route planning");

    let plan = invocation.routing.route_plan.expect("route plan");
    assert_eq!(1, plan.candidates.len(), "a lookup must stay a hard pin");
    assert_eq!(
        InvocationRouteCandidateKind::Sticky,
        plan.candidates[0].kind
    );
    assert_eq!("sticky-preferred", plan.candidates[0].supplier_code);
}

/// A sticky binding committed before a catalog redeploy must not pin a route
/// whose pricing resource publishes no **customer billing** price: pricing
/// finalization would fail the request only after the upstream call already
/// succeeded. The binding is invalidated and regular route planning picks a
/// priced candidate instead.
///
/// The pre-gate checks `resource_is_priced_for_billing`, satisfied by a
/// `Quoted`/`Rated`/`NonChargeable` customer price and violated only by
/// `Unrated`. Upstream-cost prices do not participate: the shipped price book
/// carries customer billing rates only (`pricing_rate` populates
/// `vendor_code`/`provider_code` but leaves `account_id` NULL), so demanding a
/// per-account procurement price would fail every route.
///
/// The binding therefore names a catalog key the price book never prices on
/// the customer side. The request still asks for `gpt-4o-mini`, which *is*
/// priced, so the fall-back demonstrates that regular planning recovers a
/// priced candidate rather than only that the request survives.
#[tokio::test]
async fn sticky_route_with_missing_prices_falls_back_to_regular_planning() {
    let mut catalog = base_catalog();
    add_model_route(
        &mut catalog,
        3001,
        "priced-provider",
        "gpt-4o-mini-priced",
        "openai.chat_completions",
        "0.110000",
    );
    // Reachable for sticky pinning, but unpriced on the customer side: the
    // binding names a catalog key the price book never prices, so the pre-gate
    // sees `Unrated` and must reject the binding. The account still has a route
    // under the request's own catalog key, so regular planning recovers it.
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "unpriced-provider",
            3005,
            "gpt-4o-mini-unpriced",
        )
        .with_api_code("openai.chat_completions")
        .with_upstream_endpoint(
            Some("https://provider.example/unpriced-provider"),
            Some("vault://providers/unpriced-provider/main"),
        ),
    );
    // 确定性次序：被测账号优先级低于 priced-provider（100）。两侧同权时
    // Weighted 策略按权重随机选头，本断言会 ~50% flaky——此前即如此。
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("unpriced-provider", 3005)
            .with_upstream_endpoint(
                Some("https://provider.example/unpriced-provider"),
                Some("vault://providers/unpriced-provider/main"),
            )
            .with_account_group_binding(10, 200, 100),
    );
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());
    invocation.routing.sticky_route = Some(StickyRouteConstraint {
        supplier_code: "unpriced-provider".to_owned(),
        account_id: 3005,
        account_group_id: Some(10),
        vendor_code: Some("unpriced-provider".to_owned()),
        api_code: Some("openai.chat_completions".to_owned()),
        catalog_key: Some("openai/gpt-4o-mini-unpriced".to_owned()),
        provider_model: Some("gpt-4o-mini-unpriced".to_owned()),
        region_code: Some("global".to_owned()),
        sticky_scope: Some("session".to_owned()),
    });

    RoutePlanningInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("route planning falls back after invalid sticky pricing");

    let plan = invocation.routing.route_plan.expect("route plan");
    let suppliers = plan
        .candidates
        .iter()
        .map(|candidate| candidate.supplier_code.as_str())
        .collect::<Vec<_>>();
    // The binding must not survive: the request falls back to regular planning
    // and the head of the plan is the priced provider, not the pinned one. The
    // plan may still list the unpriced account as a fail-over candidate because
    // regular planning enumerates every callable account in the group — that is
    // why this asserts on the head rather than on the whole vector.
    assert_eq!(
        "priced-provider",
        suppliers.first().copied().expect("at least one candidate"),
        "the invalid sticky binding must not stay pinned; got {suppliers:?}"
    );
    assert!(
        !matches!(suppliers.first(), Some(&"unpriced-provider")),
        "the unpriced sticky target must not head the plan; got {suppliers:?}"
    );
}

/// A sticky binding whose bound route still resolves prices for every
/// settled meter keeps pinning the route plan.
#[tokio::test]
async fn sticky_route_with_valid_prices_pins_model_route() {
    let mut catalog = base_catalog();
    add_model_route(
        &mut catalog,
        3006,
        "pinned-provider",
        "gpt-4o-mini-pinned",
        "openai.chat_completions",
        "0.110000",
    );
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());
    invocation.routing.sticky_route = Some(StickyRouteConstraint {
        supplier_code: "pinned-provider".to_owned(),
        account_id: 3006,
        account_group_id: Some(10),
        vendor_code: Some("pinned-provider".to_owned()),
        api_code: Some("openai.chat_completions".to_owned()),
        catalog_key: Some("openai/gpt-4o-mini".to_owned()),
        provider_model: Some("gpt-4o-mini-pinned".to_owned()),
        region_code: Some("global".to_owned()),
        sticky_scope: Some("session".to_owned()),
    });

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("route planning");
    AccountResolutionInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("account resolution");

    let account = invocation.account.expect("account");
    assert_eq!("pinned-provider", account.supplier_code);
    assert_eq!(3006, account.account_id);
    assert_eq!(
        Some("gpt-4o-mini-pinned"),
        account.provider_model.as_deref()
    );
}

#[tokio::test]
async fn sticky_route_is_invalidated_when_member_supported_models_exclude_the_model() {
    let mut catalog = base_catalog();
    add_model_route(
        &mut catalog,
        3001,
        "restricted-provider",
        "gpt-4o-mini-restricted",
        "openai.chat_completions",
        "0.110000",
    );
    add_model_route(
        &mut catalog,
        3002,
        "allowed-provider",
        "gpt-4o-mini-allowed",
        "openai.chat_completions",
        "0.120000",
    );
    catalog.set_account_group_member_support_scope(
        10,
        3001,
        AccountGroupSupportScope::new(
            &[],
            vec![SupportedModelEntry::new("openai", vec!["gpt-4o".to_owned()])],
        ),
    );
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());
    invocation.routing.sticky_route = Some(StickyRouteConstraint {
        supplier_code: "restricted-provider".to_owned(),
        account_id: 3001,
        account_group_id: Some(10),
        vendor_code: Some("openai".to_owned()),
        api_code: Some("openai.chat_completions".to_owned()),
        catalog_key: Some("openai/gpt-4o-mini".to_owned()),
        provider_model: Some("gpt-4o-mini-restricted".to_owned()),
        region_code: Some("global".to_owned()),
        sticky_scope: Some("object".to_owned()),
    });

    RoutePlanningInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("invalid sticky falls back to regular planning");

    let plan = invocation.routing.route_plan.expect("route plan");
    assert_eq!("allowed-provider", plan.candidates[0].supplier_code);
    assert!(plan.candidates.iter().all(|candidate| candidate.account_id == 3002));
}

#[tokio::test]
async fn sticky_route_is_invalidated_when_binding_scope_excludes_the_request() {
    let mut catalog = base_catalog();
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "restricted-provider",
            3001,
            "gpt-4o-mini-restricted",
        )
        .with_api_code("openai.chat_completions")
        .with_upstream_endpoint(
            Some("https://provider.example/restricted-provider".to_owned()),
            Some("vault://providers/restricted-provider/main".to_owned()),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("restricted-provider", 3001)
            .with_upstream_endpoint(
                Some("https://provider.example/restricted-provider".to_owned()),
                Some("vault://providers/restricted-provider/main".to_owned()),
            )
            .with_account_group_bindings(vec![
                UpstreamAccountGroupBinding::new_resource_scoped(
                    10,
                    1,
                    100,
                    vec!["openai.files"],
                    vec!["network"],
                ),
            ]),
    );
    add_model_route(
        &mut catalog,
        3002,
        "allowed-provider",
        "gpt-4o-mini-allowed",
        "openai.chat_completions",
        "0.120000",
    );
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());
    invocation.routing.sticky_route = Some(StickyRouteConstraint {
        supplier_code: "restricted-provider".to_owned(),
        account_id: 3001,
        account_group_id: Some(10),
        vendor_code: Some("openai".to_owned()),
        api_code: Some("openai.chat_completions".to_owned()),
        catalog_key: Some("openai/gpt-4o-mini".to_owned()),
        provider_model: Some("gpt-4o-mini-restricted".to_owned()),
        region_code: Some("global".to_owned()),
        sticky_scope: Some("object".to_owned()),
    });

    RoutePlanningInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("invalid sticky falls back to regular planning");

    let plan = invocation.routing.route_plan.expect("route plan");
    assert_eq!("allowed-provider", plan.candidates[0].supplier_code);
    assert!(plan.candidates.iter().all(|candidate| candidate.account_id == 3002));
}

#[tokio::test]
async fn sticky_route_is_invalidated_when_resource_entitlements_exclude_the_model() {
    let mut catalog = base_catalog();
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "restricted-provider",
            3001,
            "gpt-4o-mini-restricted",
        )
        .with_api_code("openai.chat_completions")
        .with_upstream_endpoint(
            Some("https://provider.example/restricted-provider".to_owned()),
            Some("vault://providers/restricted-provider/main".to_owned()),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("restricted-provider", 3001)
            .with_upstream_endpoint(
                Some("https://provider.example/restricted-provider".to_owned()),
                Some("vault://providers/restricted-provider/main".to_owned()),
            )
            .with_account_group_bindings(vec![UpstreamAccountGroupBinding::new(10, 1, 100)
                .with_resource_entitlements(vec![UpstreamResourceEntitlement::new(
                    "openai.files",
                    "api_endpoint",
                )])]),
    );
    add_model_route(
        &mut catalog,
        3002,
        "allowed-provider",
        "gpt-4o-mini-allowed",
        "openai.chat_completions",
        "0.120000",
    );
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());
    invocation.routing.sticky_route = Some(StickyRouteConstraint {
        supplier_code: "restricted-provider".to_owned(),
        account_id: 3001,
        account_group_id: Some(10),
        vendor_code: Some("openai".to_owned()),
        api_code: Some("openai.chat_completions".to_owned()),
        catalog_key: Some("openai/gpt-4o-mini".to_owned()),
        provider_model: Some("gpt-4o-mini-restricted".to_owned()),
        region_code: Some("global".to_owned()),
        sticky_scope: Some("object".to_owned()),
    });

    RoutePlanningInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("invalid sticky falls back to regular planning");

    let plan = invocation.routing.route_plan.expect("route plan");
    assert_eq!("allowed-provider", plan.candidates[0].supplier_code);
    assert!(plan.candidates.iter().all(|candidate| candidate.account_id == 3002));
}

#[tokio::test]
async fn model_route_plan_preserves_account_group_failover_order() {
    let mut catalog = base_catalog_with_group_strategy(UpstreamAccountRoutingStrategy::Failover);
    add_model_route(
        &mut catalog,
        3001,
        "primary-provider",
        "gpt-4o-mini-primary",
        "openai.chat_completions",
        "0.110000",
    );
    add_model_route(
        &mut catalog,
        3002,
        "fallback-provider",
        "gpt-4o-mini-fallback",
        "openai.chat_completions",
        "0.120000",
    );
    add_account_route_with_priority(&mut catalog, 3001, "primary-provider", 10);
    add_account_route_with_priority(&mut catalog, 3002, "fallback-provider", 20);
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({"model": "gpt-4o-mini"})),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());

    RoutePlanningInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("route planning");

    let plan = invocation.routing.route_plan.expect("route plan");
    assert_eq!(
        vec!["primary-provider", "fallback-provider"],
        plan.candidates
            .iter()
            .map(|candidate| candidate.supplier_code.as_str())
            .collect::<Vec<_>>()
    );
}

#[tokio::test]
async fn account_resolution_preserves_credential_rotation() {
    let mut catalog = base_catalog();
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "credential-provider",
            3004,
            "gpt-4o-mini-credential",
        )
        .with_api_code("openai.chat_completions")
        .with_credential(Some(9001), "round_robin", 10, 100)
        .with_upstream_endpoint(
            Some("https://provider.example/credential-provider"),
            Some("vault://providers/credential-provider/9001"),
        ),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmInputToken,
            Money::usd("0.110000").unwrap(),
        )
        .for_upstream_account("credential-provider", 3004),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmOutputToken,
            Money::usd("0.440000").unwrap(),
        )
        .for_upstream_account("credential-provider", 3004),
    );
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::LlmCacheReadToken,
            Money::usd("0.022000").unwrap(),
        )
        .for_upstream_account("credential-provider", 3004),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("credential-provider", 3004)
            .with_credential(Some(9001), "round_robin", 10, 100)
            .with_upstream_endpoint(
                Some("https://provider.example/credential-provider"),
                Some("vault://providers/credential-provider/9001"),
            )
            .with_account_group_binding(10, 100, 100),
    );
    let catalog = Arc::new(catalog);
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({"model": "gpt-4o-mini"})),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("route planning");
    AccountResolutionInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("account resolution");

    let account = invocation.account.expect("account");
    assert_eq!(Some(9001), account.credential_id);
    assert_eq!(Some("round_robin"), account.credential_rotation.as_deref());
}

/// B2 回归：多绑定 Key 的默认组（主体组）黑名单排除请求模型、次组入选时，
/// 故障转移候选必须携带入选组身份。此前 failover 候选误标主体组，过滤链按
/// 默认组黑名单复核时整单误拒（主候选合法也失败），且故障转移计价按错组归属。
#[tokio::test]
async fn account_route_failover_candidates_carry_the_selected_group() {
    let mut catalog = base_catalog();
    catalog.add_upstream_account_group(
        UpstreamAccountGroup::new_scoped(
            20,
            10,
            20,
            "second-group",
            "standard",
            DecimalValue::parse("2.000000").unwrap(),
        )
        .with_routing_strategy(UpstreamAccountRoutingStrategy::Weighted)
        .with_fallback_mode(UpstreamAccountFallbackMode::CrossSupplier),
    );
    catalog.add_api_key(
        GatewayApiKey::new(100, 10, "sk-test", "hash:sk-test")
            .with_owner(10, 20, 30)
            .with_account_group_bindings(vec![
                GatewayApiKeyAccountGroupBinding::new(10, "standard-group", "standard", 100, 100),
                GatewayApiKeyAccountGroupBinding::new(20, "second-group", "standard", 200, 100),
            ]),
    );
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id: 10,
        blacklist: vec![VendorModelListEntry {
            vendor_code: "kling".to_owned(),
            models: vec!["kling-v2".to_owned()],
        }],
        whitelist: Vec::new(),
    });
    for (account_id, supplier, priority) in [(4002, "kling-a", 100), (4003, "kling-b", 200)] {
        catalog.add_upstream_account_route(
            UpstreamAccountRoute::new(supplier, account_id)
                .with_upstream_endpoint(
                    Some(format!("https://provider.example/{supplier}")),
                    Some(format!("vault://providers/{supplier}/main")),
                )
                .with_account_group_binding(20, priority, 100),
        );
        add_route_key_upstream_cost(&mut catalog, "kling.text_to_video", supplier, account_id);
    }
    let catalog = Arc::new(catalog);
    let mut invocation =
        provider_native_invocation("kling", "/v1/videos/text2video", RoutingCapability::Video);
    invocation.resource.requested_model = Some("kling-v2".to_owned());
    invocation.resource.provider_native_model = Some("kling-v2".to_owned());
    invocation.resource.requested_model_catalog_key = Some("kling/kling-v2".to_owned());

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("route planning");
    AccountResolutionInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("account resolution must not reject the selected group's failovers");

    let account = invocation.account.expect("account");
    assert_eq!(4002, account.account_id);
    assert_eq!(Some(20), account.account_group_id);
    let plan = invocation.routing.route_plan.expect("route plan");
    assert_eq!(2, plan.candidates.len());
    assert!(
        plan.candidates.iter().all(|c| c.account_group_id == Some(20)),
        "every candidate (including failovers) must carry the selected group: {:?}",
        plan.candidates
            .iter()
            .map(|c| (c.account_id, c.account_group_id))
            .collect::<Vec<_>>()
    );
}

#[tokio::test]
async fn ok_key_model_route_only_selects_its_bound_upstream_supplier() {
    let mut catalog = base_catalog();
    add_model_route(
        &mut catalog,
        3001,
        "supplier-a",
        "gpt-4o-mini-a",
        "openai.chat_completions",
        "0.110000",
    );
    add_supplier_account_route(&mut catalog, 3001, "supplier-a", 501, 100);
    add_model_route(
        &mut catalog,
        3002,
        "supplier-b",
        "gpt-4o-mini-b",
        "openai.chat_completions",
        "0.110000",
    );
    add_supplier_account_route(&mut catalog, 3002, "supplier-b", 502, 100);
    set_api_key_prefix(&mut catalog, "ok-501-");
    let catalog = Arc::new(catalog);

    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("route planning");
    let plan = invocation.routing.route_plan.as_ref().expect("route plan");
    assert_eq!(
        vec![(3001, "supplier-a")],
        plan.candidates
            .iter()
            .map(|candidate| (candidate.account_id, candidate.supplier_code.as_str()))
            .collect::<Vec<_>>(),
        "an ok- key bound to supplier 501 must not select or fail over to supplier 502"
    );

    AccountResolutionInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("account resolution");
    let account = invocation.account.expect("account");
    assert_eq!(3001, account.account_id);
    assert_eq!("supplier-a", account.supplier_code);
}

#[tokio::test]
async fn ok_key_model_route_fails_closed_when_bound_supplier_has_no_route() {
    let mut catalog = base_catalog();
    add_model_route(
        &mut catalog,
        3002,
        "supplier-b",
        "gpt-4o-mini-b",
        "openai.chat_completions",
        "0.110000",
    );
    add_supplier_account_route(&mut catalog, 3002, "supplier-b", 502, 100);
    set_api_key_prefix(&mut catalog, "ok-501-");
    let catalog = Arc::new(catalog);

    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());

    let error = RoutePlanningInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect_err("no eligible route for the bound supplier must fail closed");
    assert!(
        error.message.contains("bound to upstream supplier 501"),
        "{error}"
    );
    assert!(invocation.routing.route_plan.is_none());
}

fn supplier_route(
    catalog: &mut InMemoryPricingCatalog,
    account_id: i64,
    supplier: &str,
    supplier_id: i64,
) {
    add_model_route(
        catalog,
        account_id,
        supplier,
        &format!("gpt-4o-mini-{supplier}"),
        "openai.chat_completions",
        "0.110000",
    );
    add_supplier_account_route(catalog, account_id, supplier, supplier_id, 100);
}

fn chat_invocation_for_model() -> Invocation {
    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());
    invocation
}

#[tokio::test]
async fn ok_pool_key_uses_the_organization_default_pool_without_supplier_binding() {
    let mut catalog = base_catalog();
    supplier_route(&mut catalog, 3001, "supplier-a", 501);
    supplier_route(&mut catalog, 3002, "supplier-b", 502);
    set_api_key_prefix(&mut catalog, "ok-0-");
    let catalog = Arc::new(catalog);
    let mut invocation = chat_invocation_for_model();

    RoutePlanningInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("ok-0- uses the organization default pool without supplier binding");
    let plan = invocation.routing.route_plan.expect("route plan");
    let mut accounts = plan
        .candidates
        .iter()
        .map(|candidate| candidate.account_id)
        .collect::<Vec<_>>();
    accounts.sort_unstable();
    assert_eq!(vec![3001, 3002], accounts);
}

#[tokio::test]
async fn ok_key_with_malformed_prefix_authorizes_no_supplier() {
    let mut catalog = base_catalog();
    supplier_route(&mut catalog, 3001, "supplier-a", 501);
    set_api_key_prefix(&mut catalog, "ok-abc-");
    let catalog = Arc::new(catalog);
    let mut invocation = chat_invocation_for_model();

    let error = RoutePlanningInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect_err("malformed ok- prefix authorizes no supplier");
    assert!(
        error.message.contains("bound to upstream supplier"),
        "{error}"
    );
    assert!(invocation.routing.route_plan.is_none());
}

#[tokio::test]
async fn ok_key_account_route_filters_primary_and_failover_candidates() {
    let mut catalog = base_catalog();
    for (account_id, supplier, supplier_id, priority) in [
        (4002, "kling-a", 601, 100),
        (4003, "kling-b", 602, 200),
    ] {
        catalog.add_upstream_account_route(
            UpstreamAccountRoute::new(supplier, account_id)
                .with_supplier_id(supplier_id)
                .with_upstream_endpoint(
                    Some(format!("https://provider.example/{supplier}")),
                    Some(format!("vault://providers/{supplier}/main")),
                )
                .with_account_group_binding(10, priority, 100),
        );
        add_route_key_upstream_cost(&mut catalog, "kling.text_to_video", supplier, account_id);
    }
    set_api_key_prefix(&mut catalog, "ok-601-");
    let catalog = Arc::new(catalog);

    let mut invocation =
        provider_native_invocation("kling", "/v1/videos/text2video", RoutingCapability::Video);
    invocation.resource.requested_model = Some("kling-v2".to_owned());
    invocation.resource.provider_native_model = Some("kling-v2".to_owned());
    invocation.resource.requested_model_catalog_key = Some("kling/kling-v2".to_owned());

    RoutePlanningInterceptor::new(catalog.clone())
        .before(&mut invocation)
        .await
        .expect("account route planning");
    let plan = invocation.routing.route_plan.as_ref().expect("route plan");
    assert_eq!(
        vec![4002],
        plan.candidates
            .iter()
            .map(|candidate| candidate.account_id)
            .collect::<Vec<_>>(),
        "the primary and failover sequence must contain only the bound supplier's account"
    );

    AccountResolutionInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("account resolution");
    let account = invocation.account.expect("account");
    assert_eq!(4002, account.account_id);
    assert_eq!("kling-a", account.supplier_code);
}

#[tokio::test]
async fn ok_key_account_route_fails_closed_when_bound_supplier_has_no_route() {
    let mut catalog = base_catalog();
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("kling-b", 4003)
            .with_supplier_id(602)
            .with_upstream_endpoint(
                Some("https://provider.example/kling-b"),
                Some("vault://providers/kling-b/main"),
            )
            .with_account_group_binding(10, 100, 100),
    );
    add_route_key_upstream_cost(&mut catalog, "kling.text_to_video", "kling-b", 4003);
    set_api_key_prefix(&mut catalog, "ok-601-");
    let catalog = Arc::new(catalog);

    let mut invocation =
        provider_native_invocation("kling", "/v1/videos/text2video", RoutingCapability::Video);
    invocation.resource.requested_model = Some("kling-v2".to_owned());
    invocation.resource.provider_native_model = Some("kling-v2".to_owned());
    invocation.resource.requested_model_catalog_key = Some("kling/kling-v2".to_owned());

    let error = RoutePlanningInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect_err("no eligible account route for the bound supplier must fail closed");
    assert!(
        error.message.contains("bound to upstream supplier 601"),
        "{error}"
    );
    assert!(invocation.routing.route_plan.is_none());
}

#[tokio::test]
async fn ok_key_sticky_route_for_another_supplier_falls_back_to_regular_planning() {
    let mut catalog = base_catalog();
    add_model_route(
        &mut catalog,
        3001,
        "supplier-a",
        "gpt-4o-mini-a",
        "openai.chat_completions",
        "0.110000",
    );
    add_supplier_account_route(&mut catalog, 3001, "supplier-a", 501, 100);
    add_model_route(
        &mut catalog,
        3002,
        "supplier-b",
        "gpt-4o-mini-b",
        "openai.chat_completions",
        "0.110000",
    );
    add_supplier_account_route(&mut catalog, 3002, "supplier-b", 502, 100);
    set_api_key_prefix(&mut catalog, "ok-501-");
    let catalog = Arc::new(catalog);

    let mut invocation = openai_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}]
        })),
    );
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());
    invocation.routing.sticky = Some(StickyRouting::lookup("response", "resp_1"));
    invocation.routing.sticky_route = Some(StickyRouteConstraint {
        supplier_code: "supplier-b".to_owned(),
        account_id: 3002,
        account_group_id: Some(10),
        vendor_code: Some("supplier-b".to_owned()),
        api_code: Some("openai.chat_completions".to_owned()),
        catalog_key: Some("openai/gpt-4o-mini".to_owned()),
        provider_model: Some("gpt-4o-mini-b".to_owned()),
        region_code: Some("global".to_owned()),
        sticky_scope: Some("object".to_owned()),
    });

    RoutePlanningInterceptor::new(catalog)
        .before(&mut invocation)
        .await
        .expect("route planning");
    assert!(
        invocation.routing.sticky_route.is_none(),
        "a sticky target bound to another supplier must be invalidated"
    );
    let plan = invocation.routing.route_plan.expect("route plan");
    assert_eq!(
        vec![3001],
        plan.candidates
            .iter()
            .map(|candidate| candidate.account_id)
            .collect::<Vec<_>>(),
        "sticky validation must not pin a foreign supplier; regular planning picks the bound supplier"
    );
    assert_eq!(
        InvocationRouteCandidateKind::Model,
        plan.candidates[0].kind
    );
}
