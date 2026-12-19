//! Port for the admin "Service Registry" (服务注册中心) console.
//!
//! The registry is the sdkwork-discovery HTTP service registry
//! (`discovery_service_instance`): instances of SDKWork services register a
//! lease, renew it with a heartbeat, and consumers resolve the live targets
//! through `sdkwork_discovery_client`. This port exposes the **control plane**
//! view an operator needs — every registered instance including expired or
//! non-serving ones — plus the same mutations the discovery client performs
//! (register / renew / deregister).

use std::collections::BTreeMap;

use async_trait::async_trait;
use serde::Serialize;

use crate::domain::DomainResult;

/// One registry row as the admin console renders it.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AdminRegistryInstanceItem {
    pub uuid: String,
    pub service_name: String,
    pub instance_id: String,
    pub endpoint: String,
    pub version: String,
    pub region: String,
    pub zone: String,
    pub weight: u32,
    pub priority: u32,
    pub status: String,
    pub metadata_json: String,
    pub lease_id: String,
    pub expires_at_ms: u64,
    pub live: bool,
    pub revision: i64,
    pub created_at: String,
    pub updated_at: String,
}

/// One discoverable target (what a consumer would dial right now).
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AdminRegistryTargetItem {
    pub instance_id: String,
    pub endpoint: String,
    pub priority: u32,
    pub weight: u32,
    pub status: String,
}

/// Command to register (or re-register) an instance.
#[derive(Debug, Clone)]
pub struct RegisterAdminRegistryInstanceCommand {
    pub service_name: String,
    pub instance_id: String,
    pub endpoint: String,
    pub version: String,
    pub region: String,
    pub zone: String,
    pub weight: u32,
    pub priority: u32,
    pub lease_ttl_seconds: u64,
    pub metadata: BTreeMap<String, String>,
}

/// Audit record for one registry mutation (`ops_audit_log`).
#[derive(Debug, Clone)]
pub struct AdminRegistryAuditEntry {
    pub uuid: String,
    pub request_id: String,
    pub tenant_id: i64,
    pub organization_id: i64,
    pub operator_id: i64,
    pub operator_type: i32,
    pub action: &'static str,
    pub target_type: &'static str,
    pub target_id: String,
    pub change_summary: serde_json::Value,
}

/// Result of a register / renew mutation.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AdminRegistryRegistration {
    pub lease_id: String,
    pub instance_id: String,
    pub endpoint: String,
    pub expires_at_ms: u64,
}

#[async_trait]
pub trait AdminServiceRegistryStore: Send + Sync {
    /// One SQL-paginated page of instances plus the total matching row count.
    async fn list_instances(
        &self,
        service_name: Option<&str>,
        search: Option<&str>,
        limit: i64,
        offset: i64,
    ) -> DomainResult<(Vec<AdminRegistryInstanceItem>, i64)>;

    /// Service names that currently have at least one live HTTP instance.
    async fn list_services(&self) -> DomainResult<Vec<String>>;

    /// Live, discoverable targets of one service (what dispatch would pick).
    async fn discover(&self, service_name: &str) -> DomainResult<Vec<AdminRegistryTargetItem>>;

    /// Registers (or re-registers) an instance and returns its lease.
    async fn register(
        &self,
        command: RegisterAdminRegistryInstanceCommand,
    ) -> DomainResult<AdminRegistryRegistration>;

    /// Renews an instance lease by `service_name` + `instance_id`.
    async fn renew(
        &self,
        service_name: &str,
        instance_id: &str,
        lease_ttl_seconds: u64,
    ) -> DomainResult<Option<AdminRegistryRegistration>>;

    /// De-registers an instance (soft delete). Returns whether a row changed.
    async fn deregister(&self, service_name: &str, instance_id: &str) -> DomainResult<bool>;

    /// Writes one admin audit row for a registry mutation.
    async fn record_audit(&self, entry: AdminRegistryAuditEntry) -> DomainResult<()>;
}
