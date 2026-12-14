use sdkwork_cloudrouter_config::StartupInstallMode;
use sdkwork_web_core::{
    registered_subdomain_hosts_from_lookup, CorsPolicy, SecurityPolicy, WebEnvironment,
};

fn parse_environment(value: Option<String>) -> WebEnvironment {
    match value
        .as_deref()
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase()
        .as_str()
    {
        "dev" | "development" => WebEnvironment::Dev,
        "test" | "testing" => WebEnvironment::Test,
        // Staging is production-like (startup_install.rs convention): it keeps
        // the strict production posture including production assembly checks.
        "staging" | "prod" | "production" => WebEnvironment::Prod,
        // Demo is an isolated showcase tier, not production-like: it gets the
        // relaxed private-network posture instead of the production assembly
        // requirements (AuditEmitter, Redis stores, tenant-bound resolver).
        "demo" => WebEnvironment::Test,
        // Fail closed: unknown or unset environments keep the strict posture.
        _ => WebEnvironment::Prod,
    }
}

fn first_nonempty_env(keys: &[&str]) -> Option<String> {
    keys.iter().find_map(|key| {
        std::env::var(key)
            .ok()
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty())
    })
}

/// Resolves the canonical Cloud Router web environment.
pub fn resolve_cloud_web_environment_from_process_env() -> WebEnvironment {
    parse_environment(first_nonempty_env(&[
        StartupInstallMode::ENV_ROUTER_ENVIRONMENT,
    ]))
}

/// Cloud Router HTTP service security policy aligned with IAM/Drive dev bootstrap behavior.
///
/// Registered SDKWork desktop WebView and mini program client origins
/// (`app://dsh`, `app://birdcoder`, `dsh-app://app`, `tauri://localhost`,
/// `https://servicewechat.com`, ...) are merged into every environment posture
/// so the shells keep working even when deployment env files omit them.
pub fn cloud_service_security_policy(environment: &WebEnvironment) -> SecurityPolicy {
    let configured_origins = sdkwork_web_bootstrap::cors_allowed_origins_from_process_env();
    let mut security_policy = if matches!(environment, WebEnvironment::Dev | WebEnvironment::Test) {
        SecurityPolicy::default()
    } else {
        SecurityPolicy::production()
    };
    if matches!(environment, WebEnvironment::Dev | WebEnvironment::Test) {
        security_policy.cors = CorsPolicy::development_private_network();
        security_policy
            .cross_site
            .reject_untrusted_state_changing_origins = false;
        security_policy.cross_site.reject_cookie_auth_without_origin = false;
    } else {
        security_policy.cors.allowed_origins = configured_origins;
    }
    security_policy.cors = security_policy
        .cors
        .with_registered_sdkwork_client_origins();
    // Opt-in account-group routing header (`api/openai_auth_token.rs`
    // `ACCOUNT_GROUP_ROUTING_HEADER`). It is a request header, so every
    // environment must approve it explicitly: the development wildcard and the
    // production explicit allow-list are different code paths, and a browser
    // preflight that does not see this header fails before the route runs.
    if !security_policy
        .cors
        .allowed_headers
        .iter()
        .any(|value| value.eq_ignore_ascii_case("x-sdkwork-account-group"))
    {
        security_policy
            .cors
            .allowed_headers
            .push("x-sdkwork-account-group".to_owned());
    }
    apply_cors_env_overrides(&mut security_policy.cors, environment, &|key| {
        std::env::var(key).ok()
    });
    security_policy
}

/// Static-configuration floor for the complete CORS contract.
///
/// The deployment profile (not the console) is the origin-set authority, but it
/// must be able to express the same complete policy shape the stored layer can:
/// methods, request headers, exposed headers, preflight max-age, credentials and
/// Private Network Access. Entries are **added** to the framework defaults, so a
/// profile can extend the gate without restating the whole allow-list.
///
/// Environment keys:
///
/// - `SDKWORK_CORS_ALLOWED_METHODS` (comma separated)
/// - `SDKWORK_CORS_ALLOWED_HEADERS` (comma separated, additive)
/// - `SDKWORK_CORS_EXPOSE_HEADERS` (comma separated, additive)
/// - `SDKWORK_CORS_MAX_AGE` (seconds, 0..=86400)
/// - `SDKWORK_CORS_ALLOW_CREDENTIALS` (`true`/`false`)
/// - `SDKWORK_CORS_ALLOW_PRIVATE_NETWORK` (`true`/`false`)
pub(crate) fn apply_cors_env_overrides(
    cors: &mut CorsPolicy,
    environment: &WebEnvironment,
    lookup: &dyn Fn(&str) -> Option<String>,
) {
    let production_like = matches!(environment, WebEnvironment::Prod);
    if let Some(methods) = lookup("SDKWORK_CORS_ALLOWED_METHODS") {
        for method in methods.split(',') {
            let Ok(method) = method.trim().parse::<axum::http::Method>() else {
                continue;
            };
            if !cors.allowed_methods.contains(&method) {
                cors.allowed_methods.push(method);
            }
        }
    }
    for (key, target) in [
        ("SDKWORK_CORS_ALLOWED_HEADERS", &mut cors.allowed_headers),
        ("SDKWORK_CORS_EXPOSE_HEADERS", &mut cors.expose_headers),
    ] {
        if let Some(headers) = lookup(key) {
            for header in headers.split(',') {
                let header = header.trim();
                if header.is_empty() {
                    continue;
                }
                if header == "*" && production_like {
                    // `WEB_FRAMEWORK_SPEC.md` §12: production keeps an explicit
                    // request-header allowlist; drop the dev wildcard.
                    continue;
                }
                if !target
                    .iter()
                    .any(|known| known.eq_ignore_ascii_case(header))
                {
                    target.push(header.to_owned());
                }
            }
        }
    }
    if let Some(max_age) = lookup("SDKWORK_CORS_MAX_AGE") {
        if let Ok(seconds) = max_age.trim().parse::<u64>() {
            cors.max_age = Some(seconds.min(86_400));
        }
    }
    if let Some(credentials) = lookup("SDKWORK_CORS_ALLOW_CREDENTIALS") {
        if let Some(value) = parse_env_bool(credentials.as_str()) {
            cors.allow_credentials = value;
        }
    }
    if let Some(private_network) = lookup("SDKWORK_CORS_ALLOW_PRIVATE_NETWORK") {
        if let Some(value) = parse_env_bool(private_network.as_str()) {
            cors.allow_private_network = value;
        }
    }
    // Registered sub-domain rule (`CORS_SPEC.md` section 5.1): deployments
    // that opt in via `SDKWORK_CORS_SUBDOMAIN_BASE_DOMAINS` trust every host
    // under those registered bases at the gateway edge. The embedding
    // pipeline must evaluate the same rule or it rejects first-party
    // sub-domain origins (deep-link `platform.<base>` consoles) with a
    // 40301 `failedStage: cors` problem while edge preflights pass.
    match registered_subdomain_hosts_from_lookup(lookup) {
        Ok(Some(hosts)) => match cors.clone().with_registered_subdomain_hosts(hosts) {
            Ok(configured) => *cors = configured,
            Err(error) => {
                tracing::error!(%error, "registered sub-domain CORS hosts are invalid; keeping exact origins");
            }
        },
        Ok(None) => {}
        Err(error) => {
            tracing::error!(%error, "registered sub-domain CORS configuration is invalid; keeping exact origins");
        }
    }
}

fn parse_env_bool(value: &str) -> Option<bool> {
    match value.trim().to_ascii_lowercase().as_str() {
        "1" | "true" | "yes" | "on" => Some(true),
        "0" | "false" | "no" | "off" => Some(false),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::{cloud_service_security_policy, resolve_cloud_web_environment_from_process_env};
    use sdkwork_web_core::CorsPolicy;
    use sdkwork_web_core::WebEnvironment;
    use std::collections::HashMap;

    #[test]
    fn complete_cors_floor_is_configurable_from_the_profile() {
        let mut cors = CorsPolicy::default();
        let values = HashMap::from([
            ("SDKWORK_CORS_ALLOWED_METHODS", "GET,POST,PATCH"),
            ("SDKWORK_CORS_ALLOWED_HEADERS", "x-partner,Authorization"),
            ("SDKWORK_CORS_EXPOSE_HEADERS", "x-trace-id"),
            ("SDKWORK_CORS_MAX_AGE", "7200"),
            ("SDKWORK_CORS_ALLOW_CREDENTIALS", "false"),
            ("SDKWORK_CORS_ALLOW_PRIVATE_NETWORK", "true"),
        ]);
        let lookup = |key: &str| values.get(key).map(|value| (*value).to_owned());
        super::apply_cors_env_overrides(&mut cors, &WebEnvironment::Prod, &lookup);

        assert!(cors.allowed_methods.contains(&axum::http::Method::PATCH));
        assert!(cors
            .allowed_headers
            .iter()
            .any(|header| header.eq_ignore_ascii_case("x-partner")));
        assert!(cors.expose_headers.contains(&"x-trace-id".to_owned()));
        assert_eq!(Some(7200), cors.max_age);
        assert!(!cors.allow_credentials);
        assert!(cors.allow_private_network);
    }

    #[test]
    fn registered_subdomain_env_admits_first_party_subdomain_origins() {
        let mut cors = CorsPolicy::default();
        let values = HashMap::from([
            (
                "SDKWORK_CORS_SUBDOMAIN_BASE_DOMAINS",
                "sdkwork.com,aidaxuesheng.com",
            ),
            ("SDKWORK_CORS_SUBDOMAIN_SCHEMES", "http,https"),
        ]);
        let lookup = |key: &str| values.get(key).map(|value| (*value).to_owned());
        super::apply_cors_env_overrides(&mut cors, &WebEnvironment::Prod, &lookup);

        cors.validate_origin_value("https://platform.aidaxuesheng.com")
            .expect("first-level sub-domain origin must be admitted");
        cors.validate_origin_value("https://deep.sub.aidaxuesheng.com")
            .expect("second-level sub-domain origin must be admitted");
        cors.validate_origin_value("http://platform.aidaxuesheng.com")
            .expect("configured http scheme must be admitted");
        assert!(
            cors.validate_origin_value("https://evil.example.com").is_err(),
            "unregistered base domains must remain rejected"
        );
    }

    #[test]
    fn production_profile_drops_the_wildcard_header_from_config() {
        let mut cors = CorsPolicy::default();
        let values = HashMap::from([("SDKWORK_CORS_ALLOWED_HEADERS", "*")]);
        super::apply_cors_env_overrides(&mut cors, &WebEnvironment::Prod, &|key| {
            values.get(key).map(|value| (*value).to_owned())
        });
        assert!(!cors.allowed_headers.iter().any(|header| header == "*"));
    }

    #[test]
    fn dev_security_policy_allows_private_network_browser_origins() {
        let policy = cloud_service_security_policy(&WebEnvironment::Dev);
        assert!(!policy.cors.allow_all_origins);
        policy
            .cors
            .validate_origin_value("http://192.168.50.12:3901")
            .expect("private-network development origin");
        policy
            .cors
            .validate_origin_value("https://evil.example.com")
            .expect_err("public hostname must remain rejected");
        assert!(!policy.cross_site.reject_untrusted_state_changing_origins);
    }

    #[test]
    fn production_security_policy_rejects_permissive_cors() {
        let policy = cloud_service_security_policy(&WebEnvironment::Prod);
        assert!(!policy.cors.allow_all_origins);
    }

    #[test]
    fn cors_header_gate_carries_no_retired_custom_locale_header() {
        // Locale negotiation is standard-header only (`I18N_SPEC.md` §4): the
        // retired custom locale request header must not survive anywhere in the
        // CORS allow-list. Keeping a dead entry here would silently re-approve a
        // header no compliant client is allowed to send.
        for environment in [
            WebEnvironment::Dev,
            WebEnvironment::Test,
            WebEnvironment::Prod,
        ] {
            let policy = cloud_service_security_policy(&environment);
            assert!(
                !policy
                    .cors
                    .allowed_headers
                    .iter()
                    // Absence assertion only.
                    .any(|value| value.eq_ignore_ascii_case("x-sdkwork-locale")), // i18n-retired-locale-header-allow
                "the retired custom locale header must not be allowed in {environment:?}"
            );
        }
        // Production must never inherit the development wildcard marker.
        let production = cloud_service_security_policy(&WebEnvironment::Prod);
        assert!(
            !production
                .cors
                .allowed_headers
                .iter()
                .any(|value| value == "*"),
            "the production header gate must stay an explicit allow-list"
        );
    }

    #[test]
    fn account_group_routing_header_is_allowed_in_every_environment() {
        // The opt-in `x-sdkwork-account-group` header must survive the CORS
        // preflight in both the development wildcard posture and the production
        // explicit allow-list; otherwise the browser blocks model calls that
        // pin a group before the server ever sees them.
        for environment in [
            WebEnvironment::Dev,
            WebEnvironment::Test,
            WebEnvironment::Prod,
        ] {
            let policy = cloud_service_security_policy(&environment);
            assert!(
                policy
                    .cors
                    .allowed_headers
                    .iter()
                    .any(|value| value.eq_ignore_ascii_case("x-sdkwork-account-group")),
                "the account-group header must be allowed in {environment:?}"
            );
        }
    }

    #[test]
    fn registered_client_origins_are_allowed_in_every_environment() {
        for environment in [
            WebEnvironment::Dev,
            WebEnvironment::Test,
            WebEnvironment::Prod,
        ] {
            let policy = cloud_service_security_policy(&environment);
            for origin in [
                "app://dsh",
                "app://birdcoder",
                "app://sdkwork",
                "dsh-app://app",
                "https://servicewechat.com",
            ] {
                policy
                    .cors
                    .validate_origin_value(origin)
                    .unwrap_or_else(|error| {
                        panic!("{origin} must be allowed in {environment:?}: {error}")
                    });
            }
        }
        // Unregistered custom schemes stay rejected in every posture.
        let dev_policy = cloud_service_security_policy(&WebEnvironment::Dev);
        dev_policy
            .cors
            .validate_origin_value("app://unregistered")
            .expect_err("unregistered custom scheme must stay rejected");
    }

    #[test]
    fn resolve_environment_from_cloud_env_key() {
        unsafe {
            std::env::set_var("SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT", "development");
            std::env::set_var("SDKWORK_CLOUDROUTER_ENVIRONMENT", "production");
        }
        assert_eq!(
            resolve_cloud_web_environment_from_process_env(),
            WebEnvironment::Dev
        );
        unsafe {
            std::env::remove_var("SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT");
            std::env::remove_var("SDKWORK_CLOUDROUTER_ENVIRONMENT");
        }
    }

    #[test]
    fn demo_maps_to_test_not_prod() {
        assert_eq!(
            super::parse_environment(Some("demo".into())),
            WebEnvironment::Test
        );
        assert_eq!(
            super::parse_environment(Some("Demo ".into())),
            WebEnvironment::Test
        );
    }

    #[test]
    fn staging_maps_to_prod_like_development() {
        assert_eq!(
            super::parse_environment(Some("staging".into())),
            WebEnvironment::Prod
        );
        assert_eq!(
            super::parse_environment(Some("prod".into())),
            WebEnvironment::Prod
        );
        assert_eq!(
            super::parse_environment(Some("production".into())),
            WebEnvironment::Prod
        );
    }

    #[test]
    fn unset_or_unknown_environment_fails_closed_to_prod() {
        assert_eq!(super::parse_environment(None), WebEnvironment::Prod);
        assert_eq!(
            super::parse_environment(Some(String::new())),
            WebEnvironment::Prod
        );
        assert_eq!(
            super::parse_environment(Some("wat".into())),
            WebEnvironment::Prod
        );
    }
}
