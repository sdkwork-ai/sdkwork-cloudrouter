use std::fmt::{Display, Formatter};
use std::future::Future;
use std::pin::Pin;

use super::AdminUpstreamSubject;

pub type AdminUpstreamAccountVerificationFuture<'a> =
    Pin<Box<dyn Future<Output = AdminUpstreamAccountVerificationResult> + Send + 'a>>;

pub type AdminUpstreamAccountVerificationResult =
    Result<AdminUpstreamAccountVerificationItem, AdminUpstreamAccountVerificationError>;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AdminUpstreamAccountVerificationError {
    TargetNotFound,
    UnsupportedProtocol,
    UnsupportedAuthType,
    InvalidConfiguration,
    Internal,
}

impl Display for AdminUpstreamAccountVerificationError {
    fn fmt(&self, formatter: &mut Formatter<'_>) -> std::fmt::Result {
        formatter.write_str(match self {
            Self::TargetNotFound => {
                "active upstream account verification target, endpoint, or credential was not found"
            }
            Self::UnsupportedProtocol => "upstream account verification protocol is not supported",
            Self::UnsupportedAuthType => {
                "upstream account verification authentication type is not supported"
            }
            Self::InvalidConfiguration => "upstream account verification configuration is invalid",
            Self::Internal => "upstream account verification failed internally",
        })
    }
}

impl std::error::Error for AdminUpstreamAccountVerificationError {}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct VerifyAdminUpstreamAccountCommand {
    pub subject: AdminUpstreamSubject,
    pub account_id: i64,
    pub endpoint_id: Option<i64>,
    pub credential_id: Option<i64>,
    pub timeout_ms: u64,
    pub requested_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamAccountVerificationItem {
    pub account_id: i64,
    pub supplier_code: String,
    pub endpoint_id: i64,
    pub credential_id: i64,
    pub success: bool,
    pub status_code: Option<u16>,
    pub latency_ms: u64,
    pub verified_at: String,
    pub message: String,
}

/// Input for a live upstream model catalog lookup.
///
/// `api_key` is an optional request-only draft credential used by creation
/// forms that have not persisted an account yet; when absent, the verifier
/// resolves the stored active credential of `account_id`.
#[derive(Clone, PartialEq, Eq)]
pub struct DiscoverAdminUpstreamModelsCommand {
    pub subject: AdminUpstreamSubject,
    pub supplier_id: i64,
    pub account_id: Option<i64>,
    pub auth_method_code: String,
    pub base_url: String,
    /// Request-only draft credential; never rendered by `Debug`.
    pub api_key: Option<String>,
    pub timeout_ms: u64,
    pub requested_at: String,
}

impl std::fmt::Debug for DiscoverAdminUpstreamModelsCommand {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("DiscoverAdminUpstreamModelsCommand")
            .field("subject", &self.subject)
            .field("supplier_id", &self.supplier_id)
            .field("account_id", &self.account_id)
            .field("auth_method_code", &self.auth_method_code)
            .field("base_url", &self.base_url)
            .field("api_key", &self.api_key.as_ref().map(|_| "[REDACTED]"))
            .field("timeout_ms", &self.timeout_ms)
            .field("requested_at", &self.requested_at)
            .finish()
    }
}

pub type AdminUpstreamModelDiscoveryFuture<'a> =
    Pin<Box<dyn Future<Output = AdminUpstreamModelDiscoveryResult> + Send + 'a>>;

pub type AdminUpstreamModelDiscoveryResult =
    Result<AdminUpstreamModelDiscoveryItem, AdminUpstreamModelDiscoveryError>;

/// Failures a live upstream `GET /v1/models` probe can report.
///
/// The variants carry no upstream body or credential material: the response
/// layer maps them to sanitized problem details.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AdminUpstreamModelDiscoveryError {
    TargetNotFound,
    UnsupportedAuthType,
    InvalidConfiguration,
    /// The upstream answered with a non-success HTTP status.
    UpstreamRejected(u16),
    /// The upstream answered 2xx with a body that is not a model catalog.
    InvalidResponse,
    /// The upstream endpoint could not be reached or timed out.
    UpstreamUnavailable,
    Internal,
}

impl Display for AdminUpstreamModelDiscoveryError {
    fn fmt(&self, formatter: &mut Formatter<'_>) -> std::fmt::Result {
        formatter.write_str(match self {
            Self::TargetNotFound => {
                "active upstream supplier, account, auth method, or credential was not found"
            }
            Self::UnsupportedAuthType => {
                "upstream model discovery authentication type is not supported"
            }
            Self::InvalidConfiguration => "upstream model discovery configuration is invalid",
            Self::UpstreamRejected(401 | 403) => {
                "upstream provider rejected the configured credential"
            }
            Self::UpstreamRejected(404) => "upstream provider does not expose a model catalog",
            Self::UpstreamRejected(408 | 504) => "upstream provider model discovery timed out",
            Self::UpstreamRejected(429) => {
                "upstream provider rate limited the model discovery request"
            }
            Self::UpstreamRejected(500..=599) => "upstream provider is unavailable",
            Self::UpstreamRejected(_) => {
                "upstream provider rejected the model discovery request"
            }
            Self::InvalidResponse => "upstream provider returned an invalid model catalog",
            Self::UpstreamUnavailable => "upstream provider could not be reached",
            Self::Internal => "upstream model discovery failed internally",
        })
    }
}

impl std::error::Error for AdminUpstreamModelDiscoveryError {}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AdminUpstreamModelDiscoveryItem {
    pub supplier_id: i64,
    pub supplier_code: String,
    pub account_id: Option<i64>,
    pub auth_method_code: String,
    pub base_url: String,
    pub models: Vec<String>,
    pub status_code: u16,
    pub latency_ms: u64,
    pub discovered_at: String,
}

pub trait AdminUpstreamAccountVerifier: Send + Sync {
    fn verify_account<'a>(
        &'a self,
        command: VerifyAdminUpstreamAccountCommand,
    ) -> AdminUpstreamAccountVerificationFuture<'a>;

    fn discover_models<'a>(
        &'a self,
        command: DiscoverAdminUpstreamModelsCommand,
    ) -> AdminUpstreamModelDiscoveryFuture<'a>;
}
