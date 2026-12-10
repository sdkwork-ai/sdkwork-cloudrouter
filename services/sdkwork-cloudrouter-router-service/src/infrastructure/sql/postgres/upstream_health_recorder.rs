//! PostgreSQL upstream health write-back for the main invocation pipeline.
//!
//! Mirrors the legacy relay telemetry plugin's upserts
//! (`openai_invocation_telemetry_plugin`) so both paths maintain the same
//! `ai_upstream_account_health_state` /
//! `ai_upstream_supplier_endpoint_health_state` semantics: a success resets
//! the consecutive-error streak and marks healthy; a fault increments it
//! and flips to unhealthy once the account's own failure threshold is
//! reached. Endpoint rows resolve through the same account→endpoint join
//! (preferred endpoint first, by base URL) the legacy plugin used.

use sqlx::PgPool;

use crate::domain::{DomainError, DomainResult};
use crate::infrastructure::sql::store_error::redacted_store_error;
use crate::ports::{
    UpstreamHealthOutcome, UpstreamHealthRecordFuture, UpstreamHealthRecorder,
};

const HEALTHY: i64 = 1;
const UNHEALTHY: i64 = 2;

#[derive(Debug, Clone)]
pub struct PostgresUpstreamHealthRecorder {
    pool: PgPool,
}

impl PostgresUpstreamHealthRecorder {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl UpstreamHealthRecorder for PostgresUpstreamHealthRecorder {
    fn record_outcome<'a>(
        &'a self,
        outcome: UpstreamHealthOutcome,
    ) -> UpstreamHealthRecordFuture<'a> {
        Box::pin(async move {
            if outcome.success {
                record_account_success(&self.pool, &outcome).await?;
                record_endpoint_success(&self.pool, &outcome).await
            } else {
                record_account_fault(&self.pool, &outcome).await?;
                record_endpoint_fault(&self.pool, &outcome).await
            }
        })
    }
}

fn threshold_i64(outcome: &UpstreamHealthOutcome) -> DomainResult<i64> {
    i64::try_from(outcome.failure_threshold.max(1))
        .map_err(|_| DomainError::new("invalid upstream circuit failure threshold"))
}

async fn record_account_fault(
    pool: &PgPool,
    outcome: &UpstreamHealthOutcome,
) -> DomainResult<()> {
    let result = sqlx::query(
        r#"
        INSERT INTO ai_upstream_account_health_state (
            id, tenant_id, organization_id, created_at, updated_at,
            account_id, health_status, last_latency_ms, consecutive_error_count,
            last_used_at, last_failure_at
        )
        SELECT
            account.id, account.tenant_id, account.organization_id,
            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP,
            account.id,
            CASE WHEN 1 >= $2 THEN $3 ELSE $4 END,
            $1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        FROM ai_upstream_account account
        WHERE account.id = $5
          AND account.tenant_id = $6
          AND account.organization_id = $7
          AND account.deleted_at IS NULL
        ON CONFLICT (tenant_id, organization_id, account_id)
        DO UPDATE SET
            health_status = CASE
                WHEN ai_upstream_account_health_state.consecutive_error_count + 1 >= $2 THEN $3
                ELSE $4
            END,
            last_latency_ms = COALESCE(EXCLUDED.last_latency_ms, ai_upstream_account_health_state.last_latency_ms),
            consecutive_error_count = ai_upstream_account_health_state.consecutive_error_count + 1,
            last_used_at = EXCLUDED.last_used_at,
            last_failure_at = EXCLUDED.last_failure_at,
            updated_at = EXCLUDED.updated_at
        "#,
    )
    .bind(outcome.latency_ms)
    .bind(threshold_i64(outcome)?)
    .bind(UNHEALTHY)
    .bind(HEALTHY)
    .bind(outcome.account_id)
    .bind(outcome.tenant_id)
    .bind(outcome.organization_id)
    .execute(pool)
    .await
    .map_err(|error| {
        redacted_store_error("failed to update upstream account health (fault)", error)
    })?;
    if result.rows_affected() == 0 {
        return Err(DomainError::new("upstream account was not found"));
    }
    Ok(())
}

async fn record_account_success(
    pool: &PgPool,
    outcome: &UpstreamHealthOutcome,
) -> DomainResult<()> {
    let result = sqlx::query(
        r#"
        INSERT INTO ai_upstream_account_health_state (
            id, tenant_id, organization_id, created_at, updated_at,
            account_id, health_status, last_latency_ms, consecutive_error_count,
            last_used_at, last_success_at
        )
        SELECT
            account.id, account.tenant_id, account.organization_id,
            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP,
            account.id, $1, $2, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        FROM ai_upstream_account account
        WHERE account.id = $3
          AND account.tenant_id = $4
          AND account.organization_id = $5
          AND account.deleted_at IS NULL
        ON CONFLICT (tenant_id, organization_id, account_id)
        DO UPDATE SET
            health_status = EXCLUDED.health_status,
            last_latency_ms = COALESCE(EXCLUDED.last_latency_ms, ai_upstream_account_health_state.last_latency_ms),
            consecutive_error_count = 0,
            last_used_at = EXCLUDED.last_used_at,
            last_success_at = EXCLUDED.last_success_at,
            updated_at = EXCLUDED.updated_at
        "#,
    )
    .bind(HEALTHY)
    .bind(outcome.latency_ms)
    .bind(outcome.account_id)
    .bind(outcome.tenant_id)
    .bind(outcome.organization_id)
    .execute(pool)
    .await
    .map_err(|error| {
        redacted_store_error("failed to update upstream account health (success)", error)
    })?;
    if result.rows_affected() == 0 {
        return Err(DomainError::new("upstream account was not found"));
    }
    Ok(())
}

async fn record_endpoint_fault(
    pool: &PgPool,
    outcome: &UpstreamHealthOutcome,
) -> DomainResult<()> {
    let Some(provider_base_url) = outcome.base_url.as_deref() else {
        return Ok(());
    };
    sqlx::query(
        r#"
        INSERT INTO ai_upstream_supplier_endpoint_health_state (
            id, tenant_id, organization_id, created_at, updated_at,
            supplier_id, endpoint_id, health_status, last_latency_ms,
            consecutive_error_count, last_checked_at, last_failure_at
        )
        SELECT
            selected.id, selected.tenant_id, selected.organization_id,
            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP,
            selected.supplier_id, selected.id,
            CASE WHEN 1 >= $1 THEN $2 ELSE $3 END,
            $4, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        FROM LATERAL (
            SELECT endpoint.id, endpoint.tenant_id, endpoint.organization_id, endpoint.supplier_id
            FROM ai_upstream_account account
            JOIN ai_upstream_supplier_endpoint endpoint
              ON endpoint.tenant_id = account.tenant_id
             AND endpoint.organization_id = account.organization_id
             AND endpoint.supplier_id = account.supplier_id
             AND endpoint.base_url = $5
             AND endpoint.status = 1
             AND endpoint.deleted_at IS NULL
            WHERE account.id = $6
              AND account.tenant_id = $7
              AND account.organization_id = $8
              AND account.deleted_at IS NULL
            ORDER BY
                CASE WHEN endpoint.id = account.preferred_endpoint_id THEN 0 ELSE 1 END,
                endpoint.priority ASC,
                endpoint.id ASC
            LIMIT 1
        ) selected
        ON CONFLICT (tenant_id, organization_id, endpoint_id)
        DO UPDATE SET
            health_status = CASE
                WHEN ai_upstream_supplier_endpoint_health_state.consecutive_error_count + 1 >= $1 THEN $2
                ELSE $3
            END,
            last_latency_ms = COALESCE(EXCLUDED.last_latency_ms, ai_upstream_supplier_endpoint_health_state.last_latency_ms),
            consecutive_error_count = ai_upstream_supplier_endpoint_health_state.consecutive_error_count + 1,
            last_checked_at = EXCLUDED.last_checked_at,
            last_failure_at = EXCLUDED.last_failure_at,
            updated_at = EXCLUDED.updated_at
        "#,
    )
    .bind(threshold_i64(outcome)?)
    .bind(UNHEALTHY)
    .bind(HEALTHY)
    .bind(outcome.latency_ms)
    .bind(provider_base_url)
    .bind(outcome.account_id)
    .bind(outcome.tenant_id)
    .bind(outcome.organization_id)
    .execute(pool)
    .await
    .map_err(|error| {
        redacted_store_error("failed to update upstream endpoint health (fault)", error)
    })?;
    Ok(())
}

async fn record_endpoint_success(
    pool: &PgPool,
    outcome: &UpstreamHealthOutcome,
) -> DomainResult<()> {
    let Some(provider_base_url) = outcome.base_url.as_deref() else {
        return Ok(());
    };
    sqlx::query(
        r#"
        INSERT INTO ai_upstream_supplier_endpoint_health_state (
            id, tenant_id, organization_id, created_at, updated_at,
            supplier_id, endpoint_id, health_status, last_latency_ms,
            consecutive_error_count, last_checked_at, last_success_at
        )
        SELECT
            selected.id, selected.tenant_id, selected.organization_id,
            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP,
            selected.supplier_id, selected.id, $1, $2, 0,
            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        FROM LATERAL (
            SELECT endpoint.id, endpoint.tenant_id, endpoint.organization_id, endpoint.supplier_id
            FROM ai_upstream_account account
            JOIN ai_upstream_supplier_endpoint endpoint
              ON endpoint.tenant_id = account.tenant_id
             AND endpoint.organization_id = account.organization_id
             AND endpoint.supplier_id = account.supplier_id
             AND endpoint.base_url = $3
             AND endpoint.status = 1
             AND endpoint.deleted_at IS NULL
            WHERE account.id = $4
              AND account.tenant_id = $5
              AND account.organization_id = $6
              AND account.deleted_at IS NULL
            ORDER BY
                CASE WHEN endpoint.id = account.preferred_endpoint_id THEN 0 ELSE 1 END,
                endpoint.priority ASC,
                endpoint.id ASC
            LIMIT 1
        ) selected
        ON CONFLICT (tenant_id, organization_id, endpoint_id)
        DO UPDATE SET
            health_status = EXCLUDED.health_status,
            last_latency_ms = COALESCE(EXCLUDED.last_latency_ms, ai_upstream_supplier_endpoint_health_state.last_latency_ms),
            consecutive_error_count = 0,
            last_checked_at = EXCLUDED.last_checked_at,
            last_success_at = EXCLUDED.last_success_at,
            updated_at = EXCLUDED.updated_at
        "#,
    )
    .bind(HEALTHY)
    .bind(outcome.latency_ms)
    .bind(provider_base_url)
    .bind(outcome.account_id)
    .bind(outcome.tenant_id)
    .bind(outcome.organization_id)
    .execute(pool)
    .await
    .map_err(|error| {
        redacted_store_error("failed to update upstream endpoint health (success)", error)
    })?;
    Ok(())
}
