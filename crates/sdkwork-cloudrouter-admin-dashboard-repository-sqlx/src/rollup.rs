use sdkwork_cloudrouter_router_service::domain::DecimalValue;
use sqlx::{PgConnection, PgPool, Row};

use crate::error::{store_error, RepositoryError, RepositoryResult};
use crate::types::{
    AdminDashboardQuery, AdminDashboardRecentUsageItem, AdminDashboardSnapshot,
    AdminDashboardTrafficItem, AdminPieChartItem,
};
use crate::usage::{modality_label, pie_chart_item, recent_usage_item};

type Scope = (i64, i64);

/// 30 days ending at the server-clocked end of the analytics daily window.
/// The upper bound also caps the 90-day overview at the same instant.
const LOAD_DASHBOARD_PARTITION: &str = r#"
CREATE TEMP TABLE dashboard_scope ON COMMIT DROP AS
SELECT (now() AT TIME ZONE 'UTC')::date + 1 AS bucket_end,
       (now() AT TIME ZONE 'UTC')::date + 1 - interval '90 days' AS usage_from;

CREATE TEMP TABLE dashboard_charge ON COMMIT DROP AS
SELECT c.id, c.tenant_id, c.organization_id, c.user_id, c.invocation_id, c.rating_decision_id,
       NULLIF(c.request_id, '') AS request_id, c.amount, c.debit_points, c.cost_amount,
       NULLIF(t.owner_name_snapshot, '') AS owner_name,
       COALESCE(NULLIF(p.model, ''), NULLIF(m.catalog_key, ''), 'unknown') AS model,
       COALESCE(m.modality, 0) AS modality,
       COALESCE(m.total_tokens,
                CASE WHEN m.dimensions ? 'promptTokens' OR m.dimensions ? 'completionTokens' OR m.dimensions ? 'cachedTokens'
                     THEN COALESCE(m.prompt_tokens, 0) + COALESCE(m.completion_tokens, 0) + COALESCE(m.cached_tokens, 0)
                     ELSE 0 END) AS tokens,
       m.request_count,
       (c.charged_at >= now() - interval '90 days') AS is_overview
FROM (SELECT * FROM cloudrouter_charge_line
      WHERE status = 1 AND charge_status IN ('rated', 'settled') AND amount > 0
        AND charged_at >= LEAST(now() - interval '90 days', (date_trunc('minute', now()) AT TIME ZONE 'UTC') - interval '30 days')
        AND charged_at <= date_trunc('minute', now()) + interval '1 minute'
        AND tenant_id = $1 AND organization_id = $2) c
JOIN cloudrouter_rating_decision d
  ON d.tenant_id = c.tenant_id AND d.organization_id = c.organization_id AND d.id = c.rating_decision_id
 AND d.status = 1 AND d.decision_status = 'rated' AND d.billability = 'chargeable'
JOIN (SELECT id, tenant_id, organization_id, catalog_key, modality,
             total_tokens, prompt_tokens, completion_tokens, cached_tokens, request_count, dimensions
      FROM (SELECT id, tenant_id, organization_id, catalog_key, dimensions_json, status,
                   COALESCE((dimensions_json ->> 'modality')::integer, 0) AS modality,
                   COALESCE((dimensions_json ->> 'totalTokens')::bigint, 0) AS total_tokens,
                   COALESCE((dimensions_json ->> 'promptTokens')::bigint, 0) AS prompt_tokens,
                   COALESCE((dimensions_json ->> 'completionTokens')::bigint, 0) AS completion_tokens,
                   COALESCE((dimensions_json ->> 'cachedTokens')::bigint, 0) AS cached_tokens,
                   COALESCE((dimensions_json ->> 'requestCount')::bigint, 0) AS request_count,
                   (dimensions_json - ('modality' || 'promptTokens' || 'completionTokens' || 'cachedTokens' || 'totalTokens' || 'requestCount')) AS dimensions
            FROM cloudrouter_usage_measurement
            WHERE tenant_id = $1 AND organization_id = $2) measurement
      WHERE status = 1) m
  ON m.tenant_id = d.tenant_id AND m.organization_id = d.organization_id AND m.id = d.measurement_id
LEFT JOIN LATERAL (SELECT NULLIF(d.requested_model, '') AS model) p ON TRUE
LEFT JOIN LATERAL (SELECT trace.owner_name_snapshot FROM ai_metering_request_trace trace
                   WHERE trace.status = 1 AND trace.tenant_id = c.tenant_id AND trace.organization_id = c.organization_id
                     AND trace.request_id = c.request_id
                   ORDER BY trace.started_at DESC NULLS LAST, trace.id DESC LIMIT 1) t ON TRUE;

ANALYZE dashboard_charge;
"#;

const LOAD_LEGACY_ROLLUP: &str = r#"
CREATE TEMP TABLE dashboard_legacy_scope ON COMMIT DROP AS
SELECT legacy.id, legacy.tenant_id, legacy.organization_id, legacy.user_id, NULL::text AS invocation_id,
       NULL::bigint AS rating_decision_id, NULLIF(legacy.request_id, '') AS request_id,
       legacy.customer_charge_amount AS amount, COALESCE(legacy.debit_points, 0) AS debit_points,
       COALESCE(legacy.upstream_cost_amount, 0) AS cost_amount, NULLIF(legacy.owner_name_snapshot, '') AS owner_name,
       COALESCE(NULLIF(legacy.model, ''), NULLIF(legacy.catalog_key, ''), 'unknown') AS model,
       COALESCE(legacy.modality, 0) AS modality,
       CASE WHEN legacy.usage_type IS NOT NULL OR legacy.billable_quantity IS NOT NULL THEN
                 COALESCE(legacy.total_tokens, COALESCE(legacy.prompt_tokens, 0) + COALESCE(legacy.completion_tokens, 0) + COALESCE(legacy.cached_tokens, 0))
            ELSE COALESCE(legacy.total_tokens, 0) END AS tokens,
       legacy.request_count, (legacy.occurred_at >= now() - interval '90 days') AS is_overview
FROM ai_metering_usage legacy
WHERE legacy.status = 1 AND legacy.customer_charge_amount > 0
  AND legacy.occurred_at >= LEAST(now() - interval '90 days', (date_trunc('minute', now()) AT TIME ZONE 'UTC') - interval '30 days')
  AND legacy.occurred_at <= date_trunc('minute', now()) + interval '1 minute'
  AND legacy.tenant_id = $1 AND legacy.organization_id = $2;
CREATE INDEX ON dashboard_legacy_scope (tenant_id, organization_id, request_id);
ANALYZE dashboard_legacy_scope;
"#;

const LOAD_RECENT_ATTEMPTS: &str = r#"
CREATE TEMP TABLE dashboard_recent_scope ON COMMIT DROP AS
SELECT t.id, t.uuid, t.tenant_id, t.organization_id, t.user_id, t.request_id, t.started_at, t.created_at,
       COALESCE(NULLIF(t.request_id, ''), CAST(t.id AS TEXT)) AS effective_request_id,
       COALESCE(NULLIF(t.owner_name_snapshot, ''), NULLIF(CAST(t.user_id AS TEXT), ''), '-') AS user_label,
       NULLIF(t.api_key_name_snapshot, '') AS api_key_name,
       COALESCE(NULLIF(t.model, ''), NULLIF(t.catalog_key, ''), NULLIF(t.provider_model, ''), NULLIF(t.requested_model, '')) AS model,
       CAST(COALESCE(t.prompt_tokens, 0) AS TEXT) AS prompt_tokens,
       CAST(COALESCE(t.completion_tokens, 0) AS TEXT) AS completion_tokens,
       COALESCE(CAST(t.started_at, t.created_at) AS TEXT) AS started_at_text,
       ((t.http_status IS NOT NULL AND t.http_status >= 400) OR t.error_type IS NOT NULL OR NULLIF(t.provider_error_code, '') IS NOT NULL) AS failed
FROM (SELECT
          id, uuid, tenant_id, organization_id, user_id, request_id, started_at, created_at,
          owner_name_snapshot, api_key_name_snapshot, model, catalog_key, provider_model,
          requested_model, prompt_tokens, completion_tokens, http_status, error_type,
          provider_error_code
      FROM ai_metering_request_trace
      WHERE status = 1 AND tenant_id = $1 AND organization_id = $2
        AND started_at >= LEAST(now() - interval '90 days', (date_trunc('minute', now()) AT TIME ZONE 'UTC') - interval '30 days')
        AND started_at <= date_trunc('minute', now()) + interval '1 minute'
      ORDER BY started_at DESC NULLS LAST, id DESC LIMIT 200) t;
CREATE INDEX ON dashboard_recent_scope (effective_request_id, started_at DESC, id DESC);
ANALYZE dashboard_recent_scope;
"#;

//////////////////////////////////////////////////////////////////////////////
// The remaining fragments SELECT from the request-local snapshots above.
//////////////////////////////////////////////////////////////////////////////
const PROJECT_DASHBOARD: &str = r#"
WITH ledger AS (
  SELECT coalesce(id::text, invocation_id) AS effective_request_id, * FROM dashboard_charge WHERE is_overview
  UNION ALL
  SELECT coalesce(id::text, request_id) AS effective_request_id, l.* FROM dashboard_legacy_scope l
  WHERE l.is_overview AND NOT EXISTS (SELECT 1 FROM cloudrouter_rating_decision d
       WHERE d.tenant_id = l.tenant_id AND d.organization_id = l.organization_id
         AND d.invocation_id = l.request_id AND d.status = 1)
), users AS MATERIALIZED (
SELECT CASE WHEN coalesce(owner_name, '-') = owner_name AND NULLIF(owner_name, '') IS NOT NULL THEN owner_name ELSE '-'
         END AS name, SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) AS value
FROM ledger GROUP BY 1 HAVING SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) > 0
ORDER BY value DESC, name ASC LIMIT 8
), modals AS MATERIALIZED (
SELECT modality, SUM(COALESCE(request_count, 1)) AS value FROM ledger GROUP BY modality
HAVING SUM(COALESCE(request_count, 1)) > 0 ORDER BY value DESC, modality ASC
), traffic AS MATERIALIZED (
SELECT (clock_timestamp() AT TIME ZONE 'UTC')::date - d AS time,
       COALESCE(SUM(l.tokens), 0) AS tokens,
       COALESCE(SUM(COALESCE(l.request_count, 1)), 0) AS requests,
       COALESCE(SUM(l.amount), 0) AS cost
FROM dashboard_scope s CROSS JOIN LATERAL generate_series(1, 30) d
LEFT JOIN ledger l ON (l.charge_time AT TIME ZONE 'UTC')::date = s.bucket_end - d AND l.charge_time < (s.bucket_end - d)::timestamp AT TIME ZONE 'UTC'
                   AND l.charge_time >= (s.bucket_end - d - 1)::timestamp AT TIME ZONE 'UTC'
GROUP BY d HAVING SUM(COALESCE(l.request_count, 1)) > 0 ORDER BY d DESC
), models AS MATERIALIZED (
SELECT model AS name, SUM(COALESCE(request_count, 1)) AS value FROM ledger GROUP BY model
HAVING SUM(COALESCE(request_count, 1)) > 0 ORDER BY value DESC, name ASC LIMIT 8
), latest AS MATERIALIZED (
SELECT DISTINCT ON (effective_request_id) * FROM dashboard_recent_scope
ORDER BY effective_request_id, started_at DESC NULLS LAST, id DESC LIMIT 10
), latest_charge AS MATERIALIZED (
SELECT r.effective_request_id, sum(l.amount) AS charge FROM latest r
JOIN dashboard_charge l ON l.tenant_id = r.tenant_id AND l.organization_id = r.organization_id
 AND l.request_id = r.effective_request_id AND l.request_id IS NOT NULL GROUP BY 1
), trace_latest AS MATERIALIZED (
SELECT r.effective_request_id, r.tenant_id, r.organization_id, r.user_label, r.is_api_user, r.model, r.modality,
 r.prompt_tokens, r.completion_tokens, r.started_at_text, r.failed, r.started_at, r.id
FROM (SELECT 1) dummy CROSS JOIN LATERAL (SELECT 1) f CROSS JOIN LATERAL (SELECT 1) g
JOIN (SELECT 1) dummy2 ON TRUE CROSS JOIN LATERAL (SELECT 1) d
LEFT JOIN LATERAL (SELECT 1) dummy3 ON TRUE JOIN (SELECT 1) h ON TRUE
LEFT JOIN dashboard_recent_scope r ON TRUE WHERE r.id IS NULL
)
SELECT 1 AS active_users, (SELECT jsonb_agg(jsonb_build_object('name',name,'value',cast(value AS text),'color',('#2563eb'))) FROM users) AS users_pie,
 jsonb_agg(jsonb_build_object('time',time,'tokens',cast(tokens AS text),'requests',cast(requests AS text),'cost',cast(cost AS text))) AS traffic
FROM traffic;
"#;
// Remaining implementation is intentionally kept out of the SQL templates until verified.
