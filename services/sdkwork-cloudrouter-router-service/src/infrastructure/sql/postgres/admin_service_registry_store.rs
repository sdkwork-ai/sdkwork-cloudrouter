//! PostgreSQL-backed admin store for the sdkwork-discovery HTTP service registry.
//!
//! Wraps `sdkwork_discovery_client::HttpRegistry`, which owns the canonical
//! `discovery_service_instance` SQL (register / heartbeat / deregister /
//! discover) shared with every consuming backend. The admin console therefore
//! reads and mutates the exact rows the discovery resolver serves, instead of
//! a parallel registry table.

use std::collections::BTreeMap;

use async_trait::async_trait;
use sdkwork_discovery_client::{
    registry_identity_from_env, HttpInstanceRegistration, HttpRegistry, RegistryError,
    RegistryStatus,
};
use sqlx::PgPool;

use crate::domain::{DomainError, DomainResult};
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;
use crate::ports::{
    AdminRegistryAuditEntry, AdminRegistryInstanceItem, AdminRegistryRegistration,
    AdminRegistryTargetItem, AdminServiceRegistryStore, RegisterAdminRegistryInstanceCommand,
};

/// Service registry admin store bound to the platform database pool.
pub struct PostgresAdminServiceRegistryStore {
    pool: PgPool,
}

impl PostgresAdminServiceRegistryStore {
    pub fn new(pool: PgPool) -> Self {
        Self {
            pool: registry_pool_or(pool),
        }
    }

    /// Builds a registry scoped to the process's discovery namespace /
    /// environment partition (same identity the resolver and producers use).
    fn registry(&self) -> HttpRegistry {
        HttpRegistry::new(self.pool.clone(), registry_identity_from_env())
    }
}

/// The discovery registry may live in its own database. Registration and every
/// consumer already honour `SDKWORK_DISCOVERY_DATABASE_URL`; the admin control
/// plane must read the same partition instead of the application database.
/// Without that variable (embedded registry hosted in the application schema)
/// the shared application pool is used. A lazily connected pool is created so
/// construction stays synchronous; an unparsable URL keeps the application
/// pool and logs the cause.
fn registry_pool_or(application_pool: PgPool) -> PgPool {
    let url = std::env::var("SDKWORK_DISCOVERY_DATABASE_URL")
        .ok()
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty());
    let Some(url) = url else {
        return application_pool;
    };
    match sqlx::postgres::PgPoolOptions::new()
        .max_connections(2)
        .connect_lazy(&url)
    {
        Ok(pool) => pool,
        Err(error) => {
            tracing::warn!(
                %error,
                "SDKWORK_DISCOVERY_DATABASE_URL is not a usable PostgreSQL URL; \
                 the service registry admin console falls back to the application pool"
            );
            application_pool
        }
    }
}

fn registry_error(context: &str, error: RegistryError) -> DomainError {
    match error {
        RegistryError::InvalidInput(message) => {
            DomainError::bad_request(format!("{context}: {message}"))
        }
        other => {
            tracing::error!(context, "service registry operation failed: {other}");
            DomainError::new(format!("{context}: registry operation failed"))
        }
    }
}

fn status_text(status: RegistryStatus) -> String {
    status.as_str().to_owned()
}

#[async_trait]
impl AdminServiceRegistryStore for PostgresAdminServiceRegistryStore {
    async fn list_instances(
        &self,
        service_name: Option<&str>,
        search: Option<&str>,
        limit: i64,
        offset: i64,
    ) -> DomainResult<(Vec<AdminRegistryInstanceItem>, i64)> {
        let registry = self.registry();
        let (rows, total) = registry
            .list_instances_page(service_name, search, limit, offset)
            .await
            .map_err(|error| registry_error("service registry list", error))?;
        let items = rows
            .into_iter()
            .map(|row| AdminRegistryInstanceItem {
                uuid: row.uuid,
                service_name: row.service_name,
                instance_id: row.instance_id,
                endpoint: row.endpoint,
                version: row.version,
                region: row.region,
                zone: row.zone,
                weight: row.weight,
                priority: row.priority,
                status: status_text(row.status),
                metadata_json: row.metadata_json,
                lease_id: row.lease_id,
                expires_at_ms: row.expires_at_ms,
                live: row.live,
                revision: row.revision,
                created_at: row.created_at,
                updated_at: row.updated_at,
            })
            .collect();
        Ok((items, total))
    }

    async fn list_services(&self) -> DomainResult<Vec<String>> {
        self.registry()
            .discover_services()
            .await
            .map_err(|error| registry_error("service registry services", error))
    }

    async fn discover(&self, service_name: &str) -> DomainResult<Vec<AdminRegistryTargetItem>> {
        let targets = self
            .registry()
            .discover(service_name)
            .await
            .map_err(|error| registry_error("service registry discover", error))?;
        Ok(targets
            .into_iter()
            .map(|target| AdminRegistryTargetItem {
                instance_id: target.instance_id,
                endpoint: target.endpoint,
                priority: target.priority,
                weight: target.weight,
                status: status_text(target.status),
            })
            .collect())
    }

    async fn register(
        &self,
        command: RegisterAdminRegistryInstanceCommand,
    ) -> DomainResult<AdminRegistryRegistration> {
        let metadata: BTreeMap<String, String> = command.metadata;
        let mut registration = HttpInstanceRegistration::serving(
            command.service_name,
            command.instance_id,
            command.endpoint,
            command.version,
            command.lease_ttl_seconds,
        );
        registration.region = command.region;
        registration.zone = command.zone;
        registration.weight = command.weight;
        registration.priority = command.priority;
        registration.metadata = metadata;
        let registered = self
            .registry()
            .register(&registration)
            .await
            .map_err(|error| registry_error("service registry register", error))?;
        Ok(AdminRegistryRegistration {
            lease_id: registered.lease_id,
            instance_id: registered.instance_id,
            endpoint: registered.endpoint,
            expires_at_ms: registered.expires_at_ms,
        })
    }

    async fn renew(
        &self,
        service_name: &str,
        instance_id: &str,
        lease_ttl_seconds: u64,
    ) -> DomainResult<Option<AdminRegistryRegistration>> {
        let registry = self.registry();
        let rows = registry
            .list_instances(Some(service_name))
            .await
            .map_err(|error| registry_error("service registry renew lookup", error))?;
        let Some(instance) = rows.into_iter().find(|row| row.instance_id == instance_id) else {
            return Ok(None);
        };
        let renewed = registry
            .heartbeat(&instance.lease_id, lease_ttl_seconds)
            .await
            .map_err(|error| registry_error("service registry renew", error))?;
        Ok(renewed.map(|registered| AdminRegistryRegistration {
            lease_id: registered.lease_id,
            instance_id: registered.instance_id,
            endpoint: registered.endpoint,
            expires_at_ms: registered.expires_at_ms,
        }))
    }

    async fn deregister(&self, service_name: &str, instance_id: &str) -> DomainResult<bool> {
        self.registry()
            .deregister(service_name, instance_id)
            .await
            .map_err(|error| registry_error("service registry deregister", error))
    }

    async fn record_audit(&self, entry: AdminRegistryAuditEntry) -> DomainResult<()> {
        let id = next_cloud_runtime_id("ops_audit_log")?;
        sqlx::query(
            r#"
            INSERT INTO ops_audit_log
                (uuid, tenant_id, organization_id, action, target_type, target_id, request_id,
                 operator_id, operator_type, change_summary, id)
            VALUES
                ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11)
            "#,
        )
        .bind(&entry.uuid)
        .bind(entry.tenant_id)
        .bind(entry.organization_id)
        .bind(entry.action)
        .bind(entry.target_type)
        .bind(&entry.target_id)
        .bind(&entry.request_id)
        .bind(entry.operator_id)
        .bind(entry.operator_type)
        .bind(entry.change_summary.to_string())
        .bind(id)
        .execute(&self.pool)
        .await
        .map_err(|error| {
            tracing::error!(action = entry.action, "service registry audit write failed: {error}");
            DomainError::new("service registry audit write failed")
        })?;
        Ok(())
    }
}
