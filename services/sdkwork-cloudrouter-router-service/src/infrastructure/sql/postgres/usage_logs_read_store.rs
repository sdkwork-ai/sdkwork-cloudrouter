use crate::infrastructure::sql::store_error::redacted_store_error;
use sqlx::{PgPool, Row};

use crate::domain::{DecimalValue, DomainError};
use crate::infrastructure::sql::model_modality;
use crate::infrastructure::sql::postgres::admin_marketing_store::load_recharge_settings_model;
use crate::infrastructure::sql::postgres::billing_read_projection::with_billable_usage;
use crate::infrastructure::sql::postgres::usage_attribution_projection::{
    attribution_projection, map_attribution,
};
use crate::ports::points_per_currency_unit_string;
use crate::ports::{
    AdminMarketingSubject, UsageLogItem, UsageLogsCursor, UsageLogsPage, UsageLogsQuery,
    UsageLogsReadFuture, UsageLogsReadStore, UsageLogsStatus, UsageLogsSubject,
};

const USAGE_SPEND_DECIMAL_DIGITS: u32 = 9;

/// Bounded candidate scan for the dedup phase: traces in page order,
/// keyset-advanced in Rust. The previous shape window-deduplicated the
/// user's entire history in range before LIMIT could apply, so every page
/// cost O(history); now the store walks batches and stops once the page
/// is full (see `load_usage_logs`).
const LIST_USAGE_LOG_CANDIDATES: &str = r#"
-- The effective organization is COALESCE(authorization_organization_id,
-- organization_id). Expressing that as two disjoint ordered arms lets each
-- arm use its own composite index:
--   * authorization branch -> idx_ai_metering_request_trace_attribution_user
--   * legacy owning-organization fallback -> idx_ai_metering_request_trace_user_status_started
-- A single COALESCE predicate cannot drive either index and degrades the
-- hottest usage-log page into a tenant-wide scan plus sort.
SELECT id, rk, started_at
FROM (
    (
        SELECT
            t.id,
            COALESCE(NULLIF(t.request_id, ''), CAST(t.id AS TEXT)) AS rk,
            t.started_at
        FROM ai_metering_request_trace t
        WHERE t.status = 1
          AND t.tenant_id = $1
          AND t.authorization_organization_id = $2
          AND t.user_id = $3
          AND t.started_at IS NOT NULL
          AND ($4::text IS NULL OR t.started_at >= $4::timestamptz)
          AND ($5::text IS NULL OR t.started_at <= $5::timestamptz)
          AND ($6::bigint IS NULL
               OR (t.started_at, t.id) < (TIMESTAMPTZ 'epoch' + ($6::bigint * INTERVAL '1 microsecond'), $7::bigint))
          AND ($9::text IS NULL OR t.membership_seat_assignment_id = $9)
          AND ($10::text IS NULL OR t.organization_member_id = $10)
        ORDER BY t.started_at DESC, t.id DESC
        LIMIT $8
    )
    UNION ALL
    (
        SELECT
            t.id,
            COALESCE(NULLIF(t.request_id, ''), CAST(t.id AS TEXT)) AS rk,
            t.started_at
        FROM ai_metering_request_trace t
        WHERE t.status = 1
          AND t.tenant_id = $1
          AND t.authorization_organization_id IS NULL
          AND t.organization_id = $2
          AND t.user_id = $3
          AND t.started_at IS NOT NULL
          AND ($4::text IS NULL OR t.started_at >= $4::timestamptz)
          AND ($5::text IS NULL OR t.started_at <= $5::timestamptz)
          AND ($6::bigint IS NULL
               OR (t.started_at, t.id) < (TIMESTAMPTZ 'epoch' + ($6::bigint * INTERVAL '1 microsecond'), $7::bigint))
          AND ($9::text IS NULL OR t.membership_seat_assignment_id = $9)
          AND ($10::text IS NULL OR t.organization_member_id = $10)
        ORDER BY t.started_at DESC, t.id DESC
        LIMIT $8
    )
) candidates
ORDER BY started_at DESC, id DESC
LIMIT $8
"#;

const LOAD_USAGE_LOGS: &str = r#"
, selected_trace AS (
    -- Page-resolved trace ids only (dedup happened in the bounded candidate
    -- scan above); joins and aggregates below run over at most the page.
    -- Project the narrow trace row explicitly: the large attribution snapshot
    -- lives in ai_metering_request_trace_detail and is joined by the page.
    SELECT
        t.id, t.uuid, t.tenant_id, t.organization_id, t.user_id, t.request_id,
        t.trace_id, t.status, t.created_at, t.retention_until, t.legal_hold,
        t.authorization_organization_id, t.billing_organization_id, t.application_id,
        t.enterprise_order_id, t.enterprise_order_no, t.seat_id, t.seat_name_snapshot,
        t.seat_assigned_at_epoch_millis, t.seat_allocation_method, t.seat_policy_id,
        t.user_name_snapshot, t.authorization_organization_name_snapshot,
        t.billing_organization_name_snapshot, t.usage_attribution_status,
        t.seat_attribution_status, t.attribution_reason_code,
        t.attribution_resolved_at_epoch_millis, t.commerce_order_id,
        t.commerce_subscription_id, t.commerce_payment_id, t.billing_wallet_id,
        t.membership_subscription_id, t.membership_seat_assignment_id,
        t.membership_seat_no, t.membership_subscription_status,
        t.organization_member_id,
        t.usage_attribution_schema_version, t.attempt_no, t.decision_log_id,
        t.api_key_id, t.api_key_name_snapshot, t.account_group_id,
        t.account_group_snapshot, t.owner_type, t.owner_id, t.owner_name_snapshot,
        t.supplier_id, t.account_id, t.account_name_snapshot, t.requested_model,
        t.requested_model_catalog_key, t.provider_model, t.provider_native_model,
        t.gateway_instance_id, t.gateway_instance_code_snapshot,
        t.gateway_region_code_snapshot, t.gateway_node_name_snapshot, t.region_code,
        t.endpoint, t.request_path, t.http_method, t.http_status,
        t.provider_error_code, t.error_type, t.started_at, t.ended_at,
        t.latency_ms, t.ttft_ms, t.streaming, t.request_bytes, t.response_bytes,
        t.prompt_tokens, t.completion_tokens, t.cached_tokens, t.total_tokens,
        t.request_payload_hash, t.response_payload_hash, t.error_message_masked,
        t.reasoning_effort, t.client_ip_hash, t.client_ip_masked, t.client_ip_region,
        t.user_agent_hash
    FROM ai_metering_request_trace t
    WHERE t.id = ANY($12::bigint[])
),
usage_by_request AS (
    SELECT
        tenant_id,
        organization_id,
        authorization_organization_id,
        request_id,
        MAX(catalog_key) AS catalog_key,
        MAX(requested_model_catalog_key) AS requested_model_catalog_key,
        MAX(model) AS model,
        MAX(provider_native_model) AS provider_native_model,
        MAX(region_code) AS region_code,
        MAX(modality) AS modality,
        CAST(COALESCE(SUM(COALESCE(prompt_tokens, 0)), 0) AS TEXT) AS prompt_tokens,
        CAST(COALESCE(SUM(COALESCE(cached_tokens, 0)), 0) AS TEXT) AS cached_tokens,
        CAST(COALESCE(SUM(COALESCE(completion_tokens, 0)), 0) AS TEXT) AS completion_tokens,
        CAST(COALESCE(SUM(COALESCE(customer_charge_amount, 0)), 0) AS TEXT) AS customer_charge_amount,
        MAX(currency) AS currency,
        CAST(COALESCE(SUM(COALESCE(debit_points, 0)), 0) AS TEXT) AS debit_points,
        CAST(COALESCE(SUM(COALESCE(original_currency_amount, 0)), 0) AS TEXT) AS original_currency_amount,
        MAX(original_currency_code) AS original_currency_code,
        CAST(COALESCE(MAX(COALESCE(rate_multiplier, 1)), 1) AS TEXT) AS rate_multiplier,
        CAST(COALESCE(MAX(COALESCE(base_input_unit_price, 0)), 0) AS TEXT) AS base_input_unit_price,
        CAST(COALESCE(MAX(COALESCE(base_output_unit_price, 0)), 0) AS TEXT) AS base_output_unit_price,
        CAST(COALESCE(MAX(COALESCE(cache_read_unit_price, 0)), 0) AS TEXT) AS cache_read_unit_price,
        CAST(COALESCE(MAX(COALESCE(unit_size, 1000000)), 1000000) AS TEXT) AS unit_size
    FROM billable_usage
    WHERE tenant_id = $1
      AND COALESCE(authorization_organization_id, organization_id) = $2
      AND user_id = $3
      AND request_id = ANY($13::text[])
      AND NULLIF(request_id, '') IS NOT NULL
      AND ($4::text IS NULL OR occurred_at >= $4::timestamptz)
      AND ($5::text IS NULL OR occurred_at <= $5::timestamptz)
    GROUP BY tenant_id, organization_id, authorization_organization_id, request_id
)
SELECT
    CAST(t.id AS TEXT) AS id,
    CAST(TRUNC(EXTRACT(EPOCH FROM t.started_at) * 1000000) AS BIGINT) AS cursor_started_at_micros,
    t.id AS cursor_id,    COALESCE(NULLIF(t.request_id, ''), CAST(t.id AS TEXT)) AS request_id,
    CAST(COALESCE(t.started_at, t.created_at) AS TEXT) AS started_at,
    COALESCE(NULLIF(t.api_key_name_snapshot, ''), '-') AS api_key_name_snapshot,
    COALESCE(NULLIF(g.group_name_i18n->>$11, ''), NULLIF(g.group_name, ''), NULLIF(t.account_group_snapshot, ''), '-') AS upstream_account_group_display_name,
    COALESCE(
        u.modality,
        CASE
            WHEN lower(COALESCE(t.endpoint, t.request_path, '')) LIKE '%embedding%' THEN 6
            ELSE 1
        END
    ) AS modality,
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
    __ATTRIBUTION_PROJECTION__
FROM selected_trace t
LEFT JOIN ai_metering_request_trace_detail trace_detail
  ON trace_detail.request_trace_id = t.id
 AND trace_detail.tenant_id = t.tenant_id
 AND trace_detail.organization_id = t.organization_id
LEFT JOIN ai_upstream_account_group g
  ON g.status = 1
 AND g.tenant_id = t.tenant_id
 AND g.organization_id = t.organization_id
 AND g.id = t.account_group_id
LEFT JOIN usage_by_request u
  ON u.tenant_id = t.tenant_id
 AND COALESCE(u.authorization_organization_id, u.organization_id) = COALESCE(t.authorization_organization_id, t.organization_id)
 AND u.request_id = t.request_id
LEFT JOIN ai_routing_decision_log d
  ON d.status = 1
 AND d.tenant_id = t.tenant_id
 AND d.organization_id = t.organization_id
 AND d.request_id = t.request_id
WHERE (
    $6::text IS NULL
    OR lower(COALESCE(t.request_id, '')) LIKE $6
    OR lower(COALESCE(t.api_key_name_snapshot, '')) LIKE $6
    OR lower(COALESCE(t.account_group_snapshot, '')) LIKE $6
    OR lower(COALESCE(g.group_name, '')) LIKE $6
    OR lower(COALESCE(t.requested_model, '')) LIKE $6
    OR lower(COALESCE(t.requested_model_catalog_key, '')) LIKE $6
    OR lower(COALESCE(t.provider_native_model, '')) LIKE $6
    OR lower(COALESCE(u.catalog_key, '')) LIKE $6
    OR lower(COALESCE(u.requested_model_catalog_key, '')) LIKE $6
    OR lower(COALESCE(u.model, '')) LIKE $6
    OR lower(COALESCE(u.provider_native_model, '')) LIKE $6
    OR lower(COALESCE(t.request_path, '')) LIKE $6
    OR lower(COALESCE(t.client_ip_masked, '')) LIKE $6
    OR lower(COALESCE(trace_detail.metadata->>'userAgent', '')) LIKE $6
    OR lower(COALESCE(t.provider_error_code, '')) LIKE $6
    OR lower(COALESCE(t.error_message_masked, '')) LIKE $6
)
AND (
    $7 = 0
    OR ($7 = 1 AND NOT ((t.http_status IS NOT NULL AND t.http_status >= 400) OR NULLIF(NULLIF(CAST(t.error_type AS TEXT), ''), '0') IS NOT NULL OR NULLIF(t.provider_error_code, '') IS NOT NULL))
    OR ($7 = 2 AND ((t.http_status IS NOT NULL AND t.http_status >= 400) OR NULLIF(NULLIF(CAST(t.error_type AS TEXT), ''), '0') IS NOT NULL OR NULLIF(t.provider_error_code, '') IS NOT NULL))
)
AND (
    $9::bigint IS NULL
    OR t.started_at < TIMESTAMPTZ 'epoch' + ($9::bigint * INTERVAL '1 microsecond')
    OR (
        t.started_at = TIMESTAMPTZ 'epoch' + ($9::bigint * INTERVAL '1 microsecond')
        AND t.id < $10::bigint
    )
)
AND ($14::text IS NULL OR t.membership_seat_assignment_id = $14)
AND ($15::text IS NULL OR t.organization_member_id = $15)
ORDER BY t.started_at DESC NULLS LAST, t.id DESC
LIMIT $8
"#;

pub struct PostgresUsageLogsReadStore {
    pool: PgPool,
}

impl PostgresUsageLogsReadStore {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl UsageLogsReadStore for PostgresUsageLogsReadStore {
    fn load_usage_logs<'a>(
        &'a self,
        query: UsageLogsQuery,
        subject: Option<UsageLogsSubject>,
        locale: Option<&'a str>,
    ) -> UsageLogsReadFuture<'a> {
        Box::pin(async move {
            let subject = subject.ok_or_else(|| {
                DomainError::new("trusted request subject is required for usage logs")
            })?;
            // Keyset seek: fetch page_size + 1 to detect a further page, then
            // trim the overflow row; no OFFSET and no total-count window.
            //
            // Dedup is streaming: candidates walk in (started_at, id) order
            // in bounded batches; the first trace seen per request key is
            // the selected one (identical to the former ROW_NUMBER() pick).
            // The joined page query then runs only over selected ids, and
            // the scan continues only while joined filters (keyword) leave
            // the page short — memory stays O(page + batch), never
            // O(user history).
            let fetch_limit = query.page_size.saturating_add(1);
            let sql =
                LOAD_USAGE_LOGS.replace("__ATTRIBUTION_PROJECTION__", &attribution_projection("t"));
            const CANDIDATE_BATCH: i64 = 256;
            let mut scan_cursor = query
                .cursor
                .as_ref()
                .map(|cursor| (cursor.started_at_micros, cursor.id));
            let mut seen_keys: std::collections::HashSet<String> = std::collections::HashSet::new();
            let mut selected_ids: Vec<i64> = Vec::new();
            let mut selected_keys: Vec<String> = Vec::new();
            let mut exhausted = false;
            let mut last_page_len: Option<usize> = None;
            let rows = loop {
                // Fetch a batch when there is no page yet, or the previous
                // joined page came back short/exactly full without overflow.
                let need_fetch = last_page_len
                    .is_none_or(|len| (len as i64) <= query.page_size)
                    && !exhausted;
                if need_fetch {
                    let batch = sqlx::query(LIST_USAGE_LOG_CANDIDATES)
                        .bind(subject.tenant_id)
                        .bind(subject.organization_id)
                        .bind(subject.user_id)
                        .bind(query.start_time.as_deref())
                        .bind(query.end_time.as_deref())
                        .bind(scan_cursor.map(|cursor| cursor.0))
                        .bind(scan_cursor.map(|cursor| cursor.1))
                        .bind(CANDIDATE_BATCH)
                        .bind(query.membership_seat_assignment_id.as_deref())
                        .bind(query.organization_member_id.as_deref())
                        .fetch_all(&self.pool)
                        .await
                        .map_err(sql_error)?;
                    if batch.is_empty() {
                        exhausted = true;
                    } else {
                        for row in &batch {
                            let id: i64 = row
                                .try_get("id")
                                .map_err(sql_error)?;
                            let rk: String = row
                                .try_get("rk")
                                .map_err(sql_error)?;
                            let started_at: chrono::DateTime<chrono::Utc> = row
                                .try_get("started_at")
                                .map_err(sql_error)?;
                            scan_cursor = Some((started_at.timestamp_micros(), id));
                            if seen_keys.insert(rk.clone()) {
                                selected_ids.push(id);
                                selected_keys.push(rk);
                            }
                        }
                        if batch.len() < CANDIDATE_BATCH as usize {
                            exhausted = true;
                        }
                    }
                }
                let page_rows = sqlx::query(with_billable_usage(&sql))
                    .bind(subject.tenant_id)
                    .bind(subject.organization_id)
                    .bind(subject.user_id)
                    .bind(query.start_time.as_deref())
                    .bind(query.end_time.as_deref())
                    .bind(keyword_like(query.keyword.as_deref()))
                    .bind(status_code(query.status))
                    .bind(fetch_limit)
                    .bind(query.cursor.as_ref().map(|cursor| cursor.started_at_micros))
                    .bind(query.cursor.as_ref().map(|cursor| cursor.id))
                    .bind(locale)
                    .bind(&selected_ids)
                    .bind(&selected_keys)
                    .bind(query.membership_seat_assignment_id.as_deref())
                    .bind(query.organization_member_id.as_deref())
                    .fetch_all(&self.pool)
                    .await
                    .map_err(sql_error)?;
                last_page_len = Some(page_rows.len());
                if exhausted || page_rows.len() as i64 > query.page_size {
                    break page_rows;
                }
                // Otherwise joined filters left the page short: loop to
                // scan the next candidate batch (scan cursor advanced past
                // the last row of the previous batch, so this progresses;
                // an empty batch flips `exhausted` and ends the loop).
            };

            let has_more = rows.len() as i64 > query.page_size;
            let rows = if has_more {
                let mut rows = rows;
                rows.truncate(query.page_size as usize);
                rows
            } else {
                rows
            };
            let next_cursor = if has_more {
                rows.last().and_then(|row| {
                    let started_at_micros =
                        row.try_get::<i64, _>("cursor_started_at_micros").ok()?;
                    let id = row.try_get::<i64, _>("cursor_id").ok()?;
                    Some(UsageLogsCursor {
                        started_at_micros,
                        id,
                    })
                })
            } else {
                None
            };
            let logs = rows
                .into_iter()
                .map(row_to_usage_log)
                .collect::<Result<Vec<_>, DomainError>>()?;
            let logs = enrich_with_points_per_unit(&self.pool, subject, logs).await;
            Ok(UsageLogsPage {
                logs,
                next_cursor,
                has_more,
            })
        })
    }
}

/// Resolves the configured Token Bank points-per-currency-unit rate from the
/// subject's recharge/billing exchange settings and annotates each usage log
/// item with it, so the frontend renders the points budget and formula at the
/// configured rate regardless of whether an individual record has a recorded
/// debit or a non-zero cash amount.
async fn enrich_with_points_per_unit(
    pool: &PgPool,
    subject: UsageLogsSubject,
    mut logs: Vec<UsageLogItem>,
) -> Vec<UsageLogItem> {
    let Ok(settings) = load_recharge_settings_model(
        pool,
        AdminMarketingSubject {
            tenant_id: subject.tenant_id,
            organization_id: subject.organization_id,
            operator_id: subject.user_id,
            operator_type: 1,
        },
    )
    .await
    else {
        return logs;
    };
    for log in logs.iter_mut() {
        if let Ok(points_per_unit) = points_per_currency_unit_string(&log.currency, &settings) {
            log.points_per_unit = points_per_unit;
        }
    }
    logs
}

fn row_to_usage_log(row: sqlx::postgres::PgRow) -> Result<UsageLogItem, DomainError> {
    let attribution = map_attribution(&row)?;
    Ok(UsageLogItem {
        membership_subscription_id: attribution.membership_subscription_id.clone(),
        membership_seat_assignment_id: attribution.membership_seat_assignment_id.clone(),
        membership_seat_no: attribution.membership_seat_no.clone(),
        membership_subscription_status: attribution.membership_subscription_status.clone(),
        organization_member_id: attribution.organization_member_id.clone(),
        id: string_cell(&row, "id"),
        gateway_request_id: string_cell(&row, "request_id"),
        time: string_cell(&row, "started_at"),
        token_name: string_cell(&row, "api_key_name_snapshot"),
        group: string_cell(&row, "upstream_account_group_display_name"),
        log_type: modality_label(optional_integer_cell(&row, "modality")),
        model: string_cell(&row, "model"),
        provider_native_model: string_cell(&row, "provider_native_model"),
        requested_model_catalog_key: string_cell(&row, "requested_model_catalog_key"),
        region_code: string_cell(&row, "region_code"),
        status: string_cell(&row, "log_status"),
        http_status: integer_cell(&row, "http_status"),
        error_code: string_cell(&row, "error_code"),
        error_type: string_cell(&row, "error_type"),
        error_message: string_cell(&row, "error_message"),
        total_time: duration_label(integer_cell(&row, "latency_ms")),
        ttft: duration_label(integer_cell(&row, "ttft_ms")),
        is_stream: integer_cell(&row, "is_stream") != 0,
        input_tokens: required_nonnegative_integer_cell(
            &row,
            "prompt_tokens",
            "usage log input tokens",
        )?
        .to_string(),
        cache_read_tokens: required_nonnegative_integer_cell(
            &row,
            "cached_tokens",
            "usage log cache read tokens",
        )?
        .to_string(),
        output_tokens: required_nonnegative_integer_cell(
            &row,
            "completion_tokens",
            "usage log output tokens",
        )?
        .to_string(),
        cost: decimal_string_cell(
            &row,
            "customer_charge_amount",
            USAGE_SPEND_DECIMAL_DIGITS,
            "usage log cost",
        )?,
        currency: string_cell(&row, "currency"),
        points: string_cell(&row, "debit_points"),
        points_per_unit: String::new(),
        original_currency_amount: decimal_string_cell(
            &row,
            "original_currency_amount",
            USAGE_SPEND_DECIMAL_DIGITS,
            "usage log original currency amount",
        )?,
        original_currency_code: string_cell(&row, "original_currency_code"),
        multiplier: decimal_string_cell(&row, "rate_multiplier", 6, "usage log rate multiplier")?,
        base_input_price: decimal_string_cell(
            &row,
            "base_input_unit_price",
            6,
            "usage log base input price",
        )?,
        base_output_price: decimal_string_cell(
            &row,
            "base_output_unit_price",
            6,
            "usage log base output price",
        )?,
        cache_read_price: decimal_string_cell(
            &row,
            "cache_read_unit_price",
            6,
            "usage log cache read price",
        )?,
        unit_size: decimal_string_cell(&row, "unit_size", 6, "usage log unit size")?,
        path: string_cell(&row, "request_path"),
        reasoning_effort: string_cell(&row, "reasoning_effort"),
        ip: string_cell(&row, "client_ip_masked"),
        user_agent: string_cell(&row, "user_agent"),
        attribution,
    })
}

fn keyword_like(keyword: Option<&str>) -> Option<String> {
    keyword.map(|value| format!("%{}%", value.to_ascii_lowercase()))
}

fn status_code(status: UsageLogsStatus) -> i64 {
    match status {
        UsageLogsStatus::All => 0,
        UsageLogsStatus::Success => 1,
        UsageLogsStatus::Error => 2,
    }
}

fn duration_label(value: i64) -> String {
    format!("{value}ms")
}

fn modality_label(value: Option<i64>) -> String {
    model_modality::label(value).to_owned()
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

fn required_nonnegative_integer_cell(
    row: &sqlx::postgres::PgRow,
    column: &str,
    field_name: &str,
) -> Result<i64, DomainError> {
    let numeric_value = row
        .try_get::<Option<i64>, _>(column)
        .ok()
        .flatten()
        .or_else(|| {
            row.try_get::<Option<i32>, _>(column)
                .ok()
                .flatten()
                .map(i64::from)
        });
    let value = match numeric_value {
        Some(value) => value,
        None => {
            let raw = string_cell(row, column);
            if raw.trim().is_empty() {
                return Err(DomainError::new(format!(
                    "missing {field_name} from database row"
                )));
            }
            raw.parse::<i64>().map_err(|_| {
                DomainError::new(format!("invalid {field_name} from database row: {raw}"))
            })?
        }
    };
    if value < 0 {
        return Err(DomainError::new(format!(
            "invalid {field_name} from database row: {value}"
        )));
    }
    Ok(value)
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
    redacted_store_error("failed to load usage logs", error)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::infrastructure::sql::model_modality::{MODALITY_IMAGE, MODALITY_TEXT};

    #[test]
    fn decimal_value_string_rejects_invalid_database_amount() {
        assert_eq!(
            "12.300000",
            decimal_value_string("12.3", 6, "usage log amount").unwrap()
        );
        assert_eq!(
            "0.000000990",
            decimal_value_string("0.000000990000", 9, "usage log amount").unwrap()
        );

        let unsupported = decimal_value_string("not-money", 6, "usage log amount")
            .expect_err("invalid usage log money must fail");
        assert!(
            unsupported
                .to_string()
                .contains("invalid usage log amount: not-money"),
            "{unsupported}"
        );
    }

    #[test]
    fn modality_label_reports_unknown_instead_of_defaulting_to_text() {
        assert_eq!("text", modality_label(Some(MODALITY_TEXT)));
        assert_eq!("image", modality_label(Some(MODALITY_IMAGE)));
        assert_eq!("unknown", modality_label(None));
        assert_eq!("unknown", modality_label(Some(99)));
    }

    #[test]
    fn usage_logs_query_filters_billable_usage_by_user_id() {
        let usage_by_request_start = LOAD_USAGE_LOGS
            .find("usage_by_request AS (")
            .expect("usage logs SQL must define usage_by_request CTE");
        let usage_by_request = &LOAD_USAGE_LOGS[usage_by_request_start..];
        assert!(
            usage_by_request.contains("FROM billable_usage"),
            "usage logs Postgres SQL must aggregate billing rows from billable_usage"
        );
        assert!(
            usage_by_request.contains("user_id = $3"),
            "usage logs must scope billable_usage aggregation to the authenticated user"
        );
    }

    #[test]
    fn usage_logs_queries_scope_trace_and_usage_rows_to_app_subject() {
        // Trace scoping now lives in the bounded candidate scan; usage
        // aggregation scoping stays in the page query.
        for predicate in [
            "t.tenant_id = $1",
            "t.authorization_organization_id = $2",
            "t.authorization_organization_id IS NULL",
            "t.organization_id = $2",
            "t.user_id = $3",
        ] {
            assert!(
                LIST_USAGE_LOG_CANDIDATES.contains(predicate),
                "candidate scan must include subject predicate {predicate}"
            );
        }
        assert!(
            !LIST_USAGE_LOG_CANDIDATES.contains(
                "COALESCE(t.authorization_organization_id, t.organization_id) = $2"
            ),
            "candidate scan must use index-friendly organization branches"
        );
        for predicate in [
            "tenant_id = $1",
            "COALESCE(authorization_organization_id, organization_id) = $2",
            "user_id = $3",
            "request_id = ANY($13::text[])",
            "GROUP BY tenant_id, organization_id, authorization_organization_id, request_id",
        ] {
            assert!(
                LOAD_USAGE_LOGS.contains(predicate),
                "usage logs Postgres SQL must include subject predicate {predicate}"
            );
        }
        assert!(
            LOAD_USAGE_LOGS.contains("t.id = ANY($12::bigint[])"),
            "page query must run only over candidate-selected trace ids"
        );
    }

    #[test]
    fn usage_logs_page_joins_the_trace_detail_table_instead_of_reading_the_wide_snapshot() {
        assert!(
            LOAD_USAGE_LOGS.contains("LEFT JOIN ai_metering_request_trace_detail trace_detail"),
            "usage logs page must join the detail side table for attribution snapshot"
        );
        let selected_trace = LOAD_USAGE_LOGS
            .split("selected_trace AS (")
            .nth(1)
            .expect("selected_trace CTE must exist")
            .split("usage_by_request AS (")
            .next()
            .expect("usage_by_request CTE must follow selected_trace");
        assert!(
            !selected_trace.contains("SELECT t.*"),
            "usage logs page must not select the wide trace row"
        );
        assert!(
            !selected_trace.contains("usage_attribution_snapshot"),
            "usage logs trace page projection must not read the legacy main-table attribution snapshot"
        );
    }

    #[test]
    fn usage_logs_queries_filter_and_project_organization_member_id() {
        assert_eq!(
            2,
            LIST_USAGE_LOG_CANDIDATES
                .matches("t.organization_member_id = $10")
                .count(),
            "both candidate organization-scope branches must filter by organization member"
        );
        assert!(
            LOAD_USAGE_LOGS.contains("t.organization_member_id,"),
            "usage log page projection must carry the persisted organization member id"
        );
        assert!(
            LOAD_USAGE_LOGS.contains("AND ($15::text IS NULL OR t.organization_member_id = $15)"),
            "usage log page query must filter by organization member"
        );
    }

    #[test]
    fn usage_logs_query_projects_only_masked_client_identity_and_billing_fields() {
        for projection in [
            "api_key_name_snapshot",
            "upstream_account_group_display_name",
            "prompt_tokens",
            "cached_tokens",
            "completion_tokens",
            "customer_charge_amount",
            "rate_multiplier",
            "base_input_unit_price",
            "base_output_unit_price",
            "cache_read_unit_price",
            "client_ip_masked",
        ] {
            assert!(
                LOAD_USAGE_LOGS.contains(projection),
                "usage logs Postgres SQL must project {projection}"
            );
        }
        assert!(
            !LOAD_USAGE_LOGS.contains("client_ip,"),
            "usage logs Postgres SQL must not project raw client_ip"
        );
    }

    #[test]
    fn usage_logs_query_uses_upstream_account_group_name_for_display_and_search() {
        {
            let sql = LOAD_USAGE_LOGS;
            assert!(
                sql.contains("LEFT JOIN ai_upstream_account_group g"),
                "usage logs Postgres SQL must join the channel group table"
            );
            assert!(
                sql.contains("g.tenant_id = t.tenant_id")
                    && sql.contains("g.organization_id = t.organization_id")
                    && sql.contains("g.id = t.account_group_id"),
                "usage logs Postgres SQL must scope group lookup by tenant, organization, and group id"
            );
            assert!(
                sql.contains("lower(COALESCE(g.group_name, '')) LIKE $6"),
                "usage logs Postgres keyword search must include the maintained channel group name"
            );
        }
        assert!(
            LOAD_USAGE_LOGS.contains(
                "COALESCE(NULLIF(g.group_name_i18n->>$11, ''), NULLIF(g.group_name, ''), NULLIF(t.account_group_snapshot, ''), '-') AS upstream_account_group_display_name"
            ),
            "usage logs Postgres SQL must project the localized channel group name with maintained and snapshot fallbacks"
        );
    }

    #[test]
    fn usage_logs_queries_apply_time_keyword_and_status_filters_and_keyset_seek() {
        let page_sql = LOAD_USAGE_LOGS;
        // Time-range predicates moved to the candidate scan (same binds).
        for predicate in [
            "$4::text IS NULL OR t.started_at >=",
            "$5::text IS NULL OR t.started_at <=",
        ] {
            assert!(
                LIST_USAGE_LOG_CANDIDATES.contains(predicate),
                "candidate scan must include time predicate {predicate}"
            );
        }
        for predicate in ["$6::text IS NULL", "$7 = 0", "$7 = 1", "$7 = 2"] {
            assert!(
                page_sql.contains(predicate),
                "usage logs Postgres page SQL must include filter predicate {predicate}"
            );
        }
        // Cursor mode (PAGINATION_SPEC §12): no OFFSET, no total-count
        // window; the page is a bounded keyset seek on (started_at, id) that
        // fetches page_size + 1 rows to detect the next page.
        assert!(
            !page_sql.contains("OFFSET"),
            "usage logs Postgres page SQL must not use OFFSET pagination"
        );
        assert!(
            !page_sql.contains("COUNT(*) OVER()"),
            "usage logs Postgres page SQL must not run a total-count window"
        );
        for predicate in [
            "$9::bigint IS NULL",
            "t.started_at < TIMESTAMPTZ 'epoch' + ($9::bigint * INTERVAL '1 microsecond')",
            "AND t.id < $10::bigint",
            "ORDER BY t.started_at DESC NULLS LAST, t.id DESC",
            "LIMIT $8",
            "AS cursor_started_at_micros",
            "t.id AS cursor_id",
        ] {
            assert!(
                page_sql.contains(predicate),
                "usage logs Postgres page SQL must include keyset predicate {predicate}"
            );
        }
    }

    #[test]
    fn usage_logs_query_projects_native_model_with_catalog_key_tooltip_identity() {
        assert!(
            LOAD_USAGE_LOGS.contains("AS provider_native_model"),
            "usage logs Postgres SQL must project the provider native model separately"
        );
        assert!(
            LOAD_USAGE_LOGS.contains("AS requested_model_catalog_key"),
            "usage logs Postgres SQL must project the vendor/model catalog key separately"
        );
        assert!(
            LOAD_USAGE_LOGS.contains(
                "COALESCE(NULLIF(u.provider_native_model, ''), NULLIF(t.provider_native_model, ''), NULLIF(u.model, ''), NULLIF(t.provider_model, ''), '-') AS model"
            ),
            "usage logs Postgres model display must prefer provider_native_model"
        );
        {
            let sql = LOAD_USAGE_LOGS;
            assert!(
                sql.contains("MAX(provider_native_model) AS provider_native_model"),
                "usage logs Postgres aggregation must keep provider native model searchable"
            );
            assert!(
                sql.contains("MAX(requested_model_catalog_key) AS requested_model_catalog_key"),
                "usage logs Postgres aggregation must keep requested model catalog key searchable"
            );
        }
    }

    #[test]
    fn usage_logs_query_projects_user_agent_from_trace_metadata() {
        assert!(
            LOAD_USAGE_LOGS.contains("trace_detail.metadata->>'userAgent'"),
            "usage logs Postgres SQL must project the full User-Agent from the trace detail metadata"
        );
        assert!(
            !LOAD_USAGE_LOGS.contains("t.metadata->>'userAgent'"),
            "usage logs Postgres SQL must not detoast the legacy main-table trace metadata"
        );
        assert!(
            LOAD_USAGE_LOGS.contains("AS user_agent"),
            "usage logs Postgres SQL must expose a user_agent column for API serialization"
        );
    }

    #[test]
    fn usage_logs_query_defaults_null_latency_to_zero() {
        assert!(
            LOAD_USAGE_LOGS.contains("COALESCE(t.latency_ms, 0) AS latency_ms"),
            "usage logs Postgres SQL must project latency_ms with a zero default so traces without measured latency do not fail the page"
        );
        assert!(
            !LOAD_USAGE_LOGS.contains("t.latency_ms AS latency_ms"),
            "usage logs Postgres SQL must not project raw nullable latency_ms"
        );
    }
}
