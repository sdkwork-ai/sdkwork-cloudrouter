use std::collections::BTreeMap;

use sdkwork_cloudrouter_router_service::application::{
    AuthenticatedApiKeyContext, SelectUpstreamAccountRouteQuery, SelectUpstreamModelRouteQuery,
    UpstreamRouteSelectionErrorKind, UpstreamRouteSelector,
};
use sdkwork_cloudrouter_router_service::domain::{
    AccountGroupSupportScope, AiModel, BillingMeter, DecimalValue, GatewayApiKey,
    GatewayApiKeyAccountGroupBinding, ModelPrice, ModelUpstreamRoute, ModelVendor,
    ModelVendorDefinition, Money, PriceSide, PricingPlan, RoutingCapability, SupportedModelEntry,
    UpstreamAccountFallbackMode, UpstreamAccountGroup, UpstreamAccountGroupBinding,
    UpstreamAccountRoute, UpstreamAccountRoutingStrategy, UpstreamResourceEntitlement,
};
use sdkwork_cloudrouter_router_service::infrastructure::InMemoryPricingCatalog;
use sdkwork_cloudrouter_router_service::ports::{AccountGroupModelAccess, VendorModelListEntry};

const TENANT_ID: i64 = 10;
const ORGANIZATION_ID: i64 = 20;
const USER_ID: i64 = 30;
const API_KEY_ID: i64 = 100;
const MODEL_CATALOG_KEY: &str = "openai/gpt-4o-mini";
const MODEL_ID: &str = "gpt-4o-mini";
const API_CODE: &str = "openai.chat_completions";
/// Model-less (api-request-metered) surface, e.g. the files API. The catalog
/// carries a resource model under this catalog key so pricing can resolve.
const RESOURCE_ROUTE_KEY: &str = "openai/management/files";
const RESOURCE_API_CODE: &str = "openai.files";

fn decimal(value: &str) -> DecimalValue {
    DecimalValue::parse(value).unwrap()
}

fn account_group(
    id: i64,
    strategy: UpstreamAccountRoutingStrategy,
    fallback_mode: UpstreamAccountFallbackMode,
) -> UpstreamAccountGroup {
    UpstreamAccountGroup::new_scoped(
        id,
        TENANT_ID,
        ORGANIZATION_ID,
        &format!("group-{id}"),
        "standard",
        decimal("1.100000"),
    )
    .with_routing_strategy(strategy)
    .with_fallback_mode(fallback_mode)
}

fn catalog_for_group(group: UpstreamAccountGroup) -> InMemoryPricingCatalog {
    let group_id = group.id;
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_vendor(ModelVendorDefinition::new(
        "openai",
        ModelVendor::OpenAi,
        "OpenAI",
    ));
    catalog.add_model(
        AiModel::new(MODEL_ID, "GPT-4o mini", "openai", vec!["chat", "tools"])
            .with_catalog_key(MODEL_CATALOG_KEY),
    );
    // Resource model for model-less (api-request-metered) surfaces such as
    // the files API; its ApiRequest price is added per account by
    // `add_route_and_price`.
    catalog.add_model(
        AiModel::new(
            "management/files",
            "OpenAI Files API",
            "openai",
            vec!["network"],
        )
        .with_catalog_key(RESOURCE_ROUTE_KEY),
    );
    catalog.add_price(ModelPrice::new_for_catalog_key(
        RESOURCE_ROUTE_KEY,
        "management/files",
        PriceSide::OfficialReference,
        BillingMeter::ApiRequest,
        Money::usd("0.010000").unwrap(),
    ));
    catalog.add_plan(PricingPlan::new(
        "standard",
        PriceSide::OfficialReference,
        DecimalValue::ONE,
        Money::usd("0.000000").unwrap(),
    ));
    // Composite (chat) billing settles input, output, and cache-read meters,
    // so the official reference must exist for all three.
    for meter in [
        BillingMeter::LlmInputToken,
        BillingMeter::LlmOutputToken,
        BillingMeter::LlmCacheReadToken,
    ] {
        catalog.add_price(ModelPrice::new_for_catalog_key(
            MODEL_CATALOG_KEY,
            MODEL_ID,
            PriceSide::OfficialReference,
            meter,
            Money::usd("0.150000").unwrap(),
        ));
    }
    catalog.add_upstream_account_group(group);
    catalog.add_api_key(
        GatewayApiKey::new(API_KEY_ID, group_id, "sk-test", "hash:sk-test").with_owner(
            TENANT_ID,
            ORGANIZATION_ID,
            USER_ID,
        ),
    );
    catalog
}

fn context(group_id: i64) -> AuthenticatedApiKeyContext {
    AuthenticatedApiKeyContext {
        api_key_id: API_KEY_ID,
        tenant_id: TENANT_ID,
        organization_id: ORGANIZATION_ID,
        user_id: USER_ID,
        api_key_name_snapshot: "sk-test".to_owned(),
        group_id,
        group_code: format!("group-{group_id}"),
        pricing_plan_code: "standard".to_owned(),
    }
}

fn model_query(group_id: i64) -> SelectUpstreamModelRouteQuery {
    SelectUpstreamModelRouteQuery {
        preferred_group_id: None,
        context: context(group_id),
        catalog_key: MODEL_CATALOG_KEY.to_owned(),
        requested_model: MODEL_ID.to_owned(),
        api_code: API_CODE.to_owned(),
        capability: RoutingCapability::Chat,
        billing_meter: BillingMeter::LlmInputToken,
        pricing_required: true,
    }
}

fn account_route(
    group_id: i64,
    account_id: i64,
    supplier_code: &str,
    member_priority: i32,
    member_weight: i32,
) -> UpstreamAccountRoute {
    UpstreamAccountRoute::new(supplier_code, account_id)
        .with_account_code(&format!("account-{account_id}"))
        .with_endpoint(Some(account_id * 10), Some("primary"))
        .with_endpoint_routing(100, 100, 1)
        .with_credential(Some(account_id * 100), "priority", 100, 100)
        .with_upstream_endpoint(
            Some(format!("https://{supplier_code}.example.com/v1")),
            Some(format!(
                "managed://upstream-account-credential/{}",
                account_id * 100
            )),
        )
        .with_account_group_binding(group_id, member_priority, member_weight)
}

fn add_route_and_price(catalog: &mut InMemoryPricingCatalog, route: UpstreamAccountRoute) {
    let supplier_code = route.supplier_code.clone();
    let account_id = route.account_id;
    let region_code = route.region_code.clone();
    catalog.add_upstream_account_route(route);
    // Composite (chat) billing settles input, output, and cache-read meters,
    // so the upstream cost must exist for all three.
    for meter in [
        BillingMeter::LlmInputToken,
        BillingMeter::LlmOutputToken,
        BillingMeter::LlmCacheReadToken,
    ] {
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                MODEL_CATALOG_KEY,
                MODEL_ID,
                PriceSide::UpstreamCost,
                meter,
                Money::usd("0.100000").unwrap(),
            )
            .with_region_code(&region_code)
            .for_upstream_account(&supplier_code, account_id),
        );
    }
    // Api-request upstream cost for model-less surfaces (files etc.).
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            RESOURCE_ROUTE_KEY,
            "management/files",
            PriceSide::UpstreamCost,
            BillingMeter::ApiRequest,
            Money::usd("0.005000").unwrap(),
        )
        .with_region_code(&region_code)
        .for_upstream_account(&supplier_code, account_id),
    );
}

/// Adds a routable catalog model with the official reference prices a chat
/// request needs (input/output/cache-read).
fn add_catalog_model_with_prices(
    catalog: &mut InMemoryPricingCatalog,
    catalog_key: &str,
    model_id: &str,
    vendor_code: &str,
) {
    catalog.add_model(
        AiModel::new(model_id, model_id, vendor_code, vec!["chat"]).with_catalog_key(catalog_key),
    );
    for meter in [
        BillingMeter::LlmInputToken,
        BillingMeter::LlmOutputToken,
        BillingMeter::LlmCacheReadToken,
    ] {
        catalog.add_price(ModelPrice::new_for_catalog_key(
            catalog_key,
            model_id,
            PriceSide::OfficialReference,
            meter,
            Money::usd("0.150000").unwrap(),
        ));
    }
}

/// Adds the upstream-cost side of the price book for `catalog_key` on one
/// account route.
fn add_upstream_costs_for_key(
    catalog: &mut InMemoryPricingCatalog,
    route: &UpstreamAccountRoute,
    catalog_key: &str,
    model_id: &str,
) {
    for meter in [
        BillingMeter::LlmInputToken,
        BillingMeter::LlmOutputToken,
        BillingMeter::LlmCacheReadToken,
    ] {
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                catalog_key,
                model_id,
                PriceSide::UpstreamCost,
                meter,
                Money::usd("0.100000").unwrap(),
            )
            .with_region_code(&route.region_code)
            .for_upstream_account(&route.supplier_code, route.account_id),
        );
    }
}

fn account_route_query(group_id: i64) -> SelectUpstreamAccountRouteQuery {
    SelectUpstreamAccountRouteQuery {
        preferred_group_id: None,
        context: context(group_id),
        route_key: RESOURCE_ROUTE_KEY.to_owned(),
        api_code: RESOURCE_API_CODE.to_owned(),
        capability: RoutingCapability::Network,
        pricing_catalog_key: None,
        pricing_meters: None,
        requested_model: None,
        pricing_resolution: None,
        pricing_required: true,
    }
}

fn select_account(catalog: &InMemoryPricingCatalog, group_id: i64) -> i64 {
    UpstreamRouteSelector::new(catalog)
        .select_model_route(model_query(group_id))
        .unwrap()
        .route
        .account_id
}

/// Binds `API_KEY_ID` to a lower-priority standard group and a higher-priority
/// premium group. Callers keep `context.group_id` on the key's default group so
/// the selector expands both bindings in priority order.
fn bind_two_route_groups(
    catalog: &mut InMemoryPricingCatalog,
    standard_group_id: i64,
    premium_group_id: i64,
) {
    catalog.add_upstream_account_group(account_group(
        premium_group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    catalog.add_api_key(
        GatewayApiKey::new(API_KEY_ID, standard_group_id, "sk-test", "hash:sk-test")
            .with_owner(TENANT_ID, ORGANIZATION_ID, USER_ID)
            .with_account_group_bindings(vec![
                GatewayApiKeyAccountGroupBinding::new(
                    standard_group_id,
                    "standard",
                    "standard",
                    100,
                    100,
                ),
                GatewayApiKeyAccountGroupBinding::new(
                    premium_group_id,
                    "premium",
                    "standard",
                    1,
                    100,
                ),
            ]),
    );
}

#[test]
fn group_bound_account_routes_work_without_an_explicit_policy() {
    let group_id = 10;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "openai-direct", 1, 100),
    );

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap();

    assert_eq!(3001, selected.route.account_id);
    assert_eq!(group_id, selected.group_id);
    assert_eq!("gpt-4o-mini", selected.route.provider_model);
}

#[test]
fn group_bound_route_works_without_an_explicit_policy() {
    let group_id = 11;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "openai-direct", 1, 100),
    );

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap();

    assert_eq!(3001, selected.route.account_id);
}

#[test]
fn matching_group_selects_an_account_inside_the_group() {
    let group_id = 12;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "openai-direct", 20, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "openrouter", 1, 100),
    );

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap();

    assert_eq!(3002, selected.route.account_id);
}

#[test]
fn authenticated_api_key_scope_mismatch_fails_closed() {
    let group_id = 13;
    let catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    let mut query = model_query(group_id);
    query.context.tenant_id = 999;

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(query)
        .unwrap_err();

    assert!(error
        .to_string()
        .contains("authenticated api key context does not match catalog ownership"));
}

#[test]
fn organization_login_rejects_a_tenant_level_group_as_its_routing_entry() {
    let group_id = 15;
    let tenant_level_group = UpstreamAccountGroup::new_scoped(
        group_id,
        TENANT_ID,
        0,
        "tenant-default",
        "standard",
        decimal("1.100000"),
    )
    .with_routing_strategy(UpstreamAccountRoutingStrategy::Failover)
    .with_fallback_mode(UpstreamAccountFallbackMode::None);
    let catalog = catalog_for_group(tenant_level_group);

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();

    let message = error.to_string();
    assert!(message.contains("organization login scope"), "{message}");
    assert!(message.contains("account group group-15"), "{message}");
    assert!(message.contains("not owned"), "{message}");
}

#[test]
fn tenant_level_login_rejects_an_organization_group_as_its_routing_entry() {
    let group_id = 16;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    catalog.add_api_key(
        GatewayApiKey::new(API_KEY_ID, group_id, "sk-test", "hash:sk-test")
            .with_owner(TENANT_ID, 0, USER_ID),
    );
    let mut query = model_query(group_id);
    query.context.organization_id = 0;

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(query)
        .unwrap_err();

    let message = error.to_string();
    assert!(message.contains("tenant-level login scope"), "{message}");
    assert!(message.contains("account group group-16"), "{message}");
}

#[test]
fn failover_strategy_uses_member_priority_before_weight() {
    let group_id = 14;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 10, 1000),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "supplier-b", 1, 1),
    );

    assert_eq!(3002, select_account(&catalog, group_id));
}

#[test]
fn weighted_strategy_distributes_requests_by_member_weight() {
    let group_id = 90_001;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Weighted,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 1),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "supplier-b", 1, 3),
    );

    let mut counts = BTreeMap::new();
    for _ in 0..4 {
        *counts
            .entry(select_account(&catalog, group_id))
            .or_insert(0) += 1;
    }

    assert_eq!(Some(&1), counts.get(&3001));
    assert_eq!(Some(&3), counts.get(&3002));
}

#[test]
fn weighted_strategy_never_selects_a_zero_weight_member_when_positive_weight_exists() {
    let group_id = 90_002;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Weighted,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-zero", 1, 0),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "supplier-positive", 1, 100),
    );

    for _ in 0..8 {
        assert_eq!(3002, select_account(&catalog, group_id));
    }
}

#[test]
fn round_robin_strategy_rotates_accounts_in_the_active_priority_tier() {
    let group_id = 90_003;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::RoundRobin,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "supplier-b", 1, 100),
    );

    let selections = (0..4)
        .map(|_| select_account(&catalog, group_id))
        .collect::<Vec<_>>();

    assert_eq!(vec![3001, 3002, 3001, 3002], selections);
}

#[test]
fn least_latency_strategy_prefers_the_fastest_measured_account() {
    let group_id = 15;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::LeastLatency,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100).with_last_latency_ms(Some(240)),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "supplier-b", 1, 100).with_last_latency_ms(Some(35)),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3003, "supplier-c", 1, 100).with_last_latency_ms(None),
    );

    assert_eq!(3002, select_account(&catalog, group_id));
}

#[test]
fn non_route_binding_does_not_override_the_group_routing_strategy() {
    let group_id = 115;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::LeastLatency,
        UpstreamAccountFallbackMode::Sequential,
    ));
    // The group's least-latency strategy must win: account 3001 is faster but
    // more expensive, while 3002 is cheaper but slower.
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100)
            .with_last_latency_ms(Some(10))
            .with_contract_cost_multiplier(decimal("1.000000")),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "supplier-b", 1, 100)
            .with_last_latency_ms(Some(500))
            .with_contract_cost_multiplier(decimal("0.100000")),
    );
    // A settlement binding for the same group must not be treated as the
    // per-key route override (the unique key includes binding_role).
    catalog.add_api_key(
        GatewayApiKey::new(API_KEY_ID, group_id, "sk-test", "hash:sk-test")
            .with_owner(TENANT_ID, ORGANIZATION_ID, USER_ID)
            .with_account_group_bindings(vec![GatewayApiKeyAccountGroupBinding::new(
                group_id,
                "group-115",
                "standard",
                1,
                100,
            )
            .with_binding_role("settlement")
            .with_routing_strategy("least_cost")]),
    );

    assert_eq!(3001, select_account(&catalog, group_id));
}

#[test]
fn least_cost_strategy_orders_by_account_contract_multiplier() {
    // Procurement cost is the account contract price alone: a group or member
    // factor can no longer reorder accounts, so the cheaper contract wins.
    let group_id = 16;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::LeastCost,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100)
            .with_contract_cost_multiplier(decimal("1.200000")),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "supplier-b", 1, 100)
            .with_contract_cost_multiplier(decimal("0.800000")),
    );

    assert_eq!(3002, select_account(&catalog, group_id));
}

#[test]
fn fallback_mode_none_returns_only_the_primary_account() {
    let group_id = 17;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "supplier-b", 2, 100),
    );

    let plan = UpstreamRouteSelector::new(&catalog)
        .select_model_route_plan(model_query(group_id))
        .unwrap();

    assert_eq!(
        vec![3001],
        plan.routes
            .iter()
            .map(|item| item.route.account_id)
            .collect::<Vec<_>>()
    );
}

#[test]
fn fallback_mode_same_supplier_excludes_other_suppliers() {
    let group_id = 18;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::SameSupplier,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "supplier-a", 2, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3003, "supplier-b", 3, 100),
    );

    let plan = UpstreamRouteSelector::new(&catalog)
        .select_model_route_plan(model_query(group_id))
        .unwrap();
    let accounts = plan
        .routes
        .iter()
        .map(|item| item.route.account_id)
        .collect::<Vec<_>>();

    assert_eq!(vec![3001, 3002], accounts);
}

#[test]
fn fallback_mode_cross_supplier_keeps_the_ordered_fallback_chain() {
    let group_id = 19;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::CrossSupplier,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "supplier-b", 2, 100),
    );

    let plan = UpstreamRouteSelector::new(&catalog)
        .select_model_route_plan(model_query(group_id))
        .unwrap();

    assert_eq!(
        vec![3001, 3002],
        plan.routes
            .iter()
            .map(|item| item.route.account_id)
            .collect::<Vec<_>>()
    );
}

#[test]
fn endpoint_priority_is_applied_after_account_selection() {
    let group_id = 20;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    let base = account_route(group_id, 3001, "supplier-a", 1, 100);
    add_route_and_price(
        &mut catalog,
        base.clone()
            .with_endpoint(Some(901), Some("secondary"))
            .with_endpoint_routing(50, 100, 1)
            .with_upstream_endpoint(
                Some("https://secondary.example.com/v1"),
                Some("managed://upstream-account-credential/300100"),
            ),
    );
    add_route_and_price(
        &mut catalog,
        base.with_endpoint(Some(900), Some("primary"))
            .with_endpoint_routing(1, 1, 1)
            .with_upstream_endpoint(
                Some("https://primary.example.com/v1"),
                Some("managed://upstream-account-credential/300100"),
            ),
    );

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap();

    assert_eq!(
        Some("https://primary.example.com/v1"),
        selected.route.base_url.as_deref()
    );
}

#[test]
fn endpoint_weight_distributes_equal_priority_base_urls() {
    let group_id = 90_004;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    let base = account_route(group_id, 3001, "supplier-a", 1, 100);
    add_route_and_price(
        &mut catalog,
        base.clone()
            .with_endpoint(Some(900), Some("light"))
            .with_endpoint_routing(1, 1, 1)
            .with_upstream_endpoint(
                Some("https://light.example.com/v1"),
                Some("managed://upstream-account-credential/300100"),
            ),
    );
    add_route_and_price(
        &mut catalog,
        base.with_endpoint(Some(901), Some("heavy"))
            .with_endpoint_routing(1, 3, 1)
            .with_upstream_endpoint(
                Some("https://heavy.example.com/v1"),
                Some("managed://upstream-account-credential/300100"),
            ),
    );

    let mut counts = BTreeMap::new();
    for _ in 0..4 {
        let url = UpstreamRouteSelector::new(&catalog)
            .select_model_route(model_query(group_id))
            .unwrap()
            .route
            .base_url
            .unwrap();
        *counts.entry(url).or_insert(0) += 1;
    }

    assert_eq!(Some(&1), counts.get("https://light.example.com/v1"));
    assert_eq!(Some(&3), counts.get("https://heavy.example.com/v1"));
}

#[test]
fn failing_endpoint_is_never_selected() {
    let group_id = 21;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    // health=2（失败中且未过冷却）的端点必须被剔除
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "unhealthy", 1, 100).with_endpoint_routing(1, 100, 2),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "healthy", 2, 100),
    );

    assert_eq!(3002, select_account(&catalog, group_id));
}

#[test]
fn credential_priority_is_applied_inside_the_selected_endpoint() {
    let group_id = 22;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    let base = account_route(group_id, 3001, "supplier-a", 1, 100);
    add_route_and_price(
        &mut catalog,
        base.clone().with_credential(Some(2), "priority", 20, 100),
    );
    add_route_and_price(
        &mut catalog,
        base.with_credential(Some(1), "priority", 1, 1),
    );

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap();

    assert_eq!(Some(1), selected.route.credential_id);
}

#[test]
fn credential_round_robin_rotates_equal_priority_credentials() {
    let group_id = 90_005;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    let base = account_route(group_id, 3001, "supplier-a", 1, 100);
    add_route_and_price(
        &mut catalog,
        base.clone().with_credential(Some(1), "round_robin", 1, 100),
    );
    add_route_and_price(
        &mut catalog,
        base.with_credential(Some(2), "round_robin", 1, 100),
    );

    let credentials = (0..4)
        .map(|_| {
            UpstreamRouteSelector::new(&catalog)
                .select_model_route(model_query(group_id))
                .unwrap()
                .route
                .credential_id
                .unwrap()
        })
        .collect::<Vec<_>>();

    // 同等优先级下凭证按 id 降序排列（最新凭证优先，防止轮换后 401 持续），
    // round_robin 轮转因此从最新凭证（id 2）开始交替。
    assert_eq!(vec![2, 1, 2, 1], credentials);
}

#[test]
fn configured_empty_resource_intersection_is_fail_closed() {
    let group_id = 23;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    let binding =
        UpstreamAccountGroupBinding::new(group_id, 1, 100).with_resource_entitlements(Vec::new());
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100)
            .with_account_group_bindings(vec![binding]),
    );

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();

    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind()
    );
}

#[test]
fn every_configured_resource_dimension_must_match_the_request() {
    let group_id = 24;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    let mut entitlement = UpstreamResourceEntitlement::new("model:gpt-4o-mini", "model");
    entitlement.vendor_code = Some("openai".to_owned());
    entitlement.catalog_key = Some(MODEL_CATALOG_KEY.to_owned());
    entitlement.model = Some(MODEL_ID.to_owned());
    entitlement.provider_native_model = Some(MODEL_ID.to_owned());
    entitlement.api_code = Some(API_CODE.to_owned());
    entitlement.modality_code = Some("chat".to_owned());
    let binding = UpstreamAccountGroupBinding::new(group_id, 1, 100)
        .with_resource_entitlements(vec![entitlement]);
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100)
            .with_account_group_bindings(vec![binding]),
    );

    assert_eq!(3001, select_account(&catalog, group_id));
}

#[test]
fn one_mismatched_resource_dimension_denies_the_route() {
    let group_id = 25;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    let mut entitlement = UpstreamResourceEntitlement::new("model:gpt-4o-mini", "model");
    entitlement.catalog_key = Some(MODEL_CATALOG_KEY.to_owned());
    entitlement.api_code = Some("openai.embeddings".to_owned());
    let binding = UpstreamAccountGroupBinding::new(group_id, 1, 100)
        .with_resource_entitlements(vec![entitlement]);
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100)
            .with_account_group_bindings(vec![binding]),
    );

    assert!(UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .is_err());
}

#[test]
fn member_api_scope_and_capability_are_both_enforced() {
    let group_id = 26;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    let binding = UpstreamAccountGroupBinding::new_resource_scoped(
        group_id,
        1,
        100,
        vec!["openai.embeddings"],
        vec!["image"],
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100)
            .with_account_group_bindings(vec![binding]),
    );

    assert!(UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .is_err());
}

#[test]
fn region_scoped_group_candidate_selects_the_matching_deployment() {
    let group_id = 27;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100).with_region_code("us"),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100).with_region_code("cn"),
    );
    for meter in [
        BillingMeter::LlmInputToken,
        BillingMeter::LlmOutputToken,
        BillingMeter::LlmCacheReadToken,
    ] {
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                MODEL_CATALOG_KEY,
                MODEL_ID,
                PriceSide::OfficialReference,
                meter,
                Money::usd("0.150000").unwrap(),
            )
            .with_region_code("cn"),
        );
    }
    // 同账户 us+cn 双 region 部署：资源级默认计费 region（policy 时代
    // region 作用域候选的现代等价物）决定选中哪个部署。
    catalog.set_default_billing_region(TENANT_ID, ORGANIZATION_ID, MODEL_CATALOG_KEY, "cn");

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap();

    assert_eq!("cn", selected.route.region_code);
}

/// A missing **procurement** (upstream-cost) price must not block routing: the
/// sdkwork-models contract degrades it to "no procurement cost" and the gate
/// only requires a catalog rate the customer charge can be derived from. The
/// official price is global per catalog key, so this route is sellable.
#[test]
fn route_without_a_procurement_price_is_still_selectable() {
    let group_id = 28;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    catalog.add_upstream_account_route(account_route(
        group_id,
        3001,
        "supplier-without-price",
        1,
        100,
    ));

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap();

    assert_eq!(3001, selected.route.account_id);
}

#[test]
fn missing_endpoint_or_credential_is_not_callable() {
    let group_id = 29;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("supplier-a", 3001).with_account_group_binding(group_id, 1, 100),
    );

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();

    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind()
    );
}

#[test]
fn api_key_account_group_binding_priority_selects_the_premium_group() {
    let standard_group_id = 30;
    let premium_group_id = 31;
    let mut catalog = catalog_for_group(account_group(
        standard_group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    catalog.add_upstream_account_group(account_group(
        premium_group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    catalog.add_api_key(
        GatewayApiKey::new(API_KEY_ID, standard_group_id, "sk-test", "hash:sk-test")
            .with_owner(TENANT_ID, ORGANIZATION_ID, USER_ID)
            .with_account_group_bindings(vec![
                GatewayApiKeyAccountGroupBinding::new(
                    standard_group_id,
                    "standard",
                    "standard",
                    100,
                    100,
                ),
                GatewayApiKeyAccountGroupBinding::new(
                    premium_group_id,
                    "premium",
                    "standard",
                    1,
                    100,
                ),
            ]),
    );
    add_route_and_price(
        &mut catalog,
        account_route(premium_group_id, 4001, "premium-supplier", 1, 100),
    );

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(standard_group_id))
        .unwrap();

    assert_eq!(premium_group_id, selected.group_id);
    assert_eq!(4001, selected.route.account_id);
}

#[test]
fn route_key_requests_use_the_same_group_strategy() {
    let group_id = 32;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 20, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "supplier-b", 1, 100),
    );

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_account_route(SelectUpstreamAccountRouteQuery {
            preferred_group_id: None,
            context: context(group_id),
            route_key: RESOURCE_ROUTE_KEY.to_owned(),
            api_code: "openai.files".to_owned(),
            capability: RoutingCapability::Network,
            pricing_catalog_key: None,
            pricing_meters: None,
            requested_model: None,
            pricing_resolution: None,
            pricing_required: true,
        })
        .unwrap();

    assert_eq!(3002, selected.route.account_id);
}

#[test]
fn non_positive_sale_multiplier_is_rejected_as_invalid_routing_configuration() {
    let group_id = 33;
    let mut invalid_group = account_group(
        group_id,
        UpstreamAccountRoutingStrategy::LeastCost,
        UpstreamAccountFallbackMode::None,
    );
    invalid_group.sale_multiplier = DecimalValue::ZERO;
    let mut catalog = catalog_for_group(invalid_group);
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100),
    );

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();

    assert!(error
        .to_string()
        .contains("sale multiplier must be positive"));
}

#[test]
fn model_route_fails_fast_with_clear_error_when_group_has_no_supporting_account() {
    let group_id = 50;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    // An account exists in the group, but its resource entitlements only
    // authorize the embeddings api, not the requested chat completion.
    let mut entitlement = UpstreamResourceEntitlement::new("api:embeddings", "api");
    entitlement.api_code = Some("openai.embeddings".to_owned());
    let binding = UpstreamAccountGroupBinding::new(group_id, 1, 100)
        .with_resource_entitlements(vec![entitlement]);
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100)
            .with_account_group_bindings(vec![binding]),
    );

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();

    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind()
    );
    assert!(error
        .to_string()
        .contains("no upstream account in account group group-50"));
}

#[test]
fn account_route_api_resource_entitlement_must_match_the_request() {
    let group_id = 51;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    let mut entitlement = UpstreamResourceEntitlement::new("api:files", "api");
    entitlement.api_code = Some("openai.files".to_owned());
    entitlement.modality_code = Some("network".to_owned());
    let binding = UpstreamAccountGroupBinding::new(group_id, 1, 100)
        .with_resource_entitlements(vec![entitlement]);
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100)
            .with_account_group_bindings(vec![binding]),
    );

    let query = SelectUpstreamAccountRouteQuery {
        preferred_group_id: None,
        context: context(group_id),
        route_key: RESOURCE_ROUTE_KEY.to_owned(),
        api_code: "openai.files".to_owned(),
        capability: RoutingCapability::Network,
        pricing_catalog_key: None,
        pricing_meters: None,
        requested_model: None,
        pricing_resolution: None,
        pricing_required: true,
    };
    let selected = UpstreamRouteSelector::new(&catalog)
        .select_account_route(query)
        .unwrap();

    assert_eq!(3001, selected.route.account_id);
}

#[test]
fn account_route_denies_api_resource_not_covered_by_entitlements() {
    let group_id = 52;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    let mut entitlement = UpstreamResourceEntitlement::new("api:embeddings", "api");
    entitlement.api_code = Some("openai.embeddings".to_owned());
    let binding = UpstreamAccountGroupBinding::new(group_id, 1, 100)
        .with_resource_entitlements(vec![entitlement]);
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100)
            .with_account_group_bindings(vec![binding]),
    );

    let query = SelectUpstreamAccountRouteQuery {
        preferred_group_id: None,
        context: context(group_id),
        route_key: RESOURCE_ROUTE_KEY.to_owned(),
        api_code: "openai.files".to_owned(),
        capability: RoutingCapability::Network,
        pricing_catalog_key: None,
        pricing_meters: None,
        requested_model: None,
        pricing_resolution: None,
        pricing_required: true,
    };
    let error = UpstreamRouteSelector::new(&catalog)
        .select_account_route(query)
        .unwrap_err();

    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind()
    );
    assert!(error
        .to_string()
        .contains("no upstream account in account group group-52"));
}

#[test]
fn account_route_model_scoped_entitlement_fails_closed_on_model_less_request() {
    let group_id = 53;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    let mut entitlement = UpstreamResourceEntitlement::new("model:gpt-4o-mini", "model");
    entitlement.catalog_key = Some(MODEL_CATALOG_KEY.to_owned());
    let binding = UpstreamAccountGroupBinding::new(group_id, 1, 100)
        .with_resource_entitlements(vec![entitlement]);
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100)
            .with_account_group_bindings(vec![binding]),
    );

    let query = SelectUpstreamAccountRouteQuery {
        preferred_group_id: None,
        context: context(group_id),
        route_key: RESOURCE_ROUTE_KEY.to_owned(),
        api_code: "openai.files".to_owned(),
        capability: RoutingCapability::Network,
        pricing_catalog_key: None,
        pricing_meters: None,
        requested_model: None,
        pricing_resolution: None,
        pricing_required: true,
    };
    let error = UpstreamRouteSelector::new(&catalog)
        .select_account_route(query)
        .unwrap_err();

    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind()
    );
}

fn add_route_with_input_cost_only(
    catalog: &mut InMemoryPricingCatalog,
    route: UpstreamAccountRoute,
) {
    let supplier_code = route.supplier_code.clone();
    let account_id = route.account_id;
    let region_code = route.region_code.clone();
    catalog.add_upstream_account_route(route);
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            MODEL_CATALOG_KEY,
            MODEL_ID,
            PriceSide::UpstreamCost,
            BillingMeter::LlmInputToken,
            Money::usd("0.100000").unwrap(),
        )
        .with_region_code(&region_code)
        .for_upstream_account(&supplier_code, account_id),
    );
}

#[test]
fn pricing_gap_in_one_bound_group_falls_back_to_another_group() {
    let standard_group_id = 40;
    let priced_group_id = 41;
    let mut catalog = catalog_for_group(account_group(
        standard_group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    catalog.add_upstream_account_group(account_group(
        priced_group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    catalog.add_api_key(
        GatewayApiKey::new(API_KEY_ID, standard_group_id, "sk-test", "hash:sk-test")
            .with_owner(TENANT_ID, ORGANIZATION_ID, USER_ID)
            .with_account_group_bindings(vec![
                GatewayApiKeyAccountGroupBinding::new(
                    standard_group_id,
                    "standard",
                    "standard",
                    100,
                    100,
                ),
                GatewayApiKeyAccountGroupBinding::new(
                    priced_group_id,
                    "priced",
                    "standard",
                    1,
                    100,
                ),
            ]),
    );
    // The higher-priority group only has an input price; the lower-priority
    // group is fully priced. A pricing gap in one bound group must not fail
    // the whole request.
    add_route_with_input_cost_only(
        &mut catalog,
        account_route(standard_group_id, 3001, "supplier-a", 1, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(priced_group_id, 4001, "supplier-b", 1, 100),
    );

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(standard_group_id))
        .unwrap();

    assert_eq!(priced_group_id, selected.group_id);
    assert_eq!(4001, selected.route.account_id);
}

/// When every bound group fails pricing, the reported diagnostic must come from
/// the highest-priority binding instead of whichever group was evaluated last.
#[test]
fn model_route_pricing_error_reports_the_highest_priority_bound_group() {
    let standard_group_id = 44;
    let premium_group_id = 45;
    let mut catalog = catalog_for_group(account_group(
        standard_group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    bind_two_route_groups(&mut catalog, standard_group_id, premium_group_id);
    catalog.add_model(
        AiModel::new("unpriced-model", "Unpriced Model", "openai", vec!["chat"])
            .with_catalog_key("openai/unpriced-model"),
    );
    for (group_id, account_id, supplier_code) in [
        (premium_group_id, 4001, "supplier-premium"),
        (standard_group_id, 3001, "supplier-standard"),
    ] {
        catalog.add_upstream_account_route(account_route(
            group_id,
            account_id,
            supplier_code,
            1,
            100,
        ));
        catalog.add_model_upstream_route(
            ModelUpstreamRoute::new_for_catalog_key(
                "openai/unpriced-model",
                "unpriced-model",
                supplier_code,
                account_id,
                "unpriced-model",
            )
            .with_api_code(API_CODE)
            .with_upstream_endpoint(
                Some(format!("https://{supplier_code}.example.com/v1")),
                Some(format!(
                    "managed://upstream-account-credential/{}",
                    account_id * 100
                )),
            ),
        );
    }
    let mut query = model_query(standard_group_id);
    query.catalog_key = "openai/unpriced-model".to_owned();
    query.requested_model = "unpriced-model".to_owned();

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(query)
        .expect_err("an unpriced model must not produce a route");

    assert_eq!(
        UpstreamRouteSelectionErrorKind::PricingUnavailable,
        error.kind()
    );
    let message = error.to_string();
    assert!(
        message.contains("supplier-premium") && message.contains("account 4001"),
        "the highest-priority group diagnostic must be kept: {message}"
    );
    assert!(
        !message.contains("supplier-standard"),
        "a lower-priority group diagnostic must not overwrite the first one: {message}"
    );
}

/// Same priority rule for the account-resource planner path.
#[test]
fn account_route_pricing_error_reports_the_highest_priority_bound_group() {
    let standard_group_id = 46;
    let premium_group_id = 47;
    let mut catalog = catalog_for_group(account_group(
        standard_group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    bind_two_route_groups(&mut catalog, standard_group_id, premium_group_id);
    catalog.add_upstream_account_route(account_route(
        premium_group_id,
        4001,
        "supplier-premium",
        1,
        100,
    ));
    catalog.add_upstream_account_route(account_route(
        standard_group_id,
        3001,
        "supplier-standard",
        1,
        100,
    ));

    let error = UpstreamRouteSelector::new(&catalog)
        .select_account_route(SelectUpstreamAccountRouteQuery {
            route_key: "openai/unpriced-resource".to_owned(),
            api_code: "openai.unpriced_resource".to_owned(),
            ..account_route_query(standard_group_id)
        })
        .expect_err("an unpriced resource route must not be selected");

    assert_eq!(
        UpstreamRouteSelectionErrorKind::PricingUnavailable,
        error.kind()
    );
    let message = error.to_string();
    assert!(
        message.contains("supplier-premium") && message.contains("account 4001"),
        "the highest-priority group diagnostic must be kept: {message}"
    );
    assert!(
        !message.contains("supplier-standard"),
        "a lower-priority group diagnostic must not overwrite the first one: {message}"
    );
}

/// Prices are keyed by catalog/model, not by supplier/account: both candidates
/// are priced through the shared official rate, so the higher-priority
/// candidate wins. A per-account procurement gap must not silently demote it.
#[test]
fn all_priced_candidates_are_ordered_by_priority() {
    let group_id = 42;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    add_route_with_input_cost_only(
        &mut catalog,
        account_route(group_id, 3001, "supplier-a", 1, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "supplier-b", 2, 100),
    );

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap();

    assert_eq!(3001, selected.route.account_id);
}

/// The negative case still holds when the catalog publishes **no** rate for the
/// resource: an unpriced API resource cannot derive a customer charge.
#[test]
fn account_route_without_any_catalog_rate_reports_pricing_unavailable() {
    let group_id = 43;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    catalog.add_upstream_account_route(account_route(group_id, 3001, "supplier-a", 1, 100));

    let query = SelectUpstreamAccountRouteQuery {
        preferred_group_id: None,
        context: context(group_id),
        route_key: "openai/unpriced-resource".to_owned(),
        api_code: "openai.unpriced_resource".to_owned(),
        capability: RoutingCapability::Network,
        pricing_catalog_key: None,
        pricing_meters: None,
        requested_model: None,
        pricing_resolution: None,
        pricing_required: true,
    };
    let error = UpstreamRouteSelector::new(&catalog)
        .select_account_route(query)
        .unwrap_err();

    assert_eq!(
        UpstreamRouteSelectionErrorKind::PricingUnavailable,
        error.kind()
    );
}

#[test]
fn group_model_blacklist_forbids_the_model_for_the_whole_group() {
    let group_id = 10;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 201, "openai", 100, 100),
    );
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id,
        blacklist: vec![VendorModelListEntry {
            vendor_code: "openai".to_owned(),
            models: vec![MODEL_ID.to_owned()],
        }],
        whitelist: Vec::new(),
    });

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .expect_err("blacklisted model must be rejected");
    assert_eq!(
        UpstreamRouteSelectionErrorKind::ModelForbidden,
        error.kind()
    );
    assert!(error.to_string().contains("model blacklist"));
}

#[test]
fn group_model_blacklist_vendor_wide_entry_blocks_every_model_of_the_vendor() {
    let group_id = 10;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 201, "openai", 100, 100),
    );
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id,
        blacklist: vec![VendorModelListEntry {
            vendor_code: "openai".to_owned(),
            models: Vec::new(),
        }],
        whitelist: Vec::new(),
    });

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .expect_err("vendor-wide blacklist entry must reject the model");
    assert_eq!(
        UpstreamRouteSelectionErrorKind::ModelForbidden,
        error.kind()
    );
}

#[test]
fn group_model_blacklist_matching_is_case_insensitive() {
    let group_id = 10;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 201, "openai", 100, 100),
    );
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id,
        blacklist: vec![VendorModelListEntry {
            vendor_code: "openai".to_owned(),
            models: vec!["GPT-4O-MINI".to_owned()],
        }],
        whitelist: Vec::new(),
    });

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .expect_err("blacklist model matching must be case-insensitive");
    assert_eq!(
        UpstreamRouteSelectionErrorKind::ModelForbidden,
        error.kind()
    );
}

#[test]
fn group_model_blacklist_ignores_other_vendors_and_other_models() {
    let group_id = 10;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 201, "openai", 100, 100),
    );
    // Entries for a different vendor and for a different model must not
    // affect the request, and an empty blacklist/whitelist is unrestricted.
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id,
        blacklist: vec![
            VendorModelListEntry {
                vendor_code: "anthropic".to_owned(),
                models: vec![MODEL_ID.to_owned()],
            },
            VendorModelListEntry {
                vendor_code: "openai".to_owned(),
                models: vec!["gpt-3.5-turbo".to_owned()],
            },
        ],
        whitelist: Vec::new(),
    });

    let account_id = select_account(&catalog, group_id);
    assert_eq!(201, account_id);
}

#[test]
fn group_model_whitelist_is_fail_closed() {
    let group_id = 10;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 201, "openai", 100, 100),
    );
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id,
        blacklist: Vec::new(),
        whitelist: vec![VendorModelListEntry {
            vendor_code: "openai".to_owned(),
            models: vec!["gpt-3.5-turbo".to_owned()],
        }],
    });

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .expect_err("model outside the whitelist must be rejected");
    assert_eq!(
        UpstreamRouteSelectionErrorKind::ModelForbidden,
        error.kind()
    );
    assert!(error.to_string().contains("model whitelist"));
}

#[test]
fn group_model_whitelist_allows_matching_models() {
    let group_id = 10;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 201, "openai", 100, 100),
    );
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id,
        blacklist: Vec::new(),
        whitelist: vec![VendorModelListEntry {
            vendor_code: "openai".to_owned(),
            models: vec![MODEL_ID.to_owned()],
        }],
    });

    let account_id = select_account(&catalog, group_id);
    assert_eq!(201, account_id);
}

#[test]
fn group_model_blacklist_wins_over_whitelist() {
    let group_id = 10;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 201, "openai", 100, 100),
    );
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id,
        blacklist: vec![VendorModelListEntry {
            vendor_code: "openai".to_owned(),
            models: vec![MODEL_ID.to_owned()],
        }],
        whitelist: vec![VendorModelListEntry {
            vendor_code: "openai".to_owned(),
            models: vec![MODEL_ID.to_owned()],
        }],
    });

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .expect_err("blacklist must win over whitelist");
    assert_eq!(
        UpstreamRouteSelectionErrorKind::ModelForbidden,
        error.kind()
    );
    assert!(error.to_string().contains("model blacklist"));
}

/// Rebinds the shared api key to `bound_group_ids` in the given order (index 0
/// has the highest binding priority). Mirrors what the console writes when one
/// key is allowed to draw from several pools.
fn bind_api_key_to_groups(catalog: &mut InMemoryPricingCatalog, bound_group_ids: &[i64]) {
    catalog.add_api_key(
        GatewayApiKey::new(API_KEY_ID, bound_group_ids[0], "sk-test", "hash:sk-test")
            .with_owner(TENANT_ID, ORGANIZATION_ID, USER_ID)
            .with_account_group_bindings(
                bound_group_ids
                    .iter()
                    .enumerate()
                    .map(|(index, group_id)| {
                        GatewayApiKeyAccountGroupBinding::new(
                            *group_id,
                            &format!("group-{group_id}"),
                            "standard",
                            (index as i32 + 1) * 100,
                            100,
                        )
                    })
                    .collect(),
            ),
    );
}

/// Two bound groups, both with a callable priced account for the model. Only
/// the model support declaration differs, so the selected group is decided by
/// the model-first screening stage and nothing else.
fn catalog_with_two_bound_groups(
    first_group_id: i64,
    second_group_id: i64,
) -> InMemoryPricingCatalog {
    let mut catalog = catalog_for_group(account_group(
        first_group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    catalog.add_upstream_account_group(account_group(
        second_group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::None,
    ));
    bind_api_key_to_groups(&mut catalog, &[first_group_id, second_group_id]);
    add_route_and_price(
        &mut catalog,
        account_route(first_group_id, 4101, "supplier-a", 100, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(second_group_id, 4102, "supplier-b", 100, 100),
    );
    catalog
}

fn whitelist_only(vendor_code: &str, models: &[&str]) -> AccountGroupModelAccess {
    AccountGroupModelAccess {
        group_id: 0,
        blacklist: Vec::new(),
        whitelist: vec![VendorModelListEntry {
            vendor_code: vendor_code.to_owned(),
            models: models.iter().map(|model| (*model).to_owned()).collect(),
        }],
    }
}

fn blacklist_only(vendor_code: &str, models: &[&str]) -> AccountGroupModelAccess {
    AccountGroupModelAccess {
        group_id: 0,
        blacklist: vec![VendorModelListEntry {
            vendor_code: vendor_code.to_owned(),
            models: models.iter().map(|model| (*model).to_owned()).collect(),
        }],
        whitelist: Vec::new(),
    }
}

#[test]
fn model_not_served_by_the_first_bound_group_routes_through_the_next_supporting_group() {
    let first_group_id = 40;
    let second_group_id = 41;
    let mut catalog = catalog_with_two_bound_groups(first_group_id, second_group_id);
    // The first pool is healthy and priced, but its whitelist does not cover the
    // requested model. That must exclude the pool, not reject the request.
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id: first_group_id,
        ..whitelist_only("openai", &["gpt-3.5-turbo"])
    });

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(first_group_id))
        .expect("the second bound group serves the model");

    assert_eq!(second_group_id, selected.group_id);
    assert_eq!(4102, selected.route.account_id);
}

#[test]
fn model_blacklisted_by_one_bound_group_still_routes_through_another_group() {
    let first_group_id = 42;
    let second_group_id = 43;
    let mut catalog = catalog_with_two_bound_groups(first_group_id, second_group_id);
    // A group-level blacklist forbids the model **for that pool**. A different
    // bound pool that allows it remains a legitimate target.
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id: first_group_id,
        ..blacklist_only("openai", &[MODEL_ID])
    });

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(first_group_id))
        .expect("a blacklist is scoped to its own group");

    assert_eq!(second_group_id, selected.group_id);
    assert_eq!(4102, selected.route.account_id);
}

#[test]
fn declared_support_scope_narrows_bound_groups_before_account_routing() {
    let first_group_id = 44;
    let second_group_id = 45;
    let mut catalog = catalog_with_two_bound_groups(first_group_id, second_group_id);
    // The first pool only stocks another vendor. It is a supply declaration, so
    // it narrows the candidate list instead of failing the request.
    catalog.set_account_group_support_scope(
        first_group_id,
        AccountGroupSupportScope::new(&[], vec![SupportedModelEntry::new("anthropic", Vec::new())]),
    );

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(first_group_id))
        .expect("the second bound group stocks the model");

    assert_eq!(second_group_id, selected.group_id);
    assert_eq!(4102, selected.route.account_id);
}

#[test]
fn explicitly_selected_group_is_tried_before_binding_priority() {
    let first_group_id = 50;
    let second_group_id = 51;
    let catalog = catalog_with_two_bound_groups(first_group_id, second_group_id);

    // The caller pinned the second pool explicitly (the account-group routing
    // header writes the target into `context.group_id`; it differs from the
    // key's default group). Both pools serve the model, so the pin — not the
    // binding priority — must decide. Before the fix, rebuilding the bound
    // contexts discarded the pin and the first binding always won.
    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(second_group_id))
        .expect("the explicitly selected group serves the model");

    assert_eq!(second_group_id, selected.group_id);
    assert_eq!(4102, selected.route.account_id);
}

#[test]
fn every_bound_group_rejecting_the_model_reports_the_strongest_reason() {
    let first_group_id = 46;
    let second_group_id = 47;
    let mut catalog = catalog_with_two_bound_groups(first_group_id, second_group_id);
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id: first_group_id,
        ..whitelist_only("openai", &["gpt-3.5-turbo"])
    });
    // One pool forbids the model outright; that is the actionable reason even
    // though the other pool merely does not list it.
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id: second_group_id,
        ..blacklist_only("openai", &[MODEL_ID])
    });

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(first_group_id))
        .expect_err("no bound group serves the model");

    assert_eq!(
        UpstreamRouteSelectionErrorKind::ModelForbidden,
        error.kind()
    );
    assert!(
        error.to_string().contains("model blacklist"),
        "the strongest reason must win: {error}"
    );
    assert!(
        error
            .to_string()
            .contains(&format!("group-{second_group_id}")),
        "the message must name the group that forbids it: {error}"
    );
}

#[test]
fn a_pool_that_declares_no_support_for_the_model_never_masks_a_routable_pool() {
    let first_group_id = 48;
    let second_group_id = 49;
    let mut catalog = catalog_with_two_bound_groups(first_group_id, second_group_id);
    // First pool declares another model of the same vendor, second pool declares
    // nothing (unconstrained). The declared pool is narrowed away, the
    // unconstrained pool keeps routing exactly as before support scopes existed.
    catalog.set_account_group_support_scope(
        first_group_id,
        AccountGroupSupportScope::new(
            &["openai"],
            vec![SupportedModelEntry::new(
                "openai",
                vec!["gpt-4o".to_owned()],
            )],
        ),
    );

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(first_group_id))
        .expect("an unconstrained bound group serves every model it has an account for");

    assert_eq!(second_group_id, selected.group_id);
    assert_eq!(4102, selected.route.account_id);
}

#[test]
fn account_route_path_returns_failover_chain_for_dispatch() {
    let group_id = 10;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Weighted,
        UpstreamAccountFallbackMode::CrossSupplier,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 1001, "openai", 100, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 1002, "openai", 200, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 1003, "anthropic", 300, 100),
    );

    let selection = UpstreamRouteSelector::new(&catalog)
        .select_account_route(account_route_query(group_id))
        .expect("account route selection");

    // 主账号 = 最低 priority 成员
    assert_eq!(1001, selection.route.account_id);
    // CrossSupplier fallback 保留全部账号：过滤链/调度获得故障转移序列
    assert_eq!(
        vec![1002, 1003],
        selection
            .failover_routes
            .iter()
            .map(|route| route.account_id)
            .collect::<Vec<_>>()
    );
}

#[test]
fn account_route_path_without_fallback_keeps_single_candidate() {
    let group_id = 10;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Weighted,
        UpstreamAccountFallbackMode::None,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 1001, "openai", 100, 100),
    );
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 1002, "openai", 200, 100),
    );

    let selection = UpstreamRouteSelector::new(&catalog)
        .select_account_route(account_route_query(group_id))
        .expect("account route selection");

    assert_eq!(1001, selection.route.account_id);
    // fallback None：故障转移序列为空（与模型路径的截断语义一致）
    assert!(selection.failover_routes.is_empty());
}

#[test]
fn binding_price_first_overrides_group_default_strategy() {
    // 分组默认 Failover（按 member priority 固定首个成员）；API Key 绑定
    // price_first 应覆盖分组默认，选中成本最低的账号。
    let group_id = 12;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    catalog.add_api_key(
        GatewayApiKey::new(API_KEY_ID, group_id, "sk-test", "hash:sk-test")
            .with_owner(TENANT_ID, ORGANIZATION_ID, USER_ID)
            .with_account_group_bindings(vec![GatewayApiKeyAccountGroupBinding::new(
                group_id,
                &format!("group-{group_id}"),
                "standard",
                100,
                100,
            )
            .with_routing_strategy("price_first")]),
    );
    let mut expensive = account_route(group_id, 3001, "openai-a", 100, 100);
    expensive.contract_cost_multiplier = decimal("2.000000");
    add_route_and_price(&mut catalog, expensive);
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "openai-b", 100, 100),
    );

    assert_eq!(3002, select_account(&catalog, group_id));
}

#[test]
fn binding_quality_first_prefers_healthy_account() {
    // 质量优先：健康账号（health=1）优先于不健康账号（health=2），
    // 即使不健康账号在同优先级中排位更前。
    let group_id = 13;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    catalog.add_api_key(
        GatewayApiKey::new(API_KEY_ID, group_id, "sk-test", "hash:sk-test")
            .with_owner(TENANT_ID, ORGANIZATION_ID, USER_ID)
            .with_account_group_bindings(vec![GatewayApiKeyAccountGroupBinding::new(
                group_id,
                &format!("group-{group_id}"),
                "standard",
                100,
                100,
            )
            .with_routing_strategy("quality_first")]),
    );
    let mut unhealthy = account_route(group_id, 3001, "openai-a", 100, 100);
    unhealthy.account_health_status = 2;
    add_route_and_price(&mut catalog, unhealthy);
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "openai-b", 100, 100),
    );

    assert_eq!(3002, select_account(&catalog, group_id));
}

#[test]
fn legacy_auto_binding_falls_back_to_group_default_strategy() {
    // 存量 'auto' 绑定（或未配置绑定）不注入策略：回退分组默认策略。
    // 分组默认 Failover 时选中同优先级首个成员（3001），而不是按成本排序。
    let group_id = 14;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    catalog.add_api_key(
        GatewayApiKey::new(API_KEY_ID, group_id, "sk-test", "hash:sk-test")
            .with_owner(TENANT_ID, ORGANIZATION_ID, USER_ID)
            .with_account_group_bindings(vec![GatewayApiKeyAccountGroupBinding::new(
                group_id,
                &format!("group-{group_id}"),
                "standard",
                100,
                100,
            )
            .with_routing_strategy("auto")]),
    );
    let mut expensive = account_route(group_id, 3001, "openai-a", 100, 100);
    expensive.contract_cost_multiplier = decimal("2.000000");
    add_route_and_price(&mut catalog, expensive);
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 3002, "openai-b", 100, 100),
    );

    // Failover 默认：不重排，首个成员 3001 胜出（auto 未注入 price_first）
    assert_eq!(3001, select_account(&catalog, group_id));
}

// ============================================================================
// Diagnostic tests: systematically verify each failure mode that can cause the
// "账号池网关暂不可用" (503 upstream_route_not_available) error when accounts
// exist in the default account group.
// ============================================================================

/// Baseline: a fully-configured default account group with one healthy, priced
/// account succeeds without any routing policy.
#[test]
fn diagnostic_default_group_with_healthy_priced_account_succeeds() {
    let group_id = 900;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 5001, "openai-direct", 1, 100),
    );

    let result = UpstreamRouteSelector::new(&catalog).select_model_route(model_query(group_id));
    assert!(result.is_ok(), "baseline must succeed: {:?}", result.err());
    assert_eq!(5001, result.unwrap().route.account_id);
}

/// Failure mode 1: account exists but has NO account_group_binding matching
/// the requested api_scope. The binding's api_scope filter must contain the
/// api code (or be empty/wildcard).
#[test]
fn diagnostic_fails_when_binding_api_scope_does_not_match() {
    let group_id = 901;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    let mut route = account_route(group_id, 5001, "openai-direct", 1, 100);
    route.account_group_bindings = vec![UpstreamAccountGroupBinding {
        account_group_id: group_id,
        priority: 1,
        weight: 100,
        api_scope: vec!["openai.embeddings".to_owned()],
        capabilities: vec![],
        resource_entitlements: None,
        effective_resource_entitlements: None,
    }];
    add_route_and_price(&mut catalog, route);

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();
    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind(),
        "api_scope mismatch should yield UpstreamRouteUnavailable: {}",
        error
    );
    assert!(
        error.to_string().contains("no accounts bound"),
        "error should mention no accounts bound: {}",
        error
    );
}

/// Failure mode 2: account exists but binding capability doesn't match the
/// requested capability (e.g. binding says "image" but request is "chat").
#[test]
fn diagnostic_fails_when_binding_capability_does_not_match() {
    let group_id = 902;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    let mut route = account_route(group_id, 5001, "openai-direct", 1, 100);
    route.account_group_bindings = vec![UpstreamAccountGroupBinding {
        account_group_id: group_id,
        priority: 1,
        weight: 100,
        api_scope: vec![],
        capabilities: vec!["image".to_owned()],
        resource_entitlements: None,
        effective_resource_entitlements: None,
    }];
    add_route_and_price(&mut catalog, route);

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();
    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind(),
        "capability mismatch should yield UpstreamRouteUnavailable: {}",
        error
    );
}

/// Failure mode 3: account is unhealthy (account_health_status != 1).
/// The account_route_is_callable check rejects unhealthy accounts.
#[test]
fn diagnostic_fails_when_account_is_unhealthy() {
    let group_id = 903;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    let mut route = account_route(group_id, 5001, "openai-direct", 1, 100);
    route.account_health_status = 0;
    add_route_and_price(&mut catalog, route);

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();
    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind(),
        "unhealthy account should yield UpstreamRouteUnavailable: {}",
        error
    );
}

/// Failure mode 4: account is missing base_url (not callable).
#[test]
fn diagnostic_fails_when_account_missing_base_url() {
    let group_id = 904;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    let mut route = account_route(group_id, 5001, "openai-direct", 1, 100);
    route.base_url = None;
    add_route_and_price(&mut catalog, route);

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();
    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind(),
        "missing base_url should yield UpstreamRouteUnavailable: {}",
        error
    );
}

/// Failure mode 5: account is missing secret_ref AND has no default_headers.
#[test]
fn diagnostic_fails_when_account_missing_credentials() {
    let group_id = 905;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    let mut route = account_route(group_id, 5001, "openai-direct", 1, 100);
    route.secret_ref = None;
    route.auth_profile = sdkwork_cloudrouter_router_service::domain::ProviderAuthProfile::default();
    add_route_and_price(&mut catalog, route);

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();
    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind(),
        "missing credentials should yield UpstreamRouteUnavailable: {}",
        error
    );
}

/// Failure mode 6 (revised): a missing **procurement** price is not a routing
/// failure. The customer-facing official rate is what the gate requires, and a
/// missing upstream cost only means gross margin is unknown for that account.
#[test]
fn diagnostic_allows_a_missing_upstream_cost_price() {
    let group_id = 906;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    // Add route WITHOUT a per-account upstream-cost price.
    catalog.add_upstream_account_route(account_route(group_id, 5001, "openai-direct", 1, 100));

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap();
    assert_eq!(5001, selected.route.account_id);
}

/// Failure mode 7: credential_health_status is unhealthy while account itself
/// is healthy. The compound is_account_healthy check requires ALL three.
#[test]
fn diagnostic_fails_when_credential_unhealthy() {
    let group_id = 907;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    let mut route = account_route(group_id, 5001, "openai-direct", 1, 100);
    route.credential_health_status = 0;
    add_route_and_price(&mut catalog, route);

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();
    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind(),
        "unhealthy credential should yield UpstreamRouteUnavailable: {}",
        error
    );
}

/// Failure mode 8: endpoint_health_status is unhealthy.
#[test]
fn diagnostic_fails_when_endpoint_unhealthy() {
    let group_id = 908;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    let mut route = account_route(group_id, 5001, "openai-direct", 1, 100);
    route.endpoint_health_status = 0;
    add_route_and_price(&mut catalog, route);

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();
    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind(),
        "unhealthy endpoint should yield UpstreamRouteUnavailable: {}",
        error
    );
}

/// Failure mode 9: empty routing catalog (no accounts loaded at all).
/// This is the "snapshot not refreshed" scenario.
#[test]
fn diagnostic_fails_when_routing_catalog_empty() {
    let group_id = 909;
    let catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    // No account routes added

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap_err();
    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind(),
        "empty catalog should yield UpstreamRouteUnavailable: {}",
        error
    );
    assert!(
        error
            .to_string()
            .contains("upstream route snapshot is empty")
            || error.to_string().contains("no accounts bound")
            || error.to_string().contains("not available"),
        "error message should be diagnostic: {}",
        error
    );
}

/// Failure mode 10: group-bound routing selects the account directly from the
/// group binding (the retired policy-rule candidate mechanism is no longer
/// consulted). An account bound to the group is callable and priced, so it is
/// selected regardless of any legacy policy candidates.
#[test]
fn group_bound_route_selects_bound_account_without_legacy_policy_candidates() {
    let group_id = 910;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    add_route_and_price(
        &mut catalog,
        account_route(group_id, 5001, "openai-direct", 1, 100),
    );

    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .unwrap();
    assert_eq!(5001, selected.route.account_id);
}

#[test]
fn empty_pool_error_names_the_blocking_gate_when_diagnosis_is_present() {
    let group = account_group(
        900,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    );
    let mut catalog = catalog_for_group(group);
    // Empty pool, but the loader captured gate counts: accounts exist and are
    // grouped, yet nothing has an active credential.
    catalog.set_upstream_route_gate_diagnosis(Some(
        sdkwork_cloudrouter_router_service::ports::UpstreamRouteGateDiagnosis {
            enabled_suppliers: 2,
            enabled_accounts: 3,
            auth_method_matched_accounts: 3,
            active_credential_accounts: 0,
            group_member_accounts: 0,
            base_url_resolvable_accounts: 0,
        },
    ));

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(900))
        .expect_err("empty pool must fail selection");
    let message = error.to_string();

    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind(),
        "empty pool should yield UpstreamRouteUnavailable: {message}"
    );
    assert!(
        message.contains("upstream route snapshot is empty"),
        "stage classification prefix must stay stable: {message}"
    );
    assert!(
        message.contains("active_credentials=0"),
        "diagnosis must report the blocking credential gate: {message}"
    );
    assert!(
        message.contains("create an active credential"),
        "diagnosis must carry the remediation hint: {message}"
    );
    assert!(
        !message.contains("routing cache may not have refreshed"),
        "a diagnosed empty pool must not blame the routing cache: {message}"
    );
}

#[test]
fn empty_pool_without_diagnosis_keeps_the_legacy_cache_hint() {
    let group = account_group(
        901,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    );
    let catalog = catalog_for_group(group);

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(901))
        .expect_err("empty pool must fail selection");
    let message = error.to_string();

    assert_eq!(
        UpstreamRouteSelectionErrorKind::UpstreamRouteUnavailable,
        error.kind()
    );
    assert!(message.contains("upstream route snapshot is empty"));
    assert!(
        message.contains("no model routes and no account routes loaded in routing catalog"),
        "legacy message wording must stay intact without a diagnosis: {message}"
    );
}

const DEEPSEEK_PRIMARY_KEY: &str = "deepseek/deepseek-flash";
const DEEPSEEK_FALLBACK_KEY: &str = "relay/deepseek-flash";

fn add_deepseek_route_vendors(catalog: &mut InMemoryPricingCatalog) {
    catalog.add_vendor(ModelVendorDefinition::new(
        "deepseek",
        ModelVendor::DeepSeek,
        "DeepSeek",
    ));
    catalog.add_vendor(ModelVendorDefinition::new(
        "relay",
        ModelVendor::Custom,
        "Relay",
    ));
}

fn deepseek_fallback_query(group_id: i64) -> SelectUpstreamModelRouteQuery {
    let mut query = model_query(group_id);
    query.catalog_key = DEEPSEEK_PRIMARY_KEY.to_owned();
    query.requested_model = DEEPSEEK_PRIMARY_KEY.to_owned();
    query
}

#[test]
fn vendor_qualified_route_falls_back_to_the_bare_model_id() {
    let group_id = 920;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    add_deepseek_route_vendors(&mut catalog);
    // The vendor-qualified model exists in the catalog but has no price/route
    // for the group: this is the exact shape that used to 503 before the
    // bare-model-id fallback.
    catalog.add_model(
        AiModel::new("deepseek-flash", "DeepSeek Flash", "deepseek", vec!["chat"])
            .with_catalog_key(DEEPSEEK_PRIMARY_KEY),
    );
    add_catalog_model_with_prices(
        &mut catalog,
        DEEPSEEK_FALLBACK_KEY,
        "deepseek-flash",
        "relay",
    );
    let route = account_route(group_id, 7001, "relay", 100, 100);
    add_upstream_costs_for_key(
        &mut catalog,
        &route,
        DEEPSEEK_FALLBACK_KEY,
        "deepseek-flash",
    );
    catalog.add_upstream_account_route(route);

    let selection = UpstreamRouteSelector::new(&catalog)
        .select_model_route_plan_with_fallback(deepseek_fallback_query(group_id))
        .expect("bare-model fallback must route the qualified request");
    assert!(selection.fallback_used);
    assert_eq!(DEEPSEEK_FALLBACK_KEY, selection.catalog_key);
    assert_eq!(
        DEEPSEEK_FALLBACK_KEY,
        selection.plan.routes[0].route.catalog_key
    );
    assert_eq!(7001, selection.plan.routes[0].route.account_id);
}

#[test]
fn vendor_qualified_route_wins_when_it_is_routable() {
    let group_id = 921;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    add_deepseek_route_vendors(&mut catalog);
    add_catalog_model_with_prices(
        &mut catalog,
        DEEPSEEK_PRIMARY_KEY,
        "deepseek-flash",
        "deepseek",
    );
    add_catalog_model_with_prices(
        &mut catalog,
        DEEPSEEK_FALLBACK_KEY,
        "deepseek-flash",
        "relay",
    );
    let route = account_route(group_id, 7002, "deepseek", 100, 100);
    add_upstream_costs_for_key(&mut catalog, &route, DEEPSEEK_PRIMARY_KEY, "deepseek-flash");
    add_upstream_costs_for_key(
        &mut catalog,
        &route,
        DEEPSEEK_FALLBACK_KEY,
        "deepseek-flash",
    );
    catalog.add_upstream_account_route(route);

    let selection = UpstreamRouteSelector::new(&catalog)
        .select_model_route_plan_with_fallback(deepseek_fallback_query(group_id))
        .expect("qualified route must route");
    assert!(!selection.fallback_used);
    assert_eq!(DEEPSEEK_PRIMARY_KEY, selection.catalog_key);
    assert_eq!(
        DEEPSEEK_PRIMARY_KEY,
        selection.plan.routes[0].route.catalog_key
    );
}

#[test]
fn model_forbidden_by_the_group_never_falls_back_to_another_spelling() {
    let group_id = 922;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    add_deepseek_route_vendors(&mut catalog);
    catalog.add_model(
        AiModel::new("deepseek-flash", "DeepSeek Flash", "deepseek", vec!["chat"])
            .with_catalog_key(DEEPSEEK_PRIMARY_KEY),
    );
    add_catalog_model_with_prices(
        &mut catalog,
        DEEPSEEK_FALLBACK_KEY,
        "deepseek-flash",
        "relay",
    );
    let route = account_route(group_id, 7003, "relay", 100, 100);
    add_upstream_costs_for_key(
        &mut catalog,
        &route,
        DEEPSEEK_FALLBACK_KEY,
        "deepseek-flash",
    );
    catalog.add_upstream_account_route(route);
    catalog.set_account_group_model_access(AccountGroupModelAccess {
        group_id,
        blacklist: vec![VendorModelListEntry {
            vendor_code: "deepseek".to_owned(),
            models: Vec::new(),
        }],
        whitelist: Vec::new(),
    });

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route_plan_with_fallback(deepseek_fallback_query(group_id))
        .expect_err("the group's model blacklist is a hard rejection");
    assert_eq!(
        UpstreamRouteSelectionErrorKind::ModelForbidden,
        error.kind(),
        "fallback must not route around a model blacklist: {error}"
    );
}

#[test]
fn bare_model_entitlement_matches_the_vendor_qualified_request() {
    let group_id = 924;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    add_deepseek_route_vendors(&mut catalog);
    catalog.add_model(
        AiModel::new("deepseek-flash", "DeepSeek Flash", "deepseek", vec!["chat"])
            .with_catalog_key(DEEPSEEK_PRIMARY_KEY),
    );
    add_catalog_model_with_prices(
        &mut catalog,
        DEEPSEEK_FALLBACK_KEY,
        "deepseek-flash",
        "relay",
    );
    let mut route = account_route(group_id, 7005, "relay", 100, 100);
    // Operators may configure the account resource with the bare model id
    // (`deepseek-flash`) while the request is routed by a qualified catalog
    // key. The entitlement must still match the model the route resolves to.
    let mut entitlement = UpstreamResourceEntitlement::new("deepseek-flash", "model");
    entitlement.catalog_key = Some("deepseek-flash".to_owned());
    route.account_group_bindings = vec![UpstreamAccountGroupBinding::new(group_id, 100, 100)
        .with_resource_entitlements(vec![entitlement])];
    add_upstream_costs_for_key(
        &mut catalog,
        &route,
        DEEPSEEK_FALLBACK_KEY,
        "deepseek-flash",
    );
    catalog.add_upstream_account_route(route);

    let selection = UpstreamRouteSelector::new(&catalog)
        .select_model_route_plan_with_fallback(deepseek_fallback_query(group_id))
        .expect("bare-model entitlement must match the qualified request");
    assert_eq!(DEEPSEEK_FALLBACK_KEY, selection.catalog_key);
}

#[test]
fn ambiguous_bare_model_id_is_not_guessed_as_a_fallback_route() {
    let group_id = 923;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    add_deepseek_route_vendors(&mut catalog);
    catalog.add_model(
        AiModel::new("deepseek-flash", "DeepSeek Flash", "deepseek", vec!["chat"])
            .with_catalog_key(DEEPSEEK_PRIMARY_KEY),
    );
    for fallback_key in ["relay-a/deepseek-flash", "relay-b/deepseek-flash"] {
        add_catalog_model_with_prices(&mut catalog, fallback_key, "deepseek-flash", "relay");
    }
    let route = account_route(group_id, 7004, "relay", 100, 100);
    for fallback_key in ["relay-a/deepseek-flash", "relay-b/deepseek-flash"] {
        add_upstream_costs_for_key(&mut catalog, &route, fallback_key, "deepseek-flash");
    }
    catalog.add_upstream_account_route(route);

    let error = UpstreamRouteSelector::new(&catalog)
        .select_model_route_plan_with_fallback(deepseek_fallback_query(group_id))
        .expect_err("two candidate vendors must not be guessed between");
    assert_eq!(
        UpstreamRouteSelectionErrorKind::PricingUnavailable,
        error.kind(),
        "the primary (qualified) error stays authoritative: {error}"
    );
    assert!(
        error.to_string().contains(DEEPSEEK_PRIMARY_KEY),
        "the primary identity must be reported: {error}"
    );
}

struct MockDispatchEnvironmentGuard {
    previous: Option<String>,
}

impl MockDispatchEnvironmentGuard {
    fn capture() -> Self {
        Self {
            previous: std::env::var("SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT").ok(),
        }
    }

    fn set(&self, value: &str) {
        std::env::set_var("SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT", value);
    }
}

impl Drop for MockDispatchEnvironmentGuard {
    fn drop(&mut self) {
        match self.previous.take() {
            Some(value) => std::env::set_var("SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT", value),
            None => std::env::remove_var("SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT"),
        }
    }
}

/// A mock account is answered inside the gateway, so it must be routable
/// without a vendor credential or base URL, but only in development/test.
#[test]
fn a_credentialless_mock_account_is_still_callable() {
    let group_id = 20;
    let mut catalog = catalog_for_group(account_group(
        group_id,
        UpstreamAccountRoutingStrategy::Failover,
        UpstreamAccountFallbackMode::Sequential,
    ));
    let route = account_route(group_id, 3001, "openai", 1, 100)
        .with_upstream_endpoint(None::<String>, None::<String>);
    add_route_and_price(&mut catalog, route);

    assert!(
        UpstreamRouteSelector::new(&catalog)
            .select_model_route(model_query(group_id))
            .is_err(),
        "without mock the account has no base URL or credential and must not route"
    );

    catalog.add_mock_account(3001);
    let environment = MockDispatchEnvironmentGuard::capture();
    environment.set("production");
    assert!(
        UpstreamRouteSelector::new(&catalog)
            .select_model_route(model_query(group_id))
            .is_err(),
        "a mock-marked account must stay non-callable outside development/test"
    );

    environment.set("test");
    let selected = UpstreamRouteSelector::new(&catalog)
        .select_model_route(model_query(group_id))
        .expect("a mock account must be callable without vendor transport in development/test");
    assert_eq!(3001, selected.route.account_id);
    drop(environment);
}
