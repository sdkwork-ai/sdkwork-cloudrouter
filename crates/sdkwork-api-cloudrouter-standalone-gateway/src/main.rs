use std::sync::Arc;

use axum::routing::get;
use sdkwork_api_cloudrouter_standalone_gateway::portal::{mount_portal_static, PortalStaticConfig};
use sdkwork_cloudrouter_config::{
    application_audience_allow_list, resolve_deploy_application_id, RedisConfig,
    RequestLimitsConfig,
};
use sdkwork_cloudrouter_security::INTERNAL_GATEWAY_ROUTE_PREFIX;
use sdkwork_iam_web_adapter::{
    build_web_framework_builder_with_open_api_prefixes,
    iam_web_request_context_resolver_from_env_for_audiences, resolve_iam_postgres_pool_from_env,
    IamAuditEmitter, IamSecurityEventEmitter,
};
use sdkwork_web_bootstrap::{
    infra_public_path_prefixes, ApiModuleRegistry, CompositeReadinessCheck,
};
use sdkwork_web_core::{WebEnvironment, WebRequestContextProfile};

// Every vendor prefix that carries a provider-native open-api route. A
// prefix missing here makes `classify_api_surface` return `Unknown`, which the
// web framework rejects with `missing_credentials` (401) *before* routing, so
// the route is unreachable no matter what the manifest declares. Keep this list
// a superset of the top-level segments in
// `sdkwork-api-cloudrouter-assembly::generated_open_http_route_manifest`; the
// `standalone_gateway_open_api_prefixes_cover_every_open_route` test in
// `sdkwork-api-cloudrouter-assembly/src/bootstrap.rs` enforces it.
const OPEN_API_PREFIXES: &[&str] = &[
    "/v1",
    // Official vendor base paths (replace only the host of the vendor's
    // documented base URL). The `/anthropic`, `/google`, ... compatibility
    // namespaces below stay valid unchanged.
    "/v1beta",
    "/upload/v1beta",
    "/ent/v2",
    "/dream-machine/v1",
    "/motion-control",
    "/openapi/v2",
    "/v2beta",
    "/api/v3",
    "/api/v1",
    "/api/paas/v4",
    "/api/anthropic",
    "/api/compatible",
    "/apps/anthropic",
    "/step_plan",
    "/compatible-mode/v1",
    "/openai/v1",
    "/v2/chat",
    "/responses",
    "/alibaba/api/v1",
    "/anthropic/v1",
    "/black_forest_labs/v1",
    "/bytedance/api/v3",
    "/elevenlabs/v1",
    "/google/v1beta",
    "/jimeng/v1",
    "/kling/v1",
    "/luma_ai/dream-machine/v1",
    "/minimax/v1",
    "/mureka/v1",
    "/pixverse/openapi/v2",
    "/runway/v1",
    "/stability_ai/v2beta",
    "/suno/v1",
    "/typesafe/v1",
    "/vidu",
    "/volcengine",
    "/xai/v1",
    "/zhipu/api/paas/v4",
    "/feeds/v3/api",
];

fn main() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    // Windows main-thread stacks default to 1 MiB. The all-in-one assembly
    // chain (in-process upstreams + dependency assemblies + web framework)
    // polls a deep async future graph on the block_on thread, so run the
    // gateway on a dedicated thread with a larger stack.
    std::thread::Builder::new()
        .name("cloudrouter-gateway-main".to_owned())
        .stack_size(16 * 1024 * 1024)
        .spawn(gateway_main)
        .map_err(|error| std::io::Error::other(format!("spawn gateway main thread: {error}")))?
        .join()
        .map_err(|_| std::io::Error::other("gateway main thread panicked"))?
}

#[tokio::main]
async fn gateway_main() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    sdkwork_web_bootstrap::init_tracing_from_env();
    let runtime_toml = sdkwork_cloudrouter_config::RuntimeTomlConfig::from_env_config_file()
        .map_err(std::io::Error::other)?;
    sdkwork_cloudrouter_http::configure_http_metrics_for_runtime(
        env!("CARGO_PKG_NAME"),
        runtime_toml.as_ref(),
        Some("postgresql"),
    )
    .map_err(std::io::Error::other)?;
    // Listener bind precedence lives in the shared component so every SDKWork
    // gateway resolves its bind identically (application bind, then server
    // bind, then the runtime-config value, then the compiled default).
    let application_bind =
        std::env::var("SDKWORK_CLOUDROUTER_APPLICATION_PUBLIC_INGRESS_BIND").ok();
    let server_bind = std::env::var("SDKWORK_CLOUDROUTER_SERVER_BIND").ok();
    let runtime_bind = runtime_toml
        .as_ref()
        .and_then(|config| config.server.bind.as_deref());
    let bind_address = sdkwork_utils_rust::service_base_url::resolve_listener_bind(
        [
            application_bind.as_deref(),
            server_bind.as_deref(),
            runtime_bind,
        ],
        "127.0.0.1:3905",
    );
    let assembly = sdkwork_api_cloudrouter_assembly::assemble_api_router(
        sdkwork_api_cloudrouter_assembly::ApiAssemblyContext::default(),
    )
    .await?;
    let mut portal = PortalStaticConfig::from_env_and_runtime(runtime_toml.as_ref())
        .map_err(std::io::Error::other)?;
    // Commercial license posture (docs/commercial/PRICING.md): community by
    // default, pro/enterprise/oem when a signed license key is configured.
    // The edition is reported in logs and injected into the portal runtime
    // environment so the UI can surface it.
    use sdkwork_cloudrouter_license::{Edition, LicenseStatus};
    let license = sdkwork_cloudrouter_license::resolve_license();
    match &license {
        LicenseStatus::Licensed { info } => tracing::info!(
            tier = %info.tier,
            customer = %info.customer,
            expires_at = ?info.expires_at,
            "cloud router licensed edition",
        ),
        LicenseStatus::Unlicensed => tracing::info!(
            "cloud router community edition (no license key configured; see docs/commercial/LICENSING.md)",
        ),
        LicenseStatus::Invalid { reason } => tracing::warn!(
            %reason,
            "cloud router license is invalid or expired; running community edition",
        ),
    }
    let license_edition: Edition = license.edition();
    if let Some(portal) = &mut portal {
        portal.license_edition = Some(license_edition.as_str().to_owned());
    }
    // No bootstrap Access-Token is issued or injected for the portal runtime
    // script: distributing a signed or session-bound token through an
    // anonymously readable script would publish a live credential to every
    // visitor. Development workstations may opt in to a payload-only token
    // through SDKWORK_CLOUDROUTER_PORTAL_DEV_BOOTSTRAP_TOKEN on the edge server.

    // Application identity anchor (`SDKWORK_DEPLOY_APPLICATION_ID`). IAM makes
    // the installation's deploy application the identity of every access
    // token, so this host's audience allow-list and audit attribution must be
    // that anchor. A missing anchor is a startup failure naming the variable:
    // falling back to the retired IAM runtime app id would boot a gateway whose
    // allow-list can never accept a deployment credential.
    let deploy_application_id = resolve_deploy_application_id()?;
    let audiences = application_audience_allow_list(&deploy_application_id);
    let audience_refs = audiences.iter().map(String::as_str).collect::<Vec<_>>();
    let resolver = iam_web_request_context_resolver_from_env_for_audiences(&audience_refs).await?;
    let environment = sdkwork_cloudrouter_http::resolve_cloud_web_environment_from_process_env();
    let open_api_prefixes = OPEN_API_PREFIXES
        .iter()
        .map(|prefix| (*prefix).to_owned())
        .collect::<Vec<_>>();
    // The IAM adapter helper already excludes open-api prefixes from the
    // gateway surface (gateway_api_prefixes_excluding). Rebuilding the profile
    // below must preserve that exclusion: `/v1` is an open-api prefix here,
    // and reclassifying it as gateway-api would reject the open-api route
    // manifest auth profiles at startup.
    let gateway_api_prefixes = WebRequestContextProfile::default()
        .gateway_api_prefixes
        .into_iter()
        .filter(|prefix| !open_api_prefixes.iter().any(|open| open == prefix))
        .collect::<Vec<_>>();
    // The internal gateway channel (`/internal/v3/gateway/*`) is signed and
    // verified by the invocation pipeline itself (HMAC + replay protection);
    // the web framework must treat it as a public path so its surface
    // classifier does not demand IAM credentials that the channel never
    // carries.
    let mut public_path_prefixes = infra_public_path_prefixes();
    public_path_prefixes.push(INTERNAL_GATEWAY_ROUTE_PREFIX.to_owned());
    // The framework's production default request timeout (30 s) is tighter than
    // this gateway's own provider budget (60 s per hop plus retries, failover
    // and the settlement after-chain). Without an explicit value every long
    // non-streaming completion is terminated by the transport layer with a
    // generic 408 while the provider keeps generating, and the usage/settlement
    // stages never run.
    let request_limits = RequestLimitsConfig::from_env_or_runtime_toml(runtime_toml.as_ref())
        .map_err(|error| {
            std::io::Error::other(format!("invalid request limits configuration: {error}"))
        })?;
    let mut framework = build_web_framework_builder_with_open_api_prefixes(
        resolver,
        assembly.route_manifest.clone(),
        public_path_prefixes.clone(),
        open_api_prefixes.clone(),
    )
    .request_timeout(std::time::Duration::from_millis(
        request_limits.gateway_request_timeout_millis(),
    ))
    .profile(WebRequestContextProfile {
        open_api_prefixes,
        public_path_prefixes,
        gateway_api_prefixes,
        environment: environment.clone(),
        ..WebRequestContextProfile::default()
    })
    .security_policy(sdkwork_cloudrouter_http::cloud_service_security_policy(
        &environment,
    ))
    .metrics_registry(sdkwork_cloudrouter_http::shared_http_metrics_registry())
    .skip_infra_metrics();
    if matches!(environment, WebEnvironment::Prod) {
        let redis = RedisConfig::from_env_or_runtime_toml(runtime_toml.as_ref())?
            .ok_or("production CloudRouter gateway requires Redis")?;
        let postgres_pool = resolve_iam_postgres_pool_from_env()
            .await
            .ok_or("production CloudRouter gateway requires PostgreSQL IAM audit storage")?;
        let store_prefix = "sdkwork:cloudrouter:web";
        framework = framework
            .production_defaults()
            .rate_limit_store(sdkwork_web_bootstrap::shared_rate_limit_store(
                redis.url(),
                format!("{store_prefix}:rate-limit"),
            )?)
            .idempotency_store(sdkwork_web_bootstrap::shared_idempotency_store(
                redis.url(),
                format!("{store_prefix}:idempotency"),
            )?)
            .concurrent_admission_store(sdkwork_web_bootstrap::shared_concurrent_admission_store(
                redis.url(),
                format!("{store_prefix}:concurrent-admission"),
            )?)
            .audit_emitter(Arc::new(IamAuditEmitter::new(
                postgres_pool.as_ref().clone(),
                deploy_application_id.clone(),
                "production",
            )))
            .security_event_emitter(Arc::new(IamSecurityEventEmitter::new(
                postgres_pool.as_ref().clone(),
                "production",
            )));
    }
    // Admin-managed (database) CORS overlay (`CORS_SPEC.md` §2 layer 3). The
    // source merges the stored document onto this process's deployment floor
    // and caches it briefly, so a console save applies without a restart.
    // Without a PostgreSQL database the source is absent and the static floor
    // stays authoritative.
    if let Some(source) = sdkwork_cloudrouter_http::shared_cors_policy_source(
        &sdkwork_cloudrouter_http::cloud_service_security_policy(&environment).cors,
    ) {
        framework = framework.dynamic_cors_policy_source(source);
        // `production_defaults()` already enables the dynamic overlay; every
        // other posture builds with the all-off defaults, so it must opt in
        // explicitly or the edge layer and the pipeline would disagree.
        if !matches!(environment, WebEnvironment::Prod) {
            framework =
                framework.optional_features(sdkwork_web_core::WebFrameworkOptionalFeatures {
                    dynamic_cors_policy: true,
                    ..sdkwork_web_core::WebFrameworkOptionalFeatures::default()
                });
        }
    }
    let mut module_registry = ApiModuleRegistry::new();
    module_registry.add_modules(vec![assembly]);
    let mut composed = module_registry.try_compose("SDKWork Cloud Router API")?;
    let mut readiness_checks = vec![composed.readiness_check.clone()];
    if let Some(portal) = &portal {
        readiness_checks.push(portal.readiness_check());
    }
    composed.readiness_check = Arc::new(CompositeReadinessCheck::new(readiness_checks));
    let api_router = composed
        .into_hosted(framework)
        .router
        .route("/metrics", get(sdkwork_cloudrouter_http::metrics));
    let app = mount_portal_static(api_router, portal);
    let bind_address = bind_address.parse()?;
    println!("sdkwork-api-cloudrouter-standalone-gateway listening on http://{bind_address}");
    sdkwork_web_bootstrap::serve(app, bind_address).await?;
    Ok(())
}
