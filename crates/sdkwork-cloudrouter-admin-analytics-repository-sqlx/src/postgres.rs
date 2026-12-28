use sdkwork_cloudrouter_router_service::domain::{DecimalValue, DomainError};
use std::collections::BTreeSet;

use sqlx::{PgConnection, PgPool, Row};

use crate::error::{store_error, RepositoryError, RepositoryResult};
use crate::modality;
use crate::snapshot::{
    build_snapshot, vendor_from_catalog_key, AnalyticsModelRankRow, AnalyticsPieRow,
    AnalyticsSnapshotInput, AnalyticsSummaryRow, AnalyticsTrendRow, AnalyticsUserRankRow, PI_LIMIT,
    USER_MODEL_LIMIT,
};
use crate::types::{
    AdminAnalyticsQuery, AdminAnalyticsReadFuture, AdminAnalyticsReadStore, AdminAnalyticsSnapshot,
    AdminAnalyticsTimeRange,
};

fn load_summary_sql() -> sqlx::AssertSqlSafe<String> {
    billable_usage_query(&format!(
        r#"
SELECT
    COUNT(DISTINCT COALESCE(CAST(NULLIF(owner_id, 0) AS TEXT), CAST(NULLIF(user_id, 0) AS TEXT), NULLIF(owner_name_snapshot, ''), 'unknown')) AS total_users,
    COUNT(DISTINCT COALESCE(CAST(NULLIF(owner_id, 0) AS TEXT), CAST(NULLIF(user_id, 0) AS TEXT), NULLIF(owner_name_snapshot, ''), 'unknown')) AS active_users,
    COUNT(DISTINCT COALESCE(NULLIF(model, ''), NULLIF(catalog_key, ''))) AS active_models,
    CAST(COALESCE(SUM(COALESCE(request_count, 1)), 0) AS TEXT) AS total_requests,
    COUNT(DISTINCT CASE WHEN failed_request.request_id IS NULL THEN NULL ELSE usage.request_id END) AS failed_requests,
    CAST(COALESCE(SUM(COALESCE(total_tokens, prompt_tokens + completion_tokens + cached_tokens, 0)), 0) AS TEXT) AS total_tokens,
    CAST(COALESCE(SUM(COALESCE(debit_points, 0)), 0) AS TEXT) AS total_points,
    CAST(COALESCE(SUM(COALESCE(upstream_cost_amount, 0)), 0) AS TEXT) AS upstream_cost
FROM billable_usage usage
LEFT JOIN {FAILED_REQUEST_TEMP_TABLE} failed_request
  ON failed_request.tenant_id = usage.tenant_id
 AND failed_request.organization_id IS NOT DISTINCT FROM usage.organization_id
 AND failed_request.request_id = usage.request_id
WHERE usage.tenant_id = $1
  AND usage.organization_id = $2
  AND usage.occurred_at >= $3::timestamptz
  AND usage.occurred_at <= $4::timestamptz
"#
    ))
}

/// Metric columns every ranking is aggregated from.
///
/// A ranking is an ordering choice over the same three per-user / per-model
/// aggregates, so carrying the aggregates into a single grouped stage lets the
/// three orderings read one aggregate pass instead of three.
const RANKING_AGGREGATES: &str = "
    COALESCE(SUM(COALESCE(request_count, 1)), 0) AS request_count_sort,
    CAST(COALESCE(SUM(COALESCE(request_count, 1)), 0) AS TEXT) AS request_count,
    COALESCE(SUM(COALESCE(total_tokens, prompt_tokens + completion_tokens + cached_tokens, 0)), 0) AS total_tokens_sort,
    CAST(COALESCE(SUM(COALESCE(total_tokens, prompt_tokens + completion_tokens + cached_tokens, 0)), 0) AS TEXT) AS total_tokens,
    COALESCE(SUM(COALESCE(debit_points, 0)), 0) AS points_sort,
    CAST(COALESCE(SUM(COALESCE(debit_points, 0)), 0) AS TEXT) AS points";

const BILLABLE_USAGE_SELECT: &str = r#"
WITH trace_snapshot AS MATERIALIZED (
    SELECT DISTINCT ON (trace.tenant_id, trace.organization_id, trace.request_id)
        trace.tenant_id,
        trace.organization_id,
        trace.request_id,
        trace.owner_name_snapshot
    FROM ai_metering_request_trace trace
    WHERE trace.status = 1
      AND trace.tenant_id = $1
      AND trace.organization_id = $2
    ORDER BY trace.tenant_id, trace.organization_id, trace.request_id,
             trace.started_at DESC NULLS LAST, trace.id DESC
)
SELECT
    c.invocation_id,
    COALESCE(NULLIF(c.request_id, ''), c.invocation_id) AS request_id,
    c.tenant_id,
    c.organization_id,
    c.user_id,
    c.user_id AS owner_id,
    COALESCE(
        NULLIF(trace_snapshot.owner_name_snapshot, ''),
        NULLIF(CAST(c.user_id AS TEXT), ''),
        'unknown'
    ) AS owner_name_snapshot,
    COALESCE(
        NULLIF(d.requested_model, ''),
        NULLIF(m.catalog_key, ''),
        'unknown'
    ) AS model,
    m.catalog_key,
    COALESCE((m.dimensions_json ->> 'modality')::integer, 0) AS modality,
    COALESCE((m.dimensions_json ->> 'promptTokens')::bigint, 0) AS prompt_tokens,
    COALESCE((m.dimensions_json ->> 'completionTokens')::bigint, 0) AS completion_tokens,
    COALESCE((m.dimensions_json ->> 'cachedTokens')::bigint, 0) AS cached_tokens,
    COALESCE((m.dimensions_json ->> 'totalTokens')::bigint, 0) AS total_tokens,
    COALESCE((m.dimensions_json ->> 'requestCount')::bigint, 0) AS request_count,
    c.amount AS customer_charge_amount,
    c.debit_points AS debit_points,
    c.cost_amount AS upstream_cost_amount,
    c.charged_at AS occurred_at
FROM cloudrouter_charge_line c
JOIN cloudrouter_rating_decision d
  ON d.tenant_id = c.tenant_id
 AND d.organization_id = c.organization_id
 AND d.id = c.rating_decision_id
JOIN cloudrouter_usage_measurement m
  ON m.tenant_id = d.tenant_id
 AND m.organization_id = d.organization_id
 AND m.id = d.measurement_id
LEFT JOIN trace_snapshot trace_snapshot
  ON trace_snapshot.tenant_id = c.tenant_id
 AND trace_snapshot.organization_id = c.organization_id
 AND trace_snapshot.request_id = c.request_id
WHERE c.status = 1
  AND c.charge_status IN ('rated', 'settled')
  AND c.amount > 0
  -- Bound the shared CTE by the requested window so the ledger index range
  -- scan (and the per-line trace lookup) never covers history outside it.
  AND c.charged_at >= $3::timestamptz
  AND c.charged_at <= $4::timestamptz
  -- Scope the branch to the caller's tenant/organization. Without it the CTE
  -- scans every tenant's ledger rows in the window and only filters afterwards
  -- in the outer query, which no index can drive.
  AND c.tenant_id = $1
  AND c.organization_id = $2
  AND d.status = 1
  AND d.decision_status = 'rated'
  AND d.billability = 'chargeable'
UNION ALL
SELECT
    COALESCE(NULLIF(legacy.request_id, ''), CAST(legacy.id AS TEXT)),
    COALESCE(NULLIF(legacy.request_id, ''), CAST(legacy.id AS TEXT)),
    legacy.tenant_id,
    legacy.organization_id,
    legacy.user_id,
    legacy.owner_id,
    COALESCE(NULLIF(legacy.owner_name_snapshot, ''), NULLIF(CAST(legacy.user_id AS TEXT), ''), 'unknown'),
    COALESCE(NULLIF(legacy.model, ''), NULLIF(legacy.catalog_key, ''), 'unknown'),
    legacy.catalog_key,
    COALESCE(legacy.modality, 0),
    COALESCE(legacy.prompt_tokens, 0),
    COALESCE(legacy.completion_tokens, 0),
    COALESCE(legacy.cached_tokens, 0),
    COALESCE(legacy.total_tokens, 0),
    COALESCE(legacy.request_count, 0),
    legacy.customer_charge_amount,
    legacy.debit_points,
    COALESCE(legacy.upstream_cost_amount, 0),
    legacy.occurred_at
FROM ai_metering_usage legacy
WHERE legacy.status = 1
  AND COALESCE(legacy.customer_charge_amount, 0) > 0
  AND legacy.occurred_at >= $3::timestamptz
  AND legacy.occurred_at <= $4::timestamptz
  AND legacy.tenant_id = $1
  AND legacy.organization_id = $2
  AND NOT EXISTS (
      SELECT 1
      FROM cloudrouter_rating_decision current_decision
      WHERE current_decision.tenant_id = legacy.tenant_id
        AND current_decision.organization_id = legacy.organization_id
        AND current_decision.invocation_id = legacy.request_id
        AND current_decision.status = 1
  )
"#;

/// Session temporary table that carries this request's billable usage rows.
///
/// The overview runs seven aggregates over the same charge/legacy union. Because
/// the union is a plain CTE, PostgreSQL inlines it into every statement, so each
/// aggregate paid for the ledger scan and its per-line request-trace lookup
/// again. Materialising it once per request leaves six of the seven statements
/// reading a small temporary table instead of re-scanning the ledger.
const BILLABLE_USAGE_TEMP_TABLE: &str = "pg_temp.cloudrouter_admin_billable_usage";
/// Session temporary table with the failed trace requests of the same window.
///
/// The summary and the model ranking both join this set; materialising it once
/// avoids scanning the trace index twice.
const FAILED_REQUEST_TEMP_TABLE: &str = "pg_temp.cloudrouter_admin_failed_request";

fn billable_usage_query(body: &str) -> sqlx::AssertSqlSafe<String> {
    sqlx::AssertSqlSafe(format!(
        "WITH billable_usage AS (SELECT * FROM {BILLABLE_USAGE_TEMP_TABLE})\n{body}"
    ))
}

/// Expands one named `{SLOT}` in a template that is not itself a `format!`
/// literal.
///
/// The fragment templates below are rendered by hand so that no literal brace
/// ever reaches `format!`: a fragment that contained `{...}` would otherwise be
/// captured as an extra format argument and the statement would be truncated.
fn render(template: &str, source: &str) -> String {
    let rendered = render_slots(template, source, &[]);
    debug_assert_no_format_braces(&rendered, source);
    rendered
}

/// Fails loud in tests when a template still carries an unexpanded `{SLOT}`.
///
/// PostgreSQL rejects such a statement with `syntax error at or near "{"`, so a
/// silently surviving placeholder turns into an unactionable `500` at runtime.
fn debug_assert_no_format_braces(sql: &str, source: &str) {
    debug_assert!(
        !sql.contains('{') && !sql.contains('}'),
        "{source} left an unexpanded format brace"
    );
}

/// Expands every slot of `template`, including the caller-supplied `extra` ones.
///
/// `extra` keys may name a slot bare (`period_expr`) or exactly as the template
/// writes it (`{period_expr}`); the surrounding braces are stripped before
/// matching. Accepting both spellings keeps a caller from silently leaving a
/// placeholder behind just because it copied the slot name out of the template.
fn render_slots(template: &str, source: &str, extra: &[(&str, &str)]) -> String {
    let mut rendered = template.to_owned();
    let limits = [
        ("USER_MODEL_LIMIT", USER_MODEL_LIMIT),
        ("PI_LIMIT", PI_LIMIT),
    ]
    .map(|(name, value)| (name, value.to_string()));
    let slots: Vec<(&str, &str)> = extra
        .iter()
        .copied()
        .chain([
            ("USER_GROUP_KEY", USER_GROUP_KEY),
            ("USER_NAME", USER_NAME),
            ("MODEL_NAME", MODEL_NAME),
            ("MODEL_CATALOG_KEY", MODEL_CATALOG_KEY),
            ("RANKING_AGGREGATES", RANKING_AGGREGATES),
            ("FAILED_REQUEST_TEMP_TABLE", FAILED_REQUEST_TEMP_TABLE),
            ("USAGE_SCOPE", USAGE_SCOPE),
            ("USER_POINTS_ORDER", USER_POINTS_ORDER),
            ("USER_TOKENS_ORDER", USER_TOKENS_ORDER),
            ("USER_REQUESTS_ORDER", USER_REQUESTS_ORDER),
            ("MODEL_POINTS_ORDER", MODEL_POINTS_ORDER),
            ("MODEL_TOKENS_ORDER", MODEL_TOKENS_ORDER),
            ("MODEL_REQUESTS_ORDER", MODEL_REQUESTS_ORDER),
        ])
        .chain(limits.iter().map(|(name, value)| (*name, value.as_str())))
        .collect();
    for (name, value) in slots {
        let slot = format!("{{{}}}", name.trim_matches(|c| c == '{' || c == '}'));
        rendered = rendered.replace(&slot, value);
    }
    let _ = source;
    rendered
}

fn render_user_aggregate() -> String {
    render_slots(
        USER_AGGREGATE,
        "user aggregate",
        &[
            ("USER_GROUP_KEY", USER_GROUP_KEY),
            ("USER_NAME", USER_NAME),
            ("RANKING_AGGREGATES", RANKING_AGGREGATES),
        ],
    )
}

fn render_model_aggregate() -> String {
    render_slots(
        MODEL_AGGREGATE,
        "model aggregate",
        &[
            ("MODEL_NAME", MODEL_NAME),
            ("MODEL_CATALOG_KEY", MODEL_CATALOG_KEY),
            ("USER_GROUP_KEY", USER_GROUP_KEY),
            ("RANKING_AGGREGATES", RANKING_AGGREGATES),
            ("USAGE_SCOPE", USAGE_SCOPE),
        ],
    )
}

/// Ranks one dimension in a single grouped pass, then reads it three times.
///
/// `billable_usage` is a plain CTE, so PostgreSQL inlines it into every branch
/// that references it. A statement that unions three orderings would therefore
/// pay for the charge/legacy union - and its per-row request-trace lookups -
/// three times. The aggregate is the expensive stage, so it is grouped once and
/// materialised; the orderings only re-read those rows.
/// The fragment sources are interpolated by [`render_slots`], never through an
/// implicit positional capture, so their own braces can never be misread as
/// format syntax.
fn ranking_query(aggregate_source: &str, rankings_source: &str) -> String {
    format!(
        r#"WITH billable_usage AS (SELECT * FROM {BILLABLE_USAGE_TEMP_TABLE})
, agg AS MATERIALIZED ({agg})
, ranked AS ({ranked})
"#,
        agg = aggregate_source,
        ranked = rankings_source,
    )
}

const USER_POINTS_ORDER: &str = "points_sort DESC, request_count_sort DESC, user_name ASC";
const USER_TOKENS_ORDER: &str = "total_tokens_sort DESC, request_count_sort DESC, user_name ASC";
const USER_REQUESTS_ORDER: &str =
    "request_count_sort DESC, total_tokens_sort DESC, points_sort DESC, user_name ASC";

const MODEL_POINTS_ORDER: &str = "points_sort DESC, request_count_sort DESC, model ASC";
const MODEL_TOKENS_ORDER: &str = "total_tokens_sort DESC, request_count_sort DESC, model ASC";
const MODEL_REQUESTS_ORDER: &str =
    "request_count_sort DESC, total_tokens_sort DESC, points_sort DESC, model ASC";

const USER_GROUP_KEY: &str = "COALESCE(CAST(NULLIF(owner_id, 0) AS TEXT), CAST(NULLIF(user_id, 0) AS TEXT), NULLIF(owner_name_snapshot, ''), 'unknown')";
const USER_NAME: &str = "COALESCE(NULLIF(owner_name_snapshot, ''), CAST(NULLIF(owner_id, 0) AS TEXT), CAST(NULLIF(user_id, 0) AS TEXT), 'unknown')";
const MODEL_NAME: &str = "COALESCE(NULLIF(model, ''), NULLIF(catalog_key, ''), 'unknown')";
const MODEL_CATALOG_KEY: &str = "COALESCE(NULLIF(catalog_key, ''), NULLIF(model, ''), 'unknown')";
const USAGE_SCOPE: &str = "usage.tenant_id = $1
  AND usage.organization_id = $2
  AND usage.occurred_at >= $3::timestamptz
  AND usage.occurred_at <= $4::timestamptz";
const FAILED_REQUEST_SCOPE: &str = "status = 1
      AND tenant_id = $1
      AND organization_id = $2
      AND NULLIF(request_id, '') IS NOT NULL
      AND started_at IS NOT NULL
      AND started_at >= $3::timestamptz
      AND started_at <= $4::timestamptz
      AND ((http_status IS NOT NULL AND http_status >= 400)
        OR error_type IS NOT NULL
        OR NULLIF(provider_error_code, '') IS NOT NULL)";

const USER_RANKINGS: &str = r#"
SELECT
    agg.*,
    ROW_NUMBER() OVER (ORDER BY {USER_POINTS_ORDER}) AS points_rank,
    ROW_NUMBER() OVER (ORDER BY {USER_TOKENS_ORDER}) AS tokens_rank,
    ROW_NUMBER() OVER (ORDER BY {USER_REQUESTS_ORDER}) AS requests_rank
FROM agg
"#;

const USER_AGGREGATE: &str = r#"
    SELECT
        {USER_GROUP_KEY} AS user_id,
        {USER_NAME} AS user_name,
        {RANKING_AGGREGATES}
    FROM billable_usage
    WHERE tenant_id = $1
      AND organization_id = $2
      AND occurred_at >= $3::timestamptz
      AND occurred_at <= $4::timestamptz
    GROUP BY {USER_GROUP_KEY}, {USER_NAME}
"#;

const MODEL_AGGREGATE: &str = r#"
    SELECT
        {MODEL_NAME} AS model,
        {MODEL_CATALOG_KEY} AS catalog_key,
        modality AS modality,
        COUNT(DISTINCT failed_request.request_id) AS failed_requests,
        COUNT(DISTINCT {USER_GROUP_KEY}) AS user_count,
        {RANKING_AGGREGATES},
        CAST(COALESCE(SUM(COALESCE(upstream_cost_amount, 0)), 0) AS TEXT) AS upstream_cost
    FROM billable_usage usage
    LEFT JOIN {FAILED_REQUEST_TEMP_TABLE} failed_request
      ON failed_request.tenant_id = usage.tenant_id
     AND failed_request.organization_id IS NOT DISTINCT FROM usage.organization_id
     AND failed_request.request_id = usage.request_id
    WHERE {USAGE_SCOPE}
    GROUP BY {MODEL_NAME}, {MODEL_CATALOG_KEY}, modality
"#;

const MODEL_RANKINGS: &str = r#"
SELECT
    agg.*,
    ROW_NUMBER() OVER (ORDER BY {MODEL_POINTS_ORDER}) AS points_rank,
    ROW_NUMBER() OVER (ORDER BY {MODEL_TOKENS_ORDER}) AS tokens_rank,
    ROW_NUMBER() OVER (ORDER BY {MODEL_REQUESTS_ORDER}) AS requests_rank
FROM agg
"#;

/// The three user rankings are orderings over one per-user aggregate.
fn user_rankings_sql() -> sqlx::AssertSqlSafe<String> {
    let body = r#"
SELECT 'points' AS ordering, user_id, user_name, request_count, total_tokens, points,
       points_rank, points_rank AS ordinal
FROM ranked
WHERE points_rank <= $5
UNION ALL
SELECT 'tokens', user_id, user_name, request_count, total_tokens, points,
       tokens_rank, tokens_rank
FROM ranked
WHERE tokens_rank <= $5
UNION ALL
SELECT 'requests', user_id, user_name, request_count, total_tokens, points,
       requests_rank, requests_rank
FROM ranked
WHERE requests_rank <= $5
ORDER BY ordering ASC, ordinal ASC
"#;
    let ranking = ranking_query(
        &render_user_aggregate(),
        &render(USER_RANKINGS, "user rankings"),
    );
    let sql = format!("{ranking}{body}");
    sqlx::AssertSqlSafe(sql)
}

/// The three model rankings are orderings over one per-model aggregate.
fn model_rankings_sql() -> sqlx::AssertSqlSafe<String> {
    let body = r#"
SELECT 'points' AS ordering, model, catalog_key, modality, request_count, total_tokens,
       points, upstream_cost, user_count, failed_requests, points_rank AS ordinal
FROM ranked
WHERE points_rank <= $5
UNION ALL
SELECT 'tokens', model, catalog_key, modality, request_count, total_tokens,
       points, upstream_cost, user_count, failed_requests, tokens_rank
FROM ranked
WHERE tokens_rank <= $5
UNION ALL
SELECT 'requests', model, catalog_key, modality, request_count, total_tokens,
       points, upstream_cost, user_count, failed_requests, requests_rank
FROM ranked
WHERE requests_rank <= $5
ORDER BY ordering ASC, ordinal ASC
"#;
    let ranking = ranking_query(
        &render_model_aggregate(),
        &render(MODEL_RANKINGS, "model rankings"),
    );
    sqlx::AssertSqlSafe(format!("{ranking}{body}"))
}

fn user_model_distribution_sql() -> sqlx::AssertSqlSafe<String> {
    billable_usage_query(&format!(
        r#"
, agg AS (
    SELECT
        COALESCE(CAST(NULLIF(owner_id, 0) AS TEXT), CAST(NULLIF(user_id, 0) AS TEXT), NULLIF(owner_name_snapshot, ''), 'unknown') AS user_id,
        COALESCE(NULLIF(model, ''), NULLIF(catalog_key, ''), 'unknown') AS name,
        COALESCE(SUM(COALESCE(customer_charge_amount, 0)), 0) AS value
    FROM billable_usage
    WHERE tenant_id = $1
      AND organization_id = $2
      AND occurred_at >= $3::timestamptz
      AND occurred_at <= $4::timestamptz
      AND occurred_at IS NOT NULL
      AND COALESCE(CAST(NULLIF(owner_id, 0) AS TEXT), CAST(NULLIF(user_id, 0) AS TEXT), NULLIF(owner_name_snapshot, ''), 'unknown') = ANY($5::text[])
    GROUP BY COALESCE(CAST(NULLIF(owner_id, 0) AS TEXT), CAST(NULLIF(user_id, 0) AS TEXT), NULLIF(owner_name_snapshot, ''), 'unknown'), COALESCE(NULLIF(model, ''), NULLIF(catalog_key, ''), 'unknown')
    HAVING COALESCE(SUM(COALESCE(customer_charge_amount, 0)), 0) > 0
),
ordered AS (
    SELECT
        user_id,
        name,
        value,
        ROW_NUMBER() OVER (
            PARTITION BY user_id
            ORDER BY value DESC, name ASC
        ) AS rn
    FROM agg
),
top_rows AS (
    SELECT user_id, name, value
    FROM ordered
    WHERE rn <= {USER_MODEL_LIMIT}
),
others AS (
    SELECT user_id, 'Others' AS name, COALESCE(SUM(value), 0) AS value
    FROM ordered
    WHERE rn > {USER_MODEL_LIMIT}
    GROUP BY user_id
    HAVING COALESCE(SUM(value), 0) > 0
),
combined AS (
    SELECT user_id, name, value AS value_decimal
    FROM top_rows
    UNION ALL
    SELECT user_id, name, value AS value_decimal
    FROM others
)
SELECT user_id, name, CAST(value_decimal AS TEXT) AS value
FROM combined
ORDER BY user_id ASC, value_decimal DESC, name ASC
"#
    ))
}

fn model_distribution_sql() -> sqlx::AssertSqlSafe<String> {
    billable_usage_query(&format!(
        r#"
, agg AS (
    SELECT
        COALESCE(NULLIF(model, ''), NULLIF(catalog_key, ''), 'unknown') AS name,
        COALESCE(SUM(COALESCE(request_count, 1)), 0) AS value
    FROM billable_usage
    WHERE tenant_id = $1
      AND organization_id = $2
      AND occurred_at >= $3::timestamptz
      AND occurred_at <= $4::timestamptz
    GROUP BY COALESCE(NULLIF(model, ''), NULLIF(catalog_key, ''), 'unknown')
    HAVING COALESCE(SUM(COALESCE(request_count, 1)), 0) > 0
),
ordered AS (
    SELECT
        name,
        value,
        ROW_NUMBER() OVER (ORDER BY value DESC, name ASC) AS rn
    FROM agg
),
top_rows AS (
    SELECT name, value
    FROM ordered
    WHERE rn <= {PI_LIMIT}
),
others AS (
    SELECT 'Others' AS name, COALESCE(SUM(value), 0) AS value
    FROM ordered
    WHERE rn > {PI_LIMIT}
)
,
combined AS (
    SELECT name, value AS value_decimal
    FROM top_rows
    UNION ALL
    SELECT name, value AS value_decimal
    FROM others
    WHERE value > 0
)
SELECT name, CAST(value_decimal AS TEXT) AS value
FROM combined
ORDER BY value_decimal DESC, name ASC
"#
    ))
}

fn modality_distribution_sql() -> sqlx::AssertSqlSafe<String> {
    billable_usage_query(&format!(
        r#"
, agg AS (
    SELECT
        COALESCE(modality, 0) AS modality,
        COALESCE(SUM(COALESCE(request_count, 1)), 0) AS value
    FROM billable_usage
    WHERE tenant_id = $1
      AND organization_id = $2
      AND occurred_at >= $3::timestamptz
      AND occurred_at <= $4::timestamptz
    GROUP BY COALESCE(modality, 0)
    HAVING COALESCE(SUM(COALESCE(request_count, 1)), 0) > 0
),
ordered AS (
    SELECT
        modality,
        value,
        ROW_NUMBER() OVER (ORDER BY value DESC, modality ASC) AS rn
    FROM agg
),
top_rows AS (
    SELECT modality, value
    FROM ordered
    WHERE rn <= {PI_LIMIT}
),
others AS (
    SELECT -1 AS modality, COALESCE(SUM(value), 0) AS value
    FROM ordered
    WHERE rn > {PI_LIMIT}
)
,
combined AS (
    SELECT modality, value AS value_decimal
    FROM top_rows
    UNION ALL
    SELECT modality, value AS value_decimal
    FROM others
    WHERE value > 0
)
SELECT modality, CAST(value_decimal AS TEXT) AS value
FROM combined
ORDER BY value_decimal DESC, modality ASC
"#
    ))
}

#[derive(Debug, Clone)]
pub struct PostgresAdminAnalyticsReadStore {
    pool: PgPool,
}

impl PostgresAdminAnalyticsReadStore {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl AdminAnalyticsReadStore for PostgresAdminAnalyticsReadStore {
    fn load_admin_analytics<'a>(
        &'a self,
        query: AdminAnalyticsQuery,
    ) -> AdminAnalyticsReadFuture<'a> {
        Box::pin(async move {
            load_snapshot(&self.pool, query)
                .await
                .map_err(|error| DomainError::new(error.to_string()))
        })
    }
}

async fn load_snapshot(
    pool: &PgPool,
    query: AdminAnalyticsQuery,
) -> RepositoryResult<AdminAnalyticsSnapshot> {
    let mut transaction = pool
        .begin()
        .await
        .map_err(|error| store_error("admin analytics transaction begin", error))?;
    // The snapshot is repeatable-read so every aggregate sees the same usage
    // rows. It cannot be declared READ ONLY: PostgreSQL rejects
    // `CREATE TEMP TABLE ... AS` inside a read-only transaction, and the request
    // materialises its billable usage once. Only session temporary tables are
    // written; no persistent table is touched.
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
        .execute(&mut *transaction)
        .await
        .map_err(|error| store_error("admin analytics transaction configuration", error))?;
    // JIT compilation of the materialisation query costs more than the scan
    // saved for this bounded 30-day window and pushed the cold load close to
    // the 30-second statement guard when an operator first opened the page.
    sqlx::query("SET LOCAL jit = off")
        .execute(&mut *transaction)
        .await
        .map_err(|error| store_error("admin analytics transaction configuration", error))?;

    let tenant_id = query.subject.tenant_id;
    let organization_id = query.subject.organization_id;
    let start_time = query.start_time.as_str();
    let end_time = query.end_time.as_str();
    if !(3..=50).contains(&query.limit) {
        return Err(RepositoryError::new(
            "admin analytics ranking size must be between 3 and 50",
        ));
    }
    let limit = query.limit;

    materialize_billable_usage(
        &mut transaction,
        tenant_id,
        organization_id,
        start_time,
        end_time,
    )
    .await?;
    materialize_failed_requests(
        &mut transaction,
        tenant_id,
        organization_id,
        start_time,
        end_time,
    )
    .await?;

    let summary_row = load_summary(
        &mut transaction,
        tenant_id,
        organization_id,
        start_time,
        end_time,
    )
    .await?;
    let trend_rows = load_trend(
        &mut transaction,
        query.time_range,
        tenant_id,
        organization_id,
        start_time,
        end_time,
    )
    .await?;
    let (user_points_rows, user_tokens_rows, user_requests_rows) = load_user_rankings(
        &mut transaction,
        tenant_id,
        organization_id,
        start_time,
        end_time,
        limit,
    )
    .await?;
    let (model_points_rows, model_tokens_rows, model_requests_rows) = load_model_rankings(
        &mut transaction,
        tenant_id,
        organization_id,
        start_time,
        end_time,
        limit,
    )
    .await?;
    let ranked_user_ids = user_points_rows
        .iter()
        .chain(&user_tokens_rows)
        .chain(&user_requests_rows)
        .map(|row| row.user_id.clone())
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect::<Vec<_>>();
    let user_model_distributions = load_user_model_distributions(
        &mut transaction,
        tenant_id,
        organization_id,
        start_time,
        end_time,
        &ranked_user_ids,
    )
    .await?;
    let model_distribution_rows = load_pie_rows(
        &mut transaction,
        model_distribution_sql(),
        tenant_id,
        organization_id,
        start_time,
        end_time,
    )
    .await?;
    let modality_distribution_rows = load_modality_distribution(
        &mut transaction,
        tenant_id,
        organization_id,
        start_time,
        end_time,
    )
    .await?;

    let snapshot = build_snapshot(AnalyticsSnapshotInput {
        time_range: query.time_range,
        start_time: query.start_time,
        end_time: query.end_time,
        limit,
        summary_row,
        trend_rows,
        user_points_rows,
        user_tokens_rows,
        user_requests_rows,
        model_points_rows,
        model_tokens_rows,
        model_requests_rows,
        user_model_distributions,
        model_distribution_rows,
        modality_distribution_rows,
    })?;
    transaction
        .commit()
        .await
        .map_err(|error| store_error("admin analytics transaction commit", error))?;
    Ok(snapshot)
}

/// Materialises the request's billable usage rows exactly once.
///
/// Every overview aggregate derives from the same charge/legacy union. Running
/// the union once into a session temporary table and letting the aggregates read
/// it turns six redundant ledger scans (each with its per-line request-trace
/// lookup) into plain temporary-table reads. The table is scoped to the caller's
/// tenant/organization and bounded by the request window inside the union, and
/// it is dropped when the surrounding read-only snapshot transaction ends.
async fn materialize_billable_usage(
    connection: &mut PgConnection,
    tenant_id: i64,
    organization_id: i64,
    start_time: &str,
    end_time: &str,
) -> RepositoryResult<()> {
    let statement = format!(
        "CREATE TEMP TABLE cloudrouter_admin_billable_usage ON COMMIT DROP AS {BILLABLE_USAGE_SELECT}"
    );
    sqlx::query(sqlx::AssertSqlSafe(statement))
        .bind(tenant_id)
        .bind(organization_id)
        .bind(start_time)
        .bind(end_time)
        .execute(&mut *connection)
        .await
        .map_err(|error| store_error("admin analytics billable usage materialisation", error))?;
    // A freshly created temporary table has no statistics, so the planner
    // estimates it from the CREATE TABLE AS plan. The aggregates join and group
    // it, and a bad estimate turns those joins into repeated nested loops.
    sqlx::query("ANALYZE pg_temp.cloudrouter_admin_billable_usage")
        .execute(&mut *connection)
        .await
        .map_err(|error| store_error("admin analytics billable usage statistics", error))?;
    Ok(())
}

/// Materialises the failed trace requests of the request window exactly once.
async fn materialize_failed_requests(
    connection: &mut PgConnection,
    tenant_id: i64,
    organization_id: i64,
    start_time: &str,
    end_time: &str,
) -> RepositoryResult<()> {
    let statement = format!(
        "CREATE TEMP TABLE cloudrouter_admin_failed_request ON COMMIT DROP AS
         SELECT DISTINCT tenant_id, organization_id, request_id
         FROM ai_metering_request_trace
         WHERE {FAILED_REQUEST_SCOPE}"
    );
    sqlx::query(sqlx::AssertSqlSafe(statement))
        .bind(tenant_id)
        .bind(organization_id)
        .bind(start_time)
        .bind(end_time)
        .execute(&mut *connection)
        .await
        .map_err(|error| store_error("admin analytics failed request materialisation", error))?;
    sqlx::query("ANALYZE pg_temp.cloudrouter_admin_failed_request")
        .execute(&mut *connection)
        .await
        .map_err(|error| store_error("admin analytics failed request statistics", error))?;
    Ok(())
}

async fn load_summary(
    connection: &mut PgConnection,
    tenant_id: i64,
    organization_id: i64,
    start_time: &str,
    end_time: &str,
) -> RepositoryResult<AnalyticsSummaryRow> {
    let row = sqlx::query(load_summary_sql())
        .bind(tenant_id)
        .bind(organization_id)
        .bind(start_time)
        .bind(end_time)
        .fetch_one(&mut *connection)
        .await
        .map_err(|error| store_error("admin analytics query", error))?;

    Ok(AnalyticsSummaryRow {
        total_users: integer_cell(&row, "total_users")?,
        active_users: integer_cell(&row, "active_users")?,
        active_models: integer_cell(&row, "active_models")?,
        total_requests: integer_cell(&row, "total_requests")?,
        failed_requests: integer_cell(&row, "failed_requests")?,
        total_tokens: decimal_cell(&row, "total_tokens")?,
        total_points: decimal_cell(&row, "total_points")?,
        upstream_cost: decimal_cell(&row, "upstream_cost")?,
    })
}

async fn load_trend(
    connection: &mut PgConnection,
    time_range: AdminAnalyticsTimeRange,
    tenant_id: i64,
    organization_id: i64,
    start_time: &str,
    end_time: &str,
) -> RepositoryResult<Vec<AnalyticsTrendRow>> {
    let rows = sqlx::query(trend_sql(time_range))
        .bind(tenant_id)
        .bind(organization_id)
        .bind(start_time)
        .bind(end_time)
        .fetch_all(&mut *connection)
        .await
        .map_err(|error| store_error("admin analytics query", error))?;

    rows.into_iter()
        .map(|row| {
            Ok(AnalyticsTrendRow {
                time: string_cell(&row, "time_bucket")?,
                requests: decimal_cell(&row, "requests")?,
                tokens: decimal_cell(&row, "tokens")?,
                points: decimal_cell(&row, "points")?,
                users: integer_cell(&row, "users")?,
            })
        })
        .collect()
}

/// Builds the trend statement for one bucket granularity.
///
/// The period expression is injected as the `period_expr` slot; the rest of the
/// template is static. Every slot must be expanded before the statement reaches
/// PostgreSQL, which is asserted here because a surviving `{period_expr}` is
/// exactly the class of defect that produced `syntax error at or near "{"` on
/// the admin analytics overview.
fn trend_sql(time_range: AdminAnalyticsTimeRange) -> sqlx::AssertSqlSafe<String> {
    let period_expr = postgres_period_expression(time_range);
    let template = r#"
        SELECT time_bucket, requests, tokens, points, users
        FROM (
            SELECT
                {period_expr} AS time_bucket,
                CAST(COALESCE(SUM(COALESCE(request_count, 1)), 0) AS TEXT) AS requests,
                CAST(COALESCE(SUM(COALESCE(total_tokens, prompt_tokens + completion_tokens + cached_tokens, 0)), 0) AS TEXT) AS tokens,
                CAST(COALESCE(SUM(COALESCE(debit_points, 0)), 0) AS TEXT) AS points,
                COUNT(DISTINCT COALESCE(CAST(NULLIF(owner_id, 0) AS TEXT), CAST(NULLIF(user_id, 0) AS TEXT), NULLIF(owner_name_snapshot, ''), 'unknown')) AS users
            FROM billable_usage
            WHERE tenant_id = $1
              AND organization_id = $2
              AND occurred_at IS NOT NULL
              AND occurred_at >= $3::timestamptz
              AND occurred_at <= $4::timestamptz
            GROUP BY time_bucket
            ORDER BY time_bucket DESC
            LIMIT 30
        ) recent_buckets
        ORDER BY time_bucket ASC
        "#;
    let sql = render_slots(template, "trend", &[("period_expr", period_expr)]);
    debug_assert_no_format_braces(&sql, "trend");
    billable_usage_query(&sql)
}

fn postgres_period_expression(time_range: AdminAnalyticsTimeRange) -> &'static str {
    match time_range {
        AdminAnalyticsTimeRange::Hourly => {
            "to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:00')"
        }
        AdminAnalyticsTimeRange::Weekly => {
            "to_char(occurred_at AT TIME ZONE 'UTC', 'IYYY-\"W\"IW')"
        }
        AdminAnalyticsTimeRange::Monthly => "to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM')",
        AdminAnalyticsTimeRange::Yearly => "to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY')",
        AdminAnalyticsTimeRange::Daily => "to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD')",
    }
}

async fn load_user_rankings(
    connection: &mut PgConnection,
    tenant_id: i64,
    organization_id: i64,
    start_time: &str,
    end_time: &str,
    limit: i64,
) -> RepositoryResult<(
    Vec<AnalyticsUserRankRow>,
    Vec<AnalyticsUserRankRow>,
    Vec<AnalyticsUserRankRow>,
)> {
    let rows = sqlx::query(user_rankings_sql())
        .bind(tenant_id)
        .bind(organization_id)
        .bind(start_time)
        .bind(end_time)
        .bind(limit)
        .fetch_all(&mut *connection)
        .await
        .map_err(|error| store_error("admin analytics query", error))?;

    let mut points = Vec::new();
    let mut tokens = Vec::new();
    let mut requests = Vec::new();
    for row in rows {
        let rank_row = AnalyticsUserRankRow {
            user_id: string_cell(&row, "user_id")?,
            user_name: string_cell(&row, "user_name")?,
            request_count: integer_cell(&row, "request_count")?,
            total_tokens: decimal_cell(&row, "total_tokens")?,
            points: decimal_cell(&row, "points")?,
        };
        match string_cell(&row, "ordering")?.as_str() {
            "points" => points.push(rank_row),
            "tokens" => tokens.push(rank_row),
            "requests" => requests.push(rank_row),
            ordering => {
                return Err(RepositoryError::new(format!(
                    "unknown admin analytics user ranking ordering: {ordering}"
                )))
            }
        }
    }
    Ok((points, tokens, requests))
}

async fn load_model_rankings(
    connection: &mut PgConnection,
    tenant_id: i64,
    organization_id: i64,
    start_time: &str,
    end_time: &str,
    limit: i64,
) -> RepositoryResult<(
    Vec<AnalyticsModelRankRow>,
    Vec<AnalyticsModelRankRow>,
    Vec<AnalyticsModelRankRow>,
)> {
    let rows = sqlx::query(model_rankings_sql())
        .bind(tenant_id)
        .bind(organization_id)
        .bind(start_time)
        .bind(end_time)
        .bind(limit)
        .fetch_all(&mut *connection)
        .await
        .map_err(|error| store_error("admin analytics query", error))?;

    let mut points = Vec::new();
    let mut tokens = Vec::new();
    let mut requests = Vec::new();
    for row in rows {
        let model = string_cell(&row, "model")?;
        let catalog_key = string_cell(&row, "catalog_key")?;
        let rank_row = AnalyticsModelRankRow {
            vendor: vendor_from_catalog_key(&catalog_key, &model),
            model,
            catalog_key,
            modality: optional_integer_cell(&row, "modality")?,
            request_count: integer_cell(&row, "request_count")?,
            total_tokens: decimal_cell(&row, "total_tokens")?,
            points: decimal_cell(&row, "points")?,
            upstream_cost: decimal_cell(&row, "upstream_cost")?,
            user_count: integer_cell(&row, "user_count")?,
            failed_requests: integer_cell(&row, "failed_requests")?,
        };
        match string_cell(&row, "ordering")?.as_str() {
            "points" => points.push(rank_row),
            "tokens" => tokens.push(rank_row),
            "requests" => requests.push(rank_row),
            ordering => {
                return Err(RepositoryError::new(format!(
                    "unknown admin analytics model ranking ordering: {ordering}"
                )))
            }
        }
    }
    Ok((points, tokens, requests))
}

async fn load_user_model_distributions(
    connection: &mut PgConnection,
    tenant_id: i64,
    organization_id: i64,
    start_time: &str,
    end_time: &str,
    user_ids: &[String],
) -> RepositoryResult<Vec<(String, Vec<AnalyticsPieRow>)>> {
    if user_ids.is_empty() {
        return Ok(Vec::new());
    }
    let rows = sqlx::query(user_model_distribution_sql())
        .bind(tenant_id)
        .bind(organization_id)
        .bind(start_time)
        .bind(end_time)
        .bind(user_ids)
        .fetch_all(&mut *connection)
        .await
        .map_err(|error| store_error("admin analytics query", error))?;

    let mut grouped: Vec<(String, Vec<AnalyticsPieRow>)> = Vec::new();
    for row in rows {
        let user_id = string_cell(&row, "user_id")?;
        let pie = AnalyticsPieRow {
            name: string_cell(&row, "name")?,
            value: decimal_cell(&row, "value")?,
        };
        match grouped.iter_mut().find(|(id, _)| id == &user_id) {
            Some((_, values)) => values.push(pie),
            None => grouped.push((user_id, vec![pie])),
        }
    }
    Ok(grouped)
}

async fn load_pie_rows(
    connection: &mut PgConnection,
    sql: sqlx::AssertSqlSafe<String>,
    tenant_id: i64,
    organization_id: i64,
    start_time: &str,
    end_time: &str,
) -> RepositoryResult<Vec<AnalyticsPieRow>> {
    let rows = sqlx::query(sql)
        .bind(tenant_id)
        .bind(organization_id)
        .bind(start_time)
        .bind(end_time)
        .fetch_all(&mut *connection)
        .await
        .map_err(|error| store_error("admin analytics query", error))?;

    rows.into_iter()
        .map(|row| {
            Ok(AnalyticsPieRow {
                name: string_cell(&row, "name")?,
                value: decimal_cell(&row, "value")?,
            })
        })
        .collect()
}

async fn load_modality_distribution(
    connection: &mut PgConnection,
    tenant_id: i64,
    organization_id: i64,
    start_time: &str,
    end_time: &str,
) -> RepositoryResult<Vec<AnalyticsPieRow>> {
    let rows = sqlx::query(modality_distribution_sql())
        .bind(tenant_id)
        .bind(organization_id)
        .bind(start_time)
        .bind(end_time)
        .fetch_all(&mut *connection)
        .await
        .map_err(|error| store_error("admin analytics query", error))?;

    rows.into_iter()
        .map(|row| {
            let modality_value = optional_integer_cell(&row, "modality")?;
            Ok(AnalyticsPieRow {
                name: if modality_value == Some(-1) {
                    "Others".to_owned()
                } else {
                    modality::label(modality_value).to_owned()
                },
                value: decimal_cell(&row, "value")?,
            })
        })
        .collect()
}

fn string_cell(row: &sqlx::postgres::PgRow, column: &str) -> RepositoryResult<String> {
    if let Ok(value) = row.try_get::<String, _>(column) {
        return Ok(value);
    }
    if let Ok(Some(value)) = row.try_get::<Option<String>, _>(column) {
        return Ok(value);
    }
    Err(RepositoryError::new(format!(
        "missing or invalid admin analytics {column}"
    )))
}

fn integer_cell(row: &sqlx::postgres::PgRow, column: &str) -> RepositoryResult<i64> {
    let value = optional_integer_cell(row, column)?
        .ok_or_else(|| RepositoryError::new(format!("missing admin analytics {column}")))?;
    if value < 0 {
        return Err(RepositoryError::new(format!(
            "admin analytics {column} must not be negative: {value}"
        )));
    }
    Ok(value)
}

fn optional_integer_cell(
    row: &sqlx::postgres::PgRow,
    column: &str,
) -> RepositoryResult<Option<i64>> {
    if let Ok(value) = row.try_get::<Option<i64>, _>(column) {
        return Ok(value);
    }
    if let Ok(value) = row.try_get::<i64, _>(column) {
        return Ok(Some(value));
    }
    if let Ok(value) = row.try_get::<Option<i32>, _>(column) {
        return Ok(value.map(i64::from));
    }
    if let Ok(value) = row.try_get::<i32, _>(column) {
        return Ok(Some(i64::from(value)));
    }
    if let Ok(value) = row.try_get::<Option<String>, _>(column) {
        return value
            .map(|value| parse_integer_cell(column, &value))
            .transpose();
    }
    if let Ok(value) = row.try_get::<String, _>(column) {
        return parse_integer_cell(column, &value).map(Some);
    }
    Err(RepositoryError::new(format!(
        "missing or invalid admin analytics {column}"
    )))
}

fn parse_integer_cell(column: &str, value: &str) -> RepositoryResult<i64> {
    value
        .trim()
        .parse::<i64>()
        .map_err(|_| RepositoryError::new(format!("invalid admin analytics {column}: {value}")))
}

fn decimal_cell(row: &sqlx::postgres::PgRow, column: &str) -> RepositoryResult<DecimalValue> {
    let value = string_cell(row, column)?;
    let decimal = DecimalValue::parse(&value)
        .map_err(|_| RepositoryError::new(format!("invalid admin analytics {column}: {value}")))?;
    if decimal < DecimalValue::ZERO {
        return Err(RepositoryError::new(format!(
            "admin analytics {column} must not be negative: {value}"
        )));
    }
    Ok(decimal)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Every generated statement goes through `format!`, so the SQL sources
    /// must never contain a literal `{` or `}`.
    ///
    /// The `billable_usage` projection used to read
    /// `pricing_snapshot #>> '{resource,requestedModel}'`. Because that constant
    /// is interpolated into `format!` templates, the JSON path braces were parsed
    /// as format arguments and the statement sent to PostgreSQL was truncated at
    /// `COALESCE(`, producing `syntax error at or near "{"` and an unactionable
    /// `500` on the admin analytics overview.
    fn assert_no_format_braces(sql: &str, source: &str) {
        let offending: Vec<usize> = sql
            .char_indices()
            .filter(|(_, c)| *c == '{' || *c == '}')
            .map(|(index, _)| index)
            .collect();
        let first = offending.first().copied().unwrap_or_default();
        let context = &sql[first.saturating_sub(80)..(first + 80).min(sql.len())];
        assert!(
            offending.is_empty(),
            "{source} must not contain literal format braces; first at byte {first}. Context: [{context}]"
        );
    }

    #[test]
    fn billable_usage_projection_is_format_safe() {
        assert_no_format_braces(BILLABLE_USAGE_SELECT, "BILLABLE_USAGE_SELECT");
    }

    #[test]
    fn generated_analytics_statements_are_format_safe() {
        let statements = [
            ("summary", load_summary_sql()),
            ("user rankings", user_rankings_sql()),
            ("model rankings", model_rankings_sql()),
            ("user model distribution", user_model_distribution_sql()),
            ("model distribution", model_distribution_sql()),
            ("modality distribution", modality_distribution_sql()),
        ];
        for (name, statement) in statements {
            let sql = statement.0.as_str();
            assert_no_format_braces(sql, name);
            assert!(
                sql.starts_with("WITH billable_usage AS ("),
                "{name} must open with the billable_usage CTE"
            );
            assert!(
                !sql.contains("#>>"),
                "{name} must not use a JSON path literal"
            );
        }
    }

    /// The trend statement is built from a bucket-expression slot, so every
    /// granularity must expand it. A surviving `{period_expr}` is what made the
    /// overview answer `syntax error at or near "{"` after the ranking fix.
    #[test]
    fn every_trend_granularity_expands_its_period_slot() {
        for time_range in [
            AdminAnalyticsTimeRange::Hourly,
            AdminAnalyticsTimeRange::Daily,
            AdminAnalyticsTimeRange::Weekly,
            AdminAnalyticsTimeRange::Monthly,
            AdminAnalyticsTimeRange::Yearly,
        ] {
            let statement = trend_sql(time_range);
            let sql = statement.0.as_str();
            let label = format!("trend {time_range:?}");
            assert_no_format_braces(sql, &label);
            assert!(sql.starts_with("WITH billable_usage AS ("), "{label} CTE");
            assert!(
                sql.contains(postgres_period_expression(time_range)),
                "{label} must carry its bucket expression"
            );
        }
    }

    /// Slot names are accepted bare or wrapped in braces, so copying a name out
    /// of a template cannot leave the placeholder unexpanded.
    #[test]
    fn render_slots_accepts_braced_and_bare_slot_names() {
        let braced = render_slots(
            "SELECT {period_expr} AS bucket",
            "probe",
            &[("{period_expr}", "now()")],
        );
        let bare = render_slots(
            "SELECT {period_expr} AS bucket",
            "probe",
            &[("period_expr", "now()")],
        );
        assert_eq!("SELECT now() AS bucket", braced);
        assert_eq!("SELECT now() AS bucket", bare);
    }

    #[test]
    fn billable_usage_projection_uses_scalar_rating_decision_model() {
        assert!(BILLABLE_USAGE_SELECT.contains("NULLIF(d.requested_model, '')"));
        assert!(!BILLABLE_USAGE_SELECT.contains("pricing_snapshot"));
    }
}
