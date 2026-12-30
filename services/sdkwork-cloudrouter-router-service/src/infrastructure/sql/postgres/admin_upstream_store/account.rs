use sqlx::postgres::PgRow;
use sqlx::{PgPool, Postgres, Transaction};

use super::shared::{
    column, conflict, generated_uuid, masked_secret, not_found, parse_protocols,
    record_routing_change, search_pattern, store_error, validate_upstream_base_url,
    DEFAULT_DATA_SCOPE,
};
use crate::application::{UpstreamCredentialSecretCodec, UpstreamCredentialSecretContext};
use crate::domain::{DomainError, DomainResult};
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;
use crate::ports::{
    AdminUpstreamAccountCredentialItem, AdminUpstreamAccountCredentialSecretItem,
    AdminUpstreamAccountItem, AdminUpstreamAccountMembershipItem, AdminUpstreamListQuery,
    AdminUpstreamPage, AdminUpstreamSubject, CreateAdminUpstreamAccountCredentialCommand,
    SaveAdminUpstreamAccountCommand,
};

const MAX_CREDENTIAL_SECRET_BYTES: usize = 32 * 1024;
const MAX_ACCOUNT_PROTOCOLS: usize = 8;

/// 归一化计费模式；空值/未知回退默认 prepay（预扣）。
fn normalize_billing_mode(value: &str) -> &str {
    match value.trim().to_ascii_lowercase().as_str() {
        "postpay" | "postpaid" => "postpay",
        _ => "prepay",
    }
}

const ACCOUNT_COLUMNS: &str = r#"
    account.id, account.uuid, account.organization_id,
    account.supplier_id, account.supplier_code,
    account.preferred_endpoint_id,
    account.default_base_url,
    account.protocols,
    account.account_code, account.account_name,
    account.account_type, account.auth_method_code, account.external_account_id,
    account.environment, account.region_code,
    account.billing_mode,
    account.billing_enabled,
    account.mock_enabled,
    EXISTS (
        SELECT 1
        FROM ai_upstream_account_credential credential
        WHERE credential.account_id = account.id
          AND credential.tenant_id = account.tenant_id
          AND credential.organization_id = account.organization_id
          AND credential.deleted_at IS NULL
          AND credential.status = 1
          AND credential.is_active
          AND (credential.expires_at IS NULL OR credential.expires_at > CURRENT_TIMESTAMP)
          AND NULLIF(credential.secret_ciphertext, '') IS NOT NULL
    ) AS has_active_credential,
    account.quota_limit::text AS quota_limit,
    account.quota_used::text AS quota_used,
    account.upstream_balance_amount::text AS upstream_balance_amount,
    account.upstream_balance_currency,
    account.contract_cost_multiplier::text AS contract_cost_multiplier,
    account.rpm_limit, account.timeout_ms,
    COALESCE(account_health.health_status, 0) AS health_status,
    COALESCE(account_health.health_status, 0) = 1 AS test_passed,
    CASE WHEN account_health.last_verified_at IS NULL THEN NULL ELSE
        TO_CHAR(account_health.last_verified_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    END AS last_tested_at,
    account.status, account.version,
    TO_CHAR(account.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS updated_at
"#;

const CREDENTIAL_COLUMNS: &str = r#"
    id, auth_method_code, credential_name, masked_label, credential_version,
    priority, is_active,
    CASE WHEN expires_at IS NULL THEN NULL ELSE
        TO_CHAR(expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    END AS expires_at,
    CASE WHEN last_rotated_at IS NULL THEN NULL ELSE
        TO_CHAR(last_rotated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    END AS last_rotated_at,
    CASE WHEN last_verified_at IS NULL THEN NULL ELSE
        TO_CHAR(last_verified_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    END AS last_verified_at,
    CASE WHEN last_used_at IS NULL THEN NULL ELSE
        TO_CHAR(last_used_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    END AS last_used_at,
    status
"#;

pub(super) async fn list(
    pool: &PgPool,
    query: AdminUpstreamListQuery,
) -> DomainResult<AdminUpstreamPage<AdminUpstreamAccountItem>> {
    let pattern = search_pattern(query.q.as_deref());
    let total = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*)
        FROM ai_upstream_account account
        WHERE account.tenant_id = $1
          AND account.organization_id = $2
          AND account.deleted_at IS NULL
          AND (
                $3::text IS NULL
                OR account.account_code ILIKE $3 ESCAPE '\'
                OR account.account_name ILIKE $3 ESCAPE '\'
                OR account.supplier_code ILIKE $3 ESCAPE '\'
          )
        "#,
    )
    .bind(query.subject.tenant_id)
    .bind(query.subject.organization_id)
    .bind(pattern.as_deref())
    .fetch_one(pool)
    .await
    .map_err(|error| store_error("failed to count upstream accounts", error))?;
    let sql = format!(
        r#"
        SELECT {ACCOUNT_COLUMNS}
        FROM ai_upstream_account account
        LEFT JOIN ai_upstream_account_health_state account_health
          ON account_health.tenant_id = account.tenant_id
         AND account_health.organization_id = account.organization_id
         AND account_health.account_id = account.id
        WHERE account.tenant_id = $1
          AND account.organization_id = $2
          AND account.deleted_at IS NULL
          AND (
                $3::text IS NULL
                OR account.account_code ILIKE $3 ESCAPE '\'
                OR account.account_name ILIKE $3 ESCAPE '\'
                OR account.supplier_code ILIKE $3 ESCAPE '\'
          )
        ORDER BY account.created_at DESC, account.id DESC
        LIMIT $4 OFFSET $5
        "#
    );
    let rows = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(query.subject.tenant_id)
        .bind(query.subject.organization_id)
        .bind(pattern.as_deref())
        .bind(query.page_size)
        .bind(query.offset)
        .fetch_all(pool)
        .await
        .map_err(|error| store_error("failed to list upstream accounts", error))?;
    let mut items = rows
        .into_iter()
        .map(map_account_row)
        .collect::<DomainResult<Vec<_>>>()?;
    // One batched query for every page row instead of a per-row round trip.
    let scope_ids: Vec<i64> = items.iter().map(|account| account.id).collect();
    let access_map = super::model_access::load_scope_model_access_batch(
        pool,
        &query.subject,
        "account",
        &scope_ids,
    )
    .await?;
    for account in &mut items {
        if let Some((blacklist, whitelist)) = access_map.get(&account.id) {
            account.model_blacklist = blacklist.clone();
            account.model_whitelist = whitelist.clone();
        }
    }
    let memberships = super::account_group_member::list_for_accounts(
        pool,
        &query.subject,
        &items.iter().map(|account| account.id).collect::<Vec<_>>(),
    )
    .await?;
    for account in &mut items {
        apply_account_memberships(account, &memberships);
    }
    Ok(AdminUpstreamPage {
        items,
        page: query.page,
        page_size: query.page_size,
        total,
    })
}

pub(super) async fn list_codes_including_deleted(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
) -> DomainResult<Vec<String>> {
    sqlx::query_scalar::<_, String>(
        r#"
        SELECT account_code
        FROM ai_upstream_account
        WHERE tenant_id = $1 AND organization_id = $2
        ORDER BY account_code
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to list upstream account codes", error))
}

pub(super) async fn get(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    account_id: i64,
) -> DomainResult<Option<AdminUpstreamAccountItem>> {
    let sql = format!(
        r#"
        SELECT {ACCOUNT_COLUMNS}
        FROM ai_upstream_account account
        LEFT JOIN ai_upstream_account_health_state account_health
          ON account_health.tenant_id = account.tenant_id
         AND account_health.organization_id = account.organization_id
         AND account_health.account_id = account.id
        WHERE account.tenant_id = $1 AND account.organization_id = $2
          AND account.id = $3 AND account.deleted_at IS NULL
        "#
    );
    let mut item = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(account_id)
        .fetch_optional(pool)
        .await
        .map_err(|error| store_error("failed to retrieve upstream account", error))?
        .map(map_account_row)
        .transpose()?;
    if let Some(account) = &mut item {
        if let Some((blacklist, whitelist)) =
            super::model_access::load_scope_model_access(pool, &subject, "account", account.id)
                .await?
        {
            account.model_blacklist = blacklist;
            account.model_whitelist = whitelist;
        }
        let memberships =
            super::account_group_member::list_for_accounts(pool, &subject, &[account.id]).await?;
        apply_account_memberships(account, &memberships);
    }
    Ok(item)
}

pub(super) async fn save(
    pool: &PgPool,
    secret_codec: &(dyn UpstreamCredentialSecretCodec + Send + Sync),
    command: SaveAdminUpstreamAccountCommand,
) -> DomainResult<AdminUpstreamAccountItem> {
    validate_account_command(&command)?;
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin upstream account transaction", error))?;
    let account_id = match command.account_id {
        Some(account_id) => update(&mut tx, account_id, &command).await?,
        None => insert(&mut tx, &command).await?,
    };
    // 账号级模型黑白名单（scope_type='account'）整体替换，与供应商/账号组语义一致。
    super::model_access::replace_scope_model_access(
        &mut tx,
        &command.subject,
        &command.requested_at,
        "account",
        account_id,
        Some(command.account_code.trim()),
        &command.model_blacklist,
        &command.model_whitelist,
    )
    .await?;
    if command.account_id.is_none() {
        if let Some(secret) = command
            .api_key
            .as_deref()
            .filter(|secret| !secret.trim().is_empty())
        {
            create_credential_in_transaction(
                &mut tx,
                secret_codec,
                &CreateAdminUpstreamAccountCredentialCommand {
                    subject: command.subject.clone(),
                    account_id,
                    uuid: command.uuid.clone(),
                    credential_name: "primary".to_owned(),
                    secret: secret.to_owned(),
                    priority: 100,
                    expires_at: None,
                    requested_at: command.requested_at.clone(),
                },
            )
            .await?;
        }
    }
    if let Some(memberships) = command.memberships.as_deref() {
        if command.account_id.is_none() {
            if !memberships.is_empty() {
                super::account_group_member::join_in_transaction(
                    &mut tx,
                    &command.subject,
                    account_id,
                    memberships,
                    &command.requested_at,
                )
                .await?;
            }
        } else {
            super::account_group_member::replace_for_account_in_transaction(
                &mut tx,
                &command.subject,
                account_id,
                memberships,
                &command.requested_at,
            )
            .await?;
        }
    }
    let action = if command.account_id.is_some() {
        "update_upstream_account"
    } else {
        "create_upstream_account"
    };
    record_routing_change(
        &mut tx,
        &command.subject,
        &command.requested_at,
        "upstream_account",
        account_id,
        action,
        serde_json::json!({
            "accountCode": command.account_code,
            "supplierId": command.supplier_id
        }),
    )
    .await?;
    let item = get_in_transaction(&mut tx, &command.subject, account_id)
        .await?
        .ok_or_else(|| DomainError::new("saved upstream account could not be reloaded"))?;
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit upstream account transaction", error))?;
    Ok(item)
}

pub(super) async fn delete(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    account_id: i64,
    expected_version: i64,
    requested_at: String,
) -> DomainResult<bool> {
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin upstream account delete", error))?;
    lock_account_version(&mut tx, &subject, account_id, expected_version).await?;
    let membership_count = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*)
        FROM ai_upstream_account_group_member
        WHERE tenant_id = $1 AND organization_id = $2
          AND account_id = $3 AND deleted_at IS NULL
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|error| store_error("failed to inspect upstream account memberships", error))?;
    if membership_count > 0 {
        return Err(conflict(
            "upstream account cannot be deleted while it belongs to an active account group",
        ));
    }
    sqlx::query(
        r#"
        UPDATE ai_upstream_account_credential
        SET is_active = FALSE, status = 0,
            version = version + 1, updated_at = $1::timestamptz
        WHERE tenant_id = $2 AND organization_id = $3
          AND account_id = $4 AND deleted_at IS NULL
        "#,
    )
    .bind(&requested_at)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to deactivate upstream account credentials", error))?;
    sqlx::query(
        r#"
        UPDATE ai_resource_binding
        SET deleted_at = $1::timestamptz,
            deleted_by = $2,
            status = 0,
            version = version + 1,
            updated_at = $1::timestamptz
        WHERE tenant_id = $3 AND organization_id = $4
          AND binding_scope = 'account'
          AND account_id = $5 AND deleted_at IS NULL
        "#,
    )
    .bind(&requested_at)
    .bind(subject.operator_id)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to deactivate upstream account resources", error))?;
    let result = sqlx::query(
        r#"
        UPDATE ai_upstream_account
        SET deleted_at = $1::timestamptz,
            deleted_by = $2,
            status = 0,
            version = version + 1,
            updated_at = $1::timestamptz
        WHERE tenant_id = $3 AND organization_id = $4
          AND id = $5 AND version = $6 AND deleted_at IS NULL
        "#,
    )
    .bind(&requested_at)
    .bind(subject.operator_id)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .bind(expected_version)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to delete upstream account", error))?;
    if result.rows_affected() != 1 {
        return Err(conflict("upstream account version changed during deletion"));
    }
    record_routing_change(
        &mut tx,
        &subject,
        &requested_at,
        "upstream_account",
        account_id,
        "delete_upstream_account",
        serde_json::json!({}),
    )
    .await?;
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit upstream account delete", error))?;
    Ok(true)
}

pub(super) async fn list_credentials(
    pool: &PgPool,
    query: AdminUpstreamListQuery,
    account_id: i64,
) -> DomainResult<AdminUpstreamPage<AdminUpstreamAccountCredentialItem>> {
    // 列表只返回掩码元数据，绝不解密 `secret_ciphertext`；明文读取只走
    // `reveal_credential_secret` 这一条显式端点。
    ensure_account_exists(pool, &query.subject, account_id).await?;
    let pattern = search_pattern(query.q.as_deref());
    let total = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*)
        FROM ai_upstream_account_credential
        WHERE tenant_id = $1 AND organization_id = $2
          AND account_id = $3 AND deleted_at IS NULL
          AND (
                $4::text IS NULL
                OR credential_name ILIKE $4 ESCAPE '\'
                OR auth_method_code ILIKE $4 ESCAPE '\'
                OR masked_label ILIKE $4 ESCAPE '\'
          )
        "#,
    )
    .bind(query.subject.tenant_id)
    .bind(query.subject.organization_id)
    .bind(account_id)
    .bind(pattern.as_deref())
    .fetch_one(pool)
    .await
    .map_err(|error| store_error("failed to count upstream account credentials", error))?;
    let sql = format!(
        r#"
        SELECT {CREDENTIAL_COLUMNS}
        FROM ai_upstream_account_credential
        WHERE tenant_id = $1 AND organization_id = $2
          AND account_id = $3 AND deleted_at IS NULL
          AND (
                $4::text IS NULL
                OR credential_name ILIKE $4 ESCAPE '\'
                OR auth_method_code ILIKE $4 ESCAPE '\'
                OR masked_label ILIKE $4 ESCAPE '\'
          )
        ORDER BY is_active DESC, priority ASC, credential_version DESC, id DESC
        LIMIT $5 OFFSET $6
        "#
    );
    let rows = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(query.subject.tenant_id)
        .bind(query.subject.organization_id)
        .bind(account_id)
        .bind(pattern.as_deref())
        .bind(query.page_size)
        .bind(query.offset)
        .fetch_all(pool)
        .await
        .map_err(|error| store_error("failed to list upstream account credentials", error))?;
    let items = rows
        .into_iter()
        .map(map_credential_row)
        .collect::<DomainResult<Vec<_>>>()?;
    Ok(AdminUpstreamPage {
        items,
        page: query.page,
        page_size: query.page_size,
        total,
    })
}

/// 读取单条凭据的明文密钥（管理面显式读取）。
///
/// 这是唯一会把 `secret_ciphertext` 解密进读表面的 SQL 路径。列表读取
/// （[`list_credentials`]）保持只暴露掩码元数据，绝不解密。
pub(super) async fn reveal_credential_secret(
    pool: &PgPool,
    secret_codec: &(dyn UpstreamCredentialSecretCodec + Send + Sync),
    subject: AdminUpstreamSubject,
    account_id: i64,
    credential_id: i64,
) -> DomainResult<AdminUpstreamAccountCredentialSecretItem> {
    ensure_account_exists(pool, &subject, account_id).await?;
    let row = sqlx::query(
        r#"
        SELECT
            id, account_id, auth_method_code, credential_name, masked_label,
            secret_ciphertext, secret_key_id, credential_version, is_active, status
        FROM ai_upstream_account_credential
        WHERE tenant_id = $1 AND organization_id = $2
          AND account_id = $3 AND id = $4 AND deleted_at IS NULL
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .bind(credential_id)
    .fetch_optional(pool)
    .await
    .map_err(|error| store_error("failed to read upstream account credential secret", error))?
    .ok_or_else(|| not_found("upstream account credential"))?;

    let ciphertext: String = column(
        &row,
        "secret_ciphertext",
        "failed to map upstream credential ciphertext",
    )?;
    let key_id: String = column(
        &row,
        "secret_key_id",
        "failed to map upstream credential key id",
    )?;
    let secret = secret_codec.decode_secret(
        UpstreamCredentialSecretContext::new(
            subject.tenant_id,
            subject.organization_id,
            account_id,
            credential_id,
        ),
        &key_id,
        &ciphertext,
    )?;
    // Fail-closed audit: the plaintext reveal is the most sensitive read on
    // this surface, so a failed audit write must abort the reveal instead of
    // letting an unaudited decryption succeed.
    record_credential_secret_reveal_audit(pool, &subject, account_id, credential_id).await?;
    Ok(AdminUpstreamAccountCredentialSecretItem {
        id: column(&row, "id", "failed to map upstream credential id")?,
        account_id: column(
            &row,
            "account_id",
            "failed to map upstream credential account",
        )?,
        credential_name: column(
            &row,
            "credential_name",
            "failed to map upstream credential name",
        )?,
        auth_method_code: column(
            &row,
            "auth_method_code",
            "failed to map upstream credential auth method",
        )?,
        masked_label: column(
            &row,
            "masked_label",
            "failed to map upstream credential masked label",
        )?,
        credential_version: column(
            &row,
            "credential_version",
            "failed to map upstream credential version",
        )?,
        is_active: column(
            &row,
            "is_active",
            "failed to map upstream credential active state",
        )?,
        status: column(&row, "status", "failed to map upstream credential status")?,
        secret,
    })
}

/// Audit trail for the one read surface that decrypts an upstream credential.
/// The row records who revealed which credential; the secret itself, its
/// ciphertext, and any key metadata never enter the audit record.
async fn record_credential_secret_reveal_audit(
    pool: &PgPool,
    subject: &AdminUpstreamSubject,
    account_id: i64,
    credential_id: i64,
) -> DomainResult<()> {
    sqlx::query(
        r#"
        INSERT INTO ops_audit_log
            (id, uuid, tenant_id, organization_id, request_id, operator_id, operator_type,
             action, target_id, change_summary)
        VALUES
            ($1, $2, $3, $4, $5, $6, $7,
             'upstream_accounts.credentials.secret.reveal', $8, $9::jsonb)
        "#,
    )
    .bind(next_cloud_runtime_id("ops_audit_log")?)
    .bind(generated_uuid())
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(generated_uuid())
    .bind(subject.operator_id)
    .bind(subject.operator_type)
    .bind(credential_id)
    .bind(format!(
        "{{\"accountId\":{account_id},\"credentialId\":{credential_id},\"revealedSecret\":true}}"
    ))
    .execute(pool)
    .await
    .map_err(|error| store_error("failed to write credential secret reveal audit log", error))?;
    Ok(())
}

/// 服务端凭据重激活：在同一事务内锁定账号与源凭据，服务端解码源密钥后按
/// 新凭据上下文重新编码，生成新的启用凭据行（源行保留作审计）。
///
/// 明文只在本函数内（服务端进程内）短暂存在；对管理面的显式明文读取走
/// [`reveal_credential_secret`]。密文本身不能直接复制——AAD 绑定
/// credential_id，跨行复制必然解码失败——因此必须解码重编码，重编码同时
/// 完成密钥轮换到当前 key ring。
pub(super) async fn reactivate_credential(
    pool: &PgPool,
    secret_codec: &(dyn UpstreamCredentialSecretCodec + Send + Sync),
    subject: AdminUpstreamSubject,
    account_id: i64,
    source_credential_id: i64,
    uuid: String,
    credential_name: String,
    priority: i32,
    requested_at: String,
) -> DomainResult<AdminUpstreamAccountCredentialItem> {
    if credential_name.trim().is_empty() {
        return Err(DomainError::new("credentialName is required"));
    }
    if priority < 0 {
        return Err(DomainError::new("credential priority must be non-negative"));
    }
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin credential reactivation", error))?;
    let account_row = sqlx::query(
        r#"
        SELECT auth_method_code
        FROM ai_upstream_account
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND deleted_at IS NULL
        FOR UPDATE
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|error| store_error("failed to lock upstream account for credential", error))?
    .ok_or_else(|| not_found("upstream account"))?;
    let auth_method_code: String = column(
        &account_row,
        "auth_method_code",
        "failed to map account auth method",
    )?;
    let source_row = sqlx::query(
        r#"
        SELECT
            secret_ciphertext, secret_key_id,
            CASE WHEN expires_at IS NULL THEN NULL ELSE
                TO_CHAR(expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
            END AS expires_at
        FROM ai_upstream_account_credential
        WHERE tenant_id = $1 AND organization_id = $2
          AND account_id = $3 AND id = $4 AND deleted_at IS NULL
        FOR UPDATE
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .bind(source_credential_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|error| store_error("failed to lock source credential for reactivation", error))?
    .ok_or_else(|| not_found("upstream account credential"))?;
    let source_ciphertext: String = column(
        &source_row,
        "secret_ciphertext",
        "failed to map source credential ciphertext",
    )?;
    let source_key_id: String = column(
        &source_row,
        "secret_key_id",
        "failed to map source credential key id",
    )?;
    let source_expires_at: Option<String> = column(
        &source_row,
        "expires_at",
        "failed to map source credential expiry",
    )?;
    let secret = secret_codec.decode_secret(
        UpstreamCredentialSecretContext::new(
            subject.tenant_id,
            subject.organization_id,
            account_id,
            source_credential_id,
        ),
        &source_key_id,
        &source_ciphertext,
    )?;
    let credential_id = next_cloud_runtime_id("upstream account credential")?;
    let encoded_secret = secret_codec.encode_secret(
        UpstreamCredentialSecretContext::new(
            subject.tenant_id,
            subject.organization_id,
            account_id,
            credential_id,
        ),
        &secret,
    )?;
    let masked_label = masked_secret(&secret);
    let credential_version = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COALESCE(MAX(credential_version), 0) + 1
        FROM ai_upstream_account_credential
        WHERE tenant_id = $1 AND organization_id = $2 AND account_id = $3
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|error| store_error("failed to allocate credential version", error))?;
    let result = sqlx::query(
        r#"
        INSERT INTO ai_upstream_account_credential (
            id, uuid, tenant_id, organization_id, data_scope, status,
            created_at, updated_at, version, metadata,
            account_id, auth_method_code, credential_name,
            secret_ciphertext, secret_key_id, secret_fingerprint, masked_label,
            credential_version, priority, is_active, expires_at, last_rotated_at
        ) VALUES (
            $1, $2, $3, $4, $5, 1,
            $6::timestamptz, $6::timestamptz, 0, '{}'::jsonb,
            $7, $8, $9,
            $10, $11, $12, $13,
            $14, $15, TRUE, $16::timestamptz, $6::timestamptz
        )
        ON CONFLICT (uuid) DO NOTHING
        "#,
    )
    .bind(credential_id)
    .bind(&uuid)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(DEFAULT_DATA_SCOPE)
    .bind(&requested_at)
    .bind(account_id)
    .bind(&auth_method_code)
    .bind(credential_name.trim())
    .bind(&encoded_secret.ciphertext)
    .bind(&encoded_secret.key_id)
    .bind(&encoded_secret.fingerprint)
    .bind(&masked_label)
    .bind(credential_version)
    .bind(priority)
    .bind(source_expires_at.as_deref())
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to reactivate upstream account credential", error))?;
    // Idempotent replay: the same Idempotency-Key returns the credential row
    // the first call created instead of cloning a second time.
    let credential_id = if result.rows_affected() == 1 {
        credential_id
    } else {
        let replay = sqlx::query(
            r#"
            SELECT id, secret_fingerprint
            FROM ai_upstream_account_credential
            WHERE uuid = $1 AND tenant_id = $2 AND organization_id = $3
              AND account_id = $4 AND deleted_at IS NULL
            "#,
        )
        .bind(&uuid)
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(account_id)
        .fetch_optional(&mut *tx)
        .await
        .map_err(|error| store_error("failed to resolve credential reactivation replay", error))?
        .ok_or_else(|| conflict("credential idempotency key is already used in another scope"))?;
        let existing_hash: String = column(
            &replay,
            "secret_fingerprint",
            "failed to map replayed credential fingerprint",
        )?;
        if existing_hash != encoded_secret.fingerprint {
            return Err(conflict(
                "credential idempotency key was already used with a different secret",
            ));
        }
        column(&replay, "id", "failed to map replayed credential id")?
    };
    let item = get_credential_in_transaction(&mut tx, &subject, account_id, credential_id)
        .await?
        .ok_or_else(|| DomainError::new("reactivated credential could not be reloaded"))?;
    reset_account_health(&mut tx, &subject, account_id, &requested_at).await?;
    record_routing_change(
        &mut tx,
        &subject,
        &requested_at,
        "upstream_account",
        account_id,
        "reactivate_upstream_account_credential",
        serde_json::json!({"credentialId": credential_id, "sourceCredentialId": source_credential_id}),
    )
    .await?;
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit credential reactivation", error))?;
    Ok(item)
}

pub(super) async fn create_credential(
    pool: &PgPool,
    secret_codec: &(dyn UpstreamCredentialSecretCodec + Send + Sync),
    command: CreateAdminUpstreamAccountCredentialCommand,
) -> DomainResult<AdminUpstreamAccountCredentialItem> {
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin credential transaction", error))?;
    let item = create_credential_in_transaction(&mut tx, secret_codec, &command).await?;
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit credential transaction", error))?;
    Ok(item)
}

/// 在既有事务内创建账号凭据（密钥编码、掩码、版本分配、路由变更记录等）。
/// 供独立凭据创建与「创建账号 + 初始密钥」原子场景复用。
async fn create_credential_in_transaction(
    tx: &mut Transaction<'_, Postgres>,
    secret_codec: &(dyn UpstreamCredentialSecretCodec + Send + Sync),
    command: &CreateAdminUpstreamAccountCredentialCommand,
) -> DomainResult<AdminUpstreamAccountCredentialItem> {
    if command.secret.trim().is_empty() {
        return Err(DomainError::new("secret must not be blank"));
    }
    if command.secret.len() > MAX_CREDENTIAL_SECRET_BYTES {
        return Err(DomainError::new(format!(
            "secret must not exceed {MAX_CREDENTIAL_SECRET_BYTES} bytes"
        )));
    }
    if command.credential_name.trim().is_empty() {
        return Err(DomainError::new("credentialName is required"));
    }
    if command.priority < 0 {
        return Err(DomainError::new("credential priority must be non-negative"));
    }
    let credential_id = next_cloud_runtime_id("upstream account credential")?;
    let secret_context = UpstreamCredentialSecretContext::new(
        command.subject.tenant_id,
        command.subject.organization_id,
        command.account_id,
        credential_id,
    );
    let encoded_secret = secret_codec.encode_secret(secret_context, &command.secret)?;
    let masked_label = masked_secret(&command.secret);
    let account_row = sqlx::query(
        r#"
        SELECT auth_method_code
        FROM ai_upstream_account
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND deleted_at IS NULL
        FOR UPDATE
        "#,
    )
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(command.account_id)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|error| store_error("failed to lock upstream account for credential", error))?
    .ok_or_else(|| not_found("upstream account"))?;
    let auth_method_code: String = column(
        &account_row,
        "auth_method_code",
        "failed to map account auth method",
    )?;
    let credential_version = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COALESCE(MAX(credential_version), 0) + 1
        FROM ai_upstream_account_credential
        WHERE tenant_id = $1 AND organization_id = $2 AND account_id = $3
        "#,
    )
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(command.account_id)
    .fetch_one(&mut **tx)
    .await
    .map_err(|error| store_error("failed to allocate credential version", error))?;
    let result = sqlx::query(
        r#"
        INSERT INTO ai_upstream_account_credential (
            id, uuid, tenant_id, organization_id, data_scope, status,
            created_at, updated_at, version, metadata,
            account_id, auth_method_code, credential_name,
            secret_ciphertext, secret_key_id, secret_fingerprint, masked_label,
            credential_version, priority, is_active, expires_at, last_rotated_at
        ) VALUES (
            $1, $2, $3, $4, $5, 1,
            $6::timestamptz, $6::timestamptz, 0, '{}'::jsonb,
            $7, $8, $9,
            $10, $11, $12, $13,
            $14, $15, TRUE, $16::timestamptz, $6::timestamptz
        )
        ON CONFLICT (uuid) DO NOTHING
        "#,
    )
    .bind(credential_id)
    .bind(&command.uuid)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(DEFAULT_DATA_SCOPE)
    .bind(&command.requested_at)
    .bind(command.account_id)
    .bind(&auth_method_code)
    .bind(command.credential_name.trim())
    .bind(&encoded_secret.ciphertext)
    .bind(&encoded_secret.key_id)
    .bind(&encoded_secret.fingerprint)
    .bind(&masked_label)
    .bind(credential_version)
    .bind(command.priority)
    .bind(command.expires_at.as_deref())
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to create upstream account credential", error))?;

    let created = result.rows_affected() == 1;
    let (resolved_id, existing_hash) = if created {
        (credential_id, encoded_secret.fingerprint.clone())
    } else {
        let replay = sqlx::query(
            r#"
            SELECT id, secret_fingerprint
            FROM ai_upstream_account_credential
            WHERE uuid = $1 AND tenant_id = $2 AND organization_id = $3
              AND account_id = $4 AND deleted_at IS NULL
            "#,
        )
        .bind(&command.uuid)
        .bind(command.subject.tenant_id)
        .bind(command.subject.organization_id)
        .bind(command.account_id)
        .fetch_optional(&mut **tx)
        .await
        .map_err(|error| store_error("failed to resolve credential idempotency replay", error))?
        .ok_or_else(|| conflict("credential idempotency key is already used in another scope"))?;
        (
            column(&replay, "id", "failed to map replayed credential id")?,
            column(
                &replay,
                "secret_fingerprint",
                "failed to map replayed credential fingerprint",
            )?,
        )
    };
    if existing_hash != encoded_secret.fingerprint {
        return Err(conflict(
            "credential idempotency key was already used with a different secret",
        ));
    }
    let item =
        get_credential_in_transaction(&mut *tx, &command.subject, command.account_id, resolved_id)
            .await?
            .ok_or_else(|| DomainError::new("created credential could not be reloaded"))?;
    if created {
        reset_account_health(
            &mut *tx,
            &command.subject,
            command.account_id,
            &command.requested_at,
        )
        .await?;
        record_routing_change(
            &mut *tx,
            &command.subject,
            &command.requested_at,
            "upstream_account",
            command.account_id,
            "create_upstream_account_credential",
            serde_json::json!({"credentialId": resolved_id}),
        )
        .await?;
    }
    Ok(item)
}

pub(super) async fn deactivate_credential(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    account_id: i64,
    credential_id: i64,
    requested_at: String,
) -> DomainResult<bool> {
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin credential deactivation", error))?;
    let result = sqlx::query(
        r#"
        UPDATE ai_upstream_account_credential credential
        SET is_active = FALSE,
            status = 0,
            version = version + 1,
            updated_at = $1::timestamptz
        FROM ai_upstream_account account
        WHERE credential.tenant_id = $2
          AND credential.organization_id = $3
          AND credential.account_id = $4
          AND credential.id = $5
          AND credential.is_active = TRUE
          AND credential.status = 1
          AND credential.deleted_at IS NULL
          AND account.tenant_id = credential.tenant_id
          AND account.organization_id = credential.organization_id
          AND account.id = credential.account_id
          AND account.deleted_at IS NULL
        "#,
    )
    .bind(&requested_at)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .bind(credential_id)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to deactivate upstream account credential", error))?;
    let deactivated = result.rows_affected() == 1;
    if deactivated {
        reset_account_health(&mut tx, &subject, account_id, &requested_at).await?;
        record_routing_change(
            &mut tx,
            &subject,
            &requested_at,
            "upstream_account",
            account_id,
            "deactivate_upstream_account_credential",
            serde_json::json!({"credentialId": credential_id}),
        )
        .await?;
    }
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit credential deactivation", error))?;
    Ok(deactivated)
}

async fn insert(
    tx: &mut Transaction<'_, Postgres>,
    command: &SaveAdminUpstreamAccountCommand,
) -> DomainResult<i64> {
    if command.expected_version.is_some() {
        return Err(DomainError::new(
            "expectedVersion must be omitted when creating an upstream account",
        ));
    }
    let supplier_code = validate_supplier_bindings(tx, command, true).await?;
    let account_id = next_cloud_runtime_id("upstream account")?;
    sqlx::query(
        r#"
        INSERT INTO ai_upstream_account (
            id, uuid, tenant_id, organization_id, data_scope, status,
            created_at, updated_at, version, metadata,
            supplier_id, supplier_code, preferred_endpoint_id,
            default_base_url, protocols,
            account_code, account_name, account_type, auth_method_code,
            external_account_id, environment, region_code,
            quota_limit, upstream_balance_currency, contract_cost_multiplier,
            rpm_limit, timeout_ms, billing_mode, billing_enabled, mock_enabled
        ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7::timestamptz, $7::timestamptz, 0, '{}'::jsonb,
            $8, $9, $10,
            $11, $12::jsonb,
            $13, $14, $15, $16,
            $17, $18, $19,
            $20::numeric, $21, $22::numeric,
            $23, $24, $25, $26, $27
        )
        "#,
    )
    .bind(account_id)
    .bind(&command.uuid)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(DEFAULT_DATA_SCOPE)
    .bind(command.status)
    .bind(&command.requested_at)
    .bind(command.supplier_id)
    .bind(&supplier_code)
    .bind(command.preferred_endpoint_id)
    .bind(command.default_base_url.as_deref().map(str::trim))
    .bind(protocols_json(command))
    .bind(command.account_code.trim())
    .bind(command.account_name.trim())
    .bind(command.account_type.trim())
    .bind(command.auth_method_code.trim())
    .bind(command.external_account_id.as_deref().map(str::trim))
    .bind(command.environment)
    .bind(command.region_code.as_deref().map(str::trim))
    .bind(command.quota_limit.as_deref())
    .bind(command.upstream_balance_currency.as_deref().map(str::trim))
    .bind(command.contract_cost_multiplier.trim())
    .bind(command.rpm_limit)
    .bind(command.timeout_ms)
    .bind(normalize_billing_mode(&command.billing_mode))
    .bind(command.subject.organization_id == 0 && command.billing_enabled.unwrap_or(true))
    .bind(command.mock_enabled.unwrap_or(false))
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to create upstream account", error))?;
    sqlx::query(
        r#"
        INSERT INTO ai_upstream_account_health_state (
            id, tenant_id, organization_id, created_at, updated_at,
            account_id, health_status, consecutive_error_count
        ) VALUES ($1, $2, $3, $4::timestamptz, $4::timestamptz, $1, 0, 0)
        "#,
    )
    .bind(account_id)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(&command.requested_at)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to initialize upstream account health", error))?;
    Ok(account_id)
}

async fn update(
    tx: &mut Transaction<'_, Postgres>,
    account_id: i64,
    command: &SaveAdminUpstreamAccountCommand,
) -> DomainResult<i64> {
    let expected_version = command.expected_version.ok_or_else(|| {
        DomainError::new("expectedVersion is required when updating an upstream account")
    })?;
    let existing = sqlx::query(
        r#"
        SELECT account_code, supplier_id, auth_method_code, preferred_endpoint_id, version
        FROM ai_upstream_account
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND deleted_at IS NULL
        FOR UPDATE
        "#,
    )
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(account_id)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|error| store_error("failed to lock upstream account for update", error))?
    .ok_or_else(|| not_found("upstream account"))?;
    let current_version: i64 = column(
        &existing,
        "version",
        "failed to map upstream account version",
    )?;
    if current_version != expected_version {
        return Err(conflict(format!(
            "upstream account version mismatch: expected {expected_version}, current {current_version}"
        )));
    }
    let current_code: String = column(
        &existing,
        "account_code",
        "failed to map upstream account code",
    )?;
    if current_code != command.account_code.trim() {
        return Err(conflict(
            "accountCode is immutable after an upstream account is created",
        ));
    }
    let current_supplier_id: i64 = column(
        &existing,
        "supplier_id",
        "failed to map upstream account supplier",
    )?;
    let current_auth_method: String = column(
        &existing,
        "auth_method_code",
        "failed to map upstream account auth method",
    )?;
    let current_preferred_endpoint_id: Option<i64> = column(
        &existing,
        "preferred_endpoint_id",
        "failed to map upstream account preferred endpoint",
    )?;
    let supplier_changed = current_supplier_id != command.supplier_id;
    // 供应商变更且首选端点未被显式重绑（缺省保持）时，保留值属于旧供应商，清空以免产生跨供应商悬空引用。
    let preferred_endpoint_id =
        if supplier_changed && command.preferred_endpoint_id == current_preferred_endpoint_id {
            None
        } else {
            command.preferred_endpoint_id
        };
    // 首选端点只在本次请求实际变更时按「活动端点」校验；缺省保持的既有引用（可能已停用/删除）不阻塞无关字段的编辑。
    let preferred_endpoint_changed = current_preferred_endpoint_id != preferred_endpoint_id;
    let routing_target_changed = supplier_changed
        || current_auth_method != command.auth_method_code.trim()
        || preferred_endpoint_changed;
    if supplier_changed || current_auth_method != command.auth_method_code.trim() {
        let credential_count = sqlx::query_scalar::<_, i64>(
            r#"
            SELECT COUNT(*)
            FROM ai_upstream_account_credential
            WHERE tenant_id = $1 AND organization_id = $2
              AND account_id = $3 AND deleted_at IS NULL
            "#,
        )
        .bind(command.subject.tenant_id)
        .bind(command.subject.organization_id)
        .bind(account_id)
        .fetch_one(&mut **tx)
        .await
        .map_err(|error| store_error("failed to inspect account credentials", error))?;
        if credential_count > 0 {
            return Err(conflict(
                "supplier or authMethodCode cannot change after credential history exists; create a new account instead",
            ));
        }
    }
    let supplier_code = validate_supplier_bindings(tx, command, preferred_endpoint_changed).await?;
    let result = sqlx::query(
        r#"
        UPDATE ai_upstream_account
        SET supplier_id = $1,
            supplier_code = $2,
            preferred_endpoint_id = $3,
            default_base_url = $4,
            protocols = $5::jsonb,
            account_name = $6,
            account_type = $7,
            auth_method_code = $8,
            external_account_id = $9,
            environment = $10,
            region_code = $11,
            quota_limit = $12::numeric,
            upstream_balance_currency = $13,
            contract_cost_multiplier = $14::numeric,
            rpm_limit = $15,
            timeout_ms = $16,
            status = $17,
            billing_mode = $18,
            version = version + 1,
            updated_at = $19::timestamptz,
            mock_enabled = COALESCE($24, mock_enabled),
            billing_enabled = COALESCE($25, billing_enabled)
        WHERE tenant_id = $20 AND organization_id = $21
          AND id = $22 AND version = $23 AND deleted_at IS NULL
        "#,
    )
    .bind(command.supplier_id)
    .bind(supplier_code)
    .bind(preferred_endpoint_id)
    .bind(command.default_base_url.as_deref().map(str::trim))
    .bind(protocols_json(command))
    .bind(command.account_name.trim())
    .bind(command.account_type.trim())
    .bind(command.auth_method_code.trim())
    .bind(command.external_account_id.as_deref().map(str::trim))
    .bind(command.environment)
    .bind(command.region_code.as_deref().map(str::trim))
    .bind(command.quota_limit.as_deref())
    .bind(command.upstream_balance_currency.as_deref().map(str::trim))
    .bind(command.contract_cost_multiplier.trim())
    .bind(command.rpm_limit)
    .bind(command.timeout_ms)
    .bind(command.status)
    .bind(normalize_billing_mode(&command.billing_mode))
    .bind(&command.requested_at)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(account_id)
    .bind(expected_version)
    .bind(command.mock_enabled)
    .bind(
        command
            .billing_enabled
            .map(|enabled| enabled && command.subject.organization_id == 0),
    )
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to update upstream account", error))?;
    if result.rows_affected() != 1 {
        return Err(conflict("upstream account version changed during update"));
    }
    if routing_target_changed {
        reset_account_health(tx, &command.subject, account_id, &command.requested_at).await?;
    }
    Ok(account_id)
}

async fn reset_account_health(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_id: i64,
    requested_at: &str,
) -> DomainResult<()> {
    sqlx::query(
        r#"
        INSERT INTO ai_upstream_account_health_state (
            id, tenant_id, organization_id, created_at, updated_at,
            account_id, health_status, consecutive_error_count
        ) VALUES ($1, $2, $3, $4::timestamptz, $4::timestamptz, $1, 0, 0)
        ON CONFLICT (tenant_id, organization_id, account_id)
        DO UPDATE SET
            health_status = 0,
            last_latency_ms = NULL,
            consecutive_error_count = 0,
            last_verified_at = NULL,
            last_used_at = NULL,
            last_success_at = NULL,
            last_failure_at = NULL,
            updated_at = EXCLUDED.updated_at
        "#,
    )
    .bind(account_id)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(requested_at)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to reset upstream account health", error))?;
    Ok(())
}

async fn validate_supplier_bindings(
    tx: &mut Transaction<'_, Postgres>,
    command: &SaveAdminUpstreamAccountCommand,
    validate_preferred_endpoint: bool,
) -> DomainResult<String> {
    let supplier_code = sqlx::query_scalar::<_, String>(
        r#"
        SELECT supplier_code
        FROM ai_upstream_supplier
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND status = 1 AND deleted_at IS NULL
        "#,
    )
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(command.supplier_id)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|error| store_error("failed to resolve upstream account supplier", error))?
    .ok_or_else(|| not_found("active upstream supplier"))?;
    let auth_exists = sqlx::query_scalar::<_, bool>(
        r#"
        SELECT EXISTS (
            SELECT 1
            FROM ai_upstream_supplier_auth_method
            WHERE tenant_id = $1 AND organization_id = $2
              AND supplier_id = $3 AND auth_method_code = $4
              AND status = 1 AND deleted_at IS NULL
        )
        "#,
    )
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(command.supplier_id)
    .bind(command.auth_method_code.trim())
    .fetch_one(&mut **tx)
    .await
    .map_err(|error| store_error("failed to validate upstream auth method", error))?;
    if !auth_exists {
        return Err(not_found("active upstream supplier auth method"));
    }
    if validate_preferred_endpoint {
        if let Some(endpoint_id) = command.preferred_endpoint_id {
            let endpoint_exists = sqlx::query_scalar::<_, bool>(
                r#"
                SELECT EXISTS (
                    SELECT 1
                    FROM ai_upstream_supplier_endpoint
                    WHERE tenant_id = $1 AND organization_id = $2
                      AND supplier_id = $3 AND id = $4
                      AND status = 1 AND deleted_at IS NULL
                )
                "#,
            )
            .bind(command.subject.tenant_id)
            .bind(command.subject.organization_id)
            .bind(command.supplier_id)
            .bind(endpoint_id)
            .fetch_one(&mut **tx)
            .await
            .map_err(|error| {
                store_error("failed to validate preferred upstream endpoint", error)
            })?;
            if !endpoint_exists {
                return Err(not_found("active preferred upstream endpoint"));
            }
        }
    }
    Ok(supplier_code)
}

pub(super) async fn lock_account_version(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_id: i64,
    expected_version: i64,
) -> DomainResult<()> {
    let version = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT version
        FROM ai_upstream_account
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND deleted_at IS NULL
        FOR UPDATE
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|error| store_error("failed to lock upstream account", error))?
    .ok_or_else(|| not_found("upstream account"))?;
    if version != expected_version {
        return Err(conflict(format!(
            "upstream account version mismatch: expected {expected_version}, current {version}"
        )));
    }
    Ok(())
}

pub(super) async fn bump_account_version(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_id: i64,
    expected_version: i64,
    requested_at: &str,
) -> DomainResult<()> {
    let result = sqlx::query(
        r#"
        UPDATE ai_upstream_account
        SET version = version + 1, updated_at = $1::timestamptz
        WHERE tenant_id = $2 AND organization_id = $3
          AND id = $4 AND version = $5 AND deleted_at IS NULL
        "#,
    )
    .bind(requested_at)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .bind(expected_version)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to advance upstream account version", error))?;
    if result.rows_affected() != 1 {
        return Err(conflict(
            "upstream account version changed while replacing nested configuration",
        ));
    }
    Ok(())
}

async fn ensure_account_exists(
    pool: &PgPool,
    subject: &AdminUpstreamSubject,
    account_id: i64,
) -> DomainResult<()> {
    let exists = sqlx::query_scalar::<_, bool>(
        r#"
        SELECT EXISTS (
            SELECT 1 FROM ai_upstream_account
            WHERE tenant_id = $1 AND organization_id = $2
              AND id = $3 AND deleted_at IS NULL
        )
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .fetch_one(pool)
    .await
    .map_err(|error| store_error("failed to verify upstream account", error))?;
    if !exists {
        return Err(not_found("upstream account"));
    }
    Ok(())
}

async fn get_in_transaction(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_id: i64,
) -> DomainResult<Option<AdminUpstreamAccountItem>> {
    let sql = format!(
        r#"
        SELECT {ACCOUNT_COLUMNS}
        FROM ai_upstream_account account
        LEFT JOIN ai_upstream_account_health_state account_health
          ON account_health.tenant_id = account.tenant_id
         AND account_health.organization_id = account.organization_id
         AND account_health.account_id = account.id
        WHERE account.tenant_id = $1 AND account.organization_id = $2
          AND account.id = $3 AND account.deleted_at IS NULL
        "#
    );
    let mut item = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(account_id)
        .fetch_optional(&mut **tx)
        .await
        .map_err(|error| store_error("failed to reload upstream account", error))?
        .map(map_account_row)
        .transpose()?;
    if let Some(account) = &mut item {
        if let Some((blacklist, whitelist)) =
            super::model_access::load_scope_model_access_in_tx(tx, subject, "account", account.id)
                .await?
        {
            account.model_blacklist = blacklist;
            account.model_whitelist = whitelist;
        }
        let memberships =
            super::account_group_member::list_for_accounts(&mut **tx, subject, &[account.id])
                .await?;
        apply_account_memberships(account, &memberships);
    }
    Ok(item)
}

/// Loads the current account memberships for a set of accounts in one query.
/// Membership rows are soft-deleted, so the join table keeps at most one row
/// per `(group, account)`; the same rows project both `groupIds` and the full
/// per-membership configuration so list/detail callers never need one members
/// request per group.
fn apply_account_memberships(
    account: &mut AdminUpstreamAccountItem,
    memberships: &std::collections::HashMap<i64, Vec<AdminUpstreamAccountMembershipItem>>,
) {
    let entries = memberships.get(&account.id).cloned().unwrap_or_default();
    account.group_ids = entries
        .iter()
        .map(|membership| membership.account_group_id)
        .collect();
    account.memberships = entries;
}

async fn get_credential_in_transaction(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_id: i64,
    credential_id: i64,
) -> DomainResult<Option<AdminUpstreamAccountCredentialItem>> {
    let sql = format!(
        r#"
        SELECT {CREDENTIAL_COLUMNS}
        FROM ai_upstream_account_credential
        WHERE tenant_id = $1 AND organization_id = $2
          AND account_id = $3 AND id = $4 AND deleted_at IS NULL
        "#
    );
    sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(account_id)
        .bind(credential_id)
        .fetch_optional(&mut **tx)
        .await
        .map_err(|error| store_error("failed to reload upstream account credential", error))?
        .map(map_credential_row)
        .transpose()
}

/// 账号协议覆盖 → JSONB 字符串（结构与供应商一致：[{protocolCode, baseUrl}]）。
fn protocols_json(command: &SaveAdminUpstreamAccountCommand) -> String {
    serde_json::to_string(&command.protocols).unwrap_or_else(|_| "[]".to_owned())
}

fn validate_account_command(command: &SaveAdminUpstreamAccountCommand) -> DomainResult<()> {
    if command.account_code.trim().is_empty() || command.account_name.trim().is_empty() {
        return Err(DomainError::new("accountCode and accountName are required"));
    }
    if command.auth_method_code.trim().is_empty() {
        return Err(DomainError::new("authMethodCode is required"));
    }
    if command.protocols.len() > MAX_ACCOUNT_PROTOCOLS {
        return Err(DomainError::new(format!(
            "protocols must contain at most {MAX_ACCOUNT_PROTOCOLS} items"
        )));
    }
    let mut seen = std::collections::HashSet::new();
    for config in &command.protocols {
        if !seen.insert(config.protocol_code) {
            return Err(DomainError::new(
                "protocols must not contain duplicate protocolCode entries",
            ));
        }
        if config.base_url.trim().is_empty() {
            return Err(DomainError::new("protocols baseUrl must not be blank"));
        }
        validate_upstream_base_url(config.base_url.as_str(), "protocols baseUrl")?;
    }
    if let Some(default_base_url) = command.default_base_url.as_deref() {
        validate_upstream_base_url(default_base_url, "defaultBaseUrl")?;
    }
    if command
        .contract_cost_multiplier
        .trim()
        .parse::<f64>()
        .ok()
        .is_none_or(|value| !value.is_finite() || value <= 0.0)
    {
        return Err(DomainError::new(
            "contractCostMultiplier must be a positive decimal",
        ));
    }
    if command.rpm_limit.is_some_and(|value| value < 0) {
        return Err(DomainError::new("rpmLimit must be non-negative"));
    }
    if command.timeout_ms.is_some_and(|value| value <= 0) {
        return Err(DomainError::new("timeoutMs must be positive"));
    }
    Ok(())
}

fn map_account_row(row: PgRow) -> DomainResult<AdminUpstreamAccountItem> {
    Ok(AdminUpstreamAccountItem {
        id: column(&row, "id", "failed to map upstream account id")?,
        uuid: column(&row, "uuid", "failed to map upstream account uuid")?,
        organization_id: column(
            &row,
            "organization_id",
            "failed to map upstream account organization id",
        )?,
        supplier_id: column(
            &row,
            "supplier_id",
            "failed to map upstream account supplier id",
        )?,
        supplier_code: column(
            &row,
            "supplier_code",
            "failed to map upstream account supplier code",
        )?,
        preferred_endpoint_id: column(
            &row,
            "preferred_endpoint_id",
            "failed to map upstream account preferred endpoint",
        )?,
        default_base_url: column(
            &row,
            "default_base_url",
            "failed to map upstream account default base url",
        )?,
        protocols: parse_protocols(column(
            &row,
            "protocols",
            "failed to map upstream account protocols",
        )?)?,
        account_code: column(&row, "account_code", "failed to map upstream account code")?,
        account_name: column(&row, "account_name", "failed to map upstream account name")?,
        account_type: column(&row, "account_type", "failed to map upstream account type")?,
        auth_method_code: column(
            &row,
            "auth_method_code",
            "failed to map upstream account auth method",
        )?,
        external_account_id: column(
            &row,
            "external_account_id",
            "failed to map upstream external account id",
        )?,
        environment: column(
            &row,
            "environment",
            "failed to map upstream account environment",
        )?,
        region_code: column(&row, "region_code", "failed to map upstream account region")?,
        quota_limit: column(
            &row,
            "quota_limit",
            "failed to map upstream account quota limit",
        )?,
        quota_used: column(
            &row,
            "quota_used",
            "failed to map upstream account quota used",
        )?,
        upstream_balance_amount: column(
            &row,
            "upstream_balance_amount",
            "failed to map upstream account balance",
        )?,
        upstream_balance_currency: column(
            &row,
            "upstream_balance_currency",
            "failed to map upstream account balance currency",
        )?,
        contract_cost_multiplier: column(
            &row,
            "contract_cost_multiplier",
            "failed to map upstream account cost multiplier",
        )?,
        rpm_limit: column(
            &row,
            "rpm_limit",
            "failed to map upstream account RPM limit",
        )?,
        timeout_ms: column(&row, "timeout_ms", "failed to map upstream account timeout")?,
        billing_mode: column(
            &row,
            "billing_mode",
            "failed to map upstream account billing mode",
        )
        .unwrap_or_else(|_| "prepay".to_owned()),
        billing_enabled: column(
            &row,
            "billing_enabled",
            "failed to map upstream account billing enabled flag",
        )
        .unwrap_or(true),
        mock_enabled: column(
            &row,
            "mock_enabled",
            "failed to map upstream account mock flag",
        )?,
        has_active_credential: column(
            &row,
            "has_active_credential",
            "failed to map upstream account active credential flag",
        )?,
        test_passed: column(
            &row,
            "test_passed",
            "failed to map upstream account test passed flag",
        )?,
        last_tested_at: column(
            &row,
            "last_tested_at",
            "failed to map upstream account last tested time",
        )?,
        // Model access rules live in the unified ai_model_access_policy table
        // (scope_type='account'); they are aggregated into these lists by the
        // model access loader after the row is mapped (see list/get/save).
        model_blacklist: Vec::new(),
        model_whitelist: Vec::new(),
        group_ids: Vec::new(),
        memberships: Vec::new(),
        health_status: column(
            &row,
            "health_status",
            "failed to map upstream account health status",
        )?,
        status: column(&row, "status", "failed to map upstream account status")?,
        version: column(&row, "version", "failed to map upstream account version")?,
        updated_at: column(
            &row,
            "updated_at",
            "failed to map upstream account updated time",
        )?,
    })
}

fn map_credential_row(row: PgRow) -> DomainResult<AdminUpstreamAccountCredentialItem> {
    Ok(AdminUpstreamAccountCredentialItem {
        id: column(&row, "id", "failed to map upstream credential id")?,
        auth_method_code: column(
            &row,
            "auth_method_code",
            "failed to map upstream credential auth method",
        )?,
        credential_name: column(
            &row,
            "credential_name",
            "failed to map upstream credential name",
        )?,
        masked_label: column(
            &row,
            "masked_label",
            "failed to map upstream credential masked label",
        )?,
        credential_version: column(
            &row,
            "credential_version",
            "failed to map upstream credential version",
        )?,
        priority: column(
            &row,
            "priority",
            "failed to map upstream credential priority",
        )?,
        is_active: column(
            &row,
            "is_active",
            "failed to map upstream credential active state",
        )?,
        expires_at: column(
            &row,
            "expires_at",
            "failed to map upstream credential expiry",
        )?,
        last_rotated_at: column(
            &row,
            "last_rotated_at",
            "failed to map upstream credential rotation time",
        )?,
        last_verified_at: column(
            &row,
            "last_verified_at",
            "failed to map upstream credential verification time",
        )?,
        last_used_at: column(
            &row,
            "last_used_at",
            "failed to map upstream credential use time",
        )?,
        status: column(&row, "status", "failed to map upstream credential status")?,
    })
}
