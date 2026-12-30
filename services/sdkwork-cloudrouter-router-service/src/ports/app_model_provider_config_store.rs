//! Read port for the organization-scoped model-provider configuration served
//! to first-party clients.
//!
//! The document projects the organization's enabled upstream suppliers into
//! the provider routes a local model provider catalog can register. Each
//! provider carries only its server-issued organization-member `ok-` gateway
//! key; upstream credentials and account identifiers are never exposed. The
//! client authenticates to the Cloud Router gateway with that key, and each
//! provider's model ids are the catalog keys the gateway routes.

use std::collections::BTreeMap;
use std::future::Future;
use std::pin::Pin;

use crate::domain::{DomainResult, SessionAccountGroupModality};

pub type AppModelProviderConfigFuture<'a, T> =
    Pin<Box<dyn Future<Output = DomainResult<T>> + Send + 'a>>;

/// Authenticated organization member reading the model-provider configuration.
///
/// `user_id` identifies the signed-in organization member. Server-issued
/// `ok-` gateway keys are scoped to that member's organization and user so
/// organization billing, membership, and seat admission resolve from the same
/// verified subject as every other organization-bound credential.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AppModelProviderConfigSubject {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub user_id: i64,
    /// Optional modality filter (`llm`/`text`, `image`, `video`, `audio`,
    /// `music`). `None` serves every modality.
    pub modality: Option<SessionAccountGroupModality>,
}

/// One model offered by an upstream provider.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppModelProviderModel {
    /// Catalog key used on the wire (`<vendorCode>/<modelId>` when composed).
    pub id: String,
    /// Display name shown in the model picker.
    pub name: String,
    /// Vendor code the model belongs to.
    pub vendor_code: String,
    /// Vendor-local model id.
    pub model_id: String,
}

/// One enabled upstream supplier projected as a local model provider route.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppModelProvider {
    /// Stable pi-ai provider route key (the upstream supplier code, which is
    /// what lets a server declaration override a local profile of the same key).
    pub provider: String,
    /// Upstream supplier code the provider was projected from.
    pub provider_code: String,
    /// Operator-facing provider label.
    pub display_name: String,
    /// Locale code to localized provider/group label.
    pub display_name_i18n: BTreeMap<String, String>,
    /// Supplier classification (`official` or `relay`).
    pub supplier_type: String,
    /// Supplier protocol code selected for the route.
    pub protocol: String,
    /// Wire protocol name understood by the local provider adapter.
    pub api: String,
    /// Presentation order inherited from the supplier.
    pub sort_order: i32,
    /// Upstream supplier id encoded in the provider's `ok-` API key; `0` for
    /// the organization default pool.
    pub upstream_id: String,
    /// Organization-scoped `ok-` gateway API key issued to the authenticated
    /// organization member for this provider route.
    pub api_key: String,
    /// Models the upstream provider serves.
    pub models: Vec<AppModelProviderModel>,
}

/// Versioned model-provider configuration document for one organization.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppModelProviderConfig {
    /// Contract schema version.
    pub schema_version: String,
    /// Content-addressed document version; changes whenever the served
    /// provider or model configuration changes.
    pub version: String,
    /// Most recent source change time (RFC 3339, UTC).
    pub updated_at: String,
    /// Enabled upstream providers in presentation order.
    pub providers: Vec<AppModelProvider>,
}

pub trait AppModelProviderConfigStore: Send + Sync {
    fn load_model_provider_config<'a>(
        &'a self,
        subject: AppModelProviderConfigSubject,
    ) -> AppModelProviderConfigFuture<'a, AppModelProviderConfig>;
}
