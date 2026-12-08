//! Live-database probe for the admin analytics read model.
//!
//! Exercises the production query path (`PostgresAdminAnalyticsReadStore`)
//! against a real PostgreSQL database: the repeatable-read snapshot, the
//! per-request billable-usage materialisation, and all seven aggregates. A
//! regression in the materialisation or in the tenant-scoped ledger predicate
//! shows up as a wrong snapshot or a multi-second run instead of as a silent
//! production slowdown.
//!
//! Run:
//! `DATABASE_URL=postgresql://sdkwork_ai_dev:sdkworkdev123@127.0.0.1:5432/sdkwork_ai_dev?options=-csearch_path%3Dsdkwork_ai_dev%2Cpublic`
//! `cargo test -p sdkwork-cloudrouter-admin-analytics-repository-sqlx --test live_latency -- --ignored --nocapture`

use std::sync::Arc;
use std::time::{Duration, Instant};

use sdkwork_cloudrouter_admin_analytics_repository_sqlx::PostgresAdminAnalyticsReadStore;
use sdkwork_cloudrouter_router_service::application::{
    AdminReadModelCacheConfig, CachedAdminAnalyticsReadStore,
};
use sdkwork_cloudrouter_router_service::ports::{
    AdminAnalyticsQuery, AdminAnalyticsReadStore, AdminAnalyticsSubject, AdminAnalyticsTimeRange,
};
use sqlx::Row;

fn database_url() -> String {
    std::env::var("DATABASE_URL").unwrap_or_else(|_| {
        "postgresql://sdkwork_ai_dev:sdkworkdev123@127.0.0.1:5432/sdkwork_ai_dev?options=-csearch_path%3Dsdkwork_ai_dev%2Cpublic"
            .to_owned()
    })
}

#[tokio::test]
#[ignore = "requires a live PostgreSQL database with billable usage; run manually with DATABASE_URL set"]
async fn live_admin_analytics_overview_loads_and_reports_latency() {
    let pool = sqlx::PgPool::connect(&database_url())
        .await
        .expect("connect to the live database");
    let store = PostgresAdminAnalyticsReadStore::new(pool.clone());

    let row = sqlx::query(
        "SELECT tenant_id, organization_id \
         FROM cloudrouter_charge_line \
         WHERE status = 1 AND charged_at >= now() - interval '90 days' \
         GROUP BY tenant_id, organization_id \
         ORDER BY count(*) DESC \
         LIMIT 1",
    )
    .fetch_optional(&pool)
    .await
    .expect("discover a billable subject");
    let Some(row) = row else {
        eprintln!("NO BILLABLE CHARGE DATA FOUND - nothing to measure");
        return;
    };
    let (start_time, end_time) = AdminAnalyticsTimeRange::Monthly.default_window();
    let query = AdminAnalyticsQuery {
        subject: AdminAnalyticsSubject {
            tenant_id: row.get(0),
            organization_id: row.get(1),
            operator_id: 1,
            operator_type: 1,
        },
        time_range: AdminAnalyticsTimeRange::Monthly,
        start_time,
        end_time,
        limit: 10,
        window_is_default: true,
    };

    let started = Instant::now();
    let snapshot = store
        .load_admin_analytics(query.clone())
        .await
        .expect("admin analytics overview load");
    eprintln!(
        "cold run: {} ms (requests={}, trend={}, user_rankings={}, model_rankings={}, model_distribution={}, modality_distribution={})",
        started.elapsed().as_millis(),
        snapshot.summary.total_requests,
        snapshot.trend.len(),
        snapshot.user_rankings.points.len(),
        snapshot.model_rankings.points.len(),
        snapshot.model_distribution.len(),
        snapshot.modality_distribution.len(),
    );

    for run in 0..3 {
        let started = Instant::now();
        store
            .load_admin_analytics(query.clone())
            .await
            .expect("admin analytics overview load");
        eprintln!("warm run {run}: {} ms", started.elapsed().as_millis());
    }

    assert!(
        snapshot.summary.total_requests >= 0,
        "total requests is a non-negative count"
    );
    assert!(
        snapshot.user_rankings.points.len() <= 10,
        "user rankings honour the requested limit"
    );
    assert!(
        snapshot.model_rankings.points.len() <= 10,
        "model rankings honour the requested limit"
    );
    assert!(
        snapshot.trend.len() <= 30,
        "the trend is bounded to the latest 30 buckets"
    );

    // The gateway wraps this store in the process-local read-model cache; a
    // cache hit must be a memory clone, not another origin load.
    let cached = CachedAdminAnalyticsReadStore::new(
        Arc::new(PostgresAdminAnalyticsReadStore::new(pool.clone())),
        AdminReadModelCacheConfig {
            fresh_ttl: Duration::from_secs(60),
            stale_ttl: Duration::from_secs(60),
            max_entries: 16,
            hot_window: Duration::ZERO,
            refresh_interval: Duration::ZERO,
            max_hot_refreshes: 1,
        },
    );
    cached
        .load_admin_analytics(query.clone())
        .await
        .expect("cache warmup");
    let started = Instant::now();
    for _ in 0..100 {
        cached
            .load_admin_analytics(query.clone())
            .await
            .expect("cache hit");
    }
    let elapsed = started.elapsed();
    eprintln!(
        "100 cached reads: {:.2} ms total ({:.3} ms each)",
        elapsed.as_secs_f64() * 1000.0,
        elapsed.as_secs_f64() * 10.0
    );
    assert_eq!(1, cached.metrics().origin_loads);
    assert!(
        elapsed < Duration::from_millis(500),
        "100 cache hits took {elapsed:?}, expected memory-only reads"
    );
}
