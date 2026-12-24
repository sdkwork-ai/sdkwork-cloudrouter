//! DB-backed admin model exposure for the open-api `GET /v1/models` list.
//!
//! The admin Models page (`/admin/model`) enables or disables a model by
//! toggling `ai_model.status`. The open-api list therefore reads the enabled
//! catalog keys from PostgreSQL and caches the set for a bounded TTL instead of
//! hitting the database on every request.
//!
//! * TTL: [`SYSTEM_CATALOG_MODEL_EXPOSURE_CACHE_TTL`] (15 minutes). An expired entry
//!   is reloaded from the database on the next request.
//! * Invalidation: the background sdkwork-models catalog sync calls
//!   [`SystemCatalogModelExposureCache::invalidate_all`] after it reconciles the
//!   catalog so a newly added, deprecated or removed model never waits for the
//!   TTL to expire before the list reflects it.
//! * Availability: a failed refresh keeps serving the last known set rather
//!   than silently widening exposure to every catalog model.
//!
//! `ai_model` holds the shared system catalog (`tenant_id = 0`,
//! `organization_id = 0`); the admin status toggle edits those rows, so the
//! cache is intentionally global rather than per caller tenant/organization.
//! It never holds tenant- or organization-owned rows; any tenant-specific model
//! exposure must introduce a scoped cache keyed by both scopes.

use std::collections::BTreeSet;
use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use sqlx::PgPool;

/// How long the admin-enabled catalog key set stays cached.
pub const SYSTEM_CATALOG_MODEL_EXPOSURE_CACHE_TTL: Duration = Duration::from_secs(15 * 60);

/// Future returned by an [`SystemCatalogModelExposureSource`].
pub type SystemCatalogModelExposureFuture<'a, T> =
    Pin<Box<dyn Future<Output = Result<T, String>> + Send + 'a>>;

/// Loads the catalog keys the admin currently enables for the open-api list.
pub trait SystemCatalogModelExposureSource: Send + Sync {
    fn load_enabled_catalog_keys(&self) -> SystemCatalogModelExposureFuture<'_, BTreeSet<String>>;
}

/// PostgreSQL source reading the admin-enabled `ai_model` rows.
///
/// The predicate mirrors the catalog snapshot loader: live system rows whose
/// `status`, release stage, shelf state and routing state all allow serving.
pub struct PostgresSystemCatalogModelExposureSource {
    pool: PgPool,
}

impl PostgresSystemCatalogModelExposureSource {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl SystemCatalogModelExposureSource for PostgresSystemCatalogModelExposureSource {
    fn load_enabled_catalog_keys(&self) -> SystemCatalogModelExposureFuture<'_, BTreeSet<String>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            let keys = sqlx::query_scalar::<_, String>(
                r#"
                SELECT catalog_key
                FROM ai_model
                WHERE tenant_id = 0
                  AND organization_id = 0
                  AND deleted_at IS NULL
                  AND status = 1
                  AND COALESCE(release_stage, 1) IN (1, 2)
                  AND COALESCE(shelf_state, 1) = 1
                  AND COALESCE(routing_state, 1) = 1
                "#,
            )
            .fetch_all(&pool)
            .await
            .map_err(|error| error.to_string())?;
            Ok(keys.into_iter().collect())
        })
    }
}

type Clock = Arc<dyn Fn() -> Instant + Send + Sync>;

struct CachedExposure {
    keys: BTreeSet<String>,
    expires_at: Instant,
}

/// 15-minute TTL cache over the admin-enabled catalog key set.
pub struct SystemCatalogModelExposureCache {
    source: Arc<dyn SystemCatalogModelExposureSource>,
    ttl: Duration,
    clock: Clock,
    entry: Mutex<Option<CachedExposure>>,
}

impl SystemCatalogModelExposureCache {
    pub fn new(source: Arc<dyn SystemCatalogModelExposureSource>) -> Self {
        Self::with_ttl_and_clock(
            source,
            SYSTEM_CATALOG_MODEL_EXPOSURE_CACHE_TTL,
            Arc::new(Instant::now),
        )
    }

    /// Test seam: same semantics with an explicit TTL and monotonic clock.
    pub fn with_ttl_and_clock(
        source: Arc<dyn SystemCatalogModelExposureSource>,
        ttl: Duration,
        clock: Clock,
    ) -> Self {
        Self {
            source,
            ttl,
            clock,
            entry: Mutex::new(None),
        }
    }

    fn now(&self) -> Instant {
        (self.clock)()
    }

    fn lock_entry(&self) -> std::sync::MutexGuard<'_, Option<CachedExposure>> {
        self.entry
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    /// Drops the cached set. Called by the background catalog sync so the next
    /// `/v1/models` request re-reads the database.
    pub fn invalidate_all(&self) {
        *self.lock_entry() = None;
    }

    /// Returns the catalog keys the admin currently enables.
    ///
    /// A failed refresh keeps serving the last known set; only when nothing was
    /// ever loaded does the error propagate to the caller.
    pub async fn enabled_catalog_keys(&self) -> Result<BTreeSet<String>, String> {
        let now = self.now();
        if let Some(entry) = self.lock_entry().as_ref() {
            if now < entry.expires_at {
                return Ok(entry.keys.clone());
            }
        }
        match self.source.load_enabled_catalog_keys().await {
            Ok(keys) => {
                *self.lock_entry() = Some(CachedExposure {
                    keys: keys.clone(),
                    expires_at: now + self.ttl,
                });
                Ok(keys)
            }
            Err(error) => {
                if let Some(stale) = self.lock_entry().as_ref() {
                    tracing::warn!(
                        %error,
                        "open-api model exposure refresh failed; serving the last known admin state"
                    );
                    return Ok(stale.keys.clone());
                }
                Err(error)
            }
        }
    }
}

/// Backward-compatible alias for the former `OpenApiModelExposureCache` name.
/// The cache holds only the platform-global system `ai_model` catalog (`tenant_id = 0`,
/// `organization_id = 0`); it is not a tenant- or organization-owned cache.
pub type OpenApiModelExposureCache = SystemCatalogModelExposureCache;
/// Backward-compatible alias for the former `OpenApiModelExposureSource` name.
#[deprecated(note = "use SystemCatalogModelExposureSource")]
pub trait OpenApiModelExposureSource: SystemCatalogModelExposureSource {}
#[allow(deprecated)]
impl<T: SystemCatalogModelExposureSource + ?Sized> OpenApiModelExposureSource for T {}
/// Backward-compatible alias for the former `OpenApiModelExposureFuture` name.
pub type OpenApiModelExposureFuture<'a, T> = SystemCatalogModelExposureFuture<'a, T>;
/// Backward-compatible alias for the former `PostgresOpenApiModelExposureSource` name.
pub type PostgresOpenApiModelExposureSource = PostgresSystemCatalogModelExposureSource;
/// Backward-compatible alias for the former `OPEN_API_MODEL_EXPOSURE_CACHE_TTL` name.
pub const OPEN_API_MODEL_EXPOSURE_CACHE_TTL: Duration = SYSTEM_CATALOG_MODEL_EXPOSURE_CACHE_TTL;

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};

    struct FakeExposureSource {
        keys: BTreeSet<String>,
        fail: AtomicBool,
        loads: AtomicUsize,
    }

    impl FakeExposureSource {
        fn new(keys: &[&str]) -> Self {
            Self {
                keys: keys.iter().map(|key| (*key).to_owned()).collect(),
                fail: AtomicBool::new(false),
                loads: AtomicUsize::new(0),
            }
        }
    }

    impl SystemCatalogModelExposureSource for FakeExposureSource {
        fn load_enabled_catalog_keys(&self) -> SystemCatalogModelExposureFuture<'_, BTreeSet<String>> {
            self.loads.fetch_add(1, Ordering::SeqCst);
            if self.fail.load(Ordering::SeqCst) {
                return Box::pin(async { Err("database unavailable".to_owned()) });
            }
            let keys = self.keys.clone();
            Box::pin(async move { Ok(keys) })
        }
    }

    #[tokio::test]
    async fn enabled_keys_come_from_the_database_source() {
        let source = Arc::new(FakeExposureSource::new(&[
            "openai/gpt-4o-mini",
            "deepseek/deepseek-flash",
        ]));
        let cache = SystemCatalogModelExposureCache::new(source);
        let keys = cache.enabled_catalog_keys().await.unwrap();
        assert_eq!(
            vec!["deepseek/deepseek-flash".to_owned(), "openai/gpt-4o-mini".to_owned()],
            keys.into_iter().collect::<Vec<_>>()
        );
    }

    #[tokio::test]
    async fn enabled_keys_are_cached_until_ttl_and_invalidation_reloads() {
        let now = Arc::new(Mutex::new(Instant::now()));
        let clock_now = Arc::clone(&now);
        let source = Arc::new(FakeExposureSource::new(&["openai/gpt-4o-mini"]));
        let cache = SystemCatalogModelExposureCache::with_ttl_and_clock(
            Arc::clone(&source) as Arc<dyn SystemCatalogModelExposureSource>,
            Duration::from_secs(900),
            Arc::new(move || *clock_now.lock().unwrap()),
        );
        cache.enabled_catalog_keys().await.unwrap();
        cache.enabled_catalog_keys().await.unwrap();
        assert_eq!(
            1,
            source.loads.load(Ordering::SeqCst),
            "second read must hit the cache"
        );

        // Advance to just before the TTL boundary: still cached.
        *now.lock().unwrap() += Duration::from_secs(899);
        cache.enabled_catalog_keys().await.unwrap();
        assert_eq!(1, source.loads.load(Ordering::SeqCst));

        // Past the 15-minute TTL: reloaded from the database.
        *now.lock().unwrap() += Duration::from_secs(2);
        cache.enabled_catalog_keys().await.unwrap();
        assert_eq!(2, source.loads.load(Ordering::SeqCst));

        // Active invalidation (background sync) reloads immediately.
        cache.invalidate_all();
        cache.enabled_catalog_keys().await.unwrap();
        assert_eq!(3, source.loads.load(Ordering::SeqCst));
    }

    #[tokio::test]
    async fn failed_refresh_serves_the_last_known_set() {
        let now = Arc::new(Mutex::new(Instant::now()));
        let clock_now = Arc::clone(&now);
        let source = Arc::new(FakeExposureSource::new(&["openai/gpt-4o-mini"]));
        let cache = SystemCatalogModelExposureCache::with_ttl_and_clock(
            Arc::clone(&source) as Arc<dyn SystemCatalogModelExposureSource>,
            Duration::from_secs(900),
            Arc::new(move || *clock_now.lock().unwrap()),
        );
        let initial = cache.enabled_catalog_keys().await.unwrap();
        assert_eq!(1, initial.len());

        source.fail.store(true, Ordering::SeqCst);
        *now.lock().unwrap() += Duration::from_secs(901);
        let stale = cache.enabled_catalog_keys().await.unwrap();
        assert_eq!(initial, stale);
    }

    #[tokio::test]
    async fn error_without_a_previous_value_propagates() {
        let source = Arc::new(FakeExposureSource::new(&[]));
        source.fail.store(true, Ordering::SeqCst);
        let cache = SystemCatalogModelExposureCache::new(source);
        assert!(cache.enabled_catalog_keys().await.is_err());
    }
}
