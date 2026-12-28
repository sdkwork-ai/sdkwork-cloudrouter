use sqlx::postgres::PgRow;
use sqlx::{PgPool, Postgres, Transaction};

use super::shared::{
    column, conflict, generated_uuid, not_found, parse_protocols, parse_vendor_codes,
    record_routing_change, search_pattern, store_error, validate_upstream_base_url,
    DEFAULT_DATA_SCOPE,
};
use crate::domain::{DomainError, DomainResult};
use crate::infrastructure::sql::ai_routing_seed::DefaultSupplierInitializationSeed;
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;
use crate::ports::{
    AdminUpstreamListQuery, AdminUpstreamPage, AdminUpstreamSubject, AdminUpstreamSupplierItem,
    AdminUpstreamSupplierInitialization, SaveAdminUpstreamSupplierCommand,
};

const SUPPLIER_COLUMNS: &str = r#"
    supplier.id,
    supplier.uuid,
    supplier.supplier_code,
    supplier.supplier_name,
    supplier.display_name,
    supplier.description,
    supplier.supplier_type,
    supplier.default_vendor_code,
    supplier.supported_vendor_codes,
    supplier.default_base_url,
    supplier.adapter_code,
    supplier.protocol_code,
    supplier.protocols,
    supplier.website_url,
    supplier.docs_url,
    supplier.region_code,
    supplier.environment,
    COALESCE((
        SELECT CASE
            WHEN BOOL_OR(COALESCE(endpoint_health.health_status, 0) = 1) THEN 1
            WHEN BOOL_AND(COALESCE(endpoint_health.health_status, 0) = 2) THEN 2
            ELSE 0
        END
        FROM ai_upstream_supplier_endpoint endpoint
        LEFT JOIN ai_upstream_supplier_endpoint_health_state endpoint_health
          ON endpoint_health.tenant_id = endpoint.tenant_id
         AND endpoint_health.organization_id = endpoint.organization_id
         AND endpoint_health.endpoint_id = endpoint.id
        WHERE endpoint.tenant_id = supplier.tenant_id
          AND endpoint.organization_id = supplier.organization_id
          AND endpoint.supplier_id = supplier.id
          AND endpoint.status = 1
          AND endpoint.deleted_at IS NULL
    ), 0) AS health_status,
    supplier.sort_order,
    supplier.status,
    supplier.version,
    TO_CHAR(supplier.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS updated_at,
    (
        SELECT CASE
            -- Accounts reporting different currencies cannot be added together;
            -- report no amount rather than a meaningless cross-currency sum.
            WHEN aggregated.currency_count > 1 THEN NULL
            WHEN position('.' IN aggregated.total) > 0
                THEN rtrim(rtrim(aggregated.total, '0'), '.')
            ELSE aggregated.total
        END
        FROM (
            SELECT
                SUM(account.upstream_balance_amount)::text AS total,
                (
                    SELECT COUNT(DISTINCT NULLIF(scoped.upstream_balance_currency, ''))
                    FROM ai_upstream_account scoped
                    WHERE scoped.tenant_id = supplier.tenant_id
                      AND scoped.organization_id = supplier.organization_id
                      AND scoped.supplier_id = supplier.id
                      AND scoped.deleted_at IS NULL
                      AND scoped.upstream_balance_amount IS NOT NULL
                ) AS currency_count
            FROM ai_upstream_account account
            WHERE account.tenant_id = supplier.tenant_id
              AND account.organization_id = supplier.organization_id
              AND account.supplier_id = supplier.id
              AND account.deleted_at IS NULL
              AND account.upstream_balance_amount IS NOT NULL
        ) aggregated
        WHERE aggregated.total IS NOT NULL
    ) AS balance_amount,
    (
        SELECT CASE WHEN COUNT(DISTINCT account.upstream_balance_currency) = 1
            THEN MIN(account.upstream_balance_currency)
        END
        FROM ai_upstream_account account
        WHERE account.tenant_id = supplier.tenant_id
          AND account.organization_id = supplier.organization_id
          AND account.supplier_id = supplier.id
          AND account.deleted_at IS NULL
          AND account.upstream_balance_amount IS NOT NULL
          AND NULLIF(account.upstream_balance_currency, '') IS NOT NULL
    ) AS balance_currency,
    (
        SELECT TO_CHAR(
            MAX(account.last_balance_checked_at) AT TIME ZONE 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
        )
        FROM ai_upstream_account account
        WHERE account.tenant_id = supplier.tenant_id
          AND account.organization_id = supplier.organization_id
          AND account.supplier_id = supplier.id
          AND account.deleted_at IS NULL
          AND account.last_balance_checked_at IS NOT NULL
    ) AS balance_checked_at
"#;

pub(super) async fn list(
    pool: &PgPool,
    query: AdminUpstreamListQuery,
) -> DomainResult<AdminUpstreamPage<AdminUpstreamSupplierItem>> {
    let pattern = search_pattern(query.q.as_deref());
    let total = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*)
        FROM ai_upstream_supplier
        WHERE tenant_id = $1
          AND organization_id = $2
          AND deleted_at IS NULL
          AND (
                $3::text IS NULL
                OR supplier_code ILIKE $3 ESCAPE '\'
                OR supplier_name ILIKE $3 ESCAPE '\'
                OR display_name ILIKE $3 ESCAPE '\'
          )
          AND (
                $4::text IS NULL
                OR supported_vendor_codes @> jsonb_build_array($4::text)
          )
          AND (
                $5::text IS NULL
                OR supplier_type = $5::text
          )
        "#,
    )
    .bind(query.subject.tenant_id)
    .bind(query.subject.organization_id)
    .bind(pattern.as_deref())
    .bind(query.vendor_code.as_deref())
    .bind(query.supplier_type.as_deref())
    .fetch_one(pool)
    .await
    .map_err(|error| store_error("failed to count upstream suppliers", error))?;

    let sql = format!(
        r#"
        SELECT {SUPPLIER_COLUMNS}
        FROM ai_upstream_supplier supplier
        WHERE supplier.tenant_id = $1
          AND supplier.organization_id = $2
          AND supplier.deleted_at IS NULL
          AND (
                $3::text IS NULL
                OR supplier.supplier_code ILIKE $3 ESCAPE '\'
                OR supplier.supplier_name ILIKE $3 ESCAPE '\'
                OR supplier.display_name ILIKE $3 ESCAPE '\'
          )
          AND (
                $6::text IS NULL
                OR supplier.supported_vendor_codes @> jsonb_build_array($6::text)
          )
          AND (
                $7::text IS NULL
                OR supplier.supplier_type = $7::text
          )
        ORDER BY supplier.sort_order ASC, supplier.created_at DESC, supplier.id DESC
        LIMIT $4 OFFSET $5
        "#
    );
    let rows = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(query.subject.tenant_id)
        .bind(query.subject.organization_id)
        .bind(pattern.as_deref())
        .bind(query.page_size)
        .bind(query.offset)
        .bind(query.vendor_code.as_deref())
        .bind(query.supplier_type.as_deref())
        .fetch_all(pool)
        .await
        .map_err(|error| store_error("failed to list upstream suppliers", error))?;
    let mut items = rows
        .into_iter()
        .map(map_row)
        .collect::<DomainResult<Vec<_>>>()?;
    // One batched query for every page row instead of a per-row round trip.
    let scope_ids: Vec<i64> = items.iter().map(|supplier| supplier.id).collect();
    let access_map = super::model_access::load_scope_model_access_batch(
        pool,
        &query.subject,
        "supplier",
        &scope_ids,
    )
    .await?;
    for supplier in &mut items {
        if let Some((blacklist, whitelist)) = access_map.get(&supplier.id) {
            supplier.model_blacklist = blacklist.clone();
            supplier.model_whitelist = whitelist.clone();
        }
    }
    Ok(AdminUpstreamPage {
        items,
        page: query.page,
        page_size: query.page_size,
        total,
    })
}

pub(super) async fn get(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    supplier_id: i64,
) -> DomainResult<Option<AdminUpstreamSupplierItem>> {
    let sql = format!(
        r#"
        SELECT {SUPPLIER_COLUMNS}
        FROM ai_upstream_supplier supplier
        WHERE supplier.tenant_id = $1
          AND supplier.organization_id = $2
          AND supplier.id = $3
          AND supplier.deleted_at IS NULL
        "#
    );
    let mut item = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(supplier_id)
        .fetch_optional(pool)
        .await
        .map_err(|error| store_error("failed to retrieve upstream supplier", error))?
        .map(map_row)
        .transpose()?;
    if let Some(supplier) = item.as_mut() {
        if let Some((blacklist, whitelist)) =
            super::model_access::load_scope_model_access(pool, &subject, "supplier", supplier_id)
                .await?
        {
            supplier.model_blacklist = blacklist;
            supplier.model_whitelist = whitelist;
        }
    }
    Ok(item)
}

pub(super) async fn save(
    pool: &PgPool,
    command: SaveAdminUpstreamSupplierCommand,
) -> DomainResult<AdminUpstreamSupplierItem> {
    // Reject an outbound Base URL that would breach the egress boundary before
    // any row is written: a stored supplier default or protocol URL is a future
    // provider target.
    if let Some(default_base_url) = command.default_base_url.as_deref() {
        validate_upstream_base_url(default_base_url, "defaultBaseUrl")?;
    }
    for protocol in &command.protocols {
        validate_upstream_base_url(protocol.base_url.as_str(), "protocols baseUrl")?;
    }
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin upstream supplier transaction", error))?;
    let supplier_id = match command.supplier_id {
        Some(supplier_id) => update(&mut tx, supplier_id, &command).await?,
        None => insert(&mut tx, &command).await?,
    };
    super::model_access::replace_scope_model_access(
        &mut tx,
        &command.subject,
        &command.requested_at,
        "supplier",
        supplier_id,
        Some(command.supplier_code.trim()),
        &command.model_blacklist,
        &command.model_whitelist,
    )
    .await?;
    let action = if command.supplier_id.is_some() {
        "update_upstream_supplier"
    } else {
        "create_upstream_supplier"
    };
    record_routing_change(
        &mut tx,
        &command.subject,
        &command.requested_at,
        "upstream_supplier",
        supplier_id,
        action,
        serde_json::json!({"supplierCode": command.supplier_code}),
    )
    .await?;
    let item = get_in_transaction(&mut tx, &command.subject, supplier_id)
        .await?
        .ok_or_else(|| DomainError::new("saved upstream supplier could not be reloaded"))?;
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit upstream supplier transaction", error))?;
    Ok(item)
}

/// Idempotently initializes the bundled official-vendor and third-party
/// suppliers for one tenant + organization, together with each supplier's
/// default `api_key` auth method so default accounts can bind to it.
///
/// Inserts the canonical rows on first run. A later run leaves operator edits
/// untouched: only rows still missing `default_vendor_code`,
/// `supported_vendor_codes`, or `protocols` are backfilled, and a missing or
/// retired default auth method is restored without overwriting an active one.
/// Soft-deleted suppliers are never revived, and every statement is scoped by
/// the authenticated subject.
pub(super) async fn initialize(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    requested_at: String,
) -> DomainResult<AdminUpstreamSupplierInitialization> {
    let seeds =
        crate::infrastructure::sql::ai_routing_seed::default_supplier_initialization_seeds();
    for seed in &seeds {
        if let Some(url) = seed.default_base_url.as_deref() {
            validate_upstream_base_url(url, "defaultBaseUrl")?;
        }
        for (_, url) in &seed.protocols {
            validate_upstream_base_url(url, "protocols baseUrl")?;
        }
    }

    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin upstream supplier initialization", error))?;
    let mut created = 0_i32;
    let mut updated = 0_i32;
    let mut skipped = 0_i32;

    for seed in &seeds {
        let protocols = serde_json::Value::Array(
            seed.protocols
                .iter()
                .map(|(protocol_code, base_url)| {
                    serde_json::json!({
                        "protocolCode": protocol_code,
                        "baseUrl": base_url,
                    })
                })
                .collect(),
        );
        let protocols_json = serde_json::to_string(&protocols).map_err(store_error_json)?;
        let vendor_codes_json =
            serde_json::to_string(&seed.supported_vendor_codes).map_err(store_error_json)?;
        let display_name_i18n = seed
            .display_name_i18n
            .as_deref()
            .map(|value| -> DomainResult<serde_json::Value> {
                serde_json::from_str(value).map_err(store_error_json)
            })
            .transpose()?;

        let supplier_id = next_cloud_runtime_id("upstream supplier")?;
        let inserted = sqlx::query_scalar::<_, i64>(
            r#"
            INSERT INTO ai_upstream_supplier (
                id, uuid, tenant_id, organization_id, data_scope, status,
                created_at, updated_at, version, metadata,
                supplier_code, supplier_name, display_name, description,
                supplier_type, default_vendor_code, supported_vendor_codes, default_base_url,
                adapter_code, protocol_code, protocols,
                website_url, docs_url,
                region_code, environment, sort_order
            ) VALUES (
                $1, $2, $3, $4, $5, 1,
                $6::timestamptz, $6::timestamptz, 0, '{}'::jsonb,
                $7, $8, $9, NULL,
                $10, $11, $12::jsonb, $13,
                $14, $15, $16::jsonb,
                NULL, NULL,
                $17, 1, $18
            )
            ON CONFLICT (tenant_id, organization_id, supplier_code) DO NOTHING
            RETURNING id
            "#,
        )
        .bind(supplier_id)
        .bind(generated_uuid())
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(DEFAULT_DATA_SCOPE)
        .bind(&requested_at)
        .bind(&seed.supplier_code)
        .bind(&seed.supplier_name)
        .bind(&seed.supplier_name)
        .bind(&seed.supplier_type)
        .bind(seed.default_vendor_code.as_deref())
        .bind(&vendor_codes_json)
        .bind(seed.default_base_url.as_deref())
        .bind(&seed.adapter_code)
        .bind(&seed.protocol_code)
        .bind(&protocols_json)
        .bind(seed.region_code.as_deref())
        .bind(seed.sort_order)
        .fetch_optional(&mut *tx)
        .await
        .map_err(|error| store_error("failed to initialize upstream supplier", error))?;

        let changed_id = if let Some(id) = inserted {
            if let Some(display_name_i18n) = &display_name_i18n {
                sqlx::query(
                    r#"
                    UPDATE ai_upstream_supplier
                    SET display_name_i18n = $1::jsonb
                    WHERE tenant_id = $2 AND organization_id = $3
                      AND id = $4 AND deleted_at IS NULL
                    "#,
                )
                .bind(display_name_i18n.to_string())
                .bind(subject.tenant_id)
                .bind(subject.organization_id)
                .bind(id)
                .execute(&mut *tx)
                .await
                .map_err(|error| store_error("failed to initialize supplier display names", error))?;
            }
            created = created.saturating_add(1);
            Some((id, "initialize_upstream_supplier"))
        } else {
            // Protocol definitions are catalog-owned: initialization converges
            // them so corrected official/relay defaults also reach rows that an
            // older build initialized. Operator fields such as the name, base
            // URL and credentials stay as they were.
            let updated_id = sqlx::query_scalar::<_, i64>(
                r#"
                UPDATE ai_upstream_supplier
                SET default_vendor_code = COALESCE(default_vendor_code, $3),
                    supported_vendor_codes = CASE
                        WHEN jsonb_array_length(supported_vendor_codes) = 0
                        THEN $4::jsonb
                        ELSE supported_vendor_codes
                    END,
                    protocols = CASE
                        WHEN jsonb_array_length($5::jsonb) > 0
                        THEN $5::jsonb
                        ELSE protocols
                    END,
                    protocol_code = CASE
                        WHEN jsonb_array_length($5::jsonb) > 0
                        THEN $9::text
                        ELSE protocol_code
                    END,
                    version = version + 1,
                    updated_at = $6::timestamptz
                WHERE tenant_id = $1 AND organization_id = $2
                  AND supplier_code = $7
                  AND deleted_at IS NULL
                  AND supplier_type = $8
                  AND (
                        (default_vendor_code IS NULL AND $3::text IS NOT NULL)
                        OR (jsonb_array_length(supported_vendor_codes) = 0 AND jsonb_array_length($4::jsonb) > 0)
                        OR (
                            jsonb_array_length($5::jsonb) > 0
                            AND (
                                protocols IS DISTINCT FROM $5::jsonb
                                OR protocol_code IS DISTINCT FROM $9::text
                            )
                        )
                  )
                RETURNING id
                "#,
            )
            .bind(subject.tenant_id)
            .bind(subject.organization_id)
            .bind(seed.default_vendor_code.as_deref())
            .bind(&vendor_codes_json)
            .bind(&protocols_json)
            .bind(&requested_at)
            .bind(&seed.supplier_code)
            .bind(&seed.supplier_type)
            .bind(&seed.protocol_code)
            .fetch_optional(&mut *tx)
            .await
            .map_err(|error| store_error("failed to backfill upstream supplier", error))?;
            if updated_id.is_some() {
                updated = updated.saturating_add(1);
            } else {
                skipped = skipped.saturating_add(1);
            }
            updated_id.map(|id| (id, "backfill_upstream_supplier"))
        };

        if let Some((id, action)) = changed_id {
            record_routing_change(
                &mut tx,
                &subject,
                &requested_at,
                "upstream_supplier",
                id,
                action,
                serde_json::json!({
                    "supplierCode": seed.supplier_code,
                    "supplierType": seed.supplier_type,
                    "source": "supplier_initialization",
                }),
            )
            .await?;
        }

        ensure_default_supplier_auth_method(&mut tx, &subject, seed, &requested_at).await?;
    }

    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit upstream supplier initialization", error))?;
    Ok(AdminUpstreamSupplierInitialization {
        total: i32::try_from(seeds.len()).unwrap_or(i32::MAX),
        created,
        updated,
        skipped,
    })
}

/// Ensures every initialized supplier carries the default `api_key` auth method
/// that default-account initialization binds to (`authMethodCode: "api_key"`).
///
/// An active operator-configured row is left untouched. A missing or retired
/// default row is restored so one-click account initialization cannot fail
/// with a missing-auth-method error after an earlier deletion/disable.
async fn ensure_default_supplier_auth_method(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    seed: &DefaultSupplierInitializationSeed,
    requested_at: &str,
) -> DomainResult<()> {
    let auth_method_id = next_cloud_runtime_id("upstream supplier auth method")?;
    sqlx::query(
        r#"
        INSERT INTO ai_upstream_supplier_auth_method (
            id, uuid, tenant_id, organization_id, data_scope, status,
            created_at, updated_at, version, metadata,
            supplier_id, supplier_code, auth_method_code, auth_method_name,
            auth_type, config_schema, runtime_auth_config, priority
        )
        SELECT
            $1, $2, $3, $4, $5, 1,
            $6::timestamptz, $6::timestamptz, 0, '{}'::jsonb,
            supplier.id, supplier.supplier_code, $7, 'API Key',
            'api_key',
            '{"type":"object","required":["apiKey"],"properties":{"apiKey":{"type":"string","writeOnly":true}}}'::jsonb,
            '{"credentialTransport":"bearer","defaultHeaders":{}}'::jsonb,
            100
        FROM ai_upstream_supplier supplier
        WHERE supplier.tenant_id = $3
          AND supplier.organization_id = $4
          AND supplier.supplier_code = $8
          AND supplier.supplier_type = $9
          AND supplier.status = 1
          AND supplier.deleted_at IS NULL
        ON CONFLICT (tenant_id, organization_id, supplier_id, auth_method_code) DO UPDATE SET
            deleted_at = NULL,
            deleted_by = NULL,
            status = 1,
            auth_method_name = EXCLUDED.auth_method_name,
            auth_type = EXCLUDED.auth_type,
            config_schema = EXCLUDED.config_schema,
            runtime_auth_config = EXCLUDED.runtime_auth_config,
            priority = EXCLUDED.priority,
            version = ai_upstream_supplier_auth_method.version + 1,
            updated_at = EXCLUDED.updated_at
        WHERE ai_upstream_supplier_auth_method.deleted_at IS NOT NULL
           OR ai_upstream_supplier_auth_method.status <> 1
        "#,
    )
    .bind(auth_method_id)
    .bind(generated_uuid())
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(DEFAULT_DATA_SCOPE)
    .bind(requested_at)
    .bind("api_key")
    .bind(seed.supplier_code.as_str())
    .bind(seed.supplier_type.as_str())
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to initialize upstream supplier auth method", error))?;
    Ok(())
}

pub(super) async fn delete(
    pool: &PgPool,
    subject: AdminUpstreamSubject,
    supplier_id: i64,
    expected_version: i64,
    requested_at: String,
) -> DomainResult<bool> {
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin upstream supplier delete", error))?;
    lock_for_nested(&mut tx, &subject, supplier_id, expected_version).await?;
    let active_accounts = sqlx::query_scalar::<_, i64>(
        r#"
        SELECT COUNT(*)
        FROM ai_upstream_account
        WHERE tenant_id = $1 AND organization_id = $2
          AND supplier_id = $3 AND deleted_at IS NULL
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(supplier_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|error| store_error("failed to inspect upstream supplier dependencies", error))?;
    if active_accounts > 0 {
        return Err(conflict(
            "upstream supplier cannot be deleted while active upstream accounts reference it",
        ));
    }

    for table in [
        "ai_upstream_supplier_endpoint",
        "ai_upstream_supplier_auth_method",
        "ai_resource_binding",
    ] {
        let sql = format!(
            r#"
            UPDATE {table}
            SET deleted_at = $1::timestamptz,
                deleted_by = $2,
                status = 0,
                version = version + 1,
                updated_at = $1::timestamptz
            WHERE tenant_id = $3 AND organization_id = $4
              AND supplier_id = $5 AND deleted_at IS NULL
            "#
        );
        sqlx::query(sqlx::AssertSqlSafe(sql))
            .bind(&requested_at)
            .bind(subject.operator_id)
            .bind(subject.tenant_id)
            .bind(subject.organization_id)
            .bind(supplier_id)
            .execute(&mut *tx)
            .await
            .map_err(|error| store_error("failed to retire upstream supplier children", error))?;
    }

    let result = sqlx::query(
        r#"
        UPDATE ai_upstream_supplier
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
    .bind(supplier_id)
    .bind(expected_version)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to delete upstream supplier", error))?;
    if result.rows_affected() != 1 {
        return Err(conflict(
            "upstream supplier version changed during deletion",
        ));
    }
    record_routing_change(
        &mut tx,
        &subject,
        &requested_at,
        "upstream_supplier",
        supplier_id,
        "delete_upstream_supplier",
        serde_json::json!({}),
    )
    .await?;
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit upstream supplier delete", error))?;
    Ok(true)
}

pub(super) async fn lock_for_nested(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    supplier_id: i64,
    expected_version: i64,
) -> DomainResult<String> {
    let row = sqlx::query(
        r#"
        SELECT supplier_code, version
        FROM ai_upstream_supplier
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND deleted_at IS NULL
        FOR UPDATE
        "#,
    )
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(supplier_id)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|error| store_error("failed to lock upstream supplier", error))?
    .ok_or_else(|| not_found("upstream supplier"))?;
    let version: i64 = column(&row, "version", "failed to map upstream supplier version")?;
    if version != expected_version {
        return Err(conflict(format!(
            "upstream supplier version mismatch: expected {expected_version}, current {version}"
        )));
    }
    column(
        &row,
        "supplier_code",
        "failed to map upstream supplier code",
    )
}

pub(super) async fn bump_nested_version(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    supplier_id: i64,
    expected_version: i64,
    requested_at: &str,
) -> DomainResult<()> {
    let result = sqlx::query(
        r#"
        UPDATE ai_upstream_supplier
        SET version = version + 1, updated_at = $1::timestamptz
        WHERE tenant_id = $2 AND organization_id = $3
          AND id = $4 AND version = $5 AND deleted_at IS NULL
        "#,
    )
    .bind(requested_at)
    .bind(subject.tenant_id)
    .bind(subject.organization_id)
    .bind(supplier_id)
    .bind(expected_version)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to advance upstream supplier version", error))?;
    if result.rows_affected() != 1 {
        return Err(conflict(
            "upstream supplier version changed while replacing nested configuration",
        ));
    }
    Ok(())
}

async fn insert(
    tx: &mut Transaction<'_, Postgres>,
    command: &SaveAdminUpstreamSupplierCommand,
) -> DomainResult<i64> {
    if command.expected_version.is_some() {
        return Err(DomainError::new(
            "expectedVersion must be omitted when creating an upstream supplier",
        ));
    }
    let supplier_id = next_cloud_runtime_id("upstream supplier")?;
    sqlx::query(
        r#"
        INSERT INTO ai_upstream_supplier (
            id, uuid, tenant_id, organization_id, data_scope, status,
            created_at, updated_at, version, metadata,
            supplier_code, supplier_name, display_name, description,
            supplier_type, default_vendor_code, supported_vendor_codes, default_base_url, adapter_code, protocol_code, protocols,
            website_url, docs_url,
            region_code, environment, sort_order
        ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7::timestamptz, $7::timestamptz, 0, '{}'::jsonb,
            $8, $9, $10, $11,
            $12, $13, $14, $15, $16, $17, $18,
            $19, $20,
            $21, $22, $23
        )
        "#,
    )
    .bind(supplier_id)
    .bind(&command.uuid)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(DEFAULT_DATA_SCOPE)
    .bind(command.status)
    .bind(&command.requested_at)
    .bind(command.supplier_code.trim())
    .bind(command.supplier_name.trim())
    .bind(command.display_name.trim())
    .bind(command.description.as_deref().map(str::trim))
    .bind(command.supplier_type.trim())
    .bind(command.default_vendor_code.as_deref().map(str::trim))
    .bind(serde_json::to_value(&command.supported_vendor_codes).map_err(store_error_json)?)
    .bind(command.default_base_url.as_deref().map(str::trim))
    .bind(command.adapter_code.trim())
    .bind(command.protocol_code.trim())
    .bind(serde_json::to_value(&command.protocols).map_err(store_error_json)?)
    .bind(command.website_url.as_deref().map(str::trim))
    .bind(command.docs_url.as_deref().map(str::trim))
    .bind(command.region_code.as_deref().map(str::trim))
    .bind(command.environment)
    .bind(command.sort_order)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to create upstream supplier", error))?;
    Ok(supplier_id)
}

async fn update(
    tx: &mut Transaction<'_, Postgres>,
    supplier_id: i64,
    command: &SaveAdminUpstreamSupplierCommand,
) -> DomainResult<i64> {
    let expected_version = command.expected_version.ok_or_else(|| {
        DomainError::new("expectedVersion is required when updating an upstream supplier")
    })?;
    let existing = sqlx::query(
        r#"
        SELECT supplier_code, version
        FROM ai_upstream_supplier
        WHERE tenant_id = $1 AND organization_id = $2
          AND id = $3 AND deleted_at IS NULL
        FOR UPDATE
        "#,
    )
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(supplier_id)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|error| store_error("failed to lock upstream supplier for update", error))?
    .ok_or_else(|| not_found("upstream supplier"))?;
    let current_code: String = column(
        &existing,
        "supplier_code",
        "failed to map upstream supplier code",
    )?;
    let current_version: i64 = column(
        &existing,
        "version",
        "failed to map upstream supplier version",
    )?;
    if current_version != expected_version {
        return Err(conflict(format!(
            "upstream supplier version mismatch: expected {expected_version}, current {current_version}"
        )));
    }
    if current_code != command.supplier_code.trim() {
        return Err(conflict(
            "supplierCode is immutable after an upstream supplier is created",
        ));
    }

    sqlx::query(
        r#"
        UPDATE ai_upstream_supplier
        SET supplier_name = $1,
            display_name = $2,
            description = $3,
            supplier_type = $4,
            default_vendor_code = $5,
            adapter_code = $6,
            protocol_code = $7,
            website_url = $8,
            docs_url = $9,
            region_code = $10,
            environment = $11,
            sort_order = $12,
            status = $13,
            version = version + 1,
            updated_at = $14::timestamptz,
            protocols = $19::jsonb,
            default_base_url = $20,
            supported_vendor_codes = $21::jsonb
        WHERE tenant_id = $15 AND organization_id = $16
          AND id = $17 AND version = $18 AND deleted_at IS NULL
        "#,
    )
    .bind(command.supplier_name.trim())
    .bind(command.display_name.trim())
    .bind(command.description.as_deref().map(str::trim))
    .bind(command.supplier_type.trim())
    .bind(command.default_vendor_code.as_deref().map(str::trim))
    .bind(command.adapter_code.trim())
    .bind(command.protocol_code.trim())
    .bind(command.website_url.as_deref().map(str::trim))
    .bind(command.docs_url.as_deref().map(str::trim))
    .bind(command.region_code.as_deref().map(str::trim))
    .bind(command.environment)
    .bind(command.sort_order)
    .bind(command.status)
    .bind(&command.requested_at)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(supplier_id)
    .bind(expected_version)
    .bind(serde_json::to_value(&command.protocols).map_err(store_error_json)?)
    .bind(command.default_base_url.as_deref().map(str::trim))
    .bind(serde_json::to_value(&command.supported_vendor_codes).map_err(store_error_json)?)
    .execute(&mut **tx)
    .await
    .map_err(|error| store_error("failed to update upstream supplier", error))?;
    Ok(supplier_id)
}

async fn get_in_transaction(
    tx: &mut Transaction<'_, Postgres>,
    subject: &AdminUpstreamSubject,
    supplier_id: i64,
) -> DomainResult<Option<AdminUpstreamSupplierItem>> {
    let sql = format!(
        r#"
        SELECT {SUPPLIER_COLUMNS}
        FROM ai_upstream_supplier supplier
        WHERE supplier.tenant_id = $1 AND supplier.organization_id = $2
          AND supplier.id = $3 AND supplier.deleted_at IS NULL
        "#
    );
    let mut item = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(subject.tenant_id)
        .bind(subject.organization_id)
        .bind(supplier_id)
        .fetch_optional(&mut **tx)
        .await
        .map_err(|error| store_error("failed to reload upstream supplier", error))?
        .map(map_row)
        .transpose()?;
    if let Some(supplier) = item.as_mut() {
        if let Some((blacklist, whitelist)) =
            super::model_access::load_scope_model_access_in_tx(tx, subject, "supplier", supplier_id)
                .await?
        {
            supplier.model_blacklist = blacklist;
            supplier.model_whitelist = whitelist;
        }
    }
    Ok(item)
}

fn map_row(row: PgRow) -> DomainResult<AdminUpstreamSupplierItem> {
    let balance = super::recharge::balance_fields(&row)?;
    Ok(AdminUpstreamSupplierItem {
        id: column(&row, "id", "failed to map upstream supplier id")?,
        uuid: column(&row, "uuid", "failed to map upstream supplier uuid")?,
        supplier_code: column(
            &row,
            "supplier_code",
            "failed to map upstream supplier code",
        )?,
        supplier_name: column(
            &row,
            "supplier_name",
            "failed to map upstream supplier name",
        )?,
        display_name: column(
            &row,
            "display_name",
            "failed to map upstream supplier display name",
        )?,
        description: column(
            &row,
            "description",
            "failed to map upstream supplier description",
        )?,
        supplier_type: column(
            &row,
            "supplier_type",
            "failed to map upstream supplier type",
        )?,
        default_vendor_code: column(
            &row,
            "default_vendor_code",
            "failed to map upstream supplier default vendor code",
        )?,
        supported_vendor_codes: parse_vendor_codes(column(
            &row,
            "supported_vendor_codes",
            "failed to map upstream supplier supported vendor codes",
        )?)?,
        default_base_url: column(
            &row,
            "default_base_url",
            "failed to map upstream supplier default base URL",
        )?,
        adapter_code: column(
            &row,
            "adapter_code",
            "failed to map upstream supplier adapter",
        )?,
        protocol_code: column(
            &row,
            "protocol_code",
            "failed to map upstream supplier protocol",
        )?,
        protocols: parse_protocols(column(
            &row,
            "protocols",
            "failed to map upstream supplier protocols",
        )?)?,
        // Model access rules live in the unified ai_model_access_policy table;
        // they are aggregated into these lists by load_model_access_into after
        // the row is mapped (see get/get_in_transaction/list).
        model_blacklist: Vec::new(),
        model_whitelist: Vec::new(),
        website_url: column(
            &row,
            "website_url",
            "failed to map upstream supplier website URL",
        )?,
        docs_url: column(&row, "docs_url", "failed to map upstream supplier docs URL")?,
        region_code: column(
            &row,
            "region_code",
            "failed to map upstream supplier region",
        )?,
        environment: column(
            &row,
            "environment",
            "failed to map upstream supplier environment",
        )?,
        health_status: column(
            &row,
            "health_status",
            "failed to map upstream supplier health status",
        )?,
        sort_order: column(
            &row,
            "sort_order",
            "failed to map upstream supplier sort order",
        )?,
        status: column(&row, "status", "failed to map upstream supplier status")?,
        version: column(&row, "version", "failed to map upstream supplier version")?,
        updated_at: column(
            &row,
            "updated_at",
            "failed to map upstream supplier updated time",
        )?,
        balance_amount: balance.0,
        balance_currency: balance.1,
        balance_checked_at: balance.2,
    })
}

fn store_error_json(error: serde_json::Error) -> DomainError {
    DomainError::new(format!(
        "failed to serialize upstream supplier protocols: {error}"
    ))
}
