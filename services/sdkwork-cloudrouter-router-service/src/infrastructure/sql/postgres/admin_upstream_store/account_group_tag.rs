//! Account-group tag dictionary (`ai_account_group_tag`).
//!
//! Tags used to be a hard-coded enum duplicated in the backend, the console and
//! the pricing module. The dictionary makes the set tenant-owned so operators can
//! add their own label, and carries the translated label per locale
//! (`label_i18n`) plus a colour token — the same i18n + customisation shape as
//! `ai_upstream_account_group.group_name_i18n`.
//!
//! Built-in entries (`system = TRUE`) are seeded once and cannot be deleted,
//! only disabled: historical `ai_upstream_account_group.tags` values still point
//! at those codes, and deleting the row would turn a rendered tag into a raw
//! code in every list that still references it.

use sqlx::postgres::PgRow;
use sqlx::PgPool;

use super::shared::{column, not_found, store_error, DEFAULT_DATA_SCOPE};
use crate::domain::{DomainError, DomainResult};
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;
use crate::ports::{
    AdminUpstreamAccountGroupTagItem, AdminUpstreamSubject, SaveAdminUpstreamAccountGroupTagCommand,
};

const TAG_COLUMNS: &str = r#"
    id, uuid, tag_code, label_i18n::text AS label_i18n, color_token, sort_order,
    system, status, version,
    TO_CHAR(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS updated_at
"#;

pub(super) async fn list(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    include_disabled: bool,
) -> DomainResult<Vec<AdminUpstreamAccountGroupTagItem>> {
    let sql = format!(
        r#"
        SELECT {TAG_COLUMNS}
        FROM ai_account_group_tag
        WHERE tenant_id = $1 AND organization_id = $2
          AND deleted_at IS NULL
          AND ($3::boolean OR status = 1)
        ORDER BY sort_order ASC, created_at DESC, id DESC
        "#
    );
    let rows = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(include_disabled)
        .fetch_all(pool)
        .await
        .map_err(|error| store_error("failed to list account group tags", error))?;
    rows.iter().map(map_row).collect()
}

pub(super) async fn save(
    pool: &PgPool,
    command: SaveAdminUpstreamAccountGroupTagCommand,
) -> DomainResult<AdminUpstreamAccountGroupTagItem> {
    match command.account_group_tag_id {
        None => insert(pool, command).await,
        Some(tag_id) => update(pool, tag_id, command).await,
    }
}

pub(super) async fn get(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    tag_id: i64,
) -> DomainResult<Option<AdminUpstreamAccountGroupTagItem>> {
    load_one(pool, &subject, tag_id).await
}

async fn insert(
    pool: &PgPool,
    command: SaveAdminUpstreamAccountGroupTagCommand,
) -> DomainResult<AdminUpstreamAccountGroupTagItem> {
    let tag_id = next_cloud_runtime_id("account group tag")?;
    sqlx::query(
        r#"
        INSERT INTO ai_account_group_tag (
            id, uuid, tenant_id, organization_id, data_scope, status,
            created_at, updated_at, version, metadata,
            tag_code, label_i18n, color_token, sort_order, system
        ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7::timestamptz, $7::timestamptz, 0, '{}'::jsonb,
            $8, $9::jsonb, $10, $11, FALSE
        )
        RETURNING id
        "#,
    )
    .bind(tag_id)
    .bind(&command.uuid)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(DEFAULT_DATA_SCOPE)
    .bind(command.status)
    .bind(&command.requested_at)
    .bind(&command.tag_code)
    .bind(&command.label_i18n)
    .bind(&command.color_token)
    .bind(command.sort_order)
    .fetch_one(pool)
    .await
    // The partial unique index is the only race-free authority. A pre-check plus
    // INSERT leaves a TOCTOU window that two concurrent creates slip through,
    // which surfaced as a 500 instead of "code already in use".
    .map_err(|error| duplicate_code_error(&command.tag_code, error))?;
    load_one(pool, &command.subject, tag_id)
        .await?
        .ok_or_else(|| DomainError::new("account group tag disappeared after insert"))
}

async fn update(
    pool: &PgPool,
    tag_id: i64,
    command: SaveAdminUpstreamAccountGroupTagCommand,
) -> DomainResult<AdminUpstreamAccountGroupTagItem> {
    let existing = load_one(pool, &command.subject, tag_id)
        .await?
        .ok_or_else(|| DomainError::new("account group tag not found"))?;
    // `tag_code` is the identity other rows point at, so a built-in code is
    // immutable once shipped; everything else (label, colour, order, status) is
    // editable on both built-in and custom entries.
    if existing.system && !existing.tag_code.eq_ignore_ascii_case(&command.tag_code) {
        return Err(DomainError::new(
            "a built-in account group tag cannot be renamed",
        ));
    }
    let version = command
        .expected_version
        .ok_or_else(|| DomainError::new("account group tag update requires expected_version"))?;
    let result = sqlx::query(
        r#"
        UPDATE ai_account_group_tag
        SET tag_code = $5,
            label_i18n = $6::jsonb,
            color_token = $7,
            sort_order = $8,
            status = $9,
            version = version + 1,
            updated_at = $10::timestamptz
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND version = $4 AND deleted_at IS NULL
        "#,
    )
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(tag_id)
    .bind(version)
    .bind(&command.tag_code)
    .bind(&command.label_i18n)
    .bind(&command.color_token)
    .bind(command.sort_order)
    .bind(command.status)
    .bind(&command.requested_at)
    .execute(pool)
    .await
    // Same unique index guards a rename onto an existing code.
    .map_err(|error| duplicate_code_error(&command.tag_code, error))?;
    if result.rows_affected() == 0 {
        return Err(super::shared::conflict(
            "account group tag was modified by another request",
        ));
    }
    load_one(pool, &command.subject, tag_id)
        .await?
        .ok_or_else(|| DomainError::new("account group tag disappeared after update"))
}

pub(super) async fn delete(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    tag_id: i64,
    expected_version: i64,
    requested_at: String,
) -> DomainResult<bool> {
    let Some(existing) = load_one(pool, &subject, tag_id).await? else {
        return Err(not_found("account group tag not found"));
    };
    if existing.system {
        return Err(DomainError::new(
            "a built-in account group tag cannot be deleted; disable it instead",
        ));
    }
    let result = sqlx::query(
        r#"
        UPDATE ai_account_group_tag
        SET deleted_at = $5::timestamptz,
            deleted_by = $6,
            updated_at = $5::timestamptz,
            version = version + 1
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND version = $4 AND deleted_at IS NULL
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(tag_id)
    .bind(expected_version)
    .bind(&requested_at)
    .bind(subject.operator_id)
    .execute(pool)
    .await
    .map_err(|error| store_error("failed to delete account group tag", error))?;
    if result.rows_affected() == 0 {
        return Err(super::shared::conflict(
            "account group tag was modified by another request",
        ));
    }
    Ok(true)
}

/// Maps a unique-violation on the tag-code index to a domain error.
///
/// The index is `(tenant, org, tag_code) WHERE deleted_at IS NULL`, so a
/// concurrent create (or a rename onto an existing code) is reported as "code
/// already in use" rather than a 500 with a raw constraint name.
fn duplicate_code_error(tag_code: &str, error: sqlx::Error) -> DomainError {
    if let sqlx::Error::Database(database_error) = &error {
        if database_error.code().as_deref() == Some("23505") {
            return DomainError::new(format!(
                "account group tag code {tag_code} is already in use"
            ));
        }
    }
    store_error("failed to save account group tag", error)
}

async fn load_one(
    pool: &PgPool,
    subject: &AdminUpstreamSubject,
    tag_id: i64,
) -> DomainResult<Option<AdminUpstreamAccountGroupTagItem>> {
    let sql = format!(
        r#"
        SELECT {TAG_COLUMNS}
        FROM ai_account_group_tag
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND deleted_at IS NULL
        "#
    );
    sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(tag_id)
        .fetch_optional(pool)
        .await
        .map_err(|error| store_error("failed to retrieve account group tag", error))?
        .map(|row| map_row(&row))
        .transpose()
}

fn map_row(row: &PgRow) -> DomainResult<AdminUpstreamAccountGroupTagItem> {
    Ok(AdminUpstreamAccountGroupTagItem {
        id: column(row, "id", "failed to map account group tag id")?,
        uuid: column(row, "uuid", "failed to map account group tag uuid")?,
        tag_code: column(row, "tag_code", "failed to map account group tag code")?,
        label_i18n: column(row, "label_i18n", "failed to map account group tag labels")?,
        color_token: column(row, "color_token", "failed to map account group tag colour")?,
        sort_order: column(row, "sort_order", "failed to map account group tag order")?,
        system: column(row, "system", "failed to map account group tag system flag")?,
        status: column(row, "status", "failed to map account group tag status")?,
        version: column(row, "version", "failed to map account group tag version")?,
        updated_at: column(row, "updated_at", "failed to map account group tag updated_at")?,
    })
}
