const POSTGRES_ADMIN_DASHBOARD_READ_STORE: &str = include_str!(
    "../../../crates/sdkwork-cloudrouter-admin-dashboard-repository-sqlx/src/postgres.rs"
);

fn compact_sql(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[test]
fn postgres_admin_dashboard_read_store_builds_every_section_from_the_shared_cte() {
    let actual = compact_sql(POSTGRES_ADMIN_DASHBOARD_READ_STORE);
    assert!(
        actual.contains("WITH billable_usage AS ({BILLABLE_USAGE_SELECT})"),
        "each section is a single reference to the billable usage CTE"
    );
    // Each section reads the CTE once, so materialising it would block the
    // occurred_at predicate pushdown into the charge-line scan. Cross-section
    // reuse comes from running the sections concurrently instead.
    assert!(
        !actual.contains("WITH billable_usage AS MATERIALIZED"),
        "the dashboard must not materialise a single-reference billable usage CTE"
    );

    let section_queries = [
        "billable_usage_query(LOAD_USER_CONSUMPTION)",
        "billable_usage_query(LOAD_MULTIMODAL)",
        "billable_usage_query(LOAD_TRAFFIC)",
        "billable_usage_query(LOAD_MODEL_DISTRIBUTION)",
        "billable_usage_query(LOAD_RECENT_USAGE)",
    ];
    for expected in section_queries {
        assert!(
            actual.contains(expected),
            "dashboard section must be built through `{expected}`"
        );
    }
}

#[test]
fn postgres_admin_dashboard_read_store_runs_independent_sections_concurrently() {
    let actual = compact_sql(POSTGRES_ADMIN_DASHBOARD_READ_STORE);
    assert!(
        actual.contains("tokio::try_join!("),
        "the dashboard sections must run concurrently instead of as a serial chain"
    );
    for expected in [
        "load_active_users(&self.pool, tenant_id, organization_id)",
        "load_user_consumption(&self.pool, tenant_id, organization_id)",
        "load_multimodal(&self.pool, tenant_id, organization_id)",
        "load_traffic(&self.pool, tenant_id, organization_id)",
        "load_model_distribution(&self.pool, tenant_id, organization_id)",
    ] {
        assert!(
            actual.contains(expected),
            "the concurrent dashboard batch must include `{expected}`"
        );
    }
}

#[test]
fn postgres_admin_dashboard_read_store_bounds_the_usage_window_in_the_cte() {
    let actual = compact_sql(POSTGRES_ADMIN_DASHBOARD_READ_STORE);
    for expected in [
        "AND c.charged_at >= now() - interval '90 days'",
        "AND legacy.occurred_at >= now() - interval '90 days'",
        "AND request_id IN (",
        "LIMIT 200",
    ] {
        assert!(
            actual.contains(expected),
            "the dashboard CTE (and its recent-usage window) must bound the scan with `{expected}`"
        );
    }
}
