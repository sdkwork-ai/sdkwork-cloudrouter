//! Platform CORS policy document store (`CORS_SPEC.md` §2 layer 3).

use std::future::Future;
use std::pin::Pin;

use crate::domain::DomainResult;
use sdkwork_cloudrouter_http::CorsPolicyDocument;

pub type CorsPolicyStoreFuture<'a, T> = Pin<Box<dyn Future<Output = DomainResult<T>> + Send + 'a>>;

/// Operator scope of one CORS policy save.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CorsPolicySubject {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub operator_id: i64,
    pub operator_type: i32,
}

/// The stored platform document plus its audit metadata.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CorsPolicySnapshot {
    pub document: Option<CorsPolicyDocument>,
    pub version: i64,
    pub applied_at: Option<String>,
}

impl Default for CorsPolicySnapshot {
    fn default() -> Self {
        Self {
            document: None,
            version: 0,
            applied_at: None,
        }
    }
}

/// Persists the platform document as a versioned config snapshot and writes the
/// matching audit record in the same transaction.
#[derive(Debug, Clone)]
pub struct SaveCorsPolicyCommand {
    pub subject: CorsPolicySubject,
    pub document: CorsPolicyDocument,
    pub request_id: String,
    pub requested_at: String,
    pub audit_log_uuid: String,
    pub config_snapshot_uuid: String,
}

pub trait CorsPolicyStore: Send + Sync {
    fn load_platform_document<'a>(&'a self) -> CorsPolicyStoreFuture<'a, CorsPolicySnapshot>;

    fn save_platform_document<'a>(
        &'a self,
        command: SaveCorsPolicyCommand,
    ) -> CorsPolicyStoreFuture<'a, CorsPolicySnapshot>;
}
