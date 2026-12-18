use std::time::{SystemTime, UNIX_EPOCH};

use serde_json::{Map, Value};
use sqlx::{PgPool, Row};

use crate::domain::{DomainError, DomainResult};
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;
use crate::infrastructure::sql::service_node_metadata::{
    apply_metadata_fields, new_metadata, parse_metadata, serialize_metadata, ServiceNodeMetadata,
};
use crate::infrastructure::sql::store_error::redacted_store_error;
use crate::ports::{
    AdminServiceNodeCommandFuture, AdminServiceNodeDeleteOutcome, AdminServiceNodeItem,
    AdminServiceNodeListPage, AdminServiceNodeStore, CreateAdminServiceNodeCommand,
    DeleteAdminServiceNodeCommand, ListAdminServiceNodesQuery, UpdateAdminServiceNodeCommand,
    UpdateAdminServiceNodeStatusCommand,
};

#[derive(Debug, Clone)]
pub struct PostgresAdminServiceNodeStore {
    pool: PgPool,
}

impl PostgresAdminServiceNodeStore {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl AdminServiceNodeStore for PostgresAdminServiceNodeStore {
    fn list_service_nodes<'a>(
        &'a self,
        query: ListAdminServiceNodesQuery,
    ) -> AdminServiceNodeCommandFuture<'a, AdminServiceNodeListPage> {
        Box::pin(async move { list_service_nodes(&self.pool, query).await })
    }

    fn create_service_node<'a>(
        &'a self,
        command: CreateAdminServiceNodeCommand,
    ) -> AdminServiceNodeCommandFuture<'a, AdminServiceNodeItem> {
        Box::pin(async move { create_service_node(&self.pool, command).await })
    }

    fn update_service_node<'a>(
        &'a self,
        command: UpdateAdminServiceNodeCommand,
    ) -> AdminServiceNodeCommandFuture<'a, AdminServiceNodeItem> {
        Box::pin(async move { update_service_node(&self.pool, command).await })
    }

    fn update_service_node_status<'a>(
        &'a self,
        command: UpdateAdminServiceNodeStatusCommand,
    ) -> AdminServiceNodeCommandFuture<'a, AdminServiceNodeItem> {
        Box::pin(async move { update_service_node_status(&self.pool, command).await })
    }

    fn delete_service_node<'a>(
        &'a self,
        command: DeleteAdminServiceNodeCommand,
    ) -> AdminServiceNodeCommandFuture<'a, AdminServiceNodeDeleteOutcome> {
        Box::pin(async move { delete_service_node(&self.pool, command).await })
    }
}

async fn list_service_nodes(
    pool: &PgPool,
    query: ListAdminServiceNodesQuery,
) -> DomainResult<AdminServiceNodeListPage> {
    let status = optional_status_int(query.status.as_deref())?;
    let rows = sqlx::query(
        r#"
        SELECT
            COALESCE(NULLIF(instance_code, ''), id::text) AS service_node_id,
            COALESCE(NULLIF(node_name, ''), NULLIF(host_name, ''), NULLIF(instance_code, ''), uuid) AS service_node_name,
            COALESCE(metadata::text, '{}') AS metadata,
            COALESCE(ip_address_masked, '') AS ip,
            status,
            health_status,
            COALESCE(updated_at::text, created_at::text, '') AS updated_at,
            COUNT(*) OVER() AS total
        FROM ops_gateway_instance
        WHERE tenant_id = $1
          AND organization_id = $2
          AND deleted_at IS NULL
          AND ($3::text IS NULL
               OR LOWER(COALESCE(instance_code, '')) LIKE '%' || LOWER($3::text) || '%'
               OR LOWER(COALESCE(node_name, '')) LIKE '%' || LOWER($3::text) || '%'
               OR LOWER(COALESCE(host_name, '')) LIKE '%' || LOWER($3::text) || '%'
               OR LOWER(COALESCE(ip_address_masked, '')) LIKE '%' || LOWER($3::text) || '%'
               OR LOWER(COALESCE(metadata::text, '')) LIKE '%' || LOWER($3::text) || '%')
          AND ($4::bigint IS NULL OR status = $4)
        ORDER BY updated_at DESC, id DESC
        LIMIT $5 OFFSET $6
        "#,
    )
    .bind(query.subject.tenant_id)
    .bind(query.subject.organization_id)
    .bind(query.search)
    .bind(status)
    .bind(query.page_size)
    .bind(query.offset)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to list service nodes", error))?;

    let total = rows
        .first()
        .and_then(|row| row.try_get::<i64, _>("total").ok())
        .unwrap_or(0);
    let items = rows
        .into_iter()
        .map(item_from_row)
        .collect::<DomainResult<Vec<_>>>()?;
    Ok(AdminServiceNodeListPage {
        items,
        total,
        page_no: query.page_no,
        page_size: query.page_size,
    })
}

async fn create_service_node(
    pool: &PgPool,
    command: CreateAdminServiceNodeCommand,
) -> DomainResult<AdminServiceNodeItem> {
    let status = optional_status_int(command.status.as_deref())?.unwrap_or(1);
    let code = generated_instance_code(&command.name, command.subject.tenant_id);
    let id = next_cloud_runtime_id("ops_gateway_instance")?;
    let uuid = format!("service-node-{id}");
    let metadata = serialize_metadata(new_metadata(
        &command.deployment_profile,
        &command.base_url,
        &command.domains,
        &command.remark,
    ))?;
    sqlx::query(
        r#"
        INSERT INTO ops_gateway_instance (
            id, uuid, tenant_id, organization_id, data_scope, status, created_at, updated_at,
            version, deleted_at, deleted_by, metadata, instance_code, deployment_mode,
            ip_address_masked, node_name, health_status
        )
        VALUES (
            $1, $2, $3, $4, 1, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP,
            1, NULL, NULL, $6::jsonb, $7, 2, $8, $9, NULL
        )
        "#,
    )
    .bind(id)
    .bind(uuid)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(status)
    .bind(metadata)
    .bind(&code)
    .bind(command.ip)
    .bind(command.name)
    .execute(pool)
    .await
    .map_err(|error| store_error("failed to create service node", error))?;

    load_service_node(
        pool,
        command.subject.tenant_id,
        command.subject.organization_id,
        &code,
    )
    .await
}

async fn update_service_node(
    pool: &PgPool,
    command: UpdateAdminServiceNodeCommand,
) -> DomainResult<AdminServiceNodeItem> {
    // The metadata edit is a read-modify-write cycle: the row lock must span
    // the whole cycle inside one transaction, or two operators editing the
    // same node concurrently lose one update (last write silently overwrote
    // the first — the version bump was never a concurrency condition).
    let mut transaction = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin service node update", error))?;
    let mut metadata = load_metadata_for_update(
        &mut *transaction,
        command.subject.tenant_id,
        command.subject.organization_id,
        &command.node_id,
    )
    .await?;
    apply_metadata_fields(
        &mut metadata,
        command.deployment_profile.as_deref(),
        command.base_url.as_deref(),
        command.domains.as_deref(),
        command.remark.as_deref(),
    );
    let metadata = serialize_metadata(metadata)?;

    let result = sqlx::query(
        r#"
        UPDATE ops_gateway_instance
        SET node_name = COALESCE($1, node_name),
            ip_address_masked = COALESCE($2, ip_address_masked),
            metadata = $3::jsonb,
            updated_at = CURRENT_TIMESTAMP,
            version = COALESCE(version, 0) + 1
        WHERE tenant_id = $4
          AND organization_id = $5
          AND deleted_at IS NULL
          AND (instance_code = $6 OR id::text = $6)
        "#,
    )
    .bind(command.name)
    .bind(command.ip)
    .bind(metadata)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(&command.node_id)
    .execute(&mut *transaction)
    .await
    .map_err(|error| store_error("failed to update service node", error))?;

    ensure_affected(result.rows_affected(), "service node not found")?;
    transaction
        .commit()
        .await
        .map_err(|error| store_error("failed to commit service node update", error))?;
    load_service_node(
        pool,
        command.subject.tenant_id,
        command.subject.organization_id,
        &command.node_id,
    )
    .await
}

async fn update_service_node_status(
    pool: &PgPool,
    command: UpdateAdminServiceNodeStatusCommand,
) -> DomainResult<AdminServiceNodeItem> {
    let status = status_int(&command.status)?;
    let result = sqlx::query(
        r#"
        UPDATE ops_gateway_instance
        SET status = $1,
            health_status = CASE WHEN $1 = 0 THEN 0 ELSE health_status END,
            updated_at = CURRENT_TIMESTAMP,
            version = COALESCE(version, 0) + 1
        WHERE tenant_id = $2
          AND organization_id = $3
          AND deleted_at IS NULL
          AND (instance_code = $4 OR id::text = $4)
        "#,
    )
    .bind(status)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(&command.node_id)
    .execute(pool)
    .await
    .map_err(|error| store_error("failed to update service node status", error))?;

    ensure_affected(result.rows_affected(), "service node not found")?;
    load_service_node(
        pool,
        command.subject.tenant_id,
        command.subject.organization_id,
        &command.node_id,
    )
    .await
}

async fn delete_service_node(
    pool: &PgPool,
    command: DeleteAdminServiceNodeCommand,
) -> DomainResult<AdminServiceNodeDeleteOutcome> {
    let result = sqlx::query(
        r#"
        UPDATE ops_gateway_instance
        SET status = 0,
            deleted_at = CURRENT_TIMESTAMP,
            deleted_by = $1,
            updated_at = CURRENT_TIMESTAMP,
            version = COALESCE(version, 0) + 1
        WHERE tenant_id = $2
          AND organization_id = $3
          AND deleted_at IS NULL
          AND (instance_code = $4 OR id::text = $4)
        "#,
    )
    .bind(command.subject.operator_id)
    .bind(command.subject.tenant_id)
    .bind(command.subject.organization_id)
    .bind(&command.node_id)
    .execute(pool)
    .await
    .map_err(|error| store_error("failed to delete service node", error))?;

    ensure_affected(result.rows_affected(), "service node not found")?;
    Ok(AdminServiceNodeDeleteOutcome { deleted: true })
}

async fn load_service_node(
    pool: &PgPool,
    tenant_id: i64,
    organization_id: i64,
    node_id: &str,
) -> DomainResult<AdminServiceNodeItem> {
    let row = sqlx::query(
        r#"
        SELECT
            COALESCE(NULLIF(instance_code, ''), id::text) AS service_node_id,
            COALESCE(NULLIF(node_name, ''), NULLIF(host_name, ''), NULLIF(instance_code, ''), uuid) AS service_node_name,
            COALESCE(metadata::text, '{}') AS metadata,
            COALESCE(ip_address_masked, '') AS ip,
            status,
            health_status,
            COALESCE(updated_at::text, created_at::text, '') AS updated_at
        FROM ops_gateway_instance
        WHERE tenant_id = $1
          AND organization_id = $2
          AND deleted_at IS NULL
          AND (instance_code = $3 OR id::text = $3)
        LIMIT 1
        "#,
    )
    .bind(tenant_id)
    .bind(organization_id)
    .bind(node_id)
    .fetch_optional(pool)
    .await
    .map_err(|error| store_error("failed to load service node", error))?
    .ok_or_else(|| DomainError::new("service node not found"))?;

    item_from_row(row)
}

/// Locks the service node row (`FOR UPDATE`) inside the caller's transaction
/// so the subsequent metadata write cannot lose a concurrent operator's edit.
async fn load_metadata_for_update<'a, E>(
    executor: E,
    tenant_id: i64,
    organization_id: i64,
    node_id: &str,
) -> DomainResult<Map<String, Value>>
where
    E: sqlx::Executor<'a, Database = sqlx::Postgres>,
{
    let metadata = sqlx::query(
        r#"
        SELECT COALESCE(metadata::text, '{}') AS metadata
        FROM ops_gateway_instance
        WHERE tenant_id = $1
          AND organization_id = $2
          AND deleted_at IS NULL
          AND (instance_code = $3 OR id::text = $3)
        LIMIT 1
        FOR UPDATE
        "#,
    )
    .bind(tenant_id)
    .bind(organization_id)
    .bind(node_id)
    .fetch_optional(executor)
    .await
    .map_err(|error| store_error("failed to load service node metadata", error))?
    .ok_or_else(|| DomainError::new("service node not found"))?
    .try_get::<String, _>("metadata")
    .map_err(row_error)?;

    Ok(parse_metadata(&metadata))
}

fn item_from_row(row: sqlx::postgres::PgRow) -> DomainResult<AdminServiceNodeItem> {
    let metadata = row
        .try_get::<String, _>("metadata")
        .map_err(row_error)
        .map(|value| parse_metadata(&value))?;
    let configuration = ServiceNodeMetadata::from_map(&metadata);
    Ok(AdminServiceNodeItem {
        id: row.try_get("service_node_id").map_err(row_error)?,
        name: row.try_get("service_node_name").map_err(row_error)?,
        deployment_profile: configuration.deployment_profile,
        base_url: configuration.base_url,
        domains: configuration.domains,
        domain: configuration.domain,
        ip: row.try_get("ip").map_err(row_error)?,
        remark: configuration.remark,
        status: status_label(required_integer_cell(&row, "status")?)?,
        health_status: health_status_label(optional_integer_cell(&row, "health_status"))?,
        updated_at: row.try_get("updated_at").map_err(row_error)?,
    })
}

fn generated_instance_code(name: &str, tenant_id: i64) -> String {
    let suffix = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or_default();
    let slug = name
        .chars()
        .map(|ch| {
            if ch.is_ascii_alphanumeric() {
                ch.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .collect::<String>()
        .trim_matches('-')
        .chars()
        .take(48)
        .collect::<String>();
    format!(
        "service-node-{tenant_id}-{}-{suffix}",
        if slug.is_empty() {
            "node"
        } else {
            slug.as_str()
        }
    )
}

fn optional_status_int(status: Option<&str>) -> DomainResult<Option<i64>> {
    status.map(status_int).transpose()
}

fn status_int(status: &str) -> DomainResult<i64> {
    match status {
        "enabled" => Ok(1),
        "disabled" => Ok(0),
        value => Err(DomainError::new(format!(
            "unsupported service node status: {value}"
        ))),
    }
}

fn status_label(status: i64) -> DomainResult<String> {
    match status {
        1 => Ok("enabled"),
        0 => Ok("disabled"),
        value => Err(DomainError::new(format!(
            "invalid service node status from database row: {value}"
        ))),
    }
    .map(str::to_owned)
}

fn health_status_label(status: Option<i64>) -> DomainResult<String> {
    match status {
        Some(1) => Ok("online"),
        Some(2) => Ok("warning"),
        Some(0) => Ok("offline"),
        None => Ok("unknown"),
        Some(value) => Err(DomainError::new(format!(
            "invalid service node health_status from database row: {value}"
        ))),
    }
    .map(str::to_owned)
}

fn required_integer_cell(row: &sqlx::postgres::PgRow, column: &str) -> DomainResult<i64> {
    optional_integer_cell(row, column)
        .ok_or_else(|| DomainError::new(format!("missing service node {column} from database row")))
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
}

fn ensure_affected(rows_affected: u64, message: &str) -> DomainResult<()> {
    if rows_affected == 0 {
        Err(DomainError::new(message))
    } else {
        Ok(())
    }
}

fn row_error(error: sqlx::Error) -> DomainError {
    DomainError::new(error.to_string())
}

fn store_error(context: &str, error: sqlx::Error) -> DomainError {
    redacted_store_error(context, error)
}

#[cfg(test)]
mod tests {
    const SOURCE: &str = include_str!("admin_service_node_store.rs");

    #[test]
    fn service_node_statements_bind_the_resolved_organization_exactly() {
        let source = SOURCE.split("#[cfg(test)]").next().unwrap_or(SOURCE);
        for widening in [
            "OR tenant_id = 0",
            "OR organization_id = 0",
            "organization_id = '0'",
            "tenant_id IN (",
            "organization_id IN (",
        ] {
            assert!(
                !source.contains(widening),
                "service-node operational records must not widen scope with `{widening}`"
            );
        }
        assert_eq!(3, source.matches("WHERE tenant_id = $1").count());
        assert_eq!(3, source.matches("AND organization_id = $2").count());
        assert_eq!(2, source.matches("AND organization_id = $3").count());
        assert_eq!(1, source.matches("AND organization_id = $5").count());
    }
}
