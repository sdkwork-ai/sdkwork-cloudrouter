use std::collections::HashSet;

use sqlx::postgres::PgRow;
use sqlx::{PgPool, Postgres, Transaction};

use super::account_group;
use super::shared::{
    column, ensure_bounded_collection, generated_uuid, not_found, record_routing_change,
    store_error, DEFAULT_DATA_SCOPE, MAX_NESTED_ITEMS,
};
use crate::domain::{DomainError, DomainResult};
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;
use crate::ports::{
    AdminUpstreamAccountGroupMemberInput, AdminUpstreamAccountGroupMemberItem,
    AdminUpstreamAccountMembershipInput, AdminUpstreamAccountMembershipItem,
    AdminUpstreamModelListEntry, AdminUpstreamSubject,
};

const MAX_SUPPORTED_MODEL_ENTRIES: usize = 100;
const MAX_SUPPORTED_MODEL_NAMES: usize = 200;

const MEMBER_COLUMNS: &str = r#"
    member.id,
    member.account_id,
    account.account_code,
    account.account_name,
    member.priority,
    member.routing_weight,
    member.enabled,
    member.status,
    COALESCE(member.supported_models::text, '[]') AS supported_models
"#;

pub(super) async fn list(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    account_group_id: i64,
) -> DomainResult<Vec<AdminUpstreamAccountGroupMemberItem>> {
    let sql = format!(
        r#"
        SELECT {MEMBER_COLUMNS}
        FROM ai_upstream_account_group_member member
        JOIN ai_upstream_account account
          ON account.tenant_id = member.tenant_id
         AND account.organization_id = member.organization_id
         AND account.id = member.account_id
         AND account.deleted_at IS NULL
        WHERE member.tenant_id = $1 AND member.organization_id = $2
          AND member.account_group_id = $3 AND member.deleted_at IS NULL
        ORDER BY member.priority ASC, member.routing_weight DESC, member.created_at DESC, member.id DESC
        LIMIT {limit}
        "#,
        limit = MAX_NESTED_ITEMS + 1
    );
    let rows = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(account_group_id)
        .fetch_all(pool)
        .await
        .map_err(|error| store_error("failed to list upstream account group members", error))?;
    if rows.len() > MAX_NESTED_ITEMS {
        return Err(DomainError::new(format!(
            "upstream account group members exceed the bounded maximum of {MAX_NESTED_ITEMS} items"
        )));
    }
    rows.into_iter().map(map_row).collect()
}

/// Loads the active memberships (including per-membership routing settings and
/// supported-model overrides) for a page of accounts in one query, keyed by
/// account id and ordered by account group id. The account read model consumes
/// this so account list/detail responses carry `groupIds` and full memberships
/// without one members request per group.
pub(super) async fn list_for_accounts<'e, E>(
    executor: E,
    subject: &AdminUpstreamSubject,
    account_ids: &[i64],
) -> DomainResult<std::collections::HashMap<i64, Vec<AdminUpstreamAccountMembershipItem>>>
where
    E: sqlx::Executor<'e, Database = Postgres>,
{
    if account_ids.is_empty() {
        return Ok(std::collections::HashMap::new());
    }
    let rows = sqlx::query(
        r#"
        SELECT member.account_id, member.id, member.account_group_id,
               member.priority, member.routing_weight, member.enabled, member.status,
               COALESCE(member.supported_models::text, '[]') AS supported_models
        FROM ai_upstream_account_group_member member
        JOIN ai_upstream_account_group account_group
          ON account_group.tenant_id = member.tenant_id
         AND account_group.organization_id = member.organization_id
         AND account_group.id = member.account_group_id
         AND account_group.deleted_at IS NULL
        WHERE member.tenant_id = $1 AND member.organization_id = $2
          AND member.account_id = ANY($3::bigint[])
          AND member.deleted_at IS NULL
        ORDER BY member.account_id ASC, member.account_group_id ASC
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_ids)
    .fetch_all(executor)
    .await
    .map_err(|error| store_error("failed to load upstream account memberships", error))?;
    let mut memberships =
        std::collections::HashMap::<i64, Vec<AdminUpstreamAccountMembershipItem>>::new();
    for row in rows {
        let account_id = column(
            &row,
            "account_id",
            "failed to map upstream account membership account",
        )?;
        let item = AdminUpstreamAccountMembershipItem {
            id: column(&row, "id", "failed to map upstream account membership id")?,
            account_group_id: column(
                &row,
                "account_group_id",
                "failed to map upstream account membership group",
            )?,
            priority: column(
                &row,
                "priority",
                "failed to map upstream account membership priority",
            )?,
            routing_weight: column(
                &row,
                "routing_weight",
                "failed to map upstream account membership routing weight",
            )?,
            enabled: column(
                &row,
                "enabled",
                "failed to map upstream account membership enabled state",
            )?,
            status: column(
                &row,
                "status",
                "failed to map upstream account membership status",
            )?,
            supported_models: parse_supported_models(column(
                &row,
                "supported_models",
                "failed to map upstream account membership supported models",
            )?)?,
        };
        memberships.entry(account_id).or_default().push(item);
    }
    Ok(memberships)
}

pub(super) async fn replace(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    account_group_id: i64,
    expected_version: i64,
    items: Vec<AdminUpstreamAccountGroupMemberInput>,
    requested_at: String,
) -> DomainResult<Vec<AdminUpstreamAccountGroupMemberItem>> {
    validate_inputs(&items)?;
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin account group member replacement", error))?;
    account_group::lock_for_nested(&mut tx, &subject, account_group_id, expected_version).await?;
    let account_ids = items.iter().map(|item| item.account_id).collect::<Vec<_>>();
    ensure_accounts_exist(&mut tx, &subject, &account_ids).await?;

    for item in &items {
        let member_id = next_cloud_runtime_id("upstream account group member")?;
        let supported_models = member_supported_models_json(&item.supported_models);
        sqlx::query(
            r#"
            INSERT INTO ai_upstream_account_group_member (
                id, uuid, tenant_id, organization_id, data_scope, status,
                created_at, updated_at, version, metadata,
                account_group_id, account_id, priority, routing_weight, enabled,
                supported_models
            ) VALUES (
                $1, $2, $3, $4, $5, $6,
                $7::timestamptz, $7::timestamptz, 0, '{}'::jsonb,
                $8, $9, $10, $11, $12, $13::jsonb
            )
            ON CONFLICT (tenant_id, organization_id, account_group_id, account_id)
            DO UPDATE SET
                priority = EXCLUDED.priority,
                routing_weight = EXCLUDED.routing_weight,
                enabled = EXCLUDED.enabled,
                status = EXCLUDED.status,
                supported_models = EXCLUDED.supported_models,
                deleted_at = NULL,
                deleted_by = NULL,
                version = ai_upstream_account_group_member.version + 1,
                updated_at = EXCLUDED.updated_at
            "#,
        )
        .bind(member_id)
        .bind(generated_uuid())
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(DEFAULT_DATA_SCOPE)
        .bind(item.status)
        .bind(&requested_at)
        .bind(account_group_id)
        .bind(item.account_id)
        .bind(item.priority)
        .bind(item.routing_weight)
        .bind(item.enabled)
        .bind(supported_models)
        .execute(&mut *tx)
        .await
        .map_err(|error| store_error("failed to upsert account group member", error))?;
    }

    retire_omitted(
        &mut tx,
        &subject,
        account_group_id,
        &account_ids,
        &requested_at,
    )
    .await?;
    account_group::bump_nested_version(
        &mut tx,
        &subject,
        account_group_id,
        expected_version,
        &requested_at,
    )
    .await?;
    let result = list_in_transaction(&mut tx, &subject, account_group_id).await?;
    record_routing_change(
        &mut tx,
        &subject,
        &requested_at,
        "upstream_account_group",
        account_group_id,
        "replace_upstream_account_group_members",
        serde_json::json!({"memberCount": result.len()}),
    )
    .await?;
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit account group member replacement", error))?;
    Ok(result)
}

async fn ensure_accounts_exist(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_ids: &[i64],
) -> DomainResult<()> {
    if account_ids.is_empty() {
        return Ok(());
    }
    let count = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*)
        FROM ai_upstream_account
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = ANY($3::bigint[]) AND status = 1 AND deleted_at IS NULL
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_ids)
    .fetch_one(&mut **tx)
    .await
    .map_err(|error| store_error("failed to validate account group member accounts", error))?;
    if count != account_ids.len() as i64 {
        return Err(not_found(
            "one or more active upstream accounts selected for the account group",
        ));
    }
    Ok(())
}

async fn retire_omitted(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_group_id: i64,
    account_ids: &[i64],
    requested_at: &str,
) -> DomainResult<()> {
    sqlx::query(
        r#"
        UPDATE ai_upstream_account_group_member
        SET deleted_at = $1::timestamptz,
            deleted_by = $2,
            enabled = FALSE,
            status = 0,
            version = version + 1,
            updated_at = $1::timestamptz
        WHERE tenant_id = $3 AND organization_id = $4
          AND account_group_id = $5 AND deleted_at IS NULL
          AND NOT (account_id = ANY($6::bigint[]))
        "#,
    )
    .bind(requested_at)
    .bind(subject.operator_id)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_group_id)
    .bind(account_ids)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to retire omitted account group members", error))?;
    Ok(())
}

async fn list_in_transaction(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_group_id: i64,
) -> DomainResult<Vec<AdminUpstreamAccountGroupMemberItem>> {
    let sql = format!(
        r#"
        SELECT {MEMBER_COLUMNS}
        FROM ai_upstream_account_group_member member
        JOIN ai_upstream_account account
          ON account.tenant_id = member.tenant_id
         AND account.organization_id = member.organization_id
         AND account.id = member.account_id
         AND account.deleted_at IS NULL
        WHERE member.tenant_id = $1 AND member.organization_id = $2
          AND member.account_group_id = $3 AND member.deleted_at IS NULL
        ORDER BY member.priority ASC, member.routing_weight DESC, member.created_at DESC, member.id DESC
        LIMIT {MAX_NESTED_ITEMS}
        "#
    );
    let rows = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(account_group_id)
        .fetch_all(&mut **tx)
        .await
        .map_err(|error| store_error("failed to reload account group members", error))?;
    rows.into_iter().map(map_row).collect()
}

/// 在调用方事务内将新建账号加入多个分组：逐组锁定分组行、写入隶属关系并
/// 递增分组版本。按 group_id 升序锁定，避免并发创建时的死锁。
pub(super) async fn join_in_transaction(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_id: i64,
    memberships: &[AdminUpstreamAccountMembershipInput],
    requested_at: &str,
) -> DomainResult<()> {
    validate_memberships(memberships)?;
    let mut ordered: Vec<&AdminUpstreamAccountMembershipInput> = memberships.iter().collect();
    ordered.sort_by_key(|membership| membership.group_id);
    for membership in ordered {
        let version = sqlx::query_scalar::<_, i64>(
            r#"
            SELECT version
            FROM ai_upstream_account_group
            WHERE tenant_id = $1 AND organization_id = $2
              AND id = $3 AND deleted_at IS NULL
            FOR UPDATE
            "#,
        )
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(membership.group_id)
        .fetch_optional(&mut **tx)
        .await
        .map_err(|error| store_error("failed to lock upstream account group", error))?
        .ok_or_else(|| not_found("upstream account group"))?;
        let member_id = next_cloud_runtime_id("upstream account group member")?;
        let supported_models = member_supported_models_json(&membership.supported_models);
        sqlx::query(
            r#"
            INSERT INTO ai_upstream_account_group_member (
                id, uuid, tenant_id, organization_id, data_scope, status,
                created_at, updated_at, version, metadata,
                account_group_id, account_id, priority, routing_weight, enabled,
                supported_models
            ) VALUES (
                $1, $2, $3, $4, $5, 1,
                $6::timestamptz, $6::timestamptz, 0, '{}'::jsonb,
                $7, $8, $9, $10, $11, $12::jsonb
            )
            ON CONFLICT (tenant_id, organization_id, account_group_id, account_id)
            DO UPDATE SET
                priority = EXCLUDED.priority,
                routing_weight = EXCLUDED.routing_weight,
                enabled = EXCLUDED.enabled,
                status = EXCLUDED.status,
                supported_models = EXCLUDED.supported_models,
                deleted_at = NULL,
                deleted_by = NULL,
                version = ai_upstream_account_group_member.version + 1,
                updated_at = EXCLUDED.updated_at
            "#,
        )
        .bind(member_id)
        .bind(generated_uuid())
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(DEFAULT_DATA_SCOPE)
        .bind(requested_at)
        .bind(membership.group_id)
        .bind(account_id)
        .bind(membership.priority)
        .bind(membership.routing_weight)
        .bind(membership.enabled)
        .bind(supported_models)
        .execute(&mut **tx)
        .await
        .map_err(|error| store_error("failed to insert account group member", error))?;
        account_group::bump_nested_version(tx, subject, membership.group_id, version, requested_at)
            .await?;
        record_routing_change(
            tx,
            subject,
            requested_at,
            "upstream_account_group",
            membership.group_id,
            "join_upstream_account",
            serde_json::json!({"accountId": account_id}),
        )
        .await?;
    }
    Ok(())
}

/// Reconciles the account's complete group-membership set inside the caller's
/// transaction. Groups that disappear from the set are soft-deleted while
/// retained/new memberships are upserted with their per-group configuration.
/// Every affected group version advances once and a routing-change event is
/// recorded. All referenced groups plus locked existing memberships are locked
/// in ascending group-id order to keep concurrent account edits deadlock-free.
pub(super) async fn replace_for_account_in_transaction(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_id: i64,
    memberships: &[AdminUpstreamAccountMembershipInput],
    requested_at: &str,
) -> DomainResult<()> {
    validate_memberships(memberships)?;
    // Read the current set without a row lock first: group locks must be taken
    // before membership row locks, matching the group-member replace path and
    // avoiding a lock-order deadlock between the two write surfaces.
    let initial_group_ids = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT account_group_id
        FROM ai_upstream_account_group_member
        WHERE tenant_id = $1 AND organization_id = $2
          AND account_id = $3 AND deleted_at IS NULL
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .fetch_all(&mut **tx)
    .await
    .map_err(|error| store_error("failed to lock upstream account memberships", error))?;
    let wanted_group_ids = memberships
        .iter()
        .map(|membership| membership.group_id)
        .collect::<HashSet<_>>();
    let mut affected_group_ids = initial_group_ids;
    affected_group_ids.extend(wanted_group_ids.iter().copied());
    affected_group_ids.sort_unstable();
    affected_group_ids.dedup();
    let mut group_versions = std::collections::HashMap::with_capacity(affected_group_ids.len());
    for group_id in affected_group_ids {
        let version = sqlx::query_scalar::<_, i64>(
            r#"
            SELECT version
            FROM ai_upstream_account_group
            WHERE tenant_id = $1 AND organization_id = $2
              AND id = $3 AND deleted_at IS NULL
            FOR UPDATE
            "#,
        )
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(group_id)
        .fetch_optional(&mut **tx)
        .await
        .map_err(|error| store_error("failed to lock upstream account group", error))?
        .ok_or_else(|| not_found("upstream account group"))?;
        group_versions.insert(group_id, version);
    }

    let existing_group_ids = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT account_group_id
        FROM ai_upstream_account_group_member
        WHERE tenant_id = $1 AND organization_id = $2
          AND account_id = $3 AND deleted_at IS NULL
        FOR UPDATE
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_id)
    .fetch_all(&mut **tx)
    .await
    .map_err(|error| store_error("failed to lock upstream account memberships", error))?;

    let mut ordered: Vec<&AdminUpstreamAccountMembershipInput> = memberships.iter().collect();
    ordered.sort_by_key(|membership| membership.group_id);
    for membership in ordered {
        let member_id = next_cloud_runtime_id("upstream account group member")?;
        let supported_models = member_supported_models_json(&membership.supported_models);
        sqlx::query(
            r#"
            INSERT INTO ai_upstream_account_group_member (
                id, uuid, tenant_id, organization_id, data_scope, status,
                created_at, updated_at, version, metadata,
                account_group_id, account_id, priority, routing_weight, enabled,
                supported_models
            ) VALUES (
                $1, $2, $3, $4, $5, 1,
                $6::timestamptz, $6::timestamptz, 0, '{}'::jsonb,
                $7, $8, $9, $10, $11, $12::jsonb
            )
            ON CONFLICT (tenant_id, organization_id, account_group_id, account_id)
            DO UPDATE SET
                priority = EXCLUDED.priority,
                routing_weight = EXCLUDED.routing_weight,
                enabled = EXCLUDED.enabled,
                status = EXCLUDED.status,
                supported_models = EXCLUDED.supported_models,
                deleted_at = NULL,
                deleted_by = NULL,
                version = ai_upstream_account_group_member.version + 1,
                updated_at = EXCLUDED.updated_at
            "#,
        )
        .bind(member_id)
        .bind(generated_uuid())
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(DEFAULT_DATA_SCOPE)
        .bind(requested_at)
        .bind(membership.group_id)
        .bind(account_id)
        .bind(membership.priority)
        .bind(membership.routing_weight)
        .bind(membership.enabled)
        .bind(supported_models)
        .execute(&mut **tx)
        .await
        .map_err(|error| store_error("failed to save account group membership", error))?;
        account_group::bump_nested_version(
            tx,
            subject,
            membership.group_id,
            group_versions[&membership.group_id],
            requested_at,
        )
        .await?;
        record_routing_change(
            tx,
            subject,
            requested_at,
            "upstream_account_group",
            membership.group_id,
            "set_upstream_account_memberships",
            serde_json::json!({"accountId": account_id}),
        )
        .await?;
    }

    for group_id in existing_group_ids {
        if wanted_group_ids.contains(&group_id) {
            continue;
        }
        sqlx::query(
            r#"
            UPDATE ai_upstream_account_group_member
            SET deleted_at = $1::timestamptz,
                deleted_by = $2,
                enabled = FALSE,
                status = 0,
                version = version + 1,
                updated_at = $1::timestamptz
            WHERE tenant_id = $3 AND organization_id = $4
              AND account_group_id = $5 AND account_id = $6
              AND deleted_at IS NULL
            "#,
        )
        .bind(requested_at)
        .bind(subject.operator_id)
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(group_id)
        .bind(account_id)
        .execute(&mut **tx)
        .await
        .map_err(|error| store_error("failed to remove account group membership", error))?;
        account_group::bump_nested_version(
            tx,
            subject,
            group_id,
            group_versions[&group_id],
            requested_at,
        )
        .await?;
        record_routing_change(
            tx,
            subject,
            requested_at,
            "upstream_account_group",
            group_id,
            "remove_upstream_account_memberships",
            serde_json::json!({"accountId": account_id}),
        )
        .await?;
    }
    Ok(())
}

fn validate_memberships(memberships: &[AdminUpstreamAccountMembershipInput]) -> DomainResult<()> {
    ensure_bounded_collection(memberships, "memberships")?;
    let mut group_ids = HashSet::with_capacity(memberships.len());
    for membership in memberships {
        if membership.group_id <= 0 || !group_ids.insert(membership.group_id) {
            return Err(DomainError::new(
                "groupId must be positive and unique within memberships",
            ));
        }
        if membership.priority < 0 || membership.routing_weight < 0 {
            return Err(DomainError::new(
                "membership priority and routingWeight must be non-negative",
            ));
        }
        validate_supported_models(&membership.supported_models)?;
    }
    Ok(())
}

fn validate_supported_models(entries: &[AdminUpstreamModelListEntry]) -> DomainResult<()> {
    if entries.len() > MAX_SUPPORTED_MODEL_ENTRIES {
        return Err(DomainError::new(
            "member supportedModels exceeds the bounded maximum entry count",
        ));
    }
    for entry in entries {
        if entry.vendor_code.trim().is_empty() {
            return Err(DomainError::new(
                "member supportedModels vendorCode must not be blank",
            ));
        }
        if entry.models.len() > MAX_SUPPORTED_MODEL_NAMES {
            return Err(DomainError::new(
                "member supportedModels entry exceeds the bounded maximum model count",
            ));
        }
    }
    Ok(())
}

fn validate_inputs(items: &[AdminUpstreamAccountGroupMemberInput]) -> DomainResult<()> {
    ensure_bounded_collection(items, "members")?;
    let mut account_ids = HashSet::with_capacity(items.len());
    for item in items {
        if item.account_id <= 0 || !account_ids.insert(item.account_id) {
            return Err(DomainError::new(
                "accountId must be positive and unique within an account group",
            ));
        }
        if item.priority < 0 || item.routing_weight < 0 {
            return Err(DomainError::new(
                "member priority and routingWeight must be non-negative",
            ));
        }
        validate_supported_models(&item.supported_models)?;
    }
    Ok(())
}

fn member_supported_models_json(entries: &[crate::ports::AdminUpstreamModelListEntry]) -> String {
    let canonical = super::model_access::canonical_entries(entries);
    let payload = canonical
        .into_iter()
        .map(|(vendor_code, models)| {
            serde_json::json!({"vendorCode": vendor_code, "models": models})
        })
        .collect::<Vec<_>>();
    serde_json::to_string(&payload).unwrap_or_else(|_| "[]".to_owned())
}

fn parse_supported_models(
    value: String,
) -> DomainResult<Vec<crate::ports::AdminUpstreamModelListEntry>> {
    let parsed = serde_json::from_str::<Vec<crate::domain::SupportedModelEntry>>(&value).map_err(
        |error| {
            DomainError::new(format!(
                "failed to parse account group member supported models: {error}"
            ))
        },
    )?;
    Ok(super::model_access::canonical_entries(
        &parsed
            .into_iter()
            .map(|entry| crate::ports::AdminUpstreamModelListEntry {
                vendor_code: entry.vendor_code,
                models: entry.models,
            })
            .collect::<Vec<_>>(),
    )
    .into_iter()
    .map(
        |(vendor_code, models)| crate::ports::AdminUpstreamModelListEntry {
            vendor_code,
            models,
        },
    )
    .collect())
}

fn map_row(row: PgRow) -> DomainResult<AdminUpstreamAccountGroupMemberItem> {
    Ok(AdminUpstreamAccountGroupMemberItem {
        id: column(&row, "id", "failed to map account group member id")?,
        account_id: column(
            &row,
            "account_id",
            "failed to map account group member account id",
        )?,
        account_code: column(
            &row,
            "account_code",
            "failed to map account group member account code",
        )?,
        account_name: column(
            &row,
            "account_name",
            "failed to map account group member account name",
        )?,
        priority: column(
            &row,
            "priority",
            "failed to map account group member priority",
        )?,
        routing_weight: column(
            &row,
            "routing_weight",
            "failed to map account group member routing weight",
        )?,
        enabled: column(
            &row,
            "enabled",
            "failed to map account group member enabled state",
        )?,
        status: column(&row, "status", "failed to map account group member status")?,
        supported_models: parse_supported_models(column(
            &row,
            "supported_models",
            "failed to map account group member supported models",
        )?)?,
    })
}
