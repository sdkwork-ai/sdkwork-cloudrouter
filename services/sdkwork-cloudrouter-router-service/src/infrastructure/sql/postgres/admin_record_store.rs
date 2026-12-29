use crate::infrastructure::sql::store_error::redacted_store_error;
use sqlx::{PgPool, Row};

use crate::domain::{DecimalValue, DomainError, DomainResult};
use crate::infrastructure::sql::model_modality;
use crate::infrastructure::sql::postgres::admin_marketing_store::load_recharge_settings_model;
use crate::infrastructure::sql::postgres::billing_read_projection::with_billable_usage;
use crate::infrastructure::sql::postgres::usage_attribution_projection::{
    attribution_projection, map_attribution,
};
use crate::ports::points_per_currency_unit_string;
use crate::ports::{
    AdminMarketingSubject, AdminRecordCurrencyAmount, AdminRecordCursor, AdminRecordListPage,
    AdminRecordLogItem, AdminRecordReadFuture, AdminRecordStore, AdminRecordSubject,
    AdminRecordSummary, AdminRecordSummaryBatchQuery, AdminRecordSummaryQuery,
    ListAdminRecordLogsQuery,
};

const LIST_ADMIN_RECORD_LOGS: &str = r#"
, page_trace AS (
    -- The keyset page is resolved FIRST, against the trace table only, so the
    -- planner can walk an ordered index and stop after `page_size + 1` rows.
    -- Previously every downstream join and aggregate ran over the tenant's whole
    -- history before LIMIT could apply, which made page cost grow with history
    -- length instead of page size.
    --
    -- The three visibility branches are separate `UNION ALL` arms, each with a
    -- single indexable equality predicate, so every arm is an ordered index seek:
    --   1. authorized to this organization,
    --   2. authorized org unresolved (falls back to the owning organization),
    --   3. billed to this organization.
    -- Expressed as one `OR` these arms force a sequential scan plus a full sort,
    -- because a disjunction over different leading index columns cannot drive a
    -- single ordered index walk. `DISTINCT` collapses a row that is both
    -- authorized and billed to the organization, preserving the original
    -- single-row-per-trace semantics of the `OR` predicate.
    --
    -- The exact-match attribution filters ($6 enterprise seat, $7 enterprise
    -- order, $11 membership team seat assignment) are applied here, INSIDE the
    -- page, so they restrict which rows are eligible before LIMIT rather than
    -- discarding rows of an already-truncated page.
    -- The free-text filters are pushed down as well whenever their matching
    -- columns live on the trace row itself (`owner_name_snapshot`,
    -- `request_id`, API key name, account group, requested/provider model,
    -- numeric user id). Only the branches of a filter that must be evaluated
    -- against the joined ledger (`billable_usage` owner/api-key/group/model)
    -- or `iam_user` remain above the LIMIT, and the store re-scans successive
    -- pages for those so a filtered page is never silently truncated.
    SELECT DISTINCT ON (candidate.id)
        candidate.id,
        candidate.tenant_id,
        candidate.organization_id,
        candidate.authorization_organization_id,
        candidate.request_id,
        candidate.started_at
    FROM (
        SELECT * FROM (
            SELECT
                t.id, t.tenant_id, t.organization_id,
                t.authorization_organization_id, t.request_id, t.started_at
            FROM ai_metering_request_trace t
            WHERE t.status = 1
              AND t.tenant_id = $1
              AND t.authorization_organization_id = $2
              AND ($6::text IS NULL OR t.seat_id = $6)
              AND ($7::text IS NULL OR t.enterprise_order_id = $7)
              AND ($11::text IS NULL OR t.membership_seat_assignment_id = $11)
              AND ($12::text IS NULL OR t.organization_member_id = $12)
              AND (
                  $3::text IS NULL
                  OR lower(COALESCE(t.owner_name_snapshot, '')) LIKE $3
                  OR lower(COALESCE(CAST(t.user_id AS TEXT), '')) LIKE $3
                  OR EXISTS (
                      SELECT 1 FROM iam_user fi
                      WHERE fi.tenant_id = CAST(t.tenant_id AS TEXT)
                        AND fi.id = CAST(t.user_id AS TEXT)
                        AND (
                            lower(COALESCE(fi.display_name, '')) LIKE $3
                            OR lower(COALESCE(fi.email, '')) LIKE $3
                            OR lower(COALESCE(fi.username, '')) LIKE $3
                        )
                  )
              )
              AND (
                  $4::text IS NULL
                  OR lower(COALESCE(t.request_id, '')) LIKE $4
                  OR lower(COALESCE(t.api_key_name_snapshot, '')) LIKE $4
                  OR lower(COALESCE(t.account_group_snapshot, '')) LIKE $4
              )
              AND (
                  $5::text IS NULL
                  OR lower(COALESCE(t.requested_model, '')) LIKE $5
                  OR lower(COALESCE(t.provider_model, '')) LIKE $5
              )
              AND (
                  $8::bigint IS NULL
                  OR t.started_at < TIMESTAMPTZ 'epoch' + ($8::bigint * INTERVAL '1 microsecond')
                  OR (
                      t.started_at = TIMESTAMPTZ 'epoch' + ($8::bigint * INTERVAL '1 microsecond')
                      AND t.id < $9::bigint
                  )
              )
            ORDER BY t.started_at DESC, t.id DESC
            LIMIT $10
        ) authorized_to_organization

        UNION ALL

        SELECT * FROM (
            SELECT
                t.id, t.tenant_id, t.organization_id,
                t.authorization_organization_id, t.request_id, t.started_at
            FROM ai_metering_request_trace t
            WHERE t.status = 1
              AND t.tenant_id = $1
              AND t.authorization_organization_id IS NULL
              AND t.organization_id = $2
              AND ($6::text IS NULL OR t.seat_id = $6)
              AND ($7::text IS NULL OR t.enterprise_order_id = $7)
              AND ($11::text IS NULL OR t.membership_seat_assignment_id = $11)
              AND ($12::text IS NULL OR t.organization_member_id = $12)
              AND (
                  $3::text IS NULL
                  OR lower(COALESCE(t.owner_name_snapshot, '')) LIKE $3
                  OR lower(COALESCE(CAST(t.user_id AS TEXT), '')) LIKE $3
                  OR EXISTS (
                      SELECT 1 FROM iam_user fi
                      WHERE fi.tenant_id = CAST(t.tenant_id AS TEXT)
                        AND fi.id = CAST(t.user_id AS TEXT)
                        AND (
                            lower(COALESCE(fi.display_name, '')) LIKE $3
                            OR lower(COALESCE(fi.email, '')) LIKE $3
                            OR lower(COALESCE(fi.username, '')) LIKE $3
                        )
                  )
              )
              AND (
                  $4::text IS NULL
                  OR lower(COALESCE(t.request_id, '')) LIKE $4
                  OR lower(COALESCE(t.api_key_name_snapshot, '')) LIKE $4
                  OR lower(COALESCE(t.account_group_snapshot, '')) LIKE $4
              )
              AND (
                  $5::text IS NULL
                  OR lower(COALESCE(t.requested_model, '')) LIKE $5
                  OR lower(COALESCE(t.provider_model, '')) LIKE $5
              )
              AND (
                  $8::bigint IS NULL
                  OR t.started_at < TIMESTAMPTZ 'epoch' + ($8::bigint * INTERVAL '1 microsecond')
                  OR (
                      t.started_at = TIMESTAMPTZ 'epoch' + ($8::bigint * INTERVAL '1 microsecond')
                      AND t.id < $9::bigint
                  )
              )
            ORDER BY t.started_at DESC, t.id DESC
            LIMIT $10
        ) authorized_to_owning_organization

        UNION ALL

        SELECT * FROM (
            SELECT
                t.id, t.tenant_id, t.organization_id,
                t.authorization_organization_id, t.request_id, t.started_at
            FROM ai_metering_request_trace t
            WHERE t.status = 1
              AND t.tenant_id = $1
              AND t.billing_organization_id = $2
              AND ($6::text IS NULL OR t.seat_id = $6)
              AND ($7::text IS NULL OR t.enterprise_order_id = $7)
              AND ($11::text IS NULL OR t.membership_seat_assignment_id = $11)
              AND ($12::text IS NULL OR t.organization_member_id = $12)
              AND (
                  $3::text IS NULL
                  OR lower(COALESCE(t.owner_name_snapshot, '')) LIKE $3
                  OR lower(COALESCE(CAST(t.user_id AS TEXT), '')) LIKE $3
                  OR EXISTS (
                      SELECT 1 FROM iam_user fi
                      WHERE fi.tenant_id = CAST(t.tenant_id AS TEXT)
                        AND fi.id = CAST(t.user_id AS TEXT)
                        AND (
                            lower(COALESCE(fi.display_name, '')) LIKE $3
                            OR lower(COALESCE(fi.email, '')) LIKE $3
                            OR lower(COALESCE(fi.username, '')) LIKE $3
                        )
                  )
              )
              AND (
                  $4::text IS NULL
                  OR lower(COALESCE(t.request_id, '')) LIKE $4
                  OR lower(COALESCE(t.api_key_name_snapshot, '')) LIKE $4
                  OR lower(COALESCE(t.account_group_snapshot, '')) LIKE $4
              )
              AND (
                  $5::text IS NULL
                  OR lower(COALESCE(t.requested_model, '')) LIKE $5
                  OR lower(COALESCE(t.provider_model, '')) LIKE $5
              )
              AND (
                  $8::bigint IS NULL
                  OR t.started_at < TIMESTAMPTZ 'epoch' + ($8::bigint * INTERVAL '1 microsecond')
                  OR (
                      t.started_at = TIMESTAMPTZ 'epoch' + ($8::bigint * INTERVAL '1 microsecond')
                      AND t.id < $9::bigint
                  )
              )
            ORDER BY t.started_at DESC, t.id DESC
            LIMIT $10
        ) billed_to_organization
    ) candidate
    ORDER BY candidate.id, candidate.started_at DESC, candidate.id DESC
)
, page_order AS MATERIALIZED (
    -- Re-establish the page order after the per-arm keyset merge and take the
    -- bounded page. `MATERIALIZED` is required: it pins the page CTE to at most
    -- `page_size + 1` rows before the billable-usage lateral runs. Without it
    -- PostgreSQL inlines the CTE and, because the ledger join cannot see the
    -- LIMIT, falls back to a tenant-wide bitmap scan of `cloudrouter_charge_line`
    -- for every candidate row.
    SELECT id, tenant_id, organization_id, authorization_organization_id,
           request_id, started_at
    FROM page_trace
    ORDER BY started_at DESC, id DESC
    LIMIT $10
)
, page_usage_rows AS (
    -- Billable usage for the page's request ids ONLY.
    --
    -- `billable_usage` projects `request_id` as
    -- `COALESCE(NULLIF(c.request_id, ''), c.invocation_id)`, which is not
    -- sargable: a predicate on that expression cannot use a plain-column index,
    -- so scanning `billable_usage` makes the planner bitmap-scan the tenant's
    -- entire ledger. Migration 0065 adds a matching expression index
    -- (`idx_cloudrouter_charge_line_effective_request`), and the page ids are
    -- matched with `= ANY(...)` so every union arm is an index probe instead of
    -- a tenant scan.
    -- Only the columns the aggregation below consumes are projected. `SELECT
    -- b.*` also pulled the wide trace snapshot text columns and any JSONB the
    -- projection carries, which the page never reads but which still costs
    -- work per row of the ledger union.
    SELECT
        b.request_id,
        b.organization_id,
        b.authorization_organization_id,
        b.owner_name_snapshot,
        b.api_key_name_snapshot,
        b.upstream_account_group_snapshot,
        b.catalog_key,
        b.requested_model_catalog_key,
        b.model,
        b.provider_native_model,
        b.region_code,
        b.modality,
        b.prompt_tokens,
        b.cached_tokens,
        b.completion_tokens,
        b.customer_charge_amount,
        b.currency,
        b.debit_points,
        b.original_currency_amount,
        b.original_currency_code,
        b.rate_multiplier,
        b.base_input_unit_price,
        b.base_output_unit_price,
        b.cache_read_unit_price,
        b.unit_size
    FROM billable_usage b
    WHERE b.tenant_id = $1
      AND NULLIF(b.request_id, '') IS NOT NULL
      AND b.request_id = ANY (
          ARRAY(
              SELECT DISTINCT COALESCE(NULLIF(t.request_id, ''), CAST(t.id AS TEXT))
              FROM page_order p
              JOIN ai_metering_request_trace t ON t.id = p.id
          )
      )
)
, usage_by_request AS (
    SELECT
        a.request_id,
        a.organization_id,
        a.authorization_organization_id,
        a.owner_name_snapshot,
        a.api_key_name_snapshot,
        a.upstream_account_group_snapshot,
        a.catalog_key,
        a.requested_model_catalog_key,
        a.model,
        a.provider_native_model,
        a.region_code,
        a.modality,
        a.prompt_tokens,
        a.cached_tokens,
        a.completion_tokens,
        a.customer_charge_amount,
        a.currency,
        a.debit_points,
        a.original_currency_amount,
        a.original_currency_code,
        a.rate_multiplier,
        a.base_input_unit_price,
        a.base_output_unit_price,
        a.cache_read_unit_price,
        a.unit_size
    FROM (
        SELECT
            r.request_id,
            r.organization_id,
            r.authorization_organization_id,
            MAX(r.owner_name_snapshot) AS owner_name_snapshot,
            MAX(r.api_key_name_snapshot) AS api_key_name_snapshot,
            MAX(r.upstream_account_group_snapshot) AS upstream_account_group_snapshot,
            MAX(r.catalog_key) AS catalog_key,
            MAX(r.requested_model_catalog_key) AS requested_model_catalog_key,
            MAX(r.model) AS model,
            MAX(r.provider_native_model) AS provider_native_model,
            MAX(r.region_code) AS region_code,
            MAX(r.modality) AS modality,
            CAST(COALESCE(SUM(COALESCE(r.prompt_tokens, 0)), 0) AS TEXT) AS prompt_tokens,
            CAST(COALESCE(SUM(COALESCE(r.cached_tokens, 0)), 0) AS TEXT) AS cached_tokens,
            CAST(COALESCE(SUM(COALESCE(r.completion_tokens, 0)), 0) AS TEXT) AS completion_tokens,
            CAST(COALESCE(SUM(COALESCE(r.customer_charge_amount, 0)), 0) AS TEXT) AS customer_charge_amount,
            MAX(r.currency) AS currency,
            CAST(COALESCE(SUM(COALESCE(r.debit_points, 0)), 0) AS TEXT) AS debit_points,
            CAST(COALESCE(SUM(COALESCE(r.original_currency_amount, 0)), 0) AS TEXT) AS original_currency_amount,
            MAX(r.original_currency_code) AS original_currency_code,
            CAST(COALESCE(MAX(COALESCE(r.rate_multiplier, 1)), 1) AS TEXT) AS rate_multiplier,
            CAST(COALESCE(MAX(COALESCE(r.base_input_unit_price, 0)), 0) AS TEXT) AS base_input_unit_price,
            CAST(COALESCE(MAX(COALESCE(r.base_output_unit_price, 0)), 0) AS TEXT) AS base_output_unit_price,
            CAST(COALESCE(MAX(COALESCE(r.cache_read_unit_price, 0)), 0) AS TEXT) AS cache_read_unit_price,
            CAST(COALESCE(MAX(COALESCE(r.unit_size, 1000000)), 1000000) AS TEXT) AS unit_size
        FROM page_usage_rows r
        GROUP BY r.request_id, r.organization_id, r.authorization_organization_id
    ) a
)
SELECT
    COALESCE(NULLIF(t.uuid, ''), 'trace-' || CAST(t.id AS TEXT)) AS id,
    COALESCE(
        NULLIF(NULLIF(t.owner_name_snapshot, ''), CAST(t.user_id AS TEXT)),
        NULLIF(NULLIF(u.owner_name_snapshot, ''), CAST(t.user_id AS TEXT)),
        NULLIF(iu.display_name, ''),
        NULLIF(iu.email, ''),
        NULLIF(iu.username, ''),
        NULLIF(CAST(t.user_id AS TEXT), ''),
        '-'
    ) AS user_label,
    COALESCE(NULLIF(t.request_id, ''), CAST(t.id AS TEXT)) AS request_id,
    CAST(COALESCE(t.started_at, t.created_at) AS TEXT) AS started_at,
    COALESCE(NULLIF(t.api_key_name_snapshot, ''), NULLIF(u.api_key_name_snapshot, ''), '-') AS api_key_name_snapshot,
    COALESCE(NULLIF(t.account_group_snapshot, ''), NULLIF(u.upstream_account_group_snapshot, ''), '-') AS upstream_account_group_snapshot,
    u.modality AS modality,
    COALESCE(NULLIF(u.provider_native_model, ''), NULLIF(t.provider_native_model, ''), NULLIF(u.model, ''), NULLIF(t.provider_model, ''), '-') AS model,
    COALESCE(NULLIF(u.provider_native_model, ''), NULLIF(t.provider_native_model, ''), NULLIF(u.model, ''), NULLIF(t.provider_model, ''), '') AS provider_native_model,
    COALESCE(NULLIF(u.requested_model_catalog_key, ''), NULLIF(t.requested_model_catalog_key, ''), NULLIF(u.catalog_key, ''), NULLIF(d.resolved_model, ''), NULLIF(t.requested_model, ''), '') AS requested_model_catalog_key,
    COALESCE(NULLIF(u.region_code, ''), NULLIF(t.region_code, ''), '') AS region_code,
    CASE
        WHEN (
            (t.http_status IS NOT NULL AND t.http_status >= 400)
            OR NULLIF(t.provider_error_code, '') IS NOT NULL
            OR NULLIF(NULLIF(CAST(t.error_type AS TEXT), ''), '0') IS NOT NULL
        ) THEN 'error'
        ELSE 'success'
    END AS log_status,
    COALESCE(t.http_status, 0) AS http_status,
    COALESCE(NULLIF(t.http_method, ''), 'POST') AS http_method,
    COALESCE(NULLIF(t.provider_error_code, ''), '') AS error_code,
    CASE NULLIF(NULLIF(CAST(t.error_type AS TEXT), ''), '0')
        WHEN '1' THEN 'provider_error'
        WHEN '2' THEN 'invalid_request_error'
        WHEN '3' THEN 'billing_error'
        ELSE COALESCE(
            NULLIF(NULLIF(CAST(t.error_type AS TEXT), ''), '0'),
            CASE
                WHEN (t.http_status IS NOT NULL AND t.http_status >= 500) THEN 'server_error'
                WHEN (t.http_status IS NOT NULL AND t.http_status >= 400) THEN 'invalid_request_error'
                WHEN NULLIF(t.provider_error_code, '') IS NOT NULL THEN 'provider_error'
                ELSE ''
            END
        )
    END AS error_type,
    COALESCE(NULLIF(t.error_message_masked, ''), '') AS error_message,
    COALESCE(t.latency_ms, 0) AS latency_ms,
    COALESCE(t.ttft_ms, 0) AS ttft_ms,
    CASE WHEN COALESCE(t.streaming, false) THEN 1 ELSE 0 END AS is_stream,
    COALESCE(u.prompt_tokens, CAST(COALESCE(t.prompt_tokens, 0) AS TEXT)) AS prompt_tokens,
    COALESCE(u.cached_tokens, CAST(COALESCE(t.cached_tokens, 0) AS TEXT)) AS cached_tokens,
    COALESCE(u.completion_tokens, CAST(COALESCE(t.completion_tokens, 0) AS TEXT)) AS completion_tokens,
    COALESCE(u.customer_charge_amount, '0') AS customer_charge_amount,
    COALESCE(u.currency, '') AS currency,
    COALESCE(u.debit_points, '0') AS debit_points,
    COALESCE(u.original_currency_amount, '0') AS original_currency_amount,
    COALESCE(u.original_currency_code, '') AS original_currency_code,
    COALESCE(u.rate_multiplier, '1') AS rate_multiplier,
    COALESCE(u.base_input_unit_price, '0') AS base_input_unit_price,
    COALESCE(u.base_output_unit_price, '0') AS base_output_unit_price,
    COALESCE(u.cache_read_unit_price, '0') AS cache_read_unit_price,
    COALESCE(u.unit_size, '1000000') AS unit_size,
    COALESCE(NULLIF(t.request_path, ''), NULLIF(t.endpoint, ''), '-') AS request_path,
    COALESCE(NULLIF(t.reasoning_effort, ''), '-') AS reasoning_effort,
    COALESCE(NULLIF(t.client_ip_masked, ''), '-') AS client_ip_masked,
    COALESCE(NULLIF(trace_detail.metadata->>'userAgent', ''), '') AS user_agent,
    __ATTRIBUTION_PROJECTION__,
    CAST(TRUNC(EXTRACT(EPOCH FROM t.started_at) * 1000000) AS BIGINT) AS cursor_started_at_micros,
    t.id AS cursor_id
FROM page_order p
JOIN ai_metering_request_trace t
  ON t.id = p.id
LEFT JOIN ai_metering_request_trace_detail trace_detail
  ON trace_detail.request_trace_id = t.id
 AND trace_detail.tenant_id = t.tenant_id
 AND trace_detail.organization_id = t.organization_id
LEFT JOIN usage_by_request u
  ON u.request_id = t.request_id
 AND u.organization_id = t.organization_id
 AND COALESCE(u.authorization_organization_id, u.organization_id)
     = COALESCE(t.authorization_organization_id, t.organization_id)
LEFT JOIN iam_user iu
  ON iu.tenant_id = CAST(t.tenant_id AS TEXT)
 AND iu.id = CAST(t.user_id AS TEXT)
LEFT JOIN ai_routing_decision_log d
  ON d.status = 1
 AND d.tenant_id = t.tenant_id
 AND d.organization_id = t.organization_id
 AND d.request_id = t.request_id
-- The user/token/model free-text filters stay on the main query: they decide
-- which records are pageable at all, so they must run before LIMIT.
WHERE (
    $3::text IS NULL
    OR lower(COALESCE(t.owner_name_snapshot, '')) LIKE $3
    OR lower(COALESCE(u.owner_name_snapshot, '')) LIKE $3
    OR lower(COALESCE(iu.display_name, '')) LIKE $3
    OR lower(COALESCE(iu.email, '')) LIKE $3
    OR lower(COALESCE(iu.username, '')) LIKE $3
    OR lower(COALESCE(CAST(t.user_id AS TEXT), '')) LIKE $3
)
AND (
    $4::text IS NULL
    OR lower(COALESCE(t.request_id, '')) LIKE $4
    OR lower(COALESCE(t.api_key_name_snapshot, '')) LIKE $4
    OR lower(COALESCE(t.account_group_snapshot, '')) LIKE $4
    OR lower(COALESCE(u.api_key_name_snapshot, '')) LIKE $4
    OR lower(COALESCE(u.upstream_account_group_snapshot, '')) LIKE $4
)
AND (
    $5::text IS NULL
    OR lower(COALESCE(t.requested_model, '')) LIKE $5
    OR lower(COALESCE(t.provider_model, '')) LIKE $5
    OR lower(COALESCE(u.catalog_key, '')) LIKE $5
    OR lower(COALESCE(u.model, '')) LIKE $5
    OR lower(COALESCE(d.requested_model, '')) LIKE $5
    OR lower(COALESCE(d.resolved_model, '')) LIKE $5
)
AND (
    $6::text IS NULL OR t.seat_id = $6
)
AND (
    $7::text IS NULL OR t.enterprise_order_id = $7
)
AND (
    $11::text IS NULL OR t.membership_seat_assignment_id = $11
)
AND (
    $12::text IS NULL OR t.organization_member_id = $12
)
ORDER BY t.started_at DESC, t.id DESC
"#;

const SUMMARIZE_ADMIN_RECORD_LOGS: &str = r#"
, scoped_traces AS (
    -- Organization scope is the authorization organization, falling back to the
    -- billing organization only when authorization is NULL. There used to be an
    -- extra `OR t.organization_id = $2` disjunct, which the unresolved-request
    -- CTE below did not share. Since `organization_id` defaults to the platform
    -- sentinel 0, that disjunct matched every un-attributed row in the tenant, so
    -- an operator scoped to organization 800 was shown the rows of organizations
    -- 700 and 900. `COALESCE` alone is the correct predicate: it still resolves
    -- rows whose authorization organization is NULL, because those fall back to
    -- their own `organization_id`.
    SELECT
        t.id,
        t.tenant_id,
        t.organization_id,
        t.authorization_organization_id,
        t.user_id,
        t.request_id,
        t.started_at,
        t.seat_attribution_status
    FROM ai_metering_request_trace t
    LEFT JOIN iam_user iu
      ON iu.tenant_id = CAST(t.tenant_id AS TEXT)
     AND iu.id = CAST(t.user_id AS TEXT)
    WHERE t.status = 1
      AND t.tenant_id = $1
      AND (COALESCE(t.authorization_organization_id, t.organization_id) = $2)
      AND t.started_at IS NOT NULL
      AND ($4::text IS NULL OR t.seat_id = $4)
      AND ($5::text IS NULL OR t.enterprise_order_id = $5)
      AND ($6::text IS NULL OR t.membership_seat_assignment_id = $6)
      AND ($7::text IS NULL OR t.organization_member_id = $7)
      AND (
          $3::text IS NULL
          OR lower(COALESCE(t.owner_name_snapshot, '')) LIKE $3
          OR lower(COALESCE(iu.display_name, '')) LIKE $3
          OR lower(COALESCE(iu.email, '')) LIKE $3
          OR lower(COALESCE(iu.username, '')) LIKE $3
          OR lower(COALESCE(CAST(t.user_id AS TEXT), '')) LIKE $3
      )
)
, seat_window AS (
    SELECT
        MIN(started_at) AS first_request_at,
        MAX(started_at) AS last_request_at
    FROM scoped_traces
)
, unresolved_traces AS (
    -- A resolved seat-attributed row always has a seat id, and the attribution
    -- constraint forbids a seat id on any non-resolved seat attribution. The
    -- unresolved denominator therefore cannot be a seat-id predicate: it is
    -- the same tenant/authorization-organization slice, same seat user, same
    -- enterprise order (when provided), inside the seat's own request window,
    -- whose seat attribution never resolved.
    -- Two disjoint org-scope arms let the user/seat lookup use the ordered
    -- attribution-user and owning-organization indexes. A single COALESCE
    -- predicate cannot drive either index and scans the whole tenant slice for
    -- every summary call. The distinct seat-user set is joined once instead of
    -- re-running a correlated EXISTS for every unresolved candidate.
    SELECT t.id
    FROM ai_metering_request_trace t
    JOIN seat_window w
      ON w.first_request_at IS NOT NULL
     AND t.started_at >= w.first_request_at
     AND t.started_at <= w.last_request_at
    JOIN (
        SELECT DISTINCT user_id FROM scoped_traces
    ) s
      ON s.user_id IS NOT DISTINCT FROM t.user_id
    WHERE t.status = 1
      AND t.tenant_id = $1
      AND t.authorization_organization_id = $2
      AND COALESCE(t.seat_attribution_status, 'legacy_unresolved') <> 'resolved'
      AND ($6::text IS NULL OR t.membership_seat_assignment_id IS NULL)
      AND ($5::text IS NULL OR t.enterprise_order_id = $5)
      AND ($7::text IS NULL OR t.organization_member_id = $7)
    UNION ALL
    SELECT t.id
    FROM ai_metering_request_trace t
    JOIN seat_window w
      ON w.first_request_at IS NOT NULL
     AND t.started_at >= w.first_request_at
     AND t.started_at <= w.last_request_at
    JOIN (
        SELECT DISTINCT user_id FROM scoped_traces
    ) s
      ON s.user_id IS NOT DISTINCT FROM t.user_id
    WHERE t.status = 1
      AND t.tenant_id = $1
      AND t.authorization_organization_id IS NULL
      AND t.organization_id = $2
      AND COALESCE(t.seat_attribution_status, 'legacy_unresolved') <> 'resolved'
      AND ($6::text IS NULL OR t.membership_seat_assignment_id IS NULL)
      AND ($5::text IS NULL OR t.enterprise_order_id = $5)
      AND ($7::text IS NULL OR t.organization_member_id = $7)
)
, usage_tokens_by_request AS (
    SELECT
        b.request_id,
        CAST(COALESCE(SUM(COALESCE(b.prompt_tokens, 0)), 0) AS TEXT) AS prompt_tokens,
        CAST(COALESCE(SUM(COALESCE(b.cached_tokens, 0)), 0) AS TEXT) AS cached_tokens,
        CAST(COALESCE(SUM(COALESCE(b.completion_tokens, 0)), 0) AS TEXT) AS completion_tokens,
        CAST(COALESCE(SUM(COALESCE(b.debit_points, 0)), 0) AS TEXT) AS debit_points
    FROM billable_usage b
    WHERE b.tenant_id = $1
      AND (COALESCE(b.authorization_organization_id, b.organization_id) = $2)
      AND EXISTS (
          SELECT 1
          FROM scoped_traces t
          WHERE t.tenant_id = b.tenant_id
            AND t.organization_id = b.organization_id
            AND COALESCE(t.authorization_organization_id, t.organization_id) = COALESCE(b.authorization_organization_id, b.organization_id)
            AND t.request_id = b.request_id
      )
    GROUP BY b.tenant_id, b.organization_id, b.authorization_organization_id, b.request_id
)
, usage_by_request AS (
    SELECT
        b.request_id,
        b.currency,
        CAST(COALESCE(SUM(COALESCE(b.customer_charge_amount, 0)), 0) AS TEXT) AS customer_charge_amount
    FROM billable_usage b
    WHERE b.tenant_id = $1
      AND (COALESCE(b.authorization_organization_id, b.organization_id) = $2)
      AND EXISTS (
          SELECT 1
          FROM scoped_traces t
          WHERE t.tenant_id = b.tenant_id
            AND t.organization_id = b.organization_id
            AND COALESCE(t.authorization_organization_id, t.organization_id) = COALESCE(b.authorization_organization_id, b.organization_id)
            AND t.request_id = b.request_id
      )
    GROUP BY b.tenant_id, b.organization_id, b.authorization_organization_id, b.request_id, b.currency
)
SELECT
    ((SELECT COUNT(*) FROM scoped_traces) + (SELECT COUNT(*) FROM unresolved_traces)) AS request_count,
    CAST(COALESCE((SELECT SUM(CAST(prompt_tokens AS NUMERIC)) FROM usage_tokens_by_request), 0) AS TEXT) AS input_tokens,
    CAST(COALESCE((SELECT SUM(CAST(cached_tokens AS NUMERIC)) FROM usage_tokens_by_request), 0) AS TEXT) AS cache_read_tokens,
    CAST(COALESCE((SELECT SUM(CAST(completion_tokens AS NUMERIC)) FROM usage_tokens_by_request), 0) AS TEXT) AS output_tokens,
    CAST(COALESCE((SELECT SUM(CAST(debit_points AS NUMERIC)) FROM usage_tokens_by_request), 0) AS TEXT) AS points,
    COALESCE((
        SELECT json_agg(json_build_object('currency', currency, 'amount', amount) ORDER BY currency)
        FROM (
            SELECT currency, CAST(SUM(CAST(customer_charge_amount AS NUMERIC)) AS TEXT) AS amount
            FROM usage_by_request
            WHERE NULLIF(currency, '') IS NOT NULL
            GROUP BY currency
        ) cost_totals
    ), '[]'::json) AS costs,
    CAST((SELECT MIN(started_at) FROM scoped_traces) AS TEXT) AS first_request_at,
    CAST((SELECT MAX(started_at) FROM scoped_traces) AS TEXT) AS last_request_at,
    (SELECT COUNT(*) FROM scoped_traces) AS resolved_seat_request_count,
    (SELECT COUNT(*) FROM unresolved_traces) AS unresolved_seat_request_count
"#;

/// Batch seat summary for membership team seat assignments.
///
/// One statement serves a bounded requested seat id set (`$4`): it resolves
/// each seat's own traces, user set and request window once, then computes the
/// unresolved denominator for every seat from the shared trace table. Statement
/// count is constant (`1`) independent of the requested seat count.
const SUMMARIZE_ADMIN_RECORD_LOGS_BY_SEAT: &str = r#"
, requested_seats AS (
    SELECT
        requested.id AS membership_seat_assignment_id,
        requested.ordinality
    FROM unnest($4::text[]) WITH ORDINALITY AS requested(id, ordinality)
)
, scoped_traces AS (
    SELECT
        t.id,
        t.membership_seat_assignment_id AS seat_assignment_id,
        t.user_id,
        t.organization_id,
        t.authorization_organization_id,
        t.request_id,
        t.started_at
    FROM ai_metering_request_trace t
    JOIN requested_seats requested
      ON requested.membership_seat_assignment_id = t.membership_seat_assignment_id
    WHERE t.status = 1
      AND t.tenant_id = $1
      AND (COALESCE(t.authorization_organization_id, t.organization_id) = $2)
      AND t.started_at IS NOT NULL
      AND ($3::text IS NULL OR t.enterprise_order_id = $3)
)
, resolved_by_seat AS (
    SELECT
        seat_assignment_id,
        COUNT(*) AS resolved_count,
        MIN(started_at) AS first_request_at,
        MAX(started_at) AS last_request_at
    FROM scoped_traces
    GROUP BY seat_assignment_id
)
, seat_users AS (
    SELECT DISTINCT seat_assignment_id, user_id
    FROM scoped_traces
)
, unresolved_by_seat AS (
    -- Mirrors the single-seat unresolved denominator once per requested seat:
    -- a resolved membership attribution always carries a membership assignment
    -- id, so candidate unresolved rows have no membership assignment id.
    SELECT
        windows.seat_assignment_id,
        COUNT(DISTINCT t.id) AS unresolved_count
    FROM resolved_by_seat windows
    JOIN seat_users users
      ON users.seat_assignment_id = windows.seat_assignment_id
    JOIN ai_metering_request_trace t
      ON t.user_id IS NOT DISTINCT FROM users.user_id
     AND t.tenant_id = $1
     AND (
         t.authorization_organization_id = $2
         OR (t.authorization_organization_id IS NULL AND t.organization_id = $2)
     )
     AND t.started_at >= windows.first_request_at
     AND t.started_at <= windows.last_request_at
    WHERE t.status = 1
      AND COALESCE(t.seat_attribution_status, 'legacy_unresolved') <> 'resolved'
      AND t.membership_seat_assignment_id IS NULL
      AND ($3::text IS NULL OR t.enterprise_order_id = $3)
    GROUP BY windows.seat_assignment_id
)
, scoped_requests AS (
    SELECT DISTINCT
        traces.seat_assignment_id,
        traces.request_id,
        traces.organization_id,
        COALESCE(traces.authorization_organization_id, traces.organization_id) AS effective_organization_id
    FROM scoped_traces traces
    WHERE NULLIF(traces.request_id, '') IS NOT NULL
)
, seat_billable_usage AS (
    SELECT
        requests.seat_assignment_id,
        usage.request_id,
        usage.currency,
        usage.prompt_tokens,
        usage.cached_tokens,
        usage.completion_tokens,
        usage.debit_points,
        usage.customer_charge_amount
    FROM scoped_requests requests
    JOIN billable_usage usage
      ON usage.tenant_id = $1
     AND usage.request_id = requests.request_id
     AND usage.organization_id = requests.organization_id
     AND COALESCE(usage.authorization_organization_id, usage.organization_id)
         = requests.effective_organization_id
     AND COALESCE(usage.authorization_organization_id, usage.organization_id) = $2
)
, usage_by_seat AS (
    SELECT
        seat_assignment_id,
        CAST(COALESCE(SUM(COALESCE(prompt_tokens, 0)), 0) AS TEXT) AS input_tokens,
        CAST(COALESCE(SUM(COALESCE(cached_tokens, 0)), 0) AS TEXT) AS cache_read_tokens,
        CAST(COALESCE(SUM(COALESCE(completion_tokens, 0)), 0) AS TEXT) AS output_tokens,
        CAST(COALESCE(SUM(COALESCE(debit_points, 0)), 0) AS TEXT) AS points
    FROM seat_billable_usage
    GROUP BY seat_assignment_id
)
, costs_by_seat AS (
    SELECT
        costs.seat_assignment_id,
        json_agg(
            json_build_object('currency', costs.currency, 'amount', costs.amount)
            ORDER BY costs.currency
        ) AS costs
    FROM (
        SELECT
            seat_assignment_id,
            currency,
            CAST(SUM(COALESCE(customer_charge_amount, 0)) AS TEXT) AS amount
        FROM seat_billable_usage
        WHERE NULLIF(currency, '') IS NOT NULL
        GROUP BY seat_assignment_id, currency
    ) costs
    GROUP BY costs.seat_assignment_id
)
SELECT
    requested.membership_seat_assignment_id,
    CAST(
        COALESCE(resolved.resolved_count, 0) + COALESCE(unresolved.unresolved_count, 0)
        AS TEXT
    ) AS request_count,
    COALESCE(usage.input_tokens, '0') AS input_tokens,
    COALESCE(usage.cache_read_tokens, '0') AS cache_read_tokens,
    COALESCE(usage.output_tokens, '0') AS output_tokens,
    COALESCE(usage.points, '0') AS points,
    COALESCE(costs.costs, '[]'::json) AS costs,
    CAST(resolved.first_request_at AS TEXT) AS first_request_at,
    CAST(resolved.last_request_at AS TEXT) AS last_request_at,
    CAST(COALESCE(resolved.resolved_count, 0) AS TEXT) AS resolved_seat_request_count,
    CAST(COALESCE(unresolved.unresolved_count, 0) AS TEXT) AS unresolved_seat_request_count
FROM requested_seats requested
LEFT JOIN resolved_by_seat resolved
  ON resolved.seat_assignment_id = requested.membership_seat_assignment_id
LEFT JOIN unresolved_by_seat unresolved
  ON unresolved.seat_assignment_id = requested.membership_seat_assignment_id
LEFT JOIN usage_by_seat usage
  ON usage.seat_assignment_id = requested.membership_seat_assignment_id
LEFT JOIN costs_by_seat costs
  ON costs.seat_assignment_id = requested.membership_seat_assignment_id
ORDER BY requested.ordinality
"#;

#[derive(Debug, Clone)]
pub struct PostgresAdminRecordStore {
    pool: PgPool,
}

impl PostgresAdminRecordStore {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl AdminRecordStore for PostgresAdminRecordStore {
    fn list_logs<'a>(
        &'a self,
        query: ListAdminRecordLogsQuery,
    ) -> AdminRecordReadFuture<'a, AdminRecordListPage> {
        Box::pin(async move {
            let sql = LIST_ADMIN_RECORD_LOGS
                .replace("__ATTRIBUTION_PROJECTION__", &attribution_projection("t"));
            let rendered_sql = sql.clone();

            // The page CTE resolves `page_size + 1` ordered trace rows before the
            // free-text filters run. When a free-text filter is present the page
            // may therefore contain fewer matches than it has rows, so successive
            // pages are walked with a moving keyset cursor until the caller's page
            // is full or the tenant's history is exhausted. Each step stays a
            // bounded index seek, and the walk is capped so a highly selective
            // filter on a huge tenant cannot hold the request open indefinitely.
            let free_text_active =
                query.user.is_some() || query.token.is_some() || query.model.is_some();
            let mut collected: Vec<sqlx::postgres::PgRow> = Vec::new();
            let mut cursor = query.cursor;
            let mut has_more = false;
            // A full unfiltered page costs one round trip; a filtered page may need
            // several. The cap keeps worst-case latency predictable.
            let max_steps: usize = if free_text_active { 20 } else { 1 };

            for step in 0..max_steps {
                let remaining = usize::try_from(query.page_size)
                    .unwrap_or(usize::MAX)
                    .saturating_add(1)
                    .saturating_sub(collected.len());
                if remaining == 0 {
                    has_more = true;
                    break;
                }
                let fetch_limit = i64::try_from(remaining).unwrap_or(i64::MAX);
                let rows = sqlx::query(with_billable_usage(&rendered_sql))
                    .bind(query.subject.tenant_id)
                    .bind(query.subject.organization_id)
                    .bind(like_filter(query.user.as_deref()))
                    .bind(like_filter(query.token.as_deref()))
                    .bind(like_filter(query.model.as_deref()))
                    .bind(query.seat_id.as_deref())
                    .bind(query.enterprise_order_id.as_deref())
                    .bind(cursor.as_ref().map(|cursor| cursor.started_at_micros))
                    .bind(cursor.as_ref().map(|cursor| cursor.id))
                    .bind(fetch_limit)
                    .bind(query.membership_seat_assignment_id.as_deref())
                    .bind(query.organization_member_id.as_deref())
                    .fetch_all(&self.pool)
                    .await
                    .map_err(sql_error)?;

                let exhausted = i64::try_from(rows.len()).unwrap_or(i64::MAX) < fetch_limit;
                let next_cursor = rows.last().map(|row| AdminRecordCursor {
                    started_at_micros: integer_cell(row, "cursor_started_at_micros"),
                    id: integer_cell(row, "cursor_id"),
                });
                collected.extend(rows);
                has_more = !exhausted;
                if exhausted {
                    break;
                }
                match next_cursor {
                    Some(cursor_step) => cursor = Some(cursor_step),
                    None => break,
                }
                if step + 1 == max_steps && has_more {
                    break;
                }
            }

            let has_more = has_more
                || collected.len() > usize::try_from(query.page_size).unwrap_or(usize::MAX);
            let rows = collected
                .into_iter()
                .take(usize::try_from(query.page_size).unwrap_or(usize::MAX))
                .collect::<Vec<_>>();
            let next_cursor = if has_more {
                rows.last().map(|row| AdminRecordCursor {
                    started_at_micros: integer_cell(row, "cursor_started_at_micros"),
                    id: integer_cell(row, "cursor_id"),
                })
            } else {
                None
            };
            let mut items: Vec<AdminRecordLogItem> = rows
                .into_iter()
                .map(row_to_log)
                .collect::<Result<Vec<_>, DomainError>>()?;
            enrich_with_points_per_unit(&self.pool, &query.subject, &mut items).await;
            Ok(AdminRecordListPage {
                items,
                page_size: query.page_size,
                has_more,
                next_cursor,
            })
        })
    }

    fn summarize_logs<'a>(
        &'a self,
        query: AdminRecordSummaryQuery,
    ) -> AdminRecordReadFuture<'a, AdminRecordSummary> {
        Box::pin(async move {
            let seat_id = query.seat_id;
            let enterprise_order_id = query.enterprise_order_id;
            let membership_seat_assignment_id = query.membership_seat_assignment_id;
            let organization_member_id = query.organization_member_id;
            let row = sqlx::query(with_billable_usage(SUMMARIZE_ADMIN_RECORD_LOGS))
                .bind(query.subject.tenant_id)
                .bind(query.subject.organization_id)
                .bind(like_filter(query.user.as_deref()))
                .bind(seat_id.as_deref())
                .bind(enterprise_order_id.as_deref())
                .bind(membership_seat_assignment_id.as_deref())
                .bind(organization_member_id.as_deref())
                .fetch_one(&self.pool)
                .await
                .map_err(sql_error)?;
            row_to_summary(
                &row,
                seat_id,
                enterprise_order_id,
                membership_seat_assignment_id,
            )
        })
    }

    fn summarize_membership_seats<'a>(
        &'a self,
        query: AdminRecordSummaryBatchQuery,
    ) -> AdminRecordReadFuture<'a, Vec<AdminRecordSummary>> {
        Box::pin(async move {
            let enterprise_order_id = query.enterprise_order_id;
            let membership_seat_assignment_ids = query.membership_seat_assignment_ids;
            if membership_seat_assignment_ids.is_empty() {
                return Ok(Vec::new());
            }
            let rows = sqlx::query(with_billable_usage(SUMMARIZE_ADMIN_RECORD_LOGS_BY_SEAT))
                .bind(query.subject.tenant_id)
                .bind(query.subject.organization_id)
                .bind(enterprise_order_id.as_deref())
                .bind(membership_seat_assignment_ids.as_slice())
                .fetch_all(&self.pool)
                .await
                .map_err(sql_error)?;
            rows.iter()
                .map(|row| row_to_batch_summary(row, enterprise_order_id.clone()))
                .collect()
        })
    }
}

fn row_to_summary(
    row: &sqlx::postgres::PgRow,
    seat_id: Option<String>,
    enterprise_order_id: Option<String>,
    membership_seat_assignment_id: Option<String>,
) -> Result<AdminRecordSummary, DomainError> {
    summary_from_row(
        row,
        seat_id
            .or(membership_seat_assignment_id)
            .unwrap_or_default(),
        enterprise_order_id,
    )
}

fn row_to_batch_summary(
    row: &sqlx::postgres::PgRow,
    enterprise_order_id: Option<String>,
) -> Result<AdminRecordSummary, DomainError> {
    summary_from_row(
        row,
        string_cell(row, "membership_seat_assignment_id"),
        enterprise_order_id,
    )
}

fn summary_from_row(
    row: &sqlx::postgres::PgRow,
    seat_id: String,
    enterprise_order_id: Option<String>,
) -> Result<AdminRecordSummary, DomainError> {
    let costs = row
        .try_get::<Option<serde_json::Value>, _>("costs")
        .map_err(|error| DomainError::new(format!("invalid admin record costs: {error}")))?
        .unwrap_or_else(|| serde_json::json!([]));
    let costs = serde_json::from_value::<Vec<AdminRecordCurrencyAmount>>(costs)
        .map_err(|error| DomainError::new(format!("invalid admin record costs: {error}")))?;
    let input_tokens = summary_integer(row, "input_tokens")?;
    let cache_read_tokens = summary_integer(row, "cache_read_tokens")?;
    let output_tokens = summary_integer(row, "output_tokens")?;
    Ok(AdminRecordSummary {
        seat_id,
        enterprise_order_id,
        request_count: summary_integer(row, "request_count")?,
        input_tokens,
        cache_read_tokens,
        output_tokens,
        total_tokens: input_tokens
            .checked_add(cache_read_tokens)
            .and_then(|total| total.checked_add(output_tokens))
            .ok_or_else(|| DomainError::new("admin record token total overflow"))?,
        points: summary_decimal(row, "points")?,
        costs,
        first_request_at: optional_string_cell(row, "first_request_at"),
        last_request_at: optional_string_cell(row, "last_request_at"),
        resolved_seat_request_count: summary_integer(row, "resolved_seat_request_count")?,
        unresolved_seat_request_count: summary_integer(row, "unresolved_seat_request_count")?,
    })
}

fn summary_integer(row: &sqlx::postgres::PgRow, column: &str) -> DomainResult<i64> {
    optional_integer_cell(row, column)
        .ok_or_else(|| DomainError::new(format!("invalid admin record summary {column}")))
}

fn summary_decimal(row: &sqlx::postgres::PgRow, column: &str) -> DomainResult<String> {
    decimal_value_string(&string_cell(row, column), 6, "admin record summary points")
}

fn optional_string_cell(row: &sqlx::postgres::PgRow, column: &str) -> Option<String> {
    let value = string_cell(row, column);
    (!value.is_empty()).then_some(value)
}

fn row_to_log(row: sqlx::postgres::PgRow) -> Result<AdminRecordLogItem, DomainError> {
    let attribution = map_attribution(&row)?;
    Ok(AdminRecordLogItem {
        membership_subscription_id: attribution.membership_subscription_id.clone(),
        membership_seat_assignment_id: attribution.membership_seat_assignment_id.clone(),
        membership_seat_no: attribution.membership_seat_no.clone(),
        membership_subscription_status: attribution.membership_subscription_status.clone(),
        organization_member_id: attribution.organization_member_id.clone(),
        id: string_cell(&row, "id"),
        user: string_cell(&row, "user_label"),
        gateway_request_id: string_cell(&row, "request_id"),
        time: string_cell(&row, "started_at"),
        token_name: string_cell(&row, "api_key_name_snapshot"),
        group: string_cell(&row, "upstream_account_group_snapshot"),
        log_type: modality_label(optional_integer_cell(&row, "modality")),
        model: string_cell(&row, "model"),
        provider_native_model: string_cell(&row, "provider_native_model"),
        requested_model_catalog_key: string_cell(&row, "requested_model_catalog_key"),
        region_code: string_cell(&row, "region_code"),
        status: string_cell(&row, "log_status"),
        http_status: integer_cell(&row, "http_status"),
        http_method: http_method_label(&string_cell(&row, "http_method")),
        error_code: string_cell(&row, "error_code"),
        error_type: string_cell(&row, "error_type"),
        error_message: string_cell(&row, "error_message"),
        total_time: duration_label(integer_cell(&row, "latency_ms")),
        ttft: duration_label(integer_cell(&row, "ttft_ms")),
        is_stream: integer_cell(&row, "is_stream") != 0,
        input_tokens: integer_cell(&row, "prompt_tokens"),
        cache_read_tokens: integer_cell(&row, "cached_tokens"),
        output_tokens: integer_cell(&row, "completion_tokens"),
        cost: decimal_string_cell(
            &row,
            "customer_charge_amount",
            6,
            "admin record customer charge",
        )?,
        currency: string_cell(&row, "currency"),
        points: string_cell(&row, "debit_points"),
        original_currency_amount: decimal_string_cell(
            &row,
            "original_currency_amount",
            6,
            "admin record original currency amount",
        )?,
        original_currency_code: string_cell(&row, "original_currency_code"),
        multiplier: decimal_string_cell(
            &row,
            "rate_multiplier",
            6,
            "admin record rate multiplier",
        )?,
        base_input_price: decimal_string_cell(
            &row,
            "base_input_unit_price",
            6,
            "admin record base input price",
        )?,
        base_output_price: decimal_string_cell(
            &row,
            "base_output_unit_price",
            6,
            "admin record base output price",
        )?,
        cache_read_price: decimal_string_cell(
            &row,
            "cache_read_unit_price",
            6,
            "admin record cache read price",
        )?,
        unit_size: decimal_string_cell(&row, "unit_size", 6, "admin record unit size")?,
        points_per_unit: String::new(),
        path: string_cell(&row, "request_path"),
        reasoning_effort: string_cell(&row, "reasoning_effort"),
        ip: string_cell(&row, "client_ip_masked"),
        user_agent: string_cell(&row, "user_agent"),
        attribution,
    })
}

/// Resolves the configured Token Bank points-per-currency-unit rate from the
/// subject's recharge/billing exchange settings and annotates each admin
/// record with it, so the frontend renders the points budget and formula at
/// the configured rate regardless of an individual record's debit or cash
/// amount.
async fn enrich_with_points_per_unit(
    pool: &PgPool,
    subject: &AdminRecordSubject,
    items: &mut [AdminRecordLogItem],
) {
    let Ok(settings) = load_recharge_settings_model(
        pool,
        AdminMarketingSubject {
            tenant_id: subject.tenant_id,
            organization_id: subject.organization_id,
            operator_id: subject.operator_id,
            operator_type: subject.operator_type,
        },
    )
    .await
    else {
        return;
    };
    for item in items.iter_mut() {
        if let Ok(points_per_unit) = points_per_currency_unit_string(&item.currency, &settings) {
            item.points_per_unit = points_per_unit;
        }
    }
}

fn like_filter(value: Option<&str>) -> Option<String> {
    value.map(|value| format!("%{}%", value.to_ascii_lowercase()))
}

fn duration_label(value: i64) -> String {
    format!("{value}ms")
}

fn modality_label(value: Option<i64>) -> String {
    model_modality::label(value).to_owned()
}

fn http_method_label(value: &str) -> String {
    match value.trim().to_ascii_uppercase().as_str() {
        "GET" => "GET",
        "PUT" => "PUT",
        "PATCH" => "PATCH",
        "DELETE" => "DELETE",
        "OPTIONS" => "OPTIONS",
        "HEAD" => "HEAD",
        _ => "POST",
    }
    .to_owned()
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
        .or_else(|| {
            row.try_get::<Option<i32>, _>(column)
                .ok()
                .flatten()
                .map(i64::from)
        })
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

fn decimal_string_cell(
    row: &sqlx::postgres::PgRow,
    column: &str,
    digits: u32,
    field_name: &str,
) -> Result<String, DomainError> {
    let value = string_cell(row, column);
    decimal_value_string(&value, digits, field_name)
}

fn decimal_value_string(value: &str, digits: u32, field_name: &str) -> Result<String, DomainError> {
    DecimalValue::parse(value)
        .map(|amount| amount.to_fixed_string(digits))
        .map_err(|_| DomainError::new(format!("invalid {field_name}: {value}")))
}

fn sql_error(error: sqlx::Error) -> DomainError {
    redacted_store_error("failed to load admin record data", error)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::infrastructure::sql::model_modality::{MODALITY_IMAGE, MODALITY_TEXT};

    #[test]
    fn modality_label_reports_unknown_instead_of_defaulting_to_text() {
        assert_eq!("text", modality_label(Some(MODALITY_TEXT)));
        assert_eq!("image", modality_label(Some(MODALITY_IMAGE)));
        assert_eq!("unknown", modality_label(None));
        assert_eq!("unknown", modality_label(Some(99)));
    }

    #[test]
    fn http_method_label_normalizes_known_methods_and_defaults_to_post() {
        assert_eq!("GET", http_method_label("get"));
        assert_eq!("PATCH", http_method_label(" PATCH "));
        assert_eq!("POST", http_method_label(""));
        assert_eq!("POST", http_method_label("TRACE"));
    }

    #[test]
    fn list_logs_projects_http_method_for_request_url_signature() {
        assert!(LIST_ADMIN_RECORD_LOGS
            .contains("COALESCE(NULLIF(t.http_method, ''), 'POST') AS http_method"));
    }

    #[test]
    fn decimal_value_string_rejects_invalid_database_amount() {
        assert_eq!(
            "12.300000",
            decimal_value_string("12.3", 6, "admin record amount").unwrap()
        );

        let unsupported = decimal_value_string("not-money", 6, "admin record amount")
            .expect_err("invalid admin record money must fail");
        assert!(
            unsupported
                .to_string()
                .contains("invalid admin record amount: not-money"),
            "{unsupported}"
        );
    }

    #[test]
    fn list_logs_aggregates_upstream_account_group_from_billable_usage_cte() {
        let compacted = LIST_ADMIN_RECORD_LOGS
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");
        assert!(
            compacted.contains(
                "MAX(r.upstream_account_group_snapshot) AS upstream_account_group_snapshot"
            ),
            "admin record Postgres SQL must aggregate the billable_usage CTE column upstream_account_group_snapshot"
        );
        assert!(
            !compacted.contains("MAX(r.account_group_snapshot)"),
            "admin record Postgres SQL must not aggregate a missing billable_usage column named account_group_snapshot"
        );
    }

    #[test]
    fn list_logs_uses_keyset_pagination_without_offset_or_window_count() {
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("t.started_at < TIMESTAMPTZ 'epoch'"),
            "admin record SQL must page by the (started_at, id) keyset"
        );
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("LIMIT $10"),
            "admin record SQL must bound the page with LIMIT"
        );
        assert!(
            !LIST_ADMIN_RECORD_LOGS.contains("COUNT(*) OVER()"),
            "admin record SQL must not compute a window count over the whole tenant"
        );
        assert!(
            !LIST_ADMIN_RECORD_LOGS.contains("OFFSET"),
            "admin record SQL must not paginate with OFFSET"
        );
        assert!(
            !LIST_ADMIN_RECORD_LOGS.contains("ROW_NUMBER() OVER"),
            "admin record SQL must not rank the whole tenant before paging"
        );
    }

    #[test]
    fn list_logs_projects_the_last_row_cursor() {
        assert!(LIST_ADMIN_RECORD_LOGS.contains("AS cursor_started_at_micros"));
        assert!(LIST_ADMIN_RECORD_LOGS.contains("t.id AS cursor_id"));
    }

    #[test]
    fn list_logs_enriches_user_label_from_iam_user_before_numeric_id() {
        assert!(LIST_ADMIN_RECORD_LOGS.contains("LEFT JOIN iam_user iu"));
        assert!(LIST_ADMIN_RECORD_LOGS.contains("iu.tenant_id = CAST(t.tenant_id AS TEXT)"));
        assert!(LIST_ADMIN_RECORD_LOGS.contains("iu.id = CAST(t.user_id AS TEXT)"));
        assert_user_label_order(LIST_ADMIN_RECORD_LOGS);
    }

    #[test]
    fn list_logs_user_filter_searches_iam_user_identity_fields() {
        assert!(LIST_ADMIN_RECORD_LOGS.contains("lower(COALESCE(iu.display_name, '')) LIKE $3"));
        assert!(LIST_ADMIN_RECORD_LOGS.contains("lower(COALESCE(iu.email, '')) LIKE $3"));
        assert!(LIST_ADMIN_RECORD_LOGS.contains("lower(COALESCE(iu.username, '')) LIKE $3"));
    }

    #[test]
    fn list_logs_joins_trace_detail_and_summary_avoids_wide_trace_rows() {
        assert!(
            LIST_ADMIN_RECORD_LOGS
                .contains("LEFT JOIN ai_metering_request_trace_detail trace_detail"),
            "admin record list must join the trace detail side table for attribution snapshot"
        );
        assert!(
            !LIST_ADMIN_RECORD_LOGS.contains("SELECT t.*"),
            "admin record list must not select the wide trace row"
        );
        assert!(
            !SUMMARIZE_ADMIN_RECORD_LOGS.contains("SELECT t.*"),
            "admin record summary must project only the scalar trace columns it aggregates"
        );
    }

    #[test]
    fn list_logs_projects_user_agent_from_trace_detail_metadata() {
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("trace_detail.metadata->>'userAgent'"),
            "admin record Postgres SQL must project the full User-Agent from trace detail metadata"
        );
        assert!(
            !LIST_ADMIN_RECORD_LOGS.contains("t.metadata->>'userAgent'"),
            "admin record Postgres SQL must not detoast the legacy main-table trace metadata"
        );
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("AS user_agent"),
            "admin record Postgres SQL must expose a user_agent column for API serialization"
        );
    }

    #[test]
    fn list_logs_query_defaults_null_latency_to_zero() {
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("COALESCE(t.latency_ms, 0) AS latency_ms"),
            "admin record Postgres SQL must project latency_ms with a zero default so traces without measured latency do not fail the page"
        );
        assert!(
            !LIST_ADMIN_RECORD_LOGS.contains("t.latency_ms AS latency_ms"),
            "admin record Postgres SQL must not project raw nullable latency_ms"
        );
    }

    #[test]
    fn list_logs_preserves_authorization_and_billing_org_visibility() {
        // The scope predicate is split into three indexable `UNION ALL` arms so
        // each arm is an ordered index seek. The union of the arms must still be
        // exactly the original scope:
        //   COALESCE(authorization_organization_id, organization_id) = $2
        //   OR billing_organization_id = $2
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("t.authorization_organization_id = $2"),
            "the authorized-organization arm must test the authorization organization"
        );
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("t.authorization_organization_id IS NULL")
                && LIST_ADMIN_RECORD_LOGS.contains("t.organization_id = $2"),
            "the fallback arm must preserve the owning-organization fallback for unresolved attribution"
        );
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("t.billing_organization_id = $2"),
            "billing-organization visibility must remain part of the record-log scope"
        );
        assert!(
            !LIST_ADMIN_RECORD_LOGS
                .contains("COALESCE(t.authorization_organization_id, t.organization_id) = $2"),
            "the page predicate must not wrap the scope in COALESCE: that is not sargable and \
             forces a tenant-wide scan plus sort"
        );
        assert_eq!(
            LIST_ADMIN_RECORD_LOGS.matches("UNION ALL").count(),
            3,
            "the scope must be exactly three disjoint-ordered arms joined by UNION ALL"
        );
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("SELECT DISTINCT ON (candidate.id)"),
            "a row authorized and billed to the same organization must still yield one row"
        );
        assert!(LIST_ADMIN_RECORD_LOGS.contains("__ATTRIBUTION_PROJECTION__"));
        let compacts: String = LIST_ADMIN_RECORD_LOGS
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");
        assert!(compacts.contains(
            "COALESCE(u.authorization_organization_id, u.organization_id) = COALESCE(t.authorization_organization_id, t.organization_id)"
        ));
    }

    #[test]
    fn list_logs_resolves_the_page_before_joining_billable_usage() {
        // The page CTE must be materialized so the ledger join is bounded by page
        // size. Without MATERIALIZED the CTE is inlined and `billable_usage` is
        // evaluated over the tenant's whole history for every page row.
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("page_order AS MATERIALIZED ("),
            "the page CTE must be materialized so downstream joins see at most page_size + 1 rows"
        );
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("LIMIT $10"),
            "the materialized page must stay bounded by the keyset limit"
        );
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("FROM billable_usage b\n    WHERE b.tenant_id = $1"),
            "billable usage must be scoped to the observed tenant only"
        );
        assert!(
            LIST_ADMIN_RECORD_LOGS.contains("b.request_id = ANY ("),
            "billable usage must be restricted to the request ids present on the page"
        );
        assert!(
            !LIST_ADMIN_RECORD_LOGS.contains(
                "GROUP BY tenant_id, organization_id, authorization_organization_id, request_id"
            ),
            "billable usage must not be aggregated over the tenant's whole history"
        );
    }

    #[test]
    fn list_logs_filters_exact_seat_and_enterprise_order_attribution() {
        assert!(LIST_ADMIN_RECORD_LOGS.contains("$6::text IS NULL OR t.seat_id = $6"));
        assert!(LIST_ADMIN_RECORD_LOGS.contains("$7::text IS NULL OR t.enterprise_order_id = $7"));
    }

    #[test]
    fn summary_aggregates_usage_once_per_request_and_keeps_org_scope() {
        assert!(SUMMARIZE_ADMIN_RECORD_LOGS.contains("t.seat_id = $4"));
        assert!(SUMMARIZE_ADMIN_RECORD_LOGS
            .contains("(COALESCE(t.authorization_organization_id, t.organization_id) = $2)"));
        assert!(SUMMARIZE_ADMIN_RECORD_LOGS.contains(
            "GROUP BY b.tenant_id, b.organization_id, b.authorization_organization_id, b.request_id"
        ));
        assert!(SUMMARIZE_ADMIN_RECORD_LOGS.contains("json_agg"));
        assert!(!SUMMARIZE_ADMIN_RECORD_LOGS.contains("LIMIT"));
    }

    #[test]
    fn summary_counts_unresolved_requests_from_the_seat_window_instead_of_a_seat_id() {
        assert!(
            SUMMARIZE_ADMIN_RECORD_LOGS
                .contains("((SELECT COUNT(*) FROM scoped_traces) + (SELECT COUNT(*) FROM unresolved_traces)) AS request_count"),
            "seat summary request count must be resolved plus unresolved"
        );
        assert!(
            SUMMARIZE_ADMIN_RECORD_LOGS
                .contains("(SELECT COUNT(*) FROM scoped_traces) AS resolved_seat_request_count"),
            "resolved seat request count must count only the exact seat"
        );
        assert!(
            SUMMARIZE_ADMIN_RECORD_LOGS.contains(
                "(SELECT COUNT(*) FROM unresolved_traces) AS unresolved_seat_request_count"
            ),
            "unresolved seat request count must come from the unresolved CTE"
        );
        let unresolved_cte = SUMMARIZE_ADMIN_RECORD_LOGS
            .split_once(", unresolved_traces AS (")
            .expect("summary SQL must declare the unresolved CTE")
            .1
            .split_once(", usage_tokens_by_request AS (")
            .expect("unresolved CTE must end before the token aggregation")
            .0;
        assert!(
            !unresolved_cte.contains("seat_id = $4") && !unresolved_cte.contains("seat_id ="),
            "the unresolved denominator must not filter by seat id: the database forbids a seat id on a non-resolved attribution"
        );
        assert!(
            unresolved_cte.contains("t.started_at >= w.first_request_at")
                && unresolved_cte.contains("t.started_at <= w.last_request_at"),
            "unresolved requests must stay inside the seat's first..last request window"
        );
        assert!(
            unresolved_cte
                .contains("COALESCE(t.seat_attribution_status, 'legacy_unresolved') <> 'resolved'"),
            "unresolved requests must exclude resolved seat attributions"
        );
        assert!(
            unresolved_cte.contains("s.user_id IS NOT DISTINCT FROM t.user_id"),
            "unresolved requests must share the seat user"
        );
        assert!(
            unresolved_cte.contains("t.authorization_organization_id = $2")
                && unresolved_cte.contains("t.authorization_organization_id IS NULL")
                && unresolved_cte.contains("t.organization_id = $2"),
            "unresolved requests must use index-friendly organization branches"
        );
    }

    fn assert_user_label_order(sql: &str) {
        let owner_snapshot = sql.find("NULLIF(t.owner_name_snapshot, '')").unwrap();
        let usage_snapshot = sql.find("NULLIF(u.owner_name_snapshot, '')").unwrap();
        let display_name = sql.find("NULLIF(iu.display_name, '')").unwrap();
        let email = sql.find("NULLIF(iu.email, '')").unwrap();
        let username = sql.find("NULLIF(iu.username, '')").unwrap();
        let user_id = sql.find("NULLIF(CAST(t.user_id AS TEXT), '')").unwrap();

        assert!(owner_snapshot < usage_snapshot);
        assert!(usage_snapshot < display_name);
        assert!(display_name < email);
        assert!(email < username);
        assert!(username < user_id);
    }
}
