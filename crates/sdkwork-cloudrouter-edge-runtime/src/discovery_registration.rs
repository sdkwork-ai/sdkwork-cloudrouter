//! Process-lifetime registration of the Cloud Router gateway in the
//! sdkwork-discovery HTTP service registry.
//!
//! On startup the gateway registers one instance row (`discovery_service_instance`)
//! with a lease, renews the lease with a heartbeat well before it expires, and
//! deregisters on graceful shutdown. Several processes (a multi-instance or
//! distributed deployment) each register their own `instance_id`; consumers
//! resolve all live rows through `sdkwork_discovery_client` and load-balance by
//! priority / weight / strategy.
//!
//! Registration is optional: without a registry database URL or an advertised
//! endpoint the function returns `Ok(None)` and startup continues with the
//! authored topology (degradation is mandated — a registry outage must not
//! fail the gateway).

use std::time::Duration;

use sdkwork_discovery_client::{
    registry_identity_from_env, HttpInstanceRegistration, HttpRegistry, RegistryError,
};

/// Environment variable naming the advertised external origin of this process
/// (for example `https://api-1.example.com`). Required: a listen bind of
/// `0.0.0.0:18080` is not a dialable target.
pub const ENV_ADVERTISED_ENDPOINT: &str = "SDKWORK_CLOUDROUTER_ADVERTISED_ENDPOINT";
/// Environment variable naming the registry service name (default `cloudrouter`).
pub const ENV_SERVICE_NAME: &str = "SDKWORK_CLOUDROUTER_DISCOVERY_SERVICE_NAME";
/// Optional stable instance id override.
pub const ENV_INSTANCE_ID: &str = "SDKWORK_CLOUDROUTER_DISCOVERY_INSTANCE_ID";
/// Lease TTL in seconds (default 30; heartbeat interval is TTL/3).
pub const ENV_LEASE_TTL_SECONDS: &str = "SDKWORK_CLOUDROUTER_DISCOVERY_LEASE_TTL_SECONDS";
/// Optional expiry-sweep interval in seconds (default 60; `0` disables it).
pub const ENV_REAP_INTERVAL_SECONDS: &str =
    "SDKWORK_CLOUDROUTER_DISCOVERY_REAP_INTERVAL_SECONDS";

const DEFAULT_SERVICE_NAME: &str = "cloudrouter";
const DEFAULT_LEASE_TTL_SECONDS: u64 = 30;
const MIN_LEASE_TTL_SECONDS: u64 = 6;
const MAX_LEASE_TTL_SECONDS: u64 = 600;
const DEFAULT_REAP_INTERVAL_SECONDS: u64 = 60;
const MAX_REAP_INTERVAL_SECONDS: u64 = 3_600;
/// Bounded batch size of one sweep so a large expired backlog never holds a
/// long transaction on the shared registry pool.
const REAP_BATCH_SIZE: u32 = 64;

/// Resolved registration settings for one gateway process.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DiscoveryRegistrationConfig {
    pub database_url: String,
    pub service_name: String,
    pub instance_id: String,
    pub endpoint: String,
    pub version: String,
    pub region: String,
    pub zone: String,
    pub weight: u32,
    pub priority: u32,
    pub lease_ttl_seconds: u64,
    /// How often this process sweeps expired registry rows. `0` disables the sweep
    /// (the discovery control plane remains the authoritative reaper).
    pub reap_interval_seconds: u64,
}

impl DiscoveryRegistrationConfig {
    /// Heartbeat interval: one third of the lease, so two consecutive missed
    /// beats still leave the lease live while a dead process expires quickly.
    pub fn heartbeat_interval(&self) -> Duration {
        Duration::from_millis((self.lease_ttl_seconds * 1000 / 3).max(1_000))
    }

    /// Optional periodic expiry sweep: a disabled interval means the discovery
    /// control plane owns the reaping (embedded deployments keep their rows tidy).
    pub fn reap_interval(&self) -> Option<Duration> {
        (self.reap_interval_seconds > 0)
            .then(|| Duration::from_secs(self.reap_interval_seconds))
    }
}

fn non_empty(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn normalized_endpoint(endpoint: &str) -> Option<String> {
    let endpoint = endpoint.trim().trim_end_matches('/');
    let rest = endpoint
        .strip_prefix("https://")
        .or_else(|| endpoint.strip_prefix("http://"))?;
    if rest.is_empty() || rest.starts_with('/') || rest.contains(char::is_whitespace) {
        return None;
    }
    Some(endpoint.to_owned())
}

/// Derives a stable per-process instance id from the advertised origin, so two
/// processes on different hosts/ports of the same service never collide.
pub fn default_instance_id(endpoint: &str) -> String {
    endpoint
        .trim()
        .trim_end_matches('/')
        .strip_prefix("https://")
        .or_else(|| endpoint.trim().trim_end_matches('/').strip_prefix("http://"))
        .unwrap_or(endpoint.trim())
        .replace('/', "_")
}

/// Reads registration settings from a lookup function (env by default).
///
/// Returns `None` when the registry database URL or the advertised endpoint is
/// missing — the gateway then keeps the authored topology without discovery.
pub fn config_from_lookup(
    lookup: &dyn Fn(&str) -> Option<String>,
    version: &str,
) -> Option<DiscoveryRegistrationConfig> {
    let database_url = non_empty(lookup("SDKWORK_DISCOVERY_DATABASE_URL"))
        .or_else(|| non_empty(lookup("SDKWORK_DATABASE_URL")))?;
    let endpoint = normalized_endpoint(&non_empty(lookup(ENV_ADVERTISED_ENDPOINT))?)?;
    let service_name =
        non_empty(lookup(ENV_SERVICE_NAME)).unwrap_or_else(|| DEFAULT_SERVICE_NAME.to_owned());
    let instance_id = non_empty(lookup(ENV_INSTANCE_ID))
        .unwrap_or_else(|| default_instance_id(&endpoint));
    let lease_ttl_seconds = non_empty(lookup(ENV_LEASE_TTL_SECONDS))
        .and_then(|value| value.parse::<u64>().ok())
        .unwrap_or(DEFAULT_LEASE_TTL_SECONDS)
        .clamp(MIN_LEASE_TTL_SECONDS, MAX_LEASE_TTL_SECONDS);
    let reap_interval_seconds = non_empty(lookup(ENV_REAP_INTERVAL_SECONDS))
        .and_then(|value| value.parse::<u64>().ok())
        .unwrap_or(DEFAULT_REAP_INTERVAL_SECONDS)
        .min(MAX_REAP_INTERVAL_SECONDS);
    Some(DiscoveryRegistrationConfig {
        database_url,
        service_name,
        instance_id,
        endpoint,
        version: version.trim().to_owned(),
        region: non_empty(lookup("SDKWORK_REGION")).unwrap_or_default(),
        zone: non_empty(lookup("SDKWORK_ZONE")).unwrap_or_default(),
        weight: non_empty(lookup("SDKWORK_CLOUDROUTER_DISCOVERY_WEIGHT"))
            .and_then(|value| value.parse::<u32>().ok())
            .unwrap_or(100),
        priority: non_empty(lookup("SDKWORK_CLOUDROUTER_DISCOVERY_PRIORITY"))
            .and_then(|value| value.parse::<u32>().ok())
            .unwrap_or(100),
        lease_ttl_seconds,
        reap_interval_seconds,
    })
}

/// Resolves registration settings from the process environment.
pub fn config_from_env(version: &str) -> Option<DiscoveryRegistrationConfig> {
    config_from_lookup(&|key| std::env::var(key).ok(), version)
}

/// A live registration owned by this process.
pub struct DiscoveryRegistration {
    registry: HttpRegistry,
    config: DiscoveryRegistrationConfig,
    heartbeat: tokio::task::JoinHandle<()>,
    reaper: Option<tokio::task::JoinHandle<()>>,
}

impl DiscoveryRegistration {
    /// Stops the heartbeat and deregisters this instance. Best-effort: a
    /// registry failure is logged and does not fail process shutdown.
    pub async fn shutdown(self) {
        self.heartbeat.abort();
        if let Some(reaper) = self.reaper {
            reaper.abort();
        }
        match self
            .registry
            .deregister(&self.config.service_name, &self.config.instance_id)
            .await
        {
            Ok(_) => tracing::info!(
                service = %self.config.service_name,
                instance = %self.config.instance_id,
                "deregistered from the sdkwork-discovery service registry"
            ),
            Err(error) => tracing::warn!(
                service = %self.config.service_name,
                instance = %self.config.instance_id,
                %error,
                "failed to deregister from the service registry on shutdown"
            ),
        }
    }
}

fn registration_from_config(config: &DiscoveryRegistrationConfig) -> HttpInstanceRegistration {
    let mut registration = HttpInstanceRegistration::serving(
        config.service_name.clone(),
        config.instance_id.clone(),
        config.endpoint.clone(),
        if config.version.is_empty() {
            "unknown".to_owned()
        } else {
            config.version.clone()
        },
        config.lease_ttl_seconds,
    );
    registration.region = config.region.clone();
    registration.zone = config.zone.clone();
    registration.weight = config.weight;
    registration.priority = config.priority;
    registration.metadata.insert(
        "deployment_profile".to_owned(),
        non_empty(std::env::var("SDKWORK_DEPLOYMENT_PROFILE").ok()).unwrap_or_default(),
    );
    registration
}

/// Registers this process and starts the lease heartbeat.
///
/// Returns `Ok(None)` when registration is not configured (no registry database
/// URL / no advertised endpoint). A configured but failing registry is an
/// error the caller may log and continue from (startup must not fail).
pub async fn start_from_env(version: &str) -> Result<Option<DiscoveryRegistration>, String> {
    let Some(config) = config_from_env(version) else {
        return Ok(None);
    };
    start(config).await.map(Some).map_err(|error| error.to_string())
}

/// Registers with an explicit configuration and spawns the heartbeat loop.
pub async fn start(
    config: DiscoveryRegistrationConfig,
) -> Result<DiscoveryRegistration, RegistryError> {
    let registry = HttpRegistry::connect(
        &config.database_url,
        registry_identity_from_env(),
        2,
    )
    .await?;
    registry.ensure_schema().await?;
    let registration = registration_from_config(&config);
    let registered = registry.register(&registration).await?;
    tracing::info!(
        service = %config.service_name,
        instance = %config.instance_id,
        endpoint = %config.endpoint,
        lease_expires_at_ms = registered.expires_at_ms,
        "registered in the sdkwork-discovery service registry"
    );
    let lease_id = registered.lease_id.clone();
    let heartbeat_registry = registry.clone();
    let heartbeat_config = config.clone();
    let heartbeat = tokio::spawn(async move {
        let mut interval = tokio::time::interval(heartbeat_config.heartbeat_interval());
        interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
        // The first tick of `interval` fires immediately; skip it, the fresh
        // registration already owns a full lease.
        interval.tick().await;
        let mut current_lease = lease_id;
        loop {
            interval.tick().await;
            match heartbeat_registry
                .heartbeat(&current_lease, heartbeat_config.lease_ttl_seconds)
                .await
            {
                Ok(Some(_)) => {}
                Ok(None) => {
                    match heartbeat_registry.register(&registration).await {
                        Ok(renewed) => {
                            current_lease = renewed.lease_id;
                            tracing::info!(
                                service = %heartbeat_config.service_name,
                                instance = %heartbeat_config.instance_id,
                                "service registry lease expired; re-registered the instance"
                            );
                        }
                        Err(error) => tracing::warn!(
                            service = %heartbeat_config.service_name,
                            instance = %heartbeat_config.instance_id,
                            %error,
                            "service registry re-registration failed"
                        ),
                    }
                }
                Err(error) => tracing::warn!(
                    service = %heartbeat_config.service_name,
                    instance = %heartbeat_config.instance_id,
                    %error,
                    "service registry heartbeat failed"
                ),
            }
        }
    });
    // Expiry sweep: expired rows are soft-deleted while the lease itself is
    // renewed separately. The sweep is bounded (batch + interval) and optional;
    // failures are logged and retried on the next tick.
    let reaper = config.reap_interval().map(|interval| {
        let reap_registry = registry.clone();
        tokio::spawn(async move {
            let mut ticker = tokio::time::interval(interval);
            ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            ticker.tick().await;
            loop {
                ticker.tick().await;
                match reap_registry.reap_expired(REAP_BATCH_SIZE).await {
                    Ok(0) => {}
                    Ok(count) => tracing::info!(
                        reaped = count,
                        "swept expired instances from the sdkwork-discovery service registry"
                    ),
                    Err(error) => tracing::warn!(
                        %error,
                        "service registry expiry sweep failed; retrying on the next tick"
                    ),
                }
            }
        })
    });
    Ok(DiscoveryRegistration {
        registry,
        config,
        heartbeat,
        reaper,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn lookup(pairs: &[(&str, &str)]) -> impl Fn(&str) -> Option<String> {
        let owned: Vec<(String, String)> = pairs
            .iter()
            .map(|(key, value)| ((*key).to_owned(), (*value).to_owned()))
            .collect();
        move |key: &str| {
            owned
                .iter()
                .find(|(name, _)| name == key)
                .map(|(_, value)| value.clone())
        }
    }

    #[test]
    fn registration_is_optional_without_database_or_advertised_endpoint() {
        assert!(config_from_lookup(&lookup(&[]), "1.0").is_none());
        assert!(config_from_lookup(
            &lookup(&[("SDKWORK_DATABASE_URL", "postgres://local/cloudrouter")]),
            "1.0"
        )
        .is_none());
        assert!(config_from_lookup(
            &lookup(&[
                ("SDKWORK_DATABASE_URL", "postgres://local/cloudrouter"),
                (ENV_ADVERTISED_ENDPOINT, "0.0.0.0:18080"),
            ]),
            "1.0"
        )
        .is_none());
    }

    #[test]
    fn registration_reads_identity_and_lease_from_the_environment() {
        let config = config_from_lookup(
            &lookup(&[
                ("SDKWORK_DISCOVERY_DATABASE_URL", "postgres://discovery/db"),
                ("SDKWORK_DATABASE_URL", "postgres://app/db"),
                (ENV_ADVERTISED_ENDPOINT, "https://api-1.example.com/"),
                (ENV_LEASE_TTL_SECONDS, "45"),
                ("SDKWORK_REGION", "cn-hangzhou"),
                ("SDKWORK_ZONE", "zone-a"),
                ("SDKWORK_CLOUDROUTER_DISCOVERY_WEIGHT", "200"),
                ("SDKWORK_CLOUDROUTER_DISCOVERY_PRIORITY", "10"),
            ]),
            "0.4.20",
        )
        .expect("configured");
        assert_eq!(config.database_url, "postgres://discovery/db");
        assert_eq!(config.service_name, "cloudrouter");
        assert_eq!(config.instance_id, "api-1.example.com");
        assert_eq!(config.endpoint, "https://api-1.example.com");
        assert_eq!(config.lease_ttl_seconds, 45);
        assert_eq!(config.heartbeat_interval(), Duration::from_secs(15));
        assert_eq!(config.weight, 200);
        assert_eq!(config.priority, 10);
        assert_eq!(config.region, "cn-hangzhou");
    }

    #[test]
    fn distinct_endpoints_produce_distinct_instance_ids_and_ttl_is_bounded() {
        let config = config_from_lookup(
            &lookup(&[
                ("SDKWORK_DATABASE_URL", "postgres://app/db"),
                (ENV_ADVERTISED_ENDPOINT, "http://10.0.0.5:18080"),
                (ENV_LEASE_TTL_SECONDS, "1"),
            ]),
            "v1",
        )
        .expect("configured");
        assert_eq!(config.instance_id, "10.0.0.5:18080");
        assert_eq!(config.lease_ttl_seconds, MIN_LEASE_TTL_SECONDS, "ttl is clamped");
        assert_eq!(
            default_instance_id("http://10.0.0.6:18080"),
            "10.0.0.6:18080"
        );
    }

    #[test]
    fn expiry_sweep_interval_defaults_to_60s_and_can_be_disabled_or_bounded() {
        let base = [
            ("SDKWORK_DATABASE_URL", "postgres://app/db"),
            (ENV_ADVERTISED_ENDPOINT, "https://api-1.example.com"),
        ];
        let defaults = config_from_lookup(&lookup(&base), "v1").expect("configured");
        assert_eq!(defaults.reap_interval_seconds, DEFAULT_REAP_INTERVAL_SECONDS);
        assert_eq!(defaults.reap_interval(), Some(Duration::from_secs(60)));

        let disabled = config_from_lookup(
            &lookup(&[
                ("SDKWORK_DATABASE_URL", "postgres://app/db"),
                (ENV_ADVERTISED_ENDPOINT, "https://api-1.example.com"),
                (ENV_REAP_INTERVAL_SECONDS, "0"),
            ]),
            "v1",
        )
        .expect("configured");
        assert_eq!(disabled.reap_interval(), None, "0 disables the sweep");

        let bounded = config_from_lookup(
            &lookup(&[
                ("SDKWORK_DATABASE_URL", "postgres://app/db"),
                (ENV_ADVERTISED_ENDPOINT, "https://api-1.example.com"),
                (ENV_REAP_INTERVAL_SECONDS, "999999"),
            ]),
            "v1",
        )
        .expect("configured");
        assert_eq!(bounded.reap_interval_seconds, MAX_REAP_INTERVAL_SECONDS);
    }
}
