use sdkwork_cloudrouter_router_service::domain::DomainError;
use sqlx::{PgPool, Row};

use crate::error::{row_error, store_error, RepositoryError, RepositoryResult};
use crate::types::{
    AdminMonitorAlert, AdminMonitorCollection, AdminMonitorNode, AdminMonitorPerformanceDatum,
    AdminMonitorQuery, AdminMonitorReadFuture, AdminMonitorReadStore,
};

#[derive(Debug, Clone)]
pub struct PostgresAdminMonitorReadStore {
    pool: PgPool,
}

impl PostgresAdminMonitorReadStore {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl AdminMonitorReadStore for PostgresAdminMonitorReadStore {
    fn list_monitor_nodes<'a>(
        &'a self,
        query: AdminMonitorQuery,
    ) -> AdminMonitorReadFuture<'a, AdminMonitorCollection<AdminMonitorNode>> {
        Box::pin(async move {
            list_monitor_nodes(&self.pool, query)
                .await
                .map_err(|error| DomainError::new(error.to_string()))
        })
    }

    fn list_monitor_alerts<'a>(
        &'a self,
        query: AdminMonitorQuery,
    ) -> AdminMonitorReadFuture<'a, AdminMonitorCollection<AdminMonitorAlert>> {
        Box::pin(async move {
            list_monitor_alerts(&self.pool, query)
                .await
                .map_err(|error| DomainError::new(error.to_string()))
        })
    }

    fn list_monitor_performance<'a>(
        &'a self,
        query: AdminMonitorQuery,
    ) -> AdminMonitorReadFuture<'a, AdminMonitorCollection<AdminMonitorPerformanceDatum>> {
        Box::pin(async move {
            list_monitor_performance(&self.pool, query)
                .await
                .map_err(|error| DomainError::new(error.to_string()))
        })
    }
}

async fn list_monitor_nodes(
    pool: &PgPool,
    query: AdminMonitorQuery,
) -> RepositoryResult<AdminMonitorCollection<AdminMonitorNode>> {
    let search_pattern = query
        .q
        .as_ref()
        .map(|value| format!("%{}%", value.to_ascii_lowercase()));
    let rows = sqlx::query(
        r#"
        WITH filtered_nodes AS (
            SELECT
                i.id,
                COALESCE(NULLIF(i.node_name, ''), NULLIF(i.host_name, ''), NULLIF(i.instance_code, ''), i.uuid) AS name,
                COALESCE(i.region, '') AS region,
                CASE
                    WHEN COALESCE(i.health_status, 0) = 1 THEN 1
                    WHEN COALESCE(i.health_status, 0) = 2 THEN 2
                    ELSE 0
                END AS health_status,
                COALESCE(i.ip_address_masked, '') AS ip,
                CAST(COALESCE(i.updated_at, i.created_at) AS TEXT) AS updated_at
            FROM ops_gateway_instance i
            WHERE i.tenant_id = $1
              AND i.organization_id = $2
              AND i.status = 1
              AND i.deleted_at IS NULL
              AND (
                  $3::text IS NULL
                  OR LOWER(COALESCE(NULLIF(i.node_name, ''), NULLIF(i.host_name, ''), NULLIF(i.instance_code, ''), i.uuid)) LIKE $4
                  OR LOWER(COALESCE(i.region, '')) LIKE $5
                  OR LOWER(COALESCE(i.ip_address_masked, '')) LIKE $6
              )
        )
        SELECT f.*, t.total
        FROM filtered_nodes f
        CROSS JOIN (SELECT COUNT(*) AS total FROM filtered_nodes) t
        ORDER BY id DESC
        LIMIT $7 OFFSET $8
        "#,
    )
    .bind(query.subject.tenant_id)
    .bind(query.subject.organization_id)
    .bind(search_pattern.as_deref())
    .bind(search_pattern.as_deref())
    .bind(search_pattern.as_deref())
    .bind(search_pattern.as_deref())
    .bind(query.page_size)
    .bind(query.offset)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to list monitor nodes", error))?;

    let total = rows
        .first()
        .map(|row| required_integer_cell(row, "total"))
        .transpose()?
        .unwrap_or(0);
    let items = rows
        .into_iter()
        .map(node_from_row)
        .collect::<RepositoryResult<Vec<_>>>()?;
    Ok(AdminMonitorCollection {
        items,
        total,
        page_no: query.page_no,
        page_size: query.page_size,
    })
}

async fn list_monitor_alerts(
    pool: &PgPool,
    query: AdminMonitorQuery,
) -> RepositoryResult<AdminMonitorCollection<AdminMonitorAlert>> {
    let search_pattern = query
        .q
        .as_ref()
        .map(|value| format!("%{}%", value.to_ascii_lowercase()));
    let rows = sqlx::query(
        r#"
        WITH filtered_alerts AS (
            SELECT
                'node-' || CAST(i.id AS TEXT) AS id,
                CASE WHEN COALESCE(i.health_status, 0) = 0 THEN 3 ELSE 2 END AS severity,
                CASE
                    WHEN COALESCE(i.health_status, 0) = 0 THEN 'Node offline'
                    ELSE 'Node health warning'
                END AS title,
                COALESCE(NULLIF(i.node_name, ''), NULLIF(i.host_name, ''), NULLIF(i.instance_code, ''), i.uuid)
                    || ' reported health status '
                    || CASE WHEN COALESCE(i.health_status, 0) = 0 THEN 'offline' ELSE 'warning' END AS message,
                CAST(COALESCE(i.last_heartbeat_at, i.updated_at, i.created_at) AS TEXT) AS alert_time,
                1 AS alert_status,
                NULL::text AS resolved_at,
                COALESCE(NULLIF(i.instance_code, ''), i.uuid) AS source
            FROM ops_gateway_instance i
            WHERE i.tenant_id = $1
              AND i.organization_id = $2
              AND i.status = 1
              AND i.deleted_at IS NULL
              AND COALESCE(i.health_status, 0) IN (0, 2)
              AND (
                  $3::text IS NULL
                  OR LOWER(COALESCE(NULLIF(i.node_name, ''), NULLIF(i.host_name, ''), NULLIF(i.instance_code, ''), i.uuid)) LIKE $4
                  OR LOWER(COALESCE(NULLIF(i.instance_code, ''), i.uuid)) LIKE $5
                  OR LOWER(CASE
                      WHEN COALESCE(i.health_status, 0) = 0 THEN 'node offline critical'
                      ELSE 'node health warning'
                  END) LIKE $6
              )
        )
        SELECT f.*, t.total
        FROM filtered_alerts f
        CROSS JOIN (SELECT COUNT(*) AS total FROM filtered_alerts) t
        ORDER BY alert_time DESC NULLS LAST, id DESC
        LIMIT $7 OFFSET $8
        "#,
    )
    .bind(query.subject.tenant_id)
    .bind(query.subject.organization_id)
    .bind(search_pattern.as_deref())
    .bind(search_pattern.as_deref())
    .bind(search_pattern.as_deref())
    .bind(search_pattern.as_deref())
    .bind(query.page_size)
    .bind(query.offset)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to list monitor alerts", error))?;

    let total = rows
        .first()
        .map(|row| required_integer_cell(row, "total"))
        .transpose()?
        .unwrap_or(0);
    let items = rows
        .into_iter()
        .map(alert_from_row)
        .collect::<RepositoryResult<Vec<_>>>()?;
    Ok(AdminMonitorCollection {
        items,
        total,
        page_no: query.page_no,
        page_size: query.page_size,
    })
}

async fn list_monitor_performance(
    pool: &PgPool,
    query: AdminMonitorQuery,
) -> RepositoryResult<AdminMonitorCollection<AdminMonitorPerformanceDatum>> {
    let rows = sqlx::query(
        r#"
        WITH filtered_performance AS (
            SELECT
                date_trunc('hour', started_at AT TIME ZONE 'UTC') AS period_start,
                COUNT(*) AS request_count,
                COUNT(*) FILTER (
                    WHERE (http_status IS NOT NULL AND http_status >= 400)
                       OR NULLIF(provider_error_code, '') IS NOT NULL
                       OR error_type IS NOT NULL
                ) AS error_count,
                COALESCE(AVG(latency_ms), 0)::text AS avg_latency_ms
            FROM ai_metering_request_trace
            WHERE tenant_id = $1
              AND organization_id = $2
              AND status = 1
              AND started_at IS NOT NULL
              AND started_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
            GROUP BY date_trunc('hour', started_at AT TIME ZONE 'UTC')
        )
        SELECT
            CAST(period_start AS TEXT) AS period_start,
            request_count,
            error_count,
            avg_latency_ms,
            t.total
        FROM filtered_performance f
        CROSS JOIN (SELECT COUNT(*) AS total FROM filtered_performance) t
        ORDER BY period_start ASC
        LIMIT $3 OFFSET $4
        "#,
    )
    .bind(query.subject.tenant_id)
    .bind(query.subject.organization_id)
    .bind(query.page_size)
    .bind(query.offset)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to list monitor performance", error))?;

    let total = rows
        .first()
        .map(|row| required_integer_cell(row, "total"))
        .transpose()?
        .unwrap_or(0);
    let items = rows
        .into_iter()
        .map(performance_from_row)
        .collect::<RepositoryResult<Vec<_>>>()?;
    Ok(AdminMonitorCollection {
        items,
        total,
        page_no: query.page_no,
        page_size: query.page_size,
    })
}

fn node_from_row(row: sqlx::postgres::PgRow) -> RepositoryResult<AdminMonitorNode> {
    let id = required_integer_cell(&row, "id")?.to_string();
    Ok(AdminMonitorNode {
        id,
        name: row.try_get("name").map_err(row_error)?,
        region: row.try_get("region").map_err(row_error)?,
        status: node_status_label(required_integer_cell(&row, "health_status")?)?,
        ip: row.try_get("ip").map_err(row_error)?,
        updated_at: row.try_get("updated_at").map_err(row_error)?,
    })
}

fn alert_from_row(row: sqlx::postgres::PgRow) -> RepositoryResult<AdminMonitorAlert> {
    Ok(AdminMonitorAlert {
        id: row.try_get("id").map_err(row_error)?,
        severity: severity_label(required_integer_cell(&row, "severity")?)?,
        title: row.try_get("title").map_err(row_error)?,
        message: row.try_get("message").map_err(row_error)?,
        time: row.try_get("alert_time").map_err(row_error)?,
        status: alert_status_label(
            required_integer_cell(&row, "alert_status")?,
            row.try_get::<Option<String>, _>("resolved_at")
                .ok()
                .flatten(),
        ),
        source: row.try_get("source").map_err(row_error)?,
    })
}

fn performance_from_row(
    row: sqlx::postgres::PgRow,
) -> RepositoryResult<AdminMonitorPerformanceDatum> {
    let period_start = row
        .try_get::<String, _>("period_start")
        .map_err(row_error)?;
    Ok(AdminMonitorPerformanceDatum {
        time: format_metric_time(&period_start),
        request_count: required_integer_cell(&row, "request_count")?,
        error_count: required_integer_cell(&row, "error_count")?,
        avg_latency_ms: required_decimal_cell(&row, "avg_latency_ms")?,
    })
}

fn node_status_label(status: i64) -> RepositoryResult<String> {
    match status {
        1 => Ok("online"),
        2 => Ok("warning"),
        0 => Ok("offline"),
        value => Err(RepositoryError::new(format!(
            "invalid monitor health_status from database row: {value}"
        ))),
    }
    .map(str::to_owned)
}

fn severity_label(severity: i64) -> RepositoryResult<String> {
    match severity {
        value if value >= 3 => Ok("critical"),
        2 => Ok("warning"),
        1 => Ok("info"),
        value => Err(RepositoryError::new(format!(
            "invalid monitor severity from database row: {value}"
        ))),
    }
    .map(str::to_owned)
}

fn alert_status_label(status: i64, resolved_at: Option<String>) -> String {
    if resolved_at.is_some() || status == 2 {
        "resolved"
    } else {
        "active"
    }
    .to_owned()
}

fn format_metric_time(value: &str) -> String {
    if value.len() >= 16 && value.as_bytes().get(10) == Some(&b' ') {
        return value[11..16].to_owned();
    }
    if value.len() >= 16 && value.as_bytes().get(10) == Some(&b'T') {
        return value[11..16].to_owned();
    }
    value.to_owned()
}

fn required_integer_cell(row: &sqlx::postgres::PgRow, column: &str) -> RepositoryResult<i64> {
    row.try_get::<Option<i64>, _>(column)
        .ok()
        .flatten()
        .or_else(|| {
            row.try_get::<Option<i32>, _>(column)
                .ok()
                .flatten()
                .map(i64::from)
        })
        .ok_or_else(|| RepositoryError::new(format!("missing monitor {column} from database row")))
}

fn required_decimal_cell(row: &sqlx::postgres::PgRow, column: &str) -> RepositoryResult<f64> {
    row.try_get::<Option<String>, _>(column)
        .ok()
        .flatten()
        .and_then(|value| value.parse().ok())
        .ok_or_else(|| RepositoryError::new(format!("invalid monitor {column} from database row")))
}

#[cfg(test)]
mod tests {
    const SOURCE: &str = include_str!("postgres.rs");

    #[test]
    fn monitor_reads_bind_the_resolved_organization_exactly() {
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
                "monitor operational reads must not widen scope with `{widening}`"
            );
        }
        assert_eq!(2, source.matches("WHERE i.tenant_id = $1").count());
        assert_eq!(2, source.matches("AND i.organization_id = $2").count());
        assert_eq!(1, source.matches("WHERE tenant_id = $1").count());
        assert_eq!(1, source.matches("AND organization_id = $2").count());
        for retired in [
            "ops_metric_snapshot",
            "ops_gateway_heartbeat",
            "ops_alert_event",
        ] {
            assert!(
                !source.contains(retired),
                "monitor reads must not depend on retired projection table `{retired}`"
            );
        }
    }
}
