use std::num::NonZeroUsize;
use std::sync::{Arc, OnceLock};

use crate::gateway_balance_account::PostgresGatewayBalanceStore;
use crate::gateway_billing_account::PostgresGatewayBillingStore;
use crate::iam_auth_token_authenticator::IamAuthTokenAuthenticator;
use crate::iam_auth_token_cache::resolve_auth_token_cache;
use axum::Router;
use sdkwork_account_repository_sqlx::PostgresCommerceAccountStore;
use sdkwork_cloudrouter_config::{
    ensure_no_known_default_secret_material, ApiKeySecurityConfig, AppSessionConfig,
    DatabaseConfig, DatabaseEngine, DeploymentMode, DeploymentRuntime,
    InternalGatewaySecurityConfig, ProviderAdapterConfig, ProviderAdapterManifestDiscoveryConfig,
    ProviderRelayConfig, ProviderSecretMapConfig, RedisConfig, RequestLimitsConfig,
    RuntimeConfigProfile, RuntimeTomlConfig, SecretHygienePosture, StartupInstallMode,
    TrustedSubjectConfig, UpstreamCredentialSecurityConfig,
};
use sdkwork_cloudrouter_database_host::bootstrap_cloud_router_database;
use sdkwork_cloudrouter_http::QueryStringApiKeyPolicy;
use sdkwork_cloudrouter_provider_adapter_contract::{normalize_adapter_path, AdapterRouteStatus};
use sdkwork_cloudrouter_provider_adapter_http::ProviderAdapterHttpClient;
use sdkwork_cloudrouter_provider_adapter_registry::{
    ProviderAdapterRegistry, ProviderAdapterRouteConfig,
};
use sdkwork_cloudrouter_router_service::api::{
    GatewayBalanceStore, OpenAiAuthTokenAuthenticator, OpenAiInvocationPluginRef,
    OpenAiRuntimeFailureStrategy, OpenAiRuntimeRouteConfig,
};
use sdkwork_cloudrouter_router_service::application::{
    catalog_refresh_snapshot_due, resolve_payment_reconciliation_worker_config,
    resolve_upstream_credential_rotation_config, resolve_usage_retention_config,
    resolve_usage_settlement_worker_config, ApiKeySecretHasher, CatalogRefreshDecisionState,
    GatewayAccountingRetryHealth, GatewayAccountingRetryWorker, GatewayAccountingRetryWorkerConfig,
    SystemCatalogModelExposureCache, PostgresSystemCatalogModelExposureSource,
    PaymentReconciliationRuntimeStore, PaymentReconciliationWorker,
    PaymentReconciliationWorkerConfig, RetryingGatewayUsageRecorder, RuntimeCacheManager,
    RuntimeInvocationReaper, RuntimeInvocationReaperConfig, RuntimeStreamBus,
    SqlGenerationsPricingEstimator, TenantInflightConfig, UpstreamCredentialRotationConfig,
    UpstreamCredentialRotationWorker,
    UpstreamCredentialSecretCodec, UsageRetentionConfig, UsageRetentionWorker,
    UsageSettlementWorker, UsageSettlementWorkerConfig,
};
use sdkwork_cloudrouter_router_service::domain::{
    ProviderRetryPolicy, DEFAULT_PROVIDER_CIRCUIT_BREAKER_RECOVERY_WINDOW_SECONDS,
    DEFAULT_PROVIDER_RETRY_ATTEMPTS, DEFAULT_RETRYABLE_PROVIDER_STATUS_CODES,
};
use sdkwork_cloudrouter_router_service::infrastructure::crypto::{
    HmacSha256ApiKeySecretHasher, RingAeadCredentialSecretCodec,
};
use sdkwork_cloudrouter_router_service::infrastructure::provider::{
    AdapterAwareChatCompletionRelay, AdapterAwareChatCompletionStreamRelay,
    AdapterAwareEmbeddingsRelay, AdapterAwareResponsesRelay, OpenAiCompatibleChatCompletionRelay,
    OpenAiCompatibleChatCompletionStreamRelay, OpenAiCompatibleEmbeddingsRelay,
    OpenAiCompatibleResponsesRelay, OpenAiCompatibleResponsesStreamRelay,
    ProviderRelayHttpPoolConfig, ProviderResponseMemoryBudget,
    RefreshableProviderSecretMapResolver, SecretRefOpenAiCompatibleChatCompletionRelay,
    SecretRefOpenAiCompatibleChatCompletionStreamRelay, SecretRefOpenAiCompatibleEmbeddingsRelay,
    SecretRefOpenAiCompatibleResponsesRelay, SecretRefOpenAiCompatibleResponsesStreamRelay,
    UpstreamProviderEndpoint, DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
    DEFAULT_PROVIDER_RESPONSE_MEMORY_BUDGET_BYTES, DEFAULT_PROVIDER_RESPONSE_TIMEOUT_MILLIS,
    DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT_MILLIS, MAX_PROVIDER_RESPONSE_MAX_BYTES,
    MAX_PROVIDER_RESPONSE_MEMORY_BUDGET_BYTES,
};
use sdkwork_cloudrouter_router_service::infrastructure::sql::catalog::{
    RefreshableSqlPricingCatalog, SqlPricingCatalogSnapshotSummary,
};
use sdkwork_cloudrouter_router_service::infrastructure::sql::installer::{
    CatalogRefreshOptions, DatabaseInstallError, DatabaseInstaller,
};
use sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::{
    PostgresAdminUpstreamAccountVerifier, PostgresAsyncUsageTaskStore, PostgresCatalogLoadError,
    PostgresGatewayUsageRecorder, PostgresPaymentReconciliationRuntimeStore,
    PostgresPricingCatalogLoader, PostgresRoutingDecisionLogRecorder,
    PostgresRuntimeInvocationReaperStore, PostgresUpstreamCredentialRotationStore,
    PostgresUpstreamHealthRecorder, PostgresUsageRetentionStore, PostgresUsageSettlementStore,
};
use sdkwork_cloudrouter_router_service::infrastructure::{
    InMemoryGatewayAccountingRetryQueue, OsApiKeySecretGenerator, RedisGatewayAccountingRetryQueue,
};
use sdkwork_cloudrouter_router_service::ports::{
    AdminUpstreamAccountVerifier, AdminUpstreamSubject, AsyncUsageTaskStore, ChatCompletionRelay,
    ChatCompletionStreamRelay, EmbeddingsRelay, GatewayAccountingRecordContext,
    GatewayAccountingRetryQueue, GatewayBillingStore, GatewayRequestTraceCommand,
    GatewayTraceAttribution, GatewayUsageRecordCommand, GatewayUsageRecordFuture,
    GatewayUsageRecorder, ProviderSecretResolver, ResponsesRelay, ResponsesStreamRelay,
    RoutingDecisionLogRecorder, StickyRouteStore, UpstreamAccountRouteCatalog,
    UpstreamCredentialRotationStore, UpstreamHealthRecorder, UsageRetentionStore,
    UsageSettlementStore, VerifyAdminUpstreamAccountCommand,
};
use sdkwork_cloudrouter_router_service::ports::{
    RuntimeInvocationReaperStore, RuntimeRegionSettingsStore,
};
use sdkwork_cloudrouter_security::{
    redact_error_message, InMemoryInternalGatewayReplayStore, InternalGatewayReplayStore,
    InternalGatewayRequestVerifier,
};
use sdkwork_models_catalog_repository_sqlx::PostgresModelCatalogAdminStore;
use sqlx::{PgPool, Row};
use tokio::sync::Notify;
use tokio::time::{sleep, Duration};

use crate::call_chain::CallChainInterceptor;
use crate::edge_server::EdgeInProcessUpstreams;
use crate::internal_gateway_replay_store::RedisInternalGatewayReplayStore;
use crate::invocation_sticky_store::InvocationStickyObjectRouteStore;
use crate::router;
use crate::router_with_database_status_and_passthrough_placeholder;
use crate::InvocationHttpDispatcher;
use crate::MockAwareInvocationDispatcher;
use sdkwork_agents_tool_cloudrouter::{
    install_embedded_cloudrouter_surface, EmbeddedSurfaceDispatcher,
};
use tower::ServiceExt;
use sdkwork_cloudrouter_mock_vendor::{MockVendorEngine, MockVendorOptions};
use sdkwork_cloudrouter_router_service::ports::InvocationDispatcher;

type ApiKeyHasher = Arc<dyn ApiKeySecretHasher + Send + Sync>;
type CredentialCodec = Arc<dyn UpstreamCredentialSecretCodec + Send + Sync>;
type ChatRelay = Arc<dyn ChatCompletionRelay + Send + Sync>;
type ChatStreamRelay = Arc<dyn ChatCompletionStreamRelay + Send + Sync>;
type EmbeddingRelay = Arc<dyn EmbeddingsRelay + Send + Sync>;
type ResponseRelay = Arc<dyn ResponsesRelay + Send + Sync>;
type ResponseStreamRelay = Arc<dyn ResponsesStreamRelay + Send + Sync>;
type UsageRecorder = Arc<dyn GatewayUsageRecorder + Send + Sync>;
type AccountingRetryQueue = Arc<dyn GatewayAccountingRetryQueue + Send + Sync>;
type SettlementStore = Arc<dyn UsageSettlementStore + Send + Sync>;

const CLOUD_ROUTER_GATEWAY_INSTANCE_ID_ENV: &str = "SDKWORK_CLOUDROUTER_ROUTER_GATEWAY_INSTANCE_ID";
const CLOUD_ROUTER_GATEWAY_INSTANCE_CODE_ENV: &str =
    "SDKWORK_CLOUDROUTER_ROUTER_GATEWAY_INSTANCE_CODE";
const CLOUD_ROUTER_GATEWAY_NODE_NAME_ENV: &str = "SDKWORK_CLOUDROUTER_ROUTER_GATEWAY_NODE_NAME";

fn gateway_trace_attribution() -> GatewayTraceAttribution {
    let instance_code = first_runtime_identity(
        &[
            CLOUD_ROUTER_GATEWAY_INSTANCE_CODE_ENV,
            "HOSTNAME",
            "COMPUTERNAME",
        ],
        128,
    );
    let node_name = first_runtime_identity(
        &[
            CLOUD_ROUTER_GATEWAY_NODE_NAME_ENV,
            "K8S_NODE_NAME",
            "NODE_NAME",
        ],
        128,
    )
    .or_else(|| instance_code.clone());
    let attribution = GatewayTraceAttribution {
        gateway_instance_id: positive_runtime_i64(CLOUD_ROUTER_GATEWAY_INSTANCE_ID_ENV),
        gateway_instance_code_snapshot: instance_code,
        gateway_region_code_snapshot: sdkwork_cloudrouter_config::resolve_region_code().ok(),
        gateway_node_name_snapshot: node_name,
    };
    if attribution.gateway_instance_code_snapshot.is_none() {
        static WARNED: std::sync::OnceLock<()> = std::sync::OnceLock::new();
        if WARNED.set(()).is_ok() {
            tracing::warn!(
                instance_code_env = CLOUD_ROUTER_GATEWAY_INSTANCE_CODE_ENV,
                instance_id_env = CLOUD_ROUTER_GATEWAY_INSTANCE_ID_ENV,
                node_name_env = CLOUD_ROUTER_GATEWAY_NODE_NAME_ENV,
                "gateway runtime identity is unavailable; new traces will keep nullable gateway attribution fields"
            );
        }
    }
    attribution
}

fn first_runtime_identity(keys: &[&str], max_characters: usize) -> Option<String> {
    keys.iter().find_map(|key| {
        let value = std::env::var(key).ok()?;
        bounded_runtime_identity(&value, max_characters)
    })
}

fn bounded_runtime_identity(value: &str, max_characters: usize) -> Option<String> {
    let value = value.trim();
    if value.is_empty() {
        return None;
    }
    Some(value.chars().take(max_characters).collect())
}

fn positive_runtime_i64(key: &str) -> Option<i64> {
    let value = std::env::var(key).ok()?;
    let value = value.trim().parse::<i64>().ok()?;
    (value > 0).then_some(value)
}

/// Mock runtime knobs that operators may override for batch reconciliation.
///
/// Batch result files must name a model the pricing catalog knows; the default
/// matches the bundled OpenAI/Anthropic catalog, and a deployment that prices a
/// different model can point the mock at it without a rebuild.
fn mock_vendor_options_from_env() -> MockVendorOptions {
    let mut options = MockVendorOptions::default();
    if let Some(value) = non_empty_env("SDKWORK_CLOUDROUTER_MOCK_BATCH_MODEL") {
        options.batch_model = value;
    }
    if let Some(value) = non_empty_env("SDKWORK_CLOUDROUTER_MOCK_ANTHROPIC_BATCH_MODEL") {
        options.anthropic_batch_model = value;
    }
    options
}

fn non_empty_env(key: &str) -> Option<String> {
    std::env::var(key)
        .ok()
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

struct InvocationRuntimeRoutesInput<'a, C> {
    base_router: Router,
    catalog: Arc<C>,
    api_key_hasher: ApiKeyHasher,
    provider_secret_resolver: Option<Arc<RefreshableProviderSecretMapResolver>>,
    sticky_store: Option<Arc<dyn StickyRouteStore>>,
    usage_recorder: Option<UsageRecorder>,
    health_recorder: Option<Arc<dyn UpstreamHealthRecorder>>,
    /// Enqueues reconciliation rows for successful asynchronous creates.
    async_usage_store: Option<Arc<dyn AsyncUsageTaskStore + Send + Sync>>,
    decision_log_recorder: Option<Arc<dyn RoutingDecisionLogRecorder + Send + Sync>>,
    provider_adapter_config: Option<ProviderAdapterConfig>,
    query_string_api_key_policy: QueryStringApiKeyPolicy,
    runtime_toml: Option<&'a RuntimeTomlConfig>,
    body_max_bytes: usize,
    /// Body ceiling for the vendor file-upload routes; see
    /// `gateway_upload_body_max_bytes`.
    upload_body_max_bytes: usize,
    tenant_inflight_config: Option<TenantInflightConfig>,
    estimated_instance_count: u32,
    stream_response_timeout: Duration,
    response_max_bytes: NonZeroUsize,
    response_memory_budget: ProviderResponseMemoryBudget,
    provider_response_timeout: Duration,
    provider_http_pool_config: ProviderRelayHttpPoolConfig,
    internal_gateway_verifier: Arc<InternalGatewayRequestVerifier>,
    auth_token_authenticator: Option<Arc<dyn OpenAiAuthTokenAuthenticator + Send + Sync>>,
    call_chain: Option<CallChainInterceptor>,
    billing_store: Option<
        Arc<dyn sdkwork_cloudrouter_router_service::ports::GatewayBillingStore + Send + Sync>,
    >,
    billing_subject_resolver:
        Option<Arc<dyn sdkwork_cloudrouter_router_service::ports::BillingSubjectResolver>>,
    /// Tenant-scoped admin model exposure for the open-api `/v1/models` list.
    open_api_model_exposure: Option<Arc<SystemCatalogModelExposureCache>>,
}

#[allow(clippy::too_many_arguments)]
fn spawn_async_usage_reconciliation<C>(
    dispatcher: Arc<dyn InvocationDispatcher>,
    catalog: Arc<C>,
    async_usage_store: Option<Arc<dyn AsyncUsageTaskStore + Send + Sync>>,
    billing_store: Option<Arc<dyn GatewayBillingStore + Send + Sync>>,
    usage_recorder: Option<UsageRecorder>,
    secret_resolver: Option<Arc<dyn ProviderSecretResolver + Send + Sync>>,
    runtime_toml: Option<&RuntimeTomlConfig>,
) where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let config = sdkwork_cloudrouter_router_service::application::resolve_async_usage_worker_config(
        runtime_toml,
    );
    if !config.enabled {
        return;
    }
    let (Some(store), Some(billing_store)) = (async_usage_store, billing_store) else {
        tracing::warn!(
            "async usage worker is enabled but the reconciliation store or billing store is missing; \
             asynchronous creates stay fail-closed"
        );
        return;
    };
    let worker = crate::build_async_usage_worker(
        store,
        catalog,
        dispatcher,
        billing_store,
        usage_recorder,
        secret_resolver,
        config,
    );
    crate::spawn_async_usage_worker(worker, config.interval_millis, config.batch_size);
    tracing::info!("async usage reconciliation worker started");
}

fn router_with_invocation_runtime_routes<C>(
    input: InvocationRuntimeRoutesInput<'_, C>,
) -> Result<Router, GatewayRouterError>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let InvocationRuntimeRoutesInput {
        base_router,
        catalog,
        api_key_hasher,
        provider_secret_resolver,
        sticky_store,
        usage_recorder,
        health_recorder,
        async_usage_store,
        decision_log_recorder,
        provider_adapter_config,
        query_string_api_key_policy,
        runtime_toml,
        body_max_bytes,
        upload_body_max_bytes,
        tenant_inflight_config,
        estimated_instance_count,
        stream_response_timeout,
        response_max_bytes,
        response_memory_budget,
        provider_response_timeout,
        provider_http_pool_config,
        internal_gateway_verifier,
        auth_token_authenticator,
        call_chain,
        billing_store,
        billing_subject_resolver,
        open_api_model_exposure,
    } = input;
    let secret_resolver = provider_secret_resolver.map(|resolver| {
        let resolver: Arc<dyn ProviderSecretResolver + Send + Sync> = resolver;
        resolver
    });
    let redis_config =
        sdkwork_cloudrouter_config::RedisConfig::from_env_or_runtime_toml(runtime_toml)
            .ok()
            .flatten();
    let http_dispatcher: Arc<dyn InvocationDispatcher> = Arc::new(
        InvocationHttpDispatcher::with_provider_runtime_and_shared_memory_budget(
            response_max_bytes,
            response_memory_budget,
            provider_response_timeout,
            provider_http_pool_config,
        )
        .map_err(GatewayRouterError::Config)?,
    );
    // Every invocation goes through the decorator. It forwards to the real
    // dispatcher unless the routed account opted into the vendor-aligned mock
    // profile, so a mock account still exercises the whole gateway pipeline
    // while a malformed catalog can never take the real path down with it.
    let dispatcher: Arc<dyn InvocationDispatcher> = match MockVendorEngine::from_embedded() {
        Ok(engine) => Arc::new(MockAwareInvocationDispatcher::new(
            Arc::clone(&http_dispatcher),
            Arc::new(engine.with_options(mock_vendor_options_from_env())),
        )),
        Err(error) => {
            tracing::error!(
                error,
                "the embedded mock vendor catalog is invalid; mock-enabled accounts will \
                 call the real vendor until the catalog is regenerated"
            );
            http_dispatcher
        }
    };
    // Polling reuses this exact dispatcher so it inherits the gateway's egress
    // policy, TLS, proxy and timeouts; the worker is opt-in via config.
    spawn_async_usage_reconciliation(
        Arc::clone(&dispatcher),
        Arc::clone(&catalog),
        async_usage_store.clone(),
        billing_store.clone(),
        usage_recorder.clone(),
        secret_resolver.clone(),
        runtime_toml,
    );
    Ok(base_router.merge(
        crate::invocation_router::invocation_router_with_full_pipeline_provider_adapter_tenant_inflight_and_query_string_api_key_policy(
            catalog,
            api_key_hasher,
            dispatcher,
            crate::invocation_router::InvocationRouterOptions {
                secret_resolver,
                sticky_store,
                usage_recorder,
                health_recorder,
                async_usage_store,
                decision_log_recorder,
                provider_adapter_config,
                invocation_policy_guard: Some(
                    crate::invocation_router::invocation_policy_guard_from_runtime_toml_with_instance_count(
                        runtime_toml,
                        estimated_instance_count,
                    ),
                ),
                tenant_inflight_config,
                redis_config: redis_config.as_ref(),
                body_limit_bytes: body_max_bytes,
                upload_body_limit_bytes: upload_body_max_bytes,
                stream_response_timeout,
                query_string_api_key_policy,
                internal_gateway_verifier: Some(internal_gateway_verifier),
                auth_token_authenticator,
                call_chain,
                billing_store,
                billing_subject_resolver,
                open_api_model_exposure,
                ..crate::invocation_router::InvocationRouterOptions::default()
            },
        ),
    ))
}

struct RelayAuthenticatedOpenAiPassthroughInput<C> {
    router: Router,
    catalog: Arc<C>,
    api_key_hasher: ApiKeyHasher,
    provider_passthrough_config: Option<ProviderRelayConfig>,
    provider_adapter_config: Option<ProviderAdapterConfig>,
    usage_recorder: Option<UsageRecorder>,
    secret_resolver_configured: bool,
    production_posture: bool,
    query_string_api_key_policy: QueryStringApiKeyPolicy,
    body_max_bytes: usize,
    provider_response_timeout: Duration,
    provider_http_pool_config: ProviderRelayHttpPoolConfig,
}

fn legacy_relay_passthrough_active_gauge() -> Option<&'static prometheus::IntGauge> {
    static GAUGE: OnceLock<Option<prometheus::IntGauge>> = OnceLock::new();
    GAUGE
        .get_or_init(|| {
            let opts = prometheus::Opts::new(
                "legacy_relay_passthrough_active",
                "1 when the unmetered legacy static relay passthrough is active; 0 when the \
                 fully metered invocation pipeline is in use.",
            )
            .namespace("cloudrouter");
            match prometheus::IntGauge::with_opts(opts) {
                Ok(gauge) => {
                    if let Err(error) = prometheus::register(Box::new(gauge.clone())) {
                        tracing::warn!(
                            error = %error,
                            "cloudrouter_legacy_relay_passthrough_active metric registration failed"
                        );
                    }
                    Some(gauge)
                }
                Err(error) => {
                    tracing::warn!(
                        error = %error,
                        "cloudrouter_legacy_relay_passthrough_active metric construction failed"
                    );
                    None
                }
            }
        })
        .as_ref()
}

fn publish_legacy_relay_passthrough_status(active: bool) {
    if let Some(gauge) = legacy_relay_passthrough_active_gauge() {
        gauge.set(if active { 1 } else { 0 });
    }
}

fn merge_relay_authenticated_openai_passthrough<C>(
    input: RelayAuthenticatedOpenAiPassthroughInput<C>,
) -> Result<Router, GatewayRouterError>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let RelayAuthenticatedOpenAiPassthroughInput {
        router,
        catalog,
        api_key_hasher,
        provider_passthrough_config,
        provider_adapter_config,
        usage_recorder,
        secret_resolver_configured,
        production_posture,
        query_string_api_key_policy,
        body_max_bytes,
        provider_response_timeout,
        provider_http_pool_config,
    } = input;
    // Register and publish the observability flag on every construction path so
    // production dashboards always see `0` when the fully metered pipeline is
    // active instead of a missing metric family.
    publish_legacy_relay_passthrough_status(false);
    if secret_resolver_configured {
        return Ok(router);
    }
    let Some(config) = provider_passthrough_config else {
        return Ok(router);
    };
    // Production/staging server postures must never mount the unmetered
    // legacy relay passthrough: the billing and quota bypass is
    // unacceptable. They fail startup instead.
    if production_posture {
        return Err(GatewayRouterError::Config(
            "provider secret resolver is not configured: production deployments must run the fully metered invocation pipeline; the legacy unmetered static relay passthrough is not allowed"
                .to_owned(),
        ));
    }
    // 遗留降级模式：未配置 provider secret resolver 时启用静态 relay
    // passthrough。该路径不解析账号/模型路由，也不做用量计量与计价——
    // 生产部署应配置 secret resolver 走完整调用管道；此处显式告警，
    // 避免运营对无计量转发产生计费预期。
    tracing::warn!(
        "provider secret resolver is not configured: legacy static relay passthrough is active; \
         relay usage is NOT metered and model/account routing is bypassed"
    );
    publish_legacy_relay_passthrough_status(true);
    Ok(router.merge(
        crate::passthrough::authenticated_gateway_passthrough_router_with_adapter_config_and_query_string_api_key_policy(
            crate::passthrough::AuthenticatedGatewayPassthroughConfig {
                config,
                catalog,
                api_key_hasher,
                adapter_config: provider_adapter_config,
                usage_recorder,
                query_string_api_key_policy,
                body_max_bytes,
                response_timeout: provider_response_timeout,
                http_pool_config: provider_http_pool_config,
            },
        ),
    ))
}

struct DatabaseRuntimeRoutesInput<'a, C> {
    base_router: Router,
    catalog: Arc<C>,
    api_key_hasher: ApiKeyHasher,
    provider_secret_resolver: Option<Arc<RefreshableProviderSecretMapResolver>>,
    invocation_sticky_store: Option<Arc<dyn StickyRouteStore>>,
    usage_recorder: Option<UsageRecorder>,
    health_recorder: Option<Arc<dyn UpstreamHealthRecorder>>,
    /// Enqueues reconciliation rows for successful asynchronous creates.
    async_usage_store: Option<Arc<dyn AsyncUsageTaskStore + Send + Sync>>,
    decision_log_recorder: Option<Arc<dyn RoutingDecisionLogRecorder + Send + Sync>>,
    provider_passthrough_config: Option<ProviderRelayConfig>,
    provider_adapter_config: Option<ProviderAdapterConfig>,
    provider_runtime_config: ProviderRelayRuntimeConfig,
    query_string_api_key_policy: QueryStringApiKeyPolicy,
    runtime_toml: Option<&'a RuntimeTomlConfig>,
    request_limits_config: RequestLimitsConfig,
    call_chain: Option<CallChainInterceptor>,
    /// Backs the gateway-native `GET /v1/user/balance` endpoint; absent in
    /// runtimes without the account-domain wallet store (e.g. relay-only
    /// test fixtures).
    gateway_balance_store: Option<Arc<dyn GatewayBalanceStore>>,
    /// Required for every database-backed invocation runtime. Relay-only test
    /// routers may omit billing explicitly at the lower-level router API, but
    /// a production database composition must fail at compile time if the
    /// account billing adapter is not wired.
    billing_store:
        Arc<dyn sdkwork_cloudrouter_router_service::ports::GatewayBillingStore + Send + Sync>,
    /// Resolves non-API-key bearer credentials (auth tokens) into an account
    /// route context for the open-api chat completions route.
    auth_token_authenticator: Option<Arc<dyn OpenAiAuthTokenAuthenticator + Send + Sync>>,
    billing_subject_resolver:
        Option<Arc<dyn sdkwork_cloudrouter_router_service::ports::BillingSubjectResolver>>,
    /// Tenant-scoped admin model exposure for the open-api `/v1/models` list.
    open_api_model_exposure: Option<Arc<SystemCatalogModelExposureCache>>,
}

fn router_with_database_runtime_routes<C>(
    input: DatabaseRuntimeRoutesInput<'_, C>,
) -> Result<Router, GatewayRouterError>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let DatabaseRuntimeRoutesInput {
        base_router,
        catalog,
        api_key_hasher,
        provider_secret_resolver,
        invocation_sticky_store,
        usage_recorder,
        health_recorder,
        async_usage_store,
        decision_log_recorder,
        provider_passthrough_config,
        provider_adapter_config,
        provider_runtime_config,
        query_string_api_key_policy,
        runtime_toml,
        request_limits_config,
        call_chain,
        gateway_balance_store,
        billing_store,
        auth_token_authenticator,
        billing_subject_resolver,
        open_api_model_exposure,
    } = input;
    let internal_gateway_verifier = build_internal_gateway_request_verifier(runtime_toml)?;
    let dispatcher_response_max_bytes =
        invocation_response_max_bytes(provider_runtime_config.response_max_bytes)?;
    let body_max_bytes = gateway_invocation_body_max_bytes(request_limits_config);
    let upload_body_max_bytes = gateway_upload_body_max_bytes(request_limits_config);
    let secret_resolver_configured = provider_secret_resolver.is_some();
    // When the call chain owns the tenant scope (gray flag), the legacy
    // TenantInflightInterceptor is not registered.
    let tenant_inflight_config = (!provider_runtime_config.tenant_inflight_use_chain_stage)
        .then_some(provider_runtime_config.tenant_inflight_config);
    let router = if secret_resolver_configured {
        router_with_invocation_runtime_routes(InvocationRuntimeRoutesInput {
            base_router,
            catalog: Arc::clone(&catalog),
            api_key_hasher: Arc::clone(&api_key_hasher),
            provider_secret_resolver,
            sticky_store: invocation_sticky_store,
            usage_recorder: usage_recorder.clone(),
            health_recorder: health_recorder.clone(),
            async_usage_store: async_usage_store.clone(),
            decision_log_recorder: decision_log_recorder.clone(),
            provider_adapter_config: provider_adapter_config.clone(),
            query_string_api_key_policy,
            runtime_toml,
            body_max_bytes,
            upload_body_max_bytes,
            tenant_inflight_config,
            estimated_instance_count: provider_runtime_config.estimated_instance_count,
            stream_response_timeout: provider_runtime_config.stream_response_timeout,
            response_max_bytes: dispatcher_response_max_bytes,
            response_memory_budget: provider_runtime_config.response_memory_budget.clone(),
            provider_response_timeout: provider_runtime_config.response_timeout,
            provider_http_pool_config: provider_runtime_config.http_pool_config,
            internal_gateway_verifier: Arc::clone(&internal_gateway_verifier),
            auth_token_authenticator: auth_token_authenticator.clone(),
            call_chain: call_chain.clone(),
            billing_store: Some(billing_store.clone()),
            billing_subject_resolver: billing_subject_resolver.clone(),
            open_api_model_exposure: open_api_model_exposure.clone(),
        })?
    } else {
        // Unreachable from the database bootstrap below: a database-backed
        // runtime always constructs the resolver, so this branch only exists
        // for relay-only compositions that pass no secret resolver. It must
        // never be reached with a live database: that is the state that turned
        // "no enabled upstream account yet" into a permanent 501 on every
        // OpenAI surface.
        tracing::error!(
            "running with the legacy static relay routes: no provider secret resolver is \
             configured. A database-backed runtime must always provide one; reaching this \
             branch means account/supplier routing, metering, and streaming are bypassed"
        );
        let relays = build_openai_runtime_relays(
            provider_passthrough_config.clone(),
            None,
            provider_runtime_config.clone(),
            false,
        )?;
        let relays = apply_provider_adapter_config(
            relays,
            provider_adapter_config.clone(),
            None,
            provider_runtime_config.response_memory_budget.clone(),
        )?;
        let router = router_with_openai_runtime_routes(OpenAiRuntimeRoutesInput {
            base_router,
            catalog: Arc::clone(&catalog),
            api_key_hasher: Arc::clone(&api_key_hasher),
            relays,
            usage_recorder: usage_recorder.clone(),
            decision_log_recorder: decision_log_recorder.clone(),
            invocation_plugins: Vec::new(),
            failure_strategy: provider_runtime_config.failure_strategy,
            default_retry_policy: provider_runtime_config.default_retry_policy.clone(),
            region_settings_store: None,
            include_openai_models_router: false,
            auth_token_authenticator: auth_token_authenticator.clone(),
            billing_subject_resolver: billing_subject_resolver.clone(),
            team_service_credit_store: Some(billing_store.clone()),
        });
        router_with_invocation_runtime_routes(InvocationRuntimeRoutesInput {
            base_router: router,
            catalog: Arc::clone(&catalog),
            api_key_hasher: Arc::clone(&api_key_hasher),
            provider_secret_resolver: None,
            auth_token_authenticator: auth_token_authenticator.clone(),
            sticky_store: invocation_sticky_store,
            usage_recorder: usage_recorder.clone(),
            health_recorder,
            async_usage_store: async_usage_store.clone(),
            decision_log_recorder,
            provider_adapter_config: provider_adapter_config.clone(),
            query_string_api_key_policy,
            runtime_toml,
            body_max_bytes,
            upload_body_max_bytes,
            tenant_inflight_config,
            estimated_instance_count: provider_runtime_config.estimated_instance_count,
            stream_response_timeout: provider_runtime_config.stream_response_timeout,
            response_max_bytes: dispatcher_response_max_bytes,
            response_memory_budget: provider_runtime_config.response_memory_budget.clone(),
            provider_response_timeout: provider_runtime_config.response_timeout,
            provider_http_pool_config: provider_runtime_config.http_pool_config,
            internal_gateway_verifier: Arc::clone(&internal_gateway_verifier),
            call_chain,
            billing_store: Some(billing_store),
            billing_subject_resolver,
            open_api_model_exposure,
        })?
    };
    // The balance endpoint must stay reachable on every surface that serves
    // the OpenAI-compatible API: CC Switch deep links always ship a usage
    // script against `GET /v1/user/balance`, and a missing route would make
    // the query fail with 404 instead of showing a balance. Surfaces without
    // an account-domain Token Bank ledger (relay-only / client-local) fall
    // back to the zero-balance store — a well-formed response rather than a
    // missing route.
    let gateway_balance_store = gateway_balance_store.unwrap_or_else(|| {
        Arc::new(sdkwork_cloudrouter_router_service::api::ZeroGatewayBalanceStore)
    });
    let router = router.merge(
        sdkwork_cloudrouter_router_service::api::gateway_balance_router_with_auth_extensions(
            Arc::clone(&catalog),
            Arc::clone(&api_key_hasher),
            gateway_balance_store,
            auth_token_authenticator.clone(),
            sdkwork_web_core::default_open_api_bearer_classifier(),
        ),
    );
    // Production/staging server postures must never silently mount the
    // unmetered legacy relay passthrough when the provider secret resolver is
    // missing; they fail startup instead (see merge_relay_...).
    let passthrough_deployment_mode = DeploymentMode::from_env_or_runtime_toml(runtime_toml)
        .map_err(GatewayRouterError::Config)?;
    let passthrough_environment = runtime_toml
        .and_then(|runtime| runtime.install.environment.as_deref())
        .unwrap_or("development")
        .trim()
        .to_ascii_lowercase();
    let production_posture = passthrough_deployment_mode != DeploymentMode::Desktop
        && matches!(
            passthrough_environment.as_str(),
            "production" | "prod" | "staging"
        );
    merge_relay_authenticated_openai_passthrough(RelayAuthenticatedOpenAiPassthroughInput {
        router,
        catalog,
        api_key_hasher,
        provider_passthrough_config,
        provider_adapter_config,
        usage_recorder,
        secret_resolver_configured,
        production_posture,
        query_string_api_key_policy,
        body_max_bytes,
        provider_response_timeout: provider_runtime_config.response_timeout,
        provider_http_pool_config: provider_runtime_config.http_pool_config,
    })
}

fn build_internal_gateway_request_verifier(
    runtime_toml: Option<&RuntimeTomlConfig>,
) -> Result<Arc<InternalGatewayRequestVerifier>, GatewayRouterError> {
    let config = InternalGatewaySecurityConfig::from_env_or_runtime_toml(runtime_toml)
        .map_err(GatewayRouterError::Config)?
        .ok_or_else(|| {
            GatewayRouterError::Config(format!(
                "{} is required for internal app runtime gateway authentication",
                InternalGatewaySecurityConfig::ENV_SIGNING_SECRET
            ))
        })?;
    let deployment_mode = DeploymentMode::from_env_or_runtime_toml(runtime_toml)
        .map_err(GatewayRouterError::Config)?;
    let environment = runtime_toml
        .and_then(|runtime| runtime.install.environment.as_deref())
        .unwrap_or("development")
        .trim()
        .to_ascii_lowercase();
    let requires_shared_replay_store = deployment_mode != DeploymentMode::Desktop
        && matches!(environment.as_str(), "production" | "prod" | "staging");
    let redis_config = RedisConfig::from_env_or_runtime_toml_with_default_enabled(
        runtime_toml,
        requires_shared_replay_store,
    )
    .map_err(GatewayRouterError::Config)?;
    let replay_store: Arc<dyn InternalGatewayReplayStore> = match redis_config {
        Some(redis_config) => Arc::new(
            RedisInternalGatewayReplayStore::new(
                redis_config.url(),
                redis_config.key_prefix(),
                redis_config.command_timeout_millis(),
            )
            .map_err(GatewayRouterError::Config)?,
        ),
        None if requires_shared_replay_store => {
            return Err(GatewayRouterError::Config(
                "production/staging internal gateway authentication requires Redis replay protection"
                    .to_owned(),
            ));
        }
        None => {
            tracing::warn!(
                deployment_mode = deployment_mode.as_str(),
                environment,
                "Redis is not configured; internal gateway replay protection is process-local"
            );
            Arc::new(InMemoryInternalGatewayReplayStore::default())
        }
    };
    Ok(Arc::new(
        InternalGatewayRequestVerifier::new(
            config.signing_secret(),
            config.request_ttl_seconds(),
            config.max_clock_skew_seconds(),
        )
        .with_replay_store(replay_store),
    ))
}

fn gateway_invocation_body_max_bytes(request_limits_config: RequestLimitsConfig) -> usize {
    request_limits_config.gateway_invocation_body_max_bytes()
}

/// Body ceiling for the vendor file-upload routes.
///
/// Kept separate from the JSON budget so the upload gate can be aligned with
/// the vendor ceiling without widening every `/v1` prompt route.
fn gateway_upload_body_max_bytes(request_limits_config: RequestLimitsConfig) -> usize {
    request_limits_config.gateway_upload_body_max_bytes()
}

fn invocation_response_max_bytes(value: u64) -> Result<NonZeroUsize, GatewayRouterError> {
    if value > MAX_PROVIDER_RESPONSE_MAX_BYTES {
        return Err(GatewayRouterError::Config(format!(
            "SDKWORK_CLOUDROUTER_PROVIDER_RESPONSE_MAX_BYTES must not exceed {MAX_PROVIDER_RESPONSE_MAX_BYTES}"
        )));
    }
    let value = usize::try_from(value).map_err(|_| {
        GatewayRouterError::Config(
            "SDKWORK_CLOUDROUTER_PROVIDER_RESPONSE_MAX_BYTES exceeds this platform's addressable memory"
                .to_owned(),
        )
    })?;
    NonZeroUsize::new(value).ok_or_else(|| {
        GatewayRouterError::Config(
            "SDKWORK_CLOUDROUTER_PROVIDER_RESPONSE_MAX_BYTES must be greater than zero".to_owned(),
        )
    })
}

#[derive(Clone)]
struct NotifyingGatewayUsageRecorder {
    inner: UsageRecorder,
    usage_settlement_wakeup: Arc<Notify>,
}

impl NotifyingGatewayUsageRecorder {
    fn new(inner: UsageRecorder, usage_settlement_wakeup: Arc<Notify>) -> Self {
        Self {
            inner,
            usage_settlement_wakeup,
        }
    }
}

impl GatewayUsageRecorder for NotifyingGatewayUsageRecorder {
    fn record_gateway_trace<'a>(
        &'a self,
        command: GatewayRequestTraceCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        self.inner.record_gateway_trace(command)
    }

    fn record_gateway_usage<'a>(
        &'a self,
        command: GatewayUsageRecordCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async move {
            self.inner.record_gateway_usage(command).await?;
            self.usage_settlement_wakeup.notify_one();
            Ok(())
        })
    }

    fn record_gateway_usage_batch<'a>(
        &'a self,
        commands: Vec<GatewayUsageRecordCommand>,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async move {
            self.inner.record_gateway_usage_batch(commands).await?;
            self.usage_settlement_wakeup.notify_one();
            Ok(())
        })
    }

    fn record_gateway_trace_with_context<'a>(
        &'a self,
        command: GatewayRequestTraceCommand,
        context: GatewayAccountingRecordContext,
    ) -> GatewayUsageRecordFuture<'a> {
        self.inner
            .record_gateway_trace_with_context(command, context)
    }

    fn record_gateway_usage_with_context<'a>(
        &'a self,
        command: GatewayUsageRecordCommand,
        context: GatewayAccountingRecordContext,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async move {
            self.inner
                .record_gateway_usage_with_context(command, context)
                .await?;
            self.usage_settlement_wakeup.notify_one();
            Ok(())
        })
    }
}

/// Default catalog refresh interval. Raised from 5s to 15s to reduce steady-state
/// database load: a single `load_snapshot` reads 16+ catalog tables and the
/// pointer-swap `RefreshableSqlPricingCatalog` keeps serving the previous
/// snapshot until the new one is ready, so sub-5s refresh adds no freshness
/// benefit while multiplying read traffic. `SDKWORK_CLOUDROUTER_PROVIDER_CATALOG_REFRESH_INTERVAL_MILLIS`
/// still overrides this default at runtime.
const DEFAULT_OPENAI_RUNTIME_CATALOG_REFRESH_INTERVAL_MILLIS: u64 = 15_000;
/// Default interval for the background sdkwork-models catalog sync. The
/// source catalog changes on the order of days; every 15 minutes keeps the
/// database and the open-api exposure cache fresh without re-importing the
/// whole catalog on every request. `SDKWORK_CLOUDROUTER_PROVIDER_MODEL_CATALOG_SYNC_INTERVAL_MILLIS`
/// overrides it at runtime.
const DEFAULT_MODEL_CATALOG_SYNC_INTERVAL_MILLIS: u64 = 15 * 60 * 1_000;
#[cfg(test)]
use sdkwork_cloudrouter_router_service::application::CATALOG_REFRESH_FALLBACK_TICKS;

use sdkwork_database_sqlx::DatabasePool;

/// Histogram for catalog refresh duration, labelled by backend.
///
/// M-1: surfaces slow refreshes that keep the previous snapshot pinned for too
/// long and multiply database load. Alert on p95 > refresh interval.
fn catalog_refresh_duration_seconds() -> prometheus::HistogramVec {
    static METRIC: std::sync::OnceLock<prometheus::HistogramVec> = std::sync::OnceLock::new();
    METRIC
        .get_or_init(|| {
            let metric = prometheus::HistogramVec::new(
                prometheus::HistogramOpts::new(
                    "catalog_refresh_duration_seconds",
                    "Duration of a single catalog snapshot refresh, by backend.",
                )
                .namespace("cloudrouter"),
                &["backend"],
            )
            .expect("catalog_refresh_duration_seconds histogram");
            let _ = prometheus::register(Box::new(metric.clone()));
            metric
        })
        .clone()
}

/// Counter for catalog refresh failures, labelled by backend.
///
/// M-1/M-6: a rising failure rate means the gateway is serving a stale pricing
/// snapshot. Alert on any increase.
fn catalog_refresh_failures_total() -> prometheus::IntCounterVec {
    static METRIC: std::sync::OnceLock<prometheus::IntCounterVec> = std::sync::OnceLock::new();
    METRIC
        .get_or_init(|| {
            let metric = prometheus::IntCounterVec::new(
                prometheus::Opts::new(
                    "catalog_refresh_failures_total",
                    "Total catalog snapshot refresh failures, by backend.",
                )
                .namespace("cloudrouter"),
                &["backend"],
            )
            .expect("catalog_refresh_failures_total counter");
            let _ = prometheus::register(Box::new(metric.clone()));
            metric
        })
        .clone()
}

#[derive(Clone)]
struct AllInOneRuntimeContext {
    database_config: DatabaseConfig,
    database_pool: DatabasePool,
    /// Request-log client-IP capture trust for `x-forwarded-for` / `x-real-ip`
    /// (mirrors `[server] trust_forwarded_headers`; spoof-safe default false).
    trust_forwarded_headers: bool,
    database_installer: Arc<DatabaseInstaller>,
    catalog: Arc<RefreshableSqlPricingCatalog>,
    api_key_security_config: ApiKeySecurityConfig,
    upstream_credential_security_config: UpstreamCredentialSecurityConfig,
    provider_relay_config: Option<ProviderRelayConfig>,
    provider_adapter_config: Option<ProviderAdapterConfig>,
    provider_secret_resolver: Option<Arc<RefreshableProviderSecretMapResolver>>,
    trusted_subject_config: TrustedSubjectConfig,
    app_session_config: AppSessionConfig,
    provider_runtime_config: ProviderRelayRuntimeConfig,
    cache_manager: RuntimeCacheManager,
    request_limits_config: RequestLimitsConfig,
    models_catalog_root: Option<String>,
    deployment_mode: DeploymentMode,
    query_string_api_key_policy: QueryStringApiKeyPolicy,
    app_runtime_gateway_client:
        Arc<dyn sdkwork_cloudrouter_router_service::ports::AppRuntimeGatewayClient + Send + Sync>,
    app_runtime_stream_bus: Arc<dyn RuntimeStreamBus + Send + Sync>,
    model_ranking_refresh_worker_config:
        sdkwork_cloudrouter_router_service::application::ModelRankingRefreshWorkerConfig,
    usage_settlement_wakeup: Option<Arc<Notify>>,
    /// Federated commerce shared pool (payment/promotion/order/membership/
    /// account capability databases). The ai-metering module (`ai_metering_*`
    /// tables) is co-located with the account `acct_*` tables in this pool so
    /// usage settlement can settle facts and ledger entries in one transaction.
    commerce_pool: PgPool,
    /// Payment service host owning the federated commerce pool. Reused by the
    /// all-in-one assembly so the commerce database lifecycle bootstraps once.
    payment_host: std::sync::Arc<sdkwork_payment_service_host::PaymentServiceHost>,
    /// Tenant-scoped admin model exposure for the open-api `/v1/models` list
    /// (DB-backed, 15-minute TTL, invalidated by the catalog sync worker).
    open_api_model_exposure: Arc<SystemCatalogModelExposureCache>,
}

#[derive(Default)]
struct OpenAiRuntimeRelays {
    chat: Option<ChatRelay>,
    chat_stream: Option<ChatStreamRelay>,
    embeddings: Option<EmbeddingRelay>,
    responses: Option<ResponseRelay>,
    responses_stream: Option<ResponseStreamRelay>,
}

struct OpenAiRuntimeRoutesInput<C> {
    base_router: Router,
    catalog: Arc<C>,
    api_key_hasher: ApiKeyHasher,
    relays: OpenAiRuntimeRelays,
    usage_recorder: Option<UsageRecorder>,
    decision_log_recorder: Option<Arc<dyn RoutingDecisionLogRecorder + Send + Sync>>,
    invocation_plugins: Vec<OpenAiInvocationPluginRef>,
    failure_strategy: OpenAiRuntimeFailureStrategy,
    default_retry_policy: ProviderRetryPolicy,
    region_settings_store: Option<Arc<dyn RuntimeRegionSettingsStore + Send + Sync>>,
    include_openai_models_router: bool,
    /// Resolves non-API-key bearer credentials (auth tokens) into an account
    /// route context for the chat completions route.
    auth_token_authenticator: Option<Arc<dyn OpenAiAuthTokenAuthenticator + Send + Sync>>,
    /// 计费主体解析器（团队计费）；`None` 保持个人主体既有行为。
    billing_subject_resolver:
        Option<Arc<dyn sdkwork_cloudrouter_router_service::ports::BillingSubjectResolver>>,
    /// Account-owned team Credits availability for the OpenAI relay channel.
    team_service_credit_store:
        Option<Arc<dyn sdkwork_cloudrouter_router_service::ports::GatewayBillingStore + Send + Sync>>,
}

pub fn router_with_product_catalog_and_api_key_hasher<C>(
    catalog: Arc<C>,
    api_key_hasher: ApiKeyHasher,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    router_with_openai_runtime_routes(OpenAiRuntimeRoutesInput {
        base_router: router(),
        catalog,
        api_key_hasher,
        relays: OpenAiRuntimeRelays::default(),
        usage_recorder: None,
        decision_log_recorder: None,
        invocation_plugins: Vec::new(),
        failure_strategy: OpenAiRuntimeFailureStrategy::default(),
        default_retry_policy: ProviderRetryPolicy::default(),
        region_settings_store: None,
        include_openai_models_router: true,
        auth_token_authenticator: None,
        billing_subject_resolver: None,
        team_service_credit_store: None,
    })
}

pub fn router_with_product_catalog_api_key_hasher_and_chat_completion_relay<C>(
    catalog: Arc<C>,
    api_key_hasher: ApiKeyHasher,
    chat_relay: ChatRelay,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    router_with_openai_runtime_routes(OpenAiRuntimeRoutesInput {
        base_router: router(),
        catalog,
        api_key_hasher,
        relays: OpenAiRuntimeRelays {
            chat: Some(chat_relay),
            chat_stream: None,
            embeddings: None,
            responses: None,
            responses_stream: None,
        },
        usage_recorder: None,
        decision_log_recorder: None,
        invocation_plugins: Vec::new(),
        failure_strategy: OpenAiRuntimeFailureStrategy::default(),
        default_retry_policy: ProviderRetryPolicy::default(),
        region_settings_store: None,
        include_openai_models_router: true,
        auth_token_authenticator: None,
        billing_subject_resolver: None,
        team_service_credit_store: None,
    })
}

pub fn router_with_product_catalog_api_key_hasher_and_chat_completion_streaming_relay<C>(
    catalog: Arc<C>,
    api_key_hasher: ApiKeyHasher,
    chat_stream_relay: ChatStreamRelay,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    router_with_openai_runtime_routes(OpenAiRuntimeRoutesInput {
        base_router: router(),
        catalog,
        api_key_hasher,
        relays: OpenAiRuntimeRelays {
            chat: None,
            chat_stream: Some(chat_stream_relay),
            embeddings: None,
            responses: None,
            responses_stream: None,
        },
        usage_recorder: None,
        decision_log_recorder: None,
        invocation_plugins: Vec::new(),
        failure_strategy: OpenAiRuntimeFailureStrategy::default(),
        default_retry_policy: ProviderRetryPolicy::default(),
        region_settings_store: None,
        include_openai_models_router: true,
        auth_token_authenticator: None,
        billing_subject_resolver: None,
        team_service_credit_store: None,
    })
}

pub fn router_with_product_catalog_api_key_hasher_and_embeddings_relay<C>(
    catalog: Arc<C>,
    api_key_hasher: ApiKeyHasher,
    embeddings_relay: EmbeddingRelay,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    router_with_openai_runtime_routes(OpenAiRuntimeRoutesInput {
        base_router: router(),
        catalog,
        api_key_hasher,
        relays: OpenAiRuntimeRelays {
            chat: None,
            chat_stream: None,
            embeddings: Some(embeddings_relay),
            responses: None,
            responses_stream: None,
        },
        usage_recorder: None,
        decision_log_recorder: None,
        invocation_plugins: Vec::new(),
        failure_strategy: OpenAiRuntimeFailureStrategy::default(),
        default_retry_policy: ProviderRetryPolicy::default(),
        region_settings_store: None,
        include_openai_models_router: true,
        auth_token_authenticator: None,
        billing_subject_resolver: None,
        team_service_credit_store: None,
    })
}

pub fn router_with_product_catalog_api_key_hasher_and_responses_relay<C>(
    catalog: Arc<C>,
    api_key_hasher: ApiKeyHasher,
    responses_relay: ResponseRelay,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    router_with_product_catalog_api_key_hasher_and_responses_relays(
        catalog,
        api_key_hasher,
        responses_relay,
        None,
    )
}

pub fn router_with_product_catalog_api_key_hasher_and_responses_relays<C>(
    catalog: Arc<C>,
    api_key_hasher: ApiKeyHasher,
    responses_relay: ResponseRelay,
    responses_stream_relay: Option<ResponseStreamRelay>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    router_with_openai_runtime_routes(OpenAiRuntimeRoutesInput {
        base_router: router(),
        catalog,
        api_key_hasher,
        relays: OpenAiRuntimeRelays {
            chat: None,
            chat_stream: None,
            embeddings: None,
            responses: Some(responses_relay),
            responses_stream: responses_stream_relay,
        },
        usage_recorder: None,
        decision_log_recorder: None,
        invocation_plugins: Vec::new(),
        failure_strategy: OpenAiRuntimeFailureStrategy::default(),
        default_retry_policy: ProviderRetryPolicy::default(),
        region_settings_store: None,
        include_openai_models_router: true,
        auth_token_authenticator: None,
        billing_subject_resolver: None,
        team_service_credit_store: None,
    })
}

/// Mounts every OpenAI/vendor runtime route, then guarantees that every response
/// leaving the router carries a correlation id.
///
/// The invocation pipeline attaches its own ids deep inside the dispatch path,
/// but the early-exit answers (authentication rejection, unknown route,
/// malformed query) are built before the pipeline exists. A client reporting one
/// of those had no id to quote, so the id is filled in here for the whole router
/// instead of at each return site.
fn router_with_openai_runtime_routes<C>(input: OpenAiRuntimeRoutesInput<C>) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    router_with_openai_runtime_routes_inner(input).layer(axum::middleware::from_fn(
        crate::invocation_http::ensure_response_correlation_id,
    ))
}

fn router_with_openai_runtime_routes_inner<C>(input: OpenAiRuntimeRoutesInput<C>) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let OpenAiRuntimeRoutesInput {
        base_router,
        catalog,
        api_key_hasher,
        relays,
        usage_recorder,
        decision_log_recorder,
        invocation_plugins,
        failure_strategy,
        default_retry_policy,
        region_settings_store,
        include_openai_models_router,
        auth_token_authenticator,
        billing_subject_resolver,
        team_service_credit_store,
    } = input;
    // The decision log is a built-in surface plugin for every OpenAI-compatible
    // endpoint; the routing algorithm never calls it directly.
    let mut invocation_plugins = invocation_plugins;
    if let Some(decision_log_recorder) = decision_log_recorder {
        invocation_plugins.push(Arc::new(
            sdkwork_cloudrouter_router_service::api::RoutingDecisionLogPlugin::new(
                Arc::clone(&catalog),
                decision_log_recorder,
            ),
        ));
    }
    let chat_router = match (relays.chat, relays.chat_stream) {
        (Some(relay), Some(stream_relay)) => {
            if let Some(usage_recorder) = usage_recorder.clone() {
                sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_auth_extensions(
                    Arc::clone(&catalog),
                    Arc::clone(&api_key_hasher),
                    Some(relay),
                    Some(stream_relay),
                    Some(usage_recorder),
                    invocation_plugins.clone(),
                    OpenAiRuntimeRouteConfig::new(default_retry_policy.clone(), failure_strategy)
                        .with_billing_subject_resolver(billing_subject_resolver.clone()).with_team_service_credit_store(team_service_credit_store.clone())
                        .with_region_settings_store(region_settings_store.clone()),
                    auth_token_authenticator.clone(),
                    sdkwork_web_core::default_open_api_bearer_classifier(),
                )
            } else {
                sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_auth_extensions(
                    Arc::clone(&catalog),
                    Arc::clone(&api_key_hasher),
                    Some(relay),
                    Some(stream_relay),
                    None,
                    invocation_plugins.clone(),
                    OpenAiRuntimeRouteConfig::new(default_retry_policy.clone(), failure_strategy)
                        .with_billing_subject_resolver(billing_subject_resolver.clone()).with_team_service_credit_store(team_service_credit_store.clone()),
                    auth_token_authenticator.clone(),
                    sdkwork_web_core::default_open_api_bearer_classifier(),
                )
            }
        }
        (Some(relay), None) => {
            if let Some(usage_recorder) = usage_recorder.clone() {
                sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_auth_extensions(
                    Arc::clone(&catalog),
                    Arc::clone(&api_key_hasher),
                    Some(relay),
                    None,
                    Some(usage_recorder),
                    invocation_plugins.clone(),
                    OpenAiRuntimeRouteConfig::new(default_retry_policy.clone(), failure_strategy)
                        .with_billing_subject_resolver(billing_subject_resolver.clone()).with_team_service_credit_store(team_service_credit_store.clone())
                        .with_region_settings_store(region_settings_store.clone()),
                    auth_token_authenticator.clone(),
                    sdkwork_web_core::default_open_api_bearer_classifier(),
                )
            } else {
                sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_auth_extensions(
                    Arc::clone(&catalog),
                    Arc::clone(&api_key_hasher),
                    Some(relay),
                    None,
                    None,
                    invocation_plugins.clone(),
                    OpenAiRuntimeRouteConfig::new(default_retry_policy.clone(), failure_strategy)
                        .with_billing_subject_resolver(billing_subject_resolver.clone()).with_team_service_credit_store(team_service_credit_store.clone()),
                    auth_token_authenticator.clone(),
                    sdkwork_web_core::default_open_api_bearer_classifier(),
                )
            }
        }
        (None, Some(stream_relay)) => {
            sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_auth_extensions(
                Arc::clone(&catalog),
                Arc::clone(&api_key_hasher),
                None,
                Some(stream_relay),
                None,
                invocation_plugins.clone(),
                OpenAiRuntimeRouteConfig::new(default_retry_policy.clone(), failure_strategy)
                        .with_billing_subject_resolver(billing_subject_resolver.clone()).with_team_service_credit_store(team_service_credit_store.clone()),
                auth_token_authenticator.clone(),
                sdkwork_web_core::default_open_api_bearer_classifier(),
            )
        }
        (None, None) => {
            sdkwork_cloudrouter_router_service::api::openai_chat_completions_router_with_auth_extensions(
                Arc::clone(&catalog),
                Arc::clone(&api_key_hasher),
                None,
                None,
                None,
                invocation_plugins.clone(),
                OpenAiRuntimeRouteConfig::new(default_retry_policy.clone(), failure_strategy)
                        .with_billing_subject_resolver(billing_subject_resolver.clone()).with_team_service_credit_store(team_service_credit_store.clone()),
                auth_token_authenticator.clone(),
                sdkwork_web_core::default_open_api_bearer_classifier(),
            )
        }
    };
    let responses_failure_strategy = OpenAiRuntimeFailureStrategy::FailClosed;
    let responses_router = match (relays.responses, relays.responses_stream) {
        (Some(relay), stream_relay) => {
            if let Some(usage_recorder) = usage_recorder.clone() {
                sdkwork_cloudrouter_router_service::api::openai_responses_router_with_relay_usage_recorder_plugins_and_runtime_config(
                    Arc::clone(&catalog),
                    Arc::clone(&api_key_hasher),
                    relay,
                    stream_relay,
                    usage_recorder,
                    invocation_plugins.clone(),
                    OpenAiRuntimeRouteConfig::new(
                        default_retry_policy.clone(),
                        responses_failure_strategy,
                    )
                    .with_billing_subject_resolver(billing_subject_resolver.clone())
                    .with_team_service_credit_store(team_service_credit_store.clone()),
                )
            } else {
                sdkwork_cloudrouter_router_service::api::openai_responses_router_with_relays_plugins_and_runtime_config(
                    Arc::clone(&catalog),
                    Arc::clone(&api_key_hasher),
                    relay,
                    stream_relay,
                    invocation_plugins.clone(),
                    OpenAiRuntimeRouteConfig::new(
                        default_retry_policy.clone(),
                        responses_failure_strategy,
                    )
                    .with_billing_subject_resolver(billing_subject_resolver.clone())
                    .with_team_service_credit_store(team_service_credit_store.clone()),
                )
            }
        }
        (None, _) => sdkwork_cloudrouter_router_service::api::openai_responses_router(
            Arc::clone(&catalog),
            Arc::clone(&api_key_hasher),
        ),
    };
    let embeddings_router = match relays.embeddings {
        Some(relay) => {
            if let Some(usage_recorder) = usage_recorder.clone() {
                sdkwork_cloudrouter_router_service::api::openai_embeddings_router_with_relay_usage_recorder_plugins_and_runtime_config(
                    Arc::clone(&catalog),
                    Arc::clone(&api_key_hasher),
                    relay,
                    usage_recorder,
                    invocation_plugins.clone(),
                    OpenAiRuntimeRouteConfig::new(default_retry_policy.clone(), failure_strategy)
                        .with_billing_subject_resolver(billing_subject_resolver.clone()).with_team_service_credit_store(team_service_credit_store.clone())
                        .with_region_settings_store(region_settings_store.clone()),
                )
            } else {
                sdkwork_cloudrouter_router_service::api::openai_embeddings_router_with_relay_plugins_and_runtime_config(
                    Arc::clone(&catalog),
                    Arc::clone(&api_key_hasher),
                    relay,
                    invocation_plugins.clone(),
                    OpenAiRuntimeRouteConfig::new(default_retry_policy.clone(), failure_strategy)
                        .with_billing_subject_resolver(billing_subject_resolver.clone())
                        .with_team_service_credit_store(team_service_credit_store.clone()),
                )
            }
        }
        None => sdkwork_cloudrouter_router_service::api::openai_embeddings_router(
            Arc::clone(&catalog),
            Arc::clone(&api_key_hasher),
        ),
    };

    let router = if include_openai_models_router {
        // Test/relay fixtures: concrete axum routes serve both endpoints and
        // the invocation pipeline is not involved.
        base_router
            .merge(
                sdkwork_cloudrouter_router_service::api::openai_models_router_with_auth_extensions(
                    Arc::clone(&catalog),
                    Arc::clone(&api_key_hasher),
                    auth_token_authenticator.clone(),
                    sdkwork_web_core::default_open_api_bearer_classifier(),
                ),
            )
            .merge(
                sdkwork_cloudrouter_router_service::api::openai_vendors_router(
                    Arc::clone(&catalog),
                    Arc::clone(&api_key_hasher),
                ),
            )
    } else {
        // Production: both `/v1/models` and `/v1/vendors` are served by the
        // invocation pipeline (see `apply_gateway_dispatch_defaults`), so
        // policy/rate-limit guards apply uniformly.
        base_router
    };

    router
        .merge(embeddings_router)
        .merge(responses_router)
        .merge(chat_router)
}

struct GatewayRouterBootstrap<'a> {
    config: DatabaseConfig,
    api_key_config: Option<ApiKeySecurityConfig>,
    provider_relay_config: Option<ProviderRelayConfig>,
    provider_secret_map_config: Option<ProviderSecretMapConfig>,
    usage_settlement_worker_config: UsageSettlementWorkerConfig,
    startup_install_mode: StartupInstallMode,
    runtime_toml: Option<&'a RuntimeTomlConfig>,
    provider_adapter_config_override: Option<ProviderAdapterConfig>,
    deployment_mode: Option<DeploymentMode>,
    query_string_api_key_policy: QueryStringApiKeyPolicy,
}

pub async fn router_with_database_and_api_key_config(
    config: DatabaseConfig,
    api_key_config: Option<ApiKeySecurityConfig>,
) -> Result<Router, GatewayRouterError> {
    router_with_database_api_key_and_provider_relay_config(config, api_key_config, None).await
}

pub async fn router_with_database_api_key_and_provider_relay_config(
    config: DatabaseConfig,
    api_key_config: Option<ApiKeySecurityConfig>,
    provider_relay_config: Option<ProviderRelayConfig>,
) -> Result<Router, GatewayRouterError> {
    router_with_database_api_key_and_provider_configs(
        config,
        api_key_config,
        provider_relay_config,
        None,
    )
    .await
}

pub async fn router_with_database_api_key_and_provider_configs(
    config: DatabaseConfig,
    api_key_config: Option<ApiKeySecurityConfig>,
    provider_relay_config: Option<ProviderRelayConfig>,
    provider_secret_map_config: Option<ProviderSecretMapConfig>,
) -> Result<Router, GatewayRouterError> {
    router_with_database_api_key_provider_configs_and_usage_settlement_worker_config(
        config,
        api_key_config,
        provider_relay_config,
        provider_secret_map_config,
        resolve_usage_settlement_worker_config(None),
    )
    .await
}

pub async fn router_with_database_api_key_provider_configs_and_adapter_config(
    config: DatabaseConfig,
    api_key_config: Option<ApiKeySecurityConfig>,
    provider_relay_config: Option<ProviderRelayConfig>,
    provider_secret_map_config: Option<ProviderSecretMapConfig>,
    provider_adapter_config: Option<ProviderAdapterConfig>,
) -> Result<Router, GatewayRouterError> {
    router_with_database_bootstrap(GatewayRouterBootstrap {
        config,
        api_key_config,
        provider_relay_config,
        provider_secret_map_config,
        usage_settlement_worker_config: resolve_usage_settlement_worker_config(None),
        startup_install_mode: StartupInstallMode::Ensure,
        runtime_toml: None,
        provider_adapter_config_override: provider_adapter_config,
        deployment_mode: None,
        query_string_api_key_policy: QueryStringApiKeyPolicy::default(),
    })
    .await
}

pub async fn router_with_database_api_key_provider_configs_adapter_config_and_startup_install_mode(
    config: DatabaseConfig,
    api_key_config: Option<ApiKeySecurityConfig>,
    provider_relay_config: Option<ProviderRelayConfig>,
    provider_secret_map_config: Option<ProviderSecretMapConfig>,
    provider_adapter_config: Option<ProviderAdapterConfig>,
    startup_install_mode: StartupInstallMode,
) -> Result<Router, GatewayRouterError> {
    router_with_database_bootstrap(GatewayRouterBootstrap {
        config,
        api_key_config,
        provider_relay_config,
        provider_secret_map_config,
        usage_settlement_worker_config: resolve_usage_settlement_worker_config(None),
        startup_install_mode,
        runtime_toml: None,
        provider_adapter_config_override: provider_adapter_config,
        deployment_mode: None,
        query_string_api_key_policy: QueryStringApiKeyPolicy::default(),
    })
    .await
}

pub async fn router_with_database_api_key_provider_configs_and_usage_settlement_worker_config(
    config: DatabaseConfig,
    api_key_config: Option<ApiKeySecurityConfig>,
    provider_relay_config: Option<ProviderRelayConfig>,
    provider_secret_map_config: Option<ProviderSecretMapConfig>,
    usage_settlement_worker_config: UsageSettlementWorkerConfig,
) -> Result<Router, GatewayRouterError> {
    router_with_database_api_key_provider_configs_usage_settlement_worker_config_and_startup_install_mode(
        config,
        api_key_config,
        provider_relay_config,
        provider_secret_map_config,
        usage_settlement_worker_config,
        StartupInstallMode::Ensure,
    )
    .await
}

pub async fn router_with_database_api_key_provider_configs_usage_settlement_worker_config_and_startup_install_mode(
    config: DatabaseConfig,
    api_key_config: Option<ApiKeySecurityConfig>,
    provider_relay_config: Option<ProviderRelayConfig>,
    provider_secret_map_config: Option<ProviderSecretMapConfig>,
    usage_settlement_worker_config: UsageSettlementWorkerConfig,
    startup_install_mode: StartupInstallMode,
) -> Result<Router, GatewayRouterError> {
    router_with_database_bootstrap(GatewayRouterBootstrap {
        config,
        api_key_config,
        provider_relay_config,
        provider_secret_map_config,
        usage_settlement_worker_config,
        startup_install_mode,
        runtime_toml: None,
        provider_adapter_config_override: None,
        deployment_mode: None,
        query_string_api_key_policy: QueryStringApiKeyPolicy::default(),
    })
    .await
}

pub async fn router_with_database_api_key_provider_configs_usage_settlement_worker_config_startup_install_mode_and_query_string_api_key_policy(
    config: DatabaseConfig,
    api_key_config: Option<ApiKeySecurityConfig>,
    provider_relay_config: Option<ProviderRelayConfig>,
    provider_secret_map_config: Option<ProviderSecretMapConfig>,
    usage_settlement_worker_config: UsageSettlementWorkerConfig,
    startup_install_mode: StartupInstallMode,
    query_string_api_key_policy: QueryStringApiKeyPolicy,
) -> Result<Router, GatewayRouterError> {
    router_with_database_bootstrap(GatewayRouterBootstrap {
        config,
        api_key_config,
        provider_relay_config,
        provider_secret_map_config,
        usage_settlement_worker_config,
        startup_install_mode,
        runtime_toml: None,
        provider_adapter_config_override: None,
        deployment_mode: None,
        query_string_api_key_policy,
    })
    .await
}

/// Builds the open-API guard chain backed by the database chain-policy store
/// (global + per-API-key config) and a distributed concurrency store when
/// Redis is enabled (memory otherwise, with a degraded-mode warning).
fn build_gateway_call_chain<C>(
    pool: &PgPool,
    catalog: &Arc<C>,
    redis_config: Option<&sdkwork_cloudrouter_config::RedisConfig>,
    tenant_inflight_config: Option<TenantInflightConfig>,
    use_chain_tenant_scope: bool,
) -> Option<CallChainInterceptor>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let store: Arc<dyn sdkwork_web_core::ConcurrentAdmissionStore> = match redis_config {
        Some(config) if config.enabled() => {
            match sdkwork_web_store_redis::shared_concurrent_admission_store(
                config.url(),
                // Dedicated namespace so call-chain budgets never collide
                // with the standard HTTP chain's concurrent admission keys.
                "cloudrouter:callchain",
            ) {
                Ok(store) => store,
                Err(error) => {
                    tracing::warn!(
                        error = ?error,
                        "call chain concurrency store failed to connect to redis; falling back to per-node memory store"
                    );
                    sdkwork_web_core::memory_concurrent_admission_store()
                }
            }
        }
        _ => sdkwork_web_core::memory_concurrent_admission_store(),
    };
    let chain_policy_store: Arc<
        dyn sdkwork_cloudrouter_router_service::ports::GatewayChainPolicyStore,
    > = Arc::new(
        sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::PostgresGatewayChainPolicyStore::new(
            pool.clone(),
        ),
    );
    // Gray migration: when the tenant in-flight bound is delegated to the
    // chain, seed the built-in defaults with the legacy tenant budget
    // (default 100) so behavior is equivalent, and enable the tenant scope.
    let mut defaults = sdkwork_web_chain::ChainPolicy::default();
    let mut scopes: Vec<sdkwork_web_chain::ConcurrencyScope> = vec![
        sdkwork_web_chain::ConcurrencyScope::Global,
        sdkwork_web_chain::ConcurrencyScope::ApiKey,
    ];
    if use_chain_tenant_scope {
        scopes.push(sdkwork_web_chain::ConcurrencyScope::Tenant);
        if let Some(config) = tenant_inflight_config {
            defaults.concurrency = Some(sdkwork_web_chain::ConcurrencyPolicy {
                max_inflight: None,
                max_inflight_per_scope: Some(
                    [("tenant".to_owned(), config.max_inflight)]
                        .into_iter()
                        .collect(),
                ),
            });
        }
    }
    let resolver: Arc<dyn sdkwork_web_chain::PolicyResolver> = Arc::new(
        sdkwork_cloudrouter_router_service::application::GatewayChainPolicyResolver::new(
            Arc::clone(catalog),
            chain_policy_store,
            defaults,
        ),
    );
    let stage = sdkwork_web_chain::ConcurrencyStage::new(store).with_scopes(scopes);
    let chain = sdkwork_web_chain::CallChainBuilder::new()
        .with_stage(Arc::new(sdkwork_web_chain::IpAccessStage::new()))
        .with_stage(Arc::new(stage))
        .with_policy_resolver(resolver)
        .build()
        .expect("standard call chain stages are unique");
    Some(CallChainInterceptor::new(chain))
}

async fn router_with_database_bootstrap(
    input: GatewayRouterBootstrap<'_>,
) -> Result<Router, GatewayRouterError> {
    let GatewayRouterBootstrap {
        config,
        api_key_config,
        provider_relay_config,
        provider_secret_map_config,
        usage_settlement_worker_config,
        startup_install_mode,
        runtime_toml,
        provider_adapter_config_override,
        deployment_mode,
        query_string_api_key_policy,
    } = input;
    let deployment_mode = match deployment_mode {
        Some(deployment_mode) => deployment_mode,
        None => DeploymentMode::from_env_or_runtime_toml(runtime_toml)
            .map_err(GatewayRouterError::Config)?,
    };
    require_postgres_server_database(&config)?;
    let api_key_security_config = require_api_key_security_config(api_key_config)?;
    let api_key_hasher = build_api_key_hasher(&api_key_security_config)?;
    let upstream_credential_security_config = require_upstream_credential_security_config(
        UpstreamCredentialSecurityConfig::from_env_or_runtime_toml(runtime_toml)
            .map_err(GatewayRouterError::Config)?,
    )?;
    // `require_postgres_server_database` above already proved this is the server
    // runtime, so the secret-hygiene posture is authoritative here. Deriving it
    // from `deployment_mode` instead would fail open whenever no deployment
    // profile variable is exported, because `DeploymentMode` defaults to
    // `Desktop` and this process still serves PostgreSQL-backed traffic.
    ensure_no_known_default_secret_material(
        [
            (
                "SDKWORK_CLOUDROUTER_API_KEY_PEPPER",
                Some(api_key_security_config.pepper_secret()),
            ),
            (
                "SDKWORK_CLOUDROUTER_UPSTREAM_CREDENTIAL_KEY_RING",
                Some(upstream_credential_security_config.active_key()),
            ),
            (
                "SDKWORK_CLOUDROUTER_UPSTREAM_CREDENTIAL_KEY_RING",
                Some(upstream_credential_security_config.fingerprint_key()),
            ),
        ],
        SecretHygienePosture::server_deployment(),
    )
    .map_err(GatewayRouterError::Config)?;
    let credential_secret_codec =
        credential_secret_codec_from_config(&upstream_credential_security_config)?;
    let request_limits_config = RequestLimitsConfig::from_env_or_runtime_toml(runtime_toml)
        .map_err(GatewayRouterError::Config)?;
    let provider_passthrough_config = provider_relay_config.clone();
    let provider_runtime = provider_relay_runtime_config_from_env_or_toml(runtime_toml)
        .map_err(GatewayRouterError::Config)?;
    let provider_adapter_config = match provider_adapter_config_override {
        Some(config) if !config.routes().is_empty() => Some(config),
        Some(_) => None,
        None => provider_adapter_config_from_env_or_runtime_toml(runtime_toml)
            .await
            .map_err(GatewayRouterError::Config)?,
    };
    {
        let database_pool =
                sdkwork_cloudrouter_router_service::infrastructure::sql::pool::connect_standard_database_pool(
                    &config,
                )
                .await
                .map_err(|error| {
                    GatewayRouterError::Postgres(PostgresCatalogLoadError::Database(
                        sqlx::Error::Configuration(error.to_string().into()),
                    ))
                })?;
        prepare_cloud_router_database_lifecycle(database_pool.clone()).await?;
        sdkwork_cloudrouter_router_service::infrastructure::sql::bootstrap_cloud_runtime_id_generator(
            &database_pool,
            crate::SERVICE_NAME,
        )
        .await
        .map_err(|error| GatewayRouterError::Config(error.to_string()))?;
        let pool = database_pool.as_postgres().cloned().ok_or_else(|| {
            GatewayRouterError::Config("expected PostgreSQL database pool".to_owned())
        })?;
        let database_installer = Arc::new(
            DatabaseInstaller::for_postgres(pool.clone())
                .with_admin_model_store(Arc::new(PostgresModelCatalogAdminStore::new(pool.clone())))
                .with_credential_secret_codec(credential_secret_codec.clone())
                .with_env_options()?,
        );
        if startup_install_mode.should_ensure() {
            database_installer.ensure_bootstrap_data().await?;
        }
        let snapshot = PostgresPricingCatalogLoader::with_credential_secret_codec(
            pool.clone(),
            credential_secret_codec.clone(),
        )
        .with_circuit_breaker_recovery_window_seconds(
            provider_runtime.circuit_breaker_recovery_window_seconds,
        )
        .load_snapshot()
        .await?;
        log_gateway_runtime_catalog_snapshot_summary("postgres", "startup", snapshot.summary());
        let provider_secret_resolver = openai_runtime_relay_secret_resolver(
            provider_secret_map_config.clone(),
            snapshot.managed_provider_secrets(),
        );
        let catalog = Arc::new(RefreshableSqlPricingCatalog::new(snapshot));
        // System-catalog admin model exposure for the open-api `/v1/models`
        // list: DB-backed with a 15-minute TTL, invalidated by the background
        // sdkwork-models catalog sync below. Reads only platform-global
        // `ai_model` rows (`tenant_id = 0, organization_id = 0`).
        let open_api_model_exposure = Arc::new(SystemCatalogModelExposureCache::new(Arc::new(
            PostgresSystemCatalogModelExposureSource::new(pool.clone()),
        )));
        let usage_settlement_wakeup =
            maybe_spawn_postgres_usage_settlement_worker(&pool, usage_settlement_worker_config)
                .await?;
        let settlement_worker_enabled = usage_settlement_wakeup.is_some();
        maybe_spawn_postgres_payment_reconciliation_worker(
            &pool,
            resolve_payment_reconciliation_worker_config(runtime_toml),
        )
        .await?;
        maybe_spawn_postgres_upstream_credential_rotation_worker(
            &pool,
            resolve_upstream_credential_rotation_config(runtime_toml),
        )
        .await?;
        maybe_spawn_postgres_account_test_monitor_worker(&pool, credential_secret_codec.clone())
            .await?;
        maybe_spawn_postgres_runtime_invocation_reaper(&pool).await?;
        maybe_spawn_postgres_hold_sweep_worker(&pool).await?;
        let primary_usage_recorder = wrap_usage_recorder_with_settlement_wakeup(
            Arc::new(PostgresGatewayUsageRecorder::new_with_attribution(
                pool.clone(),
                gateway_trace_attribution(),
            )),
            usage_settlement_wakeup,
        );
        let (usage_recorder, accounting_retry_health) =
            wrap_usage_recorder_with_durable_accounting_retry(
                primary_usage_recorder,
                gateway_trace_attribution(),
                runtime_toml,
                deployment_mode,
            )
            .await?;
        spawn_postgres_catalog_refresh_worker(
            &pool,
            Arc::clone(&catalog),
            provider_secret_resolver.clone(),
            credential_secret_codec.clone(),
            provider_runtime.catalog_refresh_interval,
            provider_runtime.circuit_breaker_recovery_window_seconds,
        );
        spawn_model_catalog_sync_worker(
            pool.clone(),
            Arc::clone(&database_installer),
            Arc::clone(&catalog),
            provider_secret_resolver.clone(),
            credential_secret_codec.clone(),
            Some(Arc::clone(&open_api_model_exposure)),
            provider_runtime.model_catalog_sync_interval,
            provider_runtime.circuit_breaker_recovery_window_seconds,
        );
        let invocation_sticky: Option<Arc<dyn StickyRouteStore>> = Some(Arc::new(
            InvocationStickyObjectRouteStore::postgres(pool.clone()),
        ));
        let readiness_check =
                sdkwork_cloudrouter_router_service::infrastructure::sql::pool::postgres_runtime_readiness_check(
                    pool.clone(),
                    runtime_toml,
                    usage_settlement_worker_config,
                );
        let readiness_check =
            combine_accounting_retry_readiness(readiness_check, accounting_retry_health);
        let redis_config =
            sdkwork_cloudrouter_config::RedisConfig::from_env_or_runtime_toml(runtime_toml)
                .ok()
                .flatten();
        let call_chain = build_gateway_call_chain(
            &pool,
            &catalog,
            redis_config.as_ref(),
            Some(provider_runtime.tenant_inflight_config),
            provider_runtime.tenant_inflight_use_chain_stage,
        );
        let account_store = Arc::new(PostgresCommerceAccountStore::new(pool.clone()));
        let billing_store: Arc<
            dyn sdkwork_cloudrouter_router_service::ports::GatewayBillingStore + Send + Sync,
        > = Arc::new(PostgresGatewayBillingStore::new(
            pool.clone(),
            account_store,
            settlement_worker_enabled,
        ));
        // 团队计费：投影表缺失时自动降级为恒个人计费（fail-safe）。
        let billing_subject_resolver =
            sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::billing_subject_resolver::billing_subject_resolver_for_pool(
                pool.clone(),
            )
            .await;
        let enterprise_seat_resolver: Option<
            Arc<dyn sdkwork_iam_context_service::ActiveEnterpriseSeatResolver>,
        > = Some(Arc::new(
            sdkwork_iam_web_adapter::PostgresActiveEnterpriseSeatResolver::new(Arc::new(
                pool.clone(),
            )),
        ));
        router_with_database_runtime_routes(DatabaseRuntimeRoutesInput {
            base_router: router_with_database_status_and_passthrough_placeholder(
                Some(&config),
                provider_secret_resolver.is_none() && provider_passthrough_config.is_none(),
                readiness_check,
                Some(deployment_mode),
            ),
            catalog: catalog.clone(),
            api_key_hasher,
            provider_secret_resolver: provider_secret_resolver.clone(),
            invocation_sticky_store: invocation_sticky,
            usage_recorder: Some(usage_recorder),
            health_recorder: Some(Arc::new(PostgresUpstreamHealthRecorder::new(pool.clone()))),
            async_usage_store: Some(Arc::new(PostgresAsyncUsageTaskStore::new(pool.clone()))),
            decision_log_recorder: Some(Arc::new(PostgresRoutingDecisionLogRecorder::new(
                pool.clone(),
            ))),
            provider_passthrough_config,
            provider_adapter_config: provider_adapter_config.clone(),
            provider_runtime_config: provider_runtime,
            query_string_api_key_policy,
            runtime_toml,
            request_limits_config,
            call_chain,
            // The all-in-one server runtime bootstraps the account-domain
            // Token Bank wallet (`acct_*` tables); other surfaces fall back
            // to the zero-balance store inside router_with_database_runtime_routes.
            gateway_balance_store: None,
            billing_store,
            // The auth-token identity cache short-circuits the per-request IAM
            // database round-trip; it is absent on surfaces without Redis so
            // the authenticator keeps resolving per request (desktop fallback).
            auth_token_authenticator: Some(Arc::new(
                IamAuthTokenAuthenticator::new(database_pool.clone())
                    .with_enterprise_seat_resolver(enterprise_seat_resolver)
                    .with_cache(resolve_auth_token_cache(runtime_toml).await),
            )),
            billing_subject_resolver: Some(billing_subject_resolver),
            open_api_model_exposure: Some(Arc::clone(&open_api_model_exposure)),
        })
    }
}

pub async fn router_with_optional_database_config(
    config: Option<DatabaseConfig>,
    api_key_config: Option<ApiKeySecurityConfig>,
) -> Result<Router, GatewayRouterError> {
    router_with_optional_database_api_key_and_provider_relay_config(config, api_key_config, None)
        .await
}

pub async fn router_with_optional_database_api_key_and_provider_relay_config(
    config: Option<DatabaseConfig>,
    api_key_config: Option<ApiKeySecurityConfig>,
    provider_relay_config: Option<ProviderRelayConfig>,
) -> Result<Router, GatewayRouterError> {
    router_with_optional_database_api_key_and_provider_configs(
        config,
        api_key_config,
        provider_relay_config,
        None,
    )
    .await
}

pub async fn router_with_optional_database_api_key_and_provider_configs(
    config: Option<DatabaseConfig>,
    api_key_config: Option<ApiKeySecurityConfig>,
    provider_relay_config: Option<ProviderRelayConfig>,
    provider_secret_map_config: Option<ProviderSecretMapConfig>,
) -> Result<Router, GatewayRouterError> {
    match config {
        Some(config) => {
            router_with_database_api_key_and_provider_configs(
                config,
                api_key_config,
                provider_relay_config,
                provider_secret_map_config,
            )
            .await
        }
        None => Ok(router()),
    }
}

fn router_without_database(deployment_mode: DeploymentMode) -> Router {
    router_with_database_status_and_passthrough_placeholder(None, true, None, Some(deployment_mode))
}

pub async fn router_from_env() -> Result<Router, GatewayRouterError> {
    let runtime_toml =
        RuntimeTomlConfig::from_env_config_file().map_err(GatewayRouterError::Config)?;
    let deployment_mode = validate_runtime_snowflake_node_id_configuration(runtime_toml.as_ref())?;
    let query_string_api_key_policy = QueryStringApiKeyPolicy::from_configured_runtime(
        DeploymentRuntime::resolve_configured(runtime_toml.as_ref())
            .map_err(GatewayRouterError::Config)?,
    );
    let config = database_config_from_env_for_startup(runtime_toml.as_ref())?;
    let api_key_config = ApiKeySecurityConfig::from_env_or_runtime_toml(runtime_toml.as_ref())
        .map_err(GatewayRouterError::Config)?;
    let provider_relay_config =
        ProviderRelayConfig::from_env_or_runtime_toml(runtime_toml.as_ref())
            .map_err(GatewayRouterError::Config)?;
    let provider_secret_map_config =
        ProviderSecretMapConfig::from_env_or_runtime_toml(runtime_toml.as_ref())
            .map_err(GatewayRouterError::Config)?;
    let usage_settlement_worker_config =
        resolve_usage_settlement_worker_config(runtime_toml.as_ref());
    let startup_install_mode = StartupInstallMode::from_env_or_runtime_toml(runtime_toml.as_ref())
        .map_err(GatewayRouterError::Config)?;
    sdkwork_cloudrouter_config::ensure_production_startup_install_policy(
        runtime_toml.as_ref(),
        startup_install_mode,
    )
    .map_err(GatewayRouterError::Config)?;
    sdkwork_cloudrouter_config::ensure_server_production_redis_config(
        deployment_mode,
        runtime_toml.as_ref(),
    )
    .map_err(GatewayRouterError::Config)?;
    match config {
        Some(config) => {
            router_with_database_bootstrap(GatewayRouterBootstrap {
                config,
                api_key_config,
                provider_relay_config,
                provider_secret_map_config,
                usage_settlement_worker_config,
                startup_install_mode,
                runtime_toml: runtime_toml.as_ref(),
                provider_adapter_config_override: None,
                deployment_mode: Some(deployment_mode),
                query_string_api_key_policy,
            })
            .await
        }
        None => Ok(router_without_database(deployment_mode)),
    }
}

async fn finalize_all_in_one_route_surfaces(
    database_config: &DatabaseConfig,
    database_pool: &DatabasePool,
    backend_router: Router,
    app_router: Router,
    backend_domain_injectors: Vec<Arc<dyn sdkwork_web_core::DomainContextInjector>>,
    iam_allowed_audiences: Option<&[String]>,
) -> (Router, Router) {
    let postgres_pool = database_pool
        .as_postgres()
        .cloned()
        .map(std::sync::Arc::new);
    (
        sdkwork_routes_cloudrouter_backend_api::maybe_wrap_router_with_web_framework_and_iam_pool_with_injectors_and_audiences(
            backend_router,
            database_config,
            postgres_pool.clone(),
            backend_domain_injectors,
            iam_allowed_audiences,
        )
        .await,
        sdkwork_routes_cloudrouter_app_api::maybe_wrap_router_with_web_framework_and_iam_pool_with_audiences(
            app_router,
            database_config,
            postgres_pool,
            iam_allowed_audiences,
        )
        .await,
    )
}

pub async fn all_in_one_in_process_upstreams_from_env() -> anyhow::Result<EdgeInProcessUpstreams> {
    all_in_one_in_process_upstreams_from_env_with_iam_audiences(None).await
}

pub async fn all_in_one_in_process_upstreams_from_env_with_iam_audiences(
    iam_allowed_audiences: Option<&[String]>,
) -> anyhow::Result<EdgeInProcessUpstreams> {
    let context = all_in_one_runtime_context_from_env().await?;
    let gateway_router = build_gateway_router_from_all_in_one_context(&context).await?;
    let pool = context
        .database_pool
        .as_postgres()
        .cloned()
        .ok_or_else(|| {
            anyhow::Error::msg("all-in-one runtime requires a PostgreSQL database pool")
        })?;
    // The platform gateway mounts the Generations app surface as its own module
    // while Cloud Router owns the credit-pricing engine. Publish the estimator
    // built from this runtime's shared, refreshable catalog so the gateway can
    // inject it into that module instead of serving `pricing/estimate` as an
    // unconfigured 501.
    let pricing_estimator_installed =
        crate::generations_pricing_bridge::install_generations_pricing_estimator(Arc::new(
            SqlGenerationsPricingEstimator::new(Arc::clone(&context.catalog), pool.clone()),
        ));
    if !pricing_estimator_installed {
        tracing::debug!(
            "generations pricing estimator was already installed; keeping the first pricing catalog"
        );
    }
    // Federated commerce capabilities (promotion/order/membership/payment)
    // share one commerce database. The payment service host (and its
    // commerce pool) is bootstrapped once inside
    // `all_in_one_runtime_context_from_env` — the ai-metering module and the
    // account ledger live in this pool — and reused here for the backend and
    // app shared runtimes.
    let payment_host = std::sync::Arc::clone(&context.payment_host);
    let commerce_pool = context.commerce_pool.clone();
    let backend_router =
        sdkwork_routes_cloudrouter_backend_api::router_with_postgres_shared_runtime(
            sdkwork_routes_cloudrouter_backend_api::PostgresSharedRuntime {
                config: context.database_config.clone(),
                trust_forwarded_headers: context.trust_forwarded_headers,
                pool: pool.clone(),
                database_pool: context.database_pool.clone(),
                commerce_pool,
                catalog: Arc::clone(&context.catalog),
                api_key_security_config: context.api_key_security_config.clone(),
                upstream_credential_security_config: context
                    .upstream_credential_security_config
                    .clone(),
                trusted_subject_config: context.trusted_subject_config.clone(),
                app_session_config: context.app_session_config.clone(),
                deployment_mode: context.deployment_mode,
                cache_manager: context.cache_manager.clone(),
                database_installer: Arc::clone(&context.database_installer),
                request_limits_config: context.request_limits_config,
                models_catalog_root: context.models_catalog_root.clone(),
                // The sdkwork-iam backend assembly below owns
                // `/backend/v3/api/iam/*`; mounting the Cloud Router legacy
                // IAM API-key command surface here would duplicate
                // `POST /backend/v3/api/iam/api_keys` and panic axum's
                // `Router::merge`.
                include_legacy_iam_api_key_create: false,
            },
        )
        .await
        .map_err(anyhow::Error::new)?;
    // Federated commerce membership backend surface (`/backend/v3/api/memberships/*`)
    // is dependency-owned. It enters through the membership API assembly entrypoint
    // on the shared commerce pool — not through a direct `sdkwork-routes-*` import —
    // per API_ASSEMBLY_SPEC §3/§6.1, and must be merged before the Web Framework
    // layer is installed by `finalize_all_in_one_route_surfaces`.
    let membership_assembly =
        sdkwork_api_membership_assembly::assemble_backend_business_router_with_pool(
            payment_host.database_pool(),
        )
        .await
        .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(membership_assembly.router);
    // Federated commerce payment backend surface (`/backend/v3/api/payments/*`)
    // is dependency-owned. It enters through the payment API assembly
    // entrypoint on the shared commerce pool — not through a direct
    // `sdkwork-routes-*` import — per API_ASSEMBLY_SPEC §3/§6.1, and must be
    // merged before the Web Framework layer is installed by
    // `finalize_all_in_one_route_surfaces`.
    let payment_backend_assembly =
        sdkwork_api_payment_assembly::assemble_backend_business_router(payment_host.clone()).await;
    let backend_router = backend_router.merge(payment_backend_assembly.router);
    // Federated commerce order backend surface (`/backend/v3/api/orders/*`,
    // `/backend/v3/api/shipments/*`) is dependency-owned. It enters through
    // the order API assembly entrypoint on the shared commerce pool — not
    // through a direct `sdkwork-routes-*` import — per API_ASSEMBLY_SPEC
    // §3/§6.1, and must be merged before the Web Framework layer is installed
    // by `finalize_all_in_one_route_surfaces`.
    let order_backend_assembly =
        sdkwork_api_order_assembly::assemble_backend_business_router_from_env()
            .await
            .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(order_backend_assembly.router);
    // Federated commerce inventory backend surface (`/backend/v3/api/inventory/*`)
    // is dependency-owned. It enters through the inventory API assembly
    // entrypoint on the shared commerce pool — not through a direct
    // `sdkwork-routes-*` import — per API_ASSEMBLY_SPEC §3/§6.1, and must be
    // merged before the Web Framework layer is installed by
    // `finalize_all_in_one_route_surfaces`.
    let inventory_backend_assembly =
        sdkwork_api_inventory_assembly::assemble_backend_api_contribution_from_env()
            .await
            .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(inventory_backend_assembly.router);
    // Base-data backend surface (`/backend/v3/api/base_data/*`) is owned by the
    // sdkwork-appbase base-data capability. It enters through the base-data
    // route crate on its own database host (per-module lifecycle manifest),
    // and must be merged before the Web Framework layer is installed by
    // `finalize_all_in_one_route_surfaces`.
    let base_data_host = std::sync::Arc::new(
        sdkwork_base_data_service_host::BaseDataServiceHost::from_env()
            .await
            .map_err(anyhow::Error::msg)?,
    );
    let base_data_router =
        sdkwork_routes_base_data_backend_api::gateway_mount_business(base_data_host);
    let backend_router = backend_router.merge(base_data_router);
    // Edu-data and med-data backend surfaces (`/backend/v3/api/edu_data/*`,
    // `/backend/v3/api/med_data/*`) are owned by the sdkwork-appbase edu-data
    // and med-data capabilities; each enters through its own database host
    // (per-module lifecycle manifest) and route crate.
    let edu_data_host = std::sync::Arc::new(
        sdkwork_edu_data_service_host::EduDataServiceHost::from_env()
            .await
            .map_err(anyhow::Error::msg)?,
    );
    let edu_data_router =
        sdkwork_routes_edu_data_backend_api::gateway_mount_business(edu_data_host);
    let backend_router = backend_router.merge(edu_data_router);
    let med_data_host = std::sync::Arc::new(
        sdkwork_med_data_service_host::MedDataServiceHost::from_env()
            .await
            .map_err(anyhow::Error::msg)?,
    );
    let med_data_router =
        sdkwork_routes_med_data_backend_api::gateway_mount_business(med_data_host);
    let backend_router = backend_router.merge(med_data_router);
    // IAM backend surface (`/backend/v3/api/iam/*`, `/backend/v3/api/oauth/*`,
    // `/backend/v3/api/system/iam/*`) is owned by the sdkwork-iam IAM
    // capability. It enters through the IAM API assembly backend contribution
    // on the IAM database host (per-module lifecycle manifest) — not through a
    // direct `sdkwork-routes-*` import — per API_ASSEMBLY_SPEC §3/§6.1, and
    // must be merged before the Web Framework layer is installed by
    // `finalize_all_in_one_route_surfaces`.
    let iam_backend_assembly = sdkwork_api_iam_assembly::assemble_backend_api_contribution()
        .await
        .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(iam_backend_assembly.router);
    // Messaging backend surface (`/backend/v3/api/messaging/*`) is
    // dependency-owned. It enters through the messaging API assembly
    // contribution on the messaging database host (per-module lifecycle
    // manifest) — not through a direct `sdkwork-routes-*` import — per
    // API_ASSEMBLY_SPEC §3/§6.1, and must be merged before the Web Framework
    // layer is installed by `finalize_all_in_one_route_surfaces`.
    let messaging_backend_assembly =
        sdkwork_api_messaging_assembly::assemble_backend_api_contribution()
            .await
            .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(messaging_backend_assembly.router);
    // Partner backend surface (`/backend/v3/api/partners/*`) is
    // dependency-owned. It enters through the partner API assembly entrypoint
    // on the shared commerce pool — not through a direct `sdkwork-routes-*`
    // import — per API_ASSEMBLY_SPEC §3/§6.1, and must be merged before the
    // Web Framework layer is installed by `finalize_all_in_one_route_surfaces`.
    let partner_backend_assembly =
        sdkwork_api_partner_assembly::assemble_backend_business_router_with_pool(
            payment_host.database_pool(),
        )
        .await
        .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(partner_backend_assembly.router);
    // Promotion backend surface (`/backend/v3/api/promotions/*`,
    // `/backend/v3/api/coupons/*`) is dependency-owned. It enters through the
    // promotion API assembly entrypoint on the shared commerce pool — not
    // through a direct `sdkwork-routes-*` import — per API_ASSEMBLY_SPEC
    // §3/§6.1, and must be merged before the Web Framework layer is installed
    // by `finalize_all_in_one_route_surfaces`.
    let promotion_backend_assembly =
        sdkwork_api_promotion_assembly::assemble_backend_business_router_with_pool(
            payment_host.database_pool(),
        )
        .await
        .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(promotion_backend_assembly.router);
    // Community backend surface (`/backend/v3/api/community/*`) is
    // dependency-owned. It enters through the community API assembly
    // entrypoint on the process-shared database pool — not through a direct
    // `sdkwork-routes-*` import — per API_ASSEMBLY_SPEC §3/§6.1, and must be
    // merged before the Web Framework layer is installed by
    // `finalize_all_in_one_route_surfaces`.
    let community_backend_assembly =
        sdkwork_api_community_assembly::assemble_backend_business_router_with_pool(
            context.database_pool.clone(),
        )
        .await
        .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(community_backend_assembly.router);
    // Course backend surface (`/backend/v3/api/course_*`) is dependency-owned.
    // It enters through the course API assembly's federated backend business
    // router on the process-shared database pool — not through a direct
    // `sdkwork-routes-*` import — per API_ASSEMBLY_SPEC §3/§6.1, and must be
    // merged before the Web Framework layer is installed by
    // `finalize_all_in_one_route_surfaces`.
    let course_backend_assembly =
        sdkwork_api_course_assembly::assemble_backend_business_router_with_pool(
            context.database_pool.clone(),
        )
        .await
        .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(course_backend_assembly.router);
    // RTC backend surface (`/backend/v3/api/rtc/*`) is dependency-owned. It
    // enters through the RTC API assembly backend contribution on the
    // process-shared database pool — not through a direct `sdkwork-routes-*`
    // import — per API_ASSEMBLY_SPEC §3/§6.1, and must be merged before the
    // Web Framework layer is installed by `finalize_all_in_one_route_surfaces`.
    // The contribution's domain context injector is registered with the
    // backend Web Framework layer below so RTC handlers receive the RTC
    // `AppContext` extension they extract.
    let rtc_backend_contribution =
        sdkwork_api_rtc_assembly::assemble_backend_api_contribution_with_pool(
            context.database_pool.clone(),
        )
        .await
        .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(rtc_backend_contribution.router);
    // Skills backend surface (`/backend/v3/api/skills`, `/backend/v3/api/skill_*`)
    // is dependency-owned. It enters through the Skills API assembly backend
    // contribution on the Skills database host (per-module lifecycle manifest) —
    // not through a direct `sdkwork-routes-*` import — per API_ASSEMBLY_SPEC
    // §3/§6.1, and must be merged before the Web Framework layer is installed by
    // `finalize_all_in_one_route_surfaces`. The contribution's domain context
    // injectors are chained into the finalize call below so Skills handlers
    // receive their domain context extension.
    let skills_backend_contribution =
        sdkwork_api_skills_assembly::assemble_backend_api_contribution()
            .await
            .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(skills_backend_contribution.router);
    // MCP backend surface (`/backend/v3/api/mcp/*`) is dependency-owned. It
    // enters through the MCP API assembly backend contribution on the MCP
    // database host (per-module lifecycle manifest) — not through a direct
    // `sdkwork-routes-*` import — per API_ASSEMBLY_SPEC §3/§6.1, and must be
    // merged before the Web Framework layer is installed by
    // `finalize_all_in_one_route_surfaces`. The contribution's domain context
    // injectors are chained into the finalize call below so MCP handlers
    // receive their domain context extension.
    let mcp_backend_contribution = sdkwork_api_mcp_assembly::assemble_backend_api_contribution()
        .await
        .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(mcp_backend_contribution.router);
    // Agents backend surface (`/backend/v3/api/ai/agents` and its
    // sub-resources) is dependency-owned. It enters through the Agents API
    // assembly backend contribution — not through a direct `sdkwork-routes-*`
    // import — per API_ASSEMBLY_SPEC §3/§6.1, and must be merged before the
    // Web Framework layer is installed by `finalize_all_in_one_route_surfaces`.
    // The contribution boots its own `AgentHttpState` and keeps background
    // worker ownership on the App API contribution, so no turn reconciliation
    // worker is double-spawned here.
    let agents_backend_contribution =
        sdkwork_api_agents_assembly::assemble_backend_api_contribution()
            .await
            .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(agents_backend_contribution.router);
    // Plugins backend surface (`/backend/v3/api/plugins`,
    // `/backend/v3/api/plugin_categories`) is dependency-owned by the
    // sdkwork-plugins plugin registry module. It enters through the Plugins
    // API assembly backend contribution on the Plugins database host
    // (per-module lifecycle manifest) — not through a direct
    // `sdkwork-routes-*` import — per API_ASSEMBLY_SPEC §3/§6.1, and must be
    // merged before the Web Framework layer is installed by
    // `finalize_all_in_one_route_surfaces`. The contribution's domain context
    // injectors are chained into the finalize call below.
    let plugins_backend_contribution =
        sdkwork_api_plugins_assembly::assemble_backend_api_contribution()
            .await
            .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(plugins_backend_contribution.router);
    // Memory backend surface (`/backend/v3/api/memory/*`) is dependency-owned.
    // It enters through the Memory API assembly backend contribution on the
    // Memory database host (per-module lifecycle manifest) — not through a
    // direct `sdkwork-routes-*` import — per API_ASSEMBLY_SPEC §3/§6.1. The
    // contribution is framework-wrapped per surface (the host MUST NOT apply a
    // second Web Framework layer); its domain context injectors are chained
    // into the finalize call below. The app-surface composition spawns the
    // Memory background workers, keeping worker ownership single.
    let memory_backend_contribution =
        sdkwork_api_memory_assembly::assemble_backend_api_contribution_from_env()
            .await
            .map_err(anyhow::Error::msg)?;
    let backend_router = backend_router.merge(memory_backend_contribution.router);
    let app_router = sdkwork_routes_cloudrouter_app_api::router_with_postgres_shared_runtime(
        sdkwork_routes_cloudrouter_app_api::PostgresSharedRuntime {
            config: context.database_config.clone(),
            pool,
            database_pool: context.database_pool.clone(),
            catalog: Arc::clone(&context.catalog),
            api_key_security_config: context.api_key_security_config.clone(),
            upstream_credential_security_config: context
                .upstream_credential_security_config
                .clone(),
            trusted_subject_config: context.trusted_subject_config.clone(),
            app_session_config: context.app_session_config.clone(),
            deployment_mode: context.deployment_mode,
            request_limits_config: context.request_limits_config,
            app_runtime_gateway_client: Arc::clone(&context.app_runtime_gateway_client),
            app_runtime_stream_bus: Arc::clone(&context.app_runtime_stream_bus),
            model_ranking_refresh_worker_config: context
                .model_ranking_refresh_worker_config
                .clone(),
            // The app ai-metering read stores (usage logs, dashboard overview,
            // settlements dashboard, app routing, model ranking refresh) read
            // `ai_metering_*` tables co-located in the commerce pool.
            commerce_pool: context.commerce_pool.clone(),
            // Share the process cache manager with the backend surface so a site-settings
            // write on any replica evicts the portal read cache on every replica.
            cache_manager: Some(context.cache_manager.clone()),
        },
    )
    .await
    .map_err(anyhow::Error::new)?;
    // Partner join (伙伴计划) app surface (`/app/v3/api/partner_join/*`) is
    // dependency-owned. It enters through the partner API assembly entrypoint
    // on the shared commerce pool — not through a direct `sdkwork-routes-*`
    // import — per API_ASSEMBLY_SPEC §3/§6.1, and must be merged before the
    // Web Framework layer is installed by `finalize_all_in_one_route_surfaces`.
    let partner_app_assembly =
        sdkwork_api_partner_assembly::assemble_app_business_router_with_pool(
            payment_host.database_pool(),
        )
        .await
        .map_err(anyhow::Error::msg)?;
    let app_router = app_router.merge(partner_app_assembly.router);
    let (backend_router, app_router) = finalize_all_in_one_route_surfaces(
        &context.database_config,
        &context.database_pool,
        backend_router,
        app_router,
        rtc_backend_contribution
            .domain_context_injectors
            .into_iter()
            .chain(skills_backend_contribution.domain_context_injectors)
            .chain(mcp_backend_contribution.domain_context_injectors)
            .chain(agents_backend_contribution.domain_context_injectors)
            .chain(plugins_backend_contribution.domain_context_injectors)
            .chain(memory_backend_contribution.domain_context_injectors)
            .collect(),
        iam_allowed_audiences,
    )
    .await;
    // Open-api surface request logging: every request that reaches the gateway
    // upstream has passed an open capability router (path matched against the
    // capability's OpenAPI authority), so all open-api calls are recorded with
    // `Permanent` retention — external consumers' paid traffic is accounting
    // evidence and must never be purged. The capture layer mounts on the
    // single shared upstream (`EdgeInProcessUpstreams.gateway_router`), which
    // the 11 capability routers all forward to, so no request is captured
    // twice.
    let mut open_retention_policy = sdkwork_api_log_assembly::LogRetentionPolicy::default_month();
    open_retention_policy.default_retention = sdkwork_api_log_assembly::LogRetention::Permanent;
    let open_surface_resolver: std::sync::Arc<sdkwork_api_log_assembly::ApiSurfaceResolver> =
        std::sync::Arc::new(|_path| sdkwork_api_log_assembly::LogApiSurface::OpenApi);
    let open_log_assembly = sdkwork_api_log_assembly::assemble_backend_business_router_with_pool(
        &context.database_pool,
        "sdkwork-cloudrouter-open",
        Some(open_retention_policy),
        Some(open_surface_resolver),
        context.trust_forwarded_headers,
    )
    .await
    .map_err(anyhow::Error::msg)?;
    let gateway_router = gateway_router.layer(open_log_assembly.capture_layer);
    // The Agents runtime runs in this process in the all-in-one topology, but
    // the Agents and Generations transports refuse to dial their own listener.
    // Hand each composed surface to the Agents runtime as the declared
    // in-process port:
    // - CloudRouter open-api (`/v1/*`) for chat/model turns;
    // - the app-api surface for the generations MCP tools (`/app/v3/api/generations/*`).
    // Without these installations, Agents chat and generation tool turns fail
    // closed with `EmbeddedSurfaceNotWired` in the standalone profile.
    //
    // The Knowledgebase surface is intentionally not installed: this
    // composition root does not mount the Knowledgebase app-api routes, so
    // handing over a dispatcher for an unmounted surface would turn a clear
    // missing-wiring error into a silent 404.
    install_embedded_agent_runtime_surfaces(&gateway_router, &app_router);
    Ok(EdgeInProcessUpstreams::new(
        gateway_router,
        backend_router,
        app_router,
    ))
}

fn embedded_surface_dispatcher(router: Router) -> EmbeddedSurfaceDispatcher {
    Arc::new(move |request| {
        let router = router.clone();
        Box::pin(async move { router.oneshot(request).await })
    })
}

fn install_embedded_agent_runtime_surfaces(gateway_router: &Router, app_router: &Router) {
    let cloudrouter_installed = install_embedded_cloudrouter_surface(
        embedded_surface_dispatcher(gateway_router.clone()),
    );
    if !cloudrouter_installed {
        tracing::debug!(
            target: "sdkwork.cloudrouter.agents",
            "embedded cloudrouter open-api surface was already installed; keeping the first"
        );
    }
    let app_dispatcher = embedded_surface_dispatcher(app_router.clone());
    let generations_installed =
        sdkwork_api_agents_assembly::install_embedded_generations_surface(app_dispatcher);
    if !generations_installed {
        tracing::debug!(
            target: "sdkwork.cloudrouter.agents",
            "embedded generations app-api surface was already installed; keeping the first"
        );
    }
}

async fn all_in_one_runtime_context_from_env() -> anyhow::Result<AllInOneRuntimeContext> {
    let runtime_toml = RuntimeTomlConfig::from_env_config_file().map_err(anyhow::Error::msg)?;
    let runtime_toml_ref = runtime_toml.as_ref();
    let deployment_mode = validate_runtime_snowflake_node_id_configuration(runtime_toml_ref)
        .map_err(anyhow::Error::new)?;
    let query_string_api_key_policy = QueryStringApiKeyPolicy::from_configured_runtime(
        DeploymentRuntime::resolve_configured(runtime_toml_ref).map_err(anyhow::Error::msg)?,
    );
    let profile = RuntimeConfigProfile::from_env_or_runtime_toml(runtime_toml_ref)
        .unwrap_or(RuntimeConfigProfile::Server);
    let trust_forwarded_headers = sdkwork_cloudrouter_config::runtime::config_bool(
        crate::edge_server_runtime_config::ENV_EDGE_TRUST_FORWARDED_HEADERS,
        runtime_toml_ref.and_then(|config| config.server.trust_forwarded_headers),
    )
    .map_err(anyhow::Error::msg)?
    .unwrap_or(false);
    let database_config = DatabaseConfig::from_env_or_runtime_toml_or_initialize(runtime_toml_ref)
        .map_err(anyhow::Error::msg)?
        .ok_or_else(|| {
            anyhow::Error::msg(format!(
                "SDKWORK_DATABASE_URL is required for all-in-one startup.\n{}",
                DatabaseConfig::startup_help_text(profile)
            ))
        })?;
    require_postgres_server_database(&database_config).map_err(anyhow::Error::new)?;
    sdkwork_cloudrouter_http::materialize_federated_database_env_from_config(&database_config);
    let api_key_security_config = require_api_key_security_config(
        ApiKeySecurityConfig::from_env_or_runtime_toml(runtime_toml_ref)
            .map_err(GatewayRouterError::Config)?,
    )
    .map_err(anyhow::Error::new)?;
    let upstream_credential_security_config = require_upstream_credential_security_config(
        UpstreamCredentialSecurityConfig::from_env_or_runtime_toml(runtime_toml_ref)
            .map_err(GatewayRouterError::Config)?,
    )
    .map_err(anyhow::Error::new)?;
    let trusted_subject_config = TrustedSubjectConfig::from_env_or_runtime_toml(runtime_toml_ref)
        .map_err(anyhow::Error::msg)?
        .ok_or_else(|| {
            anyhow::Error::msg(format!(
                "{} is required when all-in-one runtime is enabled",
                TrustedSubjectConfig::ENV_TRUSTED_SUBJECT_SECRET
            ))
        })?;
    let app_session_config = AppSessionConfig::from_env_or_runtime_toml(runtime_toml_ref)
        .map_err(anyhow::Error::msg)?
        .ok_or_else(|| {
            anyhow::Error::msg(format!(
                "{} is required when all-in-one runtime is enabled",
                AppSessionConfig::ENV_APP_SESSION_SECRET
            ))
        })?;
    ensure_no_known_default_secret_material(
        [
            (
                "SDKWORK_CLOUDROUTER_API_KEY_PEPPER",
                Some(api_key_security_config.pepper_secret()),
            ),
            (
                "SDKWORK_CLOUDROUTER_UPSTREAM_CREDENTIAL_KEY_RING",
                Some(upstream_credential_security_config.active_key()),
            ),
            (
                "SDKWORK_CLOUDROUTER_UPSTREAM_CREDENTIAL_KEY_RING",
                Some(upstream_credential_security_config.fingerprint_key()),
            ),
            (
                "SDKWORK_CLOUDROUTER_TRUSTED_SUBJECT_SECRET",
                Some(trusted_subject_config.signing_secret()),
            ),
            (
                "SDKWORK_CLOUDROUTER_APP_SESSION_SECRET",
                Some(app_session_config.signing_secret()),
            ),
        ],
        // All-in-one startup already enforced `require_postgres_server_database`
        // above, so the posture must not be re-derived from `deployment_mode`.
        SecretHygienePosture::server_deployment(),
    )
    .map_err(anyhow::Error::msg)?;
    let provider_relay_config = ProviderRelayConfig::from_env_or_runtime_toml(runtime_toml_ref)
        .map_err(anyhow::Error::msg)?;
    let provider_secret_map_config =
        ProviderSecretMapConfig::from_env_or_runtime_toml(runtime_toml_ref)
            .map_err(anyhow::Error::msg)?;
    let startup_install_mode = StartupInstallMode::from_env_or_runtime_toml(runtime_toml_ref)
        .map_err(anyhow::Error::msg)?;
    sdkwork_cloudrouter_config::ensure_production_startup_install_policy(
        runtime_toml_ref,
        startup_install_mode,
    )
    .map_err(anyhow::Error::msg)?;
    let usage_settlement_worker_config = resolve_usage_settlement_worker_config(runtime_toml_ref);
    let provider_runtime = provider_relay_runtime_config_from_env_or_toml(runtime_toml_ref)
        .map_err(anyhow::Error::msg)?;
    let provider_adapter_config =
        provider_adapter_config_from_env_or_runtime_toml(runtime_toml_ref)
            .await
            .map_err(anyhow::Error::msg)?;
    let cache_manager =
        sdkwork_routes_cloudrouter_backend_api::shared_cache_manager_from_runtime_toml(
            runtime_toml_ref,
        )
        .map_err(anyhow::Error::new)?;
    let request_limits_config = RequestLimitsConfig::from_env_or_runtime_toml(runtime_toml_ref)
        .map_err(anyhow::Error::msg)?;
    let models_catalog_root =
        sdkwork_routes_cloudrouter_backend_api::shared_models_catalog_root_from_runtime_toml(
            runtime_toml_ref,
        );
    let app_runtime_gateway_client =
        sdkwork_routes_cloudrouter_app_api::shared_runtime_gateway_client_from_runtime_toml(
            runtime_toml_ref,
        )
        .map_err(anyhow::Error::msg)?;
    let app_runtime_stream_bus =
        sdkwork_routes_cloudrouter_app_api::shared_runtime_stream_bus_from_runtime_toml(
            runtime_toml_ref,
            deployment_mode,
        )
        .await
        .map_err(anyhow::Error::new)?;
    let model_ranking_refresh_worker_config =
        sdkwork_routes_cloudrouter_app_api::shared_model_ranking_refresh_worker_config_from_toml(
            runtime_toml_ref,
        )
        .map_err(anyhow::Error::msg)?;
    let app_catalog_refresh_interval =
        sdkwork_routes_cloudrouter_app_api::shared_runtime_catalog_refresh_interval_from_toml(
            runtime_toml_ref,
        )
        .map_err(anyhow::Error::msg)?;
    let shared_catalog_refresh_interval = provider_runtime
        .catalog_refresh_interval
        .min(app_catalog_refresh_interval);
    let credential_secret_codec =
        credential_secret_codec_from_config(&upstream_credential_security_config)
            .map_err(anyhow::Error::new)?;

    {
        let database_pool =
                sdkwork_cloudrouter_router_service::infrastructure::sql::pool::connect_standard_database_pool(
                    &database_config,
                )
                .await
                .map_err(|error| {
                    anyhow::Error::new(GatewayRouterError::Postgres(
                        PostgresCatalogLoadError::Database(sqlx::Error::Configuration(
                            error.to_string().into(),
                        )),
                    ))
                })?;
        prepare_cloud_router_database_lifecycle(database_pool.clone())
            .await
            .map_err(anyhow::Error::new)?;
        sdkwork_cloudrouter_router_service::infrastructure::sql::bootstrap_cloud_runtime_id_generator(
            &database_pool,
            crate::SERVICE_NAME,
        )
        .await
        .map_err(anyhow::Error::new)?;
        let pool = database_pool.as_postgres().cloned().ok_or_else(|| {
            anyhow::Error::new(GatewayRouterError::Postgres(
                PostgresCatalogLoadError::Database(sqlx::Error::Configuration(
                    "expected postgres database pool".into(),
                )),
            ))
        })?;
        let database_installer = Arc::new(
            DatabaseInstaller::for_postgres(pool.clone())
                .with_admin_model_store(Arc::new(PostgresModelCatalogAdminStore::new(pool.clone())))
                .with_credential_secret_codec(credential_secret_codec.clone())
                .with_env_options()
                .map_err(anyhow::Error::new)?,
        );
        if startup_install_mode.should_ensure() {
            database_installer
                .ensure_bootstrap_data()
                .await
                .map_err(anyhow::Error::new)?;
        }
        let snapshot = PostgresPricingCatalogLoader::with_credential_secret_codec(
            pool.clone(),
            credential_secret_codec.clone(),
        )
        .with_circuit_breaker_recovery_window_seconds(
            provider_runtime.circuit_breaker_recovery_window_seconds,
        )
        .load_snapshot()
        .await
        .map_err(anyhow::Error::new)?;
        log_gateway_runtime_catalog_snapshot_summary("postgres", "startup", snapshot.summary());
        let provider_secret_resolver = openai_runtime_relay_secret_resolver(
            provider_secret_map_config.clone(),
            snapshot.managed_provider_secrets(),
        );
        let catalog = Arc::new(RefreshableSqlPricingCatalog::new(snapshot));
        let open_api_model_exposure = Arc::new(SystemCatalogModelExposureCache::new(Arc::new(
            PostgresSystemCatalogModelExposureSource::new(pool.clone()),
        )));
        // The ai-metering module (`ai_metering_usage`/`ai_metering_request_trace`)
        // is co-located with the account `acct_*` ledger in the federated
        // commerce pool, so the settlement worker must run on the commerce
        // pool rather than the gateway pool (S3 settles facts and ledger
        // entries in one transaction). Bootstrap the payment service host
        // here once and reuse it from the all-in-one assembly.
        let payment_host = std::sync::Arc::new(
            sdkwork_payment_service_host::PaymentServiceHost::from_env()
                .await
                .map_err(anyhow::Error::msg)?,
        );
        let commerce_pool = payment_host
            .database_pool()
            .as_postgres()
            .cloned()
            .ok_or_else(|| {
                anyhow::Error::msg(
                    "all-in-one commerce runtime requires a PostgreSQL database pool",
                )
            })?;
        let usage_settlement_wakeup = maybe_spawn_postgres_usage_settlement_worker(
            &commerce_pool,
            usage_settlement_worker_config,
        )
        .await
        .map_err(anyhow::Error::new)?;
        maybe_spawn_postgres_usage_retention_worker(
            &commerce_pool,
            resolve_usage_retention_config(runtime_toml.as_ref()),
        )
        .await
        .map_err(anyhow::Error::new)?;
        maybe_spawn_postgres_payment_reconciliation_worker(
            &commerce_pool,
            resolve_payment_reconciliation_worker_config(runtime_toml.as_ref()),
        )
        .await
        .map_err(anyhow::Error::new)?;
        maybe_spawn_postgres_upstream_credential_rotation_worker(
            &pool,
            resolve_upstream_credential_rotation_config(runtime_toml.as_ref()),
        )
        .await
        .map_err(anyhow::Error::new)?;
        maybe_spawn_postgres_account_test_monitor_worker(&pool, credential_secret_codec.clone())
            .await
            .map_err(anyhow::Error::new)?;
        maybe_spawn_postgres_hold_sweep_worker(&commerce_pool)
            .await
            .map_err(anyhow::Error::new)?;
        maybe_spawn_postgres_runtime_invocation_reaper(&commerce_pool)
            .await
            .map_err(anyhow::Error::new)?;
        spawn_postgres_catalog_refresh_worker(
            &pool,
            Arc::clone(&catalog),
            provider_secret_resolver.clone(),
            credential_secret_codec.clone(),
            shared_catalog_refresh_interval,
            provider_runtime.circuit_breaker_recovery_window_seconds,
        );
        spawn_model_catalog_sync_worker(
            pool.clone(),
            Arc::clone(&database_installer),
            Arc::clone(&catalog),
            provider_secret_resolver.clone(),
            credential_secret_codec,
            Some(Arc::clone(&open_api_model_exposure)),
            provider_runtime.model_catalog_sync_interval,
            provider_runtime.circuit_breaker_recovery_window_seconds,
        );
        Ok(AllInOneRuntimeContext {
            database_config,
            database_pool,
            trust_forwarded_headers,
            database_installer,
            catalog,
            api_key_security_config,
            upstream_credential_security_config,
            provider_relay_config,
            provider_adapter_config,
            provider_secret_resolver,
            trusted_subject_config,
            app_session_config,
            provider_runtime_config: provider_runtime,
            cache_manager,
            request_limits_config,
            models_catalog_root,
            deployment_mode,
            query_string_api_key_policy,
            app_runtime_gateway_client,
            app_runtime_stream_bus,
            model_ranking_refresh_worker_config,
            usage_settlement_wakeup,
            commerce_pool,
            payment_host,
            open_api_model_exposure,
        })
    }
}

async fn build_gateway_router_from_all_in_one_context(
    context: &AllInOneRuntimeContext,
) -> anyhow::Result<Router> {
    let api_key_hasher =
        build_api_key_hasher(&context.api_key_security_config).map_err(anyhow::Error::new)?;
    let pool = context
        .database_pool
        .as_postgres()
        .cloned()
        .ok_or_else(|| {
            anyhow::Error::msg("all-in-one runtime requires a PostgreSQL database pool")
        })?;
    let usage_recorder: UsageRecorder =
        Arc::new(PostgresGatewayUsageRecorder::new_with_attribution(
            // Usage facts land in the ai-metering module, which is co-located
            // with the account ledger in the federated commerce pool.
            context.commerce_pool.clone(),
            gateway_trace_attribution(),
        ));
    let primary_usage_recorder = wrap_usage_recorder_with_settlement_wakeup(
        usage_recorder,
        context.usage_settlement_wakeup.clone(),
    );

    let runtime_toml = RuntimeTomlConfig::from_env_config_file().map_err(anyhow::Error::msg)?;
    let (usage_recorder, accounting_retry_health) =
        wrap_usage_recorder_with_durable_accounting_retry(
            primary_usage_recorder,
            gateway_trace_attribution(),
            runtime_toml.as_ref(),
            context.deployment_mode,
        )
        .await
        .map_err(anyhow::Error::new)?;
    let settlement_config = resolve_usage_settlement_worker_config(runtime_toml.as_ref());
    let readiness_check = sdkwork_cloudrouter_router_service::infrastructure::sql::pool::postgres_runtime_readiness_check(
            context.commerce_pool.clone(),
            runtime_toml.as_ref(),
            settlement_config,
        );
    let readiness_check =
        combine_accounting_retry_readiness(readiness_check, accounting_retry_health);
    let redis_config =
        sdkwork_cloudrouter_config::RedisConfig::from_env_or_runtime_toml(runtime_toml.as_ref())
            .ok()
            .flatten();
    let call_chain = build_gateway_call_chain(
        &pool,
        &context.catalog,
        redis_config.as_ref(),
        Some(context.provider_runtime_config.tenant_inflight_config),
        context
            .provider_runtime_config
            .tenant_inflight_use_chain_stage,
    );

    let account_store = Arc::new(PostgresCommerceAccountStore::new(
        resolve_account_pool().await?,
    ));
    let gateway_balance_store: Arc<
        dyn sdkwork_cloudrouter_router_service::api::GatewayBalanceStore,
    > = Arc::new(PostgresGatewayBalanceStore::new(Arc::clone(&account_store)));
    let billing_store: Arc<
        dyn sdkwork_cloudrouter_router_service::ports::GatewayBillingStore + Send + Sync,
    > = Arc::new(PostgresGatewayBillingStore::new(
        context.commerce_pool.clone(),
        Arc::clone(&account_store),
        context.usage_settlement_wakeup.is_some(),
    ));
    // 团队计费：投影表缺失时自动降级为恒个人计费（fail-safe）。
    let billing_subject_resolver =
        sdkwork_cloudrouter_router_service::infrastructure::sql::postgres::billing_subject_resolver::billing_subject_resolver_for_pool(
            pool.clone(),
        )
        .await;

    let enterprise_seat_resolver: Option<
        Arc<dyn sdkwork_iam_context_service::ActiveEnterpriseSeatResolver>,
    > = Some(Arc::new(
        sdkwork_iam_web_adapter::PostgresActiveEnterpriseSeatResolver::new(Arc::new(pool.clone())),
    ));
    let router = router_with_database_runtime_routes(DatabaseRuntimeRoutesInput {
        base_router: router_with_database_status_and_passthrough_placeholder(
            Some(&context.database_config),
            // The static passthrough placeholder must not shadow the
            // invocation pipeline: its explicit /v1/chat/completions route
            // would intercept every chat request with a 501
            // "openai_passthrough_not_configured" before the invocation
            // catch-all can handle it. Only install it when neither the
            // provider secret resolver nor a static relay config exists
            // (mirrors the database-runtime wiring).
            context.provider_secret_resolver.is_none() && context.provider_relay_config.is_none(),
            readiness_check,
            Some(context.deployment_mode),
        ),
        catalog: Arc::clone(&context.catalog),
        api_key_hasher: Arc::clone(&api_key_hasher),
        provider_secret_resolver: context.provider_secret_resolver.clone(),
        invocation_sticky_store: Some(Arc::new(InvocationStickyObjectRouteStore::postgres(
            pool.clone(),
        ))),
        usage_recorder: Some(usage_recorder),
        health_recorder: Some(Arc::new(PostgresUpstreamHealthRecorder::new(pool.clone()))),
        async_usage_store: Some(Arc::new(PostgresAsyncUsageTaskStore::new(
            context.commerce_pool.clone(),
        ))),
        decision_log_recorder: Some(Arc::new(PostgresRoutingDecisionLogRecorder::new(
            pool.clone(),
        ))),
        provider_passthrough_config: context.provider_relay_config.clone(),
        provider_adapter_config: context.provider_adapter_config.clone(),
        provider_runtime_config: context.provider_runtime_config.clone(),
        query_string_api_key_policy: context.query_string_api_key_policy,
        runtime_toml: runtime_toml.as_ref(),
        request_limits_config: context.request_limits_config,
        call_chain,
        gateway_balance_store: Some(Arc::clone(&gateway_balance_store)),
        billing_store,
        billing_subject_resolver: Some(billing_subject_resolver),
        open_api_model_exposure: Some(Arc::clone(&context.open_api_model_exposure)),
        // Resolves non-API-key bearer credentials (SDKWork login auth tokens)
        // into the session identity so open-api model routes accept the agents
        // turn executor's auth-token channel (vendor compatibility surface,
        // API_SPEC §4.5.2). The account group is selected after classification,
        // per modality. Mirrors the database-runtime wiring in
        // `router_with_database_api_key_and_provider_configs`.
        auth_token_authenticator: Some(Arc::new(
            IamAuthTokenAuthenticator::new(context.database_pool.clone())
                .with_enterprise_seat_resolver(enterprise_seat_resolver)
                .with_cache(resolve_auth_token_cache(runtime_toml.as_ref()).await),
        )),
    })
    .map_err(anyhow::Error::new)?;
    // API-key relay recharge surface (`/v1/recharge/*`). It is mounted next to
    // the gateway-native balance endpoint: another Cloud Router deployment uses
    // its supplier account API key against these routes, and the management
    // console reaches the same contract through the backend recharge handlers.
    let recharge_store: Arc<dyn sdkwork_cloudrouter_router_service::api::OpenRechargeStore> =
        Arc::new(
            sdkwork_cloudrouter_open_recharge_repository_sqlx::PostgresOpenRechargeStore::new(
                context.commerce_pool.clone(),
            ),
        );
    Ok(router.merge(
        sdkwork_cloudrouter_router_service::api::open_recharge_router(
            Arc::clone(&context.catalog),
            api_key_hasher,
            recharge_store,
            gateway_balance_store,
        ),
    ))
}

/// Bootstraps the account-domain service host and returns its PostgreSQL
/// pool.
///
/// The Token Bank wallet lives in the account domain (`acct_*` tables, see
/// the sdkwork-account database manifest). Bootstrapping the account host runs
/// that domain's schema lifecycle inside the shared workspace database, so the
/// gateway balance endpoint can read wallet balances — the cloudrouter main
/// database does not contain the account tables.
async fn resolve_account_pool() -> anyhow::Result<sqlx::PgPool> {
    let account_pool = sdkwork_account_service_host::AccountServiceHost::from_env()
        .await
        .map_err(anyhow::Error::msg)?
        .database_pool()
        .as_postgres()
        .cloned()
        .ok_or_else(|| {
            anyhow::Error::msg("all-in-one account runtime requires a PostgreSQL database pool")
        })?;
    Ok(account_pool)
}

fn validate_runtime_snowflake_node_id_configuration(
    runtime_toml: Option<&RuntimeTomlConfig>,
) -> Result<DeploymentMode, GatewayRouterError> {
    sdkwork_cloudrouter_router_service::infrastructure::sql::validate_cloud_runtime_id_configuration(
        runtime_toml,
    )
    .map_err(|error| GatewayRouterError::Config(error.to_string()))
}

fn require_postgres_server_database(config: &DatabaseConfig) -> Result<(), GatewayRouterError> {
    if matches!(config.engine, DatabaseEngine::Postgres) {
        return Ok(());
    }
    Err(GatewayRouterError::Config(
        "Cloud Router server runtime requires PostgreSQL; SQLite is client-local only".to_owned(),
    ))
}

async fn prepare_cloud_router_database_lifecycle(
    pool: DatabasePool,
) -> Result<(), GatewayRouterError> {
    // Runtime bootstrap honors the module manifest and `SDKWORK_DATABASE_*`
    // lifecycle switches: auto-migrate and seed-on-boot run in guarded
    // development/staging and are rejected for production environments
    // (DATABASE_FRAMEWORK_SPEC.md §4.3).
    bootstrap_cloud_router_database(pool)
        .await
        .map_err(|error| {
            GatewayRouterError::Installer(DatabaseInstallError::InvalidState(error))
        })?;
    Ok(())
}

fn database_config_from_env_for_startup(
    runtime_toml: Option<&RuntimeTomlConfig>,
) -> Result<Option<DatabaseConfig>, GatewayRouterError> {
    let profile = RuntimeConfigProfile::from_env_or_runtime_toml(runtime_toml)
        .map_err(GatewayRouterError::Config)?;
    if profile == RuntimeConfigProfile::Server {
        return DatabaseConfig::from_env_or_runtime_toml_or_initialize(runtime_toml)
            .map_err(GatewayRouterError::Config);
    }

    let config = DatabaseConfig::from_env().map_err(GatewayRouterError::Config)?;
    let location = DatabaseConfig::runtime_config_location_from_env(profile);
    if let Some(config) = &config {
        config
            .validate_for_runtime_profile_at(profile, &location)
            .map_err(GatewayRouterError::Config)?;
        return Ok(Some(config.clone()));
    }
    Ok(None)
}

async fn maybe_spawn_postgres_usage_settlement_worker(
    pool: &PgPool,
    config: UsageSettlementWorkerConfig,
) -> Result<Option<Arc<Notify>>, GatewayRouterError> {
    let global_async_billing = matches!(
        std::env::var("SDKWORK_CLOUDROUTER_BILLING_SETTLEMENT_MODE")
            .ok()
            .map(|value| value.trim().to_ascii_lowercase()),
        Some(value) if value == "async" || value == "asynchronous"
    );
    let has_async_pricing_plan = sqlx::query_scalar::<_, bool>(
        r#"
        SELECT EXISTS (
            SELECT 1
            FROM cloudrouter_pricing_plan
            WHERE deleted_at IS NULL
              AND lower(COALESCE(metadata->>'settlementMode', 'synchronous'))
                  IN ('async', 'asynchronous')
        )
        "#,
    )
    .fetch_one(pool)
    .await
    .map_err(|error| GatewayRouterError::Postgres(PostgresCatalogLoadError::Database(error)))?;
    let config = config.normalized();
    if !config.enabled {
        if !global_async_billing && !has_async_pricing_plan {
            return Ok(None);
        }
        return Err(GatewayRouterError::Config(
            "asynchronous billing requires the usage settlement worker to be enabled".to_owned(),
        ));
    }
    if !sdkwork_cloudrouter_router_service::infrastructure::sql::pool::postgres_usage_settlement_schema_ready(pool)
        .await
        .map_err(|error| GatewayRouterError::Postgres(PostgresCatalogLoadError::Database(error)))?
    {
        return Err(GatewayRouterError::Config(
            "asynchronous billing requires the Postgres usage settlement schema".to_owned(),
        ));
    }
    let store: SettlementStore = Arc::new(PostgresUsageSettlementStore::new(
        pool.clone(),
        Arc::new(PostgresCommerceAccountStore::new(pool.clone())),
    ));
    let usage_settlement_wakeup = Arc::new(Notify::new());
    spawn_usage_settlement_worker(store, config, Some(Arc::clone(&usage_settlement_wakeup)));
    Ok(Some(usage_settlement_wakeup))
}

async fn maybe_spawn_postgres_usage_retention_worker(
    pool: &PgPool,
    config: UsageRetentionConfig,
) -> Result<(), GatewayRouterError> {
    let config = config.normalized();
    if !config.enabled {
        return Ok(());
    }
    let store: Arc<dyn UsageRetentionStore + Send + Sync> =
        Arc::new(PostgresUsageRetentionStore::new(pool.clone()));
    let worker = UsageRetentionWorker::new(store, config);
    let interval = Duration::from_millis(worker.config().interval_millis);
    let mut shutdown_rx = sdkwork_cloudrouter_http::subscribe_shutdown_signal();
    tokio::spawn(async move {
        loop {
            if let Err(error) = worker.run_once().await {
                tracing::warn!(error = %error, "usage retention worker run failed");
            }
            tokio::select! {
                _ = shutdown_rx.recv() => break,
                _ = sleep(interval) => {}
            }
        }
        tracing::info!("usage retention worker stopped");
    });
    Ok(())
}

/// Closes runtime invocations that never reached a terminal state.
///
/// A graceful shutdown waits for stream producers, but a producer that exceeds
/// the hard deadline is killed mid-flight. This sweep runs at startup (and
/// periodically) so those invocations do not stay `running` forever: it writes
/// the missing terminal event and marks the invocation failed.
async fn maybe_spawn_postgres_runtime_invocation_reaper(
    pool: &PgPool,
) -> Result<(), GatewayRouterError> {
    if !sdkwork_cloudrouter_router_service::infrastructure::sql::pool::postgres_runtime_schema_ready(
        pool,
    )
    .await
    .map_err(|error| GatewayRouterError::Postgres(PostgresCatalogLoadError::Database(error)))?
    {
        return Ok(());
    }
    let store: Arc<dyn RuntimeInvocationReaperStore + Send + Sync> =
        Arc::new(PostgresRuntimeInvocationReaperStore::new(pool.clone()));
    let reaper = RuntimeInvocationReaper::new(store, RuntimeInvocationReaperConfig::default());
    let interval = reaper.config().interval;
    let mut shutdown_rx = sdkwork_cloudrouter_http::subscribe_shutdown_signal();
    tokio::spawn(async move {
        loop {
            match reaper.run_once().await {
                Ok(0) => {}
                Ok(reaped) => {
                    tracing::warn!(
                        reaped,
                        "closed abandoned runtime invocations that missed their terminal event"
                    );
                }
                Err(error) => {
                    tracing::warn!(error = %error, "runtime invocation reaper run failed");
                }
            }
            tokio::select! {
                _ = shutdown_rx.recv() => break,
                _ = sleep(interval) => {}
            }
        }
        tracing::info!("runtime invocation reaper stopped");
    });
    Ok(())
}

async fn maybe_spawn_postgres_payment_reconciliation_worker(
    pool: &PgPool,
    config: PaymentReconciliationWorkerConfig,
) -> Result<(), GatewayRouterError> {
    let config = config.normalized();
    if !config.enabled {
        return Ok(());
    }
    if !sdkwork_cloudrouter_router_service::infrastructure::sql::pool::postgres_payment_reconciliation_schema_ready(
        pool,
    )
    .await
    .map_err(|error| GatewayRouterError::Postgres(PostgresCatalogLoadError::Database(error)))?
    {
        tracing::warn!(
            "payment reconciliation worker is enabled but Postgres payment reconciliation schema is incomplete"
        );
        return Ok(());
    }
    let store: Arc<dyn PaymentReconciliationRuntimeStore + Send + Sync> =
        Arc::new(PostgresPaymentReconciliationRuntimeStore::new(pool.clone()));
    let worker = PaymentReconciliationWorker::new(store, Arc::new(OsApiKeySecretGenerator), config);
    let interval = Duration::from_millis(worker.config().interval_millis);
    let mut shutdown_rx = sdkwork_cloudrouter_http::subscribe_shutdown_signal();
    tokio::spawn(async move {
        loop {
            if let Err(error) = worker.run_once().await {
                tracing::warn!(error = %error, "payment reconciliation worker run failed");
            }
            tokio::select! {
                _ = shutdown_rx.recv() => break,
                _ = sleep(interval) => {}
            }
        }
        tracing::info!("payment reconciliation worker stopped");
    });
    Ok(())
}

/// Releases prepaid holds whose lifetime elapsed, across every tenant.
///
/// A hold is created per request and normally settled within seconds. An aborted
/// stream leaves one behind, and until now nothing but an operator-triggered
/// per-tenant sweep released it, so the frozen amount stayed unavailable for the
/// whole TTL (44% of a wallet in the production incident). Releasing here does
/// not forgive a charge: recorded usage is captured by the settlement path, which
/// handles an expired hold through its own capture suffix.
async fn maybe_spawn_postgres_hold_sweep_worker(pool: &PgPool) -> Result<(), GatewayRouterError> {
    let interval_seconds = hold_sweep_interval_seconds();
    if interval_seconds == 0 {
        tracing::info!("hold sweep worker disabled by configuration");
        return Ok(());
    }
    let store = Arc::new(PostgresCommerceAccountStore::new(pool.clone()));
    let interval = Duration::from_secs(interval_seconds);
    let mut shutdown_rx = sdkwork_cloudrouter_http::subscribe_shutdown_signal();
    tokio::spawn(async move {
        loop {
            match store.sweep_expired_holds().await {
                Ok(outcome) if outcome.expired_hold_count > 0 => tracing::info!(
                    expired_hold_count = outcome.expired_hold_count,
                    released_points = %outcome.released_amount_total,
                    "released expired prepaid holds"
                ),
                Ok(_) => {}
                Err(error) => tracing::warn!(error = %error.message(), "hold sweep failed"),
            }
            tokio::select! {
                _ = shutdown_rx.recv() => break,
                _ = sleep(interval) => {}
            }
        }
        tracing::info!("hold sweep worker stopped");
    });
    Ok(())
}

/// Sweep cadence. `0` disables the worker; the default keeps an abandoned
/// reservation from outliving its request by more than a minute.
fn hold_sweep_interval_seconds() -> u64 {
    std::env::var("SDKWORK_CLOUDROUTER_HOLD_SWEEP_INTERVAL_SECONDS")
        .ok()
        .and_then(|value| value.trim().parse::<u64>().ok())
        .unwrap_or(60)
}

async fn maybe_spawn_postgres_upstream_credential_rotation_worker(
    pool: &PgPool,
    config: UpstreamCredentialRotationConfig,
) -> Result<(), GatewayRouterError> {
    let config = config.normalized();
    if !config.enabled {
        return Ok(());
    }
    let store: Arc<dyn UpstreamCredentialRotationStore + Send + Sync> =
        Arc::new(PostgresUpstreamCredentialRotationStore::new(pool.clone()));
    let worker = UpstreamCredentialRotationWorker::new(store, config);
    let interval = Duration::from_millis(worker.config().interval_millis);
    let mut shutdown_rx = sdkwork_cloudrouter_http::subscribe_shutdown_signal();
    tokio::spawn(async move {
        loop {
            if let Err(error) = worker.run_once().await {
                tracing::warn!(error = %error, "upstream credential rotation worker run failed");
            }
            tokio::select! {
                _ = shutdown_rx.recv() => break,
                _ = sleep(interval) => {}
            }
        }
        tracing::info!("upstream credential rotation worker stopped");
    });
    Ok(())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct AccountTestMonitorConfig {
    enabled: bool,
    interval_seconds: u64,
    batch_size: i64,
    timeout_ms: u64,
}

fn resolve_account_test_monitor_config() -> AccountTestMonitorConfig {
    let enabled = std::env::var("SDKWORK_CLOUDROUTER_ACCOUNT_TEST_MONITOR_ENABLED")
        .ok()
        .map(|value| {
            matches!(
                value.trim().to_ascii_lowercase().as_str(),
                "1" | "true" | "yes" | "on"
            )
        })
        .unwrap_or(true);
    let interval_seconds = std::env::var("SDKWORK_CLOUDROUTER_ACCOUNT_TEST_MONITOR_INTERVAL_SECONDS")
        .ok()
        .and_then(|value| value.trim().parse::<u64>().ok())
        .unwrap_or(900)
        .clamp(30, 86_400);
    let batch_size = std::env::var("SDKWORK_CLOUDROUTER_ACCOUNT_TEST_MONITOR_BATCH_SIZE")
        .ok()
        .and_then(|value| value.trim().parse::<i64>().ok())
        .unwrap_or(20)
        .clamp(1, 200);
    let timeout_ms = std::env::var("SDKWORK_CLOUDROUTER_ACCOUNT_TEST_MONITOR_TIMEOUT_MS")
        .ok()
        .and_then(|value| value.trim().parse::<u64>().ok())
        .unwrap_or(10_000)
        .clamp(500, 60_000);
    AccountTestMonitorConfig {
        enabled,
        interval_seconds,
        batch_size,
        timeout_ms,
    }
}

async fn maybe_spawn_postgres_account_test_monitor_worker(
    pool: &PgPool,
    credential_secret_codec: Arc<dyn UpstreamCredentialSecretCodec + Send + Sync>,
) -> Result<(), GatewayRouterError> {
    let config = resolve_account_test_monitor_config();
    if !config.enabled {
        return Ok(());
    }
    let verifier: Arc<dyn AdminUpstreamAccountVerifier + Send + Sync> =
        Arc::new(PostgresAdminUpstreamAccountVerifier::new(
            pool.clone(),
            credential_secret_codec,
        ));
    let monitor_pool = pool.clone();
    let interval = Duration::from_secs(config.interval_seconds);
    let mut shutdown_rx = sdkwork_cloudrouter_http::subscribe_shutdown_signal();
    tokio::spawn(async move {
        loop {
            if let Err(error) =
                run_account_test_monitor_batch(&monitor_pool, Arc::clone(&verifier), config).await
            {
                let message = redact_error_message(&error.to_string());
                tracing::warn!(
                    error = %message,
                    "upstream account test monitor batch failed"
                );
            }
            tokio::select! {
                _ = shutdown_rx.recv() => break,
                _ = sleep(interval) => {}
            }
        }
        tracing::info!("upstream account test monitor worker stopped");
    });
    Ok(())
}

async fn run_account_test_monitor_batch(
    pool: &PgPool,
    verifier: Arc<dyn AdminUpstreamAccountVerifier + Send + Sync>,
    config: AccountTestMonitorConfig,
) -> Result<(), sqlx::Error> {
    let rows = sqlx::query(
        r#"
        SELECT
            account.tenant_id,
            account.organization_id,
            account.id AS account_id,
            TO_CHAR(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS checked_at
        FROM ai_upstream_account account
        JOIN ai_upstream_supplier supplier
          ON supplier.tenant_id = account.tenant_id
         AND supplier.organization_id = account.organization_id
         AND supplier.id = account.supplier_id
         AND supplier.deleted_at IS NULL
         AND supplier.status = 1
        LEFT JOIN ai_upstream_account_health_state health
          ON health.tenant_id = account.tenant_id
         AND health.organization_id = account.organization_id
         AND health.account_id = account.id
        WHERE account.deleted_at IS NULL
          AND account.status = 1
          AND (
              health.last_verified_at IS NULL
              OR health.last_verified_at
                  <= CURRENT_TIMESTAMP - ($1::bigint * INTERVAL '1 second')
          )
          AND EXISTS (
              SELECT 1
              FROM ai_upstream_account_credential credential
              WHERE credential.tenant_id = account.tenant_id
                AND credential.organization_id = account.organization_id
                AND credential.account_id = account.id
                AND credential.deleted_at IS NULL
                AND credential.status = 1
                AND credential.is_active
                AND (credential.expires_at IS NULL OR credential.expires_at > CURRENT_TIMESTAMP)
                AND NULLIF(credential.secret_ciphertext, '') IS NOT NULL
          )
          AND (
              LOWER(REPLACE(COALESCE(supplier.protocol_code, ''), '-', '_')) IN (
                  'openai', 'openai_v1', 'openai_compatible', 'openai_compat',
                  'openai_chat_completions', 'openai_responses'
              )
              OR EXISTS (
                  SELECT 1
                  FROM ai_upstream_supplier_endpoint endpoint
                  WHERE endpoint.tenant_id = supplier.tenant_id
                    AND endpoint.organization_id = supplier.organization_id
                    AND endpoint.supplier_id = supplier.id
                    AND endpoint.deleted_at IS NULL
                    AND endpoint.status = 1
                    AND LOWER(REPLACE(COALESCE(endpoint.protocol_code, ''), '-', '_')) IN (
                        'openai', 'openai_v1', 'openai_compatible', 'openai_compat',
                        'openai_chat_completions', 'openai_responses'
                    )
              )
          )
        ORDER BY health.last_verified_at ASC NULLS FIRST, account.id ASC
        LIMIT $2
        "#,
    )
    .bind(i64::try_from(config.interval_seconds).unwrap_or(i64::MAX))
    .bind(config.batch_size)
    .fetch_all(pool)
    .await?;
    for row in rows {
        let tenant_id: i64 = row.try_get("tenant_id")?;
        let organization_id: i64 = row.try_get("organization_id")?;
        let account_id: i64 = row.try_get("account_id")?;
        let checked_at: String = row.try_get("checked_at")?;
        let checked_at_for_failure = checked_at.clone();
        let command = VerifyAdminUpstreamAccountCommand {
            subject: AdminUpstreamSubject {
                tenant_id,
                organization_id,
                operator_id: 0,
                operator_type: 0,
            },
            account_id,
            endpoint_id: None,
            credential_id: None,
            timeout_ms: config.timeout_ms,
            requested_at: checked_at,
        };
        match verifier.verify_account(command).await {
            Ok(item) if item.success => {
                tracing::debug!(
                    tenant_id,
                    organization_id,
                    account_id,
                    latency_ms = item.latency_ms,
                    "scheduled upstream account test passed"
                );
            }
            Ok(item) => {
                tracing::warn!(
                    tenant_id,
                    organization_id,
                    account_id,
                    status_code = item.status_code,
                    latency_ms = item.latency_ms,
                    message = %item.message,
                    "scheduled upstream account test failed"
                );
            }
            Err(error) => {
                sqlx::query(
                    r#"
                    INSERT INTO ai_upstream_account_health_state (
                        id, tenant_id, organization_id, created_at, updated_at,
                        account_id, health_status, consecutive_error_count,
                        last_verified_at, last_failure_at
                    ) VALUES (
                        $1, $2, $3, $4::timestamptz, $4::timestamptz,
                        $1, 2, 1, $4::timestamptz, $4::timestamptz
                    )
                    ON CONFLICT (tenant_id, organization_id, account_id)
                    DO UPDATE SET
                        health_status = 2,
                        consecutive_error_count =
                            ai_upstream_account_health_state.consecutive_error_count + 1,
                        last_verified_at = EXCLUDED.last_verified_at,
                        last_failure_at = EXCLUDED.last_verified_at,
                        updated_at = EXCLUDED.updated_at
                    "#,
                )
                .bind(account_id)
                .bind(tenant_id)
                .bind(organization_id)
                .bind(&checked_at_for_failure)
                .execute(pool)
                .await?;
                tracing::warn!(
                    tenant_id,
                    organization_id,
                    account_id,
                    error = %error,
                    "scheduled upstream account test could not run"
                );
            }
        }
    }
    Ok(())
}

fn wrap_usage_recorder_with_settlement_wakeup(
    usage_recorder: UsageRecorder,
    usage_settlement_wakeup: Option<Arc<Notify>>,
) -> UsageRecorder {
    match usage_settlement_wakeup {
        Some(usage_settlement_wakeup) => Arc::new(NotifyingGatewayUsageRecorder::new(
            usage_recorder,
            usage_settlement_wakeup,
        )),
        None => usage_recorder,
    }
}

async fn wrap_usage_recorder_with_durable_accounting_retry(
    primary: UsageRecorder,
    attribution: GatewayTraceAttribution,
    runtime_toml: Option<&RuntimeTomlConfig>,
    deployment_mode: DeploymentMode,
) -> Result<(UsageRecorder, GatewayAccountingRetryHealth), GatewayRouterError> {
    let retry_queue: AccountingRetryQueue = if let Some(redis_config) =
        sdkwork_cloudrouter_config::RedisConfig::from_env_or_runtime_toml(runtime_toml)
            .map_err(GatewayRouterError::Config)?
    {
        Arc::new(
            RedisGatewayAccountingRetryQueue::new(
                redis_config.url(),
                redis_config.key_prefix().unwrap_or("cloudrouter"),
            )
            .map_err(|error| GatewayRouterError::Config(error.to_string()))?,
        )
    } else if deployment_mode == DeploymentMode::Desktop {
        tracing::warn!(
            "Redis is not configured; desktop accounting retries are in-memory and are lost on process restart"
        );
        Arc::new(InMemoryGatewayAccountingRetryQueue::default())
    } else {
        return Err(GatewayRouterError::Config(format!(
            "Redis is required for durable gateway accounting retries in {} deployments",
            deployment_mode.as_str()
        )));
    };

    let health = GatewayAccountingRetryHealth::default();
    let primary_for_worker = Arc::clone(&primary);
    let queue_for_worker = Arc::clone(&retry_queue);
    let consumer_id = attribution
        .gateway_instance_code_snapshot
        .clone()
        .unwrap_or_else(|| "cloudrouter-gateway".to_owned());
    spawn_gateway_accounting_retry_worker(
        primary_for_worker,
        queue_for_worker,
        health.clone(),
        format!("{consumer_id}-{}", std::process::id()),
    );
    let recorder: UsageRecorder = Arc::new(RetryingGatewayUsageRecorder::new_with_attribution(
        primary,
        retry_queue,
        health.clone(),
        attribution,
    ));
    Ok((recorder, health))
}

fn spawn_gateway_accounting_retry_worker(
    primary: UsageRecorder,
    retry_queue: AccountingRetryQueue,
    health: GatewayAccountingRetryHealth,
    consumer_id: String,
) {
    let worker = Arc::new(GatewayAccountingRetryWorker::new(
        primary,
        retry_queue,
        health,
        consumer_id,
        GatewayAccountingRetryWorkerConfig::default(),
    ));
    let poll_interval = worker.config().poll_interval;
    let mut shutdown_rx = sdkwork_cloudrouter_http::subscribe_shutdown_signal();
    tokio::spawn(async move {
        loop {
            let result = tokio::select! {
                _ = shutdown_rx.recv() => break,
                result = worker.run_once() => result,
            };
            match result {
                Ok(0) => {}
                Ok(processed) => {
                    tracing::debug!(
                        processed,
                        "gateway accounting retry worker processed deliveries"
                    );
                }
                Err(error) => {
                    tracing::warn!(error = %redact_error_message(&error), "gateway accounting retry worker run failed");
                }
            }
            tokio::select! {
                _ = shutdown_rx.recv() => break,
                _ = tokio::time::sleep(poll_interval) => {}
            }
        }
    });
}

fn combine_accounting_retry_readiness(
    database_readiness: Option<sdkwork_cloudrouter_http::ReadinessCheckFn>,
    health: GatewayAccountingRetryHealth,
) -> Option<sdkwork_cloudrouter_http::ReadinessCheckFn> {
    let mut checks = Vec::new();
    if let Some(check) = database_readiness {
        checks.push(check);
    }
    checks.push(health.readiness_check());
    sdkwork_cloudrouter_http::combine_readiness_checks(checks)
}

fn spawn_usage_settlement_worker(
    store: SettlementStore,
    config: UsageSettlementWorkerConfig,
    usage_settlement_wakeup: Option<Arc<Notify>>,
) -> tokio::task::JoinHandle<()> {
    let worker = UsageSettlementWorker::new(store, config);
    let interval = Duration::from_millis(worker.config().interval_millis);
    let mut shutdown_rx = sdkwork_cloudrouter_http::subscribe_shutdown_signal();
    tokio::spawn(async move {
        loop {
            if let Err(error) = worker.run_once().await {
                tracing::warn!(error = %error, "usage settlement worker run failed");
            }
            if shutdown_rx.try_recv().is_ok() {
                break;
            }
            if let Some(usage_settlement_wakeup) = usage_settlement_wakeup.as_ref() {
                tokio::select! {
                    _ = shutdown_rx.recv() => break,
                    _ = usage_settlement_wakeup.notified() => {}
                    _ = sleep(interval) => {}
                }
            } else {
                tokio::select! {
                    _ = shutdown_rx.recv() => break,
                    _ = sleep(interval) => {}
                }
            }
        }
        tracing::info!("usage settlement worker stopped");
    })
}

fn spawn_postgres_catalog_refresh_worker(
    pool: &PgPool,
    catalog: Arc<RefreshableSqlPricingCatalog>,
    provider_secret_resolver: Option<Arc<RefreshableProviderSecretMapResolver>>,
    credential_secret_codec: Arc<dyn UpstreamCredentialSecretCodec + Send + Sync>,
    interval: Duration,
    circuit_breaker_recovery_window_seconds: u64,
) -> tokio::task::JoinHandle<()> {
    let pool = pool.clone();
    let mut shutdown_rx = sdkwork_cloudrouter_http::subscribe_shutdown_signal();
    tokio::spawn(async move {
        let mut refresh_state = CatalogRefreshDecisionState::default();
        loop {
            tokio::select! {
                _ = shutdown_rx.recv() => break,
                _ = sleep(interval) => {}
            }
            let loader = PostgresPricingCatalogLoader::with_credential_secret_codec(
                pool.clone(),
                credential_secret_codec.clone(),
            )
            .with_circuit_breaker_recovery_window_seconds(circuit_breaker_recovery_window_seconds);
            let observed_version = match loader.load_routing_config_version().await {
                Ok(version) => Some(version),
                Err(error) => {
                    tracing::warn!(
                        error = %error,
                        "Postgres OpenAI runtime catalog version probe failed; attempting full refresh"
                    );
                    None
                }
            };
            if !catalog_refresh_snapshot_due(&refresh_state, observed_version.as_deref()) {
                refresh_state = refresh_state.after_catalog_refresh_skip(observed_version);
                continue;
            }
            let refresh_started_at = std::time::Instant::now();
            match loader.load_snapshot().await {
                Ok(snapshot) => {
                    let summary = snapshot.summary();
                    if let Some(resolver) = provider_secret_resolver.as_ref() {
                        resolver.replace_managed_secrets(snapshot.managed_provider_secrets());
                    }
                    catalog.replace_snapshot(snapshot);
                    log_gateway_runtime_catalog_snapshot_summary("postgres", "refresh", summary);
                    refresh_state = refresh_state.after_catalog_refresh_success(observed_version);
                }
                Err(error) => {
                    catalog_refresh_failures_total()
                        .with_label_values(&["postgres"])
                        .inc();
                    tracing::warn!(
                        error = %error,
                        "Postgres OpenAI runtime catalog refresh failed; keeping previous snapshot"
                    );
                }
            }
            catalog_refresh_duration_seconds()
                .with_label_values(&["postgres"])
                .observe(refresh_started_at.elapsed().as_secs_f64());
        }
        tracing::info!("postgres catalog refresh worker stopped");
    })
}

/// Advisory-lock key serializing the background sdkwork-models catalog
/// reconciliation across replicas (`CRMSYNC\x01`).
const MODEL_CATALOG_SYNC_ADVISORY_LOCK_KEY: i64 = 0x4352_4D53_594E_4301;

/// Periodically reconciles the database with the sdkwork-models Rust SDK:
/// official prices, newly added models, deprecated models and models removed
/// from the catalog are applied through [`DatabaseInstaller::refresh_catalog`].
///
/// After a successful reconcile the in-memory pricing catalog snapshot is
/// reloaded and the open-api admin exposure cache is invalidated, so routing
/// and `/v1/models` observe the new state immediately instead of waiting for
/// their poll/TTL intervals. A session advisory lock on a dedicated pooled
/// connection keeps replicas from importing the catalog concurrently; the lock
/// is always released before the connection returns to the pool.
fn spawn_model_catalog_sync_worker(
    pool: PgPool,
    installer: Arc<DatabaseInstaller>,
    catalog: Arc<RefreshableSqlPricingCatalog>,
    provider_secret_resolver: Option<Arc<RefreshableProviderSecretMapResolver>>,
    credential_secret_codec: Arc<dyn UpstreamCredentialSecretCodec + Send + Sync>,
    open_api_model_exposure: Option<Arc<SystemCatalogModelExposureCache>>,
    interval: Duration,
    circuit_breaker_recovery_window_seconds: u64,
) -> tokio::task::JoinHandle<()> {
    let mut shutdown_rx = sdkwork_cloudrouter_http::subscribe_shutdown_signal();
    tokio::spawn(async move {
        loop {
            tokio::select! {
                _ = shutdown_rx.recv() => break,
                _ = sleep(interval) => {}
            }
            let mut lock_conn = match pool.acquire().await {
                Ok(conn) => conn,
                Err(error) => {
                    tracing::warn!(
                        %error,
                        "sdkwork-models catalog sync skipped: could not acquire a database connection"
                    );
                    continue;
                }
            };
            let lock_acquired = sqlx::query_scalar::<_, bool>("SELECT pg_try_advisory_lock($1)")
                .bind(MODEL_CATALOG_SYNC_ADVISORY_LOCK_KEY)
                .fetch_one(&mut *lock_conn)
                .await;
            match lock_acquired {
                Ok(true) => {}
                Ok(false) => {
                    tracing::debug!(
                        "sdkwork-models catalog sync skipped: another replica holds the advisory lock"
                    );
                    continue;
                }
                Err(error) => {
                    tracing::warn!(
                        %error,
                        "sdkwork-models catalog sync skipped: could not acquire the advisory lock"
                    );
                    continue;
                }
            }
            let started_at = std::time::Instant::now();
            match installer
                .refresh_catalog(CatalogRefreshOptions::default())
                .await
            {
                Ok(report) => {
                    tracing::info!(
                        synced = report.synced,
                        catalog_version = %report.catalog_version,
                        vendor_count = report.vendor_count,
                        model_count = report.model_count,
                        price_count = report.price_count,
                        deprecated_price_setting_count = report.deprecated_price_setting_count,
                        removed_price_setting_count = report.removed_price_setting_count,
                        restored_price_setting_count = report.restored_price_setting_count,
                        pricing_changed = report.pricing_changed,
                        elapsed_ms = started_at.elapsed().as_millis() as u64,
                        "sdkwork-models catalog sync completed"
                    );
                    // Actively refresh the in-memory catalog snapshot and drop
                    // the admin exposure cache so `/v1/models` and routing see
                    // the reconciled database immediately.
                    let loader = PostgresPricingCatalogLoader::with_credential_secret_codec(
                        pool.clone(),
                        credential_secret_codec.clone(),
                    )
                    .with_circuit_breaker_recovery_window_seconds(
                        circuit_breaker_recovery_window_seconds,
                    );
                    match loader.load_snapshot().await {
                        Ok(snapshot) => {
                            let summary = snapshot.summary();
                            if let Some(resolver) = provider_secret_resolver.as_ref() {
                                resolver.replace_managed_secrets(
                                    snapshot.managed_provider_secrets(),
                                );
                            }
                            catalog.replace_snapshot(snapshot);
                            log_gateway_runtime_catalog_snapshot_summary(
                                "postgres",
                                "refresh",
                                summary,
                            );
                        }
                        Err(error) => {
                            tracing::warn!(
                                %error,
                                "catalog snapshot reload after sdkwork-models sync failed; keeping the previous snapshot"
                            );
                        }
                    }
                    if let Some(cache) = open_api_model_exposure.as_ref() {
                        cache.invalidate_all();
                    }
                }
                Err(error) => {
                    catalog_refresh_failures_total()
                        .with_label_values(&["sdkwork_models_sync"])
                        .inc();
                    tracing::warn!(
                        %error,
                        "sdkwork-models catalog sync failed; keeping the previous database state and caches"
                    );
                }
            }
            if let Err(error) = sqlx::query_scalar::<_, bool>("SELECT pg_advisory_unlock($1)")
                .bind(MODEL_CATALOG_SYNC_ADVISORY_LOCK_KEY)
                .fetch_one(&mut *lock_conn)
                .await
            {
                tracing::warn!(
                    %error,
                    "failed to release the sdkwork-models catalog sync advisory lock"
                );
            }
        }
        tracing::info!("sdkwork-models catalog sync worker stopped");
    })
}

fn log_gateway_runtime_catalog_snapshot_summary(
    engine: &'static str,
    phase: &'static str,
    summary: SqlPricingCatalogSnapshotSummary,
) {
    if phase == "refresh" {
        tracing::debug!(
            service = "sdkwork-cloudrouter-edge-runtime",
            catalog_engine = engine,
            catalog_phase = phase,
            catalog_summary = ?summary,
            "gateway runtime catalog snapshot loaded"
        );
    } else {
        tracing::info!(
            service = "sdkwork-cloudrouter-edge-runtime",
            catalog_engine = engine,
            catalog_phase = phase,
            catalog_summary = ?summary,
            "gateway runtime catalog snapshot loaded"
        );
    }
    // A snapshot with no callable upstream account route means every model
    // request will answer 503 while the process itself is healthy. Readiness
    // stays green in that state (the gateway is correctly serving admin and
    // problem responses), so without an alarmable signal a fully broken model
    // surface looks like a healthy deployment.
    callable_upstream_account_routes_gauge()
        .set(i64::try_from(summary.callable_upstream_account_routes).unwrap_or(i64::MAX));
    if phase == "startup" && summary.callable_upstream_account_routes == 0 {
        tracing::error!(
            service = "sdkwork-cloudrouter-edge-runtime",
            catalog_engine = engine,
            catalog_phase = phase,
            upstream_suppliers = summary.upstream_suppliers,
            upstream_account_routes = summary.upstream_account_routes,
            callable_upstream_account_routes = summary.callable_upstream_account_routes,
            managed_provider_secrets = summary.managed_provider_secrets,
            "no callable upstream account route: every model request will fail until an \
             enabled supplier, an enabled account with an active credential, a resolvable \
             base URL, and a group membership exist in the database"
        );
    }
}

/// Callable upstream account routes in the current catalog snapshot.
///
/// Exported so a deployment can alarm on a model surface that is serving 503 for
/// every request while the process stays healthy: readiness deliberately stays
/// green in that state because admin and problem responses still work, so the
/// log line alone is not observable by an orchestrator.
fn callable_upstream_account_routes_gauge() -> prometheus::IntGauge {
    static METRIC: std::sync::OnceLock<prometheus::IntGauge> = std::sync::OnceLock::new();
    METRIC
        .get_or_init(|| {
            let metric = prometheus::IntGauge::new(
                "cloudrouter_callable_upstream_account_routes",
                "Upstream account routes in the loaded catalog that can serve a model request.",
            )
            .expect("callable upstream account routes metric");
            let _ = prometheus::register(Box::new(metric.clone()));
            metric
        })
        .clone()
}

fn parse_positive_u64_config(
    name: &str,
    config_value: Option<u64>,
    default: u64,
) -> Result<u64, String> {
    let parsed =
        sdkwork_cloudrouter_config::runtime::config_u64(name, config_value)?.unwrap_or(default);
    if parsed == 0 {
        return Err(format!("{name} must be a positive integer"));
    }
    Ok(parsed)
}

fn parse_non_negative_u64_config(
    name: &str,
    config_value: Option<u64>,
    default: u64,
) -> Result<u64, String> {
    Ok(sdkwork_cloudrouter_config::runtime::config_u64(name, config_value)?.unwrap_or(default))
}

fn parse_positive_usize_config(
    name: &str,
    config_value: Option<usize>,
    default: usize,
) -> Result<usize, String> {
    let parsed = match sdkwork_cloudrouter_config::runtime::env_optional(name) {
        Some(value) => value
            .parse::<usize>()
            .map_err(|_| format!("{name} must be a positive integer"))?,
        None => config_value.unwrap_or(default),
    };
    if parsed == 0 {
        return Err(format!("{name} must be a positive integer"));
    }
    Ok(parsed)
}

fn parse_retryable_status_codes_config(
    name: &str,
    config_value: Option<&[u16]>,
    default: &[u16],
) -> Result<Vec<u16>, String> {
    let Some(value) = sdkwork_cloudrouter_config::runtime::env_optional(name) else {
        return Ok(config_value
            .filter(|values| !values.is_empty())
            .unwrap_or(default)
            .to_vec());
    };
    let status_codes = value
        .split(',')
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(|value| {
            value
                .parse::<u16>()
                .map_err(|_| format!("{name} must contain comma-separated HTTP status codes"))
        })
        .collect::<Result<Vec<_>, _>>()?;
    if status_codes.is_empty() {
        return Err(format!("{name} must contain at least one HTTP status code"));
    }
    Ok(status_codes)
}

fn build_api_key_hasher(config: &ApiKeySecurityConfig) -> Result<ApiKeyHasher, GatewayRouterError> {
    // The retired peppers keep API keys issued before a rotation verifiable:
    // authentication is a hash lookup, so the active pepper alone would reject
    // every existing key the moment it changes.
    let hasher = HmacSha256ApiKeySecretHasher::with_key_ring(
        config.pepper_secret(),
        config.previous_peppers().to_vec(),
    )
    .map_err(|error| GatewayRouterError::Config(error.to_string()))?;
    if hasher.previous_pepper_count() > 0 {
        tracing::info!(
            retired_peppers = hasher.previous_pepper_count(),
            "api key hasher is verifying against retired pepper generations"
        );
    }
    Ok(Arc::new(hasher))
}

fn credential_secret_codec_from_config(
    config: &UpstreamCredentialSecurityConfig,
) -> Result<CredentialCodec, GatewayRouterError> {
    Ok(Arc::new(
        RingAeadCredentialSecretCodec::with_key_ring(
            config.active_key_id(),
            config.active_key(),
            config.fingerprint_key(),
            config.decryption_keys().to_vec(),
        )
        .map_err(|error| GatewayRouterError::Config(error.to_string()))?,
    ))
}

fn require_api_key_security_config(
    config: Option<ApiKeySecurityConfig>,
) -> Result<ApiKeySecurityConfig, GatewayRouterError> {
    config.ok_or_else(|| {
        GatewayRouterError::Config(
            "SDKWORK_CLOUDROUTER_API_KEY_PEPPER is required for OpenAI runtime routes".to_owned(),
        )
    })
}

fn require_upstream_credential_security_config(
    config: Option<UpstreamCredentialSecurityConfig>,
) -> Result<UpstreamCredentialSecurityConfig, GatewayRouterError> {
    config.ok_or_else(|| {
        GatewayRouterError::Config(format!(
            "one of {} or {} is required for PostgreSQL upstream routing",
            UpstreamCredentialSecurityConfig::ENV_KEY_RING,
            UpstreamCredentialSecurityConfig::ENV_KEY_RING_FILE
        ))
    })
}

/// Builds the provider secret resolver for a database-backed runtime.
///
/// The resolver is always constructed, even when the startup snapshot holds no
/// managed secret. `ai_upstream_account_credential` is the only secret
/// authority (ADR-20260728), and its decrypted values reach this resolver
/// through the catalog refresh, so "the database currently has no enabled
/// account credential" is a *data* condition — never a deployment mode.
///
/// The previous contract returned `None` for an empty snapshot, and the caller
/// used `resolver.is_some()` to choose between the metered invocation pipeline
/// and the legacy single-upstream static relay. A fresh installation (every
/// seeded upstream account starts `disabled`) therefore booted into the static
/// relay permanently: enabling an account and uploading a credential restored
/// routing data within one refresh tick, but the OpenAI surfaces stayed
/// pinned to a router whose relays were never configured, answering 501 on every
/// request until the process restarted. Keeping the resolver present makes the
/// pipeline data-driven — an unresolved credential is now a precise
/// per-request dispatch error for the affected account.
fn openai_runtime_relay_secret_resolver(
    provider_secret_map_config: Option<ProviderSecretMapConfig>,
    managed_provider_secrets: std::collections::BTreeMap<String, String>,
) -> Option<Arc<RefreshableProviderSecretMapResolver>> {
    let external_secrets = provider_secret_map_config
        .map(ProviderSecretMapConfig::into_secret_map)
        .unwrap_or_default();
    Some(Arc::new(RefreshableProviderSecretMapResolver::from_maps(
        external_secrets,
        managed_provider_secrets,
    )))
}

fn build_openai_runtime_relays(
    config: Option<ProviderRelayConfig>,
    provider_secret_resolver: Option<Arc<RefreshableProviderSecretMapResolver>>,
    provider_runtime: ProviderRelayRuntimeConfig,
    prefer_secret_ref_relays: bool,
) -> Result<OpenAiRuntimeRelays, GatewayRouterError> {
    if prefer_secret_ref_relays {
        if let Some(resolver) = provider_secret_resolver {
            return Ok(secret_ref_openai_runtime_relays(resolver, provider_runtime));
        }
    }

    if let Some(openai_relay) = config.as_ref().and_then(ProviderRelayConfig::openai_relay) {
        let endpoint = UpstreamProviderEndpoint::new(
            openai_relay.base_url().to_owned(),
            openai_relay.bearer_token().to_owned(),
        )
        .map_err(|error| GatewayRouterError::Config(error.to_string()))?;
        return Ok(OpenAiRuntimeRelays {
            chat: Some(Arc::new(
                OpenAiCompatibleChatCompletionRelay::with_full_runtime(
                    endpoint.clone(),
                    provider_runtime.response_timeout,
                    provider_runtime.stream_response_timeout,
                    provider_runtime.response_max_bytes,
                    provider_runtime.default_retry_policy.clone(),
                    provider_runtime.http_pool_config,
                )
                .with_shared_response_memory_budget(
                    provider_runtime.response_memory_budget.clone(),
                ),
            )),
            chat_stream: Some(Arc::new(
                OpenAiCompatibleChatCompletionStreamRelay::with_full_runtime(
                    endpoint.clone(),
                    provider_runtime.response_timeout,
                    provider_runtime.stream_response_timeout,
                    provider_runtime.response_max_bytes,
                    provider_runtime.default_retry_policy.clone(),
                    provider_runtime.http_pool_config,
                )
                .with_shared_response_memory_budget(
                    provider_runtime.response_memory_budget.clone(),
                ),
            )),
            embeddings: Some(Arc::new(
                OpenAiCompatibleEmbeddingsRelay::with_full_runtime(
                    endpoint.clone(),
                    provider_runtime.response_timeout,
                    provider_runtime.stream_response_timeout,
                    provider_runtime.response_max_bytes,
                    provider_runtime.default_retry_policy.clone(),
                    provider_runtime.http_pool_config,
                )
                .with_shared_response_memory_budget(
                    provider_runtime.response_memory_budget.clone(),
                ),
            )),
            responses: Some(Arc::new(
                OpenAiCompatibleResponsesRelay::with_full_runtime(
                    endpoint.clone(),
                    provider_runtime.response_timeout,
                    provider_runtime.stream_response_timeout,
                    provider_runtime.response_max_bytes,
                    provider_runtime.default_retry_policy.clone(),
                    provider_runtime.http_pool_config,
                )
                .with_shared_response_memory_budget(
                    provider_runtime.response_memory_budget.clone(),
                ),
            )),
            responses_stream: Some(Arc::new(
                OpenAiCompatibleResponsesStreamRelay::with_full_runtime(
                    endpoint,
                    provider_runtime.response_timeout,
                    provider_runtime.stream_response_timeout,
                    provider_runtime.response_max_bytes,
                    provider_runtime.default_retry_policy,
                    provider_runtime.http_pool_config,
                ),
            )),
        });
    }

    if let Some(resolver) = provider_secret_resolver {
        return Ok(secret_ref_openai_runtime_relays(resolver, provider_runtime));
    }

    Ok(OpenAiRuntimeRelays::default())
}

fn secret_ref_openai_runtime_relays(
    resolver: Arc<RefreshableProviderSecretMapResolver>,
    provider_runtime: ProviderRelayRuntimeConfig,
) -> OpenAiRuntimeRelays {
    OpenAiRuntimeRelays {
        chat: Some(Arc::new(
            SecretRefOpenAiCompatibleChatCompletionRelay::with_full_runtime(
                resolver.clone(),
                provider_runtime.response_timeout,
                provider_runtime.stream_response_timeout,
                provider_runtime.response_max_bytes,
                provider_runtime.default_retry_policy.clone(),
                provider_runtime.http_pool_config,
            )
            .with_shared_response_memory_budget(provider_runtime.response_memory_budget.clone()),
        )),
        chat_stream: Some(Arc::new(
            SecretRefOpenAiCompatibleChatCompletionStreamRelay::with_full_runtime(
                resolver.clone(),
                provider_runtime.response_timeout,
                provider_runtime.stream_response_timeout,
                provider_runtime.response_max_bytes,
                provider_runtime.default_retry_policy.clone(),
                provider_runtime.http_pool_config,
            )
            .with_shared_response_memory_budget(provider_runtime.response_memory_budget.clone()),
        )),
        embeddings: Some(Arc::new(
            SecretRefOpenAiCompatibleEmbeddingsRelay::with_full_runtime(
                resolver.clone(),
                provider_runtime.response_timeout,
                provider_runtime.stream_response_timeout,
                provider_runtime.response_max_bytes,
                provider_runtime.default_retry_policy.clone(),
                provider_runtime.http_pool_config,
            )
            .with_shared_response_memory_budget(provider_runtime.response_memory_budget.clone()),
        )),
        responses: Some(Arc::new(
            SecretRefOpenAiCompatibleResponsesRelay::with_full_runtime(
                resolver.clone(),
                provider_runtime.response_timeout,
                provider_runtime.stream_response_timeout,
                provider_runtime.response_max_bytes,
                provider_runtime.default_retry_policy.clone(),
                provider_runtime.http_pool_config,
            )
            .with_shared_response_memory_budget(provider_runtime.response_memory_budget.clone()),
        )),
        responses_stream: Some(Arc::new(
            SecretRefOpenAiCompatibleResponsesStreamRelay::with_full_runtime(
                resolver,
                provider_runtime.response_timeout,
                provider_runtime.stream_response_timeout,
                provider_runtime.response_max_bytes,
                provider_runtime.default_retry_policy,
                provider_runtime.http_pool_config,
            ),
        )),
    }
}

fn apply_provider_adapter_config(
    mut relays: OpenAiRuntimeRelays,
    provider_adapter_config: Option<ProviderAdapterConfig>,
    provider_secret_resolver: Option<Arc<dyn ProviderSecretResolver + Send + Sync>>,
    response_memory_budget: ProviderResponseMemoryBudget,
) -> Result<OpenAiRuntimeRelays, GatewayRouterError> {
    let Some(provider_adapter_config) = provider_adapter_config else {
        return Ok(relays);
    };
    if provider_adapter_config.routes().is_empty() {
        return Ok(relays);
    }
    let registry = Arc::new(ProviderAdapterRegistry::new(
        provider_adapter_config.routes().to_vec(),
    ));
    let adapter_client =
        ProviderAdapterHttpClient::new(provider_adapter_config.gateway_token().to_owned());
    let routes = provider_adapter_config.routes();

    if has_chat_adapter_route(routes) {
        let Some(chat_relay) = relays.chat.take() else {
            return Err(GatewayRouterError::Config(
                "provider adapter routes for openai.chat_completions require a configured chat completion relay for direct HTTP fallback"
                    .to_owned(),
            ));
        };
        let adapter_relay = AdapterAwareChatCompletionRelay::new(
            chat_relay,
            Arc::clone(&registry),
            adapter_client.clone(),
        )
        .with_shared_response_memory_budget(response_memory_budget.clone());
        let adapter_relay = if let Some(resolver) = provider_secret_resolver.clone() {
            adapter_relay.with_secret_resolver(resolver)
        } else {
            adapter_relay
        };
        relays.chat = Some(Arc::new(adapter_relay));
        if let Some(chat_stream_relay) = relays.chat_stream.take() {
            let adapter_stream_relay = AdapterAwareChatCompletionStreamRelay::new(
                chat_stream_relay,
                Arc::clone(&registry),
                adapter_client.clone(),
            );
            let adapter_stream_relay = if let Some(resolver) = provider_secret_resolver.clone() {
                adapter_stream_relay.with_secret_resolver(resolver)
            } else {
                adapter_stream_relay
            };
            relays.chat_stream = Some(Arc::new(adapter_stream_relay));
        }
    }
    if has_responses_adapter_route(routes) {
        let Some(responses_relay) = relays.responses.take() else {
            return Err(GatewayRouterError::Config(
                "provider adapter routes for openai.responses require a configured responses relay for direct HTTP fallback"
                    .to_owned(),
            ));
        };
        let adapter_relay = AdapterAwareResponsesRelay::new(
            responses_relay,
            Arc::clone(&registry),
            adapter_client.clone(),
        )
        .with_shared_response_memory_budget(response_memory_budget.clone());
        let adapter_relay = if let Some(resolver) = provider_secret_resolver.clone() {
            adapter_relay.with_secret_resolver(resolver)
        } else {
            adapter_relay
        };
        relays.responses = Some(Arc::new(adapter_relay));
    }
    if has_embeddings_adapter_route(routes) {
        let Some(embeddings_relay) = relays.embeddings.take() else {
            return Err(GatewayRouterError::Config(
                "provider adapter routes for openai.embeddings require a configured embeddings relay for direct HTTP fallback"
                    .to_owned(),
            ));
        };
        let adapter_relay =
            AdapterAwareEmbeddingsRelay::new(embeddings_relay, registry, adapter_client)
                .with_shared_response_memory_budget(response_memory_budget);
        let adapter_relay = if let Some(resolver) = provider_secret_resolver {
            adapter_relay.with_secret_resolver(resolver)
        } else {
            adapter_relay
        };
        relays.embeddings = Some(Arc::new(adapter_relay));
    }
    // Startup observability for the honest-501 surfaces: an unwired relay
    // answers `501 provider_relay_not_configured` at request time, which is
    // contract-published behavior but otherwise invisible until a client
    // hits it. Name every unwired invocation surface at assembly so a
    // configuration gap shows up in startup logs instead.
    let unwired_relays: &[(&str, bool)] = &[
        (
            "/v1/chat/completions (streaming)",
            relays.chat_stream.is_none(),
        ),
        ("/v1/chat/completions", relays.chat.is_none()),
        ("/v1/responses", relays.responses.is_none()),
        ("/v1/embeddings", relays.embeddings.is_none()),
    ];
    let missing: Vec<&str> = unwired_relays
        .iter()
        .filter(|(_, wired)| !wired)
        .map(|(surface, _)| *surface)
        .collect();
    if !missing.is_empty() {
        tracing::warn!(
            unwired_surfaces = ?missing,
            "provider relays not configured; affected /v1 surfaces will answer 501 provider_relay_not_configured until a relay is assembled"
        );
    }
    Ok(relays)
}

async fn provider_adapter_config_from_env_or_runtime_toml(
    runtime_toml: Option<&RuntimeTomlConfig>,
) -> Result<Option<ProviderAdapterConfig>, String> {
    provider_adapter_config_from_env_or_runtime_toml_with_outbound_target_policy(
        runtime_toml,
        sdkwork_cloudrouter_security::OutboundTargetPolicy::Production,
    )
    .await
}

async fn provider_adapter_config_from_env_or_runtime_toml_with_outbound_target_policy(
    runtime_toml: Option<&RuntimeTomlConfig>,
    outbound_target_policy: sdkwork_cloudrouter_security::OutboundTargetPolicy,
) -> Result<Option<ProviderAdapterConfig>, String> {
    let local_config = ProviderAdapterConfig::from_env_or_runtime_toml(runtime_toml)?;
    if local_config.is_some() {
        return Ok(local_config);
    }

    let Some(discovery_config) =
        ProviderAdapterManifestDiscoveryConfig::from_env_or_runtime_toml(runtime_toml)?
    else {
        return Ok(None);
    };
    let client = ProviderAdapterHttpClient::with_outbound_target_policy(
        discovery_config.gateway_token().to_owned(),
        outbound_target_policy,
    );
    let manifest = client
        .fetch_manifest(discovery_config.adapter_base_url())
        .await
        .map_err(|error| {
            format!(
                "provider adapter manifest discovery failed: {}",
                error.message
            )
        })?;
    let adapter_config = ProviderAdapterConfig::from_manifest(
        discovery_config.adapter_base_url(),
        &manifest,
        Some(discovery_config.gateway_token().to_owned()),
    )?;
    if adapter_config.routes().is_empty() {
        Ok(None)
    } else {
        Ok(Some(adapter_config))
    }
}

fn has_chat_adapter_route(routes: &[ProviderAdapterRouteConfig]) -> bool {
    routes.iter().any(|route| {
        adapter_route_matches_endpoint(
            route,
            "openai.chat_completions",
            "chat",
            "/v1/chat/completions",
        )
    })
}

fn has_responses_adapter_route(routes: &[ProviderAdapterRouteConfig]) -> bool {
    routes.iter().any(|route| {
        adapter_route_matches_endpoint(route, "openai.responses", "responses", "/v1/responses")
    })
}

fn has_embeddings_adapter_route(routes: &[ProviderAdapterRouteConfig]) -> bool {
    routes.iter().any(|route| {
        adapter_route_matches_endpoint(route, "openai.embeddings", "embeddings", "/v1/embeddings")
    })
}

fn adapter_route_matches_endpoint(
    route: &ProviderAdapterRouteConfig,
    endpoint_key: &str,
    capability: &str,
    standard_path: &str,
) -> bool {
    route.status == AdapterRouteStatus::Enabled
        && (route
            .endpoint_key
            .as_deref()
            .is_some_and(|value| value.trim().eq_ignore_ascii_case(endpoint_key))
            || route
                .capability
                .as_deref()
                .is_some_and(|value| value.trim().eq_ignore_ascii_case(capability))
            || adapter_path_pattern_matches(route.standard_path_pattern.as_str(), standard_path))
}

fn adapter_path_pattern_matches(pattern: &str, path: &str) -> bool {
    let pattern = normalize_adapter_path(pattern);
    let path = normalize_adapter_path(path);
    if pattern.eq_ignore_ascii_case(&path) || pattern == "/*" {
        return true;
    }
    let pattern_lower = pattern.to_ascii_lowercase();
    let path_lower = path.to_ascii_lowercase();
    pattern_lower
        .strip_suffix("/*")
        .is_some_and(|prefix| path_lower == prefix || path_lower.starts_with(&format!("{prefix}/")))
}

#[derive(Clone)]
struct ProviderRelayRuntimeConfig {
    response_timeout: Duration,
    stream_response_timeout: Duration,
    response_max_bytes: u64,
    response_memory_budget: ProviderResponseMemoryBudget,
    http_pool_config: ProviderRelayHttpPoolConfig,
    default_retry_policy: ProviderRetryPolicy,
    catalog_refresh_interval: Duration,
    model_catalog_sync_interval: Duration,
    circuit_breaker_recovery_window_seconds: u64,
    failure_strategy: OpenAiRuntimeFailureStrategy,
    tenant_inflight_config: TenantInflightConfig,
    estimated_instance_count: u32,
    /// Gray-flag: per-tenant in-flight bound enforced by the call chain's
    /// tenant concurrency scope instead of `TenantInflightInterceptor`.
    tenant_inflight_use_chain_stage: bool,
}

fn provider_relay_runtime_config_from_env_or_toml(
    runtime_toml: Option<&RuntimeTomlConfig>,
) -> Result<ProviderRelayRuntimeConfig, String> {
    const RESPONSE_TIMEOUT: &str = "SDKWORK_CLOUDROUTER_PROVIDER_RESPONSE_TIMEOUT_MILLIS";
    const STREAM_RESPONSE_TIMEOUT: &str =
        "SDKWORK_CLOUDROUTER_PROVIDER_STREAM_RESPONSE_TIMEOUT_MILLIS";
    const RESPONSE_MAX_BYTES: &str = "SDKWORK_CLOUDROUTER_PROVIDER_RESPONSE_MAX_BYTES";
    const RESPONSE_MEMORY_BUDGET_BYTES: &str =
        "SDKWORK_CLOUDROUTER_PROVIDER_RESPONSE_MEMORY_BUDGET_BYTES";
    const RETRY_MAX_ATTEMPTS: &str = "SDKWORK_CLOUDROUTER_PROVIDER_RETRY_MAX_ATTEMPTS";
    const RETRY_STATUS_CODES: &str = "SDKWORK_CLOUDROUTER_PROVIDER_RETRYABLE_STATUS_CODES";
    const RETRY_BACKOFF: &str = "SDKWORK_CLOUDROUTER_PROVIDER_RETRY_BACKOFF_MILLIS";
    const CATALOG_REFRESH_INTERVAL: &str =
        "SDKWORK_CLOUDROUTER_PROVIDER_CATALOG_REFRESH_INTERVAL_MILLIS";
    const MODEL_CATALOG_SYNC_INTERVAL: &str =
        "SDKWORK_CLOUDROUTER_PROVIDER_MODEL_CATALOG_SYNC_INTERVAL_MILLIS";
    const CIRCUIT_BREAKER_RECOVERY_WINDOW: &str =
        "SDKWORK_CLOUDROUTER_PROVIDER_CIRCUIT_BREAKER_RECOVERY_WINDOW_MILLIS";
    const FAILURE_STRATEGY: &str = "SDKWORK_CLOUDROUTER_PROVIDER_FAILURE_STRATEGY";
    const POOL_IDLE_TIMEOUT: &str = "SDKWORK_CLOUDROUTER_PROVIDER_HTTP_POOL_IDLE_TIMEOUT_SECONDS";
    const POOL_MAX_IDLE_PER_HOST: &str = "SDKWORK_CLOUDROUTER_PROVIDER_HTTP_POOL_MAX_IDLE_PER_HOST";
    const HTTP2_KEEP_ALIVE_INTERVAL: &str =
        "SDKWORK_CLOUDROUTER_PROVIDER_HTTP2_KEEP_ALIVE_INTERVAL_SECONDS";
    const HTTP2_KEEP_ALIVE_TIMEOUT: &str =
        "SDKWORK_CLOUDROUTER_PROVIDER_HTTP2_KEEP_ALIVE_TIMEOUT_SECONDS";
    const CONNECT_TIMEOUT: &str = "SDKWORK_CLOUDROUTER_PROVIDER_HTTP_CONNECT_TIMEOUT_SECONDS";
    const ESTIMATED_INSTANCE_COUNT: &str =
        "SDKWORK_CLOUDROUTER_PROVIDER_RATE_LIMIT_ESTIMATED_INSTANCE_COUNT";
    const TENANT_MAX_INFLIGHT: &str = "SDKWORK_CLOUDROUTER_PROVIDER_TENANT_MAX_INFLIGHT_REQUESTS";

    let response_timeout_millis = parse_positive_u64_config(
        RESPONSE_TIMEOUT,
        runtime_toml.and_then(|config| config.provider_relay.runtime.response_timeout_millis),
        DEFAULT_PROVIDER_RESPONSE_TIMEOUT_MILLIS,
    )?;
    let stream_response_timeout_millis = parse_positive_u64_config(
        STREAM_RESPONSE_TIMEOUT,
        runtime_toml
            .and_then(|config| config.provider_relay.runtime.stream_response_timeout_millis),
        DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT_MILLIS,
    )?;
    let response_max_bytes = parse_positive_u64_config(
        RESPONSE_MAX_BYTES,
        runtime_toml.and_then(|config| config.provider_relay.runtime.provider_response_max_bytes),
        DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
    )?;
    let response_memory_budget_bytes = parse_positive_u64_config(
        RESPONSE_MEMORY_BUDGET_BYTES,
        runtime_toml.and_then(|config| {
            config
                .provider_relay
                .runtime
                .provider_response_memory_budget_bytes
        }),
        DEFAULT_PROVIDER_RESPONSE_MEMORY_BUDGET_BYTES as u64,
    )?;
    if response_memory_budget_bytes > MAX_PROVIDER_RESPONSE_MEMORY_BUDGET_BYTES as u64 {
        return Err(format!(
            "{RESPONSE_MEMORY_BUDGET_BYTES} must not exceed {MAX_PROVIDER_RESPONSE_MEMORY_BUDGET_BYTES}"
        ));
    }
    let response_memory_budget_usize = usize::try_from(response_memory_budget_bytes)
        .map_err(|_| format!("{RESPONSE_MEMORY_BUDGET_BYTES} exceeds addressable memory"))?;
    let response_memory_budget = ProviderResponseMemoryBudget::new(
        NonZeroUsize::new(response_memory_budget_usize)
            .ok_or_else(|| format!("{RESPONSE_MEMORY_BUDGET_BYTES} must be positive"))?,
    )
    .map_err(|error| error.to_string())?;
    response_memory_budget
        .validate_response_limit(response_max_bytes)
        .map_err(|error| error.to_string())?;
    let retry_max_attempts = parse_positive_usize_config(
        RETRY_MAX_ATTEMPTS,
        runtime_toml.and_then(|config| config.provider_relay.retry.max_attempts),
        DEFAULT_PROVIDER_RETRY_ATTEMPTS,
    )?;
    let retryable_status_codes = parse_retryable_status_codes_config(
        RETRY_STATUS_CODES,
        runtime_toml.map(|config| {
            config
                .provider_relay
                .retry
                .retryable_status_codes
                .as_slice()
        }),
        DEFAULT_RETRYABLE_PROVIDER_STATUS_CODES.as_slice(),
    )?;
    let retry_backoff_millis = parse_non_negative_u64_config(
        RETRY_BACKOFF,
        runtime_toml.and_then(|config| config.provider_relay.retry.backoff_millis),
        0,
    )?;
    let default_retry_policy = ProviderRetryPolicy::new(
        retry_max_attempts,
        retryable_status_codes,
        retry_backoff_millis,
    )
    .map_err(|error| error.to_string())?;
    let catalog_refresh_interval_millis = parse_positive_u64_config(
        CATALOG_REFRESH_INTERVAL,
        runtime_toml.and_then(|config| {
            config
                .provider_relay
                .runtime
                .catalog_refresh_interval_millis
        }),
        DEFAULT_OPENAI_RUNTIME_CATALOG_REFRESH_INTERVAL_MILLIS,
    )?;
    let model_catalog_sync_interval_millis = parse_positive_u64_config(
        MODEL_CATALOG_SYNC_INTERVAL,
        runtime_toml.and_then(|config| {
            config
                .provider_relay
                .runtime
                .model_catalog_sync_interval_millis
        }),
        DEFAULT_MODEL_CATALOG_SYNC_INTERVAL_MILLIS,
    )?;
    let circuit_breaker_recovery_window_millis = parse_positive_u64_config(
        CIRCUIT_BREAKER_RECOVERY_WINDOW,
        runtime_toml.and_then(|config| {
            config
                .provider_relay
                .runtime
                .circuit_breaker_recovery_window_millis
        }),
        DEFAULT_PROVIDER_CIRCUIT_BREAKER_RECOVERY_WINDOW_SECONDS * 1_000,
    )?;
    let failure_strategy = parse_openai_runtime_failure_strategy(
        sdkwork_cloudrouter_config::runtime::env_optional(FAILURE_STRATEGY)
            .or_else(|| {
                runtime_toml
                    .and_then(|config| config.provider_relay.runtime.failure_strategy.as_deref())
                    .map(str::to_owned)
            })
            .as_deref(),
    )?;

    let http_pool_section = runtime_toml.map(|config| &config.provider_relay.http_pool);
    let http_pool_config = match http_pool_section {
        Some(section) => ProviderRelayHttpPoolConfig::from_section(section),
        None => ProviderRelayHttpPoolConfig::default(),
    };
    let http_pool_config = ProviderRelayHttpPoolConfig {
        pool_idle_timeout: parse_positive_u64_config(
            POOL_IDLE_TIMEOUT,
            http_pool_section.and_then(|section| section.pool_idle_timeout_seconds),
            http_pool_config.pool_idle_timeout.as_secs(),
        )
        .map(Duration::from_secs)?,
        pool_max_idle_per_host: parse_positive_usize_config(
            POOL_MAX_IDLE_PER_HOST,
            http_pool_section.and_then(|section| section.pool_max_idle_per_host),
            http_pool_config.pool_max_idle_per_host,
        )?,
        http2_keep_alive_interval: parse_positive_u64_config(
            HTTP2_KEEP_ALIVE_INTERVAL,
            http_pool_section.and_then(|section| section.http2_keep_alive_interval_seconds),
            http_pool_config.http2_keep_alive_interval.as_secs(),
        )
        .map(Duration::from_secs)?,
        http2_keep_alive_timeout: parse_positive_u64_config(
            HTTP2_KEEP_ALIVE_TIMEOUT,
            http_pool_section.and_then(|section| section.http2_keep_alive_timeout_seconds),
            http_pool_config.http2_keep_alive_timeout.as_secs(),
        )
        .map(Duration::from_secs)?,
        connect_timeout: parse_positive_u64_config(
            CONNECT_TIMEOUT,
            http_pool_section.and_then(|section| section.connect_timeout_seconds),
            http_pool_config.connect_timeout.as_secs(),
        )
        .map(Duration::from_secs)?,
    };

    let rate_limit_section = runtime_toml.map(|config| &config.provider_relay.rate_limit);
    let estimated_instance_count = parse_positive_u32_config(
        ESTIMATED_INSTANCE_COUNT,
        rate_limit_section.and_then(|section| section.estimated_instance_count),
        1,
    )?;
    // Fail loud, not silent: with the divisor at its single-instance default
    // on a multi-replica production-like deployment, a Redis outage would let
    // every replica admit the full local quota (fleet-wide over-admission
    // by the replica count). The shipped k8s manifest pins this variable to
    // the HPA maximum; any other production-like assembly must do the same.
    let instance_count_configured = std::env::var_os(ESTIMATED_INSTANCE_COUNT).is_some()
        || rate_limit_section
            .and_then(|section| section.estimated_instance_count)
            .is_some();
    if !instance_count_configured
        && sdkwork_cloudrouter_config::is_production_like_runtime_environment(runtime_toml)
    {
        tracing::error!(
            estimated_instance_count,
            "provider rate-limit estimated instance count is not configured on a \
             production-like deployment; local Redis-degraded quotas will be \
             over-admitted by the replica count — set {ESTIMATED_INSTANCE_COUNT} \
             to the maximum replica count"
        );
    }
    let tenant_max_inflight = parse_positive_u32_config(
        TENANT_MAX_INFLIGHT,
        rate_limit_section.and_then(|section| section.tenant_max_inflight_requests),
        TenantInflightConfig::default().max_inflight,
    )?;
    let tenant_inflight_config = TenantInflightConfig {
        max_inflight: tenant_max_inflight,
    };
    const TENANT_INFLIGHT_USE_CHAIN_STAGE: &str =
        "SDKWORK_CLOUDROUTER_PROVIDER_TENANT_INFLIGHT_USE_CHAIN_STAGE";
    let tenant_inflight_use_chain_stage = parse_optional_bool_config(
        TENANT_INFLIGHT_USE_CHAIN_STAGE,
        rate_limit_section.and_then(|section| section.tenant_inflight_use_chain_stage),
        false,
    )?;

    Ok(ProviderRelayRuntimeConfig {
        response_timeout: Duration::from_millis(response_timeout_millis),
        stream_response_timeout: Duration::from_millis(stream_response_timeout_millis),
        response_max_bytes,
        response_memory_budget,
        http_pool_config,
        default_retry_policy,
        catalog_refresh_interval: Duration::from_millis(catalog_refresh_interval_millis),
        model_catalog_sync_interval: Duration::from_millis(model_catalog_sync_interval_millis),
        circuit_breaker_recovery_window_seconds: seconds_ceil_from_millis(
            circuit_breaker_recovery_window_millis,
        ),
        failure_strategy,
        tenant_inflight_config,
        estimated_instance_count,
        tenant_inflight_use_chain_stage,
    })
}

fn parse_positive_u32_config(
    name: &str,
    config_value: Option<u32>,
    default: u32,
) -> Result<u32, String> {
    let parsed =
        sdkwork_cloudrouter_config::runtime::config_u32(name, config_value)?.unwrap_or(default);
    if parsed == 0 {
        return Err(format!("{name} must be a positive integer"));
    }
    Ok(parsed)
}

/// Env-over-TOML boolean with a default. Env values accept `1/0/true/false`.
fn parse_optional_bool_config(
    name: &str,
    config_value: Option<bool>,
    default: bool,
) -> Result<bool, String> {
    match std::env::var(name) {
        Ok(value) => {
            let value = value.trim().to_ascii_lowercase();
            match value.as_str() {
                "1" | "true" | "yes" | "on" => Ok(true),
                "0" | "false" | "no" | "off" | "" => Ok(false),
                _ => Err(format!("{name} must be a boolean")),
            }
        }
        Err(_) => Ok(config_value.unwrap_or(default)),
    }
}

fn parse_openai_runtime_failure_strategy(
    value: Option<&str>,
) -> Result<OpenAiRuntimeFailureStrategy, String> {
    match value
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or("failover")
        .to_ascii_lowercase()
        .as_str()
    {
        "failover" | "fail_over" | "fail-over" => Ok(OpenAiRuntimeFailureStrategy::Failover),
        "fail_closed" | "fail-closed" | "failclosed" => {
            Ok(OpenAiRuntimeFailureStrategy::FailClosed)
        }
        _ => Err(
            "SDKWORK_CLOUDROUTER_PROVIDER_FAILURE_STRATEGY must be one of failover or fail_closed"
                .to_owned(),
        ),
    }
}

fn seconds_ceil_from_millis(millis: u64) -> u64 {
    millis.saturating_add(999) / 1_000
}

#[derive(Debug)]
pub enum GatewayRouterError {
    Config(String),
    Installer(DatabaseInstallError),
    Postgres(PostgresCatalogLoadError),
}

impl std::fmt::Display for GatewayRouterError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Config(error) => write!(f, "{error}"),
            Self::Installer(error) => write!(f, "{error}"),
            Self::Postgres(error) => write!(f, "{error}"),
        }
    }
}

impl std::error::Error for GatewayRouterError {}

impl From<DatabaseInstallError> for GatewayRouterError {
    fn from(value: DatabaseInstallError) -> Self {
        Self::Installer(value)
    }
}

impl From<PostgresCatalogLoadError> for GatewayRouterError {
    fn from(value: PostgresCatalogLoadError) -> Self {
        Self::Postgres(value)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn legacy_relay_passthrough_metric_is_registered() {
        publish_legacy_relay_passthrough_status(false);
        let gauge = legacy_relay_passthrough_active_gauge()
            .expect("legacy relay passthrough metric must be registered");
        let _ = gauge.get();
    }

    #[test]
    fn server_runtime_rejects_sqlite_before_database_initialization() {
        let config = DatabaseConfig::from_url("sqlite::memory:").expect("SQLite client config");

        let error = require_postgres_server_database(&config)
            .expect_err("the server runtime must reject client-local SQLite");

        assert_eq!(
            "Cloud Router server runtime requires PostgreSQL; SQLite is client-local only",
            error.to_string()
        );
    }

    #[test]
    fn invocation_response_budget_rejects_zero_runtime_config() {
        let error = invocation_response_max_bytes(0)
            .expect_err("zero provider response budget must fail during gateway assembly");

        assert!(error
            .to_string()
            .contains("SDKWORK_CLOUDROUTER_PROVIDER_RESPONSE_MAX_BYTES"));
    }

    #[test]
    fn invocation_response_budget_rejects_oom_scale_runtime_config() {
        let error = invocation_response_max_bytes(MAX_PROVIDER_RESPONSE_MAX_BYTES + 1)
            .expect_err("provider response budget above the hard cap must fail");

        assert!(error
            .to_string()
            .contains("SDKWORK_CLOUDROUTER_PROVIDER_RESPONSE_MAX_BYTES"));
    }

    #[test]
    fn runtime_toml_body_limit_is_resolved_once_for_invocation_and_passthrough() {
        let runtime_toml = RuntimeTomlConfig::from_toml_str(
            r#"
[request_limits]
gateway_invocation_body_max_bytes = 37
"#,
        )
        .expect("parse request-limit fixture");
        let request_limits = RequestLimitsConfig::from_env_or_runtime_toml(Some(&runtime_toml))
            .expect("resolve request-limit fixture");

        assert_eq!(
            37,
            gateway_invocation_body_max_bytes(request_limits),
            "gateway assembly passes this one resolved value to invocation and passthrough routes"
        );
    }

    #[tokio::test]
    async fn no_database_router_health_uses_explicit_deployment_mode() {
        use axum::body::{to_bytes, Body};
        use axum::http::Request;
        use tower::ServiceExt;

        let response = router_without_database(DeploymentMode::Server)
            .oneshot(
                Request::builder()
                    .uri("/healthz")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        let body = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        let payload: serde_json::Value = serde_json::from_slice(&body).unwrap();

        assert_eq!("server", payload["deployment_mode"]);
        assert_eq!(false, payload["database"]["configured"]);
    }

    #[test]
    fn all_in_one_backend_composes_membership_backend_surface_through_assembly() {
        let source = include_str!("runtime.rs");

        // Dependency-owned membership backend surface enters through the
        // membership API assembly entrypoint on the shared commerce pool
        // (API_ASSEMBLY_SPEC §3/§6.1), never through a direct route-crate import.
        assert!(source.contains(
            "sdkwork_api_membership_assembly::assemble_backend_business_router_with_pool("
        ));
        let forbidden_route_crate_import = ["sdkwork_routes_membership", "_backend_api::"].concat();
        assert!(
            !source.contains(&forbidden_route_crate_import),
            "membership backend surface must not import the dependency route crate directly"
        );
        // The membership backend router must be merged before the Web Framework
        // layer is installed by `finalize_all_in_one_route_surfaces`; a merge
        // after framework installation would leave it without request context.
        let merge_at = source
            .find(".merge(membership_assembly.router)")
            .expect("membership backend router merge before framework finalize");
        let finalize_at = source
            .find("= finalize_all_in_one_route_surfaces(")
            .expect("framework finalize call after membership merge");
        assert!(merge_at < finalize_at);
    }

    #[test]
    fn all_in_one_backend_composes_payment_backend_surface_through_assembly() {
        let source = include_str!("runtime.rs");

        // Dependency-owned payment backend surface enters through the payment
        // API assembly entrypoint on the shared commerce pool
        // (API_ASSEMBLY_SPEC §3/§6.1), never through a direct route-crate import.
        assert!(source.contains("sdkwork_api_payment_assembly::assemble_backend_business_router("));
        let forbidden_route_crate_import = ["sdkwork_routes_payment", "_backend_api::"].concat();
        assert!(
            !source.contains(&forbidden_route_crate_import),
            "payment backend surface must not import the dependency route crate directly"
        );
        // The payment backend router must be merged before the Web Framework
        // layer is installed by `finalize_all_in_one_route_surfaces`; a merge
        // after framework installation would leave it without request context.
        let merge_at = source
            .find(".merge(payment_backend_assembly.router)")
            .expect("payment backend router merge before framework finalize");
        let finalize_at = source
            .find("= finalize_all_in_one_route_surfaces(")
            .expect("framework finalize call after payment merge");
        assert!(merge_at < finalize_at);
    }

    #[test]
    fn all_in_one_backend_composes_order_backend_surface_through_assembly() {
        let source = include_str!("runtime.rs");

        // Dependency-owned order backend surface enters through the order API
        // assembly entrypoint on the shared commerce pool (API_ASSEMBLY_SPEC
        // §3/§6.1), never through a direct route-crate import.
        assert!(source
            .contains("sdkwork_api_order_assembly::assemble_backend_business_router_from_env("));
        let forbidden_route_crate_import = ["sdkwork_routes_order", "_backend_api::"].concat();
        assert!(
            !source.contains(&forbidden_route_crate_import),
            "order backend surface must not import the dependency route crate directly"
        );
        // The order backend router must be merged before the Web Framework
        // layer is installed by `finalize_all_in_one_route_surfaces`; a merge
        // after framework installation would leave it without request context.
        let merge_at = source
            .find(".merge(order_backend_assembly.router)")
            .expect("order backend router merge before framework finalize");
        let finalize_at = source
            .find("= finalize_all_in_one_route_surfaces(")
            .expect("framework finalize call after order merge");
        assert!(merge_at < finalize_at);
    }

    #[test]
    fn all_in_one_backend_composes_inventory_backend_surface_through_assembly() {
        let source = include_str!("runtime.rs");

        // Dependency-owned inventory backend surface enters through the
        // inventory API assembly entrypoint on the shared commerce pool
        // (API_ASSEMBLY_SPEC §3/§6.1), never through a direct route-crate
        // import.
        assert!(source.contains(
            "sdkwork_api_inventory_assembly::assemble_backend_api_contribution_from_env("
        ));
        let forbidden_route_crate_import = ["sdkwork_routes_inventory", "_backend_api::"].concat();
        assert!(
            !source.contains(&forbidden_route_crate_import),
            "inventory backend surface must not import the dependency route crate directly"
        );
        // The inventory backend router must be merged before the Web Framework
        // layer is installed by `finalize_all_in_one_route_surfaces`; a merge
        // after framework installation would leave it without request context.
        let merge_at = source
            .find(".merge(inventory_backend_assembly.router)")
            .expect("inventory backend router merge before framework finalize");
        let finalize_at = source
            .find("= finalize_all_in_one_route_surfaces(")
            .expect("framework finalize call after inventory merge");
        assert!(merge_at < finalize_at);
    }

    #[test]
    fn all_in_one_backend_composes_iam_backend_surface_through_assembly() {
        let source = include_str!("runtime.rs");

        // Dependency-owned IAM backend surface enters through the IAM API
        // assembly backend contribution on the IAM database host
        // (API_ASSEMBLY_SPEC §3/§6.1), never through a direct route-crate
        // import.
        assert!(source.contains("sdkwork_api_iam_assembly::assemble_backend_api_contribution()"));
        let forbidden_route_crate_import = ["sdkwork_routes_iam", "_backend_api::"].concat();
        assert!(
            !source.contains(&forbidden_route_crate_import),
            "iam backend surface must not import the dependency route crate directly"
        );
        // The IAM backend router must be merged before the Web Framework layer
        // is installed by `finalize_all_in_one_route_surfaces`; a merge after
        // framework installation would leave it without request context.
        let merge_at = source
            .find(".merge(iam_backend_assembly.router)")
            .expect("iam backend router merge before framework finalize");
        let finalize_at = source
            .find("= finalize_all_in_one_route_surfaces(")
            .expect("framework finalize call after iam merge");
        assert!(merge_at < finalize_at);
    }

    #[test]
    fn all_in_one_backend_composes_messaging_backend_surface_through_assembly() {
        let source = include_str!("runtime.rs");

        // Dependency-owned messaging backend surface enters through the
        // messaging API assembly contribution on the messaging database host
        // (API_ASSEMBLY_SPEC §3/§6.1), never through a direct route-crate
        // import.
        assert!(
            source.contains("sdkwork_api_messaging_assembly::assemble_backend_api_contribution()")
        );
        let forbidden_route_crate_import = ["sdkwork_routes_messaging", "_backend_api::"].concat();
        assert!(
            !source.contains(&forbidden_route_crate_import),
            "messaging backend surface must not import the dependency route crate directly"
        );
        // The messaging backend router must be merged before the Web Framework
        // layer is installed by `finalize_all_in_one_route_surfaces`; a merge
        // after framework installation would leave it without request context.
        let merge_at = source
            .find(".merge(messaging_backend_assembly.router)")
            .expect("messaging backend router merge before framework finalize");
        let finalize_at = source
            .find("= finalize_all_in_one_route_surfaces(")
            .expect("framework finalize call after messaging merge");
        assert!(merge_at < finalize_at);
    }

    #[test]
    fn all_in_one_backend_composes_rtc_backend_surface_through_assembly() {
        let source = include_str!("runtime.rs");

        // Dependency-owned RTC backend surface enters through the RTC API
        // assembly backend contribution on the process-shared database pool
        // (API_ASSEMBLY_SPEC §3/§6.1), never through a direct route-crate
        // import.
        assert!(source
            .contains("sdkwork_api_rtc_assembly::assemble_backend_api_contribution_with_pool("));
        let forbidden_route_crate_import = ["sdkwork_routes_rtc", "_backend_api::"].concat();
        assert!(
            !source.contains(&forbidden_route_crate_import),
            "rtc backend surface must not import the dependency route crate directly"
        );
        // The RTC backend router must be merged before the Web Framework layer
        // is installed by `finalize_all_in_one_route_surfaces`; a merge after
        // framework installation would leave it without request context.
        let merge_at = source
            .find(".merge(rtc_backend_contribution.router)")
            .expect("rtc backend router merge before framework finalize");
        let finalize_at = source
            .find("= finalize_all_in_one_route_surfaces(")
            .expect("framework finalize call after rtc merge");
        assert!(merge_at < finalize_at);
        // The RTC contribution's domain context injector must be registered
        // with the backend Web Framework layer so RTC handlers receive the
        // RTC `AppContext` extension they extract; it is passed into the
        // framework finalize call after the router merge.
        let injectors_at = source
            .find("rtc_backend_contribution.domain_context_injectors")
            .expect("rtc domain context injectors passed into framework finalize");
        assert!(injectors_at > merge_at && injectors_at > finalize_at);
    }

    #[test]
    fn all_in_one_backend_composes_course_backend_surface_through_assembly() {
        let source = include_str!("runtime.rs");

        // Dependency-owned course backend surface (`/backend/v3/api/course_*`)
        // enters through the course API assembly's federated backend business
        // router on the process-shared database pool (API_ASSEMBLY_SPEC
        // §3/§6.1), never through a direct route-crate import.
        assert!(source
            .contains("sdkwork_api_course_assembly::assemble_backend_business_router_with_pool("));
        let forbidden_route_crate_import = ["sdkwork_routes_course", "_backend_api::"].concat();
        assert!(
            !source.contains(&forbidden_route_crate_import),
            "course backend surface must not import the dependency route crate directly"
        );
        // The course backend router must be merged before the Web Framework
        // layer is installed by `finalize_all_in_one_route_surfaces`; a merge
        // after framework installation would leave it without request context.
        let merge_at = source
            .find(".merge(course_backend_assembly.router)")
            .expect("course backend router merge before framework finalize");
        let finalize_at = source
            .find("= finalize_all_in_one_route_surfaces(")
            .expect("framework finalize call after course merge");
        assert!(merge_at < finalize_at);
    }

    #[test]
    fn runtime_catalog_refresh_decision_refreshes_first_observed_version() {
        assert!(catalog_refresh_snapshot_due(
            &CatalogRefreshDecisionState::default(),
            Some("fingerprint-7")
        ));
    }

    #[test]
    fn runtime_catalog_refresh_decision_skips_unchanged_version_before_fallback() {
        let state = CatalogRefreshDecisionState {
            last_seen_version: Some("fingerprint-7".to_owned()),
            ticks_since_full_refresh: 0,
        };

        assert!(!catalog_refresh_snapshot_due(&state, Some("fingerprint-7")));
        assert_eq!(
            CatalogRefreshDecisionState {
                last_seen_version: Some("fingerprint-7".to_owned()),
                ticks_since_full_refresh: 1,
            },
            state.after_catalog_refresh_skip(Some("fingerprint-7".to_owned()))
        );
    }

    #[test]
    fn runtime_catalog_refresh_decision_refreshes_changed_version() {
        let state = CatalogRefreshDecisionState {
            last_seen_version: Some("fingerprint-7".to_owned()),
            ticks_since_full_refresh: 3,
        };

        assert!(catalog_refresh_snapshot_due(&state, Some("fingerprint-8")));
        assert_eq!(
            CatalogRefreshDecisionState {
                last_seen_version: Some("fingerprint-8".to_owned()),
                ticks_since_full_refresh: 0,
            },
            state.after_catalog_refresh_success(Some("fingerprint-8".to_owned()))
        );
    }

    #[test]
    fn runtime_catalog_refresh_decision_refreshes_unchanged_version_on_fallback_tick() {
        let state = CatalogRefreshDecisionState {
            last_seen_version: Some("fingerprint-7".to_owned()),
            ticks_since_full_refresh: CATALOG_REFRESH_FALLBACK_TICKS - 1,
        };

        assert!(catalog_refresh_snapshot_due(&state, Some("fingerprint-7")));
    }

    #[test]
    fn runtime_catalog_refresh_decision_refreshes_when_version_probe_fails() {
        let state = CatalogRefreshDecisionState {
            last_seen_version: Some("fingerprint-7".to_owned()),
            ticks_since_full_refresh: 0,
        };

        assert!(catalog_refresh_snapshot_due(&state, None));
        assert_eq!(
            CatalogRefreshDecisionState {
                last_seen_version: Some("fingerprint-7".to_owned()),
                ticks_since_full_refresh: 0,
            },
            state.after_catalog_refresh_success(None)
        );
    }

    /// A database-backed runtime must always receive a resolver, even when the
    /// startup snapshot has no managed secret yet. The resolver's presence
    /// selects the metered invocation pipeline; making it depend on data that
    /// starts empty (fresh installs seed every upstream account `disabled`)
    /// pinned the whole OpenAI surface to the legacy static relay until a
    /// process restart.
    #[test]
    fn database_runtime_always_builds_the_secret_resolver() {
        let resolver =
            openai_runtime_relay_secret_resolver(None, std::collections::BTreeMap::new());
        let resolver = resolver.expect("database runtimes must mount the metered pipeline");

        let error = resolver
            .resolve_secret_value("managed://upstream-account-credential/1")
            .expect_err("an empty snapshot cannot resolve a credential");
        assert!(
            error.to_string().contains("not configured"),
            "missing credentials stay a precise per-request error: {error}"
        );
    }

    #[tokio::test]
    async fn provider_adapter_config_discovers_manifest_from_adapter_service() {
        use axum::extract::State;
        use axum::http::HeaderMap;
        use axum::routing::get;
        use sdkwork_cloudrouter_provider_adapter_contract::{
            AdapterEndpointRuntimeState, AdapterInvocationShape, ProviderAdapterEndpointManifest,
            ProviderAdapterManifest, ProviderAdapterProviderManifest,
        };
        use std::sync::Mutex;

        let captured_authorization = Arc::new(Mutex::new(None::<String>));
        let app = Router::new()
            .route(
                "/internal/adapter-manifest",
                get(
                    |State(captured_authorization): State<Arc<Mutex<Option<String>>>>,
                     headers: HeaderMap| async move {
                        *captured_authorization.lock().unwrap() = headers
                            .get(axum::http::header::AUTHORIZATION)
                            .and_then(|value| value.to_str().ok())
                            .map(str::to_owned);
                        axum::Json(ProviderAdapterManifest {
                            providers: vec![ProviderAdapterProviderManifest {
                                package: "tencent-cloud".to_owned(),
                                provider_family: "tencent-cloud".to_owned(),
                                supplier_codes: vec!["tencent-cloud".to_owned()],
                                endpoints: vec![ProviderAdapterEndpointManifest {
                                    endpoint_key: "video.start_end2video".to_owned(),
                                    capability: Some("video_generation".to_owned()),
                                    service_group: None,
                                    openapi_operation_id: None,
                                    s3_operation: None,
                                    iaas_operation: None,
                                    request_schema: None,
                                    response_schema: None,
                                    endpoint_styles: Vec::new(),
                                    runtime_state: AdapterEndpointRuntimeState::RuntimeAvailable,
                                    method: "POST".to_owned(),
                                    standard_path_pattern: "/vidu/ent/v2/start-end2video"
                                        .to_owned(),
                                    invocation_shape: AdapterInvocationShape::AsyncTaskStart,
                                }],
                            }],
                        })
                    },
                ),
            )
            .with_state(Arc::clone(&captured_authorization));
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base_url = format!("http://{}", listener.local_addr().unwrap());
        let server = tokio::spawn(async move {
            axum::serve(listener, app).await.unwrap();
        });
        let runtime_toml = RuntimeTomlConfig::from_toml_str(&format!(
            r#"
[provider_adapter]
adapter_base_url = "{base_url}/"
gateway_token = "adapter-token"
"#
        ))
        .unwrap();

        let adapter_config =
            provider_adapter_config_from_env_or_runtime_toml_with_outbound_target_policy(
                Some(&runtime_toml),
                sdkwork_cloudrouter_security::OutboundTargetPolicy::Development,
            )
            .await
            .unwrap()
            .unwrap();

        assert_eq!("adapter-token", adapter_config.gateway_token());
        assert_eq!(1, adapter_config.routes().len());
        let route = &adapter_config.routes()[0];
        assert_eq!("tencent-cloud", route.supplier_code);
        assert_eq!(base_url, route.adapter_base_url);
        assert_eq!(Some("video.start_end2video"), route.endpoint_key.as_deref());
        assert_eq!(
            Some("Bearer adapter-token".to_owned()),
            captured_authorization.lock().unwrap().clone()
        );

        server.abort();
    }

    #[tokio::test]
    async fn provider_adapter_config_fails_when_explicit_manifest_discovery_fails() {
        use axum::http::StatusCode;
        use axum::routing::get;

        let app = Router::new().route(
            "/internal/adapter-manifest",
            get(|| async { StatusCode::UNAUTHORIZED }),
        );
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base_url = format!("http://{}", listener.local_addr().unwrap());
        let server = tokio::spawn(async move {
            axum::serve(listener, app).await.unwrap();
        });
        let runtime_toml = RuntimeTomlConfig::from_toml_str(&format!(
            r#"
[provider_adapter]
adapter_base_url = "{base_url}"
gateway_token = "adapter-token"
"#
        ))
        .unwrap();

        let error = provider_adapter_config_from_env_or_runtime_toml_with_outbound_target_policy(
            Some(&runtime_toml),
            sdkwork_cloudrouter_security::OutboundTargetPolicy::Development,
        )
        .await
        .unwrap_err();

        assert!(error.contains("provider adapter manifest discovery failed"));

        server.abort();
    }

    #[tokio::test]
    async fn provider_adapter_manifest_discovery_rejects_local_http_in_production() {
        let runtime_toml = RuntimeTomlConfig::from_toml_str(
            r#"
[provider_adapter]
adapter_base_url = "http://127.0.0.1:9"
gateway_token = "adapter-token"
"#,
        )
        .unwrap();

        let error = provider_adapter_config_from_env_or_runtime_toml(Some(&runtime_toml))
            .await
            .expect_err("production manifest discovery must reject local HTTP before connecting");

        assert!(error.contains("outbound target policy"));
    }

    #[tokio::test]
    async fn provider_adapter_config_does_not_discover_without_explicit_base_url() {
        let runtime_toml = RuntimeTomlConfig::from_toml_str(
            r#"
[provider_adapter]
gateway_token = "adapter-token"
"#,
        )
        .unwrap();

        let adapter_config = provider_adapter_config_from_env_or_runtime_toml(Some(&runtime_toml))
            .await
            .unwrap();

        assert!(adapter_config.is_none());
    }

    #[tokio::test]
    async fn provider_adapter_config_discovery_empty_manifest_keeps_adapter_disabled() {
        use axum::routing::get;
        use sdkwork_cloudrouter_provider_adapter_contract::ProviderAdapterManifest;

        let app = Router::new().route(
            "/internal/adapter-manifest",
            get(|| async { axum::Json(ProviderAdapterManifest { providers: vec![] }) }),
        );
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base_url = format!("http://{}", listener.local_addr().unwrap());
        let server = tokio::spawn(async move {
            axum::serve(listener, app).await.unwrap();
        });
        let runtime_toml = RuntimeTomlConfig::from_toml_str(&format!(
            r#"
[provider_adapter]
adapter_base_url = "{base_url}"
gateway_token = "adapter-token"
"#
        ))
        .unwrap();

        let adapter_config =
            provider_adapter_config_from_env_or_runtime_toml_with_outbound_target_policy(
                Some(&runtime_toml),
                sdkwork_cloudrouter_security::OutboundTargetPolicy::Development,
            )
            .await
            .unwrap();

        assert!(adapter_config.is_none());

        server.abort();
    }

    #[test]
    fn all_in_one_installs_agents_in_process_surfaces() {
        let source = include_str!("runtime.rs");

        assert!(source.contains("install_embedded_cloudrouter_surface("));
        assert!(source.contains(
            "sdkwork_api_agents_assembly::install_embedded_generations_surface("
        ));
        // The composition root does not mount the Knowledgebase app-api, so it
        // must not install that surface dispatcher either. Keep the literal
        // split so this assertion does not match its own source text.
        assert!(!source.contains(concat!(
            "install_embedded_",
            "knowledgebase_surface("
        )));
        let install_at = source
            .find("install_embedded_agent_runtime_surfaces(&gateway_router, &app_router)")
            .expect("embedded Agents runtime surface install call");
        let return_at = source
            .find("Ok(EdgeInProcessUpstreams::new(")
            .expect("all-in-one upstream return");
        assert!(
            install_at < return_at,
            "embedded surfaces must be installed before the assembled upstreams are served"
        );
    }

    #[tokio::test]
    async fn embedded_surface_dispatcher_dispatches_into_the_composed_router() {
        use axum::body::{to_bytes, Body};
        use axum::http::{Request, StatusCode};
        use axum::routing::post;

        let router = Router::new().route(
            "/v1/chat/completions",
            post(|| async { (StatusCode::OK, "embedded-ok") }),
        );
        let dispatcher = embedded_surface_dispatcher(router);
        let response = (dispatcher)(
            Request::builder()
                .method("POST")
                .uri("/v1/chat/completions")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
        assert_eq!(StatusCode::OK, response.status());
        let body = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        assert_eq!(b"embedded-ok", body.as_ref());
    }
}
