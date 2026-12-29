use std::sync::Arc;
use std::time::Duration;

use axum::body::Body;
use axum::http::header::ALLOW;
use axum::http::{HeaderValue, Method, Request, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::any;
use axum::Router;
use sdkwork_cloudrouter_config::{
    ProviderAdapterConfig, RedisConfig, RequestLimitsConfig, RuntimeTomlConfig,
};
use sdkwork_cloudrouter_http::QueryStringApiKeyPolicy;
use sdkwork_cloudrouter_router_service::api::OpenAiAuthTokenAuthenticator;
use sdkwork_cloudrouter_router_service::application::ApiKeySecretHasher;
use sdkwork_cloudrouter_router_service::application::{
    AccountResolutionInterceptor, AsyncUsageRegistrationInterceptor, BillingPolicyInterceptor,
    BillingSettlementInterceptor, BillingTransactionInterceptor, CircuitBreakerConfig,
    CircuitBreakerInterceptor, DispatchExecutor, GatewayInvocationPolicyGuard,
    GatewayInvocationRateLimiter, IdempotencyInterceptor, InvocationPipeline, MetricsInterceptor,
    SystemCatalogModelExposureCache, PayloadExtractionInterceptor, PricingFinalizationInterceptor,
    PricingPreflightInterceptor, PricingSettlementInterceptor, ProviderAdapterDispatchInterceptor,
    ResponseNormalizationInterceptor, RoutePlanningInterceptor, RoutingDecisionLogInterceptor,
    StickyCommitInterceptor, StickyResolutionInterceptor, TeamServiceCreditInterceptor,
    TenantInflightConfig, TenantInflightInterceptor, TraceTelemetryInterceptor,
    UsageExtractionInterceptor, UsageRecordingInterceptor,
};
use sdkwork_cloudrouter_router_service::ports::{
    AsyncUsageTaskStore, BillingSubjectResolver, GatewayBillingStore, GatewayUsageRecorder,
    InvocationDispatcher, ProviderAdapterRouteResolver, ProviderSecretResolver,
    RoutingDecisionLogRecorder, StickyRouteStore, UpstreamAccountRouteCatalog,
    UpstreamHealthRecorder,
};
use sdkwork_cloudrouter_security::{InternalGatewayRequestVerifier, INTERNAL_GATEWAY_ROUTE_PREFIX};

use crate::call_chain::CallChainInterceptor;
use crate::invocation_http::handle_invocation;
use crate::invocation_provider_adapter::InvocationProviderAdapterResolver;
use crate::invocation_stream::DEFAULT_STREAM_TOTAL_TIMEOUT;
use crate::request_identity::generate_server_request_id;

pub(crate) struct InvocationRouterState<C>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    pub(crate) catalog: Arc<C>,
    pub(crate) api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    pub(crate) pipeline: InvocationPipeline,
    /// Shared object bindings for async polls whose official root path is
    /// shared by several vendors and carries no model (for example
    /// `/v1/tasks/{id}`). Used before classification to recover the vendor
    /// that created the task.
    pub(crate) sticky_store: Option<Arc<dyn StickyRouteStore>>,
    pub(crate) invocation_policy_guard: Arc<GatewayInvocationPolicyGuard>,
    pub(crate) trust_forwarded_headers: bool,
    pub(crate) body_limit_bytes: usize,
    /// Body ceiling for the vendor file-upload endpoints; see
    /// `gateway_upload_body_max_bytes`.
    pub(crate) upload_body_limit_bytes: usize,
    pub(crate) stream_response_timeout: Duration,
    pub(crate) query_string_api_key_policy: QueryStringApiKeyPolicy,
    pub(crate) internal_gateway_verifier: Option<Arc<InternalGatewayRequestVerifier>>,
    pub(crate) auth_token_authenticator:
        Option<Arc<dyn OpenAiAuthTokenAuthenticator + Send + Sync>>,
    pub(crate) billing_subject_resolver: Option<Arc<dyn BillingSubjectResolver>>,
    /// Tenant-scoped admin model exposure for the open-api `GET /v1/models`
    /// list (DB-backed, 15-minute TTL). `None` falls back to the catalog-wide
    /// channel classification.
    pub(crate) open_api_model_exposure: Option<Arc<SystemCatalogModelExposureCache>>,
}

impl<C> Clone for InvocationRouterState<C>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    fn clone(&self) -> Self {
        Self {
            catalog: Arc::clone(&self.catalog),
            api_key_hasher: Arc::clone(&self.api_key_hasher),
            pipeline: self.pipeline.clone(),
            sticky_store: self.sticky_store.clone(),
            invocation_policy_guard: Arc::clone(&self.invocation_policy_guard),
            trust_forwarded_headers: self.trust_forwarded_headers,
            body_limit_bytes: self.body_limit_bytes,
            upload_body_limit_bytes: self.upload_body_limit_bytes,
            stream_response_timeout: self.stream_response_timeout,
            query_string_api_key_policy: self.query_string_api_key_policy,
            internal_gateway_verifier: self.internal_gateway_verifier.clone(),
            auth_token_authenticator: self.auth_token_authenticator.clone(),
            billing_subject_resolver: self.billing_subject_resolver.clone(),
            open_api_model_exposure: self.open_api_model_exposure.clone(),
        }
    }
}

fn invocation_policy_guard_from_rate_limiter(
    rate_limiter: Arc<GatewayInvocationRateLimiter>,
) -> Arc<GatewayInvocationPolicyGuard> {
    Arc::new(GatewayInvocationPolicyGuard::new(rate_limiter))
}

fn default_invocation_policy_guard() -> Arc<GatewayInvocationPolicyGuard> {
    invocation_policy_guard_from_rate_limiter(Arc::new(GatewayInvocationRateLimiter::new()))
}

/// Build a policy guard whose rate limiter divides local-fallback quotas by
/// `estimated_instance_count` (H-8) when Redis is unavailable.
///
/// `estimated_instance_count` should reflect the number of gateway nodes sharing
/// the limiter so a fleet does not each allow the full configured quota.
pub fn invocation_policy_guard_from_runtime_toml_with_instance_count(
    runtime_toml: Option<&RuntimeTomlConfig>,
    estimated_instance_count: u32,
) -> Arc<GatewayInvocationPolicyGuard> {
    let redis_config = RedisConfig::from_env_or_runtime_toml(runtime_toml)
        .ok()
        .flatten();
    invocation_policy_guard_from_rate_limiter(Arc::new(
        GatewayInvocationRateLimiter::try_with_redis_config_and_instances(
            redis_config.as_ref(),
            estimated_instance_count,
        ),
    ))
}

pub struct InvocationRouterOptions<'a> {
    pub secret_resolver: Option<Arc<dyn ProviderSecretResolver + Send + Sync>>,
    pub sticky_store: Option<Arc<dyn StickyRouteStore>>,
    pub usage_recorder: Option<Arc<dyn GatewayUsageRecorder + Send + Sync>>,
    /// Durable upstream health write-back attached to the circuit breaker:
    /// final route outcomes persist into
    /// `ai_upstream_*_health_state` so snapshot routing and dashboards see
    /// main-pipeline health. `None` keeps in-memory/Redis circuit state only.
    pub health_recorder: Option<Arc<dyn UpstreamHealthRecorder>>,
    /// Async usage reconciliation store. When set, a successful asynchronous
    /// create (batch / background response / thread run) enqueues a task so its
    /// completion usage can be priced and charged later.
    pub async_usage_store: Option<Arc<dyn AsyncUsageTaskStore + Send + Sync>>,
    pub decision_log_recorder: Option<Arc<dyn RoutingDecisionLogRecorder + Send + Sync>>,
    pub provider_adapter_config: Option<ProviderAdapterConfig>,
    pub invocation_policy_guard: Option<Arc<GatewayInvocationPolicyGuard>>,
    pub tenant_inflight_config: Option<TenantInflightConfig>,
    pub redis_config: Option<&'a RedisConfig>,
    pub trust_forwarded_headers: bool,
    pub body_limit_bytes: usize,
    /// Body ceiling for the vendor file-upload endpoints (`/v1/files`,
    /// `/v1/uploads`, `/v1/containers/*/files`, `/anthropic/v1/files`,
    /// `/google/v1beta/files`).
    pub upload_body_limit_bytes: usize,
    pub stream_response_timeout: Duration,
    pub query_string_api_key_policy: QueryStringApiKeyPolicy,
    pub internal_gateway_verifier: Option<Arc<InternalGatewayRequestVerifier>>,
    /// Open-API guard chain (IP access + concurrency) inserted before the
    /// tenant in-flight bound. `None` keeps the chain off entirely.
    pub call_chain: Option<CallChainInterceptor>,
    pub billing_store: Option<Arc<dyn GatewayBillingStore + Send + Sync>>,
    /// 计费主体解析器（团队计费）。`None` 保持个人主体既有行为。
    pub billing_subject_resolver: Option<Arc<dyn BillingSubjectResolver>>,
    /// Resolves non-API-key bearer credentials (SDKWork login auth tokens)
    /// into an account route context for chat completions. Mirrors the
    /// legacy openai router channel so the invocation pipeline accepts the
    /// agents turn executor's auth-token credential.
    pub auth_token_authenticator: Option<Arc<dyn OpenAiAuthTokenAuthenticator + Send + Sync>>,
    /// Tenant-scoped admin model exposure for the open-api `GET /v1/models`
    /// list. `None` keeps the catalog-wide channel classification.
    pub open_api_model_exposure: Option<Arc<SystemCatalogModelExposureCache>>,
}

impl Default for InvocationRouterOptions<'_> {
    fn default() -> Self {
        Self {
            secret_resolver: None,
            sticky_store: None,
            usage_recorder: None,
            health_recorder: None,
            async_usage_store: None,
            decision_log_recorder: None,
            provider_adapter_config: None,
            invocation_policy_guard: None,
            tenant_inflight_config: None,
            redis_config: None,
            trust_forwarded_headers: false,
            body_limit_bytes: RequestLimitsConfig::DEFAULT_GATEWAY_INVOCATION_BODY_MAX_BYTES,
            upload_body_limit_bytes: RequestLimitsConfig::DEFAULT_GATEWAY_UPLOAD_BODY_MAX_BYTES,
            stream_response_timeout: DEFAULT_STREAM_TOTAL_TIMEOUT,
            query_string_api_key_policy: QueryStringApiKeyPolicy::default(),
            internal_gateway_verifier: None,
            auth_token_authenticator: None,
            call_chain: None,
            billing_store: None,
            billing_subject_resolver: None,
            open_api_model_exposure: None,
        }
    }
}

fn invocation_router_from_options<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    dispatcher: Arc<dyn InvocationDispatcher>,
    options: InvocationRouterOptions<'_>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let InvocationRouterOptions {
        secret_resolver,
        sticky_store,
        usage_recorder,
        health_recorder,
        async_usage_store,
        decision_log_recorder,
        provider_adapter_config,
        invocation_policy_guard,
        tenant_inflight_config,
        redis_config,
        trust_forwarded_headers,
        body_limit_bytes,
        upload_body_limit_bytes,
        stream_response_timeout,
        query_string_api_key_policy,
        internal_gateway_verifier,
        call_chain,
        billing_store,
        auth_token_authenticator,
        billing_subject_resolver,
        open_api_model_exposure,
    } = options;
    let adapter_resolver = provider_adapter_config
        .and_then(InvocationProviderAdapterResolver::from_config)
        .map(|resolver| Arc::new(resolver) as Arc<dyn ProviderAdapterRouteResolver>);
    let pipeline = invocation_pipeline_with_redis(InvocationPipelineInput {
        catalog: Arc::clone(&catalog),
        dispatcher,
        secret_resolver,
        sticky_store: sticky_store.clone(),
        usage_recorder,
        health_recorder,
        async_usage_store,
        decision_log_recorder,
        adapter_resolver,
        redis_config,
        tenant_inflight_config,
        call_chain,
        billing_store,
    });
    invocation_router_with_state(InvocationRouterState {
        catalog,
        api_key_hasher,
        pipeline,
        sticky_store,
        invocation_policy_guard: invocation_policy_guard
            .unwrap_or_else(default_invocation_policy_guard),
        trust_forwarded_headers,
        body_limit_bytes,
        upload_body_limit_bytes,
        stream_response_timeout,
        query_string_api_key_policy,
        internal_gateway_verifier,
        auth_token_authenticator,
        billing_subject_resolver,
        open_api_model_exposure,
    })
}

pub fn invocation_router_with_catalog_api_key_hasher_dispatcher_and_secret_resolver<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    dispatcher: Arc<dyn InvocationDispatcher>,
    secret_resolver: Arc<dyn ProviderSecretResolver + Send + Sync>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    invocation_router_from_options(
        catalog,
        api_key_hasher,
        dispatcher,
        InvocationRouterOptions {
            secret_resolver: Some(secret_resolver),
            ..InvocationRouterOptions::default()
        },
    )
}

pub fn invocation_router_with_catalog_api_key_hasher_and_dispatcher<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    dispatcher: Arc<dyn InvocationDispatcher>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    invocation_router_from_options(
        catalog,
        api_key_hasher,
        dispatcher,
        InvocationRouterOptions::default(),
    )
}

pub fn invocation_router_with_catalog_api_key_hasher_dispatcher_secret_resolver_and_sticky_store<
    C,
>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    dispatcher: Arc<dyn InvocationDispatcher>,
    secret_resolver: Arc<dyn ProviderSecretResolver + Send + Sync>,
    sticky_store: Arc<dyn StickyRouteStore>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    invocation_router_from_options(
        catalog,
        api_key_hasher,
        dispatcher,
        InvocationRouterOptions {
            secret_resolver: Some(secret_resolver),
            sticky_store: Some(sticky_store),
            ..InvocationRouterOptions::default()
        },
    )
}

pub fn invocation_router_with_full_pipeline<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    dispatcher: Arc<dyn InvocationDispatcher>,
    secret_resolver: Option<Arc<dyn ProviderSecretResolver + Send + Sync>>,
    sticky_store: Option<Arc<dyn StickyRouteStore>>,
    usage_recorder: Option<Arc<dyn GatewayUsageRecorder + Send + Sync>>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    invocation_router_with_full_pipeline_and_query_string_api_key_policy(
        catalog,
        api_key_hasher,
        dispatcher,
        secret_resolver,
        sticky_store,
        usage_recorder,
        QueryStringApiKeyPolicy::default(),
    )
}

pub fn invocation_router_with_full_pipeline_and_query_string_api_key_policy<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    dispatcher: Arc<dyn InvocationDispatcher>,
    secret_resolver: Option<Arc<dyn ProviderSecretResolver + Send + Sync>>,
    sticky_store: Option<Arc<dyn StickyRouteStore>>,
    usage_recorder: Option<Arc<dyn GatewayUsageRecorder + Send + Sync>>,
    query_string_api_key_policy: QueryStringApiKeyPolicy,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    invocation_router_from_options(
        catalog,
        api_key_hasher,
        dispatcher,
        InvocationRouterOptions {
            secret_resolver,
            sticky_store,
            usage_recorder,
            query_string_api_key_policy,
            ..InvocationRouterOptions::default()
        },
    )
}

pub fn invocation_router_with_full_pipeline_and_provider_adapter_config<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    dispatcher: Arc<dyn InvocationDispatcher>,
    options: InvocationRouterOptions<'_>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    invocation_router_from_options(catalog, api_key_hasher, dispatcher, options)
}

/// Build an invocation router with tenant in-flight concurrency limiting
/// (H-9) wired into the pipeline.
///
/// When `tenant_inflight_config` is `Some`, a [`TenantInflightInterceptor`]
/// is inserted immediately before the dispatch executor so concurrent
/// in-flight provider requests per tenant are bounded. When `redis_config`
/// is `Some`, the counter is backed by Redis for multi-node HA; otherwise a
/// local per-node counter is used with a degraded-mode warning.
pub fn invocation_router_with_full_pipeline_provider_adapter_and_tenant_inflight<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    dispatcher: Arc<dyn InvocationDispatcher>,
    options: InvocationRouterOptions<'_>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    invocation_router_from_options(catalog, api_key_hasher, dispatcher, options)
}

pub(crate) fn invocation_router_with_full_pipeline_provider_adapter_tenant_inflight_and_query_string_api_key_policy<
    C,
>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    dispatcher: Arc<dyn InvocationDispatcher>,
    options: InvocationRouterOptions<'_>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    invocation_router_from_options(catalog, api_key_hasher, dispatcher, options)
}

/// Build an invocation router with explicit `trust_forwarded_headers` and
/// `redis_config` parameters for production deployments.
///
/// When `trust_forwarded_headers` is `false` (the default), the gateway
/// ignores client-supplied `x-forwarded-for` and `x-real-ip` headers to
/// prevent IP spoofing. When `redis_config` is `Some`, idempotency caching
/// and circuit breaker state are backed by Redis for multi-node HA.
pub fn invocation_router_with_full_pipeline_and_trust_forwarded_headers<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    dispatcher: Arc<dyn InvocationDispatcher>,
    options: InvocationRouterOptions<'_>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    invocation_router_from_options(catalog, api_key_hasher, dispatcher, options)
}

fn invocation_router_with_state<C>(state: InvocationRouterState<C>) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let internal_state = state.clone();
    let internal_router = Router::new().route(
        &format!("{INTERNAL_GATEWAY_ROUTE_PREFIX}/{{*path}}"),
        any(move |request: Request<Body>| {
            let state = internal_state.clone();
            async move { crate::invocation_http::handle_internal_invocation(state, request).await }
        }),
    );
    // Public surface uses a catch-all route (not `Router::fallback`): Axum
    // `merge`/`fallback` composition means a later `mount_infra_routes`
    // contract-fallback would otherwise REPLACE this handler, leaving every
    // invocation surface (e.g. POST /v1/chat/completions) as a
    // "manifest-only" 501. A catch-all route survives merging and keeps the
    // framework contract fallback as the true last resort for non-gateway
    // paths. `handle_invocation` performs its own auth + classification and
    // returns a 404 for paths it does not recognize.
    let public_router = Router::new().route(
        "/{*path}",
        any(move |request: Request<Body>| {
            let state = state.clone();
            async move {
                if let Some(response) = reject_retired_openai_method(&request) {
                    let mut response = response;
                    crate::invocation_http::normalize_gateway_error_protocol_for_request(
                        &mut response,
                        request.method(),
                        request.uri().path(),
                    )
                    .await;
                    let request_id = generate_server_request_id();
                    crate::invocation_http::attach_trace_response_headers(
                        &mut response,
                        request_id.as_str(),
                        None,
                    );
                    return response;
                }
                handle_invocation(state, request).await
            }
        }),
    );
    internal_router.merge(public_router)
}

fn reject_retired_openai_method(request: &Request<Body>) -> Option<Response> {
    if request.method() != Method::DELETE
        || !request
            .uri()
            .path()
            .strip_prefix("/v1/models/")
            .is_some_and(|model| !model.is_empty() && !model.contains('/'))
    {
        return None;
    }

    let mut response = StatusCode::METHOD_NOT_ALLOWED.into_response();
    response
        .headers_mut()
        .insert(ALLOW, HeaderValue::from_static("GET"));
    sdkwork_cloudrouter_http::mark_gateway_generated_error_response(&mut response);
    Some(response)
}

struct InvocationPipelineInput<'a, C> {
    catalog: Arc<C>,
    dispatcher: Arc<dyn InvocationDispatcher>,
    secret_resolver: Option<Arc<dyn ProviderSecretResolver + Send + Sync>>,
    sticky_store: Option<Arc<dyn StickyRouteStore>>,
    usage_recorder: Option<Arc<dyn GatewayUsageRecorder + Send + Sync>>,
    health_recorder: Option<Arc<dyn UpstreamHealthRecorder>>,
    async_usage_store: Option<Arc<dyn AsyncUsageTaskStore + Send + Sync>>,
    decision_log_recorder: Option<Arc<dyn RoutingDecisionLogRecorder + Send + Sync>>,
    adapter_resolver: Option<Arc<dyn ProviderAdapterRouteResolver>>,
    redis_config: Option<&'a RedisConfig>,
    tenant_inflight_config: Option<TenantInflightConfig>,
    call_chain: Option<CallChainInterceptor>,
    billing_store: Option<Arc<dyn GatewayBillingStore + Send + Sync>>,
}

fn invocation_pipeline_with_redis<C>(input: InvocationPipelineInput<'_, C>) -> InvocationPipeline
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let InvocationPipelineInput {
        catalog,
        dispatcher,
        secret_resolver,
        sticky_store,
        usage_recorder,
        health_recorder,
        async_usage_store,
        decision_log_recorder,
        adapter_resolver,
        redis_config,
        tenant_inflight_config,
        call_chain,
        billing_store,
    } = input;
    let idempotency = IdempotencyInterceptor::try_with_redis_config(
        sdkwork_cloudrouter_router_service::application::IdempotencyConfig::default(),
        redis_config,
    );
    let circuit_breaker = CircuitBreakerInterceptor::try_with_redis_config(
        CircuitBreakerConfig::default(),
        redis_config,
    );
    let circuit_breaker = match health_recorder {
        Some(recorder) => circuit_breaker.with_health_recorder(recorder),
        None => circuit_breaker,
    };
    // A deferred organization create may pass the team Credits/BYOK gate only
    // when the async usage registration stage below is actually wired. That
    // stage is the one that persists the server-resolved billing context the
    // completion settler revalidates.
    let async_usage_registration_active = async_usage_store.is_some()
        && sdkwork_cloudrouter_router_service::application::async_usage_worker_config_from_env(
            None,
        )
        .map(|config| config.enabled)
        .unwrap_or(false);

    let mut pipeline = InvocationPipeline::new()
        .with_interceptor(MetricsInterceptor::new())
        .with_interceptor(idempotency)
        .with_interceptor(PayloadExtractionInterceptor)
        .with_interceptor(BillingPolicyInterceptor);

    if let Some(sticky_store) = sticky_store.clone() {
        pipeline = pipeline.with_interceptor(StickyResolutionInterceptor::new(sticky_store));
    }

    pipeline = pipeline.with_interceptor(RoutePlanningInterceptor::new(Arc::clone(&catalog)));

    // Circuit breaker runs after route planning to filter out candidates
    // whose provider channels are in an open (failing) state.
    pipeline = pipeline.with_interceptor(circuit_breaker);

    pipeline = pipeline.with_interceptor(AccountResolutionInterceptor::new(Arc::clone(&catalog)));

    // Team-plan enterprise service availability runs after account resolution
    // (so a non-billing upstream account can waive the usable-Credits gate),
    // but still before pricing, precharge/holds, usage recording or dispatch.
    pipeline = pipeline.with_interceptor(
        TeamServiceCreditInterceptor::new(billing_store.clone())
            .with_async_usage_registration(async_usage_registration_active),
    );

    let mut dispatch_executor = match secret_resolver {
        Some(secret_resolver) => {
            DispatchExecutor::with_secret_resolver(dispatcher, secret_resolver)
        }
        None => DispatchExecutor::new(dispatcher),
    };

    if let Some(adapter_resolver) = adapter_resolver {
        pipeline = pipeline.with_interceptor(ProviderAdapterDispatchInterceptor::new(Arc::clone(
            &adapter_resolver,
        )));
        dispatch_executor = dispatch_executor.with_adapter_resolver(adapter_resolver);
    }

    pipeline = pipeline.with_interceptor(PricingPreflightInterceptor::new(Arc::clone(&catalog)));
    if let Some(billing_store) = billing_store {
        pipeline = pipeline
            .with_interceptor(BillingTransactionInterceptor::new(Arc::clone(
                &billing_store,
            )))
            // This stage has no `before` work and is intentionally adjacent
            // to precharge: its `after` hook runs after usage recording while
            // still remaining before dispatch in the forward pipeline.
            .with_interceptor(BillingSettlementInterceptor::new(billing_store));
    }

    pipeline = pipeline.with_interceptor(ResponseNormalizationInterceptor);

    // Open-API guard chain (IP access lists + global/per-API-key concurrency
    // bulkhead). Runs just before the tenant in-flight bound so both
    // concurrency budgets describe actual in-flight provider requests.
    if let Some(call_chain) = call_chain {
        pipeline = pipeline.with_interceptor(call_chain);
    }

    // H-9: bound per-tenant in-flight provider requests just before dispatch so
    // a tenant cannot exhaust the gateway's provider connection pool. The slot
    // is released in `after`/`on_error` once the response (or error) is observed.
    if let Some(inflight_config) = tenant_inflight_config {
        pipeline = pipeline.with_interceptor(TenantInflightInterceptor::try_with_redis_config(
            redis_config,
            inflight_config,
        ));
    }

    pipeline = pipeline.with_interceptor(dispatch_executor);

    if let Some(sticky_store) = sticky_store {
        pipeline = pipeline.with_interceptor(StickyCommitInterceptor::new(sticky_store));
    }
    if let Some(usage_recorder) = usage_recorder {
        pipeline = pipeline.with_interceptor(UsageRecordingInterceptor::new(usage_recorder));
    }
    // Records the audit-safe route decision facts after dispatch so the row
    // captures the resolved account, attempt chain, and latency. Runs before
    // settlement so the decision log stays decision-only (settlement facts
    // live in `ai_metering_usage`).
    if let Some(decision_log_recorder) = decision_log_recorder {
        pipeline = pipeline.with_interceptor(RoutingDecisionLogInterceptor::new(
            Arc::clone(&catalog),
            decision_log_recorder,
        ));
    }

    if let Some(async_usage_store) = async_usage_store {
        // Enqueue is only safe when something will later price and charge the
        // task: with the worker disabled, registering a row would leave an
        // upstream call unbilled. Gate both together.
        if sdkwork_cloudrouter_router_service::application::async_usage_worker_config_from_env(None)
            .map(|config| config.enabled)
            .unwrap_or(false)
        {
            // `after` hooks run in reverse registration order, so this stage
            // runs after extraction/finalization/settlement: the response is
            // normalized and the request has been priced before a
            // reconciliation row is enqueued.
            pipeline = pipeline
                .with_interceptor(AsyncUsageRegistrationInterceptor::new(async_usage_store));
        }
    }

    pipeline
        .with_interceptor(PricingSettlementInterceptor)
        .with_interceptor(PricingFinalizationInterceptor::new(catalog))
        .with_interceptor(TraceTelemetryInterceptor)
        .with_interceptor(UsageExtractionInterceptor)
}
