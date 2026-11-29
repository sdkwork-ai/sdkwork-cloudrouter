//! PostgreSQL store for the platform CORS policy document.
//!
//! The document is one platform-scope `ops_config_snapshot` row
//! (`source_table = system_cors_settings`). Every save appends a new snapshot
//! and an `ops_audit_log` record in one transaction, so the console history is
//! the same shape as the other `/system/*/settings` surfaces.

use sqlx::{PgPool, Postgres, Transaction};

use crate::domain::{DomainError, DomainResult};
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;
use crate::infrastructure::sql::sql_hash::digest_hex;
use crate::infrastructure::sql::store_error::redacted_store_error;
use crate::ports::{
    CorsPolicySnapshot, CorsPolicyStore, CorsPolicyStoreFuture, SaveCorsPolicyCommand,
};
use sdkwork_cloudrouter_http::{
    decode_cors_policy_document, CORS_POLICY_CONFIG_SCOPE, CORS_POLICY_CONFIG_TYPE,
    CORS_POLICY_SOURCE_TABLE,
};

const CORS_POLICY_SNAPSHOT_NO_PREFIX: &str = "system-cors-settings";
const CORS_POLICY_AUDIT_ACTION: &str = "update_system_cors_settings";

#[derive(Debug, Clone)]
pub struct PostgresCorsPolicyStore {
    pool: PgPool,
}

impl PostgresCorsPolicyStore {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl CorsPolicyStore for PostgresCorsPolicyStore {
    fn load_platform_document<'a>(&'a self) -> CorsPolicyStoreFuture<'a, CorsPolicySnapshot> {
        Box::pin(async move { load_snapshot(&self.pool).await })
    }

    fn save_platform_document<'a>(
        &'a self,
        command: SaveCorsPolicyCommand,
    ) -> CorsPolicyStoreFuture<'a, CorsPolicySnapshot> {
        Box::pin(async move {
            let mut tx =
                self.pool.begin().await.map_err(|error| {
                    store_error("failed to begin CORS policy transaction", error)
                })?;
            let snapshot_no = format!(
                "{CORS_POLICY_SNAPSHOT_NO_PREFIX}-{}",
                command.config_snapshot_uuid
            );
            insert_config_snapshot(&mut tx, &command, snapshot_no.as_str()).await?;
            insert_audit_log(&mut tx, &command).await?;
            tx.commit()
                .await
                .map_err(|error| store_error("failed to commit CORS policy transaction", error))?;
            Ok(CorsPolicySnapshot {
                version: command.document.version,
                document: Some(command.document),
                applied_at: Some(command.requested_at),
            })
        })
    }
}

async fn load_snapshot(pool: &PgPool) -> DomainResult<CorsPolicySnapshot> {
    let row = sqlx::query_as::<_, (String, Option<String>)>(
        r#"
        SELECT COALESCE(config_payload::text, ''), published_at::text
        FROM ops_config_snapshot
        WHERE status = 1
          AND source_table = $1
          AND config_scope = $2
          AND config_type = $3
        ORDER BY published_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC
        LIMIT 1
        "#,
    )
    .bind(CORS_POLICY_SOURCE_TABLE)
    .bind(CORS_POLICY_CONFIG_SCOPE)
    .bind(CORS_POLICY_CONFIG_TYPE)
    .fetch_optional(pool)
    .await
    .map_err(|error| store_error("failed to read the platform CORS policy", error))?;

    let Some((payload, applied_at)) = row else {
        return Ok(CorsPolicySnapshot::default());
    };
    if payload.trim().is_empty() {
        return Ok(CorsPolicySnapshot {
            document: None,
            version: 0,
            applied_at,
        });
    }
    let document = decode_cors_policy_document(payload.as_str()).ok_or_else(|| {
        DomainError::new("the stored platform CORS policy document is not readable")
    })?;
    Ok(CorsPolicySnapshot {
        version: document.version,
        document: Some(document),
        applied_at,
    })
}

async fn insert_config_snapshot(
    tx: &mut Transaction<'_, Postgres>,
    command: &SaveCorsPolicyCommand,
    snapshot_no: &str,
) -> DomainResult<()> {
    let payload = serde_json::to_string(&command.document)
        .map_err(|error| DomainError::new(format!("CORS policy payload is invalid: {error}")))?;
    let snapshot_id = next_cloud_runtime_id("CORS policy config snapshot")?;
    sqlx::query(
        r#"
        INSERT INTO ops_config_snapshot
            (id, uuid, tenant_id, organization_id, user_id, request_id, status, snapshot_no, config_scope, config_type, source_table, source_ids, config_payload, config_hash, published_at, published_by)
        VALUES
            ($1, $2, $3, $4, $5, $6, 1, $7, $8, $9, $10, $11::jsonb, $12::jsonb, $13, $14::timestamptz, $15)
        "#,
    )
    .bind(snapshot_id)
    .bind(&command.config_snapshot_uuid)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(command.subject.operator_id)
    .bind(&command.request_id)
    .bind(snapshot_no)
    .bind(CORS_POLICY_CONFIG_SCOPE)
    .bind(CORS_POLICY_CONFIG_TYPE)
    .bind(CORS_POLICY_SOURCE_TABLE)
    .bind(serde_json::json!([CORS_POLICY_SOURCE_TABLE]).to_string())
    .bind(&payload)
    .bind(digest_hex(&payload))
    .bind(&command.requested_at)
    .bind(command.subject.operator_id)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to write the CORS policy config snapshot", error))?;
    Ok(())
}

async fn insert_audit_log(
    tx: &mut Transaction<'_, Postgres>,
    command: &SaveCorsPolicyCommand,
) -> DomainResult<()> {
    let audit_id = next_cloud_runtime_id("CORS policy audit log")?;
    let change_summary = serde_json::json!({
        "action": CORS_POLICY_AUDIT_ACTION,
        "version": command.document.version,
        "defaults": command.document.defaults,
        "environments": command.document.environments,
    })
    .to_string();
    sqlx::query(
        r#"
        INSERT INTO ops_audit_log
            (id, uuid, tenant_id, organization_id, action, target_type, target_id, request_id, operator_id, operator_type, change_summary)
        VALUES
            ($1, $2, $3, $4, $5, $6, 0, $7, $8, $9, $10::jsonb)
        "#,
    )
    .bind(audit_id)
    .bind(&command.audit_log_uuid)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(CORS_POLICY_AUDIT_ACTION)
    .bind(CORS_POLICY_CONFIG_TYPE)
    .bind(&command.request_id)
    .bind(command.subject.operator_id)
    .bind(command.subject.operator_type)
    .bind(change_summary)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to write the CORS policy audit log", error))?;
    Ok(())
}

fn store_error(context: &str, error: sqlx::Error) -> DomainError {
    redacted_store_error(context, error)
}
