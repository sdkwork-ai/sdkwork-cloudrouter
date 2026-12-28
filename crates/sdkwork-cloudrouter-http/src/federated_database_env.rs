use sdkwork_cloudrouter_config::{DatabaseConfig, DatabaseEngine};
use std::path::{Path, PathBuf};

/// Ensures the canonical workspace database env is materialized from application config.
pub fn ensure_workspace_database_env_from_config(database_config: &DatabaseConfig) {
    if std::env::var("SDKWORK_DATABASE_URL")
        .ok()
        .filter(|value| !value.trim().is_empty())
        .is_some()
    {
        return;
    }

    materialize_workspace_database_env(database_config);
}

/// Materialize federated T1 capability env from the active workspace database profile.
///
/// Standalone gateway tests and embedded runtimes pass `DatabaseConfig` directly without
/// exporting `SDKWORK_DATABASE_URL`; invoice and other federated hosts must still
/// resolve the same database URL/engine as the product installer.
const FEDERATED_CAPABILITY_REPO_DIRS: &[(&str, &str)] = &[
    ("ACCOUNT", "sdkwork-account"),
    ("AGENTS", "sdkwork-agents"),
    ("FEEDS", "sdkwork-feeds"),
    ("SKILLS", "sdkwork-skills"),
    ("INVOICE", "sdkwork-invoice"),
    ("LOG", "sdkwork-log"),
    ("MEMBERSHIP", "sdkwork-membership"),
    ("ORDER", "sdkwork-order"),
    ("PAYMENT", "sdkwork-payment"),
    ("PROMOTION", "sdkwork-promotion"),
    ("SHOP", "sdkwork-shop"),
];

pub fn materialize_federated_database_env_from_config(database_config: &DatabaseConfig) {
    materialize_workspace_database_env(database_config);
    materialize_federated_capability_app_roots();
    materialize_federated_commerce_lifecycle_env();
    materialize_federated_feeds_runtime_env();
    materialize_federated_generations_gateway_env();
}

/// Materializes the Cloud Router origin the federated Generations adapters call.
///
/// The Generations provider/asset/delivery adapters are composed into Cloud
/// Router over HTTP (media gateway open-api + asset/storage app-api). They
/// resolve their target from `SDKWORK_GENERATIONS_*` environment keys or the
/// HTTP service registry. In a standalone/all-in-one deployment no `cloudrouter`
/// registry entry is published, and the Cloud Router topology declares its
/// origins under `SDKWORK_CLOUDROUTER_ROUTER_*` keys — not the application-scoped
/// `SDKWORK_GENERATIONS_*` aliases. Without this bridge every image/video/music/
/// voice/sfx command fails closed with an unresolved media-gateway origin
/// (50201) and result asset auto-save is disabled.
///
/// Precedence: an operator's explicit `SDKWORK_GENERATIONS_*` value is never
/// overwritten. Cloud profiles declare a platform API gateway origin, which
/// fronts every API surface; standalone profiles expose the application public
/// ingress (app-api) and open-api listeners directly.
pub fn materialize_federated_generations_gateway_env() {
    let platform = non_empty_env("SDKWORK_CLOUDROUTER_ROUTER_PLATFORM_API_GATEWAY_HTTP_URL");
    let public = non_empty_env("SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_PUBLIC_HTTP_URL");
    let open = non_empty_env("SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_OPEN_HTTP_URL");

    // The app-api (assets, storage delivery policy) lives on the platform
    // gateway in cloud profiles and on the application ingress in standalone.
    if let Some(app_origin) = platform
        .clone()
        .or_else(|| public.clone())
        .or_else(|| open.clone())
    {
        materialize_capability_env_when_unset(
            "SDKWORK_GENERATIONS_PLATFORM_API_GATEWAY_HTTP_URL",
            &app_origin,
        );
        materialize_capability_env_when_unset(
            "SDKWORK_GENERATIONS_CLOUDROUTER_APP_API_BASE_URL",
            &app_origin,
        );
    }

    // The media gateway is the Cloud Router open-api surface: the platform
    // gateway in cloud profiles, the open listener/ingress in standalone ones.
    if let Some(open_origin) = platform.or(open).or(public) {
        materialize_capability_env_when_unset(
            "SDKWORK_GENERATIONS_MEDIA_GATEWAY_BASE_URL",
            &open_origin,
        );
    }
}

fn non_empty_env(key: &str) -> Option<String> {
    std::env::var(key)
        .ok()
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn materialize_federated_feeds_runtime_env() {
    let default_tenant_id = std::env::var("SDKWORK_RTC_HYDRATE_TENANT_ID")
        .ok()
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| "100001".to_owned());
    materialize_capability_env_when_unset(
        "SDKWORK_FEEDS_DEFAULT_TENANT_ID",
        default_tenant_id.as_str(),
    );
}

fn materialize_federated_commerce_lifecycle_env() {
    materialize_capability_env_when_unset("SDKWORK_PAYMENT_FEDERATED_COMMERCE", "true");
}

fn materialize_capability_env_when_unset(key: &str, value: &str) {
    if std::env::var(key)
        .ok()
        .filter(|existing| !existing.trim().is_empty())
        .is_some()
    {
        return;
    }

    // SAFETY: router bootstrap runs sequentially on the main thread before async handlers start.
    unsafe {
        std::env::set_var(key, value);
    }
}

fn materialize_federated_capability_app_roots() {
    let cloud_root = resolve_cloudrouter_app_root();
    for (service_code, repo_dir) in FEDERATED_CAPABILITY_REPO_DIRS {
        materialize_capability_app_root_env(
            service_code,
            sibling_capability_app_root(&cloud_root, repo_dir),
        );
    }
}

fn sibling_capability_app_root(cloud_root: &Path, repo_dir: &str) -> PathBuf {
    cloud_root
        .join("..")
        .join(repo_dir)
        .canonicalize()
        .unwrap_or_else(|_| cloud_root.join("..").join(repo_dir))
}

fn materialize_capability_app_root_env(service_code: &str, app_root: PathBuf) {
    let key = format!("SDKWORK_{service_code}_APP_ROOT");
    if std::env::var(&key)
        .ok()
        .filter(|value| !value.trim().is_empty())
        .is_some()
    {
        return;
    }

    // SAFETY: router bootstrap runs sequentially on the main thread before async handlers start.
    unsafe {
        std::env::set_var(&key, app_root.as_os_str());
    }
}

fn materialize_workspace_database_env(database_config: &DatabaseConfig) {
    // SAFETY: router bootstrap runs sequentially on the main thread before async handlers start.
    unsafe {
        std::env::set_var("SDKWORK_DATABASE_URL", &database_config.url);
        std::env::set_var(
            "SDKWORK_DATABASE_ENGINE",
            match database_config.engine {
                DatabaseEngine::Postgres => "postgres",
                DatabaseEngine::Sqlite => "sqlite",
            },
        );
        std::env::set_var(
            "SDKWORK_DATABASE_MAX_CONNECTIONS",
            database_config.max_connections.to_string(),
        );
    }
}

fn resolve_cloudrouter_app_root() -> PathBuf {
    for key in [
        "SDKWORK_CLOUDROUTER_APP_ROOT",
        "SDKWORK_APP_ROOT",
        "SDKWORK_CLOUDROUTER_ROUTER_APP_ROOT",
    ] {
        if let Ok(value) = std::env::var(key) {
            let trimmed = value.trim();
            if !trimmed.is_empty() {
                return PathBuf::from(trimmed);
            }
        }
    }

    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../..")
        .canonicalize()
        .unwrap_or_else(|_| PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../.."))
}

#[cfg(test)]
mod tests {
    use super::{
        ensure_workspace_database_env_from_config, materialize_federated_commerce_lifecycle_env,
        materialize_federated_generations_gateway_env, materialize_workspace_database_env,
        resolve_cloudrouter_app_root,
    };
    use sdkwork_cloudrouter_config::{DatabaseConfig, DatabaseEngine};
    use std::sync::{Mutex, OnceLock};

    static ENV_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

    #[test]
    fn resolve_cloudrouter_app_root_returns_path() {
        let root = resolve_cloudrouter_app_root();
        assert!(!root.as_os_str().is_empty());
    }

    #[test]
    fn workspace_database_env_preserves_existing_url() {
        let _lock = ENV_LOCK.get_or_init(|| Mutex::new(())).lock().unwrap();
        let prior = std::env::var("SDKWORK_DATABASE_URL").ok();
        std::env::set_var(
            "SDKWORK_DATABASE_URL",
            "postgresql://iam:iam@127.0.0.1:5432/iam",
        );
        let config = DatabaseConfig {
            engine: DatabaseEngine::Postgres,
            url: "postgresql://cloud:cloud@127.0.0.1:5432/cloud".to_owned(),
            max_connections: 5,
        };
        ensure_workspace_database_env_from_config(&config);
        assert_eq!(
            std::env::var("SDKWORK_DATABASE_URL").expect("iam url"),
            "postgresql://iam:iam@127.0.0.1:5432/iam"
        );
        match prior {
            Some(value) => std::env::set_var("SDKWORK_DATABASE_URL", value),
            None => std::env::remove_var("SDKWORK_DATABASE_URL"),
        }
    }

    #[test]
    fn workspace_database_env_materializes_sqlite_process_identity() {
        let _lock = ENV_LOCK.get_or_init(|| Mutex::new(())).lock().unwrap();
        let keys = [
            "SDKWORK_DATABASE_URL",
            "SDKWORK_DATABASE_ENGINE",
            "SDKWORK_DATABASE_MAX_CONNECTIONS",
        ];
        let previous = keys.map(|key| (key, std::env::var(key).ok()));
        for key in keys {
            std::env::remove_var(key);
        }
        let config = DatabaseConfig {
            engine: DatabaseEngine::Sqlite,
            url: "sqlite://target/dev/cloudrouter.sqlite".to_owned(),
            max_connections: 1,
        };

        ensure_workspace_database_env_from_config(&config);

        assert_eq!(std::env::var("SDKWORK_DATABASE_URL").unwrap(), config.url);
        assert_eq!(std::env::var("SDKWORK_DATABASE_ENGINE").unwrap(), "sqlite");
        assert_eq!(
            std::env::var("SDKWORK_DATABASE_MAX_CONNECTIONS").unwrap(),
            "1"
        );
        for (key, value) in previous {
            match value {
                Some(value) => std::env::set_var(key, value),
                None => std::env::remove_var(key),
            }
        }
    }

    #[test]
    fn federated_feeds_runtime_env_materializes_default_tenant_id() {
        let _lock = ENV_LOCK.get_or_init(|| Mutex::new(())).lock().unwrap();
        let key = "SDKWORK_FEEDS_DEFAULT_TENANT_ID";
        let previous = std::env::var(key).ok();
        std::env::remove_var(key);
        std::env::set_var("SDKWORK_RTC_HYDRATE_TENANT_ID", "100001");

        let config = DatabaseConfig {
            engine: DatabaseEngine::Sqlite,
            url: "sqlite://target/dev/cloudrouter.sqlite".to_owned(),
            max_connections: 1,
        };
        super::materialize_federated_database_env_from_config(&config);

        assert_eq!(std::env::var(key).expect("feeds default tenant"), "100001");

        match previous {
            Some(value) => std::env::set_var(key, value),
            None => std::env::remove_var(key),
        }
    }

    #[test]
    fn federated_commerce_lifecycle_uses_database_scoped_env_keys() {
        let _lock = ENV_LOCK.get_or_init(|| Mutex::new(())).lock().unwrap();
        let keys = ["SDKWORK_PAYMENT_FEDERATED_COMMERCE"];
        let previous = keys.map(|key| (key, std::env::var(key).ok()));
        for key in keys {
            std::env::remove_var(key);
        }

        materialize_federated_commerce_lifecycle_env();

        assert_eq!(
            std::env::var("SDKWORK_PAYMENT_FEDERATED_COMMERCE").unwrap(),
            "true"
        );
        for service_code in ["ACCOUNT", "MEMBERSHIP"] {
            assert!(std::env::var(format!(
                "SDKWORK_{service_code}_{}",
                "DATABASE_AUTO_MIGRATE"
            ))
            .is_err());
        }

        for (key, value) in previous {
            match value {
                Some(value) => std::env::set_var(key, value),
                None => std::env::remove_var(key),
            }
        }
    }

    #[test]
    fn federated_generations_gateway_env_bridges_cloud_platform_origin() {
        let _lock = ENV_LOCK.get_or_init(|| Mutex::new(())).lock().unwrap();
        let keys = [
            "SDKWORK_CLOUDROUTER_ROUTER_PLATFORM_API_GATEWAY_HTTP_URL",
            "SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_PUBLIC_HTTP_URL",
            "SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_OPEN_HTTP_URL",
            "SDKWORK_GENERATIONS_MEDIA_GATEWAY_BASE_URL",
            "SDKWORK_GENERATIONS_PLATFORM_API_GATEWAY_HTTP_URL",
            "SDKWORK_GENERATIONS_CLOUDROUTER_APP_API_BASE_URL",
        ];
        let previous = keys.map(|key| (key, std::env::var(key).ok()));
        for key in keys {
            std::env::remove_var(key);
        }
        std::env::set_var(
            "SDKWORK_CLOUDROUTER_ROUTER_PLATFORM_API_GATEWAY_HTTP_URL",
            "https://api.example.test",
        );
        std::env::set_var(
            "SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_PUBLIC_HTTP_URL",
            "https://app.example.test",
        );
        std::env::set_var(
            "SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_OPEN_HTTP_URL",
            "https://open.example.test",
        );

        materialize_federated_generations_gateway_env();

        assert_eq!(
            std::env::var("SDKWORK_GENERATIONS_MEDIA_GATEWAY_BASE_URL").unwrap(),
            "https://api.example.test"
        );
        assert_eq!(
            std::env::var("SDKWORK_GENERATIONS_PLATFORM_API_GATEWAY_HTTP_URL").unwrap(),
            "https://api.example.test"
        );
        assert_eq!(
            std::env::var("SDKWORK_GENERATIONS_CLOUDROUTER_APP_API_BASE_URL").unwrap(),
            "https://api.example.test"
        );
        for (key, value) in previous {
            match value {
                Some(value) => std::env::set_var(key, value),
                None => std::env::remove_var(key),
            }
        }
    }

    #[test]
    fn federated_generations_gateway_env_bridges_standalone_origins_and_keeps_overrides() {
        let _lock = ENV_LOCK.get_or_init(|| Mutex::new(())).lock().unwrap();
        let keys = [
            "SDKWORK_CLOUDROUTER_ROUTER_PLATFORM_API_GATEWAY_HTTP_URL",
            "SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_PUBLIC_HTTP_URL",
            "SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_OPEN_HTTP_URL",
            "SDKWORK_GENERATIONS_MEDIA_GATEWAY_BASE_URL",
            "SDKWORK_GENERATIONS_PLATFORM_API_GATEWAY_HTTP_URL",
            "SDKWORK_GENERATIONS_CLOUDROUTER_APP_API_BASE_URL",
        ];
        let previous = keys.map(|key| (key, std::env::var(key).ok()));
        for key in keys {
            std::env::remove_var(key);
        }
        std::env::set_var(
            "SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_PUBLIC_HTTP_URL",
            "https://router.example.test",
        );
        std::env::set_var(
            "SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_OPEN_HTTP_URL",
            "https://open.router.example.test",
        );
        std::env::set_var(
            "SDKWORK_GENERATIONS_CLOUDROUTER_APP_API_BASE_URL",
            "https://override.example.test",
        );

        materialize_federated_generations_gateway_env();

        assert_eq!(
            std::env::var("SDKWORK_GENERATIONS_MEDIA_GATEWAY_BASE_URL").unwrap(),
            "https://open.router.example.test"
        );
        assert_eq!(
            std::env::var("SDKWORK_GENERATIONS_PLATFORM_API_GATEWAY_HTTP_URL").unwrap(),
            "https://router.example.test"
        );
        assert_eq!(
            std::env::var("SDKWORK_GENERATIONS_CLOUDROUTER_APP_API_BASE_URL").unwrap(),
            "https://override.example.test",
            "an explicit operator override must never be replaced"
        );
        for (key, value) in previous {
            match value {
                Some(value) => std::env::set_var(key, value),
                None => std::env::remove_var(key),
            }
        }
    }

    #[test]
    fn materialize_postgres_workspace_env_preserves_canonical_config_url() {
        let _lock = ENV_LOCK.get_or_init(|| Mutex::new(())).lock().unwrap();
        let keys = [
            "SDKWORK_DATABASE_SCHEMA",
            "SDKWORK_DATABASE_URL",
            "SDKWORK_DATABASE_ENGINE",
            "SDKWORK_DATABASE_MAX_CONNECTIONS",
        ];
        let previous = keys.map(|key| (key, std::env::var(key).ok()));
        std::env::set_var("SDKWORK_DATABASE_SCHEMA", "sdkwork_ai_dev");

        let config = DatabaseConfig {
            engine: DatabaseEngine::Postgres,
            url: "postgresql://sdkwork_ai_dev:secret@127.0.0.1:5432/sdkwork_ai_dev?sslmode=disable"
                .to_owned(),
            max_connections: 5,
        };
        materialize_workspace_database_env(&config);

        assert_eq!(
            std::env::var("SDKWORK_DATABASE_URL").expect("workspace database url"),
            config.url
        );

        for (key, value) in previous {
            match value {
                Some(value) => std::env::set_var(key, value),
                None => std::env::remove_var(key),
            }
        }
    }
}
