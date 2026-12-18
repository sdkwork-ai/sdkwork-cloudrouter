use crate::infrastructure::sql::store_error::redacted_store_error;
use sqlx::{PgPool, Row};

use crate::domain::DomainError;
use crate::infrastructure::sql::dashboard_overview_metrics::derive_dashboard_summary_rates;
use crate::infrastructure::sql::model_modality;
use crate::infrastructure::sql::service_node_metadata::{
    parse_metadata as parse_service_node_metadata, ServiceNodeMetadata,
};
use crate::ports::{
    DashboardAnnouncement, DashboardChartPoint, DashboardConfigurationDomain,
    DashboardModalityDistribution, DashboardOverviewQuery, DashboardOverviewReadFuture,
    DashboardOverviewReadStore, DashboardOverviewSnapshot, DashboardOverviewSubject,
    DashboardOverviewSummary, DashboardSparklinePoint, DashboardTopModel,
};

const LOAD_USAGE_SUMMARY: &str = r#"
WITH billable_usage AS (
    SELECT
        c.invocation_id,
        c.amount,
        COALESCE((m.dimensions_json ->> 'totalTokens')::bigint, 0) AS total_tokens,
        COALESCE(NULLIF(COALESCE((m.dimensions_json ->> 'modality')::integer, 0), 0), 1) AS modality,
        c.charged_at AS occurred_at,
        c.tenant_id,
        c.organization_id,
        c.user_id
    FROM cloudrouter_charge_line c
    JOIN cloudrouter_rating_decision d
      ON d.tenant_id = c.tenant_id
     AND d.organization_id = c.organization_id
     AND d.id = c.rating_decision_id
    JOIN cloudrouter_usage_measurement m
      ON m.tenant_id = d.tenant_id
     AND m.organization_id = d.organization_id
     AND m.id = d.measurement_id
    WHERE c.status = 1
      AND c.charge_status IN ('rated', 'settled')
      AND d.status = 1
      AND d.decision_status = 'rated'
      AND d.billability = 'chargeable'
    UNION ALL
    SELECT
        COALESCE(NULLIF(legacy.request_id, ''), CAST(legacy.id AS TEXT)),
        legacy.customer_charge_amount,
        COALESCE(legacy.total_tokens, 0),
        COALESCE(NULLIF(COALESCE(legacy.modality, 0), 0), 1),
        legacy.occurred_at,
        legacy.tenant_id,
        legacy.organization_id,
        legacy.user_id
    FROM ai_metering_usage legacy
    WHERE legacy.status = 1
      AND COALESCE(legacy.customer_charge_amount, 0) > 0
      AND NOT EXISTS (
          SELECT 1 FROM cloudrouter_rating_decision current_decision
          WHERE current_decision.tenant_id = legacy.tenant_id
            AND current_decision.organization_id = legacy.organization_id
            AND current_decision.invocation_id = legacy.request_id
            AND current_decision.status = 1
      )
)
SELECT
    CAST(COUNT(DISTINCT invocation_id) AS TEXT) AS request_count,
    CAST(COALESCE(SUM(COALESCE(total_tokens, 0)), 0) AS TEXT) AS total_tokens,
    CAST(COALESCE(SUM(amount), 0) AS TEXT) AS used_credits,
    CAST(COUNT(DISTINCT CASE WHEN modality = 2 THEN invocation_id END) AS TEXT) AS image_requests,
    CAST(COUNT(DISTINCT CASE WHEN modality = 5 THEN invocation_id END) AS TEXT) AS video_requests,
    CAST(COUNT(DISTINCT CASE WHEN modality = 3 THEN invocation_id END) AS TEXT) AS audio_requests,
    CAST(COUNT(DISTINCT CASE WHEN modality = 4 THEN invocation_id END) AS TEXT) AS music_requests
FROM billable_usage
WHERE amount > 0
  AND tenant_id = $1
  AND organization_id = $2
  AND user_id = $3
  AND ($4::text IS NULL OR occurred_at >= $4::timestamptz)
  AND ($5::text IS NULL OR occurred_at <= $5::timestamptz)
"#;

const LOAD_ERROR_COUNT: &str = r#"
SELECT CAST(COUNT(DISTINCT COALESCE(NULLIF(request_id, ''), CAST(id AS TEXT))) AS TEXT) AS error_count
FROM ai_metering_request_trace
WHERE status = 1
  AND tenant_id = $1
  AND organization_id = $2
  AND user_id = $3
  AND started_at IS NOT NULL
  AND ($4::text IS NULL OR started_at >= $4::timestamptz)
  AND ($5::text IS NULL OR started_at <= $5::timestamptz)
  AND (
    (http_status IS NOT NULL AND http_status >= 400)
    OR error_type IS NOT NULL
    OR NULLIF(provider_error_code, '') IS NOT NULL
  )
"#;

const LOAD_USAGE_TOTALS: &str = r#"
WITH billable_usage AS (
    SELECT c.invocation_id, c.amount, c.tenant_id, c.organization_id, c.user_id
    FROM cloudrouter_charge_line c
    JOIN cloudrouter_rating_decision d
      ON d.tenant_id = c.tenant_id AND d.organization_id = c.organization_id
     AND d.id = c.rating_decision_id
    WHERE c.status = 1 AND c.charge_status IN ('rated', 'settled')
      AND d.status = 1 AND d.decision_status = 'rated' AND d.billability = 'chargeable'
    UNION ALL
    SELECT COALESCE(NULLIF(legacy.request_id, ''), CAST(legacy.id AS TEXT)),
           legacy.customer_charge_amount, legacy.tenant_id, legacy.organization_id, legacy.user_id
    FROM ai_metering_usage legacy
    WHERE legacy.status = 1 AND COALESCE(legacy.customer_charge_amount, 0) > 0
      AND NOT EXISTS (
          SELECT 1 FROM cloudrouter_rating_decision current_decision
          WHERE current_decision.tenant_id = legacy.tenant_id
            AND current_decision.organization_id = legacy.organization_id
            AND current_decision.invocation_id = legacy.request_id
            AND current_decision.status = 1
      )
)
SELECT
    CAST(COUNT(DISTINCT invocation_id) AS TEXT) AS total_request_count,
    CAST(COALESCE(SUM(amount), 0) AS TEXT) AS total_used_credits
FROM billable_usage
WHERE amount > 0
  AND tenant_id = $1
  AND organization_id = $2
  AND user_id = $3
"#;

const LOAD_USAGE_CHART: &str = r#"
WITH billable_usage AS (
    SELECT c.invocation_id, c.amount,
           COALESCE(NULLIF(COALESCE((m.dimensions_json ->> 'modality')::integer, 0), 0), 1) AS modality,
           c.charged_at AS occurred_at, c.tenant_id, c.organization_id, c.user_id
    FROM cloudrouter_charge_line c
    JOIN cloudrouter_rating_decision d
      ON d.tenant_id = c.tenant_id AND d.organization_id = c.organization_id
     AND d.id = c.rating_decision_id
    JOIN cloudrouter_usage_measurement m
      ON m.tenant_id = d.tenant_id AND m.organization_id = d.organization_id
     AND m.id = d.measurement_id
    WHERE c.status = 1 AND c.charge_status IN ('rated', 'settled')
      AND d.status = 1 AND d.decision_status = 'rated' AND d.billability = 'chargeable'
    UNION ALL
    SELECT COALESCE(NULLIF(legacy.request_id, ''), CAST(legacy.id AS TEXT)),
           legacy.customer_charge_amount, COALESCE(NULLIF(COALESCE(legacy.modality, 0), 0), 1), legacy.occurred_at,
           legacy.tenant_id, legacy.organization_id, legacy.user_id
    FROM ai_metering_usage legacy
    WHERE legacy.status = 1 AND COALESCE(legacy.customer_charge_amount, 0) > 0
      AND NOT EXISTS (
          SELECT 1 FROM cloudrouter_rating_decision current_decision
          WHERE current_decision.tenant_id = legacy.tenant_id
            AND current_decision.organization_id = legacy.organization_id
            AND current_decision.invocation_id = legacy.request_id
            AND current_decision.status = 1
      )
)
SELECT
    -- Bucket by the UTC calendar text of occurred_at so the period keys match
    -- the UTC series the console builds for its time axis. CAST(timestamptz AS
    -- TEXT) without AT TIME ZONE would follow the database session timezone
    -- and shift buckets away from the frontend expectations.
    substr(CAST(occurred_at AT TIME ZONE 'UTC' AS TEXT), 1, $6) AS period,
    CAST(COUNT(DISTINCT CASE WHEN modality = 1 THEN invocation_id END) AS TEXT) AS text_requests,
    CAST(COUNT(DISTINCT CASE WHEN modality = 2 THEN invocation_id END) AS TEXT) AS image_requests,
    CAST(COUNT(DISTINCT CASE WHEN modality = 5 THEN invocation_id END) AS TEXT) AS video_requests,
    CAST(COUNT(DISTINCT CASE WHEN modality = 3 THEN invocation_id END) AS TEXT) AS audio_requests,
    CAST(COUNT(DISTINCT CASE WHEN modality = 4 THEN invocation_id END) AS TEXT) AS music_requests,
    CAST(COALESCE(SUM(CASE WHEN modality = 1 THEN amount ELSE 0 END), 0) AS TEXT) AS text_cost,
    CAST(COALESCE(SUM(CASE WHEN modality = 2 THEN amount ELSE 0 END), 0) AS TEXT) AS image_cost,
    CAST(COALESCE(SUM(CASE WHEN modality = 5 THEN amount ELSE 0 END), 0) AS TEXT) AS video_cost,
    CAST(COALESCE(SUM(CASE WHEN modality = 3 THEN amount ELSE 0 END), 0) AS TEXT) AS audio_cost,
    CAST(COALESCE(SUM(CASE WHEN modality = 4 THEN amount ELSE 0 END), 0) AS TEXT) AS music_cost
FROM billable_usage
WHERE amount > 0
  AND tenant_id = $1
  AND organization_id = $2
  AND user_id = $3
  AND occurred_at IS NOT NULL
  AND ($4::text IS NULL OR occurred_at >= $4::timestamptz)
  AND ($5::text IS NULL OR occurred_at <= $5::timestamptz)
GROUP BY period
ORDER BY period ASC
LIMIT 60
"#;

/// Full-window request counts per modality (modality 1..5 covers text, image,
/// video, audio, music and matches the dashboard summary classification).
/// Unlike the top-N model ranking, this is computed from every usage fact so
/// the modality pie chart shows the true traffic distribution.
const LOAD_MODALITY_DISTRIBUTION: &str = r#"
WITH billable_usage AS (
    SELECT c.invocation_id, c.amount,
           COALESCE(NULLIF(COALESCE((m.dimensions_json ->> 'modality')::integer, 0), 0), 1) AS modality,
           c.charged_at AS occurred_at, c.tenant_id, c.organization_id, c.user_id
    FROM cloudrouter_charge_line c
    JOIN cloudrouter_rating_decision d
      ON d.tenant_id = c.tenant_id AND d.organization_id = c.organization_id
     AND d.id = c.rating_decision_id
    JOIN cloudrouter_usage_measurement m
      ON m.tenant_id = d.tenant_id AND m.organization_id = d.organization_id
     AND m.id = d.measurement_id
    WHERE c.status = 1 AND c.charge_status IN ('rated', 'settled')
      AND d.status = 1 AND d.decision_status = 'rated' AND d.billability = 'chargeable'
    UNION ALL
    SELECT COALESCE(NULLIF(legacy.request_id, ''), CAST(legacy.id AS TEXT)),
           legacy.customer_charge_amount, COALESCE(NULLIF(COALESCE(legacy.modality, 0), 0), 1), legacy.occurred_at,
           legacy.tenant_id, legacy.organization_id, legacy.user_id
    FROM ai_metering_usage legacy
    WHERE legacy.status = 1 AND COALESCE(legacy.customer_charge_amount, 0) > 0
      AND NOT EXISTS (
          SELECT 1 FROM cloudrouter_rating_decision current_decision
          WHERE current_decision.tenant_id = legacy.tenant_id
            AND current_decision.organization_id = legacy.organization_id
            AND current_decision.invocation_id = legacy.request_id
            AND current_decision.status = 1
      )
)
SELECT
    COALESCE(modality, 0) AS modality,
    CAST(COUNT(DISTINCT invocation_id) AS TEXT) AS request_count
FROM billable_usage
WHERE amount > 0
  AND tenant_id = $1
  AND organization_id = $2
  AND user_id = $3
  AND modality BETWEEN 1 AND 5
  AND ($4::text IS NULL OR occurred_at >= $4::timestamptz)
  AND ($5::text IS NULL OR occurred_at <= $5::timestamptz)
GROUP BY modality
ORDER BY request_count DESC
"#;

/// Top-N model usage ranking. Computed live from the subject's own billable
/// usage over the queried window so the dashboard reflects the tenant's real
/// model traffic (distinct invocation counts and billed cost), not the
/// platform-scoped `ai_model_rank_snapshot` leaderboard which only carries
/// real aggregation for the platform tenant and otherwise falls back to static
/// catalog rows with zero counts.
const LOAD_TOP_MODELS: &str = r#"
WITH billable_usage AS (
    SELECT
        c.invocation_id,
        c.amount,
        c.tenant_id,
        c.organization_id,
        c.user_id,
        COALESCE(
            NULLIF(d.pricing_snapshot #>> '{resource,requestedModel}', ''),
            COALESCE(m.catalog_key, '')
        ) AS model,
        COALESCE(m.catalog_key, '') AS catalog_key,
        COALESCE(NULLIF(COALESCE((m.dimensions_json ->> 'modality')::integer, 0), 0), 1) AS modality,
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
    WHERE c.status = 1
      AND c.charge_status IN ('rated', 'settled')
      AND c.amount > 0
      AND d.status = 1
      AND d.decision_status = 'rated'
      AND d.billability = 'chargeable'
    UNION ALL
    SELECT
        COALESCE(NULLIF(legacy.request_id, ''), CAST(legacy.id AS TEXT)),
        legacy.customer_charge_amount,
        legacy.tenant_id,
        legacy.organization_id,
        legacy.user_id,
        COALESCE(NULLIF(legacy.model, ''), legacy.catalog_key),
        COALESCE(legacy.catalog_key, ''),
        COALESCE(NULLIF(COALESCE(legacy.modality, 0), 0), 1),
        legacy.occurred_at
    FROM ai_metering_usage legacy
    WHERE legacy.status = 1
      AND COALESCE(legacy.customer_charge_amount, 0) > 0
      AND NOT EXISTS (
          SELECT 1 FROM cloudrouter_rating_decision current_decision
          WHERE current_decision.tenant_id = legacy.tenant_id
            AND current_decision.organization_id = legacy.organization_id
            AND current_decision.invocation_id = legacy.request_id
            AND current_decision.status = 1
      )
),
usage_aggregate AS (
    SELECT
        COALESCE(NULLIF(m.model, ''), u.model, u.catalog_key) AS model,
        COALESCE(NULLIF(m.vendor_name_snapshot, ''), m.vendor_code, '-') AS supplier,
        CASE
            WHEN u.modality BETWEEN 1 AND 5 THEN u.modality
            ELSE COALESCE(m.capability, 1)
        END AS modality,
        COUNT(DISTINCT u.invocation_id) AS request_count,
        SUM(u.amount) AS cost_amount
    FROM billable_usage u
    LEFT JOIN ai_model m
      ON m.catalog_key = u.catalog_key
     AND m.deleted_at IS NULL
     AND m.status = 1
    WHERE u.tenant_id = $1
      AND u.organization_id = $2
      AND u.user_id = $3
      AND ($4::text IS NULL OR u.occurred_at >= $4::timestamptz)
      AND ($5::text IS NULL OR u.occurred_at <= $5::timestamptz)
    GROUP BY
        COALESCE(NULLIF(m.model, ''), u.model, u.catalog_key),
        COALESCE(NULLIF(m.vendor_name_snapshot, ''), m.vendor_code, '-'),
        CASE
            WHEN u.modality BETWEEN 1 AND 5 THEN u.modality
            ELSE COALESCE(m.capability, 1)
        END
)
SELECT
    CAST(row_number() OVER (ORDER BY request_count DESC, cost_amount DESC, model ASC) AS TEXT) AS rank_no,
    model,
    supplier,
    modality,
    CAST(request_count AS TEXT) AS request_count,
    CAST(cost_amount AS TEXT) AS cost_amount
FROM usage_aggregate
ORDER BY request_count DESC, cost_amount DESC, model ASC
LIMIT 5
"#;

const LOAD_ANNOUNCEMENTS: &str = r#"
SELECT
    m.id,
    COALESCE(NULLIF(m.title, ''), NULLIF(m.summary, ''), NULLIF(m.content, ''), '') AS text,
    CAST(COALESCE(m.published_at, m.created_at) AS TEXT) AS published_at,
    m.severity
FROM ops_notification_message m
WHERE m.status = 1
  AND m.deleted_at IS NULL
  AND m.tenant_id = $1
  AND m.organization_id = $2
  AND m.scope_type = 2
  AND m.message_code = ('announcement:' || m.id::text)
  AND (m.published_at IS NULL OR m.published_at <= CURRENT_TIMESTAMP)
  AND (m.expire_at IS NULL OR m.expire_at > CURRENT_TIMESTAMP)
  AND EXISTS (
      SELECT 1
      FROM ops_notification_recipient r
      WHERE r.message_id = m.id
        AND r.tenant_id = m.tenant_id
        AND r.organization_id = m.organization_id
        AND r.status = 1
        AND r.deleted_at IS NULL
        AND r.recipient_type = 1
  )
ORDER BY COALESCE(m.priority, 0) DESC, m.published_at DESC NULLS LAST, m.id DESC
LIMIT 5
"#;

/// Latency trend for the throughput metric card. Computed live from the
/// request trace (the previous ops_metric_snapshot source had no writer), one
/// hourly average per UTC hour bucket over the past 24 hours.
const LOAD_PERFORMANCE_SPARKLINE: &str = r#"
SELECT CAST(COALESCE(AVG(latency_ms), 0) AS TEXT) AS metric_value
FROM (
    SELECT
        substr(CAST(started_at AT TIME ZONE 'UTC' AS TEXT), 1, 13) AS hour_bucket,
        latency_ms
    FROM ai_metering_request_trace
    WHERE status = 1
      AND tenant_id = $1
      AND organization_id = $2
      AND user_id = $3
      AND started_at IS NOT NULL
      AND latency_ms IS NOT NULL
      AND started_at >= CURRENT_TIMESTAMP - INTERVAL '23 hours'
) hourly_buckets
GROUP BY hour_bucket
ORDER BY hour_bucket ASC
LIMIT 24
"#;

const LOAD_CONFIGURATION_NODES: &str = r#"
SELECT
    COALESCE(NULLIF(i.instance_code, ''), i.id::text, i.uuid) AS id,
    COALESCE(NULLIF(i.node_name, ''), NULLIF(i.host_name, ''), NULLIF(i.instance_code, ''), i.uuid) AS name,
    COALESCE(NULLIF(i.host_name, ''), NULLIF(i.instance_code, ''), i.uuid) AS host_name,
    COALESCE(i.ip_address_masked, '') AS ip,
    COALESCE(i.region, '') AS region,
    COALESCE(i.cell, '') AS cell,
    COALESCE(i.metadata::text, '') AS metadata,
    i.health_status AS health_status
FROM ops_gateway_instance i
WHERE i.tenant_id = $1
  AND i.organization_id = $2
  AND i.status = 1
  AND i.deleted_at IS NULL
ORDER BY i.last_heartbeat_at DESC NULLS LAST, i.updated_at DESC NULLS LAST, i.id DESC
LIMIT 20
"#;

pub struct PostgresDashboardOverviewReadStore {
    pool: PgPool,
}

impl PostgresDashboardOverviewReadStore {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl DashboardOverviewReadStore for PostgresDashboardOverviewReadStore {
    fn load_dashboard_overview<'a>(
        &'a self,
        query: DashboardOverviewQuery,
        subject: Option<DashboardOverviewSubject>,
    ) -> DashboardOverviewReadFuture<'a> {
        Box::pin(async move {
            let subject = subject.ok_or_else(|| {
                DomainError::new("trusted request subject is required for dashboard overview")
            })?;
            let mut summary = load_summary(&self.pool, &query, subject).await?;
            let chart_data = load_chart_data(&self.pool, &query, subject).await?;
            let modality_distribution =
                load_modality_distribution(&self.pool, &query, subject).await?;
            let top_models = load_top_models(&self.pool, &query, subject).await?;
            let announcements = load_announcements(&self.pool, subject).await?;
            let performance_sparkline = load_performance_sparkline(&self.pool, subject).await?;
            let configuration_domains = load_configuration_nodes(&self.pool, subject).await?;

            if summary.request_count == 0 {
                summary.request_count = chart_data
                    .iter()
                    .map(|item| item.total_requests() as i64)
                    .sum();
            }

            Ok(DashboardOverviewSnapshot {
                summary,
                request_sparkline: build_sparkline(
                    &chart_data,
                    DashboardChartPoint::total_requests,
                ),
                multimodal_sparkline: build_sparkline(
                    &chart_data,
                    DashboardChartPoint::multimodal_requests,
                ),
                performance_sparkline,
                chart_data,
                modality_distribution,
                top_models,
                announcements,
                configuration_domains,
                warnings: Vec::new(),
            })
        })
    }
}

async fn load_summary(
    pool: &PgPool,
    query: &DashboardOverviewQuery,
    subject: DashboardOverviewSubject,
) -> Result<DashboardOverviewSummary, DomainError> {
    let row = sqlx::query(LOAD_USAGE_SUMMARY)
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(subject.user_id)
        .bind(query.start_time.as_deref())
        .bind(query.end_time.as_deref())
        .fetch_one(pool)
        .await
        .map_err(sql_error)?;

    let request_count = integer_cell(&row, "request_count");
    let total_tokens = decimal_cell(&row, "total_tokens");
    let (rpm, tpm) = derive_dashboard_summary_rates(query, request_count, total_tokens);
    let error_count = load_error_count(pool, query, subject).await?;
    let (total_request_count, total_used_credits) = load_usage_totals(pool, subject).await?;

    Ok(DashboardOverviewSummary {
        available_credits: 0.0,
        used_credits: decimal_cell(&row, "used_credits"),
        request_count,
        total_used_credits,
        total_request_count,
        error_count,
        image_requests: integer_cell(&row, "image_requests"),
        video_requests: integer_cell(&row, "video_requests"),
        audio_requests: integer_cell(&row, "audio_requests"),
        music_requests: integer_cell(&row, "music_requests"),
        rpm,
        tpm,
    })
}

async fn load_error_count(
    pool: &PgPool,
    query: &DashboardOverviewQuery,
    subject: DashboardOverviewSubject,
) -> Result<i64, DomainError> {
    let row = sqlx::query(LOAD_ERROR_COUNT)
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(subject.user_id)
        .bind(query.start_time.as_deref())
        .bind(query.end_time.as_deref())
        .fetch_one(pool)
        .await
        .map_err(sql_error)?;

    Ok(integer_cell(&row, "error_count"))
}

async fn load_usage_totals(
    pool: &PgPool,
    subject: DashboardOverviewSubject,
) -> Result<(i64, f64), DomainError> {
    let row = sqlx::query(LOAD_USAGE_TOTALS)
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(subject.user_id)
        .fetch_one(pool)
        .await
        .map_err(sql_error)?;

    Ok((
        integer_cell(&row, "total_request_count"),
        decimal_cell(&row, "total_used_credits"),
    ))
}

async fn load_chart_data(
    pool: &PgPool,
    query: &DashboardOverviewQuery,
    subject: DashboardOverviewSubject,
) -> Result<Vec<DashboardChartPoint>, DomainError> {
    let period_length = chart_period_length(query.keyword.as_deref());
    let rows = sqlx::query(LOAD_USAGE_CHART)
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(subject.user_id)
        .bind(query.start_time.as_deref())
        .bind(query.end_time.as_deref())
        .bind(period_length)
        .fetch_all(pool)
        .await
        .map_err(sql_error)?;

    Ok(rows
        .into_iter()
        .map(|row| DashboardChartPoint {
            time: string_cell(&row, "period"),
            text_requests: decimal_cell(&row, "text_requests"),
            image_requests: decimal_cell(&row, "image_requests"),
            video_requests: decimal_cell(&row, "video_requests"),
            audio_requests: decimal_cell(&row, "audio_requests"),
            music_requests: decimal_cell(&row, "music_requests"),
            text_cost: decimal_cell(&row, "text_cost"),
            image_cost: decimal_cell(&row, "image_cost"),
            video_cost: decimal_cell(&row, "video_cost"),
            audio_cost: decimal_cell(&row, "audio_cost"),
            music_cost: decimal_cell(&row, "music_cost"),
        })
        .collect())
}

async fn load_modality_distribution(
    pool: &PgPool,
    query: &DashboardOverviewQuery,
    subject: DashboardOverviewSubject,
) -> Result<Vec<DashboardModalityDistribution>, DomainError> {
    let rows = sqlx::query(LOAD_MODALITY_DISTRIBUTION)
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(subject.user_id)
        .bind(query.start_time.as_deref())
        .bind(query.end_time.as_deref())
        .fetch_all(pool)
        .await
        .map_err(sql_error)?;

    Ok(rows
        .into_iter()
        .map(|row| DashboardModalityDistribution {
            modality: modality_label(optional_integer_cell(&row, "modality")).to_owned(),
            requests: integer_cell(&row, "request_count"),
        })
        .collect())
}

async fn load_top_models(
    pool: &PgPool,
    query: &DashboardOverviewQuery,
    subject: DashboardOverviewSubject,
) -> Result<Vec<DashboardTopModel>, DomainError> {
    let rows = sqlx::query(LOAD_TOP_MODELS)
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(subject.user_id)
        .bind(query.start_time.as_deref())
        .bind(query.end_time.as_deref())
        .fetch_all(pool)
        .await
        .map_err(sql_error)?;

    Ok(rows
        .into_iter()
        .map(|row| {
            let rank = integer_cell(&row, "rank_no").max(1);
            DashboardTopModel {
                rank,
                name: string_cell(&row, "model"),
                supplier: string_cell(&row, "supplier"),
                modality: modality_label(optional_integer_cell(&row, "modality")),
                requests: integer_cell(&row, "request_count"),
                cost: decimal_cell(&row, "cost_amount"),
                trend: "0".to_owned(),
                is_up: true,
            }
        })
        .collect())
}

async fn load_announcements(
    pool: &PgPool,
    subject: DashboardOverviewSubject,
) -> Result<Vec<DashboardAnnouncement>, DomainError> {
    let rows = sqlx::query(LOAD_ANNOUNCEMENTS)
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .fetch_all(pool)
        .await
        .map_err(sql_error)?;

    Ok(rows
        .into_iter()
        .map(|row| DashboardAnnouncement {
            id: integer_cell(&row, "id"),
            text: string_cell(&row, "text"),
            time: string_cell(&row, "published_at"),
            announcement_type: announcement_type_label(optional_integer_cell(&row, "severity")),
        })
        .collect())
}

async fn load_performance_sparkline(
    pool: &PgPool,
    subject: DashboardOverviewSubject,
) -> Result<Vec<DashboardSparklinePoint>, DomainError> {
    let rows = sqlx::query(LOAD_PERFORMANCE_SPARKLINE)
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(subject.user_id)
        .fetch_all(pool)
        .await
        .map_err(sql_error)?;

    Ok(rows
        .into_iter()
        .map(|row| DashboardSparklinePoint {
            value: decimal_cell(&row, "metric_value"),
        })
        .collect())
}

async fn load_configuration_nodes(
    pool: &PgPool,
    subject: DashboardOverviewSubject,
) -> Result<Vec<DashboardConfigurationDomain>, DomainError> {
    let rows = sqlx::query(LOAD_CONFIGURATION_NODES)
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .fetch_all(pool)
        .await
        .map_err(sql_error)?;

    Ok(rows
        .into_iter()
        .flat_map(configuration_nodes_from_row)
        .collect())
}

fn configuration_nodes_from_row(row: sqlx::postgres::PgRow) -> Vec<DashboardConfigurationDomain> {
    let raw_metadata = string_cell(&row, "metadata");
    let metadata = parse_metadata(&raw_metadata);
    let configuration = ServiceNodeMetadata::from_map(&parse_service_node_metadata(&raw_metadata));
    let host_name = string_cell(&row, "host_name");
    let region = string_cell(&row, "region");
    let cell = string_cell(&row, "cell");
    let node_id = string_cell(&row, "id");
    let name = string_cell(&row, "name");
    let ip = string_cell(&row, "ip");
    let status = configuration_node_status(optional_integer_cell(&row, "health_status"));
    let remark = metadata_text(
        &metadata,
        &["remark", "remarks", "description", "note", "memo"],
    )
    .unwrap_or_else(|| configuration_node_remark(&region, &cell));
    let mut urls = configuration.public_urls();
    if urls.is_empty() && !host_name.is_empty() {
        urls.push(host_name);
    }
    urls.into_iter()
        .enumerate()
        .map(|(index, domain)| DashboardConfigurationDomain {
            id: format!(
                "{node_id}:{}",
                if index == 0 {
                    "base".to_owned()
                } else {
                    format!("domain:{index}")
                }
            ),
            name: name.clone(),
            domain,
            ip: ip.clone(),
            status: status.clone(),
            remark: remark.clone(),
        })
        .collect()
}

fn build_sparkline(
    chart_data: &[DashboardChartPoint],
    selector: fn(&DashboardChartPoint) -> f64,
) -> Vec<DashboardSparklinePoint> {
    let start = chart_data.len().saturating_sub(10);
    chart_data[start..]
        .iter()
        .map(|item| DashboardSparklinePoint {
            value: selector(item),
        })
        .filter(|item| item.value.is_finite())
        .collect()
}

fn chart_period_length(keyword: Option<&str>) -> i32 {
    match keyword.unwrap_or("").trim().to_ascii_lowercase().as_str() {
        "hourly" => 13,
        "monthly" => 7,
        "yearly" => 4,
        _ => 10,
    }
}

fn modality_label(value: Option<i64>) -> String {
    model_modality::label(value).to_owned()
}

fn announcement_type_label(value: Option<i64>) -> String {
    match value {
        Some(1) => "info",
        Some(2) => "success",
        Some(3) => "warning",
        Some(4) => "error",
        None => "unknown",
        Some(_) => "unknown",
    }
    .to_owned()
}

fn configuration_node_status(value: Option<i64>) -> String {
    match value {
        Some(1) => "online",
        Some(2) => "warning",
        Some(0) => "offline",
        _ => "unknown",
    }
    .to_owned()
}

fn configuration_node_remark(region: &str, cell: &str) -> String {
    match (region.trim(), cell.trim()) {
        ("", "") => String::new(),
        (region, "") => region.to_owned(),
        ("", cell) => cell.to_owned(),
        (region, cell) => format!("{region} / {cell}"),
    }
}

fn parse_metadata(value: &str) -> serde_json::Value {
    serde_json::from_str(value).unwrap_or(serde_json::Value::Null)
}

fn metadata_text(metadata: &serde_json::Value, keys: &[&str]) -> Option<String> {
    keys.iter().find_map(|key| {
        metadata
            .get(*key)
            .and_then(|value| value.as_str())
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_owned)
    })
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
            string_cell(row, column)
                .parse::<f64>()
                .ok()
                .map(|value| value as i64)
        })
}

fn decimal_cell(row: &sqlx::postgres::PgRow, column: &str) -> f64 {
    string_cell(row, column).parse::<f64>().unwrap_or(0.0)
}

fn sql_error(error: sqlx::Error) -> DomainError {
    redacted_store_error("failed to load dashboard overview", error)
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
    fn announcement_type_label_reports_unknown_instead_of_defaulting_to_info() {
        assert_eq!("info", announcement_type_label(Some(1)));
        assert_eq!("success", announcement_type_label(Some(2)));
        assert_eq!("warning", announcement_type_label(Some(3)));
        assert_eq!("error", announcement_type_label(Some(4)));
        assert_eq!("unknown", announcement_type_label(None));
        assert_eq!("unknown", announcement_type_label(Some(99)));
    }

    #[test]
    fn configuration_nodes_bind_the_resolved_organization_exactly() {
        assert!(LOAD_CONFIGURATION_NODES.contains("WHERE i.tenant_id = $1"));
        assert!(LOAD_CONFIGURATION_NODES.contains("AND i.organization_id = $2"));
        for widening in [
            "i.tenant_id = 0",
            "i.organization_id = 0",
            "i.organization_id = '0'",
            "organization_id IN (",
            "tenant_id IN (",
        ] {
            assert!(
                !LOAD_CONFIGURATION_NODES.contains(widening),
                "dashboard configuration nodes must not widen scope with `{widening}`"
            );
        }
    }
}
