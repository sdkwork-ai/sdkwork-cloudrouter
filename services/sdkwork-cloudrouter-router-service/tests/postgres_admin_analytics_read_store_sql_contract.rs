const POSTGRES_ADMIN_ANALYTICS_READ_STORE: &str = include_str!(
    "../../../crates/sdkwork-cloudrouter-admin-analytics-repository-sqlx/src/postgres.rs"
);

fn compact_sql(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn assert_sql_contains(sql: &str, expected: &str) {
    let actual = compact_sql(sql);
    let compact_expected = compact_sql(expected);
    assert!(
        actual.contains(&compact_expected),
        "Postgres admin analytics SQL must contain `{expected}`"
    );
}

#[test]
fn postgres_admin_analytics_read_store_uses_usage_fact_aligned_failed_request_windows() {
    for expected in [
        "COUNT(DISTINCT CASE WHEN failed_request.request_id IS NULL THEN NULL ELSE usage.request_id END) AS failed_requests",
        "AND NULLIF(request_id, '') IS NOT NULL",
        "AND started_at IS NOT NULL",
        "AND started_at >= $3::timestamptz",
        "AND started_at <= $4::timestamptz",
        "AND failed_request.request_id = usage.request_id",
        "AND failed_request.organization_id IS NOT DISTINCT FROM usage.organization_id",
        "AND usage.occurred_at >= $3::timestamptz",
        "AND usage.occurred_at <= $4::timestamptz",
    ] {
        assert_sql_contains(POSTGRES_ADMIN_ANALYTICS_READ_STORE, expected);
    }

    let actual = compact_sql(POSTGRES_ADMIN_ANALYTICS_READ_STORE);
    assert!(
        !actual.contains("$3::text IS NULL") && !actual.contains("$4::text IS NULL"),
        "Postgres analytics SQL must always execute within an API-validated bounded time window"
    );
}

#[test]
fn postgres_admin_analytics_read_store_buckets_trend_by_requested_time_range() {
    for expected in [
        "fn postgres_period_expression(time_range: AdminAnalyticsTimeRange) -> &'static str",
        "to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:00')",
        "to_char(occurred_at AT TIME ZONE 'UTC', 'IYYY-\\\"W\\\"IW')",
        "to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM')",
        "to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY')",
        "to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD')",
        "let period_expr = postgres_period_expression(time_range);",
        "GROUP BY time_bucket",
        "ORDER BY time_bucket DESC",
        "LIMIT 30",
        ") recent_buckets ORDER BY time_bucket ASC",
    ] {
        assert_sql_contains(POSTGRES_ADMIN_ANALYTICS_READ_STORE, expected);
    }
}

#[test]
fn postgres_admin_analytics_read_store_uses_one_repeatable_read_snapshot() {
    for expected in [
        "let mut transaction = pool .begin()",
        "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ",
        "let start_time = query.start_time.as_str();",
        "let end_time = query.end_time.as_str();",
        "transaction .commit()",
    ] {
        assert_sql_contains(POSTGRES_ADMIN_ANALYTICS_READ_STORE, expected);
    }
}

#[test]
fn postgres_admin_analytics_read_store_materialises_the_usage_union_once() {
    let actual = compact_sql(POSTGRES_ADMIN_ANALYTICS_READ_STORE);
    for expected in [
        "CREATE TEMP TABLE cloudrouter_admin_billable_usage ON COMMIT DROP AS",
        "CREATE TEMP TABLE cloudrouter_admin_failed_request ON COMMIT DROP AS",
        "WITH billable_usage AS (SELECT * FROM {BILLABLE_USAGE_TEMP_TABLE})",
        "LEFT JOIN {FAILED_REQUEST_TEMP_TABLE} failed_request",
        "materialize_billable_usage(",
        "materialize_failed_requests(",
    ] {
        assert_sql_contains(POSTGRES_ADMIN_ANALYTICS_READ_STORE, expected);
    }
    assert!(
        !actual.contains("WITH billable_usage AS MATERIALIZED"),
        "the union is materialised into a temporary table instead of a per-statement CTE"
    );
}

#[test]
fn postgres_admin_analytics_read_store_bounds_rankings_and_user_distributions() {
    for expected in [
        "if !(3..=50).contains(&query.limit)",
        "WHERE points_rank <= $5",
        "WHERE tokens_rank <= $5",
        "WHERE requests_rank <= $5",
        ".collect::<BTreeSet<_>>()",
        "if user_ids.is_empty() { return Ok(Vec::new()); }",
        "= ANY($5::text[])",
        "ROW_NUMBER() OVER ( PARTITION BY user_id ORDER BY value DESC, name ASC ) AS rn",
    ] {
        assert_sql_contains(POSTGRES_ADMIN_ANALYTICS_READ_STORE, expected);
    }

    let actual = compact_sql(POSTGRES_ADMIN_ANALYTICS_READ_STORE);
    assert!(
        actual.contains("points_sort DESC")
            && actual.contains("total_tokens_sort DESC")
            && actual.contains("request_count_sort DESC"),
        "Postgres analytics rankings must sort by numeric aggregate aliases, not text projections"
    );
}

#[test]
fn postgres_admin_analytics_read_store_ranks_each_dimension_in_one_aggregate_pass() {
    let actual = compact_sql(POSTGRES_ADMIN_ANALYTICS_READ_STORE);
    for expected in [
        "ROW_NUMBER() OVER (ORDER BY {USER_POINTS_ORDER}) AS points_rank",
        "ROW_NUMBER() OVER (ORDER BY {USER_TOKENS_ORDER}) AS tokens_rank",
        "ROW_NUMBER() OVER (ORDER BY {USER_REQUESTS_ORDER}) AS requests_rank",
        "ROW_NUMBER() OVER (ORDER BY {MODEL_POINTS_ORDER}) AS points_rank",
        "ROW_NUMBER() OVER (ORDER BY {MODEL_TOKENS_ORDER}) AS tokens_rank",
        "ROW_NUMBER() OVER (ORDER BY {MODEL_REQUESTS_ORDER}) AS requests_rank",
        "agg AS MATERIALIZED",
    ] {
        assert_sql_contains(POSTGRES_ADMIN_ANALYTICS_READ_STORE, expected);
    }
    assert!(
        !actual.contains("order_by: &'static str"),
        "each ranking dimension must aggregate once; per-ordering statements re-ran the aggregate pass"
    );
    assert!(
        2 <= actual.matches("FROM billable_usage").count(),
        "rankings must read the shared billable usage CTE"
    );
    // Materialising the union itself defeats the occurred_at predicate pushdown
    // into the 30-day charge-line scan (measured ~1.45x slower on 1.5M rows), so
    // only the aggregated stage may be materialised.
    assert!(
        !actual.contains("WITH billable_usage AS MATERIALIZED"),
        "the billable usage CTE must stay inline so occurred_at pushes into the scan"
    );
}

#[test]
fn postgres_admin_analytics_read_store_keeps_sqlite_aligned_usage_fact_fallbacks() {
    for expected in [
        "COUNT(DISTINCT COALESCE(CAST(NULLIF(owner_id, 0) AS TEXT), CAST(NULLIF(user_id, 0) AS TEXT), NULLIF(owner_name_snapshot, ''), 'unknown')) AS total_users",
        "COUNT(DISTINCT COALESCE(CAST(NULLIF(owner_id, 0) AS TEXT), CAST(NULLIF(user_id, 0) AS TEXT), NULLIF(owner_name_snapshot, ''), 'unknown')) AS users",
        "COALESCE(CAST(NULLIF(owner_id, 0) AS TEXT), CAST(NULLIF(user_id, 0) AS TEXT), NULLIF(owner_name_snapshot, ''), 'unknown') AS user_id",
        "{USER_NAME} AS user_name",
        "COUNT(DISTINCT {USER_GROUP_KEY}) AS user_count",
        "CAST(COALESCE(SUM(COALESCE(upstream_cost_amount, 0)), 0) AS TEXT) AS upstream_cost",
        "COALESCE(modality, 0) AS modality",
        "GROUP BY COALESCE(modality, 0)",
    ] {
        assert_sql_contains(POSTGRES_ADMIN_ANALYTICS_READ_STORE, expected);
    }

    let actual = compact_sql(POSTGRES_ADMIN_ANALYTICS_READ_STORE);
    assert!(
        !actual.contains("AND user_id IS NOT NULL"),
        "Postgres analytics SQL must not drop anonymous usage rows"
    );
    assert!(
        !actual.contains("AND modality IS NOT NULL"),
        "Postgres analytics SQL must not drop unknown modality usage rows"
    );
    assert!(
        !actual.contains("COALESCE(user_id, 0)"),
        "Postgres analytics SQL must not render null user ownership as display value 0"
    );
    assert!(
        actual.contains("NULLIF(user_id, 0)"),
        "Postgres analytics SQL must treat persisted user_id=0 as unknown ownership"
    );
}

#[test]
fn postgres_admin_analytics_read_store_binds_the_resolved_organization_exactly() {
    for expected in [
        "WHERE usage.tenant_id = $1 AND usage.organization_id = $2",
        "AND c.tenant_id = $1 AND c.organization_id = $2",
        "AND legacy.tenant_id = $1 AND legacy.organization_id = $2",
        "WHERE tenant_id = $1 AND organization_id = $2",
    ] {
        assert_sql_contains(POSTGRES_ADMIN_ANALYTICS_READ_STORE, expected);
    }

    let actual = compact_sql(POSTGRES_ADMIN_ANALYTICS_READ_STORE);
    for widening in [
        "usage.organization_id = $2 OR",
        "c.organization_id = $2 OR",
        "legacy.organization_id = $2 OR",
        "organization_id = $2 OR",
        "organization_id = 0",
        "organization_id = '0'",
        "organization_id IN (",
    ] {
        assert!(
            !actual.contains(widening),
            "Postgres analytics usage reads must bind the resolved organization exactly, not widen with `{widening}`"
        );
    }
    assert!(
        !actual.contains("usage.tenant_id = 0"),
        "Postgres analytics SQL must not include platform-global usage facts"
    );
}

#[test]
fn postgres_admin_analytics_read_store_does_not_filter_billable_usage_by_missing_status() {
    let actual = compact_sql(POSTGRES_ADMIN_ANALYTICS_READ_STORE);
    assert!(
        actual.contains("WITH billable_usage AS"),
        "Postgres analytics SQL must project billable usage through the charge/legacy CTE"
    );
    assert!(
        !actual.contains("WHERE usage.status = 1") && !actual.contains("AND usage.status = 1"),
        "Postgres analytics SQL must not filter billable_usage by status; status is applied inside the CTE"
    );
}

#[test]
fn postgres_admin_analytics_read_store_bounds_the_shared_cte_by_the_requested_window() {
    for expected in [
        "AND c.charged_at >= $3::timestamptz",
        "AND c.charged_at <= $4::timestamptz",
        "AND legacy.occurred_at >= $3::timestamptz",
        "AND legacy.occurred_at <= $4::timestamptz",
    ] {
        assert_sql_contains(POSTGRES_ADMIN_ANALYTICS_READ_STORE, expected);
    }
}
