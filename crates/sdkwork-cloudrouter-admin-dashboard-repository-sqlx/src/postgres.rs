use sdkwork_cloudrouter_router_service::domain::DomainError;
use sqlx::{PgPool, Row};

use crate::error::{store_error, RepositoryError, RepositoryResult};
use crate::modality;
use crate::types::{
    AdminDashboardQuery, AdminDashboardReadFuture, AdminDashboardReadStore,
    AdminDashboardRecentUsageItem, AdminDashboardSnapshot, AdminDashboardTrafficItem,
    AdminPieChartItem,
};

const COLORS: [&str; 10] = [
    "#2563eb", "#16a34a", "#f59e0b", "#dc2626", "#7c3aed", "#0891b2", "#db2777", "#65a30d",
    "#ea580c", "#475569",
];

const BILLABLE_USAGE_SELECT: &str = r#"
WITH trace_snapshot AS MATERIALIZED (
    SELECT DISTINCT ON (trace.tenant_id, trace.organization_id, trace.request_id)
        trace.tenant_id,
        trace.organization_id,
        trace.request_id,
        trace.owner_name_snapshot,
        trace.api_key_name_snapshot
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
    COALESCE(
        NULLIF(trace_snapshot.owner_name_snapshot, ''),
        NULLIF(CAST(c.user_id AS TEXT), ''),
        '-'
    ) AS owner_name_snapshot,
    COALESCE(NULLIF(trace_snapshot.api_key_name_snapshot, ''), '') AS api_key_name_snapshot,
    COALESCE(
        NULLIF(d.requested_model, ''),
        NULLIF(m.catalog_key, ''),
        '-'
    ) AS model,
    m.catalog_key,
    COALESCE((m.dimensions_json ->> 'modality')::integer, 0) AS modality,
    COALESCE((m.dimensions_json ->> 'promptTokens')::bigint, 0) AS prompt_tokens,
    COALESCE((m.dimensions_json ->> 'completionTokens')::bigint, 0) AS completion_tokens,
    COALESCE((m.dimensions_json ->> 'cachedTokens')::bigint, 0) AS cached_tokens,
    COALESCE((m.dimensions_json ->> 'totalTokens')::bigint, 0) AS total_tokens,
    COALESCE((m.dimensions_json ->> 'requestCount')::bigint, 0) AS request_count,
    c.amount AS customer_charge_amount,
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
  AND c.charged_at >= now() - interval '90 days'
  -- The CTE is inlined once per section, so the scope predicate must live in
  -- the branch to drive the billable ledger index range instead of making
  -- every section scan the whole tenant population.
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
    COALESCE(NULLIF(legacy.owner_name_snapshot, ''), NULLIF(CAST(legacy.user_id AS TEXT), ''), '-'),
    COALESCE(legacy.api_key_name_snapshot, ''),
    COALESCE(NULLIF(legacy.model, ''), NULLIF(legacy.catalog_key, ''), '-'),
    legacy.catalog_key,
    COALESCE(legacy.modality, 0),
    COALESCE(legacy.prompt_tokens, 0),
    COALESCE(legacy.completion_tokens, 0),
    COALESCE(legacy.cached_tokens, 0),
    COALESCE(legacy.total_tokens, 0),
    COALESCE(legacy.request_count, 0),
    legacy.customer_charge_amount,
    legacy.occurred_at
FROM ai_metering_usage legacy
WHERE legacy.status = 1
  AND COALESCE(legacy.customer_charge_amount, 0) > 0
  AND legacy.occurred_at >= now() - interval '90 days'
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

const LOAD_USER_CONSUMPTION: &str = r#"
SELECT
    COALESCE(NULLIF(owner_name_snapshot, ''), NULLIF(CAST(user_id AS TEXT), ''), '-') AS name,
    CAST(COALESCE(SUM(COALESCE(customer_charge_amount, 0)), 0) AS TEXT) AS value
FROM billable_usage
WHERE tenant_id = $1
  AND organization_id = $2
  AND occurred_at >= now() - interval '90 days'
GROUP BY COALESCE(NULLIF(owner_name_snapshot, ''), NULLIF(CAST(user_id AS TEXT), ''), '-')
HAVING COALESCE(SUM(COALESCE(customer_charge_amount, 0)), 0) > 0
ORDER BY COALESCE(SUM(COALESCE(customer_charge_amount, 0)), 0) DESC, name ASC
LIMIT 8
"#;

const LOAD_MULTIMODAL: &str = r#"
SELECT
    modality,
    CAST(COALESCE(SUM(COALESCE(request_count, 1)), 0) AS TEXT) AS value
FROM billable_usage
WHERE tenant_id = $1
  AND organization_id = $2
  AND occurred_at >= now() - interval '90 days'
  AND modality IS NOT NULL
GROUP BY modality
HAVING COALESCE(SUM(COALESCE(request_count, 1)), 0) > 0
ORDER BY COALESCE(SUM(COALESCE(request_count, 1)), 0) DESC, modality ASC
"#;

const LOAD_TRAFFIC: &str = r#"
SELECT
    substr(CAST(occurred_at AS TEXT), 1, 10) AS period,
    CAST(COALESCE(SUM(COALESCE(total_tokens, prompt_tokens + completion_tokens + cached_tokens, 0)), 0) AS TEXT) AS tokens,
    CAST(COALESCE(SUM(COALESCE(request_count, 1)), 0) AS TEXT) AS requests,
        CAST(COALESCE(SUM(COALESCE(customer_charge_amount, 0)), 0) AS TEXT) AS cost
FROM billable_usage
WHERE tenant_id = $1
  AND organization_id = $2
  AND occurred_at >= now() - interval '90 days'
  AND occurred_at IS NOT NULL
GROUP BY period
ORDER BY period ASC
LIMIT 30
"#;

const LOAD_MODEL_DISTRIBUTION: &str = r#"
SELECT
    COALESCE(NULLIF(model, ''), NULLIF(catalog_key, ''), '-') AS name,
    CAST(COALESCE(SUM(COALESCE(request_count, 1)), 0) AS TEXT) AS value
FROM billable_usage
WHERE tenant_id = $1
  AND organization_id = $2
  AND occurred_at >= now() - interval '90 days'
GROUP BY COALESCE(NULLIF(model, ''), NULLIF(catalog_key, ''), '-')
HAVING COALESCE(SUM(COALESCE(request_count, 1)), 0) > 0
ORDER BY COALESCE(SUM(COALESCE(request_count, 1)), 0) DESC, name ASC
LIMIT 8
"#;

const LOAD_RECENT_USAGE: &str = r#"
, recent_traces AS (
    -- The table renders ten rows. Ranking every trace of the 90-day window
    -- first made the page pay for a full tenant-window sort; the newest 200
    -- traces ordered by the `(tenant, org, status, started_at DESC)` index are
    -- a superset of the ten latest distinct requests.
    SELECT
        t.id,
        t.uuid,
        t.tenant_id,
        t.organization_id,
        t.user_id,
        t.request_id,
        t.owner_name_snapshot,
        t.api_key_name_snapshot,
        t.provider_model,
        t.requested_model,
        t.requested_model_catalog_key,
        t.http_status,
        t.error_type,
        t.provider_error_code,
        t.prompt_tokens,
        t.completion_tokens,
        t.started_at,
        t.created_at
    FROM ai_metering_request_trace t
    WHERE t.status = 1
      AND t.tenant_id = $1
      AND t.organization_id = $2
      AND t.started_at >= now() - interval '90 days'
      AND t.started_at IS NOT NULL
    ORDER BY t.started_at DESC NULLS LAST, t.id DESC
    LIMIT 200
),
selected_trace AS (
    -- Retries share one request id; keep the newest attempt per request.
    SELECT DISTINCT ON (COALESCE(NULLIF(request_id, ''), CAST(id AS TEXT))) *
    FROM recent_traces
    ORDER BY COALESCE(NULLIF(request_id, ''), CAST(id AS TEXT)), started_at DESC NULLS LAST, id DESC
),
usage_by_request AS (
    SELECT
        tenant_id,
        organization_id,
        request_id,
        MAX(owner_name_snapshot) AS owner_name_snapshot,
        MAX(api_key_name_snapshot) AS api_key_name_snapshot,
        MAX(COALESCE(NULLIF(model, ''), NULLIF(catalog_key, ''))) AS model,
        MAX(modality) AS modality,
        CAST(COALESCE(SUM(COALESCE(prompt_tokens, 0)), 0) AS TEXT) AS prompt_tokens,
        CAST(COALESCE(SUM(COALESCE(completion_tokens, 0)), 0) AS TEXT) AS completion_tokens,
        CAST(COALESCE(SUM(COALESCE(request_count, 1)), 0) AS TEXT) AS request_count,
        CAST(COALESCE(SUM(COALESCE(customer_charge_amount, 0)), 0) AS TEXT) AS customer_charge_amount
    FROM billable_usage
    WHERE tenant_id = $1
      AND organization_id = $2
      AND occurred_at >= now() - interval '90 days'
      AND NULLIF(request_id, '') IS NOT NULL
      AND request_id IN (
          SELECT COALESCE(NULLIF(request_id, ''), CAST(id AS TEXT))
          FROM selected_trace
      )
    GROUP BY tenant_id, organization_id, request_id
)
SELECT
    COALESCE(NULLIF(t.uuid, ''), 'trace-' || CAST(t.id AS TEXT)) AS id,
    COALESCE(NULLIF(t.owner_name_snapshot, ''), NULLIF(u.owner_name_snapshot, ''), NULLIF(CAST(t.user_id AS TEXT), ''), '-') AS user_label,
    CASE WHEN COALESCE(NULLIF(t.api_key_name_snapshot, ''), NULLIF(u.api_key_name_snapshot, ''), '') = '' THEN 0 ELSE 1 END AS is_api_user,
    COALESCE(NULLIF(u.model, ''), NULLIF(d.resolved_model, ''), NULLIF(t.provider_model, ''), NULLIF(t.requested_model, ''), '-') AS model,
    u.modality AS modality,
    COALESCE(u.prompt_tokens, CAST(COALESCE(t.prompt_tokens, 0) AS TEXT)) AS prompt_tokens,
    COALESCE(u.completion_tokens, CAST(COALESCE(t.completion_tokens, 0) AS TEXT)) AS completion_tokens,
    COALESCE(u.request_count, '1') AS request_count,
    CAST(COALESCE(t.started_at, t.created_at) AS TEXT) AS started_at,
    CASE
        WHEN (t.http_status IS NOT NULL AND t.http_status >= 400)
          OR t.error_type IS NOT NULL
          OR NULLIF(t.provider_error_code, '') IS NOT NULL THEN 'failed'
        ELSE 'success'
    END AS usage_status,
    COALESCE(u.customer_charge_amount, '0') AS customer_charge_amount
FROM selected_trace t
LEFT JOIN usage_by_request u
  ON u.tenant_id = t.tenant_id
 AND u.organization_id = t.organization_id
 AND u.request_id = t.request_id
LEFT JOIN ai_routing_decision_log d
  ON d.status = 1
 AND d.tenant_id = t.tenant_id
 AND d.organization_id = t.organization_id
 AND d.request_id = t.request_id
ORDER BY t.started_at DESC NULLS LAST, t.id DESC
LIMIT 10
"#;

const LOAD_ACTIVE_USERS: &str = r#"
SELECT COUNT(DISTINCT u.id) AS active_users
FROM iam_user u
JOIN iam_organization_membership m
  ON m.tenant_id = u.tenant_id
 AND m.user_id = u.id
 AND m.organization_id = $2::text
 AND (LOWER(CAST(m.status AS TEXT)) = 'active' OR CAST(m.status AS TEXT) = '1')
WHERE u.tenant_id = $1::text
  AND (LOWER(CAST(u.status AS TEXT)) = 'active' OR CAST(u.status AS TEXT) = '1')
"#;

/// Wraps a dashboard section query around the shared billable usage CTE.
///
/// The CTE stays inline on purpose: each section reads it exactly once, so
/// materialising it would defeat the `occurred_at` predicate pushdown into the
/// charge-line scan. Cross-section reuse is achieved by running the sections
/// concurrently, not by materialising the union.
fn billable_usage_query(body: &str) -> sqlx::AssertSqlSafe<String> {
    sqlx::AssertSqlSafe(format!(
        "WITH billable_usage AS ({BILLABLE_USAGE_SELECT})\n{body}"
    ))
}

#[derive(Debug, Clone)]
pub struct PostgresAdminDashboardReadStore {
    pool: PgPool,
}

impl PostgresAdminDashboardReadStore {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl AdminDashboardReadStore for PostgresAdminDashboardReadStore {
    fn load_dashboard<'a>(&'a self, query: AdminDashboardQuery) -> AdminDashboardReadFuture<'a> {
        Box::pin(async move {
            let result: RepositoryResult<_> = async {
                let subject = query.subject;
                let tenant_id = subject.tenant_id;
                let organization_id = subject.organization_id;

                // The dashboard is a read-only composition of independent
                // reports, so the sections run concurrently instead of as a
                // serial chain in which the page latency is the sum of six
                // round trips.
                let (
                    active_users,
                    user_consumption,
                    multimodal,
                    traffic,
                    model_distribution,
                    recent_usage,
                ) = tokio::try_join!(
                    load_active_users(&self.pool, tenant_id, organization_id),
                    load_user_consumption(&self.pool, tenant_id, organization_id),
                    load_multimodal(&self.pool, tenant_id, organization_id),
                    load_traffic(&self.pool, tenant_id, organization_id),
                    load_model_distribution(&self.pool, tenant_id, organization_id),
                    load_recent_usage(&self.pool, tenant_id, organization_id),
                )?;

                Ok(AdminDashboardSnapshot {
                    active_users,
                    user_consumption,
                    multimodal,
                    traffic,
                    model_distribution,
                    recent_usage,
                })
            }
            .await;
            result.map_err(|error| DomainError::new(error.to_string()))
        })
    }
}

async fn load_active_users(
    pool: &PgPool,
    tenant_id: i64,
    organization_id: i64,
) -> Result<i64, RepositoryError> {
    sqlx::query_scalar::<_, i64>(LOAD_ACTIVE_USERS)
        .bind(tenant_id)
        .bind(organization_id)
        .fetch_one(pool)
        .await
        .map_err(|error| store_error("failed to load admin dashboard active users", error))
}

async fn load_user_consumption(
    pool: &PgPool,
    tenant_id: i64,
    organization_id: i64,
) -> Result<Vec<AdminPieChartItem>, RepositoryError> {
    let rows = sqlx::query(billable_usage_query(LOAD_USER_CONSUMPTION))
        .bind(tenant_id)
        .bind(organization_id)
        .fetch_all(pool)
        .await
        .map_err(|error| store_error("failed to load admin dashboard user consumption", error))?;
    rows.into_iter()
        .enumerate()
        .map(|(index, row)| pie_chart_item(row, "name", "value", index))
        .collect()
}

async fn load_multimodal(
    pool: &PgPool,
    tenant_id: i64,
    organization_id: i64,
) -> Result<Vec<AdminPieChartItem>, RepositoryError> {
    let rows = sqlx::query(billable_usage_query(LOAD_MULTIMODAL))
        .bind(tenant_id)
        .bind(organization_id)
        .fetch_all(pool)
        .await
        .map_err(|error| store_error("failed to load admin dashboard multimodal usage", error))?;
    rows.into_iter()
        .enumerate()
        .map(|(index, row)| {
            Ok(AdminPieChartItem {
                name: modality_label(optional_integer_cell(&row, "modality")),
                value: non_negative_decimal_cell(&row, "value", "admin dashboard multimodal")?,
                color: color_for_index(index),
            })
        })
        .collect()
}

async fn load_traffic(
    pool: &PgPool,
    tenant_id: i64,
    organization_id: i64,
) -> Result<Vec<AdminDashboardTrafficItem>, RepositoryError> {
    let rows = sqlx::query(billable_usage_query(LOAD_TRAFFIC))
        .bind(tenant_id)
        .bind(organization_id)
        .fetch_all(pool)
        .await
        .map_err(|error| store_error("failed to load admin dashboard traffic", error))?;
    rows.into_iter()
        .map(|row| {
            Ok(AdminDashboardTrafficItem {
                time: string_cell(&row, "period"),
                tokens: non_negative_decimal_cell(
                    &row,
                    "tokens",
                    "admin dashboard traffic tokens",
                )?,
                requests: non_negative_decimal_cell(
                    &row,
                    "requests",
                    "admin dashboard traffic requests",
                )?,
                cost: non_negative_decimal_cell(&row, "cost", "admin dashboard traffic cost")?,
            })
        })
        .collect()
}

async fn load_model_distribution(
    pool: &PgPool,
    tenant_id: i64,
    organization_id: i64,
) -> Result<Vec<AdminPieChartItem>, RepositoryError> {
    let rows = sqlx::query(billable_usage_query(LOAD_MODEL_DISTRIBUTION))
        .bind(tenant_id)
        .bind(organization_id)
        .fetch_all(pool)
        .await
        .map_err(|error| store_error("failed to load admin dashboard model distribution", error))?;
    rows.into_iter()
        .enumerate()
        .map(|(index, row)| pie_chart_item(row, "name", "value", index))
        .collect()
}

async fn load_recent_usage(
    pool: &PgPool,
    tenant_id: i64,
    organization_id: i64,
) -> Result<Vec<AdminDashboardRecentUsageItem>, RepositoryError> {
    let rows = sqlx::query(billable_usage_query(LOAD_RECENT_USAGE))
        .bind(tenant_id)
        .bind(organization_id)
        .fetch_all(pool)
        .await
        .map_err(|error| store_error("failed to load admin dashboard recent usage", error))?;
    rows.into_iter().map(recent_usage_item).collect()
}

fn pie_chart_item(
    row: sqlx::postgres::PgRow,
    name_column: &str,
    value_column: &str,
    index: usize,
) -> Result<AdminPieChartItem, RepositoryError> {
    Ok(AdminPieChartItem {
        name: string_cell(&row, name_column),
        value: non_negative_decimal_cell(&row, value_column, "admin dashboard pie chart value")?,
        color: color_for_index(index),
    })
}

fn recent_usage_item(
    row: sqlx::postgres::PgRow,
) -> Result<AdminDashboardRecentUsageItem, RepositoryError> {
    Ok(AdminDashboardRecentUsageItem {
        id: required_string_cell(&row, "id", "admin dashboard recent usage id")?,
        user: required_string_cell(&row, "user_label", "admin dashboard recent usage user")?,
        is_api_user: integer_cell(&row, "is_api_user") != 0,
        model: required_string_cell(&row, "model", "admin dashboard recent usage model")?,
        usage_type: modality_label(optional_integer_cell(&row, "modality")),
        billing_mode: "usage".to_owned(),
        usage_in: Some(non_negative_decimal_cell(
            &row,
            "prompt_tokens",
            "admin dashboard recent usage input tokens",
        )?),
        usage_out: Some(non_negative_decimal_cell(
            &row,
            "completion_tokens",
            "admin dashboard recent usage output tokens",
        )?),
        usage_count: Some(non_negative_decimal_cell(
            &row,
            "request_count",
            "admin dashboard recent usage request count",
        )?),
        time: required_string_cell(&row, "started_at", "admin dashboard recent usage time")?,
        status: required_string_cell(&row, "usage_status", "admin dashboard recent usage status")?,
        cost: decimal_string_cell(
            &row,
            "customer_charge_amount",
            6,
            "admin dashboard recent usage customer charge",
        )?,
    })
}

fn color_for_index(index: usize) -> String {
    COLORS[index % COLORS.len()].to_owned()
}

fn modality_label(value: Option<i64>) -> String {
    modality::label(value).to_owned()
}

fn required_string_cell(
    row: &sqlx::postgres::PgRow,
    column: &str,
    field_name: &str,
) -> Result<String, RepositoryError> {
    let value = string_cell(row, column);
    if sdkwork_utils_rust::is_blank(Some(value.as_str())) {
        return Err(RepositoryError::new(format!("missing {field_name}")));
    }
    Ok(value)
}

fn string_cell(row: &sqlx::postgres::PgRow, column: &str) -> String {
    row.try_get::<Option<String>, _>(column)
        .ok()
        .flatten()
        .unwrap_or_default()
}

fn integer_cell(row: &sqlx::postgres::PgRow, column: &str) -> i64 {
    optional_integer_cell(row, column).unwrap_or(0)
}

fn optional_integer_cell(row: &sqlx::postgres::PgRow, column: &str) -> Option<i64> {
    row.try_get::<Option<i64>, _>(column)
        .ok()
        .flatten()
        .or_else(|| integer_string_cell(&string_cell(row, column)))
}

fn integer_string_cell(value: &str) -> Option<i64> {
    let value = value.trim();
    if let Ok(parsed) = value.parse::<i64>() {
        return Some(parsed);
    }
    let (whole, fraction) = value.split_once('.')?;
    if fraction.chars().all(|ch| ch == '0') {
        return whole.parse::<i64>().ok();
    }
    None
}

fn non_negative_decimal_cell(
    row: &sqlx::postgres::PgRow,
    column: &str,
    field_name: &str,
) -> Result<f64, RepositoryError> {
    let value = string_cell(row, column);
    let parsed = value
        .trim()
        .parse::<f64>()
        .map_err(|_| RepositoryError::new(format!("invalid {field_name}: {value}")))?;
    if !parsed.is_finite() || parsed < 0.0 {
        return Err(RepositoryError::new(format!(
            "invalid {field_name}: {value}"
        )));
    }
    Ok(parsed)
}

fn decimal_string_cell(
    row: &sqlx::postgres::PgRow,
    column: &str,
    digits: u32,
    field_name: &str,
) -> Result<String, RepositoryError> {
    let value = string_cell(row, column);
    format_decimal_fixed(&value, digits)
        .map_err(|_| RepositoryError::new(format!("invalid {field_name}: {value}")))
}

fn format_decimal_fixed(value: &str, digits: u32) -> RepositoryResult<String> {
    let trimmed = value.trim();
    let parsed: f64 = trimmed
        .parse()
        .map_err(|_| RepositoryError::new(format!("invalid decimal: {value}")))?;
    if !parsed.is_finite() {
        return Err(RepositoryError::new(format!("invalid decimal: {value}")));
    }
    Ok(format!("{parsed:.prec$}", prec = digits as usize))
}

#[cfg(test)]
mod sql_schema_tests {
    use super::*;
    use std::collections::BTreeSet;

    const AI_METERING_BASELINE: &str = include_str!(
        "../../../database/modules/ai-metering/ddl/baseline/postgres/0001_ai_metering_baseline.sql"
    );

    fn trace_columns() -> BTreeSet<String> {
        let table = AI_METERING_BASELINE
            .find("ai_metering_request_trace (")
            .expect("baseline defines ai_metering_request_trace");
        let rest = &AI_METERING_BASELINE[table..];
        let body_start = rest.find('(').expect("table body") + 1;
        let body_end = rest.find(");").expect("table terminator");
        rest[body_start..body_end]
            .lines()
            .filter_map(|line| line.trim().split_whitespace().next())
            .filter(|name| {
                !name.is_empty() && name.chars().all(|ch| ch.is_ascii_lowercase() || ch == '_')
            })
            .map(str::to_owned)
            .collect()
    }

    #[test]
    fn recent_usage_projection_references_only_existing_trace_columns() {
        let columns = trace_columns();
        let start = LOAD_RECENT_USAGE
            .find("recent_traces AS (")
            .expect("recent_traces CTE present");
        let end = LOAD_RECENT_USAGE[start..]
            .find("FROM ai_metering_request_trace t")
            .map(|offset| start + offset)
            .expect("recent_traces table source present");
        let projection = &LOAD_RECENT_USAGE[start..end];
        for token in
            projection.split(|ch: char| !(ch.is_ascii_alphanumeric() || ch == '_' || ch == '.'))
        {
            if let Some(column) = token.strip_prefix("t.") {
                assert!(
                    columns.contains(column),
                    "LOAD_RECENT_USAGE selects t.{column}, which is not a column of ai_metering_request_trace"
                );
            }
        }
    }
}
