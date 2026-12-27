const POSTGRES_USAGE_SETTLEMENT_STORE: &str =
    include_str!("../src/infrastructure/sql/postgres/usage_settlement_store.rs");

fn compact_sql(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn assert_sql_contains(sql: &str, expected: &str) {
    let actual = compact_sql(sql);
    let compact_expected = compact_sql(expected);
    assert!(
        actual.contains(&compact_expected),
        "Postgres usage settlement SQL must contain `{expected}`"
    );
}

#[test]
fn usage_settlement_locks_pending_usage_facts_in_one_transaction() {
    for expected in [
        "FROM ai_metering_usage u",
        "LEFT JOIN ai_metering_usage_detail detail",
        "($1 <= 0 OR u.tenant_id = $1)",
        "($2 <= 0 OR u.organization_id = $2)",
        "u.settlement_status = $3",
        "u.settlement_status = $4",
        "u.settled_at < now() - interval '5 minutes'",
        "ORDER BY COALESCE(u.occurred_at, CURRENT_TIMESTAMP), u.id",
        "FOR UPDATE OF u SKIP LOCKED",
    ] {
        assert_sql_contains(POSTGRES_USAGE_SETTLEMENT_STORE, expected);
    }
}

#[test]
fn usage_settlement_bounds_pricing_snapshot_bytes_before_loading_json_text() {
    for expected in [
        "AS pricing_snapshot_bytes",
        "usage_fact.pricing_snapshot_bytes > i64::from(MAX_PRICING_SNAPSHOT_BYTES)",
        "INVALID_PRICING_SNAPSHOT",
        "usage pricing snapshot exceeds the settlement byte budget",
    ] {
        assert_sql_contains(POSTGRES_USAGE_SETTLEMENT_STORE, expected);
    }
}

#[test]
fn usage_settlement_requires_explicit_pending_or_failed_status() {
    assert!(
        !compact_sql(POSTGRES_USAGE_SETTLEMENT_STORE).contains("COALESCE(settlement_status, 0) IN"),
        "Postgres usage settlement must not treat NULL settlement_status as pending"
    );
}

#[test]
fn usage_settlement_debits_through_account_port_without_legacy_ledger_sql() {
    assert!(
        compact_sql(POSTGRES_USAGE_SETTLEMENT_STORE).contains("append_ledger_entry"),
        "Postgres usage settlement must debit through the account-domain port"
    );
    assert!(
        compact_sql(POSTGRES_USAGE_SETTLEMENT_STORE).contains("AppendLedgerEntryCommand"),
        "Postgres usage settlement must build an account append command"
    );
    for forbidden in [
        "INSERT INTO commerce_settlement",
        "FROM commerce_settlement",
        "INSERT INTO commerce_account",
        "FROM commerce_account",
        "UPDATE commerce_account",
        "INSERT INTO commerce_account_ledger_entry",
        "FROM commerce_account_ledger_entry",
    ] {
        assert!(
            !compact_sql(POSTGRES_USAGE_SETTLEMENT_STORE).contains(forbidden),
            "Postgres usage settlement must not write/read legacy wallet SQL `{forbidden}`"
        );
    }
}

#[test]
fn usage_settlement_persists_direct_ledger_links_for_charge_adjustment_and_recovery() {
    for expected in [
        "INSERT INTO ai_metering_usage_ledger_link",
        "ON CONFLICT (tenant_id, organization_id, usage_id, ledger_entry_id, relation_type)",
        "fn link_usage_ledger_entry",
        "ledger_entry_id: outcome.ledger_entry.uuid",
        "ledger_account_id: outcome.account.uuid",
        "let relation_type = if tokens > 0 { \"adjustment\" } else { \"charge\" };",
        "link_usage_ledger_entry(tx, &candidate.usage_fact, ledger_entry, \"recovery\")",
    ] {
        assert!(
            POSTGRES_USAGE_SETTLEMENT_STORE.contains(expected),
            "usage settlement must preserve direct ledger evidence: {expected}"
        );
    }
}

#[test]
fn usage_settlement_uses_batch_no_as_idempotency_key_and_transaction_no() {
    for expected in [
        "USAGE_SETTLEMENT_BUSINESS_TYPE",
        "transaction_no: transaction_id.to_owned()",
        "request_no: usage_fact.request_id.clone()",
        "idempotency_key: transaction_id.to_owned()",
        "settlement_request_hash",
        "CommerceAccountAssetType::TokenBank",
        "TOKEN_BANK_CURRENCY_CODE",
        "CommerceLedgerDirection::Debit",
        "INSUFFICIENT_BALANCE_MESSAGE",
        "INSUFFICIENT_TOKEN_BANK",
    ] {
        assert!(
            POSTGRES_USAGE_SETTLEMENT_STORE.contains(expected),
            "Postgres usage settlement store must keep account-port contract `{expected}`"
        );
    }
    assert!(
        POSTGRES_USAGE_SETTLEMENT_STORE.contains("original invocation request number"),
        "settlement entries must remain recoverable by the original request number"
    );
}

#[test]
fn usage_settlement_detects_precharge_by_account_ledger_transaction_number() {
    assert_sql_contains(
        POSTGRES_USAGE_SETTLEMENT_STORE,
        "let transaction_no = format!(\"cloudrouter:{}:precharge\", usage_fact.request_id)",
    );
    assert!(
        !POSTGRES_USAGE_SETTLEMENT_STORE
            .contains("let business_no = format!(\"cloudrouter:{}:precharge\""),
        "precharge lookup must not use the business_no local name for a business type"
    );
    assert_sql_contains(POSTGRES_USAGE_SETTLEMENT_STORE, "AND organization_id = $3");
    assert_sql_contains(POSTGRES_USAGE_SETTLEMENT_STORE, "AND business_no = $4");
}

#[test]
fn usage_settlement_recovery_lookup_is_organization_scoped() {
    for expected in [
        "fn has_existing_request_settlement",
        "AND organization_id = $3",
        "AND entry.business_no IN ($4, $5, $6, $7, $8, $9, $10, $11, $12)",
        "cloudrouter:{request_id}:consumption",
        // The expired-hold ledger fallback is a real debit for the request, so
        // the recovery lookup must treat it as "already settled" too.
        "cloudrouter:{request_id}:hold-expired-capture",
        // Pure postpaid settlement keys carry no `cloudrouter:` prefix.
        "let postpaid_single_fact = settlement_no(usage_fact.id);",
        "let postpaid_request = format!(\"usage-settlement-{request_id}\");",
    ] {
        assert!(
            POSTGRES_USAGE_SETTLEMENT_STORE.contains(expected),
            "settlement recovery lookup must preserve tenant and organization isolation: {expected}"
        );
    }
}

#[test]
fn usage_settlement_rounds_tokens_after_batch_aggregation_without_float_casts() {
    for expected in [
        "fn charge_tokens_from_scaled",
        "token_points_for_charge(&scaled_to_amount_string(scaled), currency, settings)",
        "fn allocate_candidate_tokens",
        "fn settlement_batch_no",
    ] {
        assert!(
            POSTGRES_USAGE_SETTLEMENT_STORE.contains(expected),
            "Postgres usage settlement store must keep aggregated token rounding helper `{expected}`"
        );
    }
    assert!(
        !POSTGRES_USAGE_SETTLEMENT_STORE.contains("parse::<f64>"),
        "Postgres usage settlement must not parse financial or id fields through f64"
    );
    assert!(
        !POSTGRES_USAGE_SETTLEMENT_STORE.contains("DECIMAL_SCALE / 2"),
        "Postgres usage settlement must not round customer charges to the nearest point"
    );
}

#[test]
fn usage_settlement_has_no_legacy_plus_account_dependency() {
    for forbidden in [
        "plus_account",
        "plus_account_history",
        "account_history_id",
        "available_points",
        "points_change",
    ] {
        assert!(
            !POSTGRES_USAGE_SETTLEMENT_STORE
                .to_ascii_lowercase()
                .contains(forbidden),
            "Postgres usage settlement store must not keep legacy account design `{forbidden}`"
        );
    }
}

#[test]
fn usage_settlement_marks_success_and_failure_on_source_fact() {
    for expected in [
        "UPDATE ai_metering_usage",
        "SET settlement_status = $1,",
        "settlement_id = $2",
        "settled_at = $3::timestamp AT TIME ZONE 'UTC'",
        "INSUFFICIENT_TOKEN_BANK",
        "failure_code = $3",
        "failure_message = $4",
    ] {
        assert_sql_contains(POSTGRES_USAGE_SETTLEMENT_STORE, expected);
    }
    for expected in [
        "AND tenant_id = $5",
        "AND organization_id = $6",
        "AND tenant_id = $7",
        "AND organization_id = $8",
    ] {
        assert_sql_contains(POSTGRES_USAGE_SETTLEMENT_STORE, expected);
    }
}

#[test]
fn usage_settlement_does_not_persist_plaintext_provider_or_gateway_secrets() {
    for forbidden in [
        "authorization",
        "bearer",
        "api_key_secret",
        "provider_secret",
        "openai_bearer_token",
    ] {
        assert!(
            !POSTGRES_USAGE_SETTLEMENT_STORE
                .to_ascii_lowercase()
                .contains(forbidden),
            "Postgres usage settlement store must not persist plaintext secret field `{forbidden}`"
        );
    }
}

#[test]
fn usage_settlement_syncs_charge_line_status_in_the_same_transaction() {
    for expected in [
        "UPDATE cloudrouter_charge_line charge",
        "FROM cloudrouter_rating_decision decision",
        "JOIN cloudrouter_usage_measurement measurement",
        "ON measurement.id = decision.measurement_id",
        "WHERE charge.rating_decision_id = decision.id",
        "AND measurement.invocation_id = $3",
        "AND charge.meter_code = $7",
        "AND charge.charge_status = 'rated'",
        "SET charge_status = $4,",
        "settlement_id = $5",
        "settled_at = $6::timestamp AT TIME ZONE 'UTC'",
        "sync_charge_line_settlement",
    ] {
        assert_sql_contains(POSTGRES_USAGE_SETTLEMENT_STORE, expected);
    }
    // Retryable failures keep the charge line rated so a later run settles it;
    // only success and terminal failure mirror onto the charge ledger.
    assert!(
        POSTGRES_USAGE_SETTLEMENT_STORE.contains("\"settled\""),
        "settled usage facts must mark the shadow charge line settled"
    );
    assert!(
        POSTGRES_USAGE_SETTLEMENT_STORE.contains("\"failed\""),
        "terminally failed usage facts must mark the shadow charge line failed"
    );
}
