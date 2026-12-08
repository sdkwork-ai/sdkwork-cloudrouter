//! Live-database probe for the admin dashboard read model.
//!
//! Runs the exact production query path (`PostgresAdminDashboardReadStore`)
//! against a real PostgreSQL database and reports the per-run latency, so a
//! plan or index regression (for example a lost tenant predicate that turns the
//! ledger scan into a cross-tenant scan) surfaces here instead of as a slow
//! admin page.
//!
//! Run:
//! `DATABASE_URL=postgresql://sdkwork_ai_dev:sdkworkdev123@127.0.0.1:5432/sdkwork_ai_dev?options=-csearch_path%3Dsdkwork_ai_dev%2Cpublic`
//! `cargo test -p sdkwork-cloudrouter-admin-dashboard-repository-sqlx --test live_latency -- --ignored --nocapture`

use std::sync::Arc;
use std::time::{Duration, Instant};

use sdkwork_cloudrouter_admin_dashboard_repository_sqlx::PostgresAdminDashboardReadStore;
use sdkwork_cloudrouter_router_service::application::{
    AdminReadModelCacheConfig, CachedAdminDashboardReadStore,
};
use sdkwork_cloudrouter_router_service::ports::{
    AdminDashboardQuery, AdminDashboardReadStore, AdminDashboardSubject,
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
async fn live_admin_dashboard_overview_loads_and_reports_latency() {
    let pool = sqlx::PgPool::connect(&database_url())
        .await
        .expect("connect to the live database");
    let store = PostgresAdminDashboardReadStore::new(pool.clone());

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
    let subject = AdminDashboardSubject {
        tenant_id: row.get(0),
        organization_id: row.get(1),
        operator_id: 1,
        operator_type: 1,
    };
    let query = AdminDashboardQuery { subject };

    let started = Instant::now();
    let snapshot = store
        .load_dashboard(query)
        .await
        .expect("dashboard overview load");
    eprintln!(
        "cold run: {} ms (active_users={}, user_consumption={}, multimodal={}, traffic={}, model_distribution={}, recent_usage={})",
        started.elapsed().as_millis(),
        snapshot.active_users,
        snapshot.user_consumption.len(),
        snapshot.multimodal.len(),
        snapshot.traffic.len(),
        snapshot.model_distribution.len(),
        snapshot.recent_usage.len(),
    );

    for run in 0..3 {
        let started = Instant::now();
        store
            .load_dashboard(query)
            .await
            .expect("dashboard overview load");
        eprintln!("warm run {run}: {} ms", started.elapsed().as_millis());
    }

    assert!(snapshot.active_users >= 0);
    assert!(
        snapshot.traffic.len() <= 30,
        "traffic is bounded to 30 days"
    );
    assert!(
        snapshot.recent_usage.len() <= 10,
        "recent usage is bounded to 10 rows"
    );

    // The gateway wraps this store in the process-local read-model cache; a
    // cache hit must be a memory clone, not another origin load.
    let cached = CachedAdminDashboardReadStore::new(
        Arc::new(PostgresAdminDashboardReadStore::new(pool.clone())),
        AdminReadModelCacheConfig {
            fresh_ttl: Duration::from_secs(60),
            stale_ttl: Duration::from_secs(60),
            max_entries: 16,
            hot_window: Duration::ZERO,
            refresh_interval: Duration::ZERO,
            max_hot_refreshes: 1,
        },
    );
    cached.load_dashboard(query).await.expect("cache warmup");
    let started = Instant::now();
    for _ in 0..100 {
        cached.load_dashboard(query).await.expect("cache hit");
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
