//! Organization-scoped client model-provider download strategy port.

use std::collections::BTreeMap;
use std::future::Future;
use std::pin::Pin;

use crate::domain::{DomainError, DomainResult};

/// Reserved provider key that names the organization-level model pool group.
pub const ORGANIZATION_POOL_PROVIDER_KEY: &str = "organization_pool";

pub type AppModelProviderSettingFuture<'a, T> =
    Pin<Box<dyn Future<Output = DomainResult<T>> + Send + 'a>>;

/// How the client loads organization model providers.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ModelProviderDownloadStrategy {
    /// One provider whose id is the organization id, routed through the
    /// organization default account pool with no upstream binding.
    OrganizationPool,
    /// One provider per enabled upstream supplier.
    PerUpstream,
}

impl ModelProviderDownloadStrategy {
    /// Wire value stored in the setting row and returned to clients.
    pub fn as_str(self) -> &'static str {
        match self {
            Self::OrganizationPool => "organization_pool",
            Self::PerUpstream => "per_upstream",
        }
    }

    /// Parse a stored or submitted strategy value.
    pub fn parse(value: &str) -> Option<Self> {
        match value.trim().to_ascii_lowercase().as_str() {
            "organization_pool" => Some(Self::OrganizationPool),
            "per_upstream" => Some(Self::PerUpstream),
            _ => None,
        }
    }
}

/// Authenticated organization scope of one provider setting operation.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AppModelProviderSettingSubject {
    pub tenant_id: i64,
    pub organization_id: i64,
    pub user_id: i64,
}

/// Customized client display name for one model provider group.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppModelProviderGroupName {
    /// Normalized provider code (`organization_pool` for the organization pool).
    pub provider_key: String,
    /// Base display name used when no locale-specific name matches.
    pub display_name: String,
    /// Locale code (e.g. `en-US`, `zh-CN`) to localized display name.
    pub display_name_i18n: BTreeMap<String, String>,
}

/// Stored organization model-provider setting.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppModelProviderSetting {
    pub download_strategy: ModelProviderDownloadStrategy,
    pub groups: Vec<AppModelProviderGroupName>,
}

pub trait AppModelProviderSettingStore: Send + Sync {
    fn load_setting<'a>(
        &'a self,
        subject: AppModelProviderSettingSubject,
    ) -> AppModelProviderSettingFuture<'a, AppModelProviderSetting>;

    /// Save the download strategy and, when `groups` is `Some`, replace the
    /// organization's stored model-group display names. `None` keeps the
    /// existing group names untouched.
    fn update_setting<'a>(
        &'a self,
        subject: AppModelProviderSettingSubject,
        strategy: ModelProviderDownloadStrategy,
        groups: Option<Vec<AppModelProviderGroupName>>,
    ) -> AppModelProviderSettingFuture<'a, AppModelProviderSetting>;
}

/// Fail-closed placeholder store used by router assembly without a database.
pub struct UnavailableAppModelProviderSettingStore;

impl AppModelProviderSettingStore for UnavailableAppModelProviderSettingStore {
    fn load_setting<'a>(
        &'a self,
        _subject: AppModelProviderSettingSubject,
    ) -> AppModelProviderSettingFuture<'a, AppModelProviderSetting> {
        Box::pin(async {
            Err(DomainError::new(
                "model provider setting store is not configured",
            ))
        })
    }

    fn update_setting<'a>(
        &'a self,
        _subject: AppModelProviderSettingSubject,
        _strategy: ModelProviderDownloadStrategy,
        _groups: Option<Vec<AppModelProviderGroupName>>,
    ) -> AppModelProviderSettingFuture<'a, AppModelProviderSetting> {
        Box::pin(async {
            Err(DomainError::new(
                "model provider setting store is not configured",
            ))
        })
    }
}
