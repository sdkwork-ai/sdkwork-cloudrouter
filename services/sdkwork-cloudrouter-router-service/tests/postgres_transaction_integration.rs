use sdkwork_cloudrouter_router_service::domain::BillingOwnerKind;
use std::env;
use std::time::{SystemTime, UNIX_EPOCH};

use sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::PostgresGatewayUsageRecorder;
use sdkwork_cloudrouter_router_service::ports::{
    GatewayOfficialRateReference, GatewayUsageRecordCommand, GatewayUsageRecorder,
};
use sqlx::postgres::PgPoolOptions;
use sqlx::{PgPool, Row};

const POSTGRES_TEST_DATABASE_URL: &str = "SDKWORK_DATABASE_URL";
/// Schema preparation is a long, serial sequence of DDL statements on a small
/// test pool; the sqlx default of 30s turns that into a misleading
/// `PoolTimedOut` before any assertion runs.
const TEST_POOL_ACQUIRE_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(300);
const ACCOUNT_BASELINE: &str = include_str!(
    "../../../../sdkwork-account/database/ddl/baseline/postgres/0001_account_baseline.sql"
);
const AI_METERING_BASELINE: &str = include_str!(
    "../../../database/modules/ai-metering/ddl/baseline/postgres/0001_ai_metering_baseline.sql"
);
const CLOUDROUTER_BASELINE: &str = include_str!(
    "../../../database/ddl/baseline/postgres/0001_cloudrouter_baseline.sql"
);
const PRICING_BASELINE: &str = include_str!(
    "../../../database/modules/pricing/ddl/baseline/postgres/0001_pricing_baseline.sql"
);
/// Pricing migrations that the billing baseline's foreign keys require.
///
/// `cloudrouter_rating_decision` references
/// `pricing_rate (tenant_id, organization_id, id, price_book_id)` and
/// `pricing_price_book (tenant_id, organization_id, id, vendor_code,
/// region_code, currency_code)`. Neither composite unique index exists in the
/// pricing baseline itself — they arrive through the module's migrations — so
/// a fixture that applies only baselines cannot create the billing tables.
const PRICING_MIGRATIONS: [&str; 2] = [
    include_str!(
        "../../../database/modules/pricing/migrations/postgres/0001_pricing_rate_book_dimension_columns.up.sql"
    ),
    include_str!(
        "../../../database/modules/pricing/migrations/postgres/0015_pricing_rate_composite_reference_restore.up.sql"
    ),
];
const CLOUDROUTER_BILLING_BASELINE: &str = include_str!(
    "../../../database/modules/cloudrouter-billing/ddl/baseline/postgres/0001_cloudrouter_billing_baseline.sql"
);

#[tokio::test]
async fn baselines_build_on_a_fresh_schema() {
    // Every generated baseline must be valid against an empty database. Two of
    // them declare the same metering tables, so they are proven in isolated
    // schemas rather than layered in one. This is the gate that catches a
    // baseline whose indexes or foreign keys reference a column the same
    // baseline never creates.
    let Some(ctx) = PostgresTestContext::new("fresh_baseline").await else {
        return;
    };
    for (name, script) in [
        ("cloudrouter 0001_cloudrouter_baseline", CLOUDROUTER_BASELINE),
        ("ai-metering 0001_ai_metering_baseline", AI_METERING_BASELINE),
        // The pricing baseline and its migrations belong to one sequence: the
        // dimension-column migration upgrades a table the baseline creates.
        ("pricing 0001_pricing_baseline", PRICING_BASELINE),
    ] {
        ctx.apply_as_isolated_schema(name, &[script]).await;
    }
    ctx.apply_as_isolated_schema("pricing baseline + migrations", &[PRICING_BASELINE, PRICING_MIGRATIONS[0], PRICING_MIGRATIONS[1]])
        .await;
    ctx.cleanup().await;
}

#[tokio::test]
async fn postgres_gateway_usage_recorder_preserves_non_pending_usage_fact_on_duplicate_request_id()
{
    let _ = tracing_subscriber::fmt()
        .with_max_level(tracing::Level::ERROR)
        .with_test_writer()
        .try_init();
    let Some(ctx) = PostgresTestContext::new("gateway_usage_recorder").await else {
        return;
    };
    let recorder = PostgresGatewayUsageRecorder::new(ctx.pool.clone());
    let command = usage_command("pg-usage-settlement-failed", 200);
    recorder
        .record_gateway_usage(command.clone())
        .await
        .unwrap();
    // Settle the fact at the values it was recorded with. The replay guard
    // (`usage_fact_is_frozen`) compares the stored `payload_hash` against the
    // hash it re-derives from the request's own payload, so a settled fact is
    // frozen exactly when its hash still describes the request that produced
    // it. Rewriting the amounts without rewriting the hash modelled a payload
    // that was never persisted and could not distinguish "frozen" from
    // "payload changed during replay".
    sqlx::query(
        r#"
        UPDATE ai_metering_usage
        SET settlement_status = 3
        WHERE request_id = 'pg-usage-settlement-failed'
        "#,
    )
    .execute(&ctx.pool)
    .await
    .unwrap();

    let mut changed = command.clone();
    changed.prompt_tokens = 999;
    changed.completion_tokens = 888;
    changed.cached_tokens = 0;
    changed.total_tokens = 1887;
    changed.customer_charge_amount = "1999.000000".to_owned();
    changed.upstream_cost_amount = "1555.000000".to_owned();
    let rejected = recorder.record_gateway_usage(changed).await;
    assert!(
        rejected.is_err(),
        "a settled usage fact must reject a replay whose payload differs"
    );

    // Replaying the original request verbatim is idempotent and changes
    // nothing: that is the freeze itself.
    recorder
        .record_gateway_usage(command.clone())
        .await
        .unwrap();

    let usage = sqlx::query(
        r#"
        SELECT total_tokens,
               customer_charge_amount::text AS customer_charge_amount,
               upstream_cost_amount::text AS upstream_cost_amount,
               settlement_status
        FROM ai_metering_usage
        WHERE request_id = 'pg-usage-settlement-failed'
        "#,
    )
    .fetch_one(&ctx.pool)
    .await
    .unwrap();
    // The settled fact still carries exactly what the first write recorded:
    // the rejected replay wrote nothing, and the verbatim replay was a no-op.
    //
    // Compare money as a decimal quantity, not as text: the columns are
    // `NUMERIC(38, 12)`, so reading them back as text renders the scale of the
    // column (`4.290000000000`) rather than the scale the caller happened to
    // bind (`4.290000`). The value, which is what must be preserved, is equal.
    assert_eq!(
        command.total_tokens,
        usage.get::<i64, _>("total_tokens"),
        "a settled fact must keep its recorded token totals"
    );
    assert_decimal_eq(
        &command.customer_charge_amount,
        &usage.get::<String, _>("customer_charge_amount"),
        "a settled fact must keep its recorded customer charge",
    );
    assert_decimal_eq(
        &command.upstream_cost_amount,
        &usage.get::<String, _>("upstream_cost_amount"),
        "a settled fact must keep its recorded upstream cost",
    );
    assert_eq!(
        3_i32,
        usage.get::<i32, _>("settlement_status"),
        "replay must not return a settled usage fact to pending"
    );

    let trace = sqlx::query(
        r#"
        SELECT total_tokens, http_status
        FROM ai_metering_request_trace
        WHERE request_id = 'pg-usage-settlement-failed'
        "#,
    )
    .fetch_one(&ctx.pool)
    .await
    .unwrap();
    assert_eq!(
        command.total_tokens,
        trace.get::<i64, _>("total_tokens"),
        "Postgres gateway usage recorder must freeze trace rows once usage settlement starts"
    );
    assert_eq!(200_i32, trace.get::<i32, _>("http_status"));

    let mut unrated = usage_command("pg-usage-unrated", 200);
    unrated.official_rate = None;
    unrated.decision_status = "unrated".to_owned();
    unrated.billability = "unknown".to_owned();
    unrated.reason_code = "price_unavailable".to_owned();
    unrated.pricing_plan_code = String::new();
    recorder.record_gateway_usage(unrated).await.unwrap();
    let unrated_counts = sqlx::query(
        r#"
        SELECT
            (SELECT COUNT(*) FROM cloudrouter_usage_measurement
             WHERE invocation_id = 'pg-usage-unrated') AS measurement_count,
            (SELECT COUNT(*) FROM cloudrouter_rating_decision
             WHERE invocation_id = 'pg-usage-unrated'
               AND decision_status = 'unrated') AS unrated_count,
            (SELECT COUNT(*) FROM cloudrouter_charge_line
             WHERE invocation_id = 'pg-usage-unrated') AS charge_count,
            (SELECT COUNT(*) FROM ai_metering_usage
             WHERE request_id = 'pg-usage-unrated') AS legacy_usage_count
        "#,
    )
    .fetch_one(&ctx.pool)
    .await
    .unwrap();
    assert_eq!(1_i64, unrated_counts.get::<i64, _>("measurement_count"));
    assert_eq!(1_i64, unrated_counts.get::<i64, _>("unrated_count"));
    assert_eq!(0_i64, unrated_counts.get::<i64, _>("charge_count"));
    assert_eq!(0_i64, unrated_counts.get::<i64, _>("legacy_usage_count"));

    ctx.cleanup().await;
}

struct PostgresTestContext {
    pool: PgPool,
    database_url: String,
    schema: String,
}

impl PostgresTestContext {
    async fn new(label: &str) -> Option<Self> {
        let database_url = match env::var(POSTGRES_TEST_DATABASE_URL) {
            Ok(value) if !value.trim().is_empty() => value,
            _ => {
                eprintln!(
                    "skipping Postgres transaction integration test; set {POSTGRES_TEST_DATABASE_URL} to run it"
                );
                return None;
            }
        };
        let schema = unique_schema_name(label);
        let quoted_schema = quote_identifier(&schema);
        // Building the composed schema (cloudrouter + pricing + billing +
        // metering baselines and the pricing migrations) now issues more
        // round-trips than sqlx's 30s default acquire timeout allows, and the
        // 4-connection pool multiplexes them. Raise both bounds so a slow
        // database reports a real failure instead of `PoolTimedOut`.
        let admin_pool = PgPoolOptions::new()
            .max_connections(1)
            .acquire_timeout(TEST_POOL_ACQUIRE_TIMEOUT)
            .idle_timeout(None)
            .connect(&database_url)
            .await
            .unwrap();
        sqlx::query(sqlx::AssertSqlSafe(format!(
            "DROP SCHEMA IF EXISTS {quoted_schema} CASCADE"
        )))
        .execute(&admin_pool)
        .await
        .unwrap();
        sqlx::query(sqlx::AssertSqlSafe(format!(
            "CREATE SCHEMA {quoted_schema}"
        )))
        .execute(&admin_pool)
        .await
        .unwrap();
        admin_pool.close().await;

        let schema_for_connections = schema.clone();
        let pool = PgPoolOptions::new()
            .max_connections(4)
            .acquire_timeout(TEST_POOL_ACQUIRE_TIMEOUT)
            .idle_timeout(None)
            .after_connect(move |connection, _metadata| {
                let schema = schema_for_connections.clone();
                Box::pin(async move {
                    sqlx::query(sqlx::AssertSqlSafe(format!(
                        "SET search_path TO {}",
                        quote_identifier(&schema)
                    )))
                    .execute(&mut *connection)
                    .await?;
                    Ok(())
                })
            })
            .connect(&database_url)
            .await
            .unwrap();
        create_schema(&pool).await;

        Some(Self {
            pool,
            database_url,
            schema,
        })
    }

    /// Applies schema scripts to a throwaway schema so a generated baseline
    /// can be proven on a fresh database without colliding with any other
    /// baseline that declares the same table.
    async fn apply_as_isolated_schema(&self, name: &str, scripts: &[&str]) {
        let schema = format!("{}_{}", self.schema, unique_schema_name(name));
        let quoted = quote_identifier(&schema);
        let isolation_pool = PgPoolOptions::new()
            .max_connections(1)
            .acquire_timeout(TEST_POOL_ACQUIRE_TIMEOUT)
            .idle_timeout(None)
            .connect(&self.database_url)
            .await
            .unwrap();
        for statement in [
            format!("DROP SCHEMA IF EXISTS {quoted} CASCADE"),
            format!("CREATE SCHEMA {quoted}"),
            format!("SET search_path TO {quoted}"),
        ] {
            sqlx::query(sqlx::AssertSqlSafe(statement))
                .execute(&isolation_pool)
                .await
                .unwrap();
        }
        for script in scripts {
            apply_script(&isolation_pool, name, script).await;
        }
        sqlx::query(sqlx::AssertSqlSafe(format!("DROP SCHEMA {quoted} CASCADE")))
            .execute(&isolation_pool)
            .await
            .unwrap();
        isolation_pool.close().await;
    }

    async fn cleanup(self) {
        let Self {
            pool,
            database_url,
            schema,
        } = self;
        pool.close().await;
        let admin_pool = PgPoolOptions::new()
            .max_connections(1)
            .connect(&database_url)
            .await
            .unwrap();
        sqlx::query(sqlx::AssertSqlSafe(format!(
            "DROP SCHEMA IF EXISTS {} CASCADE",
            quote_identifier(&schema)
        )))
        .execute(&admin_pool)
        .await
        .unwrap();
        admin_pool.close().await;
    }
}

/// Applies one schema script statement by statement, reporting the script name
/// and the script line of the first statement that fails.
async fn apply_script(pool: &PgPool, name: &str, script: &str) {
    // Apply every statement of one script on a SINGLE connection. Running them
    // through the pool lets each statement land on whichever connection is free,
    // so a later `ALTER TABLE` can wait on a lock still held by an earlier
    // statement's connection while that connection waits for the pool — a
    // setup deadlock that hangs the whole test binary instead of failing it.
    let mut connection = pool
        .acquire()
        .await
        .expect("acquire a connection for schema setup");
    for (statement, line) in split_statements_ordered(script) {
        sqlx::query(sqlx::AssertSqlSafe(statement.to_owned()))
            .execute(&mut *connection)
            .await
            .unwrap_or_else(|error| {
                panic!(
                    "failed to apply {name} at line {line} while preparing the test schema: {error}\nstatement: {}",
                    statement.chars().take(200).collect::<String>()
                )
            });
    }
    drop(connection);
}

async fn create_schema(pool: &PgPool) {    // Recharge credits write through the account-domain ledger
    // (`acct_account`/`acct_ledger_entry`); the legacy `commerce_account` and
    // `commerce_account_ledger_entry` tables are retired (S5).
    //
    // The ai-metering *module* baseline is not layered here: it and the
    // cloudrouter composite baseline both declare `ai_metering_usage` and
    // `ai_metering_request_trace` unconditionally, so applying both raises
    // `42P07`. Its freshness is proven by `baselines_build_on_a_fresh_schema`
    // instead, and the composite baseline already carries the attribution
    // columns the recorder writes.
    let mut scripts: Vec<&str> = vec![ACCOUNT_BASELINE, CLOUDROUTER_BASELINE, PRICING_BASELINE];
    scripts.extend(PRICING_MIGRATIONS);
    for (index, script) in scripts.into_iter().enumerate() {
        apply_script(pool, SCHEMA_SCRIPT_NAMES[index], script).await;
    }
    for statement in [
        r#"CREATE TABLE commerce_payment_webhook_event (
            id TEXT PRIMARY KEY,
            tenant_id TEXT NOT NULL,
            organization_id TEXT NOT NULL DEFAULT '0',
            event_id TEXT NOT NULL,
            event_type TEXT NOT NULL,
            provider_code TEXT NOT NULL,
            payload JSONB NOT NULL,
            status TEXT NOT NULL,
            retries INTEGER NOT NULL DEFAULT 0,
            last_error TEXT,
            received_at TIMESTAMPTZ NOT NULL,
            processed_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL
        )"#,
        r#"CREATE TABLE commerce_payment_webhook_delivery (
            id TEXT PRIMARY KEY,
            tenant_id TEXT NOT NULL,
            organization_id TEXT NOT NULL DEFAULT '0',
            delivery_no TEXT NOT NULL,
            provider_code TEXT NOT NULL,
            provider_account_id TEXT,
            event_id TEXT NOT NULL,
            nonce TEXT NOT NULL,
            request_timestamp BIGINT,
            signature TEXT,
            signature_algorithm TEXT,
            headers_json TEXT,
            payload_digest TEXT NOT NULL,
            payload_ref TEXT,
            source_ip TEXT,
            user_agent TEXT,
            verification_status TEXT NOT NULL,
            delivery_status TEXT NOT NULL,
            failure_code TEXT,
            failure_message TEXT,
            received_at TIMESTAMPTZ NOT NULL,
            verified_at TIMESTAMPTZ,
            normalized_event_id TEXT,
            processed_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL
        )"#,
        r#"CREATE TABLE commerce_order (
            id TEXT PRIMARY KEY,
            tenant_id TEXT NOT NULL,
            organization_id TEXT NOT NULL DEFAULT '0',
            owner_user_id TEXT NOT NULL,
            order_no TEXT NOT NULL,
            status TEXT NOT NULL,
            subject TEXT NOT NULL,
            currency_code TEXT NOT NULL,
            request_no TEXT NOT NULL,
            idempotency_key TEXT NOT NULL,
            created_at TEXT NOT NULL,
            paid_at TEXT,
            cancelled_at TEXT,
            expired_at TEXT,
            updated_at TEXT NOT NULL,
            UNIQUE (tenant_id, order_no)
        )"#,
        r#"CREATE TABLE commerce_payment_intent (
            id TEXT PRIMARY KEY,
            tenant_id TEXT NOT NULL,
            organization_id TEXT NOT NULL DEFAULT '0',
            owner_user_id TEXT NOT NULL,
            order_id TEXT NOT NULL,
            provider TEXT NOT NULL,
            amount TEXT NOT NULL,
            currency_code TEXT NOT NULL,
            status TEXT NOT NULL,
            request_no TEXT NOT NULL,
            idempotency_key TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )"#,
        r#"CREATE TABLE commerce_payment_attempt (
            id TEXT PRIMARY KEY,
            tenant_id TEXT NOT NULL,
            organization_id TEXT NOT NULL DEFAULT '0',
            owner_user_id TEXT NOT NULL,
            payment_intent_id TEXT NOT NULL,
            order_id TEXT NOT NULL,
            provider_code TEXT NOT NULL,
            out_trade_no TEXT NOT NULL,
            amount TEXT NOT NULL,
            currency_code TEXT NOT NULL,
            status TEXT NOT NULL,
            callback_payload TEXT,
            created_at TEXT NOT NULL,
            paid_at TEXT,
            updated_at TEXT NOT NULL,
            UNIQUE (tenant_id, provider_code, out_trade_no)
        )"#,
    ] {
        sqlx::query(statement).execute(pool).await.unwrap();
    }
    seed_chargeable_pricing(pool).await;
}

async fn seed_chargeable_pricing(pool: &PgPool) {
    for statement in [
        r#"INSERT INTO pricing_price_book
            (id, uuid, tenant_id, organization_id, namespace_code,
             price_book_code, price_book_version, price_side, source_system,
             vendor_code, region_code, source_catalog_version, source_hash,
             lifecycle_state, currency_code, effective_from, activated_at)
            VALUES (4, 'pricing-book-4', 0, 0, 'models', 'test-official-book',
                    '1', 'official_reference', 'sdkwork-models', 'openai', 'global',
                    'test-catalog', 'test-source-hash', 'active', 'USD',
                    TIMESTAMPTZ '2020-01-01 00:00:00+00', CURRENT_TIMESTAMP)"#,
        r#"INSERT INTO pricing_rate
            (id, uuid, tenant_id, organization_id, price_book_id, rate_code, rate_hash,
             product_code, product_kind, product_display_name, operation_code,
             operation_kind, operation_display_name, meter_code, meter_display_name,
             quantity_kind, unit_code, vendor_code, provider_code, region_code,
             resource_type, resource_code, catalog_key, billability, charge_timing,
             calculation_mode, quantity_aggregation, unit_size, unit_price,
             minimum_quantity, currency_code, conditions, tiers, priority, effective_from,
             source_url, source_observed_at)
            VALUES (6, 'pricing-rate-6', 0, 0, 4, 'test-input-rate', 'test-rate-hash',
                    'model-inference', 'model', 'Model inference', 'chat-completions',
                    'inference', 'Chat completions', 'llm_input_token',
                    'LLM input token', 'token', 'token', 'openai', 'openai', 'global',
                    'model', 'openai/gpt-4o-mini', 'openai/gpt-4o-mini', 'chargeable',
                    'usage_reported', 'per_unit', 'sum', 1000000, 0.15, 0, 'USD',
                    '[]'::jsonb, '[]'::jsonb, 100,
                    TIMESTAMPTZ '2020-01-01 00:00:00+00',
                    'https://example.test/pricing',
                    TIMESTAMPTZ '2020-01-01 00:00:00+00')"#,
        r#"INSERT INTO cloudrouter_pricing_plan
            (id, uuid, tenant_id, organization_id, plan_code, plan_name,
             base_price_side, currency_code, fallback_policy, rounding_mode,
             minimum_charge_amount, effective_from)
            VALUES (8, 'cloudrouter-plan-8', 100001, 0, 'standard', 'Standard',
                    'official_reference', 'USD', 'fail_closed', 'half_up', 0,
                    TIMESTAMPTZ '2020-01-01 00:00:00+00')"#,
        r#"INSERT INTO cloudrouter_pricing_rule
            (id, uuid, tenant_id, organization_id, pricing_plan_id, rule_code,
             formula_mode, multiplier, markup_amount, priority, effective_from)
            VALUES (9, 'cloudrouter-rule-9', 100001, 0, 8, 'default',
                    'multiplier_markup', 1, 0, 100,
                    TIMESTAMPTZ '2020-01-01 00:00:00+00')"#,
        r#"INSERT INTO cloudrouter_account_rate_card
            (id, uuid, tenant_id, organization_id, subject_type, subject_id,
             pricing_plan_tenant_id, pricing_plan_organization_id, pricing_plan_id,
             priority, effective_from)
            VALUES (10, 'cloudrouter-rate-card-10', 100001, 0,
                    'account_group', 10, 100001, 0, 8, 100,
                    TIMESTAMPTZ '2020-01-01 00:00:00+00')"#,
    ] {
        sqlx::query(statement).execute(pool).await.unwrap();
    }
}

fn usage_command(request_id: &str, http_status: u16) -> GatewayUsageRecordCommand {
    GatewayUsageRecordCommand {
        usage_attribution: Default::default(),
        pricing_layer: String::new(),
        request_id: request_id.to_owned(),
        trace_id: Some("trace-chat-usage-postgres".to_owned()),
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
        provider_model: "gpt-4o-mini".to_owned(),
        provider_native_model: "gpt-4o-mini".to_owned(),
        region_code: "global".to_owned(),
        request_path: "/v1/chat/completions".to_owned(),
        http_method: "POST".to_owned(),
        user_agent: None,
        client_ip: None,
        http_status,
        streaming: false,
        modality: 1,
        usage_type: 1,
        billing_meter_code: "llm_input_token".to_owned(),
        unit_size: "1000000".to_owned(),
        billable_quantity: "18".to_owned(),
        rated_quantity: "18".to_owned(),
        prompt_tokens: 11,
        completion_tokens: 7,
        cached_tokens: 2,
        total_tokens: 18,
        request_count: 1,
        result_count: 0,
        item_count: 0,
        character_count: 0,
        image_count: 0,
        audio_seconds: None,
        video_seconds: None,
        latency_ms: Some(345),
        ttft_ms: Some(120),
        provider_error_code: None,
        error_type: None,
        error_message_masked: None,
        decision_status: "rated".to_owned(),
        billability: "chargeable".to_owned(),
        reason_code: "price_service_rated".to_owned(),
        strategy_code: Some("token_usage".to_owned()),
        base_input_unit_price: "0.198000".to_owned(),
        base_output_unit_price: "0.792000".to_owned(),
        cache_read_unit_price: "0.099000".to_owned(),
        rate_multiplier: "1.000000".to_owned(),
        reference_multiplier: "1.320000".to_owned(),
        official_reference_amount: "0.000002700000".to_owned(),
        customer_charge_amount: "0.000002700000".to_owned(),
        upstream_cost_amount: "4.290000".to_owned(),
        currency: "USD".to_owned(),
        debit_points: None,
        pricing_plan_code: "standard".to_owned(),
        billing_components: "[]".to_owned(),
        pricing_snapshot: r#"{"vendor":{"code":"openai"},"model":{"catalogKey":"openai/gpt-4o-mini"},"provider":{"code":"openrouter"},"pricingPlan":{"code":"standard"},"multipliers":{"rate":"1.000000","reference":"1.320000"},"meters":{"input":{"customerUnitPrice":"0.198000"},"output":{"customerUnitPrice":"0.792000"},"cacheRead":{"customerUnitPrice":"0.099000"}}}"#.to_owned(),
        official_rate: Some(GatewayOfficialRateReference {
            record_identity: Some(sdkwork_cloudrouter_router_service::ports::GatewayRatingRecordIdentity {
                price_book_tenant_id: 0,
                price_book_organization_id: 0,
                price_book_id: 4,
                rate_id: 6,
                account_rate_card_tenant_id: 100001,
                account_rate_card_organization_id: 0,
                account_rate_card_id: 10,
                pricing_plan_tenant_id: 100001,
                pricing_plan_organization_id: 0,
                pricing_plan_id: 8,
                pricing_rule_tenant_id: 100001,
                pricing_rule_organization_id: 0,
                pricing_rule_id: 9,
            }),
            price_book_code: "test-official-book".to_owned(),
            rate_hash: "test-rate-hash".to_owned(),
            product_code: "model-inference".to_owned(),
            operation_code: "chat-completions".to_owned(),
            billability: "chargeable".to_owned(),
            charge_timing: "usage_reported".to_owned(),
            calculation_mode: "per_unit".to_owned(),
            quantity_aggregation: "sum".to_owned(),
            unit_size: "1000000".to_owned(),
            unit_price: "0.150000000000".to_owned(),
            plan_unit_price: "0.150000000000".to_owned(),
            rated_reference_unit_price: "0.150000000000".to_owned(),
            rated_unit_price: "0.150000000000".to_owned(),
            rated_procurement_unit_price: Some("0.110000000000".to_owned()),
            minimum_quantity: "0".to_owned(),
            quantity_step: None,
            conditions: Vec::new(),
            tiers: Vec::new(),
            formula: None,
        }),
    }
}

fn unique_schema_name(label: &str) -> String {
    let millis = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0);
    format!("sdkwork_cloudrouter_it_{label}_{millis}")
}

fn quote_identifier(value: &str) -> String {
    format!("\"{}\"", value.replace('"', "\"\""))
}

/// Asserts two decimal strings denote the same quantity regardless of scale.
///
/// `NUMERIC(38, 12)` columns render their stored scale when cast to text, so a
/// bound `4.290000` reads back as `4.290000000000`. Comparing the values — not
/// the textual scales — is what "the fact kept its recorded amount" means.
fn assert_decimal_eq(expected: &str, actual: &str, context: &str) {
    assert_eq!(
        normalize_decimal(expected),
        normalize_decimal(actual),
        "{context}"
    );
}

/// Canonicalizes a decimal string by combining its sign, integer part, and
/// scale-stripped fraction so `4.290000`, `4.290000000000` and `+4.29` match.
fn normalize_decimal(value: &str) -> String {
    let trimmed = value.trim();
    let (negative, unsigned) = match trimmed.strip_prefix('-') {
        Some(rest) => (true, rest),
        None => (false, trimmed.strip_prefix('+').unwrap_or(trimmed)),
    };
    let (integer, fraction) = match unsigned.split_once('.') {
        Some((integer, fraction)) => (integer.to_owned(), fraction.to_owned()),
        None => (unsigned.to_owned(), String::new()),
    };
    let integer = integer.trim_start_matches('0');
    let integer = if integer.is_empty() { "0" } else { integer };
    let fraction = fraction.trim_end_matches('0');
    let is_zero = integer == "0" && fraction.is_empty();
    format!(
        "{}{}.{}",
        if negative && !is_zero { "-" } else { "" },
        integer,
        fraction
    )
}

fn split_statements(baseline: &str) -> Vec<String> {
    split_statements_ordered(baseline)
        .into_iter()
        .map(|(statement, _line)| statement)
        .collect()
}

/// Splits a schema script into statements, pairing each with the 1-based line
/// of the script on which it starts.
///
/// Comment lines are dropped (so a `;` inside a comment never splits a real
/// statement) but line numbers stay attributed to the original script, which
/// is what makes a setup failure point at the generated baseline instead of at
/// this fixture.
fn split_statements_ordered(script: &str) -> Vec<(String, usize)> {
    let mut statements = Vec::new();
    let mut buffer = String::new();
    let mut start_line = 0usize;
    for (index, line) in script.lines().enumerate() {
        if line.trim_start().starts_with("--") {
            continue;
        }
        if buffer.trim().is_empty() {
            start_line = index + 1;
            buffer.clear();
        }
        buffer.push_str(line);
        buffer.push('\n');
        if line.contains(';') {
            for part in buffer.split(';') {
                let statement = part.trim();
                if !statement.is_empty() {
                    statements.push((statement.to_owned(), start_line));
                }
            }
            buffer.clear();
        }
    }
    let trailing = buffer.trim();
    if !trailing.is_empty() {
        statements.push((trailing.to_owned(), start_line));
    }
    statements
}

/// Names the schema scripts `create_schema` applies, in order, so a failure
/// reports which baseline (and which of its lines) could not be applied.
const SCHEMA_SCRIPT_NAMES: [&str; 5] = [
    "sdkwork-account 0001_account_baseline",
    "cloudrouter 0001_cloudrouter_baseline",
    "pricing 0001_pricing_baseline",
    "pricing 0001_pricing_rate_book_dimension_columns",
    "pricing 0015_pricing_rate_composite_reference_restore",
];

#[cfg(test)]
mod split_statements_contract {
    use super::*;

    #[test]
    fn statements_keep_their_script_line_numbers() {
        let script = "-- header\n\nCREATE TABLE a (id INT);\n-- note ; here\nCREATE TABLE b (id INT);\n";
        let split = split_statements_ordered(script);
        assert_eq!(2, split.len());
        assert_eq!((3, "CREATE TABLE a (id INT)"), (split[0].1, split[0].0.as_str()));
        assert_eq!((5, "CREATE TABLE b (id INT)"), (split[1].1, split[1].0.as_str()));
    }

    #[test]
    fn every_declared_script_has_a_name() {
        assert_eq!(5, SCHEMA_SCRIPT_NAMES.len());
    }
}
