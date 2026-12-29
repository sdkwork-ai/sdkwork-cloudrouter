use axum::http::Method;
use chrono::{DateTime, NaiveDate, NaiveTime, Utc};
use sdkwork_cloudrouter_router_service::application::{
    AccountBillingMode, AuthenticatedApiKeyContext, BillingMode, BillingQuantitySource,
    BillingResultGate, Invocation, InvocationAccount, InvocationBilling, InvocationBody,
    InvocationClassificationRequest, InvocationDispatch, InvocationInterceptor, InvocationRequest,
    InvocationResource, InvocationResourceClassifier, InvocationSubject, OpenAiResourceClassifier,
    PricingFinalizationInterceptor, PricingPreflightInterceptor, PricingSettlementInterceptor,
    ResourceType,
};
use sdkwork_cloudrouter_router_service::domain::{
    AiModel, BillingMeter, DecimalValue, GatewayApiKey, ModelPrice, ModelUpstreamRoute,
    ModelVendor, ModelVendorDefinition, Money, PriceSide, PricingPlan, PricingRateCondition,
    PricingRateMetadata, PricingRateVariant, PricingSchedule, PricingWeeklyWindow,
    ProviderAuthProfile, RoutingCapability, UpstreamAccountGroup, UpstreamAccountRoute,
};
use sdkwork_cloudrouter_router_service::infrastructure::InMemoryPricingCatalog;
use sdkwork_cloudrouter_router_service::ports::GatewayUsageQuantity;
use serde_json::json;
use std::sync::Arc;

fn catalog_with_chat_prices() -> InMemoryPricingCatalog {
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_vendor(ModelVendorDefinition::new(
        "openai",
        ModelVendor::OpenAi,
        "OpenAI",
    ));
    catalog.add_model(
        AiModel::new("gpt-4o-mini", "GPT-4o mini", "openai", vec!["chat"])
            .with_catalog_key("openai/gpt-4o-mini"),
    );
    catalog.add_model(
        AiModel::new(
            "management/files",
            "OpenAI Files API",
            "openai",
            vec!["network"],
        )
        .with_catalog_key("openai/management/files"),
    );
    catalog.add_plan(PricingPlan::new(
        "standard",
        PriceSide::OfficialReference,
        DecimalValue::parse("1.000000").unwrap(),
        Money::usd("0.000000").unwrap(),
    ));
    catalog.add_upstream_account_group(UpstreamAccountGroup::new_scoped(
        10,
        10,
        20,
        "standard-group",
        "standard",
        DecimalValue::parse("1.000000").unwrap(),
    ));
    catalog
        .add_api_key(GatewayApiKey::new(100, 10, "sk-test", "hash:sk-test").with_owner(10, 20, 30));
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "openrouter",
            3001,
            "gpt-4o-mini-upstream",
        )
        .with_upstream_endpoint(
            Some("https://provider.example/openrouter"),
            Some("vault://provider/openrouter"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("openrouter", 3001)
            .with_upstream_endpoint(
                Some("https://provider.example/openrouter"),
                Some("vault://provider/openrouter"),
            )
            .with_account_group_binding(10, 100, 100),
    );
    add_price(
        &mut catalog,
        BillingMeter::LlmInputToken,
        PriceSide::OfficialReference,
        "0.150000",
    );
    add_price(
        &mut catalog,
        BillingMeter::LlmOutputToken,
        PriceSide::OfficialReference,
        "0.600000",
    );
    add_price(
        &mut catalog,
        BillingMeter::LlmInputToken,
        PriceSide::UpstreamCost,
        "0.110000",
    );
    add_price(
        &mut catalog,
        BillingMeter::LlmOutputToken,
        PriceSide::UpstreamCost,
        "0.480000",
    );
    for (meter, official, upstream) in [
        (BillingMeter::LlmReasoningToken, "0.150000", "0.110000"),
        (BillingMeter::LlmCacheReadToken, "0.150000", "0.110000"),
        (BillingMeter::EmbeddingImage, "0.150000", "0.110000"),
    ] {
        add_price(
            &mut catalog,
            meter.clone(),
            PriceSide::OfficialReference,
            official,
        );
        add_price(&mut catalog, meter, PriceSide::UpstreamCost, upstream);
    }
    catalog.add_model_upstream_route(
        ModelUpstreamRoute::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            "fallback",
            3002,
            "gpt-4o-mini-fallback",
        )
        .with_upstream_endpoint(
            Some("https://provider.example/fallback"),
            Some("vault://provider/fallback"),
        ),
    );
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("fallback", 3002)
            .with_upstream_endpoint(
                Some("https://provider.example/fallback"),
                Some("vault://provider/fallback"),
            )
            .with_account_group_binding(10, 100, 100),
    );
    add_provider_price(
        &mut catalog,
        BillingMeter::LlmInputToken,
        "fallback",
        3002,
        "0.050000",
    );
    add_provider_price(
        &mut catalog,
        BillingMeter::LlmOutputToken,
        "fallback",
        3002,
        "0.090000",
    );
    add_price(
        &mut catalog,
        BillingMeter::ApiRequest,
        PriceSide::OfficialReference,
        "0.010000",
    );
    add_price(
        &mut catalog,
        BillingMeter::ApiRequest,
        PriceSide::UpstreamCost,
        "0.008000",
    );
    add_price(
        &mut catalog,
        BillingMeter::ApiResult,
        PriceSide::OfficialReference,
        "0.020000",
    );
    add_price(
        &mut catalog,
        BillingMeter::ApiResult,
        PriceSide::UpstreamCost,
        "0.015000",
    );
    add_price_for_resource(
        &mut catalog,
        BillingMeter::ApiRequest,
        PriceSide::OfficialReference,
        "0.005000",
        "openai/management/files",
        "management/files",
    );
    add_price_for_resource(
        &mut catalog,
        BillingMeter::ApiRequest,
        PriceSide::UpstreamCost,
        "0.004000",
        "openai/management/files",
        "management/files",
    );
    catalog
}

fn add_price(
    catalog: &mut InMemoryPricingCatalog,
    meter: BillingMeter,
    side: PriceSide,
    unit_price: &str,
) {
    add_price_for_resource(
        catalog,
        meter,
        side,
        unit_price,
        "openai/gpt-4o-mini",
        "gpt-4o-mini",
    );
}

fn add_price_for_resource(
    catalog: &mut InMemoryPricingCatalog,
    meter: BillingMeter,
    side: PriceSide,
    unit_price: &str,
    catalog_key: &str,
    model: &str,
) {
    let mut price = ModelPrice::new_for_catalog_key(
        catalog_key,
        model,
        side,
        meter,
        Money::usd(unit_price).unwrap(),
    );
    if side == PriceSide::UpstreamCost {
        price = price.for_upstream_account("openrouter", 3001);
    }
    catalog.add_price(price);
}

fn add_provider_price(
    catalog: &mut InMemoryPricingCatalog,
    meter: BillingMeter,
    supplier_code: &str,
    account_id: i64,
    unit_price: &str,
) {
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            meter,
            Money::usd(unit_price).unwrap(),
        )
        .for_upstream_account(supplier_code, account_id),
    );
}

fn conditional_rate_metadata() -> PricingRateMetadata {
    PricingRateMetadata {
        record_identity: None,
        price_book_code: "models-openai-global-usd-2026-08-15".to_owned(),
        rate_hash: "sha256:conditional-input-rate".to_owned(),
        product_code: "model-inference".to_owned(),
        operation_code: "chat-completions".to_owned(),
        billability: "chargeable".to_owned(),
        charge_timing: "postpaid".to_owned(),
        calculation_mode: "per_unit".to_owned(),
        quantity_aggregation: "sum".to_owned(),
        minimum_quantity: DecimalValue::parse("10").unwrap(),
        quantity_step: Some(DecimalValue::parse("4").unwrap()),
        priority: 10,
        effective_from: Utc::now(),
        effective_to: None,
        rate_variant: PricingRateVariant::Standard,
        schedule: None,
        conditions: [
            ("tier_code", "eq", json!("priority")),
            ("quality", "eq", json!("hd")),
            ("duration_seconds", "gte", json!(10)),
            ("result_count", "eq", json!(3)),
            ("context_tokens", "gte", json!(128000)),
        ]
        .into_iter()
        .map(
            |(dimension_code, operator_code, value)| PricingRateCondition {
                dimension_code: dimension_code.to_owned(),
                operator_code: operator_code.to_owned(),
                value,
            },
        )
        .collect(),
        tiers: Vec::new(),
        formula: None,
    }
}

fn time_window_rate_metadata() -> PricingRateMetadata {
    let mut metadata = conditional_rate_metadata();
    metadata.rate_hash = "sha256:time-window-input-rate".to_owned();
    metadata.rate_variant = PricingRateVariant::TimeWindow;
    metadata.schedule = Some(PricingSchedule {
        time_zone: "Asia/Shanghai".parse().expect("valid timezone"),
        weekly_windows: vec![PricingWeeklyWindow {
            window_code: "weekday-morning".to_owned(),
            days_of_week: vec![1],
            start_time: NaiveTime::from_hms_opt(9, 0, 0).expect("start"),
            end_time: NaiveTime::from_hms_opt(12, 0, 0).expect("end"),
            end_day_offset: 0,
            holiday_only: false,
        }],
        include_dates: Vec::new(),
        exclude_dates: Vec::new(),
        holiday_dates: Vec::new(),
    });
    metadata.conditions.clear();
    metadata.minimum_quantity = DecimalValue::ONE;
    metadata.quantity_step = None;
    metadata.priority = 100;
    metadata.effective_from = DateTime::parse_from_rfc3339("2026-01-01T00:00:00Z")
        .expect("effective date")
        .with_timezone(&Utc);
    metadata
}

fn deepseek_window_metadata(
    rate_hash: &str,
    windows: Vec<PricingWeeklyWindow>,
) -> PricingRateMetadata {
    let mut metadata = time_window_rate_metadata();
    metadata.rate_hash = rate_hash.to_owned();
    metadata.schedule = Some(PricingSchedule {
        time_zone: "Asia/Shanghai".parse().expect("valid timezone"),
        weekly_windows: windows,
        include_dates: Vec::new(),
        exclude_dates: Vec::new(),
        holiday_dates: Vec::new(),
    });
    metadata
}

fn subject() -> InvocationSubject {
    InvocationSubject::from_api_key_context(AuthenticatedApiKeyContext {
        tenant_id: 100001,
        organization_id: 0,
        user_id: 30,
        api_key_id: 100,
        api_key_name_snapshot: "Test key".to_owned(),
        group_id: 10,
        group_code: "standard-group".to_owned(),
        pricing_plan_code: "standard".to_owned(),
    })
}

fn chat_invocation() -> Invocation {
    let classification = OpenAiResourceClassifier
        .classify(&InvocationClassificationRequest::new(
            Method::POST,
            "/v1/chat/completions",
        ))
        .expect("classification");
    let (mut resource, billing, routing) = classification.into_parts();
    resource.requested_model = Some("gpt-4o-mini".to_owned());
    resource.requested_model_catalog_key = Some("openai/gpt-4o-mini".to_owned());
    resource.provider_native_model = Some("gpt-4o-mini-upstream".to_owned());

    let mut invocation = Invocation::new(
        InvocationRequest::new(Method::POST, "/v1/chat/completions")
            .with_request_id("req-price")
            .with_body(InvocationBody::json(json!({
                "model": "gpt-4o-mini",
                "messages": [{"role": "user", "content": "ping"}]
            }))),
        subject(),
        resource,
        billing,
    );
    invocation.routing = routing;
    invocation.account = Some(InvocationAccount {
        supplier_code: "openrouter".to_owned(),
        account_id: 3001,
        region_code: "global".to_owned(),
        credential_id: None,
        credential_rotation: None,
        base_url: Some("https://provider.example/openrouter".to_owned()),
        secret_ref: Some("vault://provider/openrouter".to_owned()),
        auth_profile: ProviderAuthProfile::default(),
        timeout_ms: None,
        retry_policy: None,
        provider_model: Some("gpt-4o-mini-upstream".to_owned()),
        billing_mode: AccountBillingMode::Prepay,
        account_group_id: None,
        account_group_code: None,
        pricing_plan_code: None,
    });
    invocation.dispatch = InvocationDispatch::json_response(
        200,
        json!({"usage": {"prompt_tokens": 12, "completion_tokens": 8, "total_tokens": 20}}),
    );
    invocation
}

fn fallback_account() -> InvocationAccount {
    InvocationAccount {
        supplier_code: "fallback".to_owned(),
        account_id: 3002,
        region_code: "global".to_owned(),
        credential_id: None,
        credential_rotation: None,
        base_url: Some("https://provider.example/fallback".to_owned()),
        secret_ref: Some("vault://provider/fallback".to_owned()),
        auth_profile: ProviderAuthProfile::default(),
        timeout_ms: None,
        retry_policy: None,
        provider_model: Some("gpt-4o-mini-fallback".to_owned()),
        billing_mode: AccountBillingMode::Prepay,
        account_group_id: None,
        account_group_code: None,
        pricing_plan_code: None,
    }
}

#[tokio::test]
async fn pricing_preflight_quotes_token_input_and_output_prices() {
    let catalog = Arc::new(catalog_with_chat_prices());
    let mut invocation = chat_invocation();

    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing");

    let meters = invocation
        .usage
        .pricing_quotes
        .iter()
        .map(|quote| quote.meter.clone())
        .collect::<Vec<_>>();
    assert!(meters.contains(&BillingMeter::LlmInputToken));
    assert!(meters.contains(&BillingMeter::LlmOutputToken));

    let input = invocation
        .usage
        .quote_for_meter(&BillingMeter::LlmInputToken)
        .expect("input quote");
    assert_eq!("openai/gpt-4o-mini", input.catalog_key);
    assert_eq!(Some("openrouter"), input.supplier_code.as_deref());
    assert_eq!(Some(3001), input.account_id);
    assert_eq!("global", input.region_code);
    assert_eq!(
        "0.150000",
        input.official_reference_unit_price.to_fixed_string(6)
    );
    assert_eq!(
        "0.110000",
        input
            .procurement_cost_unit_price
            .as_ref()
            .expect("upstream")
            .to_fixed_string(6)
    );
    assert_eq!(
        "0.150000",
        input.customer_charge_unit_price.to_fixed_string(6)
    );
}

#[tokio::test]
async fn conditional_rate_dimensions_and_quantity_steps_drive_final_charge() {
    let mut catalog = catalog_with_chat_prices();
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::OfficialReference,
            BillingMeter::LlmInputToken,
            Money::usd("0.250000").unwrap(),
        )
        .with_rate_metadata(conditional_rate_metadata()),
    );
    let catalog = Arc::new(catalog);
    let mut invocation = chat_invocation();
    invocation.request = InvocationRequest::new(Method::POST, "/v1/chat/completions")
        .with_request_id("req-conditional-price")
        .with_body(InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "messages": [{"role": "user", "content": "ping"}],
            "service_tier": "priority",
            "quality": "hd",
            "duration_seconds": 10,
            "n": 3,
            "context_tokens": 128000
        })));

    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("conditional pricing");
    let preflight = invocation
        .usage
        .quote_for_meter(&BillingMeter::LlmInputToken)
        .expect("conditional input quote");
    assert_eq!(
        Some("sha256:conditional-input-rate"),
        preflight
            .rate_metadata
            .as_ref()
            .map(|metadata| metadata.rate_hash.as_str())
    );

    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmInputToken,
            GatewayUsageQuantity::tokens(5).unwrap(),
        ),
    );
    PricingFinalizationInterceptor::new(catalog)
        .after(&mut invocation)
        .await
        .expect("conditional final pricing");
    PricingSettlementInterceptor
        .after(&mut invocation)
        .await
        .expect("conditional settlement");

    let command = invocation.usage.settlement_commands.first().unwrap();
    assert_eq!("5", command.billable_quantity);
    assert_eq!("12.000000000000", command.rated_quantity);
    assert_eq!("0.000003000000", command.customer_charge_amount);
    let official_rate = command.official_rate.as_ref().expect("official rate");
    assert_eq!("sha256:conditional-input-rate", official_rate.rate_hash);
    assert_eq!(5, official_rate.conditions.len());
    assert_eq!("10.000000000000", official_rate.minimum_quantity);
    assert_eq!(
        Some("4.000000000000"),
        official_rate.quantity_step.as_deref()
    );
}

#[tokio::test]
async fn time_window_rate_overrides_standard_rate_only_inside_vendor_window() {
    let mut catalog = catalog_with_chat_prices();
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::OfficialReference,
            BillingMeter::LlmInputToken,
            Money::usd("0.500000").unwrap(),
        )
        .with_rate_metadata(time_window_rate_metadata()),
    );
    let catalog = Arc::new(catalog);

    let mut inside = chat_invocation();
    inside.occurred_at = DateTime::parse_from_rfc3339("2026-10-19T02:00:00Z")
        .unwrap()
        .with_timezone(&Utc);
    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut inside)
        .await
        .expect("inside-window pricing");
    let inside_quote = inside
        .usage
        .quote_for_meter(&BillingMeter::LlmInputToken)
        .expect("inside quote");
    assert_eq!(
        "0.500000",
        inside_quote.customer_charge_unit_price.to_fixed_string(6)
    );
    assert_eq!(
        Some("weekday-morning".to_owned()),
        inside_quote
            .rate_metadata
            .as_ref()
            .and_then(|metadata| metadata.matched_window_code(inside.occurred_at))
            .map(str::to_owned)
    );

    let mut outside = chat_invocation();
    outside.occurred_at = DateTime::parse_from_rfc3339("2026-10-19T05:00:00Z")
        .unwrap()
        .with_timezone(&Utc);
    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut outside)
        .await
        .expect("outside-window pricing");
    let outside_quote = outside
        .usage
        .quote_for_meter(&BillingMeter::LlmInputToken)
        .expect("outside quote");
    assert_eq!(
        "0.150000",
        outside_quote.customer_charge_unit_price.to_fixed_string(6)
    );
}

#[tokio::test]
async fn deepseek_peak_and_weekend_offpeak_windows_partition_the_week() {
    let weekday = |start: u32, end: u32, code: &str| PricingWeeklyWindow {
        window_code: code.to_owned(),
        days_of_week: vec![1, 2, 3, 4, 5],
        start_time: NaiveTime::from_hms_opt(start, 0, 0).expect("start"),
        end_time: NaiveTime::from_hms_opt(end, 0, 0).expect("end"),
        end_day_offset: 0,
        holiday_only: false,
    };
    let weekend = |code: &str| PricingWeeklyWindow {
        window_code: code.to_owned(),
        days_of_week: vec![6, 7],
        start_time: NaiveTime::from_hms_opt(0, 0, 0).expect("start"),
        end_time: NaiveTime::from_hms_opt(23, 59, 59).expect("end"),
        end_day_offset: 0,
        holiday_only: false,
    };
    let night = PricingWeeklyWindow {
        window_code: "off_peak_weekday_night".to_owned(),
        days_of_week: vec![1, 2, 3, 4, 5],
        start_time: NaiveTime::from_hms_opt(18, 0, 0).expect("start"),
        end_time: NaiveTime::from_hms_opt(0, 0, 0).expect("end"),
        end_day_offset: 1,
        holiday_only: false,
    };
    let peak = vec![
        weekday(9, 12, "peak_weekday_morning"),
        weekday(14, 18, "peak_weekday_afternoon"),
    ];
    let offpeak = vec![
        weekday(0, 9, "off_peak_weekday_morning"),
        weekday(12, 14, "off_peak_weekday_midday"),
        night,
        weekend("off_peak_weekend"),
    ];

    let mut catalog = catalog_with_chat_prices();
    for (price, metadata) in [
        (
            "0.500000",
            deepseek_window_metadata("sha256:deepseek-peak", peak),
        ),
        (
            "0.200000",
            deepseek_window_metadata("sha256:deepseek-offpeak", offpeak),
        ),
    ] {
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "openai/gpt-4o-mini",
                "gpt-4o-mini",
                PriceSide::OfficialReference,
                BillingMeter::LlmInputToken,
                Money::usd(price).unwrap(),
            )
            .with_rate_metadata(metadata),
        );
    }
    let catalog = Arc::new(catalog);

    for (timestamp, expected) in [
        ("2026-10-19T02:00:00Z", "0.500000"), // Monday 10:00 peak
        ("2026-10-19T05:00:00Z", "0.200000"), // Monday 13:00 off-peak
        ("2026-10-24T02:00:00Z", "0.200000"), // Saturday 10:00 off-peak
    ] {
        let mut invocation = chat_invocation();
        invocation.occurred_at = DateTime::parse_from_rfc3339(timestamp)
            .unwrap()
            .with_timezone(&Utc);
        PricingPreflightInterceptor::new(Arc::clone(&catalog))
            .before(&mut invocation)
            .await
            .expect("window pricing");
        let quote = invocation
            .usage
            .quote_for_meter(&BillingMeter::LlmInputToken)
            .expect("window quote");
        assert_eq!(
            expected,
            quote.customer_charge_unit_price.to_fixed_string(6),
            "timestamp {timestamp}"
        );
    }
}

#[tokio::test]
async fn deepseek_statutory_holiday_uses_offpeak_window_all_day() {
    let weekday = |start: u32, end: u32, code: &str| PricingWeeklyWindow {
        window_code: code.to_owned(),
        days_of_week: vec![1, 2, 3, 4, 5],
        start_time: NaiveTime::from_hms_opt(start, 0, 0).expect("start"),
        end_time: NaiveTime::from_hms_opt(end, 0, 0).expect("end"),
        end_day_offset: 0,
        holiday_only: false,
    };
    let holiday = NaiveDate::from_ymd_opt(2026, 10, 1).expect("holiday");
    let mut peak = deepseek_window_metadata(
        "sha256:deepseek-holiday-peak",
        vec![weekday(9, 12, "peak_weekday_morning")],
    );
    peak.schedule
        .as_mut()
        .expect("peak schedule")
        .exclude_dates
        .push(holiday);
    let mut offpeak = deepseek_window_metadata(
        "sha256:deepseek-holiday-offpeak",
        vec![PricingWeeklyWindow {
            window_code: "off_peak_holiday".to_owned(),
            days_of_week: vec![1, 2, 3, 4, 5, 6, 7],
            start_time: NaiveTime::from_hms_opt(0, 0, 0).expect("start"),
            end_time: NaiveTime::from_hms_opt(23, 59, 59).expect("end"),
            end_day_offset: 0,
            holiday_only: true,
        }],
    );
    let offpeak_schedule = offpeak.schedule.as_mut().expect("off-peak schedule");
    offpeak_schedule.holiday_dates.push(holiday);
    offpeak_schedule.exclude_dates.clear();

    let mut catalog = catalog_with_chat_prices();
    for (price, metadata) in [("0.500000", peak), ("0.200000", offpeak)] {
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "openai/gpt-4o-mini",
                "gpt-4o-mini",
                PriceSide::OfficialReference,
                BillingMeter::LlmInputToken,
                Money::usd(price).unwrap(),
            )
            .with_rate_metadata(metadata),
        );
    }
    let catalog = Arc::new(catalog);

    for (timestamp, expected) in [
        ("2026-10-19T02:00:00Z", "0.500000"), // Monday 10:00 peak
        ("2026-10-01T02:00:00Z", "0.200000"), // National Day 10:00 off-peak
    ] {
        let mut invocation = chat_invocation();
        invocation.occurred_at = DateTime::parse_from_rfc3339(timestamp)
            .unwrap()
            .with_timezone(&Utc);
        PricingPreflightInterceptor::new(Arc::clone(&catalog))
            .before(&mut invocation)
            .await
            .expect("holiday pricing");
        let quote = invocation
            .usage
            .quote_for_meter(&BillingMeter::LlmInputToken)
            .expect("holiday quote");
        assert_eq!(
            expected,
            quote.customer_charge_unit_price.to_fixed_string(6),
            "timestamp {timestamp}"
        );
    }
}

#[tokio::test]
async fn time_window_calendar_include_and_exclude_dates_override_weekday() {
    let mut metadata = deepseek_window_metadata(
        "sha256:deepseek-calendar",
        vec![PricingWeeklyWindow {
            window_code: "holiday_window".to_owned(),
            days_of_week: vec![1],
            start_time: NaiveTime::from_hms_opt(9, 0, 0).expect("start"),
            end_time: NaiveTime::from_hms_opt(12, 0, 0).expect("end"),
            end_day_offset: 0,
            holiday_only: false,
        }],
    );
    let schedule = metadata.schedule.as_mut().expect("schedule");
    // Tuesday is included as a holiday even though only Monday is weekly;
    // Monday is excluded as a make-up working day.
    schedule
        .include_dates
        .push(NaiveDate::from_ymd_opt(2026, 10, 20).expect("include date"));
    schedule
        .exclude_dates
        .push(NaiveDate::from_ymd_opt(2026, 10, 19).expect("exclude date"));

    let mut catalog = catalog_with_chat_prices();
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::OfficialReference,
            BillingMeter::LlmInputToken,
            Money::usd("0.500000").unwrap(),
        )
        .with_rate_metadata(metadata),
    );
    let catalog = Arc::new(catalog);

    for (timestamp, expected) in [
        ("2026-10-19T02:00:00Z", "0.150000"), // Monday excluded -> standard
        ("2026-10-20T02:00:00Z", "0.500000"), // Tuesday included -> holiday rate
        ("2026-10-21T02:00:00Z", "0.150000"), // ordinary Wednesday -> standard
    ] {
        let mut invocation = chat_invocation();
        invocation.occurred_at = DateTime::parse_from_rfc3339(timestamp)
            .unwrap()
            .with_timezone(&Utc);
        PricingPreflightInterceptor::new(Arc::clone(&catalog))
            .before(&mut invocation)
            .await
            .expect("calendar pricing");
        let quote = invocation
            .usage
            .quote_for_meter(&BillingMeter::LlmInputToken)
            .expect("calendar quote");
        assert_eq!(
            expected,
            quote.customer_charge_unit_price.to_fixed_string(6),
            "timestamp {timestamp}"
        );
    }
}

#[tokio::test]
async fn pricing_preflight_creates_fixed_api_request_usage_line() {
    let catalog = Arc::new(catalog_with_chat_prices());
    let mut invocation = chat_invocation();
    invocation.resource.resource_type = ResourceType::File;
    invocation.billing = InvocationBilling {
        mode: BillingMode::ApiRequest,
        meter: Some(BillingMeter::ApiRequest),
        quantity_source: BillingQuantitySource::FixedRequest,
        pricing_required: true,
        settlement_required: true,
        result_gate: BillingResultGate::Any,
    };

    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing");

    assert_eq!(1, invocation.usage.lines.len());
    assert_eq!(BillingMeter::ApiRequest, invocation.usage.lines[0].meter);
    assert_eq!("1", invocation.usage.lines[0].quantity.billable_quantity);
}

#[tokio::test]
async fn pricing_preflight_prices_api_request_resources_by_route_key_without_model() {
    let catalog = Arc::new(catalog_with_chat_prices());
    let mut invocation = chat_invocation();
    invocation.request =
        InvocationRequest::new(Method::POST, "/v1/files").with_request_id("req-files-api");
    invocation.resource.resource_type = ResourceType::File;
    invocation.resource.route_key = "openai/management/files".to_owned();
    invocation.resource.api_code = "openai.files".to_owned();
    invocation.resource.requested_model = None;
    invocation.resource.requested_model_catalog_key = None;
    invocation.resource.provider_native_model = None;
    invocation.billing = InvocationBilling {
        mode: BillingMode::ApiRequest,
        meter: Some(BillingMeter::ApiRequest),
        quantity_source: BillingQuantitySource::FixedRequest,
        pricing_required: true,
        settlement_required: true,
        result_gate: BillingResultGate::Any,
    };

    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing");

    let quote = invocation
        .usage
        .quote_for_meter(&BillingMeter::ApiRequest)
        .expect("api request quote");
    assert_eq!("openai/management/files", quote.catalog_key);
    assert_eq!("management/files", quote.requested_model);
    assert_eq!(1, invocation.usage.lines.len());
    assert_eq!(BillingMeter::ApiRequest, invocation.usage.lines[0].meter);
    assert_eq!("1", invocation.usage.lines[0].quantity.billable_quantity);
}

/// Fail-closed invariant (mirrors the openai relay preflight): a billable
/// meter whose price cannot be resolved must reject the request BEFORE any
/// upstream dispatch instead of relaying traffic that could only be recorded
/// as an unrated (zero) fact. The old behavior allowed the request through
/// and settled an unrated line, silently rendering zero in usage statistics.
#[tokio::test]
async fn pricing_preflight_fails_closed_when_no_official_price_exists() {
    let catalog = Arc::new(catalog_with_chat_prices());
    let mut invocation = chat_invocation();
    invocation.resource.resource_type = ResourceType::File;
    invocation.resource.route_key = "openai/management/unpriced".to_owned();
    invocation.resource.api_code = "openai.unpriced".to_owned();
    invocation.resource.requested_model = None;
    invocation.resource.requested_model_catalog_key = None;
    invocation.billing = InvocationBilling::api_request(BillingMeter::ApiRequest);

    let error = PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect_err("an unpriced billable meter must fail the request closed");

    assert!(
        error
            .message
            .contains("pricing is not fully resolved for meter api_request"),
        "unexpected preflight error: {error:?}"
    );
    assert!(
        error
            .message
            .contains("refusing to dispatch billable traffic"),
        "unexpected preflight error: {error:?}"
    );
}

#[tokio::test]
async fn pricing_preflight_uses_route_key_for_model_ignored_api_resources_even_with_body_model() {
    let catalog = Arc::new(catalog_with_chat_prices());
    let mut invocation = chat_invocation();
    invocation.request = InvocationRequest::new(Method::POST, "/v1/files")
        .with_request_id("req-files-api")
        .with_body(InvocationBody::json(json!({
            "model": "gpt-4o-mini",
            "purpose": "assistants"
        })));
    invocation.resource.resource_type = ResourceType::File;
    invocation.resource.route_key = "openai/management/files".to_owned();
    invocation.resource.api_code = "openai.files".to_owned();
    invocation.resource.model_requirement =
        sdkwork_cloudrouter_router_service::domain::AiRouteModelRequirement::Ignored;
    invocation.resource.requested_model = Some("gpt-4o-mini".to_owned());
    invocation.resource.requested_model_catalog_key = None;
    invocation.resource.provider_native_model = None;
    invocation.billing = InvocationBilling {
        mode: BillingMode::ApiRequest,
        meter: Some(BillingMeter::ApiRequest),
        quantity_source: BillingQuantitySource::FixedRequest,
        pricing_required: true,
        settlement_required: true,
        result_gate: BillingResultGate::Any,
    };

    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing");

    let quote = invocation
        .usage
        .quote_for_meter(&BillingMeter::ApiRequest)
        .expect("api request quote");
    assert_eq!("openai/management/files", quote.catalog_key);
    assert_eq!("management/files", quote.requested_model);
}

#[tokio::test]
async fn pricing_preflight_skips_free_calls() {
    let catalog = Arc::new(catalog_with_chat_prices());
    let mut invocation = Invocation::new(
        InvocationRequest::new(Method::GET, "/health").with_request_id("req-free"),
        InvocationSubject::anonymous_free(10, 20),
        InvocationResource::free_endpoint(
            "internal/health",
            "internal.health",
            RoutingCapability::Network,
        ),
        InvocationBilling::free(),
    );

    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing");

    assert!(invocation.usage.pricing_quotes.is_empty());
    assert!(invocation.usage.lines.is_empty());
}

#[tokio::test]
async fn settlement_produces_usage_commands_for_each_usage_line() {
    let catalog = Arc::new(catalog_with_chat_prices());
    let mut invocation = chat_invocation();
    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing");
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmInputToken,
            GatewayUsageQuantity::tokens(12).unwrap(),
        ),
    );
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmOutputToken,
            GatewayUsageQuantity::tokens(8).unwrap(),
        ),
    );

    PricingFinalizationInterceptor::new(Arc::clone(&catalog))
        .after(&mut invocation)
        .await
        .expect("final pricing");

    PricingSettlementInterceptor
        .after(&mut invocation)
        .await
        .expect("settlement");

    assert_eq!(2, invocation.usage.settlement_commands.len());
    let input = &invocation.usage.settlement_commands[0];
    assert_eq!("req-price", input.request_id);
    assert_eq!("openai/gpt-4o-mini", input.catalog_key);
    assert_eq!("openrouter", input.supplier_code);
    assert_eq!(3001, input.account_id);
    assert_eq!("llm_input_token", input.billing_meter_code);
    assert_eq!("12", input.billable_quantity);
    assert_eq!(12, input.prompt_tokens);
    assert_eq!(0, input.completion_tokens);
    assert_eq!(1, input.request_count);
    assert_eq!("0.150000000000", input.base_input_unit_price);
    assert_eq!("0.000001800000", input.customer_charge_amount);

    let output = &invocation.usage.settlement_commands[1];
    assert_eq!("llm_output_token", output.billing_meter_code);
    assert_eq!("8", output.billable_quantity);
    assert_eq!(0, output.prompt_tokens);
    assert_eq!(8, output.completion_tokens);
    assert_eq!(0, output.request_count);
    assert_eq!("0.600000000000", output.base_output_unit_price);
    assert_eq!("0.000004800000", output.customer_charge_amount);
    // USD → Token Bank with the default 70 points/USD: the two fiat amounts
    // convert to 126 + 336 = 462 micro-points. The per-fact allocation uses a
    // cumulative ceiling, so the sum is exactly the conversion of the total,
    // not the sum of two independently ceiled values.
    assert_eq!(Some(126), input.debit_points);
    assert_eq!(Some(336), output.debit_points);
    assert_eq!(
        462,
        input.debit_points.unwrap() + output.debit_points.unwrap()
    );
}

/// A waived charge returns the reservation untouched, so no Token Bank
/// balance is debited. The persisted usage facts must therefore carry zero
/// `debit_points`; publishing the priced amount made `/admin/record` claim a
/// debit the wallet never took.
#[tokio::test]
async fn settlement_records_zero_token_bank_points_for_a_waived_charge() {
    let catalog = Arc::new(catalog_with_chat_prices());
    let mut invocation = chat_invocation();
    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing");
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmInputToken,
            GatewayUsageQuantity::tokens(12).unwrap(),
        ),
    );
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmOutputToken,
            GatewayUsageQuantity::tokens(8).unwrap(),
        ),
    );

    PricingFinalizationInterceptor::new(Arc::clone(&catalog))
        .after(&mut invocation)
        .await
        .expect("final pricing");
    // What usage extraction does when the provider answered 2xx without a
    // billable result.
    invocation.charging.waived = Some("result_gate_unsatisfied".to_owned());

    PricingSettlementInterceptor
        .after(&mut invocation)
        .await
        .expect("settlement");

    assert_eq!(2, invocation.usage.settlement_commands.len());
    for command in &invocation.usage.settlement_commands {
        assert_eq!(
            Some(0),
            command.debit_points,
            "a waived charge must record zero Token Bank points for meter {}",
            command.billing_meter_code
        );
        assert_eq!(
            "0.000000000000", command.customer_charge_amount,
            "a waived charge must record zero customer charge for meter {}",
            command.billing_meter_code
        );
        assert_eq!(
            "rated", command.decision_status,
            "waiving must not change the priced decision of the usage fact"
        );
    }
}

#[tokio::test]
async fn settlement_assigns_unique_usage_types_to_same_request_usage_lines() {
    let catalog = Arc::new(catalog_with_chat_prices());
    let mut invocation = chat_invocation();
    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing");
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmInputToken,
            GatewayUsageQuantity::tokens(12).unwrap(),
        ),
    );
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmReasoningToken,
            GatewayUsageQuantity::tokens(3).unwrap(),
        ),
    );
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmCacheReadToken,
            GatewayUsageQuantity::tokens(2).unwrap(),
        ),
    );
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmOutputToken,
            GatewayUsageQuantity::tokens(8).unwrap(),
        ),
    );

    PricingFinalizationInterceptor::new(Arc::clone(&catalog))
        .after(&mut invocation)
        .await
        .expect("final pricing");

    PricingSettlementInterceptor
        .after(&mut invocation)
        .await
        .expect("settlement");

    let commands = &invocation.usage.settlement_commands;
    assert_eq!(4, commands.len());
    assert_eq!(
        vec![
            "llm_input_token",
            "llm_reasoning_token",
            "llm_cache_read_token",
            "llm_output_token",
        ],
        commands
            .iter()
            .map(|command| command.billing_meter_code.as_str())
            .collect::<Vec<_>>()
    );
    assert_eq!(
        vec![1, 3_020_001, 3, 2],
        commands
            .iter()
            .map(|command| command.usage_type)
            .collect::<Vec<_>>()
    );
    assert_eq!(
        vec![12, 3, 0, 0],
        commands
            .iter()
            .map(|command| command.prompt_tokens)
            .collect::<Vec<_>>()
    );
    assert_eq!(
        vec![0, 0, 2, 0],
        commands
            .iter()
            .map(|command| command.cached_tokens)
            .collect::<Vec<_>>()
    );
    assert_eq!(
        vec![0, 0, 0, 8],
        commands
            .iter()
            .map(|command| command.completion_tokens)
            .collect::<Vec<_>>()
    );
    assert_eq!(
        vec![12, 3, 2, 8],
        commands
            .iter()
            .map(|command| command.total_tokens)
            .collect::<Vec<_>>()
    );
    assert_eq!(
        25,
        commands
            .iter()
            .map(|command| command.total_tokens)
            .sum::<i64>()
    );
    assert_eq!(
        1,
        commands
            .iter()
            .map(|command| command.request_count)
            .sum::<i64>(),
        "one invocation must contribute one request to aggregate analytics"
    );
    let mut unique_usage_types = commands
        .iter()
        .map(|command| command.usage_type)
        .collect::<Vec<_>>();
    unique_usage_types.sort_unstable();
    unique_usage_types.dedup();
    assert_eq!(commands.len(), unique_usage_types.len());
}

#[tokio::test]
async fn settlement_charges_embedding_images_per_image_without_token_projection() {
    let catalog = Arc::new(catalog_with_chat_prices());
    let mut invocation = chat_invocation();
    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing");
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::EmbeddingImage,
            GatewayUsageQuantity::images(2).unwrap(),
        ),
    );

    PricingFinalizationInterceptor::new(Arc::clone(&catalog))
        .after(&mut invocation)
        .await
        .expect("final pricing");

    PricingSettlementInterceptor
        .after(&mut invocation)
        .await
        .expect("settlement");

    let command = invocation.usage.settlement_commands.first().unwrap();
    assert_eq!("embedding_image", command.billing_meter_code);
    assert_eq!(2, command.image_count);
    assert_eq!(0, command.prompt_tokens);
    assert_eq!(0, command.completion_tokens);
    assert_eq!(0, command.total_tokens);
    assert_eq!(1, command.request_count);
    assert_eq!("0.300000000000", command.customer_charge_amount);
}

#[tokio::test]
async fn pricing_after_requotes_usage_lines_for_final_failover_account() {
    let catalog = Arc::new(catalog_with_chat_prices());
    let mut invocation = chat_invocation();
    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing");
    invocation.account = Some(fallback_account());
    invocation.resource.provider_native_model = Some("gpt-4o-mini-fallback".to_owned());
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmInputToken,
            GatewayUsageQuantity::tokens(12).unwrap(),
        ),
    );
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmOutputToken,
            GatewayUsageQuantity::tokens(8).unwrap(),
        ),
    );

    PricingFinalizationInterceptor::new(catalog)
        .after(&mut invocation)
        .await
        .expect("final pricing");
    PricingSettlementInterceptor
        .after(&mut invocation)
        .await
        .expect("settlement");

    let input = &invocation.usage.settlement_commands[0];
    assert_eq!("fallback", input.supplier_code);
    assert_eq!(3002, input.account_id);
    assert!(input
        .pricing_snapshot
        .contains("\"procurementCostUnitPrice\":\"0.050000\""));

    let output = &invocation.usage.settlement_commands[1];
    assert_eq!("fallback", output.supplier_code);
    assert_eq!(3002, output.account_id);
    assert!(output
        .pricing_snapshot
        .contains("\"procurementCostUnitPrice\":\"0.090000\""));
}

#[tokio::test]
async fn finalization_rates_adapter_usage_through_price_service() {
    let mut invocation = chat_invocation();
    invocation.billing = InvocationBilling {
        mode: BillingMode::ExternalUsageLine,
        meter: None,
        quantity_source: BillingQuantitySource::AdapterUsageLines,
        pricing_required: true,
        settlement_required: true,
        result_gate: BillingResultGate::Any,
    };
    let mut catalog = catalog_with_chat_prices();
    // AdapterUsageLines billing requires complete pricing for ApiResult AND
    // ApiItem meters (fail-closed preflight), so the catalog must carry an
    // ApiItem rate for the preflight to pass.
    catalog.add_price(ModelPrice::new_for_catalog_key(
        "openai/gpt-4o-mini",
        "gpt-4o-mini",
        PriceSide::OfficialReference,
        BillingMeter::ApiItem,
        Money::usd("0.002000").unwrap(),
    ));
    catalog.add_price(
        ModelPrice::new_for_catalog_key(
            "openai/gpt-4o-mini",
            "gpt-4o-mini",
            PriceSide::UpstreamCost,
            BillingMeter::ApiItem,
            Money::usd("0.001500").unwrap(),
        )
        .for_upstream_account("openrouter", 3001),
    );
    let catalog = Arc::new(catalog);
    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing");
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::ApiResult,
            GatewayUsageQuantity::results(3).unwrap(),
        ),
    );

    PricingFinalizationInterceptor::new(Arc::clone(&catalog))
        .after(&mut invocation)
        .await
        .expect("final pricing");

    PricingSettlementInterceptor
        .after(&mut invocation)
        .await
        .expect("settlement");

    let command = invocation.usage.settlement_commands.first().unwrap();
    assert_eq!("api_result", command.billing_meter_code);
    assert_eq!("3", command.billable_quantity);
    assert_eq!(3, command.result_count);
    assert_eq!("0.020000000000", command.base_input_unit_price);
    assert_eq!("0.060000000000", command.customer_charge_amount);
    assert!(command
        .pricing_snapshot
        .contains("\"strategy\":\"unit_quantity\""));
}

/// A mainland-China deployment shape: the model advertises official prices in
/// both `cn` (CNY) and `global` (USD) and declares **no** model upstream
/// routes — routing is carried by upstream account routes, so any predicate
/// relying on `list_model_upstream_routes` is dead code. The billing region
/// must be driven by the price geography, not by routes.
fn catalog_with_deepseek_dual_region_chat_prices() -> InMemoryPricingCatalog {
    let mut catalog = InMemoryPricingCatalog::default();
    catalog.add_vendor(ModelVendorDefinition::new(
        "deepseek",
        sdkwork_cloudrouter_router_service::domain::ModelVendor::Unknown,
        "DeepSeek",
    ));
    catalog.add_model(
        AiModel::new("deepseek-chat", "DeepSeek Chat", "deepseek", vec!["chat"])
            .with_catalog_key("deepseek/deepseek-chat"),
    );
    catalog.add_plan(PricingPlan::new(
        "standard",
        PriceSide::OfficialReference,
        DecimalValue::parse("1.000000").unwrap(),
        Money::usd("0.000000").unwrap(),
    ));
    catalog.add_upstream_account_group(UpstreamAccountGroup::new_scoped(
        10,
        10,
        20,
        "standard-group",
        "standard",
        DecimalValue::parse("1.000000").unwrap(),
    ));
    catalog
        .add_api_key(GatewayApiKey::new(100, 10, "sk-test", "hash:sk-test").with_owner(10, 20, 30));
    // 刻意不添加任何模型上游路由：模型路由已废弃（恒空），计费 region
    // 判定不得依赖它。
    catalog.add_upstream_account_route(
        UpstreamAccountRoute::new("deepseek_official", 3001)
            .with_account_group_binding(10, 100, 100),
    );
    for meter in [BillingMeter::LlmInputToken, BillingMeter::LlmOutputToken] {
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "deepseek/deepseek-chat",
                "deepseek-chat",
                PriceSide::OfficialReference,
                meter.clone(),
                Money::cny("0.020000").unwrap(),
            )
            .with_region_code("cn"),
        );
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "deepseek/deepseek-chat",
                "deepseek-chat",
                PriceSide::OfficialReference,
                meter.clone(),
                Money::usd("0.030000").unwrap(),
            )
            .with_region_code("global"),
        );
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "deepseek/deepseek-chat",
                "deepseek-chat",
                PriceSide::UpstreamCost,
                meter.clone(),
                Money::cny("0.014000").unwrap(),
            )
            .with_region_code("cn")
            .for_upstream_account("deepseek_official", 3001),
        );
        catalog.add_price(
            ModelPrice::new_for_catalog_key(
                "deepseek/deepseek-chat",
                "deepseek-chat",
                PriceSide::UpstreamCost,
                meter,
                Money::usd("0.021000").unwrap(),
            )
            .with_region_code("global")
            .for_upstream_account("deepseek_official", 3001),
        );
    }
    catalog
}

fn deepseek_chat_invocation() -> Invocation {
    let classification = OpenAiResourceClassifier
        .classify(&InvocationClassificationRequest::new(
            Method::POST,
            "/v1/chat/completions",
        ))
        .expect("classification");
    let (mut resource, billing, routing) = classification.into_parts();
    resource.requested_model = Some("deepseek-chat".to_owned());
    resource.requested_model_catalog_key = Some("deepseek/deepseek-chat".to_owned());
    resource.provider_native_model = Some("deepseek-chat-upstream".to_owned());

    let mut invocation = Invocation::new(
        InvocationRequest::new(Method::POST, "/v1/chat/completions")
            .with_request_id("req-deepseek-cn")
            .with_body(InvocationBody::json(json!({
                "model": "deepseek-chat",
                "messages": [{"role": "user", "content": "ping"}]
            }))),
        subject(),
        resource,
        billing,
    );
    invocation.routing = routing;
    invocation.account = Some(InvocationAccount {
        supplier_code: "deepseek_official".to_owned(),
        account_id: 3001,
        // 账号未固定任何 region：正是触发 cn 偏好兜底的场景。
        region_code: "global".to_owned(),
        credential_id: None,
        credential_rotation: None,
        base_url: Some("https://provider.example/deepseek".to_owned()),
        secret_ref: Some("vault://provider/deepseek".to_owned()),
        auth_profile: ProviderAuthProfile::default(),
        timeout_ms: None,
        retry_policy: None,
        provider_model: Some("deepseek-chat-upstream".to_owned()),
        billing_mode: AccountBillingMode::Prepay,
        account_group_id: None,
        account_group_code: None,
        pricing_plan_code: None,
    });
    invocation.dispatch = InvocationDispatch::json_response(
        200,
        json!({"usage": {"prompt_tokens": 12, "completion_tokens": 8, "total_tokens": 20}}),
    );
    invocation
}

/// When an account pins no billing region, a model that rates in both `cn`
/// and `global` must bill the China region — even though the model declares
/// zero upstream routes. The old predicate excluded `global` from the region
/// count, so this shape looked single-region and fell back to the `global`
/// USD price; the account then silently paid the wrong price.
#[tokio::test]
async fn deepseek_multi_region_prices_prefer_cn_when_no_region_is_pinned() {
    let catalog = Arc::new(catalog_with_deepseek_dual_region_chat_prices());
    let mut invocation = deepseek_chat_invocation();

    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing");

    let input = invocation
        .usage
        .quote_for_meter(&BillingMeter::LlmInputToken)
        .expect("input quote");
    assert_eq!("deepseek/deepseek-chat", input.catalog_key);
    assert_eq!("cn", input.region_code);
    assert_eq!("CNY", input.official_reference_unit_price.currency);
    assert_eq!(
        "0.020000",
        input.official_reference_unit_price.to_fixed_string(6)
    );
    assert_eq!(
        "0.020000",
        input.customer_charge_unit_price.to_fixed_string(6)
    );
}

/// Regression (invocation-pipeline billing): the settlement command must be
/// stamped with the region that actually priced the request — the resolved
/// official reference region (`cn` after the default-billing-region fallback),
/// NOT the raw account routing region (`global`). The usage recorder resolves
/// the persisted official rate with `rate.region_code = command.region_code`,
/// so a `global` stamp on a cn-priced fact fails identity validation, the
/// retrying recorder swallows the error, all four billing tables stay empty,
/// and the console usage statistics silently render zero while the provider
/// tokens were already consumed. (The openai relay path was fixed in
/// 9b4140d2; this covers the InvocationPipeline path.)
#[tokio::test]
async fn settlement_stamps_the_priced_region_not_the_routing_region() {
    let catalog = Arc::new(catalog_with_deepseek_dual_region_chat_prices());
    let mut invocation = deepseek_chat_invocation();

    PricingPreflightInterceptor::new(Arc::clone(&catalog))
        .before(&mut invocation)
        .await
        .expect("pricing preflight");

    // Simulate usage extraction (Composite chat billing): one input line and
    // one output line measured from the provider response.
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmInputToken,
            GatewayUsageQuantity::tokens(12).unwrap(),
        ),
    );
    invocation.usage.add_line(
        sdkwork_cloudrouter_router_service::application::InvocationUsageLine::new(
            BillingMeter::LlmOutputToken,
            GatewayUsageQuantity::tokens(8).unwrap(),
        ),
    );

    PricingFinalizationInterceptor::new(Arc::clone(&catalog))
        .after(&mut invocation)
        .await
        .expect("pricing finalization");
    PricingSettlementInterceptor
        .after(&mut invocation)
        .await
        .expect("settlement");

    assert!(
        !invocation.usage.settlement_commands.is_empty(),
        "rated usage lines must produce settlement commands"
    );
    for command in &invocation.usage.settlement_commands {
        assert_eq!(
            "cn", command.region_code,
            "usage facts must carry the priced region, not the account routing region"
        );
        assert_eq!(
            "CNY", command.currency,
            "the fact currency must match the priced cn book, not the global USD book"
        );
    }
}
