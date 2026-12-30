use std::sync::{Arc, Barrier};

use chrono::{TimeZone, Utc};
use sdkwork_cloudrouter_router_service::domain::{
    DecimalValue, GroupPriceMode, GroupResourcePrice, Money, UpstreamAccountFallbackMode,
    UpstreamAccountRoutingStrategy,
};
use sdkwork_cloudrouter_router_service::infrastructure::sql::catalog::{
    PricingCatalogRows, RefreshableSqlPricingCatalog, SqlPricingCatalogSnapshot,
};
use sdkwork_cloudrouter_router_service::infrastructure::sql::rows::{
    GroupResourcePriceRow, ModelMappingRuleRow, PricingDefaultRegionRow, UpstreamAccountGroupRow,
    UpstreamAccountRouteRow, UpstreamSupplierModelAccessRow,
};
use sdkwork_cloudrouter_router_service::infrastructure::sql::PricingCatalogSql;
use sdkwork_cloudrouter_router_service::ports::{
    PricingCatalog, PricingDefaultRegionProvider, UpstreamAccountRouteCatalog,
};

const CANONICAL_UPSTREAM_TABLES: [&str; 10] = [
    "ai_upstream_supplier",
    "ai_upstream_supplier_endpoint",
    "ai_upstream_supplier_auth_method",
    "ai_resource_binding",
    "ai_upstream_account",
    "ai_upstream_account_health_state",
    "ai_upstream_account_credential",
    "ai_upstream_account_group",
    "ai_upstream_account_group_member",
    "ai_upstream_supplier_endpoint_health_state",
];

/// Tables that must appear across the whole snapshot query set but are not
/// referenced by the single `load_upstream_account_routes` query.
const SNAPSHOT_SET_EXTRA_TABLES: [&str; 2] =
    ["ai_model_access_policy", "ai_user_account_group_route"];

const RETIRED_UPSTREAM_TABLES: [&str; 16] = [
    "ai_provider",
    "ai_site",
    "ai_site_service",
    "ai_channel",
    "ai_channel_credential",
    "ai_channel_resource",
    "ai_upstream_pool",
    "integration_provider_account",
    "integration_service_provider",
    "provider_secrets",
    "ai_upstream_supplier_resource",
    "ai_upstream_account_group_resource",
    "ai_upstream_account_resource",
    "ai_routing_policy",
    "ai_routing_profile",
    "ai_routing_rule",
];

#[test]
fn snapshot_query_set_is_complete_and_uses_only_postgresql_upstream_authorities() {
    let queries = PricingCatalogSql::snapshot_load_queries();
    // 19 snapshot queries after retiring the unwritten account-group metric
    // snapshot projection; keep this in step so a new loader is never added
    // without its completeness assertions.
    assert_eq!(19, queries.len());

    let sql = queries.join("\n");
    for table in CANONICAL_UPSTREAM_TABLES {
        assert!(
            sql.contains(table),
            "PostgreSQL catalog snapshot set must use {table}"
        );
    }
    for table in SNAPSHOT_SET_EXTRA_TABLES {
        assert!(
            sql.contains(table),
            "PostgreSQL catalog snapshot set must use {table}"
        );
    }
    for table in RETIRED_UPSTREAM_TABLES {
        assert!(
            !sql.contains(table),
            "PostgreSQL catalog snapshot must not use retired table {table}"
        );
    }
}

#[test]
fn price_snapshot_uses_only_the_consolidated_pricing_tables() {
    let sql = PricingCatalogSql::load_prices();

    for table in ["pricing_price_book", "pricing_rate"] {
        assert!(
            sql.contains(table),
            "price snapshot must read consolidated pricing table {table}"
        );
    }
    for projection in [
        "rate.rate_variant",
        "rate.schedule::text AS schedule_json",
        "GREATEST(rate.effective_from, book.effective_from)",
    ] {
        assert!(
            sql.contains(projection),
            "price snapshot must project {projection}"
        );
    }
    assert!(
        !sql.contains("CURRENT_TIMESTAMP"),
        "price snapshot eligibility must be evaluated against ResourceDefinition.occurred_at"
    );
    // Runtime request pricing must load active price books only. A retired
    // book (e.g. a retired USD upstream-cost book) must never anchor the
    // resolver's currency preference or shadow the configured default billing
    // region; historical usage-record identity validation keeps its own
    // `IN ('active', 'retired')` lookup in gateway_usage_recorder.
    assert!(
        sql.contains("WHERE book.lifecycle_state = 'active'"),
        "price snapshot must load active price books only so retired books cannot price new requests"
    );
    assert!(
        !sql.contains("'retired'"),
        "price snapshot must not include retired price books"
    );
    for retired_reference in [
        "pricing_product_binding",
        "pricing_rate_binding",
        "binding.id",
    ] {
        assert!(
            !sql.contains(retired_reference),
            "price snapshot must not reference retired pricing structure {retired_reference}"
        );
    }
}

#[test]
fn api_key_query_projects_secret_storage_columns() {
    let sql = PricingCatalogSql::load_api_keys();

    // The snapshot authenticates by hash and decrypts secrets on demand
    // (command-store reveal path), so it carries only the storage mode +
    // ciphertext coordinates — never plaintext copies of every tenant's key
    // resident in every gateway process.
    for projection in [
        "key_secret_mode",
        "key_secret_ciphertext",
        "key_secret_key_id",
    ] {
        assert!(
            sql.contains(projection),
            "api key query must project {projection}"
        );
    }
    assert!(
        !sql.contains("key_secret_plaintext"),
        "api key snapshot query must not project plaintext secrets into every gateway process"
    );
}

#[test]
fn upstream_account_route_query_projects_the_complete_callable_route() {
    let sql = PricingCatalogSql::load_upstream_account_routes();

    for table in CANONICAL_UPSTREAM_TABLES {
        assert!(
            sql.contains(table),
            "upstream account route query must join {table}"
        );
    }
    for projection in [
        "c.contract_cost_multiplier::text AS contract_cost_multiplier",
        "account_health.last_latency_ms",
        "e.id AS endpoint_id",
        "e.base_url",
        "c.default_base_url AS account_default_base_url",
        "c.protocols::text AS account_protocols_json",
        "s.default_base_url AS supplier_default_base_url",
        "s.protocols::text AS supplier_protocols_json",
        "cc.id AS credential_id",
        "cc.secret_ciphertext",
        "cc.secret_key_id",
        "am.auth_type",
        "account_group_bindings_json",
        "endpoint_health_status",
        "account_health_status",
        "credential_health_status",
    ] {
        assert!(
            sql.contains(projection),
            "upstream account route query must project {projection}"
        );
    }
    assert!(sql.contains("matched_resource_scope AS ("));
    assert!(sql.contains("JOIN supplier_resource_scope sr"));
    assert!(sql.contains("sr.tenant_id = gr.tenant_id"));
    assert!(sql.contains("sr.organization_id = gr.organization_id"));
    assert!(sql.contains("NULLIF(cc.secret_ciphertext, '') IS NOT NULL"));
    // 无端点但有供应商或账号级默认/协议 Base URL 的账号同样可路由。
    assert!(sql.contains("LEFT JOIN ai_upstream_supplier_endpoint e"));
    for callable_base_url_source in [
        "NULLIF(e.base_url, '') IS NOT NULL",
        "NULLIF(s.default_base_url, '') IS NOT NULL",
        "s.protocols <> '[]'::jsonb",
        "NULLIF(c.default_base_url, '') IS NOT NULL",
        "c.protocols <> '[]'::jsonb",
    ] {
        assert!(
            sql.contains(callable_base_url_source),
            "upstream account route query must accept {callable_base_url_source}"
        );
    }
    // 无端点兜底行必须视为健康，否则 is_account_healthy 会将其从候选过滤中剔除
    assert!(
        sql.contains("WHEN e.id IS NULL THEN 1"),
        "endpoint health CASE must treat default-URL fallback rows (no endpoint) as healthy"
    );
    // 未知健康（0，新建资源初始化值）必须放行；失败中（2，未过冷却）才剔除。
    // 否则新建账号/端点永远无法路由（无法触发成功调用来更新健康状态，形成死锁）
    assert!(
        sql.contains("endpoint_health.health_status IN (0, 1)")
            && sql.contains("account_health.health_status IN (0, 1)"),
        "health CASE must treat unknown health (0) as healthy for endpoint and account"
    );
    assert!(sql.contains("member.account_id = c.id"));
    // ai_upstream_account_group_member.enabled is NOT NULL (schema contract),
    // so the callable predicate binds the boolean directly.
    assert!(sql.contains("AND member.enabled"));
    // Organization-login routing: a group's accounts must be owned by the same
    // organization as the group (the member row ties group and account scope).
    // An organization login therefore cannot pick up a tenant-level
    // (organization_id = 0) or another organization's account through its
    // group's bindings.
    assert!(
        sql.contains("g.organization_id = b.organization_id")
            && sql.contains("b.organization_id = c.organization_id"),
        "group membership must bind group, member and account to the same organization"
    );
    assert!(
        sql.contains("member.organization_id = c.organization_id")
            && sql.contains("g.organization_id = member.organization_id"),
        "the callable-account existence predicate must keep the same organization equality"
    );
    // Accounts without explicit resource bindings must stay unrestricted:
    // the deny sentinel only applies when the account itself has bindings
    // that intersect to nothing (see 0015_upstream_account_resource.up.sql).
    assert!(
        sql.matches("THEN jsonb_build_array('__deny__')").count() >= 2,
        "apiScope and capabilities deny branches must remain"
    );
    assert!(
        sql.contains("AND EXISTS (")
            && sql.contains("SELECT 1 FROM account_has_resource_scope has")
            && sql.contains("has.account_id = c.id"),
        "deny sentinel must require the account to have explicit resource bindings"
    );
    assert!(
        sql.contains("'resourceEntitlements', CASE")
            && sql.contains("THEN NULL")
            && sql.contains("SELECT 1 FROM account_has_resource_scope has"),
        "resourceEntitlements must be null (unrestricted) for accounts without bindings"
    );
    assert!(
        sql.contains("'effectiveResourceEntitlements', ("),
        "the snapshot must export the effective group x supplier x account scope for catalog projections"
    );
}

#[test]
fn model_mapping_query_uses_only_the_six_canonical_binding_types() {
    let sql = PricingCatalogSql::load_model_mappings();
    let expected = [
        ("upstream_account", 0),
        ("upstream_account_group", 1),
        ("supplier_endpoint", 2),
        ("upstream_supplier", 3),
        ("vendor", 4),
        ("global", 5),
    ];

    assert!(sql.contains("JOIN ai_model_mapping_rule_binding b"));
    assert!(sql.contains("JOIN ai_model_mapping_rule_item i"));
    for (binding_type, rank) in expected {
        assert!(
            sql.contains(&format!("WHEN '{binding_type}' THEN {rank}")),
            "model mapping query must rank {binding_type} at {rank}"
        );
    }
    for retired in ["provider_account", "channel", "site", "site_service"] {
        assert!(
            !sql.contains(&format!("'{retired}'")),
            "model mapping query must reject retired binding type {retired}"
        );
    }
}

#[test]
fn account_group_query_projects_routing_and_settlement_controls() {
    let sql = PricingCatalogSql::load_upstream_account_groups();

    for field in [
        "rate_card.pricing_plan_tenant_id",
        "rate_card.pricing_plan_organization_id",
        "rate_card.pricing_plan_id",
        "plan.plan_code AS pricing_plan_code",
        "routing_strategy",
        "fallback_mode",
        "priority",
        "supported_vendors",
        "supported_models",
        "sale_multiplier",
        "account_group.group_type",
        "account_group.modalities",
    ] {
        assert!(
            sql.contains(field),
            "upstream account group query must project {field}"
        );
    }
    assert!(sql.contains("JOIN LATERAL"));
    assert!(sql.contains("FROM cloudrouter_account_rate_card rate_card"));
    assert!(sql.contains("JOIN cloudrouter_pricing_plan plan"));
    assert!(sql.contains("rate_card.subject_type = 'account_group'"));
    assert!(sql.contains("rate_card.subject_id = account_group.id"));
    assert!(
        !sql.contains("account_group.pricing_plan_code"),
        "runtime account-group pricing must not read the legacy plan-code projection"
    );
    assert!(
        !sql.contains("account_group.pricing_plan_id"),
        "runtime account-group pricing must not read the legacy plan-id projection"
    );
    for retired in ["rate_multiplier", "official_price_multiplier"] {
        assert!(
            !sql.contains(retired),
            "upstream account group query must not project retired field {retired}"
        );
    }
}

#[test]
fn account_group_rows_use_decimal_cost_and_sale_multipliers() {
    let group = UpstreamAccountGroupRow {
        id: 10,
        tenant_id: 10,
        organization_id: 20,
        name: "Primary Accounts".to_owned(),
        code: "primary-accounts".to_owned(),
        is_default: false,
        group_type: "mixed".to_owned(),
        modalities_json: "[]".to_owned(),
        pricing_plan_tenant_id: 10,
        pricing_plan_organization_id: 20,
        pricing_plan_id: 9001,
        pricing_plan_code: "standard".to_owned(),
        routing_strategy: "least_cost".to_owned(),
        fallback_mode: "same_supplier".to_owned(),
        priority: 10,
        sale_multiplier: "1.250000".to_owned(),
        supported_vendors_json: "[]".to_owned(),
        supported_models_json: "[]".to_owned(),
        model_blacklist_json: "[]".to_owned(),
        model_whitelist_json: "[]".to_owned(),
    }
    .try_into_domain()
    .unwrap();

    assert_eq!(
        UpstreamAccountRoutingStrategy::LeastCost,
        group.routing_strategy
    );
    assert_eq!(
        UpstreamAccountFallbackMode::SameSupplier,
        group.fallback_mode
    );
    assert_eq!(
        DecimalValue::parse("1.250000").unwrap(),
        group.sale_multiplier
    );

    let invalid = UpstreamAccountGroupRow {
        id: 11,
        tenant_id: 10,
        organization_id: 20,
        name: "Invalid".to_owned(),
        code: "invalid".to_owned(),
        is_default: false,
        group_type: "mixed".to_owned(),
        modalities_json: "[]".to_owned(),
        pricing_plan_tenant_id: 10,
        pricing_plan_organization_id: 20,
        pricing_plan_id: 9001,
        pricing_plan_code: "standard".to_owned(),
        routing_strategy: "weighted".to_owned(),
        fallback_mode: "sequential".to_owned(),
        priority: 100,
        sale_multiplier: "not-a-decimal".to_owned(),
        supported_vendors_json: "[]".to_owned(),
        supported_models_json: "[]".to_owned(),
        model_blacklist_json: "[]".to_owned(),
        model_whitelist_json: "[]".to_owned(),
    };
    assert!(invalid.try_into_domain().is_err());
}

#[test]
fn model_mapping_rows_reject_retired_binding_types() {
    for binding_type in [
        "upstream_account",
        "upstream_account_group",
        "supplier_endpoint",
        "upstream_supplier",
        "vendor",
        "global",
    ] {
        let rule = model_mapping_row(binding_type).try_into_domain().unwrap();
        assert_eq!(binding_type, rule.binding_type.as_str());
    }
    for retired in ["provider_account", "channel", "site", "site_service"] {
        assert!(model_mapping_row(retired).try_into_domain().is_err());
    }
}

#[test]
fn upstream_account_route_rows_preserve_endpoint_credential_and_group_identity() {
    let route = upstream_account_route_row(3001).try_into_domain().unwrap();

    assert_eq!(3001, route.account_id);
    assert_eq!(Some(7001), route.credential_id);
    assert_eq!(Some(6001), route.endpoint_id);
    assert_eq!(
        DecimalValue::parse("0.950000").unwrap(),
        route.contract_cost_multiplier
    );
    assert_eq!(Some(125), route.last_latency_ms);
    assert_eq!(1, route.account_group_bindings.len());
    assert_eq!(10, route.account_group_bindings[0].account_group_id);
}

#[test]
fn upstream_account_route_row_null_resource_entitlements_stay_unrestricted() {
    let mut row = upstream_account_route_row(3001);
    row.account_group_bindings_json = r#"[
        {
            "accountGroupId": 10,
            "priority": 10,
            "weight": 100,
            "costMultiplierOverride": "1.020000",
            "apiScope": [],
            "capabilities": [],
            "resourceEntitlements": null
        }
    ]"#
    .to_owned();

    let route = row.try_into_domain().unwrap();
    let binding = &route.account_group_bindings[0];
    assert!(binding.api_scope.is_empty());
    assert!(binding.capabilities.is_empty());
    assert!(
        binding.resource_entitlements.is_none(),
        "null resourceEntitlements must parse as unrestricted (None)"
    );
}

#[test]
fn upstream_account_route_row_parses_effective_resource_entitlements() {
    let mut row = upstream_account_route_row(3001);
    row.account_group_bindings_json = r#"[
        {
            "accountGroupId": 10,
            "priority": 10,
            "weight": 100,
            "costMultiplierOverride": "1.020000",
            "apiScope": ["openai.chat_completions"],
            "capabilities": ["llm"],
            "resourceEntitlements": null,
            "effectiveResourceEntitlements": [
                {
                    "resourceCode": "vendor.deepseek",
                    "resourceType": "vendor",
                    "vendorCode": "deepseek"
                }
            ]
        }
    ]"#
    .to_owned();

    let route = row.try_into_domain().unwrap();
    let binding = &route.account_group_bindings[0];
    assert!(
        binding.resource_entitlements.is_none(),
        "the account keeps its V2 unrestricted contract"
    );
    let effective = binding
        .effective_resource_entitlements
        .as_ref()
        .expect("effective scope must parse");
    assert_eq!(1, effective.len());
    assert_eq!("vendor.deepseek", effective[0].resource_code);
    assert_eq!(Some("deepseek"), effective[0].vendor_code.as_deref());
}

#[test]
fn account_mock_flag_is_exposed_by_the_route_catalog() {
    let mut mock_row = upstream_account_route_row(3001);
    mock_row.mock_enabled = true;
    let snapshot = SqlPricingCatalogSnapshot::from_rows(PricingCatalogRows {
        upstream_account_routes: vec![mock_row, upstream_account_route_row(3002)],
        ..PricingCatalogRows::default()
    })
    .expect("test catalog snapshot must be valid");

    assert!(snapshot.account_mock_enabled(3001));
    assert!(!snapshot.account_mock_enabled(3002));
    assert!(!snapshot.account_mock_enabled(9999));
}

#[test]
fn account_billing_enabled_requires_tenant_global_pool_and_enabled_flag() {
    let mut disabled_row = upstream_account_route_row(3001);
    disabled_row.billing_enabled = false;
    let mut organization_row = upstream_account_route_row(3003);
    organization_row.organization_id = 2001;
    organization_row.billing_enabled = true;
    let snapshot = SqlPricingCatalogSnapshot::from_rows(PricingCatalogRows {
        upstream_account_routes: vec![
            disabled_row,
            upstream_account_route_row(3002),
            organization_row,
        ],
        ..PricingCatalogRows::default()
    })
    .expect("test catalog snapshot must be valid");

    assert!(!snapshot.account_billing_enabled(3001));
    assert!(snapshot.account_billing_enabled(3002));
    assert!(
        !snapshot.account_billing_enabled(3003),
        "organization-scoped accounts serve internal statistics only and never deduct Token Bank"
    );
    assert!(
        snapshot.account_billing_enabled(9999),
        "unknown catalog accounts default to billing participation"
    );
}

#[test]
fn account_billing_mode_is_exposed_by_the_route_catalog() {
    let mut postpay_row = upstream_account_route_row(3001);
    postpay_row.billing_mode = "postpay".to_owned();
    let snapshot = SqlPricingCatalogSnapshot::from_rows(PricingCatalogRows {
        upstream_account_routes: vec![postpay_row, upstream_account_route_row(3002)],
        ..PricingCatalogRows::default()
    })
    .expect("test catalog snapshot must be valid");

    assert_eq!(
        Some("postpay".to_owned()),
        snapshot.account_billing_mode(3001)
    );
    assert_eq!(
        Some("prepay".to_owned()),
        snapshot.account_billing_mode(3002)
    );
    assert_eq!(None, snapshot.account_billing_mode(9999));
}

#[test]
fn refreshable_catalog_reuses_the_same_route_allocation_between_reads() {
    let catalog = RefreshableSqlPricingCatalog::new(sql_snapshot_with_account(3001));

    let first = catalog.shared_upstream_account_routes();
    let second = catalog.shared_upstream_account_routes();

    assert!(Arc::ptr_eq(&first, &second));
    assert_eq!(3001, first[0].account_id);
}

#[test]
fn supplier_configuration_is_indexed_by_exact_tenant_and_organization_scope() {
    let mut first_route = upstream_account_route_row(3001);
    first_route.tenant_id = 10;
    first_route.organization_id = 20;
    first_route.supplier_default_base_url = Some("https://scope-org-20.example/v1".to_owned());
    let mut second_route = upstream_account_route_row(3002);
    second_route.tenant_id = 10;
    second_route.organization_id = 21;
    second_route.supplier_default_base_url = Some("https://scope-org-21.example/v1".to_owned());

    let snapshot = SqlPricingCatalogSnapshot::from_rows(PricingCatalogRows {
        upstream_account_routes: vec![first_route, second_route],
        upstream_supplier_model_access: vec![
            UpstreamSupplierModelAccessRow {
                tenant_id: 10,
                organization_id: 20,
                supplier_id: 5001,
                supplier_code: "openai".to_owned(),
                supplier_type: "relay".to_owned(),
                model_blacklist_json:
                    r#"[{"vendorCode":"openai","models":["gpt-4"]}]"#.to_owned(),
                model_whitelist_json: "[]".to_owned(),
            },
            UpstreamSupplierModelAccessRow {
                tenant_id: 10,
                organization_id: 21,
                supplier_id: 5001,
                supplier_code: "openai".to_owned(),
                supplier_type: "official".to_owned(),
                model_blacklist_json: "[]".to_owned(),
                model_whitelist_json:
                    r#"[{"vendorCode":"openai","models":["gpt-4o"]}]"#.to_owned(),
            },
        ],
        ..PricingCatalogRows::default()
    })
    .expect("scoped supplier fixtures must be valid");

    assert_eq!(
        Some("relay".to_owned()),
        snapshot.supplier_type("openai", 10, 20)
    );
    assert_eq!(
        Some("official".to_owned()),
        snapshot.supplier_type("openai", 10, 21)
    );
    assert_eq!(
        None,
        snapshot.supplier_type("openai", 10, 22),
        "an unmapped organization must not borrow another organization's supplier type"
    );
    assert_eq!(
        1,
        snapshot
            .supplier_model_access("openai", 10, 20)
            .expect("scope 10/20 policy")
            .blacklist
            .len()
    );
    assert!(
        snapshot
            .supplier_model_access("openai", 10, 21)
            .expect("scope 10/21 policy")
            .blacklist
            .is_empty()
    );
    assert!(
        snapshot.supplier_model_access("openai", 10, 22).is_none(),
        "a same-coded supplier in another organization must never leak its model policy"
    );
    assert_eq!(
        Some("https://scope-org-20.example/v1".to_owned()),
        snapshot.supplier_default_base_url("openai", 10, 20)
    );
    assert_eq!(
        Some("https://scope-org-21.example/v1".to_owned()),
        snapshot.supplier_default_base_url("openai", 10, 21)
    );
    assert_eq!(
        None,
        snapshot.supplier_default_base_url("openai", 10, 22),
        "a same-coded supplier in another organization must never leak its default base URL"
    );
}

#[test]
fn group_resource_prices_are_filtered_by_exact_tenant_organization_and_group() {
    let row = |tenant_id: i64, organization_id: i64, account_group_id: i64| {
        GroupResourcePriceRow {
            tenant_id,
            organization_id,
            value: GroupResourcePrice {
                account_group_id,
                resource_type: "model".to_owned(),
                catalog_key: "openai/gpt-4o".to_owned(),
                operation_code: String::new(),
                meter_code: "llm_input_token".to_owned(),
                region_code: "global".to_owned(),
                provider_code: String::new(),
                price_mode: GroupPriceMode::Multiplier,
                multiplier: DecimalValue::parse("1.100000").unwrap(),
                markup_amount: Money::usd("0.000000").unwrap(),
                unit_price_override: None,
                effective_from: Utc.timestamp_opt(1_800_000_000, 0).single().unwrap(),
                effective_to: None,
            },
        }
    };
    let snapshot = SqlPricingCatalogSnapshot::from_rows(PricingCatalogRows {
        group_resource_prices: vec![
            row(10, 20, 100),
            row(10, 21, 100),
            row(10, 20, 101),
        ],
        ..PricingCatalogRows::default()
    })
    .expect("group resource price fixtures must be valid");

    assert_eq!(1, snapshot.list_group_resource_prices(10, 20, 100).len());
    assert_eq!(1, snapshot.list_group_resource_prices(10, 21, 100).len());
    assert!(
        snapshot.list_group_resource_prices(10, 22, 100).is_empty(),
        "out-of-scope organization must not receive another organization's group price"
    );
    assert!(
        snapshot.list_group_resource_prices(10, 20, 999).is_empty(),
        "unknown group id must not borrow prices"
    );
    assert!(
        snapshot.list_group_resource_prices(0, 0, 100).is_empty(),
        "global sentinel lookup must not fall back to tenant-owned group prices"
    );
}

#[test]
fn default_billing_region_follows_declared_organization_tenant_platform_tiers() {
    let row = |tenant_id: i64, organization_id: i64, region_code: &str| {
        PricingDefaultRegionRow {
            tenant_id,
            organization_id,
            catalog_key: "openai/gpt-4o".to_owned(),
            default_region_code: region_code.to_owned(),
        }
    };
    let snapshot = SqlPricingCatalogSnapshot::from_rows(PricingCatalogRows {
        default_regions: vec![
            row(0, 0, "us"),
            row(10, 0, "cn"),
            row(20, 0, "eu"),
            row(20, 21, "jp"),
        ],
        ..PricingCatalogRows::default()
    })
    .expect("default region fixtures must be valid");

    assert_eq!(
        Some("jp".to_owned()),
        snapshot.default_billing_region(20, 21, "openai/gpt-4o"),
        "an organization-owned default region wins"
    );
    assert_eq!(
        Some("eu".to_owned()),
        snapshot.default_billing_region(20, 22, "openai/gpt-4o"),
        "an organization without its own default falls back to the tenant-global tier"
    );
    assert_eq!(
        Some("cn".to_owned()),
        snapshot.default_billing_region(10, 0, "openai/gpt-4o"),
        "a TENANT-login scope reads its tenant-global default"
    );
    assert_eq!(
        Some("us".to_owned()),
        snapshot.default_billing_region(30, 44, "openai/gpt-4o"),
        "a tenant without any configured default falls back to the platform-global tier"
    );
}

#[test]
fn refreshable_catalog_replacement_is_visible_without_invalidating_existing_readers() {
    let catalog = RefreshableSqlPricingCatalog::new(sql_snapshot_with_account(3001));
    let previous = catalog.shared_upstream_account_routes();

    catalog.replace_snapshot(sql_snapshot_with_account(3002));
    let current = catalog.shared_upstream_account_routes();

    assert!(!Arc::ptr_eq(&previous, &current));
    assert_eq!(3001, previous[0].account_id);
    assert_eq!(3002, current[0].account_id);
}

#[test]
fn refreshable_catalog_supports_concurrent_route_reads_and_snapshot_replacement() {
    const READER_COUNT: usize = 4;
    const ITERATIONS: usize = 500;

    let catalog = Arc::new(RefreshableSqlPricingCatalog::new(
        sql_snapshot_with_account(3001),
    ));
    let start = Arc::new(Barrier::new(READER_COUNT + 1));
    let readers = (0..READER_COUNT)
        .map(|_| {
            let catalog = Arc::clone(&catalog);
            let start = Arc::clone(&start);
            std::thread::spawn(move || {
                start.wait();
                for _ in 0..ITERATIONS {
                    let routes = catalog.shared_upstream_account_routes();
                    assert!(matches!(routes[0].account_id, 3001 | 3002));
                }
            })
        })
        .collect::<Vec<_>>();

    start.wait();
    for index in 0..ITERATIONS {
        let account_id = if index % 2 == 0 { 3002 } else { 3001 };
        catalog.replace_snapshot(sql_snapshot_with_account(account_id));
    }

    for reader in readers {
        reader
            .join()
            .expect("concurrent catalog reader must not panic");
    }
}

fn sql_snapshot_with_account(account_id: i64) -> SqlPricingCatalogSnapshot {
    SqlPricingCatalogSnapshot::from_rows(PricingCatalogRows {
        upstream_account_routes: vec![upstream_account_route_row(account_id)],
        ..PricingCatalogRows::default()
    })
    .expect("test catalog snapshot must be valid")
}

fn upstream_account_route_row(account_id: i64) -> UpstreamAccountRouteRow {
    UpstreamAccountRouteRow {
        tenant_id: 100001,
        organization_id: 0,
        supplier_code: "openai".to_owned(),
        account_id,
        credential_id: Some(7001),
        credential_rotation: "priority".to_owned(),
        credential_priority: 10,
        credential_weight: 100,
        contract_cost_multiplier: "0.950000".to_owned(),
        last_latency_ms: Some(125),
        account_consecutive_error_count: Some(0),
        account_code: Some(format!("openai-{account_id}")),
        region_code: "global".to_owned(),
        billing_mode: "prepay".to_owned(),
        billing_enabled: true,
        mock_enabled: false,
        circuit_breaker_policy_json: None,
        supplier_id: 5001,
        endpoint_id: Some(6001),
        endpoint_code: Some("global-primary".to_owned()),
        endpoint_priority: 10,
        endpoint_weight: 100,
        endpoint_health_status: 1,
        base_url: Some("https://api.openai.com/v1".to_owned()),
        account_default_base_url: None,
        account_protocols_json: "[]".to_owned(),
        supplier_default_base_url: None,
        supplier_protocols_json: "[]".to_owned(),
        secret_ref: Some("managed://upstream-account-credential/7001".to_owned()),
        secret_ciphertext: Some("encrypted-value".to_owned()),
        secret_key_id: Some("test-active".to_owned()),
        auth_type: Some("api_key".to_owned()),
        runtime_auth_config_json:
            r#"{"credentialTransport":"bearer","defaultHeaders":{}}"#.to_owned(),
        timeout_ms: Some(30_000),
        retry_policy_json: Some(
            r#"{"max_attempts":2,"retryable_status_codes":[429,503],"backoff_ms":25}"#
                .to_owned(),
        ),
        account_group_bindings_json:
            r#"[{"accountGroupId":10,"priority":10,"weight":100,"costMultiplierOverride":"1.020000","apiScope":["openai.chat_completions"],"capabilities":["llm"]}]"#.to_owned(),
        account_health_status: 1,
        credential_health_status: 1,
    }
}

fn model_mapping_row(binding_type: &str) -> ModelMappingRuleRow {
    ModelMappingRuleRow {
        id: 5001,
        binding_type: binding_type.to_owned(),
        binding_id: Some(3001),
        binding_code: Some("binding-code".to_owned()),
        source_model: "fast-chat".to_owned(),
        source_catalog_key: Some("openai/fast-chat".to_owned()),
        target_model: "gpt-4o-mini".to_owned(),
        target_catalog_key: Some("openai/gpt-4o-mini".to_owned()),
        target_vendor_code: Some("openai".to_owned()),
        target_provider_model: Some("gpt-4o-mini".to_owned()),
        target_provider_native_model: None,
        binding_sort_order: 10,
        item_sort_order: 20,
    }
}
