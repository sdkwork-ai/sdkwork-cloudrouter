//! Live-PostgreSQL contract for the admin request-record keyset read model.
//!
//! The endpoint used to rank the whole tenant with `ROW_NUMBER()`, count with
//! `COUNT(*) OVER()`, and page with `OFFSET`. It now pages by the
//! `(started_at, id)` keyset. This test proves the cursor actually advances and
//! that the filters still restrict the page.
//!
//! Skipped unless `SDKWORK_DATABASE_URL` is set.

use std::env;
use std::time::{SystemTime, UNIX_EPOCH};

use sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::PostgresAdminRecordStore;
use sdkwork_cloudrouter_router_service::ports::{
    AdminRecordCursor, AdminRecordStore, AdminRecordSubject, AdminRecordSummaryBatchQuery,
    AdminRecordSummaryQuery, ListAdminRecordLogsQuery,
};
use sqlx::postgres::PgPoolOptions;
use sqlx::PgPool;

const POSTGRES_TEST_DATABASE_URL: &str = "SDKWORK_DATABASE_URL";
const BASELINE: &str =
    include_str!("../../../database/ddl/baseline/postgres/0001_cloudrouter_baseline.sql");
const TENANT_ID: i64 = 100_001;
const ORGANIZATION_ID: i64 = 0;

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
                    "skipping admin record keyset test; set {POSTGRES_TEST_DATABASE_URL} to run it"
                );
                return None;
            }
        };
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("clock is after the epoch")
            .as_nanos();
        let schema = format!("cloudrouter_admin_record_{label}_{nanos}");
        let quoted_schema = quote_identifier(&schema);
        let admin_pool = PgPoolOptions::new()
            .max_connections(1)
            .connect(&database_url)
            .await
            .expect("connect admin pool");
        sqlx::query(sqlx::AssertSqlSafe(format!(
            "DROP SCHEMA IF EXISTS {quoted_schema} CASCADE"
        )))
        .execute(&admin_pool)
        .await
        .expect("drop test schema");
        sqlx::query(sqlx::AssertSqlSafe(format!(
            "CREATE SCHEMA {quoted_schema}"
        )))
        .execute(&admin_pool)
        .await
        .expect("create test schema");
        admin_pool.close().await;

        let schema_for_connections = schema.clone();
        let pool = PgPoolOptions::new()
            .max_connections(2)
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
            .expect("connect scoped pool");
        sqlx::raw_sql(BASELINE)
            .execute(&pool)
            .await
            .expect("apply root baseline");
        // `iam_user` is owned by the federated IAM module and is created before
        // the router module baseline in production; the record read model only
        // projects its display columns.
        sqlx::raw_sql(
            r#"
            CREATE TABLE IF NOT EXISTS iam_user (
                tenant_id TEXT NOT NULL,
                id TEXT NOT NULL,
                display_name TEXT,
                email TEXT,
                username TEXT
            );
            "#,
        )
        .execute(&pool)
        .await
        .expect("create iam_user projection");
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
            .expect("connect admin pool for cleanup");
        sqlx::query(sqlx::AssertSqlSafe(format!(
            "DROP SCHEMA IF EXISTS {} CASCADE",
            quote_identifier(&schema)
        )))
        .execute(&admin_pool)
        .await
        .expect("drop test schema");
        admin_pool.close().await;
    }
}

fn quote_identifier(value: &str) -> String {
    format!("\"{}\"", value.replace('"', "\"\""))
}

fn subject() -> AdminRecordSubject {
    AdminRecordSubject {
        tenant_id: TENANT_ID,
        organization_id: ORGANIZATION_ID,
        operator_id: 30,
        operator_type: 1,
    }
}

fn query(page_size: i64, cursor: Option<AdminRecordCursor>) -> ListAdminRecordLogsQuery {
    ListAdminRecordLogsQuery {
        subject: subject(),
        page_size,
        cursor,
        user: None,
        token: None,
        model: None,
        seat_id: None,
        enterprise_order_id: None,
        membership_seat_assignment_id: None,
        organization_member_id: None,
    }
}

async fn seed_trace(
    pool: &PgPool,
    id: i64,
    request_id: &str,
    user_id: i64,
    owner: &str,
    started_at: &str,
    http_status: i32,
) {
    sqlx::query(
        r#"
        INSERT INTO ai_metering_request_trace
            (id, uuid, tenant_id, organization_id, user_id, request_id, attempt_no,
             status, started_at, created_at, owner_name_snapshot, http_status,
             http_method, request_path, requested_model, provider_model, metadata,
             usage_attribution_status, seat_attribution_status,
             usage_attribution_schema_version)
        VALUES ($1, $2, $3, $4, $5, $6, 1, 1, $7::timestamptz, $7::timestamptz,
                $8, $9, 'POST', '/v1/chat/completions', 'gpt-4o-mini', 'gpt-4o-mini',
                '{"userAgent":"Mozilla/5.0"}'::jsonb,
                'legacy_unresolved', 'legacy_unresolved', '1')
        "#,
    )
    .bind(id)
    .bind(format!("trace-{id}"))
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .bind(user_id)
    .bind(request_id)
    .bind(started_at)
    .bind(owner)
    .bind(http_status)
    .execute(pool)
    .await
    .expect("seed request trace");
    sqlx::query(
        r#"
        INSERT INTO ai_metering_request_trace_detail
            (request_trace_id, tenant_id, organization_id, usage_attribution_snapshot,
             metadata, created_at, updated_at)
        VALUES ($1, $2, $3, NULL, '{"userAgent":"Mozilla/5.0"}'::jsonb,
                CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        "#,
    )
    .bind(id)
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .execute(pool)
    .await
    .expect("seed request trace detail");
}

async fn sync_trace_detail_snapshot(pool: &PgPool, id: i64, snapshot: &str) {
    sqlx::query(
        r#"
        INSERT INTO ai_metering_request_trace_detail
            (request_trace_id, tenant_id, organization_id, usage_attribution_snapshot,
             metadata, created_at, updated_at)
        VALUES ($1, $2, $3, $4::jsonb, '{}'::jsonb,
                CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (request_trace_id) DO UPDATE SET
            usage_attribution_snapshot = excluded.usage_attribution_snapshot,
            updated_at = CURRENT_TIMESTAMP
        "#,
    )
    .bind(id)
    .bind(TENANT_ID)
    .bind(ORGANIZATION_ID)
    .bind(snapshot)
    .execute(pool)
    .await
    .expect("sync request trace detail snapshot");
}

async fn mark_unresolved_trace(pool: &PgPool, id: i64) {
    sqlx::query(
        r#"
        UPDATE ai_metering_request_trace
           SET authorization_organization_id = 700,
               enterprise_order_id = 'enterprise-order-1',
               usage_attribution_status = 'unresolved',
               seat_attribution_status = 'unresolved',
               usage_attribution_snapshot =
                   '{"schemaVersion":"1","status":"unresolved","seatStatus":"unresolved"}'::jsonb
         WHERE id = $1
        "#,
    )
    .bind(id)
    .execute(pool)
    .await
    .expect("mark unresolved attribution");
    sync_trace_detail_snapshot(
        pool,
        id,
        r#"{"schemaVersion":"1","status":"unresolved","seatStatus":"unresolved"}"#,
    )
    .await;
}

#[tokio::test]
async fn admin_record_store_pages_by_keyset_and_keeps_filters() {
    let _ = tracing_subscriber::fmt()
        .with_max_level(tracing::Level::ERROR)
        .with_test_writer()
        .try_init();
    let Some(context) = PostgresTestContext::new("keyset").await else {
        return;
    };
    seed_trace(
        &context.pool,
        1,
        "req-1",
        30,
        "Owner One",
        "2026-01-01T00:00:00Z",
        200,
    )
    .await;
    seed_trace(
        &context.pool,
        2,
        "req-2",
        31,
        "Owner Two",
        "2026-01-01T00:01:00Z",
        500,
    )
    .await;
    seed_trace(
        &context.pool,
        3,
        "req-3",
        30,
        "Owner One",
        "2026-01-01T00:02:00Z",
        200,
    )
    .await;

    let store = PostgresAdminRecordStore::new(context.pool.clone());
    let first = store
        .list_logs(query(2, None))
        .await
        .expect("first record page");
    assert_eq!(2, first.items.len());
    assert_eq!("req-3", first.items[0].gateway_request_id);
    assert_eq!("req-2", first.items[1].gateway_request_id);
    assert!(first.has_more, "three traces with page_size=2 must page");
    let cursor = first.next_cursor.expect("first page must expose a cursor");

    let second = store
        .list_logs(query(2, Some(cursor)))
        .await
        .expect("second record page");
    assert_eq!(1, second.items.len());
    assert_eq!("req-1", second.items[0].gateway_request_id);
    assert!(!second.has_more);
    assert!(second.next_cursor.is_none());

    let mut filtered = query(10, None);
    filtered.user = Some("owner one".to_owned());
    let filtered_page = store
        .list_logs(filtered)
        .await
        .expect("filtered record page");
    assert_eq!(2, filtered_page.items.len());
    assert_eq!("req-3", filtered_page.items[0].gateway_request_id);
    assert_eq!("req-1", filtered_page.items[1].gateway_request_id);

    context.cleanup().await;
}

#[tokio::test]
async fn admin_record_store_scopes_cross_org_attribution_and_filters_seats() {
    let Some(context) = PostgresTestContext::new("seat_attribution").await else {
        return;
    };
    seed_trace(
        &context.pool,
        11,
        "req-seat-1",
        30,
        "Owner One",
        "2026-01-01T00:00:00Z",
        200,
    )
    .await;
    seed_trace(
        &context.pool,
        12,
        "req-seat-2",
        31,
        "Owner Two",
        "2026-01-01T00:01:00Z",
        200,
    )
    .await;
    for (id, seat_id, organization_member_id) in [
        (11, "seat-1", "org-member-1"),
        (12, "seat-2", "org-member-2"),
    ] {
        sqlx::query(
            r#"
            UPDATE ai_metering_request_trace
               SET authorization_organization_id = 700,
                   billing_organization_id = 900,
                   application_id = 'deploy-app-1',
                   enterprise_order_id = 'enterprise-order-1',
                   seat_id = $2,
                   organization_member_id = $3,
                   seat_assigned_at_epoch_millis = 1000,
                   seat_allocation_method = 'manual',
                   attribution_resolved_at_epoch_millis = 2000,
                   usage_attribution_status = 'resolved',
                   seat_attribution_status = 'resolved',
                   usage_attribution_snapshot =
                       '{"schemaVersion":"1","status":"resolved","seatStatus":"resolved"}'::jsonb
             WHERE id = $1
            "#,
        )
        .bind(id)
        .bind(seat_id)
        .bind(organization_member_id)
        .execute(&context.pool)
        .await
        .expect("seed attribution");
        sync_trace_detail_snapshot(
            &context.pool,
            id,
            r#"{"schemaVersion":"1","status":"resolved","seatStatus":"resolved"}"#,
        )
        .await;
    }

    let store = PostgresAdminRecordStore::new(context.pool.clone());
    let mut authorization_subject = query(10, None);
    authorization_subject.subject.organization_id = 700;
    let authorization_page = store
        .list_logs(authorization_subject)
        .await
        .expect("authorization organization page");
    assert_eq!(2, authorization_page.items.len());
    assert_eq!(
        Some("700".to_owned()),
        authorization_page.items[0]
            .attribution
            .authorization_organization_id
    );
    assert_eq!(
        Some("900".to_owned()),
        authorization_page.items[0]
            .attribution
            .billing_organization_id
    );

    let mut billing_subject = query(10, None);
    billing_subject.subject.organization_id = 900;
    assert_eq!(
        2,
        store.list_logs(billing_subject).await.unwrap().items.len()
    );

    let mut unrelated_subject = query(10, None);
    unrelated_subject.subject.organization_id = 800;
    assert!(store
        .list_logs(unrelated_subject)
        .await
        .expect("unrelated organization page")
        .items
        .is_empty());

    let mut seat_query = query(10, None);
    seat_query.subject.organization_id = 700;
    seat_query.seat_id = Some("seat-2".to_owned());
    seat_query.enterprise_order_id = Some("enterprise-order-1".to_owned());
    let seat_page = store
        .list_logs(seat_query)
        .await
        .expect("seat filtered page");
    assert_eq!(1, seat_page.items.len());
    assert_eq!("req-seat-2", seat_page.items[0].gateway_request_id);
    assert_eq!(
        Some("seat-2".to_owned()),
        seat_page.items[0].attribution.seat_id
    );
    assert_eq!(
        Some("org-member-2".to_owned()),
        seat_page.items[0].organization_member_id
    );

    let mut member_query = query(10, None);
    member_query.subject.organization_id = 700;
    member_query.organization_member_id = Some("org-member-1".to_owned());
    let member_page = store
        .list_logs(member_query)
        .await
        .expect("organization member filtered page");
    assert_eq!(1, member_page.items.len());
    assert_eq!("req-seat-1", member_page.items[0].gateway_request_id);
    assert_eq!(
        Some("org-member-1".to_owned()),
        member_page.items[0].organization_member_id
    );

    // One unresolved request in the seat-2 window from the seat user, plus two
    // decoys that must not be counted: one outside the seat window and one from
    // a different user.
    seed_trace(
        &context.pool,
        13,
        "req-seat-2-unresolved",
        31,
        "Owner Two",
        "2026-01-01T00:01:00Z",
        200,
    )
    .await;
    mark_unresolved_trace(&context.pool, 13).await;
    seed_trace(
        &context.pool,
        14,
        "req-seat-2-outside-window",
        31,
        "Owner Two",
        "2026-01-01T00:05:00Z",
        200,
    )
    .await;
    mark_unresolved_trace(&context.pool, 14).await;
    seed_trace(
        &context.pool,
        15,
        "req-seat-2-other-user",
        30,
        "Owner One",
        "2026-01-01T00:01:00Z",
        200,
    )
    .await;
    mark_unresolved_trace(&context.pool, 15).await;

    let summary = store
        .summarize_logs(AdminRecordSummaryQuery {
            subject: AdminRecordSubject {
                tenant_id: TENANT_ID,
                organization_id: 700,
                operator_id: 30,
                operator_type: 1,
            },
            user: None,
            seat_id: Some("seat-2".to_owned()),
            enterprise_order_id: Some("enterprise-order-1".to_owned()),
            membership_seat_assignment_id: None,
            organization_member_id: None,
        })
        .await
        .expect("seat summary");
    assert_eq!("seat-2", summary.seat_id);
    assert_eq!(2, summary.request_count);
    assert_eq!(1, summary.resolved_seat_request_count);
    assert_eq!(1, summary.unresolved_seat_request_count);

    context.cleanup().await;
}

async fn mark_membership_seat_trace(pool: &PgPool, id: i64, assignment_id: &str, seat_id: &str) {
    sqlx::query(
        r#"
        UPDATE ai_metering_request_trace
           SET authorization_organization_id = 700,
               billing_organization_id = 900,
               application_id = 'deploy-app-1',
               enterprise_order_id = 'enterprise-order-1',
               seat_id = $3,
               seat_assigned_at_epoch_millis = 1000,
               seat_allocation_method = 'manual',
               attribution_resolved_at_epoch_millis = 2000,
               membership_subscription_id = 'membership-subscription-1',
               membership_seat_assignment_id = $2,
               membership_seat_no = 1,
               membership_subscription_status = 'active',
               usage_attribution_status = 'resolved',
               seat_attribution_status = 'resolved',
               usage_attribution_snapshot =
                   '{"schemaVersion":"1","status":"resolved","seatStatus":"resolved"}'::jsonb
         WHERE id = $1
        "#,
    )
    .bind(id)
    .bind(assignment_id)
    .bind(seat_id)
    .execute(pool)
    .await
    .expect("mark membership seat attribution");
    sync_trace_detail_snapshot(
        pool,
        id,
        r#"{"schemaVersion":"1","status":"resolved","seatStatus":"resolved"}"#,
    )
    .await;
}

#[tokio::test]
async fn admin_record_store_batches_membership_seat_summaries_in_one_query() {
    let Some(context) = PostgresTestContext::new("membership_seat_batch").await else {
        return;
    };
    for (id, request_id, user_id, owner, started_at) in [
        (
            21,
            "req-batch-seat-1",
            30,
            "Owner One",
            "2026-01-01T00:01:00Z",
        ),
        (
            23,
            "req-batch-seat-2",
            31,
            "Owner Two",
            "2026-01-01T00:03:00Z",
        ),
    ] {
        seed_trace(
            &context.pool,
            id,
            request_id,
            user_id,
            owner,
            started_at,
            200,
        )
        .await;
    }
    mark_membership_seat_trace(&context.pool, 21, "membership-seat-1", "seat-1").await;
    mark_membership_seat_trace(&context.pool, 23, "membership-seat-2", "seat-2").await;
    for (id, request_id, user_id, owner, started_at) in [
        (
            22,
            "req-batch-seat-1-unresolved",
            30,
            "Owner One",
            "2026-01-01T00:01:00Z",
        ),
        (
            24,
            "req-batch-seat-2-unresolved",
            31,
            "Owner Two",
            "2026-01-01T00:03:00Z",
        ),
        (
            25,
            "req-batch-decoy",
            30,
            "Owner One",
            "2026-01-01T00:05:00Z",
        ),
    ] {
        seed_trace(
            &context.pool,
            id,
            request_id,
            user_id,
            owner,
            started_at,
            200,
        )
        .await;
        mark_unresolved_trace(&context.pool, id).await;
    }

    let store = PostgresAdminRecordStore::new(context.pool.clone());
    let summaries = store
        .summarize_membership_seats(AdminRecordSummaryBatchQuery {
            subject: AdminRecordSubject {
                tenant_id: TENANT_ID,
                organization_id: 700,
                operator_id: 30,
                operator_type: 1,
            },
            enterprise_order_id: Some("enterprise-order-1".to_owned()),
            membership_seat_assignment_ids: vec![
                "membership-seat-1".to_owned(),
                "membership-seat-2".to_owned(),
                "membership-seat-3".to_owned(),
            ],
        })
        .await
        .expect("batched membership seat summaries");
    assert_eq!(3, summaries.len());
    assert_eq!("membership-seat-1", summaries[0].seat_id);
    assert_eq!(2, summaries[0].request_count);
    assert_eq!(1, summaries[0].resolved_seat_request_count);
    assert_eq!(1, summaries[0].unresolved_seat_request_count);
    assert_eq!("membership-seat-2", summaries[1].seat_id);
    assert_eq!(2, summaries[1].request_count);
    assert_eq!(1, summaries[1].resolved_seat_request_count);
    assert_eq!(1, summaries[1].unresolved_seat_request_count);
    assert_eq!("membership-seat-3", summaries[2].seat_id);
    assert_eq!(0, summaries[2].request_count);
    assert_eq!(0, summaries[2].resolved_seat_request_count);
    assert_eq!(0, summaries[2].unresolved_seat_request_count);

    let single = store
        .summarize_logs(AdminRecordSummaryQuery {
            subject: AdminRecordSubject {
                tenant_id: TENANT_ID,
                organization_id: 700,
                operator_id: 30,
                operator_type: 1,
            },
            user: None,
            seat_id: None,
            enterprise_order_id: Some("enterprise-order-1".to_owned()),
            membership_seat_assignment_id: Some("membership-seat-2".to_owned()),
            organization_member_id: None,
        })
        .await
        .expect("single membership seat summary");
    assert_eq!(single, summaries[1]);

    context.cleanup().await;
}
