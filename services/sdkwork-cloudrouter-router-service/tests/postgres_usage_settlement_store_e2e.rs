//! Live-PostgreSQL end-to-end tests for usage settlement (S3).
//!
//! Usage settlement debits the USER token-bank wallet exclusively through the
//! account-domain port (`PostgresCommerceAccountStore::append_ledger_entry`)
//! on the shared commerce pool; the legacy `commerce_account` direct-write SQL
//! is gone. These tests exercise the happy path, insufficient balance,
//! idempotent replay, and zero-amount deferral against a real database.
//!
//! Skipped unless `SDKWORK_DATABASE_URL` is set (same convention as
//! `postgres_transaction_integration`).

use chrono::{DateTime, Utc};
use sdkwork_account_service::{
    AppendLedgerEntryCommand, CreateAccountHoldCommand, SettleAccountHoldCommand,
};
use sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::PostgresUsageSettlementStore;
use sdkwork_cloudrouter_router_service::ports::{
    UsageSettlementCommand, UsageSettlementStore as _,
};
use sdkwork_cloudrouter_test_support::{
    postgres_account_ledger_append_port, postgres_commerce_account_store,
};
use sdkwork_contract_service::{
    CommerceAccountAssetType, CommerceLedgerDirection, CommerceMoney, CommerceRequestHash,
    CommerceServiceErrorKind,
};
use sdkwork_utils_rust::sha256_hash;
use sqlx::postgres::PgPoolOptions;
use sqlx::{PgPool, Row};
use std::env;

const POSTGRES_TEST_DATABASE_URL: &str = "SDKWORK_DATABASE_URL";
const ACCOUNT_BASELINE: &str = include_str!(
    "../../../../sdkwork-account/database/ddl/baseline/postgres/0001_account_baseline.sql"
);
// The settlement transaction loads recharge settings through the marketing
// store, which reads `commerce_exchange_rule` / `commerce_exchange_currency_rate`
// from the order baseline.
const ORDER_BASELINE: &str = include_str!(
    "../../../../sdkwork-order/database/ddl/baseline/postgres/0001_order_baseline.sql"
);
const CLOUDROUTER_BASELINE: &str =
    include_str!("../../../database/ddl/baseline/postgres/0001_cloudrouter_baseline.sql");

const TENANT_ID: i64 = 100_001;
const ORGANIZATION_ID: i64 = 0;
const USER_ID: i64 = 30;

#[tokio::test]
async fn settlement_debits_user_token_bank_wallet_and_marks_facts_settled() {
    let Some(ctx) = PostgresTestContext::new("usage_settlement_debit").await else {
        return;
    };
    credit_token_bank(&ctx.pool, USER_ID, "settle-e2e-credit-1", 5_000_000_000)
        .await
        .expect("credit token bank wallet");
    insert_usage_fact(&ctx.pool, 1, USER_ID, "settle-e2e-fact-1", "10.000000")
        .await
        .expect("insert pending usage fact");
    insert_usage_fact(&ctx.pool, 2, USER_ID, "settle-e2e-fact-2", "50.000000")
        .await
        .expect("insert pending usage fact");

    let settlement = PostgresUsageSettlementStore::new(
        ctx.pool.clone(),
        postgres_account_ledger_append_port(ctx.pool.clone()),
    );
    let outcome = settlement
        .settle_pending_usage(settlement_command(100))
        .await
        .expect("settle pending usage");

    assert_eq!(2, outcome.settled_count);
    assert_eq!(0, outcome.failed_count);
    assert_eq!(
        4_200_000_000, outcome.debited_tokens,
        "60.00 USD at 70 tokens per unit in micro-points (USD→CNY 7 × 10 points/CNY × 1e6)"
    );

    let (status, settled_at) = usage_fact_settlement(&ctx.pool, 1).await;
    assert_eq!(2, status, "usage fact must be marked settled");
    assert!(
        settled_at.is_some(),
        "successful settlement must record settled_at"
    );

    let balance = token_bank_balance(&ctx.pool, USER_ID).await;
    assert_eq!(
        800_000_000, balance,
        "wallet must be debited through the account ledger"
    );

    let debits = ledger_debit_total(&ctx.pool, USER_ID).await;
    assert_eq!(
        4_200_000_000, debits,
        "the batch debit must not be duplicated across the two requests"
    );
    let links = usage_ledger_links(&ctx.pool).await;
    assert_eq!(
        2,
        links.len(),
        "each usage fact must link to the ledger entry that settled it"
    );
    // Settlement appends one ledger entry per invocation request id (the
    // account idempotency contract keys `request_no` on the entry), so the two
    // facts here — different request ids — are settled by two distinct
    // entries. `ai_metering_usage_ledger_link` is the many-to-many link that
    // records which entry settled which fact, precisely so a single logical
    // settlement batch is not assumed to have one entry.
    assert_eq!(
        2,
        links
            .iter()
            .map(|(entry, _, _)| entry)
            .collect::<std::collections::BTreeSet<_>>()
            .len(),
        "each request keeps its own request-scoped ledger entry"
    );
    assert!(links
        .iter()
        .all(|(_, relation, request)| relation == "adjustment"
            && request.starts_with("settle-e2e-fact-")));

    ctx.cleanup().await;
}

#[tokio::test]
async fn settlement_marks_insufficient_balance_failed() {
    let Some(ctx) = PostgresTestContext::new("usage_settlement_insufficient").await else {
        return;
    };
    // No wallet exists for USER_ID + 1; a Debit on a missing account is an
    // insufficient-balance failure, not a phantom account creation.
    insert_usage_fact(&ctx.pool, 1, USER_ID + 1, "settle-e2e-poor-1", "5.000000")
        .await
        .expect("insert pending usage fact");

    let settlement = PostgresUsageSettlementStore::new(
        ctx.pool.clone(),
        postgres_account_ledger_append_port(ctx.pool.clone()),
    );
    let outcome = settlement
        .settle_pending_usage(settlement_command(100))
        .await
        .expect("settle pending usage");

    assert_eq!(0, outcome.settled_count);
    assert_eq!(1, outcome.failed_count);
    assert_eq!(0, outcome.debited_tokens);

    let row =
        sqlx::query("SELECT settlement_status, failure_code FROM ai_metering_usage WHERE id = 1")
            .fetch_one(&ctx.pool)
            .await
            .expect("read usage fact settlement state");
    assert_eq!(3_i32, row.get::<i32, _>("settlement_status"));
    assert_eq!(
        "INSUFFICIENT_TOKEN_BANK",
        row.get::<String, _>("failure_code")
    );

    ctx.cleanup().await;
}

#[tokio::test]
async fn settlement_replays_idempotently_without_double_debit() {
    let Some(ctx) = PostgresTestContext::new("usage_settlement_replay").await else {
        return;
    };
    credit_token_bank(&ctx.pool, USER_ID, "settle-e2e-credit-2", 2_000_000_000)
        .await
        .expect("credit token bank wallet");
    insert_usage_fact(&ctx.pool, 1, USER_ID, "settle-e2e-fact-3", "20.000000")
        .await
        .expect("insert pending usage fact");

    let settlement = PostgresUsageSettlementStore::new(
        ctx.pool.clone(),
        postgres_account_ledger_append_port(ctx.pool.clone()),
    );
    let first = settlement
        .settle_pending_usage(settlement_command(100))
        .await
        .expect("first settlement run");
    assert_eq!(1, first.settled_count);
    assert_eq!(
        1_400_000_000, first.debited_tokens,
        "20.00 USD at 70 tokens per unit in micro-points (USD→CNY 7 × 10 points/CNY × 1e6)"
    );

    // Second run must settle nothing and must not debit the wallet again.
    let second = settlement
        .settle_pending_usage(settlement_command(100))
        .await
        .expect("second settlement run");
    assert_eq!(0, second.settled_count);
    assert_eq!(0, second.debited_tokens);

    let balance = token_bank_balance(&ctx.pool, USER_ID).await;
    assert_eq!(600_000_000, balance, "wallet must be debited exactly once");
    let debits = ledger_debit_total(&ctx.pool, USER_ID).await;
    assert_eq!(
        1_400_000_000, debits,
        "only one usage_settlement ledger entry may exist"
    );
    assert_eq!(
        1,
        usage_ledger_links(&ctx.pool).await.len(),
        "replay must not duplicate usage ledger links"
    );

    ctx.cleanup().await;
}

#[tokio::test]
async fn concurrent_settlement_debits_the_wallet_once() {
    let Some(ctx) = PostgresTestContext::new("usage_settlement_concurrent").await else {
        return;
    };
    credit_token_bank(
        &ctx.pool,
        USER_ID,
        "settle-e2e-concurrent-credit",
        2_000_000_000,
    )
    .await
    .expect("credit token bank wallet");
    insert_usage_fact(
        &ctx.pool,
        1,
        USER_ID,
        "settle-e2e-concurrent-fact",
        "20.000000",
    )
    .await
    .expect("insert pending usage fact");

    let settlement = PostgresUsageSettlementStore::new(
        ctx.pool.clone(),
        postgres_account_ledger_append_port(ctx.pool.clone()),
    );
    let left = settlement.clone();
    let right = settlement.clone();
    let (first, second) = tokio::join!(
        left.settle_pending_usage(settlement_command(100)),
        right.settle_pending_usage(settlement_command(100))
    );
    let first = first.expect("first concurrent settlement");
    let second = second.expect("second concurrent settlement");
    assert_eq!(
        1,
        first.settled_count + second.settled_count,
        "only one concurrent settlement may claim the usage fact"
    );
    assert_eq!(
        1_400_000_000,
        first.debited_tokens + second.debited_tokens,
        "20 USD must debit exactly 1.4B micro-points once"
    );

    let balance = token_bank_balance(&ctx.pool, USER_ID).await;
    assert_eq!(
        600_000_000, balance,
        "concurrent settlement must not double-debit"
    );
    let debits = ledger_debit_total(&ctx.pool, USER_ID).await;
    assert_eq!(1_400_000_000, debits, "exactly one debit ledger entry");

    ctx.cleanup().await;
}

#[tokio::test]
async fn hold_partial_capture_is_atomic_and_returns_the_unused_reservation() {
    let Some(ctx) = PostgresTestContext::new("hold_partial_capture").await else {
        return;
    };
    credit_token_bank(
        &ctx.pool,
        USER_ID,
        "hold-partial-capture-credit",
        1_000_000_000,
    )
    .await
    .expect("credit token bank wallet");
    let account_id: i64 = sqlx::query_scalar(
        r#"
        SELECT id FROM acct_account
        WHERE tenant_id = $1 AND organization_id = $2 AND owner_type = 'USER'
          AND owner_id = $3 AND asset_code = 'token_bank' AND account_purpose = 'GENERAL'
          AND status = 1
        "#,
    )
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .bind(USER_ID)
    .fetch_one(&ctx.pool)
    .await
    .expect("read token bank account id");

    let store = postgres_commerce_account_store(ctx.pool.clone());
    let create = CreateAccountHoldCommand::new(
        &TENANT_ID.to_string(),
        Some(&ORGANIZATION_ID.to_string()),
        &account_id.to_string(),
        &USER_ID.to_string(),
        CommerceAccountAssetType::TokenBank,
        CommerceMoney::new("300000000").expect("hold money"),
        "gateway_invocation_billing",
        "cloudrouter:hold-partial:precharge",
        "gateway",
        &USER_ID.to_string(),
        "cloudrouter:hold-partial:precharge",
        "cloudrouter:hold-partial:precharge",
        None,
    )
    .expect("create hold command")
    .with_account_subject("USER", "GENERAL");
    let hold = store
        .create_account_hold(
            create,
            CommerceRequestHash::new(&sha256_hash(b"hold-partial-create")).unwrap(),
        )
        .await
        .expect("create hold");

    let settle = SettleAccountHoldCommand::new(
        &TENANT_ID.to_string(),
        &hold.hold.uuid,
        "gateway_invocation_billing",
        "cloudrouter:hold-partial:consumption",
        "cloudrouter:hold-partial:consumption",
        "cloudrouter:hold-partial:consumption",
    )
    .expect("settle command")
    .with_settled_amount("200000000")
    .expect("partial capture amount");
    store
        .settle_account_hold(
            settle,
            CommerceRequestHash::new(&sha256_hash(b"hold-partial-settle-200000000")).unwrap(),
        )
        .await
        .expect("settle hold");

    let (available, frozen): (i64, i64) =
        sqlx::query_as("SELECT available_amount, frozen_amount FROM acct_account WHERE id = $1")
            .bind(account_id)
            .fetch_one(&ctx.pool)
            .await
            .expect("read account balances");
    assert_eq!(800_000_000, available, "unused 100 points must return");
    assert_eq!(0, frozen, "hold must be fully unfrozen");

    let ledger_debit: i64 = sqlx::query_scalar(
        "SELECT CAST(COALESCE(SUM(amount), 0) AS BIGINT) FROM acct_ledger_entry \
         WHERE tenant_id = $1 AND business_no = 'cloudrouter:hold-partial:consumption'",
    )
    .bind(TENANT_ID)
    .fetch_one(&ctx.pool)
    .await
    .expect("read hold capture ledger");
    assert_eq!(
        200_000_000, ledger_debit,
        "only the captured amount is debited"
    );

    ctx.cleanup().await;
}

#[tokio::test]
async fn concurrent_hold_capture_debits_once() {
    let Some(ctx) = PostgresTestContext::new("hold_concurrent_capture").await else {
        return;
    };
    credit_token_bank(
        &ctx.pool,
        USER_ID,
        "hold-concurrent-capture-credit",
        1_000_000_000,
    )
    .await
    .expect("credit token bank wallet");
    let account_id: i64 = sqlx::query_scalar(
        r#"
        SELECT id FROM acct_account
        WHERE tenant_id = $1 AND organization_id = $2 AND owner_type = 'USER'
          AND owner_id = $3 AND asset_code = 'token_bank' AND account_purpose = 'GENERAL'
          AND status = 1
        "#,
    )
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .bind(USER_ID)
    .fetch_one(&ctx.pool)
    .await
    .expect("read token bank account id");

    let store = postgres_commerce_account_store(ctx.pool.clone());
    let create = CreateAccountHoldCommand::new(
        &TENANT_ID.to_string(),
        Some(&ORGANIZATION_ID.to_string()),
        &account_id.to_string(),
        &USER_ID.to_string(),
        CommerceAccountAssetType::TokenBank,
        CommerceMoney::new("300000000").expect("hold money"),
        "gateway_invocation_billing",
        "cloudrouter:hold-concurrent:precharge",
        "gateway",
        &USER_ID.to_string(),
        "cloudrouter:hold-concurrent:precharge",
        "cloudrouter:hold-concurrent:precharge",
        None,
    )
    .expect("create hold command")
    .with_account_subject("USER", "GENERAL");
    let hold = store
        .create_account_hold(
            create,
            CommerceRequestHash::new(&sha256_hash(b"hold-concurrent-create")).unwrap(),
        )
        .await
        .expect("create hold");

    let settle = SettleAccountHoldCommand::new(
        &TENANT_ID.to_string(),
        &hold.hold.uuid,
        "gateway_invocation_billing",
        "cloudrouter:hold-concurrent:consumption",
        "cloudrouter:hold-concurrent:consumption",
        "cloudrouter:hold-concurrent:consumption",
    )
    .expect("settle command")
    .with_settled_amount("200000000")
    .expect("partial capture amount");
    let hash = CommerceRequestHash::new(&sha256_hash(b"hold-concurrent-settle")).unwrap();
    let left = store.settle_account_hold(settle.clone(), hash.clone());
    let right = store.settle_account_hold(settle.clone(), hash.clone());
    let (first, second) = tokio::join!(left, right);
    first.expect("first concurrent hold capture");
    // A concurrent duplicate may observe the account service's in-flight
    // idempotency lock instead of replaying. That is a transient,
    // caller-healable signal; the invariant under test is that no second debit
    // is committed, so a locked replay is an acceptable outcome. Idempotent
    // replay after a completed request is covered by
    // `settlement_replays_idempotently_without_double_debit`.
    match second {
        Ok(_) => {}
        Err(error) if error.kind() == &CommerceServiceErrorKind::Locked => {}
        Err(error) => panic!("second concurrent hold capture: {error:?}"),
    }

    let (available, frozen): (i64, i64) =
        sqlx::query_as("SELECT available_amount, frozen_amount FROM acct_account WHERE id = $1")
            .bind(account_id)
            .fetch_one(&ctx.pool)
            .await
            .expect("read account balances");
    assert_eq!(800_000_000, available, "only 200 points may be captured");
    assert_eq!(0, frozen, "hold must be fully unfrozen");

    let ledger_debit: i64 = sqlx::query_scalar(
        "SELECT CAST(COALESCE(SUM(amount), 0) AS BIGINT) FROM acct_ledger_entry \
         WHERE tenant_id = $1 AND business_no = 'cloudrouter:hold-concurrent:consumption'",
    )
    .bind(TENANT_ID)
    .fetch_one(&ctx.pool)
    .await
    .expect("read hold capture ledger");
    assert_eq!(200_000_000, ledger_debit, "only one capture ledger entry");

    let settled_amount: i64 = sqlx::query_scalar(
        "SELECT settled_amount FROM acct_hold WHERE tenant_id = $1 AND uuid = $2",
    )
    .bind(TENANT_ID)
    .bind(&hold.hold.uuid)
    .fetch_one(&ctx.pool)
    .await
    .expect("read hold settled amount");
    assert_eq!(200_000_000, settled_amount);

    ctx.cleanup().await;
}

#[tokio::test]
async fn concurrent_holds_cannot_overdraw_the_wallet() {
    let Some(ctx) = PostgresTestContext::new("hold_concurrent_overdraft").await else {
        return;
    };
    credit_token_bank(&ctx.pool, USER_ID, "hold-overdraft-credit", 1_000_000_000)
        .await
        .expect("credit token bank wallet");
    let account_id: i64 = sqlx::query_scalar(
        r#"
        SELECT id FROM acct_account
        WHERE tenant_id = $1 AND organization_id = $2 AND owner_type = 'USER'
          AND owner_id = $3 AND asset_code = 'token_bank' AND account_purpose = 'GENERAL'
          AND status = 1
        "#,
    )
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .bind(USER_ID)
    .fetch_one(&ctx.pool)
    .await
    .expect("read token bank account id");

    let store = postgres_commerce_account_store(ctx.pool.clone());
    let create = |suffix: &str| {
        CreateAccountHoldCommand::new(
            &TENANT_ID.to_string(),
            Some(&ORGANIZATION_ID.to_string()),
            &account_id.to_string(),
            &USER_ID.to_string(),
            CommerceAccountAssetType::TokenBank,
            CommerceMoney::new("600000000").expect("hold money"),
            "gateway_invocation_billing",
            &format!("cloudrouter:hold-overdraft-{suffix}:precharge"),
            "gateway",
            &USER_ID.to_string(),
            &format!("cloudrouter:hold-overdraft-{suffix}:precharge"),
            &format!("cloudrouter:hold-overdraft-{suffix}:precharge"),
            None,
        )
        .expect("create hold command")
        .with_account_subject("USER", "GENERAL")
    };
    let left = store.create_account_hold(
        create("a"),
        CommerceRequestHash::new(&sha256_hash(b"hold-overdraft-a")).unwrap(),
    );
    let right = store.create_account_hold(
        create("b"),
        CommerceRequestHash::new(&sha256_hash(b"hold-overdraft-b")).unwrap(),
    );
    let (first, second) = tokio::join!(left, right);
    assert!(
        first.is_ok() ^ second.is_ok(),
        "exactly one concurrent 600 hold may fit in a 1000 wallet"
    );

    let (available, frozen): (i64, i64) =
        sqlx::query_as("SELECT available_amount, frozen_amount FROM acct_account WHERE id = $1")
            .bind(account_id)
            .fetch_one(&ctx.pool)
            .await
            .expect("read account balances");
    assert_eq!(400_000_000, available, "only one hold may be funded");
    assert_eq!(600_000_000, frozen, "only one hold may be frozen");

    ctx.cleanup().await;
}

#[tokio::test]
async fn settlement_recovers_after_sync_ledger_commit_without_double_debit() {
    let Some(ctx) = PostgresTestContext::new("usage_settlement_sync_recovery").await else {
        return;
    };
    credit_token_bank(
        &ctx.pool,
        USER_ID,
        "settle-e2e-sync-recovery-credit",
        1_000_000_000,
    )
    .await
    .expect("credit token bank wallet");
    let request_id = "settle-e2e-sync-recovery";
    insert_usage_fact(&ctx.pool, 1, USER_ID, request_id, "20.000000")
        .await
        .expect("insert pending usage fact");

    // Model the failure window after synchronous account settlement commits
    // but before the usage fact status update. The worker must discover this
    // deterministic request-scoped ledger entry and only finish the status
    // transition, without appending a second debit. The production sync path
    // writes the plain request id as `request_no` and the marker string as
    // `business_no`; `has_existing_request_settlement` matches on both.
    append_token_bank_ledger_with_request_no(
        &ctx.pool,
        USER_ID,
        CommerceLedgerDirection::Debit,
        200_000_000,
        "gateway_invocation_billing",
        &format!("cloudrouter:{request_id}:postpaid"),
        request_id,
    )
    .await
    .expect("append existing synchronous settlement");

    let settlement = PostgresUsageSettlementStore::new(
        ctx.pool.clone(),
        postgres_account_ledger_append_port(ctx.pool.clone()),
    );
    let outcome = settlement
        .settle_pending_usage(settlement_command(100))
        .await
        .expect("settle pending usage");

    assert_eq!(1, outcome.settled_count);
    assert_eq!(0, outcome.debited_tokens);
    assert_eq!(800_000_000, token_bank_balance(&ctx.pool, USER_ID).await);

    ctx.cleanup().await;
}

#[tokio::test]
async fn settlement_defers_zero_amount_groups() {
    let Some(ctx) = PostgresTestContext::new("usage_settlement_zero").await else {
        return;
    };
    insert_usage_fact(&ctx.pool, 1, USER_ID, "settle-e2e-zero-1", "0.0000000001")
        .await
        .expect("insert sub-point usage fact");

    let settlement = PostgresUsageSettlementStore::new(
        ctx.pool.clone(),
        postgres_account_ledger_append_port(ctx.pool.clone()),
    );
    let outcome = settlement
        .settle_pending_usage(settlement_command(100))
        .await
        .expect("settle pending usage");

    assert_eq!(0, outcome.settled_count);
    assert_eq!(0, outcome.failed_count);
    assert_eq!(0, outcome.debited_tokens);

    let (status, _) = usage_fact_settlement(&ctx.pool, 1).await;
    assert_eq!(
        0, status,
        "sub-point usage facts must stay pending for deferral until they aggregate"
    );

    ctx.cleanup().await;
}

#[tokio::test]
async fn settlement_marks_exact_zero_amount_as_settled() {
    let Some(ctx) = PostgresTestContext::new("usage_settlement_exact_zero").await else {
        return;
    };
    insert_usage_fact(&ctx.pool, 1, USER_ID, "settle-e2e-exact-zero", "0")
        .await
        .expect("insert exact zero usage fact");

    let settlement = PostgresUsageSettlementStore::new(
        ctx.pool.clone(),
        postgres_account_ledger_append_port(ctx.pool.clone()),
    );
    let outcome = settlement
        .settle_pending_usage(settlement_command(100))
        .await
        .expect("settle exact zero usage");

    assert_eq!(1, outcome.settled_count);
    assert_eq!(0, outcome.failed_count);
    assert_eq!(0, outcome.debited_tokens);
    let (status, _) = usage_fact_settlement(&ctx.pool, 1).await;
    assert_eq!(2, status, "zero-priced facts must leave the pending queue");

    ctx.cleanup().await;
}

#[tokio::test]
async fn settlement_recovers_after_async_adjustment_without_double_credit() {
    let Some(ctx) = PostgresTestContext::new("usage_settlement_async_recovery").await else {
        return;
    };
    credit_token_bank(
        &ctx.pool,
        USER_ID,
        "settle-e2e-async-recovery-credit",
        1_000_000_000,
    )
    .await
    .expect("credit token bank wallet");
    let request_id = "settle-e2e-async-recovery";
    insert_usage_fact(&ctx.pool, 1, USER_ID, request_id, "20.000000")
        .await
        .expect("insert pending usage fact");

    // Model an asynchronous precharge (300 tokens) followed by a committed
    // 100-token refund where the worker crashed before marking usage settled.
    append_token_bank_ledger_with_request_no(
        &ctx.pool,
        USER_ID,
        CommerceLedgerDirection::Debit,
        300_000_000,
        "gateway_invocation_billing",
        &format!("cloudrouter:{request_id}:precharge"),
        request_id,
    )
    .await
    .expect("append precharge");
    append_token_bank_ledger_with_request_no(
        &ctx.pool,
        USER_ID,
        CommerceLedgerDirection::Credit,
        100_000_000,
        "usage_settlement",
        &format!("cloudrouter:{request_id}:async-adjust-credit"),
        request_id,
    )
    .await
    .expect("append existing async adjustment");

    let settlement = PostgresUsageSettlementStore::new(
        ctx.pool.clone(),
        postgres_account_ledger_append_port(ctx.pool.clone()),
    );
    let outcome = settlement
        .settle_pending_usage(settlement_command(100))
        .await
        .expect("recover async settlement");

    assert_eq!(1, outcome.settled_count);
    assert_eq!(0, outcome.debited_tokens);
    assert_eq!(800_000_000, token_bank_balance(&ctx.pool, USER_ID).await);
    let (status, _) = usage_fact_settlement(&ctx.pool, 1).await;
    assert_eq!(2, status);

    ctx.cleanup().await;
}

#[tokio::test]
async fn settlement_flushes_positive_micro_amount_after_bounded_wait() {
    let Some(ctx) = PostgresTestContext::new("usage_settlement_micro_flush").await else {
        return;
    };
    credit_token_bank(&ctx.pool, USER_ID, "settle-e2e-micro-credit", 10_000_000)
        .await
        .expect("credit token bank wallet");
    insert_usage_fact(
        &ctx.pool,
        1,
        USER_ID,
        "settle-e2e-micro-old",
        "0.0000000001",
    )
    .await
    .expect("insert pending micro usage fact");
    sqlx::query(
        "UPDATE ai_metering_usage SET occurred_at = CURRENT_TIMESTAMP - interval '16 minutes' WHERE id = 1",
    )
    .execute(&ctx.pool)
    .await
    .expect("age micro usage fact");

    let settlement = PostgresUsageSettlementStore::new(
        ctx.pool.clone(),
        postgres_account_ledger_append_port(ctx.pool.clone()),
    );
    let outcome = settlement
        .settle_pending_usage(settlement_command(100))
        .await
        .expect("settle pending usage");

    assert_eq!(1, outcome.settled_count);
    assert_eq!(1, outcome.debited_tokens);
    assert_eq!(9_999_999, token_bank_balance(&ctx.pool, USER_ID).await);

    ctx.cleanup().await;
}

#[tokio::test]
async fn settlement_marks_shadow_charge_lines_settled_in_the_same_transaction() {
    let Some(ctx) = PostgresTestContext::new("usage_settlement_charge_line").await else {
        return;
    };
    credit_token_bank(&ctx.pool, USER_ID, "settle-e2e-credit-3", 1_000_000_000)
        .await
        .expect("credit token bank wallet");
    insert_usage_fact(&ctx.pool, 1, USER_ID, "settle-e2e-charge-1", "10.000000")
        .await
        .expect("insert pending usage fact");
    insert_billing_ledger_chain(&ctx.pool, "settle-e2e-charge-1")
        .await
        .expect("insert shadow measurement, decision, and charge line");

    let settlement = PostgresUsageSettlementStore::new(
        ctx.pool.clone(),
        postgres_account_ledger_append_port(ctx.pool.clone()),
    );
    let outcome = settlement
        .settle_pending_usage(settlement_command(100))
        .await
        .expect("settle pending usage");

    assert_eq!(1, outcome.settled_count);
    assert_eq!(0, outcome.failed_count);

    let row = sqlx::query(
        r#"
        SELECT charge_status, settlement_id, settled_at
        FROM cloudrouter_charge_line
        WHERE id = 1
        "#,
    )
    .fetch_one(&ctx.pool)
    .await
    .expect("read charge line settlement state");
    assert_eq!(
        "settled",
        row.get::<String, _>("charge_status"),
        "rated charge line must be settled together with its usage fact"
    );
    assert_eq!(
        1_i64,
        row.get::<i64, _>("settlement_id"),
        "charge line settlement must reference the settled usage fact"
    );
    assert!(
        row.get::<Option<DateTime<Utc>>, _>("settled_at").is_some(),
        "settled charge line must record settled_at"
    );

    ctx.cleanup().await;
}

#[tokio::test]
async fn settlement_terminal_failure_marks_shadow_charge_lines_failed() {
    let Some(ctx) = PostgresTestContext::new("usage_settlement_charge_line_failed").await else {
        return;
    };
    // An unparseable amount is a terminal failure that must mirror onto the
    // shadow charge line so the new ledger never shows it as pending forever.
    insert_usage_fact(&ctx.pool, 1, USER_ID, "settle-e2e-charge-bad", "NaN")
        .await
        .expect("insert malformed pending usage fact");
    insert_billing_ledger_chain(&ctx.pool, "settle-e2e-charge-bad")
        .await
        .expect("insert shadow measurement, decision, and charge line");

    let settlement = PostgresUsageSettlementStore::new(
        ctx.pool.clone(),
        postgres_account_ledger_append_port(ctx.pool.clone()),
    );
    let outcome = settlement
        .settle_pending_usage(settlement_command(100))
        .await
        .expect("settle pending usage");

    assert_eq!(0, outcome.settled_count);
    assert_eq!(1, outcome.failed_count);

    let row = sqlx::query("SELECT charge_status FROM cloudrouter_charge_line WHERE id = 1")
        .fetch_one(&ctx.pool)
        .await
        .expect("read charge line settlement state");
    assert_eq!(
        "failed",
        row.get::<String, _>("charge_status"),
        "terminally failed usage facts must mark the shadow charge line failed"
    );

    ctx.cleanup().await;
}

fn settlement_command(limit: i64) -> UsageSettlementCommand {
    UsageSettlementCommand {
        tenant_id: TENANT_ID,
        organization_id: ORGANIZATION_ID,
        limit,
        requested_at: "2026-08-06T00:00:00Z".to_owned(),
    }
}

async fn credit_token_bank(
    pool: &PgPool,
    user_id: i64,
    idempotency_key: &str,
    tokens: i64,
) -> Result<(), String> {
    append_token_bank_ledger(
        pool,
        user_id,
        CommerceLedgerDirection::Credit,
        tokens,
        "token_bank_recharge",
        idempotency_key,
    )
    .await
}

async fn append_token_bank_ledger(
    pool: &PgPool,
    user_id: i64,
    direction: CommerceLedgerDirection,
    tokens: i64,
    business_type: &str,
    transaction_no: &str,
) -> Result<(), String> {
    append_token_bank_ledger_with_request_no(
        pool,
        user_id,
        direction,
        tokens,
        business_type,
        transaction_no,
        transaction_no,
    )
    .await
}

async fn append_token_bank_ledger_with_request_no(
    pool: &PgPool,
    user_id: i64,
    direction: CommerceLedgerDirection,
    tokens: i64,
    business_type: &str,
    transaction_no: &str,
    request_no: &str,
) -> Result<(), String> {
    let store = postgres_account_ledger_append_port(pool.clone());
    let append = AppendLedgerEntryCommand {
        tenant_id: TENANT_ID.to_string(),
        organization_id: Some(ORGANIZATION_ID.to_string()),
        owner_user_id: user_id.to_string(),
        account_id: String::new(),
        asset_type: CommerceAccountAssetType::TokenBank,
        currency_code: Some("TOKEN_BANK".to_owned()),
        direction,
        amount: CommerceMoney::new(&tokens.to_string()).map_err(|error| error.to_string())?,
        business_type: business_type.to_owned(),
        transaction_no: transaction_no.to_owned(),
        request_no: request_no.to_owned(),
        idempotency_key: transaction_no.to_owned(),
        owner_type: None,
        account_purpose: None,
        expires_at: None,
        reversed_ledger_id: None,
        fencing_key: None,
        fence_resource_id: None,
        token_bank_source_type: None,
        token_bank_source_id: None,
        token_bank_posting_ref: None,
        token_bank_cap_eligible: false,
    };
    let digest = sha256_hash(transaction_no.as_bytes());
    let request_hash =
        CommerceRequestHash::new(&digest).map_err(|error| error.message().to_owned())?;
    store
        .append_ledger_entry(append, request_hash)
        .await
        .map(|_| ())
        .map_err(|error| error.message().to_owned())
}

async fn insert_usage_fact(
    pool: &PgPool,
    id: i64,
    user_id: i64,
    request_id: &str,
    amount: &str,
) -> Result<(), sqlx::Error> {
    // `ai_metering_usage` requires an explicit attribution triple since
    // `0059_usage_attribution_contract` dropped the historical defaults, so the
    // fixture states the same `not_applicable` attribution that the gateway
    // usage recorder writes for a request it could not resolve to a seat. The
    // scalar columns and the bounded snapshot must agree, per
    // `ck_ai_metering_usage_attribution`.
    let organization_id = ORGANIZATION_ID;
    sqlx::query(
        r#"
        INSERT INTO ai_metering_usage
            (id, uuid, tenant_id, organization_id, user_id, request_id, idempotency_key,
             status, catalog_key, usage_type, billing_meter_code, billable_quantity,
             currency, customer_charge_amount, occurred_at, settlement_status,
             authorization_organization_id, billing_organization_id,
             usage_attribution_status, seat_attribution_status,
             usage_attribution_schema_version, usage_attribution_snapshot)
        VALUES
            ($1, $2, $3, $4, $5, $6, $6, 1, 'gpt-4o', 1, 'tokens', 1, 'USD', CAST($7 AS NUMERIC),
             CURRENT_TIMESTAMP, 0,
             $8, $9,
             'not_applicable', 'not_applicable', '1.0',
             jsonb_build_object(
                 'schemaVersion', '1.0',
                 'status', 'not_applicable',
                 'seatStatus', 'not_applicable',
                 'authorizationOrganizationId', CAST($8 AS TEXT),
                 'billingOrganizationId', CAST($9 AS TEXT)
             ))
        "#,
    )
    .bind(id)
    .bind(format!("uuid-{request_id}"))
    .bind(TENANT_ID)
    .bind(organization_id)
    .bind(user_id)
    .bind(request_id)
    .bind(amount)
    .bind(organization_id)
    .bind(organization_id)
    .execute(pool)
    .await?;
    sqlx::query(
        r#"
        INSERT INTO ai_metering_usage_detail
            (usage_id, tenant_id, organization_id, pricing_snapshot,
             usage_attribution_snapshot, metadata, created_at, updated_at)
        VALUES ($1, $2, $3, '{}'::jsonb,
                jsonb_build_object(
                    'schemaVersion', '1.0',
                    'status', 'not_applicable',
                    'seatStatus', 'not_applicable',
                    'authorizationOrganizationId', CAST($2 AS TEXT),
                    'billingOrganizationId', CAST($2 AS TEXT)
                ),
                '{}'::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (usage_id) DO NOTHING
        "#,
    )
    .bind(id)
    .bind(organization_id)
    .bind(organization_id)
    .execute(pool)
    .await?;
    Ok(())
}

/// Persists the shadow-write billing chain that the gateway usage recorder
/// writes in one transaction: usage measurement -> rating decision -> charge
/// line. `invocation_id` mirrors the gateway request id so the settlement
/// store can link the charge line back to the `ai_metering_usage` fact.
async fn insert_billing_ledger_chain(pool: &PgPool, request_id: &str) -> Result<(), sqlx::Error> {
    // Global (tenant 0) pricing identities referenced by the rated decision.
    sqlx::query(
        r#"
        INSERT INTO pricing_price_book
            (id, uuid, tenant_id, organization_id, namespace_code, price_book_code,
             price_book_version, price_side, source_system, vendor_code, region_code,
             source_catalog_version, source_hash, lifecycle_state, currency_code,
             effective_from)
        VALUES (1, 'book-uuid-1', 0, 0, 'models', 'models.global.official', '1',
                'official_reference', 'sdkwork_models', 'openai', 'global', '1',
                'hash-1', 'active', 'USD', '2026-01-01T00:00:00Z')
        "#,
    )
    .execute(&mut *pool.acquire().await?)
    .await?;
    sqlx::query(
        r#"
        INSERT INTO pricing_rate
            (id, uuid, tenant_id, organization_id, price_book_id, rate_code, rate_hash,
             product_code, product_kind, product_display_name, operation_code,
             operation_kind, operation_display_name, meter_code, meter_display_name,
             quantity_kind, unit_code, vendor_code, provider_code, region_code,
             resource_type, resource_code, catalog_key, billability, charge_timing,
             calculation_mode, quantity_aggregation, unit_size, unit_price,
             minimum_quantity, currency_code, conditions, tiers, priority, effective_from,
             source_url, source_observed_at)
        VALUES (1, 'rate-uuid-1', 0, 0, 1, 'rate-1', 'rate-hash-1', 'models.chat',
                'chat', 'Chat', 'inference.generate', 'inference', 'Generate', 'tokens',
                'Tokens', 'count', 'token', 'openai', 'openai', 'global', 'model',
                'gpt-4o', 'openai/gpt-4o', 'chargeable', 'usage_reported', 'per_unit',
                'sum', 1, 10, 0, 'USD', '[]'::jsonb, '[]'::jsonb, 1,
                '2026-01-01T00:00:00Z', 'https://example.test/pricing',
                '2026-01-01T00:00:00Z')
        "#,
    )
    .execute(&mut *pool.acquire().await?)
    .await?;
    sqlx::query(
        r#"
        INSERT INTO cloudrouter_pricing_plan
            (id, uuid, tenant_id, organization_id, plan_code, plan_name,
             base_price_side, currency_code, fallback_policy, rounding_mode,
             minimum_charge_amount, effective_from)
        VALUES (1, 'plan-uuid-1', 0, 0, 'default', 'Default',
                'official_reference', 'USD', 'fail_closed', 'half_up', 0,
                '2026-01-01T00:00:00Z')
        "#,
    )
    .execute(&mut *pool.acquire().await?)
    .await?;
    sqlx::query(
        r#"
        INSERT INTO cloudrouter_pricing_rule
            (id, uuid, tenant_id, organization_id, pricing_plan_id, rule_code,
             formula_mode, multiplier, markup_amount, priority, effective_from)
        VALUES (1, 'rule-uuid-1', 0, 0, 1, 'plan-default',
                'multiplier_markup', 1, 0, 1, '2026-01-01T00:00:00Z')
        "#,
    )
    .execute(&mut *pool.acquire().await?)
    .await?;
    sqlx::query(
        r#"
        INSERT INTO cloudrouter_account_rate_card
            (id, uuid, tenant_id, organization_id, subject_type, subject_code,
             pricing_plan_tenant_id, pricing_plan_organization_id, pricing_plan_id,
             priority, effective_from)
        VALUES (1, 'card-uuid-1', 0, 0, 'default', 'default', 0, 0, 1, 1,
                '2026-01-01T00:00:00Z')
        "#,
    )
    .execute(&mut *pool.acquire().await?)
    .await?;

    let mut connection = pool.acquire().await?;
    sqlx::query(
        r#"
        INSERT INTO cloudrouter_usage_measurement
            (id, uuid, tenant_id, organization_id, invocation_id, measurement_key,
             product_code, operation_code, meter_code, vendor_code, quantity,
             unit_code, measurement_source, dimensions_json, occurred_at)
        VALUES (1, 'meas-uuid-1', $1, $2, $3, 'tokens:1', 'models.chat',
                'inference.generate', 'tokens', 'openai', 1, 'token',
                'provider_response', '{}'::jsonb, CURRENT_TIMESTAMP)
        "#,
    )
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .bind(request_id)
    .execute(&mut *connection)
    .await?;
    sqlx::query(
        r#"
        INSERT INTO cloudrouter_rating_decision
            (id, uuid, tenant_id, organization_id, invocation_id, measurement_id,
             decision_status, billability, reason_code, strategy_code,
             calculation_mode, charge_timing, quantity_aggregation,
             price_book_tenant_id, price_book_organization_id, price_book_id, rate_id,
             account_rate_card_tenant_id, account_rate_card_organization_id,
             account_rate_card_id, pricing_plan_tenant_id, pricing_plan_organization_id,
             pricing_plan_id, pricing_rule_id, measured_quantity, rated_quantity,
             unit_size, reference_unit_price, unit_price, reference_amount, amount,
             currency_code, billing_components, pricing_snapshot, decided_at)
        VALUES (1, 'decision-uuid-1', $1, $2, $3, 1, 'rated', 'chargeable',
                'price_service_rated', 'token_usage', 'per_unit', 'usage_reported',
                'sum', 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 1, 1,
                10, 10, 10, 10, 'USD', '{}'::jsonb, '{}'::jsonb, CURRENT_TIMESTAMP)
        "#,
    )
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .bind(request_id)
    .execute(&mut *connection)
    .await?;
    sqlx::query(
        r#"
        INSERT INTO cloudrouter_rating_decision_detail
            (decision_id, tenant_id, organization_id, pricing_snapshot, metadata,
             created_at, updated_at)
        VALUES (1, $1, $2, '{}'::jsonb, '{}'::jsonb,
                CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (decision_id) DO NOTHING
        "#,
    )
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .execute(&mut *connection)
    .await?;
    sqlx::query(
        r#"
        INSERT INTO cloudrouter_charge_line
            (id, uuid, tenant_id, organization_id, invocation_id, rating_decision_id,
             charge_status, product_code, operation_code, meter_code, quantity,
             reference_amount, cost_amount, amount, currency_code, charged_at)
        VALUES (1, 'charge-uuid-1', $1, $2, $3, 1, 'rated', 'models.chat',
                'inference.generate', 'tokens', 1, 10, 0, 10, 'USD', CURRENT_TIMESTAMP)
        "#,
    )
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .bind(request_id)
    .execute(&mut *connection)
    .await?;
    Ok(())
}

async fn usage_fact_settlement(pool: &PgPool, id: i64) -> (i32, Option<String>) {
    let row =
        sqlx::query("SELECT settlement_status, settled_at FROM ai_metering_usage WHERE id = $1")
            .bind(id)
            .fetch_one(pool)
            .await
            .expect("read usage fact settlement state");
    let settled_at = row
        .try_get::<Option<DateTime<Utc>>, _>("settled_at")
        .ok()
        .flatten()
        .map(|value| value.to_rfc3339());
    (row.get::<i32, _>("settlement_status"), settled_at)
}

async fn usage_ledger_links(pool: &PgPool) -> Vec<(String, String, String)> {
    let rows = sqlx::query(
        r#"
        SELECT ledger_entry_id, relation_type, request_id
        FROM ai_metering_usage_ledger_link
        WHERE tenant_id = $1 AND organization_id = $2
        ORDER BY usage_id, ledger_entry_id, relation_type
        "#,
    )
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .fetch_all(pool)
    .await
    .expect("read usage ledger links");
    rows.into_iter()
        .map(|row| {
            (
                row.get("ledger_entry_id"),
                row.get("relation_type"),
                row.get("request_id"),
            )
        })
        .collect()
}

async fn token_bank_balance(pool: &PgPool, user_id: i64) -> i64 {
    let row = sqlx::query(
        r#"
        SELECT available_amount
        FROM acct_account
        WHERE tenant_id = $1
          AND organization_id = $2
          AND owner_type = 'USER'
          AND owner_id = $3
          AND asset_code = 'token_bank'
          AND account_purpose = 'GENERAL'
          AND status = 1
        "#,
    )
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .bind(user_id)
    .fetch_one(pool)
    .await
    .expect("read token bank wallet balance");
    row.get::<i64, _>("available_amount")
}

async fn ledger_debit_total(pool: &PgPool, user_id: i64) -> i64 {
    let row = sqlx::query(
        r#"
        SELECT CAST(COALESCE(SUM(amount), 0) AS BIGINT) AS total
        FROM acct_ledger_entry
        WHERE tenant_id = $1
          AND organization_id = $2
          AND owner_id = $3
          AND business_type = 'usage_settlement'
          AND direction = 'DEBIT'
        "#,
    )
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .bind(user_id)
    .fetch_one(pool)
    .await
    .expect("read usage settlement ledger entries");
    row.get::<i64, _>("total")
}

struct PostgresTestContext {
    pool: PgPool,
    database_url: String,
    schema: String,
}

impl PostgresTestContext {
    async fn new(label: &str) -> Option<Self> {
        env::set_var("SDKWORK_CLOUDROUTER_SNOWFLAKE_NODE_ID", "1");
        let _ = tracing_subscriber::fmt()
            .with_max_level(tracing::level_filters::LevelFilter::ERROR)
            .with_test_writer()
            .try_init();
        let database_url = match env::var(POSTGRES_TEST_DATABASE_URL) {
            Ok(value) if !value.trim().is_empty() => value,
            _ => {
                eprintln!(
                    "skipping usage settlement e2e test; set {POSTGRES_TEST_DATABASE_URL} to run it"
                );
                return None;
            }
        };
        let schema = format!("sdkwork_usage_settlement_e2e_{label}");
        let quoted_schema = quote_identifier(&schema);
        let admin_pool = PgPoolOptions::new()
            .max_connections(1)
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
        create_schema(&pool, &schema).await;

        Some(Self {
            pool,
            database_url,
            schema,
        })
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

async fn create_schema(pool: &PgPool, schema: &str) {
    // Apply every baseline on ONE pinned connection with an explicit
    // search_path: this machine's server default points at another schema, so
    // any statement that slips through with the default search_path would
    // silently create or resolve objects in the wrong schema.
    let mut connection = pool
        .acquire()
        .await
        .expect("acquire connection for baseline DDL");
    sqlx::query(sqlx::AssertSqlSafe(format!(
        "SET search_path TO {}",
        quote_identifier(schema)
    )))
    .execute(&mut *connection)
    .await
    .expect("set baseline search_path");
    // The canonical CloudRouter baseline includes pricing and billing tables.
    for baseline in [ACCOUNT_BASELINE, ORDER_BASELINE, CLOUDROUTER_BASELINE] {
        // Execute each baseline in one round trip. The files contain
        // dollar-quoted function bodies (`$con$ ... $con$`) whose inner
        // semicolons a naive `;` split truncates, which surfaced as
        // "unterminated dollar-quoted string"; the server parses the file
        // natively.
        if let Err(error) = sqlx::raw_sql(baseline).execute(&mut *connection).await {
            panic!("apply baseline DDL failed: {error}");
        }
    }
}

fn quote_identifier(identifier: &str) -> String {
    format!("\"{}\"", identifier.replace('"', "\"\""))
}
