//! DB-backed admin model exposure for the open-api `GET /v1/models` list.
//!
//! Operators enable or disable models per product channel in the admin
//! "front-end model configuration" (`ai_model_frontend_channel` /
//! `ai_model_frontend_channel_model`). That document is tenant-scoped, so the
//! open-api list reads the caller tenant's configuration from PostgreSQL and
//! caches it for a bounded TTL instead of hitting the database on every model
//! list request.
//!
//! * TTL: [`OPEN_API_MODEL_EXPOSURE_CACHE_TTL`] (15 minutes). An expired entry
//!   is reloaded from the database on the next request.
//! * Invalidation: the background sdkwork-models catalog sync calls
//!   [`OpenApiModelExposureCache::invalidate_all`] after it reconciles the
//!   catalog so a newly added, deprecated or removed model never waits for the
//!   TTL to expire before the list reflects it.
//! * Availability: a failed refresh keeps serving the last known configuration
//!   rather than silently widening exposure to every catalog model.

use std::collections::{BTreeSet, HashMap};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use sdkwork_models_contract_service::{
    DomainResult, FrontendConfig, FrontendConfigStore, FrontendConfigSubject,
    LoadFrontendConfigQuery,
};

use crate::api::openai_model_listing::OpenAiModelChannel;

/// How long one tenant's admin exposure document stays cached.
pub const OPEN_API_MODEL_EXPOSURE_CACHE_TTL: Duration = Duration::from_secs(15 * 60);

type CacheKey = (i64, i64);
type Clock = Arc<dyn Fn() -> Instant + Send + Sync>;

struct CachedFrontendConfig {
    config: FrontendConfig,
    expires_at: Instant,
}

/// Tenant-scoped 15-minute TTL cache over the admin front-end model config.
pub struct OpenApiModelExposureCache {
    store: Arc<dyn FrontendConfigStore + Send + Sync>,
    ttl: Duration,
    clock: Clock,
    entries: Mutex<HashMap<CacheKey, CachedFrontendConfig>>,
}

impl OpenApiModelExposureCache {
    pub fn new(store: Arc<dyn FrontendConfigStore + Send + Sync>) -> Self {
        Self::with_ttl_and_clock(
            store,
            OPEN_API_MODEL_EXPOSURE_CACHE_TTL,
            Arc::new(Instant::now),
        )
    }

    /// Test seam: same semantics with an explicit TTL and monotonic clock.
    pub fn with_ttl_and_clock(
        store: Arc<dyn FrontendConfigStore + Send + Sync>,
        ttl: Duration,
        clock: Clock,
    ) -> Self {
        Self {
            store,
            ttl,
            clock,
            entries: Mutex::new(HashMap::new()),
        }
    }

    fn now(&self) -> Instant {
        (self.clock)()
    }

    fn lock_entries(&self) -> std::sync::MutexGuard<'_, HashMap<CacheKey, CachedFrontendConfig>> {
        self.entries
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    /// Drops every cached tenant document. Called by the background catalog
    /// sync so the next `/v1/models` request re-reads the database.
    pub fn invalidate_all(&self) {
        self.lock_entries().clear();
    }

    /// Drops one tenant's cached document.
    pub fn invalidate_subject(&self, tenant_id: i64, organization_id: i64) {
        self.lock_entries().remove(&(tenant_id, organization_id));
    }

    /// Returns the cached-or-fresh admin configuration for one tenant scope.
    async fn load_config(
        &self,
        tenant_id: i64,
        organization_id: i64,
    ) -> DomainResult<FrontendConfig> {
        let key = (tenant_id, organization_id);
        let now = self.now();
        if let Some(entry) = self.lock_entries().get(&key) {
            if now < entry.expires_at {
                return Ok(entry.config.clone());
            }
        }

        let subject = FrontendConfigSubject {
            tenant_id,
            organization_id,
            operator_id: 0,
            operator_type: 0,
        };
        match self
            .store
            .load_frontend_config(LoadFrontendConfigQuery {
                subject,
                // Models the catalog retired or removed must never reach the
                // open-api even if an operator has not re-saved the config.
                catalog_backed_only: true,
            })
            .await
        {
            Ok(config) => {
                self.lock_entries().insert(
                    key,
                    CachedFrontendConfig {
                        config: config.clone(),
                        expires_at: now + self.ttl,
                    },
                );
                Ok(config)
            }
            Err(error) => {
                if let Some(stale) = self.lock_entries().get(&key) {
                    tracing::warn!(
                        %error,
                        tenant_id,
                        organization_id,
                        "open-api model exposure refresh failed; serving the last known admin configuration"
                    );
                    return Ok(stale.config.clone());
                }
                Err(error)
            }
        }
    }

    /// Returns the catalog keys the tenant's admin configuration exposes for
    /// one channel.
    ///
    /// * `Ok(None)` — the tenant has not authored a front-end configuration (or
    ///   has no channel with this code), so the caller falls back to the
    ///   catalog classification for the channel.
    /// * `Ok(Some(keys))` — the channel exists; only these catalog keys are
    ///   exposed. A disabled channel yields an empty set.
    pub async fn visible_catalog_keys(
        &self,
        tenant_id: i64,
        organization_id: i64,
        channel: OpenAiModelChannel,
    ) -> DomainResult<Option<BTreeSet<String>>> {
        let config = self.load_config(tenant_id, organization_id).await?;
        if config.channels.is_empty() {
            return Ok(None);
        }
        let Some(configured) = config
            .channels
            .iter()
            .find(|candidate| candidate.channel_code.eq_ignore_ascii_case(channel.as_str()))
        else {
            return Ok(None);
        };
        if !configured.enabled {
            return Ok(Some(BTreeSet::new()));
        }
        Ok(Some(
            configured
                .models
                .iter()
                .filter(|model| model.visible)
                .map(|model| model.catalog_key.clone())
                .collect(),
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sdkwork_models_contract_service::{
        DomainError, FrontendChannel, FrontendChannelModel, ReplaceFrontendConfigCommand,
    };
    use std::sync::atomic::{AtomicUsize, Ordering};

    struct FakeConfigStore {
        channels: Vec<FrontendChannel>,
        loads: AtomicUsize,
    }

    impl FrontendConfigStore for FakeConfigStore {
        fn load_frontend_config<'a>(
            &'a self,
            _query: LoadFrontendConfigQuery,
        ) -> sdkwork_models_contract_service::FrontendConfigFuture<'a, FrontendConfig> {
            self.loads.fetch_add(1, Ordering::SeqCst);
            let channels = self.channels.clone();
            Box::pin(async move { Ok(FrontendConfig { revision: 1, channels }) })
        }

        fn replace_frontend_config<'a>(
            &'a self,
            _command: ReplaceFrontendConfigCommand,
        ) -> sdkwork_models_contract_service::FrontendConfigFuture<'a, FrontendConfig> {
            Box::pin(async move { Err(DomainError::new("read-only test store")) })
        }
    }

    fn channel(code: &str, enabled: bool, models: &[(&str, bool)]) -> FrontendChannel {
        FrontendChannel {
            channel_code: code.to_owned(),
            display_name: code.to_owned(),
            display_name_i18n: serde_json::json!({}),
            description: None,
            enabled,
            sort_order: 0,
            default_catalog_key: None,
            capability_codes: Vec::new(),
            config: serde_json::json!({}),
            schema_version: "1.0.0".to_owned(),
            revision: 1,
            models: models
                .iter()
                .map(|(catalog_key, visible)| FrontendChannelModel {
                    catalog_key: (*catalog_key).to_owned(),
                    model_id: None,
                    visible: *visible,
                    featured: false,
                    sort_order: 0,
                    badge: None,
                    config: serde_json::json!({}),
                })
                .collect(),
            fields: Vec::new(),
        }
    }

    #[tokio::test]
    async fn visible_keys_come_from_visible_models_of_the_enabled_channel() {
        let store = Arc::new(FakeConfigStore {
            channels: vec![channel(
                "llm",
                true,
                &[("openai/gpt-4o-mini", true), ("openai/gpt-4o", false)],
            )],
            loads: AtomicUsize::new(0),
        });
        let cache = OpenApiModelExposureCache::new(store);
        let keys = cache
            .visible_catalog_keys(100001, 0, OpenAiModelChannel::Llm)
            .await
            .unwrap()
            .expect("configured channel");
        assert_eq!(
            vec!["openai/gpt-4o-mini".to_owned()],
            keys.into_iter().collect::<Vec<_>>()
        );
    }

    #[tokio::test]
    async fn missing_channel_and_missing_config_fall_back_to_catalog() {
        let store = Arc::new(FakeConfigStore {
            channels: vec![channel("llm", true, &[("openai/gpt-4o-mini", true)])],
            loads: AtomicUsize::new(0),
        });
        let cache = OpenApiModelExposureCache::new(store);
        assert!(cache
            .visible_catalog_keys(1, 0, OpenAiModelChannel::Video)
            .await
            .unwrap()
            .is_none());

        let empty_store = Arc::new(FakeConfigStore {
            channels: Vec::new(),
            loads: AtomicUsize::new(0),
        });
        let empty_cache = OpenApiModelExposureCache::new(empty_store);
        assert!(empty_cache
            .visible_catalog_keys(1, 0, OpenAiModelChannel::Llm)
            .await
            .unwrap()
            .is_none());
    }

    #[tokio::test]
    async fn disabled_channel_exposes_no_model() {
        let store = Arc::new(FakeConfigStore {
            channels: vec![channel("video", false, &[("bytedance/seedance", true)])],
            loads: AtomicUsize::new(0),
        });
        let cache = OpenApiModelExposureCache::new(store);
        let keys = cache
            .visible_catalog_keys(1, 0, OpenAiModelChannel::Video)
            .await
            .unwrap()
            .expect("configured channel");
        assert!(keys.is_empty());
    }

    #[tokio::test]
    async fn config_is_cached_until_ttl_and_invalidation_reloads() {
        let now = Arc::new(Mutex::new(Instant::now()));
        let clock_now = Arc::clone(&now);
        let store = Arc::new(FakeConfigStore {
            channels: vec![channel("llm", true, &[("openai/gpt-4o-mini", true)])],
            loads: AtomicUsize::new(0),
        });
        let cache = OpenApiModelExposureCache::with_ttl_and_clock(
            Arc::clone(&store) as Arc<dyn FrontendConfigStore + Send + Sync>,
            Duration::from_secs(900),
            Arc::new(move || *clock_now.lock().unwrap()),
        );
        cache.visible_catalog_keys(1, 0, OpenAiModelChannel::Llm).await.unwrap();
        cache.visible_catalog_keys(1, 0, OpenAiModelChannel::Llm).await.unwrap();
        assert_eq!(1, store.loads.load(Ordering::SeqCst), "second read must hit the cache");

        // Advance to just before the TTL boundary: still cached.
        *now.lock().unwrap() += Duration::from_secs(899);
        cache.visible_catalog_keys(1, 0, OpenAiModelChannel::Llm).await.unwrap();
        assert_eq!(1, store.loads.load(Ordering::SeqCst));

        // Past the 15-minute TTL: reloaded from the database.
        *now.lock().unwrap() += Duration::from_secs(2);
        cache.visible_catalog_keys(1, 0, OpenAiModelChannel::Llm).await.unwrap();
        assert_eq!(2, store.loads.load(Ordering::SeqCst));

        // Active invalidation (background sync) reloads immediately.
        cache.invalidate_all();
        cache.visible_catalog_keys(1, 0, OpenAiModelChannel::Llm).await.unwrap();
        assert_eq!(3, store.loads.load(Ordering::SeqCst));
    }
}
