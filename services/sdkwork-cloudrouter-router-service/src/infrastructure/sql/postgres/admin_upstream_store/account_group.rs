use sqlx::postgres::PgRow;
use sqlx::{PgPool, Postgres, Transaction};

use super::shared::{
    column, conflict, not_found, record_routing_change, search_pattern, store_error,
    DEFAULT_DATA_SCOPE,
};
use crate::domain::{DomainError, DomainResult};
use crate::infrastructure::sql::account_rate_card::{
    ensure_account_group_rate_card, retire_account_group_rate_cards,
};
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;
use crate::ports::{
    AdminUpstreamAccountGroupItem, AdminUpstreamListQuery, AdminUpstreamModelListEntry,
    AdminUpstreamPage, AdminUpstreamSubject, GroupBillingScheduleColumns,
    SaveAdminUpstreamAccountGroupCommand,
};

const GROUP_COLUMNS: &str = r#"
    id, uuid, group_code, group_name, group_name_i18n::text AS group_name_i18n,
    description, group_type,
    routing_strategy, fallback_mode, priority,
    sale_multiplier::text AS sale_multiplier,
    environment,
    supported_vendors::text AS supported_vendors,
    supported_models::text AS supported_models,
    modalities::text AS modalities, tags::text AS tags,
    COALESCE(metadata->'billingPolicy', 'null'::jsonb)::text AS billing_policy,
    billing_time_zone,
    billing_peak_windows::text AS billing_peak_windows,
    billing_holiday_dates::text AS billing_holiday_dates,
    status, is_default, version,
    TO_CHAR(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS updated_at
"#;

pub(super) async fn list(
    pool: &PgPool,
    query: AdminUpstreamListQuery,
) -> DomainResult<AdminUpstreamPage<AdminUpstreamAccountGroupItem>> {
    let pattern = search_pattern(query.q.as_deref());
    let total = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*)
        FROM ai_upstream_account_group
        WHERE tenant_id = $1 AND organization_id = $2
          AND deleted_at IS NULL
          AND (
                $3::text IS NULL
                OR group_code ILIKE $3 ESCAPE '\'
                OR group_name ILIKE $3 ESCAPE '\'
                OR tags::text ILIKE $3 ESCAPE '\'
          )
        "#,
    )
    .bind(query.subject.tenant_id)
    .bind(query.subject.organization_id)
    .bind(pattern.as_deref())
    .fetch_one(pool)
    .await
    .map_err(|error| store_error("failed to count upstream account groups", error))?;
    let sql = format!(
        r#"
        SELECT {GROUP_COLUMNS}
        FROM ai_upstream_account_group
        WHERE tenant_id = $1 AND organization_id = $2
          AND deleted_at IS NULL
          AND (
                $3::text IS NULL
                OR group_code ILIKE $3 ESCAPE '\'
                OR group_name ILIKE $3 ESCAPE '\'
                OR tags::text ILIKE $3 ESCAPE '\'
          )
        ORDER BY priority ASC, created_at DESC, id DESC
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
        .map_err(|error| store_error("failed to list upstream account groups", error))?;
    let mut items = rows
        .into_iter()
        .map(map_row)
        .collect::<DomainResult<Vec<_>>>()?;
    let scope_ids: Vec<i64> = items.iter().map(|group| group.id).collect();
    // One batched query for every page row instead of a per-row round trip.
    let access_map = super::model_access::load_scope_model_access_batch(
        pool,
        &query.subject,
        "account_group",
        &scope_ids,
    )
    .await?;
    // Member counts for the whole page in one grouped query instead of a per-group
    // member round trip, so every sidebar count is available as soon as the page
    // loads. The predicate mirrors `account_group_member::list`, so a count never
    // disagrees with the member list the user then opens.
    let member_counts = load_member_counts(pool, &query.subject, &scope_ids).await?;
    for group in &mut items {
        if let Some((blacklist, whitelist)) = access_map.get(&group.id) {
            group.model_blacklist = blacklist.clone();
            group.model_whitelist = whitelist.clone();
        }
        group.member_count = member_counts.get(&group.id).copied().unwrap_or(0);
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
        SELECT group_code
        FROM ai_upstream_account_group
        WHERE tenant_id = $1 AND organization_id = $2
        ORDER BY group_code
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to list upstream account group codes", error))
}

pub(super) async fn get(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    account_group_id: i64,
) -> DomainResult<Option<AdminUpstreamAccountGroupItem>> {
    let sql = format!(
        r#"
        SELECT {GROUP_COLUMNS}
        FROM ai_upstream_account_group
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND deleted_at IS NULL
        "#
    );
    let mut item = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(account_group_id)
        .fetch_optional(pool)
        .await
        .map_err(|error| store_error("failed to retrieve upstream account group", error))?
        .map(map_row)
        .transpose()?;
    if let Some(group) = item.as_mut() {
        group.member_count = load_member_count(pool, &subject, account_group_id).await?;
        if let Some((blacklist, whitelist)) = super::model_access::load_scope_model_access(
            pool,
            &subject,
            "account_group",
            account_group_id,
        )
        .await?
        {
            group.model_blacklist = blacklist;
            group.model_whitelist = whitelist;
        }
    }
    Ok(item)
}

/// Counts the page's group members in one grouped query.
///
/// Joins the live account rows exactly like `account_group_member::list`, so a
/// group whose member row points at a deleted account reports the same number the
/// member list shows. Groups without members are absent from the result and map
/// to zero at the call site.
async fn load_member_counts(
    pool: &PgPool,
    subject: &AdminUpstreamSubject,
    account_group_ids: &[i64],
) -> DomainResult<std::collections::HashMap<i64, i64>> {
    if account_group_ids.is_empty() {
        return Ok(std::collections::HashMap::new());
    }
    let rows = sqlx::query(
        r#"
        SELECT member.account_group_id, COUNT(*) AS member_count
        FROM ai_upstream_account_group_member member
        JOIN ai_upstream_account account
          ON account.tenant_id = member.tenant_id
         AND account.organization_id = member.organization_id
         AND account.id = member.account_id
         AND account.deleted_at IS NULL
        WHERE member.tenant_id = $1 AND member.organization_id = $2
          AND member.account_group_id = ANY($3)
          AND member.deleted_at IS NULL
        GROUP BY member.account_group_id
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_group_ids)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to count upstream account group members", error))?;
    let mut counts = std::collections::HashMap::with_capacity(rows.len());
    for row in rows {
        counts.insert(
            column(&row, "account_group_id", "failed to map account group id")?,
            column(
                &row,
                "member_count",
                "failed to map account group member count",
            )?,
        );
    }
    Ok(counts)
}

/// Counts one group's members for the single-item read path.
async fn load_member_count(
    pool: &PgPool,
    subject: &AdminUpstreamSubject,
    account_group_id: i64,
) -> DomainResult<i64> {
    sqlx::query_scalar(
        r#"
        SELECT COUNT(*)
        FROM ai_upstream_account_group_member member
        JOIN ai_upstream_account account
          ON account.tenant_id = member.tenant_id
         AND account.organization_id = member.organization_id
         AND account.id = member.account_id
         AND account.deleted_at IS NULL
        WHERE member.tenant_id = $1 AND member.organization_id = $2
          AND member.account_group_id = $3
          AND member.deleted_at IS NULL
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_group_id)
    .fetch_one(pool)
    .await
    .map_err(|error| store_error("failed to count upstream account group members", error))
}

pub(super) async fn save(
    pool: &PgPool,
    command: SaveAdminUpstreamAccountGroupCommand,
) -> DomainResult<AdminUpstreamAccountGroupItem> {
    validate_command(&command)?;
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin account group transaction", error))?;
    let item = save_in_transaction(&mut tx, &command).await?;
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit account group transaction", error))?;
    Ok(item)
}

async fn save_in_transaction(
    tx: &mut Transaction<'_, Postgres>,
    command: &SaveAdminUpstreamAccountGroupCommand,
) -> DomainResult<AdminUpstreamAccountGroupItem> {
    if command.is_default {
        // Promote this group to the single default: clear the flag on every
        // other group in the scope before the insert/update so the partial
        // unique index keeps exactly one default. Versions advance so
        // concurrent optimistic-lock editors observe the change.
        clear_default_flag(
            tx,
            &command.subject,
            command.group_code.trim(),
            command.group_type.trim(),
            &command.requested_at,
        )
        .await?;
    }
    let account_group_id = match command.account_group_id {
        Some(account_group_id) => update(tx, account_group_id, command).await?,
        None => insert(tx, command).await?,
    };
    super::model_access::replace_scope_model_access(
        tx,
        &command.subject,
        &command.requested_at,
        "account_group",
        account_group_id,
        Some(command.group_code.trim()),
        &command.model_blacklist,
        &command.model_whitelist,
    )
    .await?;
    ensure_account_group_rate_card(
        tx,
        command.subject.tenant_id,
        command.subject.organization_id,
        account_group_id,
        "standard",
        &command.requested_at,
    )
    .await?;
    let action = if command.account_group_id.is_some() {
        "update_upstream_account_group"
    } else {
        "create_upstream_account_group"
    };
    record_routing_change(
        tx,
        &command.subject,
        &command.requested_at,
        "upstream_account_group",
        account_group_id,
        action,
        serde_json::json!({"accountGroupCode": command.group_code}),
    )
    .await?;
    get_in_transaction(tx, &command.subject, account_group_id)
        .await?
        .ok_or_else(|| DomainError::new("saved upstream account group could not be reloaded"))
}

/// Persists a backend-computed official-group plan in one transaction.
pub(super) async fn initialize_batch(
    pool: &PgPool,
    commands: Vec<SaveAdminUpstreamAccountGroupCommand>,
) -> DomainResult<Vec<AdminUpstreamAccountGroupItem>> {
    if commands.is_empty() {
        return Ok(Vec::new());
    }
    for command in &commands {
        validate_command(command)?;
        if command.account_group_id.is_some() {
            return Err(DomainError::new(
                "official group initialization only accepts new account groups",
            ));
        }
    }
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin account group initialization", error))?;
    // Serialize concurrent initialization batches per tenant + organization so
    // two callers planning from the same snapshot cannot collide on the
    // scope-wide unique group_code; the later caller re-reads inside the lock.
    let subject = &commands[0].subject;
    sqlx::query(
        r#"
        SELECT pg_advisory_xact_lock(hashtextextended(
            'cloudrouter.upstream.account_group_initialize:' ||
            $1::bigint::text || ':' || $2::bigint::text,
            0))
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to lock account group initialization", error))?;
    let mut created = Vec::new();
    for command in commands {
        let exists = sqlx::query_scalar::<_, i64>(
            r#"
            SELECT 1
            FROM ai_upstream_account_group
            WHERE tenant_id = $1 AND organization_id = $2 AND group_code = $3
            LIMIT 1
            "#,
        )
        .bind(command.subject.tenant_id)
        .bind(command.subject.organization_id)
        .bind(command.group_code.trim())
        .fetch_optional(&mut *tx)
        .await
        .map_err(|error| store_error("failed to inspect account group initialization code", error))?;
        if exists.is_some() {
            continue;
        }
        created.push(save_in_transaction(&mut tx, &command).await?);
    }
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit account group initialization", error))?;
    Ok(created)
}

pub(super) async fn delete(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    account_group_id: i64,
    expected_version: i64,
    requested_at: String,
) -> DomainResult<bool> {
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin account group delete", error))?;
    lock_for_nested(&mut tx, &subject, account_group_id, expected_version).await?;
    let default_flag = sqlx::query_scalar::<_, bool>(
        r#"
        SELECT is_default
        FROM ai_upstream_account_group
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND deleted_at IS NULL
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_group_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|error| {
        store_error(
            "failed to inspect upstream account group default flag",
            error,
        )
    })?;
    if default_flag {
        return Err(conflict(
            "default account group cannot be deleted; set another group as default first",
        ));
    }
    let entitlement_count = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT
            (SELECT COUNT(*) FROM iam_gateway_api_key
             WHERE tenant_id = $1 AND organization_id = $2
               AND account_group_id = $3 AND status = 1 AND deleted_at IS NULL)
          + (SELECT COUNT(*) FROM iam_gateway_api_key_account_group
             WHERE tenant_id = $1 AND organization_id = $2
               AND account_group_id = $3 AND status = 1 AND deleted_at IS NULL)
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_group_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|error| store_error("failed to inspect account group entitlements", error))?;
    if entitlement_count > 0 {
        return Err(conflict(
            "account group cannot be deleted while active API key entitlements reference it",
        ));
    }
    for table in ["ai_upstream_account_group_member", "ai_resource_binding"] {
        let sql = format!(
            r#"
            UPDATE {table}
            SET deleted_at = $1::timestamptz,
                deleted_by = $2,
                status = 0,
                version = version + 1,
                updated_at = $1::timestamptz
            WHERE tenant_id = $3 AND organization_id = $4
              AND account_group_id = $5 AND deleted_at IS NULL
            "#
        );
        sqlx::query(sqlx::AssertSqlSafe(sql))
            .bind(&requested_at)
            .bind(subject.operator_id)
            .bind(subject.tenant_id)
            .bind(subject.organization_id)
            .bind(account_group_id)
            .execute(&mut *tx)
            .await
            .map_err(|error| store_error("failed to retire account group children", error))?;
    }
    let result = sqlx::query(
        r#"
        UPDATE ai_upstream_account_group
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
    .bind(account_group_id)
    .bind(expected_version)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to delete upstream account group", error))?;
    if result.rows_affected() != 1 {
        return Err(conflict(
            "upstream account group version changed during deletion",
        ));
    }
    retire_account_group_rate_cards(
        &mut tx,
        subject.tenant_id,
        subject.organization_id,
        account_group_id,
        &requested_at,
    )
    .await?;
    record_routing_change(
        &mut tx,
        &subject,
        &requested_at,
        "upstream_account_group",
        account_group_id,
        "delete_upstream_account_group",
        serde_json::json!({}),
    )
    .await?;
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit account group delete", error))?;
    Ok(true)
}

pub(super) async fn lock_for_nested(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_group_id: i64,
    expected_version: i64,
) -> DomainResult<()> {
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
    .bind(account_group_id)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|error| store_error("failed to lock upstream account group", error))?
    .ok_or_else(|| not_found("upstream account group"))?;
    if version != expected_version {
        return Err(conflict(format!(
            "upstream account group version mismatch: expected {expected_version}, current {version}"
        )));
    }
    Ok(())
}

pub(super) async fn bump_nested_version(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_group_id: i64,
    expected_version: i64,
    requested_at: &str,
) -> DomainResult<()> {
    let result = sqlx::query(
        r#"
        UPDATE ai_upstream_account_group
        SET version = version + 1, updated_at = $1::timestamptz
        WHERE tenant_id = $2 AND organization_id = $3
          AND id = $4 AND version = $5 AND deleted_at IS NULL
        "#,
    )
    .bind(requested_at)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(account_group_id)
    .bind(expected_version)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to advance account group version", error))?;
    if result.rows_affected() != 1 {
        return Err(conflict(
            "account group version changed while replacing nested configuration",
        ));
    }
    Ok(())
}

async fn insert(
    tx: &mut Transaction<'_, Postgres>,
    command: &SaveAdminUpstreamAccountGroupCommand,
) -> DomainResult<i64> {
    if command.expected_version.is_some() {
        return Err(DomainError::new(
            "expectedVersion must be omitted when creating an account group",
        ));
    }
    let account_group_id = next_cloud_runtime_id("upstream account group")?;
    sqlx::query(
        r#"
        INSERT INTO ai_upstream_account_group (
            id, uuid, tenant_id, organization_id, data_scope, status,
            created_at, updated_at, version, metadata,
            group_code, group_name, description, group_type,
            routing_strategy, fallback_mode, priority,
            sale_multiplier, environment,
            supported_vendors, supported_models, modalities, tags, is_default
            , billing_time_zone, billing_peak_windows, billing_holiday_dates
        ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7::timestamptz, $7::timestamptz, 0,
            CASE WHEN $22::jsonb IS NULL THEN '{}'::jsonb
                 ELSE jsonb_build_object('billingPolicy', $22::jsonb) END,
            $8, $9, $10, $11,
            $12, $13, $14,
            $15::numeric, $16,
            $17::jsonb, $18::jsonb, $19::jsonb, $20::jsonb, $21
            , $23, $24::jsonb, $25::jsonb
        )
        "#,
    )
    .bind(account_group_id)
    .bind(&command.uuid)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(DEFAULT_DATA_SCOPE)
    .bind(command.status)
    .bind(&command.requested_at)
    .bind(command.group_code.trim())
    .bind(command.group_name.trim())
    .bind(command.description.as_deref().map(str::trim))
    .bind(command.group_type.trim())
    .bind(command.routing_strategy.trim())
    .bind(command.fallback_mode.trim())
    .bind(command.priority)
    .bind(command.sale_multiplier.trim())
    .bind(command.environment)
    .bind(supported_vendors_json(&command.supported_vendors))
    .bind(model_list_json(&command.supported_models))
    .bind(modalities_json(&command.modalities))
    .bind(tags_json(&command.tags))
    .bind(command.is_default)
    .bind(
        command
            .billing_policy
            .as_ref()
            .map(serde_json::Value::to_string),
    )
    .bind(&command.billing_schedule.time_zone)
    .bind(&command.billing_schedule.peak_windows)
    .bind(&command.billing_schedule.holiday_dates)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to create upstream account group", error))?;
    Ok(account_group_id)
}

async fn update(
    tx: &mut Transaction<'_, Postgres>,
    account_group_id: i64,
    command: &SaveAdminUpstreamAccountGroupCommand,
) -> DomainResult<i64> {
    let expected_version = command.expected_version.ok_or_else(|| {
        DomainError::new("expectedVersion is required when updating an account group")
    })?;
    let existing = sqlx::query(
        r#"
        SELECT group_code, version
        FROM ai_upstream_account_group
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND deleted_at IS NULL
        FOR UPDATE
        "#,
    )
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(account_group_id)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|error| store_error("failed to lock upstream account group for update", error))?
    .ok_or_else(|| not_found("upstream account group"))?;
    let current_version: i64 = column(
        &existing,
        "version",
        "failed to map upstream account group version",
    )?;
    if current_version != expected_version {
        return Err(conflict(format!(
            "upstream account group version mismatch: expected {expected_version}, current {current_version}"
        )));
    }
    let current_code: String = column(
        &existing,
        "group_code",
        "failed to map upstream account group code",
    )?;
    if current_code != command.group_code.trim() {
        return Err(conflict(
            "groupCode is immutable after an account group is created",
        ));
    }
    let result = sqlx::query(
        r#"
        UPDATE ai_upstream_account_group
        SET group_name = $1,
            description = $2,
            group_type = $3,
            routing_strategy = $4,
            fallback_mode = $5,
            priority = $6,
            sale_multiplier = $7::numeric,
            environment = $8,
            supported_vendors = $9::jsonb,
            supported_models = $10::jsonb,
            modalities = $11::jsonb,
            tags = $12::jsonb,
            status = $13,
            is_default = $14,
            metadata = CASE WHEN $15::jsonb IS NULL
                            THEN metadata - 'billingPolicy'
                            ELSE jsonb_set(COALESCE(metadata, '{}'::jsonb), '{billingPolicy}', $15::jsonb, true)
                       END,
            billing_time_zone = $21,
            billing_peak_windows = $22::jsonb,
            billing_holiday_dates = $23::jsonb,
            version = version + 1,
            updated_at = $16::timestamptz
        WHERE tenant_id = $17 AND organization_id = $18
          AND id = $19 AND version = $20 AND deleted_at IS NULL
        "#,
    )
    .bind(command.group_name.trim())
    .bind(command.description.as_deref().map(str::trim))
    .bind(command.group_type.trim())
    .bind(command.routing_strategy.trim())
    .bind(command.fallback_mode.trim())
    .bind(command.priority)
    .bind(command.sale_multiplier.trim())
    .bind(command.environment)
    .bind(supported_vendors_json(&command.supported_vendors))
    .bind(model_list_json(&command.supported_models))
    .bind(modalities_json(&command.modalities))
    .bind(tags_json(&command.tags))
    .bind(command.status)
    .bind(command.is_default)
    .bind(command.billing_policy.as_ref().map(serde_json::Value::to_string))
    .bind(&command.requested_at)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(account_group_id)
    .bind(expected_version)
    .bind(&command.billing_schedule.time_zone)
    .bind(&command.billing_schedule.peak_windows)
    .bind(&command.billing_schedule.holiday_dates)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to update upstream account group", error))?;
    if result.rows_affected() != 1 {
        return Err(conflict(
            "upstream account group version changed during update",
        ));
    }
    Ok(account_group_id)
}

/// Clears the default flag on every account group of the same modality in the
/// scope except the one being promoted, so exactly one default group remains
/// per `(tenant, organization, group_type)`. Other modalities keep their own
/// default. Versions advance on affected rows so stale If-Match editors observe
/// the change through the optimistic lock instead of reverting it.
async fn clear_default_flag(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    exclude_group_code: &str,
    group_type: &str,
    requested_at: &str,
) -> DomainResult<()> {
    sqlx::query(
        r#"
        UPDATE ai_upstream_account_group
        SET is_default = FALSE,
            version = version + 1,
            updated_at = $1::timestamptz
        WHERE tenant_id = $2 AND organization_id = $3
          AND is_default
          AND group_type = $4
          AND group_code <> $5
          AND deleted_at IS NULL
        "#,
    )
    .bind(requested_at)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(group_type)
    .bind(exclude_group_code)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to clear previous default account group", error))?;
    Ok(())
}

async fn get_in_transaction(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    account_group_id: i64,
) -> DomainResult<Option<AdminUpstreamAccountGroupItem>> {
    let sql = format!(
        r#"
        SELECT {GROUP_COLUMNS}
        FROM ai_upstream_account_group
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND deleted_at IS NULL
        "#
    );
    let mut item = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(account_group_id)
        .fetch_optional(&mut **tx)
        .await
        .map_err(|error| store_error("failed to reload upstream account group", error))?
        .map(map_row)
        .transpose()?;
    if let Some(group) = item.as_mut() {
        if let Some((blacklist, whitelist)) = super::model_access::load_scope_model_access_in_tx(
            tx,
            subject,
            "account_group",
            account_group_id,
        )
        .await?
        {
            group.model_blacklist = blacklist;
            group.model_whitelist = whitelist;
        }
    }
    Ok(item)
}

fn validate_command(command: &SaveAdminUpstreamAccountGroupCommand) -> DomainResult<()> {
    if command.group_code.trim().is_empty() || command.group_name.trim().is_empty() {
        return Err(DomainError::new("groupCode and groupName are required"));
    }
    if !matches!(
        command.group_type.as_str(),
        "mixed" | "llm" | "image" | "video" | "audio" | "music" | "other"
    ) {
        return Err(DomainError::new(
            "groupType must be one of mixed, llm, image, video, audio, music, other",
        ));
    }
    if !matches!(
        command.routing_strategy.as_str(),
        "weighted" | "round_robin" | "least_latency" | "least_cost" | "quality_first" | "failover"
    ) {
        return Err(DomainError::new("routingStrategy is not supported"));
    }
    if !matches!(
        command.fallback_mode.as_str(),
        "none" | "sequential" | "same_supplier" | "cross_supplier"
    ) {
        return Err(DomainError::new("fallbackMode is not supported"));
    }
    if command.priority < 0 {
        return Err(DomainError::new("group priority must be non-negative"));
    }
    if command
        .sale_multiplier
        .trim()
        .parse::<f64>()
        .ok()
        .is_none_or(|number| !number.is_finite() || number <= 0.0)
    {
        return Err(DomainError::new(
            "saleMultiplier must be a positive decimal".to_owned(),
        ));
    }
    Ok(())
}

fn map_row(row: PgRow) -> DomainResult<AdminUpstreamAccountGroupItem> {
    Ok(AdminUpstreamAccountGroupItem {
        id: column(&row, "id", "failed to map upstream account group id")?,
        uuid: column(&row, "uuid", "failed to map upstream account group uuid")?,
        group_code: column(
            &row,
            "group_code",
            "failed to map upstream account group code",
        )?,
        group_name: column(
            &row,
            "group_name",
            "failed to map upstream account group name",
        )?,
        group_name_i18n: column(
            &row,
            "group_name_i18n",
            "failed to map upstream account group localized name",
        )?,
        description: column(
            &row,
            "description",
            "failed to map upstream account group description",
        )?,
        group_type: column(
            &row,
            "group_type",
            "failed to map upstream account group type",
        )?,
        routing_strategy: column(
            &row,
            "routing_strategy",
            "failed to map upstream account group routing strategy",
        )?,
        fallback_mode: column(
            &row,
            "fallback_mode",
            "failed to map upstream account group fallback mode",
        )?,
        priority: column(
            &row,
            "priority",
            "failed to map upstream account group priority",
        )?,
        sale_multiplier: column(
            &row,
            "sale_multiplier",
            "failed to map upstream account group sale multiplier",
        )?,
        environment: column(
            &row,
            "environment",
            "failed to map upstream account group environment",
        )?,
        supported_vendors: parse_supported_vendors(column(
            &row,
            "supported_vendors",
            "failed to map upstream account group supported vendors",
        )?)?,
        supported_models: parse_supported_models(column(
            &row,
            "supported_models",
            "failed to map upstream account group supported models",
        )?)?,
        modalities: parse_modalities(column(
            &row,
            "modalities",
            "failed to map upstream account group modalities",
        )?)?,
        tags: parse_tags(column(
            &row,
            "tags",
            "failed to map upstream account group tags",
        )?)?,
        // Model access rules live in the unified ai_model_access_policy table;
        // they are aggregated into these lists by load_model_access_into after
        // the row is mapped (see get/get_in_transaction/list).
        model_blacklist: Vec::new(),
        model_whitelist: Vec::new(),
        billing_policy: parse_billing_policy(column(
            &row,
            "billing_policy",
            "failed to map upstream account group billing policy",
        )?)?,
        billing_schedule: GroupBillingScheduleColumns {
            time_zone: column(
                &row,
                "billing_time_zone",
                "failed to map upstream account group billing time zone",
            )?,
            peak_windows: column(
                &row,
                "billing_peak_windows",
                "failed to map upstream account group billing peak windows",
            )?,
            holiday_dates: column(
                &row,
                "billing_holiday_dates",
                "failed to map upstream account group billing holiday dates",
            )?,
        },
        // Overwritten by the caller after the batched member aggregation; a group
        // saved or created through this module starts with no members.
        member_count: 0,
        status: column(
            &row,
            "status",
            "failed to map upstream account group status",
        )?,
        is_default: column(
            &row,
            "is_default",
            "failed to map upstream account group default flag",
        )?,
        version: column(
            &row,
            "version",
            "failed to map upstream account group version",
        )?,
        updated_at: column(
            &row,
            "updated_at",
            "failed to map upstream account group updated time",
        )?,
    })
}

fn modalities_json(modalities: &[String]) -> String {
    serde_json::to_string(modalities).unwrap_or_else(|_| "[]".to_owned())
}

fn tags_json(tags: &[String]) -> String {
    serde_json::to_string(tags).unwrap_or_else(|_| "[]".to_owned())
}

fn parse_modalities(value: String) -> DomainResult<Vec<String>> {
    serde_json::from_str(&value).map_err(|error| {
        DomainError::new(format!(
            "failed to parse upstream account group modalities: {error}"
        ))
    })
}

fn parse_tags(value: String) -> DomainResult<Vec<String>> {
    serde_json::from_str(&value).map_err(|error| {
        DomainError::new(format!(
            "failed to parse upstream account group tags: {error}"
        ))
    })
}

/// Serializes the declared vendor set, normalizing case and dropping blanks so
/// the stored scope cannot hold `OpenAI` and `openai` as different vendors.
fn supported_vendors_json(vendors: &[String]) -> String {
    let mut normalized: Vec<String> = Vec::new();
    for vendor in vendors {
        let vendor = vendor.trim().to_ascii_lowercase();
        if vendor.is_empty() || normalized.contains(&vendor) {
            continue;
        }
        normalized.push(vendor);
    }
    serde_json::to_string(&normalized).unwrap_or_else(|_| "[]".to_owned())
}

/// Serializes the per-vendor model lists in the `{vendorCode, models[]}` shape
/// the support scope and the model access policy both read. Vendor codes are
/// lowercase and duplicate rows/model spellings are collapsed case-insensitively
/// so the stored declaration matches the router's case-insensitive matching.
fn model_list_json(entries: &[AdminUpstreamModelListEntry]) -> String {
    let payload = super::model_access::canonical_entries(entries)
        .into_iter()
        .map(|(vendor_code, models)| {
            serde_json::json!({
                "vendorCode": vendor_code,
                "models": models,
            })
        })
        .collect::<Vec<_>>();
    serde_json::to_string(&payload).unwrap_or_else(|_| "[]".to_owned())
}

fn parse_supported_vendors(value: String) -> DomainResult<Vec<String>> {
    serde_json::from_str(&value).map_err(|error| {
        DomainError::new(format!(
            "failed to parse upstream account group supported vendors: {error}"
        ))
    })
}

fn parse_supported_models(value: String) -> DomainResult<Vec<AdminUpstreamModelListEntry>> {
    serde_json::from_str::<Vec<crate::domain::SupportedModelEntry>>(&value)
        .map(|entries| {
            let entries = entries
                .into_iter()
                .map(|entry| AdminUpstreamModelListEntry {
                    vendor_code: entry.vendor_code,
                    models: entry.models,
                })
                .collect::<Vec<_>>();
            super::model_access::canonical_entries(&entries)
                .into_iter()
                .map(|(vendor_code, models)| AdminUpstreamModelListEntry {
                    vendor_code,
                    models,
                })
                .collect()
        })
        .map_err(|error| {
            DomainError::new(format!(
                "failed to parse upstream account group supported models: {error}"
            ))
        })
}

/// 分组峰谷策略存放在 metadata.billingPolicy；`'null'::jsonb` 表示未配置。
fn parse_billing_policy(value: Option<String>) -> DomainResult<Option<serde_json::Value>> {
    let Some(text) = value else {
        return Ok(None);
    };
    let parsed = serde_json::from_str::<serde_json::Value>(&text).map_err(|error| {
        DomainError::new(format!(
            "failed to parse upstream account group billing policy: {error}"
        ))
    })?;
    Ok((!parsed.is_null()).then_some(parsed))
}
