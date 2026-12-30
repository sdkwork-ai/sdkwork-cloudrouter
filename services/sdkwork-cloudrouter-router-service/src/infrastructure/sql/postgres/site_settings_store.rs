use sqlx::{PgPool, Postgres, Transaction};

use crate::domain::{DomainError, DomainResult};
use crate::infrastructure::sql::iam_scope_resolver::{
    resolve_postgres_iam_scope_domain, IamScopeResolveOptions,
};
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;
use crate::infrastructure::sql::sql_hash::digest_hex;
use crate::infrastructure::sql::sql_site_settings::{
    app_settings_override_snapshot_payload, merge_settings_payloads, settings_from_payload,
    settings_payload, settings_snapshot_payload, APP_SETTINGS_SOURCE_TABLE, CONFIG_SCOPE_SITE,
    CONFIG_TYPE_SITE_SETTINGS, SITE_SETTINGS_AUDIT_TARGET_TYPE, SITE_SETTINGS_SOURCE_TABLE,
};
use crate::infrastructure::sql::store_error::redacted_store_error;
use crate::ports::{
    GetSiteSettingsQuery, GetSiteSettingsScopeQuery, SiteSettings, SiteSettingsFuture,
    SiteSettingsStore, UpdateSiteSettingsCommand,
};

#[derive(Debug, Clone)]
pub struct PostgresSiteSettingsStore {
    pool: PgPool,
}

impl PostgresSiteSettingsStore {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl SiteSettingsStore for PostgresSiteSettingsStore {
    fn get_site_settings<'a>(
        &'a self,
        query: GetSiteSettingsQuery,
    ) -> SiteSettingsFuture<'a, SiteSettings> {
        Box::pin(async move { load_site_settings(&self.pool, query).await })
    }

    fn get_site_settings_for_scope<'a>(
        &'a self,
        query: GetSiteSettingsScopeQuery,
    ) -> SiteSettingsFuture<'a, SiteSettings> {
        Box::pin(async move { load_site_settings_for_scope(&self.pool, query).await })
    }

    fn update_site_settings<'a>(
        &'a self,
        command: UpdateSiteSettingsCommand,
    ) -> SiteSettingsFuture<'a, SiteSettings> {
        Box::pin(async move {
            let site_payload = match command.app_id.as_deref() {
                Some(_) => {
                    load_settings_payload(
                        &self.pool,
                        &command.subject,
                        SITE_SETTINGS_SOURCE_TABLE,
                        None,
                    )
                    .await?
                }
                None => None,
            };
            let mut tx =
                self.pool.begin().await.map_err(|error| {
                    store_error("failed to begin site settings transaction", error)
                })?;
            insert_config_snapshot(&mut tx, &command, site_payload.as_deref()).await?;
            insert_audit_log(&mut tx, &command).await?;
            tx.commit().await.map_err(|error| {
                store_error("failed to commit site settings transaction", error)
            })?;
            Ok(command.settings)
        })
    }
}

async fn load_site_settings_for_scope(
    pool: &PgPool,
    query: GetSiteSettingsScopeQuery,
) -> DomainResult<SiteSettings> {
    let (tenant_id, organization_id) = resolve_site_settings_scope(
        pool,
        query.tenant_code.as_deref(),
        query.organization_code.as_deref(),
    )
    .await?;
    load_site_settings(
        pool,
        GetSiteSettingsQuery {
            subject: crate::ports::SiteSettingsSubject {
                tenant_id,
                organization_id,
                operator_id: 0,
                operator_type: 0,
            },
            app_id: query.app_id,
        },
    )
    .await
}

async fn load_site_settings(
    pool: &PgPool,
    query: GetSiteSettingsQuery,
) -> DomainResult<SiteSettings> {
    let site_payload =
        load_settings_payload(pool, &query.subject, SITE_SETTINGS_SOURCE_TABLE, None).await?;
    if let Some(app_id) = query.app_id.as_deref() {
        if let Some(app_payload) = load_settings_payload(
            pool,
            &query.subject,
            APP_SETTINGS_SOURCE_TABLE,
            Some(app_id),
        )
        .await?
        {
            // Prefer the application document, then fall back field by field to
            // the `/admin/site` document for anything the app did not override.
            return merge_settings_payloads(site_payload.as_deref(), Some(app_payload.as_str()));
        }
        // A deployment that never saved per-application settings keeps its
        // existing branding and settings for every application until the first
        // application-specific save.
    }
    match site_payload {
        Some(payload) => settings_from_payload(&payload),
        None => Ok(SiteSettings::default()),
    }
}

async fn load_settings_payload(
    pool: &PgPool,
    subject: &crate::ports::SiteSettingsSubject,
    source_table: &str,
    app_id: Option<&str>,
) -> DomainResult<Option<String>> {
    sqlx::query_scalar::<_, String>(
        r#"
        SELECT COALESCE(config_payload::text, '')
        FROM ops_config_snapshot
        WHERE tenant_id = $1
          AND organization_id = $2
          AND status = 1
          AND source_table = $3
          AND ($4::text IS NULL OR config_payload->>'appId' = $4)
        ORDER BY published_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC
        LIMIT 1
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(source_table)
    .bind(app_id)
    .fetch_optional(pool)
    .await
    .map_err(|error| store_error("failed to load site settings", error))
}

async fn resolve_site_settings_scope(
    pool: &PgPool,
    tenant_code: Option<&str>,
    organization_code: Option<&str>,
) -> DomainResult<(i64, i64)> {
    resolve_postgres_iam_scope_domain(
        pool,
        tenant_code,
        organization_code,
        IamScopeResolveOptions::default(),
        "failed to load site settings IAM tenant",
        "failed to load site settings IAM organization",
    )
    .await
}

async fn insert_config_snapshot(
    tx: &mut Transaction<'_, Postgres>,
    command: &UpdateSiteSettingsCommand,
    site_payload: Option<&str>,
) -> DomainResult<()> {
    let (payload, snapshot_no, source_table, source_ids) = match command.app_id.as_deref() {
        Some(app_id) => (
            app_settings_override_snapshot_payload(app_id, &command.settings, site_payload)?,
            format!("app-settings-update-{}", command.config_snapshot_uuid),
            APP_SETTINGS_SOURCE_TABLE,
            serde_json::json!(["app-settings", app_id]).to_string(),
        ),
        None => (
            settings_snapshot_payload(&command.settings)?,
            format!("site-settings-update-{}", command.config_snapshot_uuid),
            SITE_SETTINGS_SOURCE_TABLE,
            serde_json::json!(["site-settings"]).to_string(),
        ),
    };
    sqlx::query(
        r#"
        INSERT INTO ops_config_snapshot
            (id, uuid, tenant_id, organization_id, user_id, request_id, status, snapshot_no, config_scope, config_type, source_table, source_ids, config_payload, config_hash, published_at, published_by)
        VALUES
            ($1, $2, $3, $4, $5, $6, 1, $7, $8, $9, $10, $11::jsonb, $12::jsonb, $13, $14::timestamptz, $15)
        "#,
    )
    .bind(next_cloud_runtime_id("ops_config_snapshot")?)
    .bind(&command.config_snapshot_uuid)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(command.subject.operator_id)
    .bind(&command.request_id)
    .bind(snapshot_no)
    .bind(CONFIG_SCOPE_SITE)
    .bind(CONFIG_TYPE_SITE_SETTINGS)
    .bind(source_table)
    .bind(source_ids)
    .bind(&payload)
    .bind(digest_hex(&payload))
    .bind(&command.requested_at)
    .bind(command.subject.operator_id)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to write site settings config snapshot", error))?;
    Ok(())
}

async fn insert_audit_log(
    tx: &mut Transaction<'_, Postgres>,
    command: &UpdateSiteSettingsCommand,
) -> DomainResult<()> {
    let action = if command.app_id.is_some() {
        "update_app_settings"
    } else {
        "update_site_settings"
    };
    sqlx::query(
        r#"
        INSERT INTO ops_audit_log
            (id, uuid, tenant_id, organization_id, action, target_type, target_id, request_id, operator_id, operator_type, change_summary)
        VALUES
            ($1, $2, $3, $4, $5, $6, 0, $7, $8, $9, $10::jsonb)
        "#,
    )
    .bind(next_cloud_runtime_id("ops_audit_log")?)
    .bind(&command.audit_log_uuid)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(action)
    .bind(SITE_SETTINGS_AUDIT_TARGET_TYPE)
    .bind(&command.request_id)
    .bind(command.subject.operator_id)
    .bind(command.subject.operator_type)
    .bind(change_summary(&command.settings, command.app_id.as_deref())?)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to write site settings audit log", error))?;
    Ok(())
}

fn change_summary(settings: &SiteSettings, app_id: Option<&str>) -> DomainResult<String> {
    let settings = serde_json::from_str::<serde_json::Value>(&settings_payload(settings)?)
        .map_err(|error| DomainError::new(error.to_string()))?;
    let mut summary = serde_json::json!({
        "action": "update_site_settings",
        "settings": settings
    });
    if let Some(app_id) = app_id {
        summary["action"] = serde_json::Value::String("update_app_settings".to_owned());
        summary["appId"] = serde_json::Value::String(app_id.to_owned());
    }
    Ok(summary.to_string())
}

fn store_error(context: &str, error: sqlx::Error) -> DomainError {
    redacted_store_error(context, error)
}
