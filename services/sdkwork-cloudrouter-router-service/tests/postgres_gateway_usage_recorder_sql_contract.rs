const CLOUDROUTER_BASELINE: &str =
    include_str!("../../../database/ddl/baseline/postgres/0001_cloudrouter_baseline.sql");
const POSTGRES_GATEWAY_USAGE_RECORDER: &str =
    include_str!("../src/infrastructure/sql/postgres/gateway_usage_recorder.rs");
const POSTGRES_USAGE_RETENTION_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/usage_retention_store.rs");
const PRICING_BASELINE: &str = include_str!(
    "../../../database/modules/pricing/ddl/baseline/postgres/0001_pricing_baseline.sql"
);
const CLOUDROUTER_BILLING_BASELINE: &str = include_str!(
    "../../../database/modules/cloudrouter-billing/ddl/baseline/postgres/0001_cloudrouter_billing_baseline.sql"
);
/// Authoritative column list and types for `ai_metering_usage`. Later
/// migrations only append attribution columns, so every numeric column this
/// recorder writes is declared here.
const AI_METERING_BASELINE: &str = include_str!(
    "../../../database/modules/ai-metering/ddl/baseline/postgres/0001_ai_metering_baseline.sql"
);

fn compact_sql(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn assert_sql_contains(sql: &str, expected: &str) {
    let actual = compact_sql(sql);
    let compact_expected = compact_sql(expected);
    assert!(
        actual.contains(&compact_expected),
        "Postgres gateway usage recorder SQL must contain `{expected}`"
    );
}

fn function_block<'a>(source: &'a str, start: &str, end: &str) -> &'a str {
    source
        .split_once(start)
        .unwrap_or_else(|| panic!("missing function marker: {start}"))
        .1
        .split_once(end)
        .unwrap_or_else(|| panic!("missing function marker: {end}"))
        .0
}

fn numbered_placeholders(source: &str, marker: char) -> std::collections::BTreeSet<usize> {
    let mut placeholders = std::collections::BTreeSet::new();
    let bytes = source.as_bytes();
    let mut index = 0;
    while index < bytes.len() {
        if bytes[index] as char != marker {
            index += 1;
            continue;
        }
        let start = index + 1;
        let mut end = start;
        while end < bytes.len() && bytes[end].is_ascii_digit() {
            end += 1;
        }
        if end > start {
            placeholders.insert(source[start..end].parse::<usize>().unwrap());
        }
        index = end.max(index + 1);
    }
    placeholders
}

const POSTGRES_ADMIN_RECORD_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/admin_record_store.rs");
const ATTRIBUTION_CONTRACT_MIGRATION: &str =
    include_str!("../../../database/migrations/postgres/0059_usage_attribution_contract.up.sql");
const ATTRIBUTION_VERIFY_MIGRATION: &str =
    include_str!("../../../database/migrations/postgres/0058_usage_attribution_verify.up.sql");

#[test]
fn admin_record_cursor_bindings_precede_the_fetch_limit() {
    let list_logs = function_block(
        POSTGRES_ADMIN_RECORD_STORE,
        "fn list_logs<'a>(",
        "fn row_to_log",
    );
    let cursor_time = list_logs
        .find(".bind(cursor.as_ref().map(|cursor| cursor.started_at_micros))")
        .expect("cursor timestamp binding");
    let cursor_id = list_logs
        .find(".bind(cursor.as_ref().map(|cursor| cursor.id))")
        .expect("cursor id binding");
    let limit = list_logs
        .find(".bind(fetch_limit)")
        .expect("fetch limit binding");
    assert!(cursor_time < cursor_id && cursor_id < limit);
}

#[test]
fn admin_record_summary_separates_cost_currencies_without_duplicating_tokens() {
    let summary = function_block(
        POSTGRES_ADMIN_RECORD_STORE,
        "const SUMMARIZE_ADMIN_RECORD_LOGS",
        "#[derive(Debug, Clone)]",
    );
    // The final projection shifts as the summary grows, so the cost CTE is
    // bounded by the CTE that follows it rather than by a projection fragment.
    let costs = function_block(summary, ", usage_by_request AS (", "cost_totals");
    assert!(costs.contains("b.currency,"));
    assert!(!costs.contains("MAX(b.currency)"));
    assert!(costs.contains(
        "GROUP BY b.tenant_id, b.organization_id, b.authorization_organization_id, b.request_id, b.currency"
    ));
    for total in [
        "input_tokens",
        "cache_read_tokens",
        "output_tokens",
        "points",
    ] {
        let line = summary
            .lines()
            .find(|line| line.contains(&format!("AS {total}")))
            .expect("summary total");
        assert!(line.contains("usage_tokens_by_request"), "{total}");
    }
}

#[test]
fn attribution_snapshots_require_present_non_null_identity_fields() {
    let check = function_block(
        ATTRIBUTION_CONTRACT_MIGRATION,
        "AND (usage_attribution_snapshot IS NULL OR (",
        "AND (seat_attribution_status <> 'resolved'",
    );
    assert!(check.contains("?& ARRAY['schemaVersion', 'status', 'seatStatus']"));
    for field in ["schemaVersion", "status", "seatStatus"] {
        assert!(check.contains(&format!("->>'{field}' IS NOT NULL")));
    }
    assert_eq!(
        2,
        ATTRIBUTION_CONTRACT_MIGRATION
            .matches("?& ARRAY['schemaVersion', 'status', 'seatStatus']")
            .count()
    );
    for field in ["schemaVersion", "status", "seatStatus"] {
        assert_eq!(
            2,
            ATTRIBUTION_CONTRACT_MIGRATION
                .matches(&format!("->>'{field}' IS NOT NULL"))
                .count()
        );
    }
    assert_eq!(
        6,
        ATTRIBUTION_VERIFY_MIGRATION
            .matches("IS DISTINCT FROM")
            .count()
    );
}

#[test]
fn gateway_usage_recorder_upserts_trace_and_usage_fact_by_business_unique_keys() {
    for expected in [
        "INSERT INTO ai_metering_request_trace",
        "ON CONFLICT (tenant_id, organization_id, request_id, attempt_no) DO UPDATE SET",
        "INSERT INTO ai_metering_usage",
        "ON CONFLICT (tenant_id, organization_id, request_id, usage_type) DO UPDATE SET",
        "INSERT INTO cloudrouter_usage_measurement",
        "ON CONFLICT (tenant_id, organization_id, invocation_id, measurement_key)",
        "INSERT INTO cloudrouter_rating_decision",
        "ON CONFLICT (tenant_id, organization_id, measurement_id)",
        "INSERT INTO cloudrouter_charge_line",
        "ON CONFLICT (tenant_id, organization_id, rating_decision_id)",
        "to_timestamp($29::double precision / 1000.0)",
        "to_timestamp($30::double precision / 1000.0)",
        "to_timestamp($47::double precision / 1000.0)",
    ] {
        assert_sql_contains(POSTGRES_GATEWAY_USAGE_RECORDER, expected);
    }
}

#[test]
fn gateway_trace_upsert_placeholder_order_matches_all_postgres_bindings() {
    let postgres_sql = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "const UPSERT_TRACE: &str = r#\"",
        "const UPSERT_USAGE_FACT",
    );
    let postgres_bindings = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "async fn upsert_trace(",
        "async fn usage_fact_is_frozen(",
    );
    assert_eq!(
        (1..=72).collect::<std::collections::BTreeSet<_>>(),
        numbered_placeholders(postgres_sql, '$')
    );
    assert_eq!(77, postgres_bindings.matches(".bind(").count());
    assert_sql_contains(
        postgres_sql,
        "$28, to_timestamp($29::double precision / 1000.0), to_timestamp($30::double precision / 1000.0), $31",
    );
}

#[test]
fn gateway_usage_upsert_placeholder_order_matches_all_postgres_bindings() {
    let postgres_sql = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "const UPSERT_USAGE_FACT: &str = r#\"",
        "#[derive(Debug, Clone)]",
    );
    let postgres_bindings = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "async fn upsert_usage_fact(",
        "async fn upsert_billing_ledger(",
    );
    assert_eq!(
        (1..=80).collect::<std::collections::BTreeSet<_>>(),
        numbered_placeholders(postgres_sql, '$')
    );
    assert_eq!(85, postgres_bindings.matches(".bind(").count());
    assert_sql_contains(
        postgres_sql,
        "$44, $45, $46::jsonb, to_timestamp($47::double precision / 1000.0), $48, $49, $50",
    );
    assert_sql_contains(
        postgres_sql,
        "$73, $74::jsonb, $75, $76, $77, $78, $79::numeric, $80",
    );
    // The usage fact persists the billing owner's display-name snapshot in
    // `owner_name_snapshot` (column + VALUES slot + ON CONFLICT projection);
    // dropping any of the three halves breaks the bind/placeholder contract.
    assert_sql_contains(postgres_sql, "debit_points, owner_name_snapshot,");
    assert_sql_contains(postgres_sql, "$50, $51,");
    assert_sql_contains(
        postgres_sql,
        "owner_name_snapshot = excluded.owner_name_snapshot",
    );
}

/// Every attribution column the usage fact and the request trace persist must
/// also be projected by the `ON CONFLICT ... DO UPDATE` branch.
///
/// The expand→contract migrations made attribution mandatory for new rows, and
/// the recorder binds all of it. If the update branch omits the columns, a
/// replayed request keeps the first writer's seat, user name and organization
/// on a fact that now claims a different verified identity: the stored
/// attribution and the stored scalars disagree, and a seat ends up charged for
/// another seat's request. This asserts the two halves cannot drift apart.
#[test]
fn gateway_attribution_columns_are_projected_by_the_conflict_update_branch() {
    // Attribution columns written by `upsert_trace` (owner of
    // `UPSERT_TRACE`) and `upsert_usage_fact` (owner of
    // `UPSERT_USAGE_FACT`), as a fixed list so an added column fails here.
    const ATTRIBUTION_COLUMNS: [&str; 28] = [
        "authorization_organization_id",
        "billing_organization_id",
        "application_id",
        "enterprise_order_id",
        "enterprise_order_no",
        "seat_id",
        "seat_name_snapshot",
        "seat_assigned_at_epoch_millis",
        "seat_allocation_method",
        "seat_policy_id",
        "user_name_snapshot",
        "authorization_organization_name_snapshot",
        "billing_organization_name_snapshot",
        "usage_attribution_status",
        "seat_attribution_status",
        "attribution_reason_code",
        "attribution_resolved_at_epoch_millis",
        "commerce_order_id",
        "commerce_subscription_id",
        "commerce_payment_id",
        "billing_wallet_id",
        "membership_subscription_id",
        "membership_seat_assignment_id",
        "membership_seat_no",
        "membership_subscription_status",
        "organization_member_id",
        "usage_attribution_schema_version",
        "usage_attribution_snapshot",
    ];
    for (start, end, snapshot_placeholder) in [
        (
            "const UPSERT_TRACE: &str = r#\"",
            "const UPSERT_USAGE_FACT",
            "$67::jsonb",
        ),
        (
            "const UPSERT_USAGE_FACT: &str = r#\"",
            "const UPSERT_USAGE_MEASUREMENT",
            "$74::jsonb",
        ),
    ] {
        let sql = function_block(POSTGRES_GATEWAY_USAGE_RECORDER, start, end);
        for expected in [
            "authorization_organization_id, billing_organization_id, application_id",
            "enterprise_order_id, enterprise_order_no, seat_id, seat_name_snapshot",
            "usage_attribution_status, seat_attribution_status, attribution_reason_code",
            "commerce_order_id, commerce_subscription_id, commerce_payment_id, billing_wallet_id",
            "membership_subscription_id, membership_seat_assignment_id, membership_seat_no",
            "membership_subscription_status",
            "organization_member_id",
            "usage_attribution_schema_version, usage_attribution_snapshot",
            snapshot_placeholder,
        ] {
            assert_sql_contains(sql, expected);
        }
        let update = sql.split("ON CONFLICT ").nth(1).expect("conflict clause");
        let update = update.split("WHERE").next().expect("update body");
        for column in ATTRIBUTION_COLUMNS {
            assert_sql_contains(update, &format!("{column} = excluded.{column}"));
        }
    }
    for expected in [
        "ck_ai_metering_usage_attribution",
        "ck_ai_metering_request_trace_attribution",
        "usage_attribution_snapshot->>'schemaVersion' = usage_attribution_schema_version",
        "seat_attribution_status = 'resolved' OR seat_id IS NULL",
        "idx_ai_metering_usage_attribution_seat",
        "idx_ai_metering_request_trace_attribution_user",
        "idx_ai_metering_usage_membership_seat",
        "idx_ai_metering_request_trace_membership_seat",
        "WHERE membership_seat_assignment_id IS NOT NULL",
        "ck_ai_metering_usage_membership_seat",
        "ck_ai_metering_request_trace_membership_seat",
        "membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL",
        "organization_member_id",
        "ck_ai_metering_usage_organization_member",
        "ck_ai_metering_request_trace_organization_member",
        "idx_ai_metering_usage_organization_member",
        "idx_ai_metering_request_trace_organization_member",
        "WHERE organization_member_id IS NOT NULL",
    ] {
        assert_sql_contains(CLOUDROUTER_BASELINE, expected);
    }
}

#[test]
fn billing_ledger_placeholder_order_matches_all_postgres_bindings() {
    for (start, end, placeholder_count) in [
        (
            "const UPSERT_USAGE_MEASUREMENT: &str = r#\"",
            "const UPSERT_RATING_DECISION",
            25,
        ),
        (
            "const UPSERT_RATING_DECISION: &str = r#\"",
            "const UPSERT_CHARGE_LINE",
            46,
        ),
        (
            "const UPSERT_CHARGE_LINE: &str = r#\"",
            "const LOAD_OFFICIAL_RATE_IDENTITY",
            23,
        ),
        (
            "const LOAD_OFFICIAL_RATE_IDENTITY: &str = r#\"",
            "const LOAD_PRICING_POLICY_IDENTITY",
            20,
        ),
        (
            "const LOAD_PRICING_POLICY_IDENTITY: &str = r#\"",
            "#[derive(Debug, sqlx::FromRow)]",
            11,
        ),
    ] {
        let sql = function_block(POSTGRES_GATEWAY_USAGE_RECORDER, start, end);
        assert_eq!(
            (1..=placeholder_count).collect::<std::collections::BTreeSet<_>>(),
            numbered_placeholders(sql, '$')
        );
    }

    let bindings = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "async fn upsert_billing_ledger(",
        "fn ledger_product_code(",
    );
    assert_eq!(130, bindings.matches(".bind(").count());
}

#[test]
fn billing_ledger_only_creates_charge_lines_for_positive_rated_amounts() {
    let source = POSTGRES_GATEWAY_USAGE_RECORDER;
    for expected in [
        "let rated = command.decision_status == \"rated\" && command.billability == \"chargeable\"",
        "let creates_charge_line = rated && charge_amount > DecimalValue::ZERO",
        "if !rated",
        "if !creates_charge_line {",
        "validate_resolved_identities",
        "let amount = rated.then_some(command.customer_charge_amount.as_str())",
        "rating_decision.decision_status != \"rated\"",
        "rating_decision.billability != \"chargeable\"",
        "price-service",
    ] {
        assert_sql_contains(source, expected);
    }
    assert!(!source.contains("expected_amount"));
    assert!(!source.contains("expected_rated_unit_price"));
}

#[test]
fn billing_ledger_records_non_chargeable_usage_facts_without_charge_lines() {
    let source = POSTGRES_GATEWAY_USAGE_RECORDER;
    for expected in [
        "let non_chargeable = command.decision_status == \"non_chargeable\"",
        "matches!(command.billability.as_str(), \"free\" | \"not_applicable\")",
        "if !rated && !non_chargeable {",
        "// A non-chargeable pricing decision (free / not_applicable rate) still",
    ] {
        assert_sql_contains(source, expected);
    }
    // Free / not_applicable facts return Ok(true) so the caller persists the
    // zero-charge usage fact, while the charge line insert stays behind
    // `creates_charge_line` (rated && amount > 0).
    let non_chargeable_branch = function_block(
        source,
        "if !rated && !non_chargeable {",
        "if !creates_charge_line {",
    );
    assert!(non_chargeable_branch.contains("return Ok(true);"));
    assert!(!non_chargeable_branch.contains("UPSERT_CHARGE_LINE"));
}

#[test]
fn database_guards_allow_only_explicitly_rated_chargeable_amounts() {
    for expected in [
        "ck_pricing_rate_calculation_mode",
        "calculation_mode IN ('per_unit', 'flat', 'graduated', 'volume', 'formula')",
        "ck_pricing_rate_flat_unit_size",
        "calculation_mode <> 'flat' OR unit_size = 1",
        "ck_pricing_rate_chargeable_price",
        "billability <> 'chargeable' OR unit_price > 0",
    ] {
        assert_sql_contains(PRICING_BASELINE, expected);
    }
    for expected in [
        "ck_cloudrouter_rating_decision_status",
        "decision_status IN ('rated', 'non_chargeable', 'unrated')",
        "decision_status = 'rated' AND billability = 'chargeable'",
        "price_book_id IS NOT NULL AND rate_id IS NOT NULL",
        "pricing_plan_id IS NOT NULL AND pricing_rule_id IS NOT NULL",
        "quantity > 0 AND reference_amount >= 0 AND cost_amount >= 0 AND amount > 0",
    ] {
        assert_sql_contains(CLOUDROUTER_BILLING_BASELINE, expected);
    }
}

#[test]
fn billing_ledger_validates_the_exact_price_service_record_identities() {
    for expected in [
        "FROM pricing_price_book book JOIN pricing_rate rate",
        "book.tenant_id = $1",
        "book.organization_id = $2",
        "book.id = $3",
        "rate.id = $4",
        "book.lifecycle_state IN ('active', 'retired')",
        "rate.rate_hash = $6",
        "rate.catalog_key = $10",
        "rate.conditions = $19::jsonb",
        "rate.effective_from <= to_timestamp($20::double precision / 1000.0)",
        "FROM cloudrouter_account_rate_card rate_card JOIN cloudrouter_pricing_plan plan",
        "rate_card.tenant_id = $1",
        "rate_card.organization_id = $2",
        "rate_card.id = $3",
        "plan.id = $6",
        "rule.id = $10",
        "plan.plan_code = $7",
        ".map(|rate| rate.price_book_id)",
        ".map(|rate| rate.rate_id)",
        ".map(|plan| plan.pricing_plan_id)",
        ".map(|plan| plan.pricing_rule_id)",
    ] {
        assert_sql_contains(POSTGRES_GATEWAY_USAGE_RECORDER, expected);
    }
    let official = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "const LOAD_OFFICIAL_RATE_IDENTITY: &str = r#\"",
        "const LOAD_PRICING_POLICY_IDENTITY",
    );
    let policy = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "const LOAD_PRICING_POLICY_IDENTITY: &str = r#\"",
        "#[derive(Debug, sqlx::FromRow)]",
    );
    assert!(!official.contains("namespace_code = 'models'"));
    assert!(!official.contains("ORDER BY"));
    assert!(!official.contains("LIMIT 1"));
    assert!(!policy.contains("subject_type = 'account_group'"));
    assert!(!policy.contains("ORDER BY"));
    assert!(!policy.contains("LIMIT 1"));
}

#[test]
fn billing_ledger_preserves_cross_scope_price_and_plan_identities() {
    for expected in [
        "price_book_tenant_id",
        "price_book_organization_id",
        "pricing_plan_tenant_id",
        "pricing_plan_organization_id",
        "account_rate_card_tenant_id",
        "account_rate_card_organization_id",
        "account_rate_card_id",
        "fk_cloudrouter_rating_decision_book",
        "FOREIGN KEY (price_book_tenant_id, price_book_organization_id, price_book_id)",
        "fk_cloudrouter_rating_decision_plan",
        "fk_cloudrouter_rating_decision_rate_card",
        "FOREIGN KEY (pricing_plan_tenant_id, pricing_plan_organization_id, pricing_plan_id)",
    ] {
        assert_sql_contains(CLOUDROUTER_BILLING_BASELINE, expected);
    }
}

#[test]
fn billing_ledger_rejects_idempotency_payload_drift() {
    for expected in [
        "usage measurement payload changed during replay",
        "usage fact payload changed during replay",
        "settled usage fact payload changed during replay",
        "rating decision payload changed during replay",
        "charge line payload changed during replay",
        "cloudrouter_usage_measurement.quantity = excluded.quantity",
        "cloudrouter_rating_decision.amount IS NOT DISTINCT FROM excluded.amount",
        "cloudrouter_rating_decision.rate_id IS NOT DISTINCT FROM excluded.rate_id",
        "cloudrouter_rating_decision.account_rate_card_id IS NOT DISTINCT FROM excluded.account_rate_card_id",
        "cloudrouter_rating_decision.pricing_plan_id IS NOT DISTINCT FROM excluded.pricing_plan_id",
        "cloudrouter_charge_line.amount = excluded.amount",
        "ai_metering_usage.idempotency_key IS NOT DISTINCT FROM excluded.idempotency_key",
        "ai_metering_usage.payload_hash = excluded.payload_hash",
        "RETURNING id",
    ] {
        assert_sql_contains(POSTGRES_GATEWAY_USAGE_RECORDER, expected);
    }
}

#[test]
fn usage_measurement_records_vendor_and_provider_as_distinct_dimensions() {
    for expected in [
        "vendor_code, provider_code, region_code",
        "catalog_vendor_code(&command.catalog_key)",
        "bounded_code(&command.supplier_code, 64)",
    ] {
        assert_sql_contains(POSTGRES_GATEWAY_USAGE_RECORDER, expected);
    }
}

#[test]
fn gateway_trace_upsert_preserves_text_error_types_and_never_persists_raw_user_agent() {
    let source = POSTGRES_GATEWAY_USAGE_RECORDER;
    let upsert = function_block(
        source,
        "async fn upsert_trace(",
        "async fn upsert_usage_fact(",
    );
    assert!(upsert.contains(".bind(command.error_type.as_deref())"));
    assert!(upsert.contains(".bind(context.user_agent_hash.as_deref())"));
    assert!(!source.contains("error_type_code"));
    assert!(!source.contains("json!({ \"userAgent\""));
}

#[test]
fn gateway_usage_recorder_uses_versioned_stable_usage_identity() {
    for expected in [
        "usage-uuid:v1",
        "usage-idempotency:v1",
        "usage:v1:",
        "Some(command.usage_type)",
        "update_identity_component(&mut hasher, value)",
    ] {
        assert!(
            POSTGRES_GATEWAY_USAGE_RECORDER.contains(expected),
            "Postgres usage identity must include `{expected}`"
        );
    }
    assert!(
        !POSTGRES_GATEWAY_USAGE_RECORDER.contains("DefaultHasher"),
        "persistent usage identities must not depend on Rust's unspecified DefaultHasher"
    );
}

#[test]
fn gateway_usage_recorder_writes_trace_and_usage_in_one_transaction() {
    for expected in [
        "self.pool.begin()",
        "upsert_trace(&mut transaction, &trace_command, &context)",
        "upsert_usage_fact(",
        "upsert_billing_ledger(",
        // The recorded Token Bank points must be converted with the configured
        // cash→points settings, not a hardcoded rate.
        "points_settings.as_ref()",
        "self.load_points_settings().await",
        "if chargeable {",
        "transaction.commit()",
        "settlement_status, idempotency_key",
        ".bind(usage_idempotency_key(command))",
    ] {
        assert!(
            POSTGRES_GATEWAY_USAGE_RECORDER.contains(expected),
            "Postgres gateway usage transaction must include `{expected}`"
        );
    }

    let single_record = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "fn record_gateway_usage_with_context<'a>(",
        "async fn upsert_trace(",
    );
    let rating_offset = single_record
        .find("upsert_billing_ledger")
        .expect("rating must be called");
    let legacy_usage_offset = single_record
        .find("upsert_usage_fact")
        .expect("legacy usage must be called");
    assert!(rating_offset < legacy_usage_offset);
    assert_sql_contains(
        single_record,
        "let chargeable = upsert_billing_ledger( &mut transaction, &command, &context, points_settings.as_ref(), ) .await?; if chargeable { upsert_usage_fact",
    );
    // The fact and its charge line must be converted with the configured
    // cash→Token-Bank settings, or a positive charge records zero points.
    assert_sql_contains(
        single_record,
        "let points_settings = self.load_points_settings().await;",
    );
}

#[test]
fn gateway_usage_recorder_preserves_non_pending_usage_facts_on_duplicate_request_id() {
    for expected in [
        "WHERE NOT EXISTS ( SELECT 1 FROM ai_metering_usage settled_usage",
        "settled_usage.tenant_id = ai_metering_request_trace.tenant_id",
        "settled_usage.organization_id = ai_metering_request_trace.organization_id",
        "settled_usage.request_id = ai_metering_request_trace.request_id",
        "settled_usage.settlement_status IS DISTINCT FROM 0",
        "WHERE ai_metering_usage.settlement_status = 0",
    ] {
        assert_sql_contains(POSTGRES_GATEWAY_USAGE_RECORDER, expected);
    }
}

#[test]
fn gateway_usage_recorder_does_not_reopen_unknown_settlement_status() {
    let sql = compact_sql(POSTGRES_GATEWAY_USAGE_RECORDER);
    assert!(
        !sql.contains("COALESCE(settled_usage.settlement_status, 0)"),
        "Postgres gateway trace upsert must not treat NULL settlement_status as pending"
    );
    assert!(
        !sql.contains("COALESCE(ai_metering_usage.settlement_status, 0)"),
        "Postgres usage fact upsert must not treat NULL settlement_status as pending"
    );
}

#[test]
fn gateway_usage_recorder_scopes_rows_and_projects_meter_amounts() {
    for expected in [
        "tenant_id, organization_id, user_id, request_id, trace_id",
        "api_key_id, api_key_name_snapshot, account_group_id, account_group_snapshot",
        "requested_model, requested_model_catalog_key, provider_model, provider_native_model",
        "region_code, endpoint, request_path",
        "catalog_key, requested_model_catalog_key, model, provider_native_model",
        "region_code, account_id, modality",
        "billable_quantity, prompt_tokens, cached_tokens, completion_tokens, total_tokens",
        "request_count, result_count, item_count, character_count, image_count",
        "audio_seconds, video_seconds",
        "base_input_unit_price, base_output_unit_price, cache_read_unit_price",
        "rate_multiplier, reference_multiplier, official_reference_amount",
        "upstream_cost_amount, customer_charge_amount",
        "pricing_snapshot",
        "pricing_plan_code",
        "unit_size",
        "reference_amount, cost_amount, amount",
        ".bind(&command.requested_model_catalog_key)",
        ".bind(&command.provider_native_model)",
        ".bind(&command.region_code)",
        ".bind(&command.rate_multiplier)",
        ".bind(&command.reference_multiplier)",
        ".bind(&command.official_reference_amount)",
        ".bind(&command.upstream_cost_amount)",
        ".bind(&command.customer_charge_amount)",
        ".bind(&command.pricing_snapshot)",
        ".bind(&command.unit_size)",
        ".bind(&command.billing_meter_code)",
        ".bind(&command.billable_quantity)",
        ".bind(command.request_count)",
        ".bind(command.result_count)",
        ".bind(command.video_seconds.as_deref())",
    ] {
        assert_sql_contains(POSTGRES_GATEWAY_USAGE_RECORDER, expected);
    }
}

#[test]
fn usage_retention_backfill_and_delete_are_tenant_organization_scoped() {
    let usage_backfill = function_block(
        POSTGRES_USAGE_RETENTION_STORE,
        "UPDATE ai_metering_usage",
        "let mut deleted_usage_facts",
    );
    for expected in [
        "AND settlement_status = 2",
        "AND ($1 <= 0 OR tenant_id = $1)",
        "AND ($2 <= 0 OR organization_id = $2)",
    ] {
        assert_sql_contains(usage_backfill, expected);
    }

    let usage_delete = function_block(
        POSTGRES_USAGE_RETENTION_STORE,
        "DELETE FROM ai_metering_usage",
        "let mut deleted_traces",
    );
    for expected in [
        "AND settlement_status = 2",
        "AND legal_hold = false",
        "AND ($1 <= 0 OR tenant_id = $1)",
        "AND ($2 <= 0 OR organization_id = $2)",
    ] {
        assert_sql_contains(usage_delete, expected);
    }

    let trace_backfill = function_block(
        POSTGRES_USAGE_RETENTION_STORE,
        "UPDATE ai_metering_request_trace",
        "let trace_result",
    );
    for expected in [
        "AND ($1 <= 0 OR tenant_id = $1)",
        "AND ($2 <= 0 OR organization_id = $2)",
    ] {
        assert_sql_contains(trace_backfill, expected);
    }
}

#[test]
fn gateway_usage_recorder_does_not_persist_plaintext_provider_or_gateway_secrets() {
    for forbidden in [
        "authorization_header",
        "authorization: bearer",
        "api_key_secret",
        "provider_secret",
        "openai_bearer_token",
    ] {
        assert!(
            !POSTGRES_GATEWAY_USAGE_RECORDER
                .to_ascii_lowercase()
                .contains(forbidden),
            "Postgres gateway usage recorder must not persist plaintext secret field `{forbidden}`"
        );
    }
}

/// The declared column list and the `VALUES` clause are two parallel lists
/// that nothing else cross-checks. `UPSERT_USAGE_FACT` inserts 75 columns
/// while binding 74 parameters, because `status` is the literal `1`, so the
/// column at index *i* is fed by the *i*-th `VALUES` expression and the
/// placeholder numbering is independent of the column position.
///
/// Production failed every LLM request with SQLSTATE 42804:
/// `column billable_quantity is of type numeric but expression is of type
/// text`. The command carries quantities, unit prices, multipliers and
/// amounts as `String` (and `i64` counts for the token columns), so sqlx sends
/// a `text` parameter and Postgres refuses to coerce it on assignment. Only an
/// explicit `::numeric` in the statement makes the write legal, which is the
/// convention the sibling `UPSERT_USAGE_MEASUREMENT`, `UPSERT_RATING_DECISION`
/// and `UPSERT_CHARGE_LINE` constants already follow.
fn numeric_columns_of_ai_metering_usage() -> Vec<String> {
    columns_of_ai_metering_usage("NUMERIC")
        .into_iter()
        .map(|(column, _)| column)
        .collect()
}

/// Column name plus declared type for every `ai_metering_usage` column whose
/// type starts with `prefix` (for example `NUMERIC` or `JSONB`).
fn columns_of_ai_metering_usage(prefix: &str) -> Vec<(String, String)> {
    // The database module baseline is the source of truth for the table's
    // column set and types; later migrations only append attribution columns.
    let baseline = function_block(
        AI_METERING_BASELINE,
        "CREATE TABLE IF NOT EXISTS ai_metering_usage (",
        "\n);",
    );
    baseline
        .lines()
        .filter_map(|line| {
            let line = line.trim();
            if line.is_empty() || line.starts_with("CONSTRAINT") {
                return None;
            }
            let mut parts = line.trim_end_matches(',').split_whitespace();
            let column = parts.next()?;
            let data_type = parts.next()?;
            data_type
                .to_ascii_uppercase()
                .starts_with(prefix)
                .then(|| (column.to_owned(), data_type.to_owned()))
        })
        .collect()
}

/// Splits the parenthesised `VALUES` row into one expression per column,
/// keeping `to_timestamp($47::double precision / 1000.0)` intact.
fn values_expressions(sql: &str) -> Vec<String> {
    let start = sql
        .find("VALUES")
        .expect("statement must declare a VALUES clause")
        + "VALUES".len();
    let end = sql
        .find("ON CONFLICT")
        .expect("statement must declare a conflict target");
    let inner = sql[start..end].trim();
    let inner = inner
        .strip_prefix('(')
        .expect("VALUES clause must open with a parenthesis");
    let inner = inner
        .strip_suffix(')')
        .expect("VALUES clause must close with a parenthesis");
    let mut expressions = Vec::new();
    let mut current = String::new();
    let mut depth = 0usize;
    for character in inner.chars() {
        match character {
            '(' => depth += 1,
            ')' => depth = depth.saturating_sub(1),
            ',' if depth == 0 => {
                expressions.push(current.trim().to_owned());
                current.clear();
                continue;
            }
            _ => {}
        }
        current.push(character);
    }
    if !current.trim().is_empty() {
        expressions.push(current.trim().to_owned());
    }
    expressions
}

fn usage_fact_column_list() -> Vec<String> {
    let sql = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "const UPSERT_USAGE_FACT: &str = r#\"",
        "\"#;",
    );
    let insert = function_block(sql, "INSERT INTO ai_metering_usage", "VALUES");
    let columns = insert
        .trim_end()
        .trim_end_matches(')')
        .rsplit_once('(')
        .map(|(_, columns)| columns)
        .expect("INSERT must declare a parenthesised column list");
    columns
        .split(',')
        .map(str::trim)
        .filter(|column| !column.is_empty())
        .map(str::to_owned)
        .collect()
}

#[test]
fn gateway_usage_fact_values_cover_every_declared_column() {
    let sql = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "const UPSERT_USAGE_FACT: &str = r#\"",
        "\"#;",
    );
    let columns = usage_fact_column_list();
    let expressions = values_expressions(sql);
    assert_eq!(
        columns.len(),
        expressions.len(),
        "UPSERT_USAGE_FACT declares {} columns but supplies {} VALUES expressions: {columns:?}",
        columns.len(),
        expressions.len()
    );
}

/// Every `numeric` column of `ai_metering_usage` that this statement writes
/// must carry an explicit `::numeric` cast, and no other target may carry one.
///
/// This is the regression guard for the production 42804 outage: a bare `$N`
/// for a `text`-bound parameter makes Postgres reject the whole write, the
/// usage fact falls back to the durable retry path, and billing silently
/// stops. The assertion is derived from the DDL and the two parallel lists, so
/// adding a numeric column without a cast fails here instead of in production.
#[test]
fn gateway_usage_fact_casts_every_numeric_target_exactly_once() {
    let sql = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "const UPSERT_USAGE_FACT: &str = r#\"",
        "\"#;",
    );
    let columns = usage_fact_column_list();
    let expressions = values_expressions(sql);
    let numeric_columns = numeric_columns_of_ai_metering_usage();
    assert!(
        numeric_columns.contains(&"billable_quantity".to_owned()),
        "the ai_metering_usage baseline must still declare billable_quantity as numeric"
    );

    let mut uncast = Vec::new();
    let mut stray = Vec::new();
    for (column, expression) in columns.iter().zip(expressions.iter()) {
        let is_numeric_target = numeric_columns.contains(column);
        let is_cast = expression.contains("::numeric");
        if is_numeric_target && !is_cast {
            uncast.push(format!("{column} <- {expression}"));
        }
        if !is_numeric_target && is_cast {
            stray.push(format!("{column} <- {expression}"));
        }
    }
    assert!(
        uncast.is_empty(),
        "UPSERT_USAGE_FACT sends text for numeric targets (SQLSTATE 42804): {uncast:?}"
    );
    assert!(
        stray.is_empty(),
        "UPSERT_USAGE_FACT casts non-numeric targets to numeric: {stray:?}"
    );

    // Pin the specific columns the production outage named, so a future
    // column reorder that keeps the count but moves the casts still fails.
    for column in [
        "billable_quantity",
        "audio_seconds",
        "video_seconds",
        "base_input_unit_price",
        "base_output_unit_price",
        "cache_read_unit_price",
        "rate_multiplier",
        "reference_multiplier",
        "official_reference_amount",
        "upstream_cost_amount",
        "customer_charge_amount",
    ] {
        let index = columns
            .iter()
            .position(|candidate| candidate == column)
            .unwrap_or_else(|| panic!("UPSERT_USAGE_FACT must still write `{column}`"));
        assert!(
            expressions[index].contains("::numeric"),
            "`{column}` must be cast, found `{}`",
            expressions[index]
        );
    }
}

/// Every `jsonb` column this statement writes must be cast, for the same
/// reason the numeric targets are: the recorder binds `pricing_snapshot` as a
/// Rust `String`, so sqlx sends `text` and Postgres rejects the assignment to
/// `jsonb` with the same SQLSTATE 42804. `UPSERT_RATING_DECISION` already
/// casts its two jsonb binds; `UPSERT_USAGE_FACT` shipped `pricing_snapshot`
/// bare.
#[test]
fn gateway_usage_fact_casts_every_jsonb_target() {
    let sql = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "const UPSERT_USAGE_FACT: &str = r#\"",
        "\"#;",
    );
    let columns = usage_fact_column_list();
    let expressions = values_expressions(sql);
    let jsonb_columns = columns_of_ai_metering_usage("JSONB");
    assert!(
        jsonb_columns
            .iter()
            .any(|(column, _)| column == "pricing_snapshot"),
        "the ai_metering_usage baseline must still declare pricing_snapshot as jsonb"
    );

    let mut uncast = Vec::new();
    for (column, expression) in columns.iter().zip(expressions.iter()) {
        let is_jsonb_target = jsonb_columns.iter().any(|(name, _)| name == column);
        if is_jsonb_target && !expression.contains("::jsonb") {
            uncast.push(format!("{column} <- {expression}"));
        }
    }
    assert!(
        uncast.is_empty(),
        "UPSERT_USAGE_FACT sends text for jsonb targets (SQLSTATE 42804): {uncast:?}"
    );
}

/// Placeholders must be `$1..$N` with no gap, duplicate or reordering.
///
/// sqlx binds positionally, so a duplicated or skipped ordinal silently feeds
/// the wrong column: a skipped number fails the write with 08P01 and a
/// duplicate assigns one value to two columns. Neither is a compile error.
#[test]
fn gateway_usage_fact_placeholders_are_sequential_without_gaps_or_duplicates() {
    let sql = function_block(
        POSTGRES_GATEWAY_USAGE_RECORDER,
        "const UPSERT_USAGE_FACT: &str = r#\"",
        "\"#;",
    );
    let values = function_block(sql, "VALUES", "ON CONFLICT");

    let mut seen = Vec::new();
    let mut remaining = values;
    while let Some(index) = remaining.find('$') {
        remaining = &remaining[index + 1..];
        let digits: String = remaining.chars().take_while(char::is_ascii_digit).collect();
        if digits.is_empty() {
            continue;
        }
        seen.push(digits.parse::<usize>().expect("placeholder ordinal"));
        remaining = &remaining[digits.len()..];
    }

    assert_eq!(
        (1..=80).collect::<Vec<_>>(),
        seen,
        "UPSERT_USAGE_FACT placeholders must appear as $1..$80 in ascending order"
    );
    let distinct = seen
        .iter()
        .copied()
        .collect::<std::collections::BTreeSet<_>>();
    assert_eq!(
        seen.len(),
        distinct.len(),
        "UPSERT_USAGE_FACT must not repeat a placeholder ordinal: {seen:?}"
    );
    assert_eq!(
        Some(80),
        distinct.iter().next_back().copied(),
        "UPSERT_USAGE_FACT must reach the last bound parameter"
    );
}
