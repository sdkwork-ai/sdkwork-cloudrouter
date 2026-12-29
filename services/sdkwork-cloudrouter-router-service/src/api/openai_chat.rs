use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;
use std::task::{Context, Poll};
use std::time::Instant;

use axum::body::{Body, Bytes, HttpBody};
use axum::extract::State;
use axum::http::header::CONTENT_TYPE;
use axum::http::{HeaderMap, StatusCode, Uri};
use axum::response::Response;
use axum::routing::post;
use axum::Router;
use hyper::body::Frame;
use sdkwork_cloudrouter_http::ApiKeyIdentity;
use sdkwork_cloudrouter_security::redact_error_message;
use serde_json::Value;

use crate::api::openai_auth_token::{
    apply_api_key_account_group_override,
    authenticated_context_from_auth_token_identity_with_routing, OpenAiAuthTokenAuthenticator,
};
use crate::api::openai_contract::OpenAiChatCompletionRequest;
use crate::api::openai_error::openai_error;
use crate::api::openai_invocation::{
    notify_after_relay_observers, notify_after_route_selection, notify_before_relay,
    notify_before_route_selection, notify_error, notify_route_fault, notify_route_success,
    with_builtin_invocation_plugins, OpenAiInvocationContext, OpenAiInvocationEndpoint,
    OpenAiInvocationFault, OpenAiInvocationPluginError, OpenAiInvocationPluginRef,
    OpenAiInvocationRelayOutcome,
};
use crate::api::openai_relay_execution::{
    guarded_openai_relay_response, restore_relayed_model, restore_relayed_streaming_model,
    OpenAiRelayExecution, OpenAiRouteRelayExecution,
};
use crate::api::openai_runtime::{
    apply_team_service_credit_for_route, authenticate_api_key, provider_relay_attempt_retry_policy,
    resolve_billing_subject_without_credit_gate, resolve_openai_upstream_route_plan,
    route_http_status_is_retryable, OpenAiRuntimeFailureStrategy, OpenAiRuntimeRouteConfig,
    ResolvedOpenAiUpstreamRoute,
};
use crate::api::openai_usage::{
    build_request_trace_command, build_usage_record_command_builder, chat_usage_billing_profile,
    chat_usage_from_stream_event, observe_provider_usage_missing, provider_error_code_from_body,
    provider_error_message_from_body, provider_error_type_from_body,
    provider_usage_plugin_error_from_fault, record_request_trace, GatewayUsageRecordCommandBuilder,
    OpenAiTokenUsage, OpenAiUsageRecorder,
};
use crate::application::ApiKeySecretHasher;
use crate::domain::{BillingMeter, ProviderRetryPolicy, RoutingCapability};
use crate::ports::GatewayUsageRecordFuture;
use crate::ports::{
    require_stream_usage, ChatCompletionRelay, ChatCompletionRelayRequest,
    ChatCompletionStreamRelay, GatewayUsageRecorder, GetRuntimeRegionSettingsQuery,
    RuntimeRegionSettingsStore, RuntimeRegionSettingsSubject, UpstreamAccountRouteCatalog,
};
use sdkwork_web_core::{
    default_open_api_bearer_classifier, DynOpenApiBearerCredentialClassifier, OpenApiCredentialKind,
};

const MAX_STREAM_USAGE_EVENT_BUFFER_BYTES: usize = 256 * 1024;
const MAX_SSE_EVENT_DELIMITER_BYTES: usize = 4;
const PROVIDER_STREAM_USAGE_MISSING_MESSAGE: &str =
    "provider streaming chat completion response is missing terminal usage";

struct OpenAiChatState<C> {
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Option<Arc<dyn ChatCompletionRelay + Send + Sync>>,
    stream_relay: Option<Arc<dyn ChatCompletionStreamRelay + Send + Sync>>,
    usage_recorder: Option<Arc<dyn GatewayUsageRecorder + Send + Sync>>,
    usage_recording: Option<Arc<OpenAiUsageRecorder<C>>>,
    plugins: Vec<OpenAiInvocationPluginRef>,
    failure_strategy: OpenAiRuntimeFailureStrategy,
    default_retry_policy: ProviderRetryPolicy,
    region_settings_store: Option<Arc<dyn RuntimeRegionSettingsStore + Send + Sync>>,
    /// Resolves non-API-key bearer credentials (auth tokens) into an account
    /// route context; `None` fails closed for the auth-token channel.
    auth_token_authenticator: Option<Arc<dyn OpenAiAuthTokenAuthenticator + Send + Sync>>,
    /// Classifies a single bearer credential into the API key or auth token
    /// channel (default: `sk-`/`sp-` prefixes).
    bearer_classifier: DynOpenApiBearerCredentialClassifier,
    /// 计费主体解析器（团队计费）；`None` 保持个人主体既有行为。
    billing_subject_resolver: Option<Arc<dyn crate::ports::BillingSubjectResolver>>,
    /// Account-owned team Credits availability for the relay channel.
    team_service_credit_store:
        Option<Arc<dyn crate::ports::GatewayBillingStore + Send + Sync>>,
}

impl<C> Clone for OpenAiChatState<C> {
    fn clone(&self) -> Self {
        Self {
            catalog: Arc::clone(&self.catalog),
            api_key_hasher: Arc::clone(&self.api_key_hasher),
            relay: self.relay.clone(),
            stream_relay: self.stream_relay.clone(),
            usage_recorder: self.usage_recorder.clone(),
            usage_recording: self.usage_recording.clone(),
            plugins: self.plugins.clone(),
            failure_strategy: self.failure_strategy,
            default_retry_policy: self.default_retry_policy.clone(),
            region_settings_store: self.region_settings_store.clone(),
            auth_token_authenticator: self.auth_token_authenticator.clone(),
            bearer_classifier: Arc::clone(&self.bearer_classifier),
            billing_subject_resolver: self.billing_subject_resolver.clone(),
            team_service_credit_store: self.team_service_credit_store.clone(),
        }
    }
}

impl<C> OpenAiChatState<C> {
    fn with_auth_extensions(
        mut self,
        auth_token_authenticator: Option<Arc<dyn OpenAiAuthTokenAuthenticator + Send + Sync>>,
        bearer_classifier: DynOpenApiBearerCredentialClassifier,
    ) -> Self {
        self.auth_token_authenticator = auth_token_authenticator;
        self.bearer_classifier = bearer_classifier;
        self
    }
}

struct ParsedOpenAiChatCompletionRequest {
    model: String,
    stream: bool,
    request_body: Value,
}

pub fn openai_chat_completions_router<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays(
        catalog,
        api_key_hasher,
        None,
        None,
        None,
        Vec::new(),
        OpenAiRuntimeFailureStrategy::default(),
    )
}

pub fn openai_chat_completions_router_with_relay<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays(
        catalog,
        api_key_hasher,
        Some(relay),
        None,
        None,
        Vec::new(),
        OpenAiRuntimeFailureStrategy::default(),
    )
}

pub fn openai_chat_completions_router_with_relay_and_plugins<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
    plugins: Vec<OpenAiInvocationPluginRef>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays(
        catalog,
        api_key_hasher,
        Some(relay),
        None,
        None,
        plugins,
        OpenAiRuntimeFailureStrategy::default(),
    )
}

pub fn openai_chat_completions_router_with_relay_plugins_and_failure_strategy<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
    plugins: Vec<OpenAiInvocationPluginRef>,
    failure_strategy: OpenAiRuntimeFailureStrategy,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays(
        catalog,
        api_key_hasher,
        Some(relay),
        None,
        None,
        plugins,
        failure_strategy,
    )
}

pub fn openai_chat_completions_router_with_relay_and_usage_recorder<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
    usage_recorder: Arc<dyn GatewayUsageRecorder + Send + Sync>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays(
        catalog,
        api_key_hasher,
        Some(relay),
        None,
        Some(usage_recorder),
        Vec::new(),
        OpenAiRuntimeFailureStrategy::default(),
    )
}

pub fn openai_chat_completions_router_with_relay_and_usage_recorder_and_plugins<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
    usage_recorder: Arc<dyn GatewayUsageRecorder + Send + Sync>,
    plugins: Vec<OpenAiInvocationPluginRef>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_relay_usage_recorder_plugins_and_failure_strategy(
        catalog,
        api_key_hasher,
        relay,
        usage_recorder,
        plugins,
        OpenAiRuntimeFailureStrategy::default(),
    )
}

pub fn openai_chat_completions_router_with_relay_usage_recorder_plugins_and_failure_strategy<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
    usage_recorder: Arc<dyn GatewayUsageRecorder + Send + Sync>,
    plugins: Vec<OpenAiInvocationPluginRef>,
    failure_strategy: OpenAiRuntimeFailureStrategy,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays(
        catalog,
        api_key_hasher,
        Some(relay),
        None,
        Some(usage_recorder),
        plugins,
        failure_strategy,
    )
}

pub fn openai_chat_completions_router_with_relay_usage_recorder_plugins_and_runtime_config<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
    usage_recorder: Arc<dyn GatewayUsageRecorder + Send + Sync>,
    plugins: Vec<OpenAiInvocationPluginRef>,
    runtime_config: OpenAiRuntimeRouteConfig,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays_and_runtime_config(
        catalog,
        api_key_hasher,
        Some(relay),
        None,
        Some(usage_recorder),
        plugins,
        runtime_config,
    )
}

pub fn openai_chat_completions_router_with_streaming_relay<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    stream_relay: Arc<dyn ChatCompletionStreamRelay + Send + Sync>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays(
        catalog,
        api_key_hasher,
        None,
        Some(stream_relay),
        None,
        Vec::new(),
        OpenAiRuntimeFailureStrategy::default(),
    )
}

pub fn openai_chat_completions_router_with_streaming_relay_and_failure_strategy<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    stream_relay: Arc<dyn ChatCompletionStreamRelay + Send + Sync>,
    failure_strategy: OpenAiRuntimeFailureStrategy,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays(
        catalog,
        api_key_hasher,
        None,
        Some(stream_relay),
        None,
        Vec::new(),
        failure_strategy,
    )
}

pub fn openai_chat_completions_router_with_relays<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
    stream_relay: Arc<dyn ChatCompletionStreamRelay + Send + Sync>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays(
        catalog,
        api_key_hasher,
        Some(relay),
        Some(stream_relay),
        None,
        Vec::new(),
        OpenAiRuntimeFailureStrategy::default(),
    )
}

pub fn openai_chat_completions_router_with_relays_and_failure_strategy<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
    stream_relay: Arc<dyn ChatCompletionStreamRelay + Send + Sync>,
    failure_strategy: OpenAiRuntimeFailureStrategy,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays(
        catalog,
        api_key_hasher,
        Some(relay),
        Some(stream_relay),
        None,
        Vec::new(),
        failure_strategy,
    )
}

pub fn openai_chat_completions_router_with_relays_and_usage_recorder<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
    stream_relay: Arc<dyn ChatCompletionStreamRelay + Send + Sync>,
    usage_recorder: Arc<dyn GatewayUsageRecorder + Send + Sync>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays(
        catalog,
        api_key_hasher,
        Some(relay),
        Some(stream_relay),
        Some(usage_recorder),
        Vec::new(),
        OpenAiRuntimeFailureStrategy::default(),
    )
}

pub fn openai_chat_completions_router_with_relays_and_usage_recorder_and_plugins<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
    stream_relay: Arc<dyn ChatCompletionStreamRelay + Send + Sync>,
    usage_recorder: Arc<dyn GatewayUsageRecorder + Send + Sync>,
    plugins: Vec<OpenAiInvocationPluginRef>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_relays_usage_recorder_plugins_and_failure_strategy(
        catalog,
        api_key_hasher,
        relay,
        stream_relay,
        usage_recorder,
        plugins,
        OpenAiRuntimeFailureStrategy::default(),
    )
}

pub fn openai_chat_completions_router_with_relays_usage_recorder_plugins_and_failure_strategy<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
    stream_relay: Arc<dyn ChatCompletionStreamRelay + Send + Sync>,
    usage_recorder: Arc<dyn GatewayUsageRecorder + Send + Sync>,
    plugins: Vec<OpenAiInvocationPluginRef>,
    failure_strategy: OpenAiRuntimeFailureStrategy,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays(
        catalog,
        api_key_hasher,
        Some(relay),
        Some(stream_relay),
        Some(usage_recorder),
        plugins,
        failure_strategy,
    )
}

pub fn openai_chat_completions_router_with_relays_usage_recorder_plugins_and_runtime_config<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Arc<dyn ChatCompletionRelay + Send + Sync>,
    stream_relay: Arc<dyn ChatCompletionStreamRelay + Send + Sync>,
    usage_recorder: Arc<dyn GatewayUsageRecorder + Send + Sync>,
    plugins: Vec<OpenAiInvocationPluginRef>,
    runtime_config: OpenAiRuntimeRouteConfig,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays_and_runtime_config(
        catalog,
        api_key_hasher,
        Some(relay),
        Some(stream_relay),
        Some(usage_recorder),
        plugins,
        runtime_config,
    )
}

fn openai_chat_completions_router_with_optional_relays<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Option<Arc<dyn ChatCompletionRelay + Send + Sync>>,
    stream_relay: Option<Arc<dyn ChatCompletionStreamRelay + Send + Sync>>,
    usage_recorder: Option<Arc<dyn GatewayUsageRecorder + Send + Sync>>,
    plugins: Vec<OpenAiInvocationPluginRef>,
    failure_strategy: OpenAiRuntimeFailureStrategy,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    openai_chat_completions_router_with_optional_relays_and_runtime_config(
        catalog,
        api_key_hasher,
        relay,
        stream_relay,
        usage_recorder,
        plugins,
        OpenAiRuntimeRouteConfig::new(ProviderRetryPolicy::default(), failure_strategy),
    )
}

fn openai_chat_completions_router_with_optional_relays_and_runtime_config<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Option<Arc<dyn ChatCompletionRelay + Send + Sync>>,
    stream_relay: Option<Arc<dyn ChatCompletionStreamRelay + Send + Sync>>,
    usage_recorder: Option<Arc<dyn GatewayUsageRecorder + Send + Sync>>,
    plugins: Vec<OpenAiInvocationPluginRef>,
    runtime_config: OpenAiRuntimeRouteConfig,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let usage_recording = usage_recorder.as_ref().map(|usage_recorder| {
        Arc::new(OpenAiUsageRecorder::new(
            Arc::clone(&catalog),
            Arc::clone(usage_recorder),
        ))
    });

    Router::new()
        .route("/v1/chat/completions", post(create_chat_completion::<C>))
        .with_state(OpenAiChatState {
            catalog,
            api_key_hasher,
            relay,
            stream_relay,
            usage_recorder,
            usage_recording,
            plugins: with_builtin_invocation_plugins(plugins),
            failure_strategy: runtime_config.failure_strategy,
            default_retry_policy: runtime_config.default_retry_policy,
            region_settings_store: runtime_config.region_settings_store.clone(),
            billing_subject_resolver: runtime_config.billing_subject_resolver.clone(),
            team_service_credit_store: runtime_config.team_service_credit_store.clone(),
            auth_token_authenticator: None,
            bearer_classifier: default_open_api_bearer_classifier(),
        })
}

/// Like [`openai_chat_completions_router_with_optional_relays_and_runtime_config`],
/// plus the auth extensions for the flexible bearer channel: an optional
/// auth-token authenticator (non-`sk-`/`sp-` credentials) and an overridable
/// bearer classifier.
pub fn openai_chat_completions_router_with_auth_extensions<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
    relay: Option<Arc<dyn ChatCompletionRelay + Send + Sync>>,
    stream_relay: Option<Arc<dyn ChatCompletionStreamRelay + Send + Sync>>,
    usage_recorder: Option<Arc<dyn GatewayUsageRecorder + Send + Sync>>,
    plugins: Vec<OpenAiInvocationPluginRef>,
    runtime_config: OpenAiRuntimeRouteConfig,
    auth_token_authenticator: Option<Arc<dyn OpenAiAuthTokenAuthenticator + Send + Sync>>,
    bearer_classifier: DynOpenApiBearerCredentialClassifier,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let usage_recording = usage_recorder.as_ref().map(|usage_recorder| {
        Arc::new(OpenAiUsageRecorder::new(
            Arc::clone(&catalog),
            Arc::clone(usage_recorder),
        ))
    });

    Router::new()
        .route("/v1/chat/completions", post(create_chat_completion::<C>))
        .with_state(
            OpenAiChatState {
                catalog,
                api_key_hasher,
                relay,
                stream_relay,
                usage_recorder,
                usage_recording,
                plugins: with_builtin_invocation_plugins(plugins),
                failure_strategy: runtime_config.failure_strategy,
                default_retry_policy: runtime_config.default_retry_policy,
                region_settings_store: runtime_config.region_settings_store.clone(),
                auth_token_authenticator: None,
                bearer_classifier: default_open_api_bearer_classifier(),
                billing_subject_resolver: runtime_config.billing_subject_resolver.clone(),
                team_service_credit_store: runtime_config.team_service_credit_store.clone(),
            }
            .with_auth_extensions(auth_token_authenticator, bearer_classifier),
        )
}

async fn create_chat_completion<C>(
    State(state): State<OpenAiChatState<C>>,
    headers: HeaderMap,
    uri: Uri,
    body: Bytes,
) -> Response
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let request = match parse_request(&body) {
        Ok(request) => request,
        Err(message) => {
            return openai_error(
                StatusCode::BAD_REQUEST,
                "invalid_request",
                "invalid_request_error",
                message,
            );
        }
    };
    let identity = match ApiKeyIdentity::from_headers_and_uri(&headers, &uri) {
        Ok(identity) => identity,
        Err(error) => {
            return openai_error(
                StatusCode::BAD_REQUEST,
                "invalid_request",
                "invalid_request_error",
                error,
            );
        }
    };
    let Some(credential_secret) = identity.credential_secret() else {
        return openai_error(
            StatusCode::UNAUTHORIZED,
            "invalid_api_key",
            "invalid_request_error",
            "missing api key credential",
        );
    };
    // Flexible bearer channel: API-key prefixed credentials (`sk-`/`sp-`)
    // authenticate through the gateway API key store; any other bearer value
    // is treated as an SDKWork auth token.
    let requested_group = headers
        .get(crate::domain::ACCOUNT_GROUP_ROUTING_HEADER)
        .and_then(|value| value.to_str().ok());
    let mut session_usage_attribution = None;
    let context = match state.bearer_classifier.classify(credential_secret) {
        OpenApiCredentialKind::ApiKey => match authenticate_api_key(
            state.catalog.as_ref(),
            state.api_key_hasher.as_ref(),
            &identity,
        ) {
            Ok(context) => apply_api_key_account_group_override(
                state.catalog.as_ref(),
                context,
                requested_group,
            ),
            Err(response) => return *response,
        },
        OpenApiCredentialKind::AuthToken => {
            let Some(authenticator) = state.auth_token_authenticator.as_deref() else {
                return openai_error(
                    StatusCode::UNAUTHORIZED,
                    "invalid_auth_token",
                    "invalid_request_error",
                    "auth token authentication is not configured",
                );
            };
            let access_token = headers
                .get("Access-Token")
                .and_then(|value| value.to_str().ok())
                .map(|value| value.trim())
                .filter(|value| !value.is_empty());
            let identity = match authenticator
                .authenticate(credential_secret, access_token)
                .await
            {
                Ok(identity) => identity,
                Err(response) => return *response,
            };
            session_usage_attribution = Some(identity.usage_attribution.clone());
            match authenticated_context_from_auth_token_identity_with_routing(
                state.catalog.as_ref(),
                identity,
                Some(RoutingCapability::Chat),
                Some(request.model.as_str()),
                requested_group,
            ) {
                Ok(context) => context,
                Err(response) => return *response,
            }
        }
    };
    let billing_resolution = match resolve_billing_subject_without_credit_gate(
        state.billing_subject_resolver.as_ref(),
        &context,
    )
    .await
    {
        Ok(resolved) => resolved,
        Err(response) => return *response,
    };
    let mut invocation_context = OpenAiInvocationContext::new(
        OpenAiInvocationEndpoint::ChatCompletions,
        context.clone(),
        request.model.clone(),
        request.stream,
        request.request_body.clone(),
        &headers,
        &uri,
    )
    .with_billing(billing_resolution)
    .with_session_usage_attribution(session_usage_attribution);
    if let Err(error) = notify_before_route_selection(&state.plugins, &invocation_context).await {
        record_request_trace(
            state.usage_recorder.as_ref(),
            build_request_trace_command(
                &invocation_context,
                None,
                Some(error.status_code.as_u16()),
                None,
                Some(error.code.to_owned()),
                Some(error.error_type.to_owned()),
                Some(error.message.clone()),
            ),
        )
        .await;
        notify_error(&state.plugins, &invocation_context, None, &error).await;
        return error.into_openai_response();
    }
    let tenant_region_code = match state.region_settings_store.as_ref() {
        Some(store) => store
            .get_runtime_region_settings(GetRuntimeRegionSettingsQuery {
                subject: RuntimeRegionSettingsSubject {
                    tenant_id: context.tenant_id,
                    organization_id: context.organization_id,
                    operator_id: 0,
                    operator_type: 0,
                },
            })
            .await
            .ok()
            .map(|settings| settings.current_region_code),
        None => None,
    };
    let mut route_plan = match resolve_openai_upstream_route_plan(
        state.catalog.as_ref(),
        &context,
        &request.model,
        &["chat"],
        "chat",
        RoutingCapability::Chat,
        BillingMeter::LlmInputToken,
        tenant_region_code.as_deref(),
    ) {
        Ok(route_plan) => route_plan,
        Err(response) => {
            let http_status = response.status().as_u16();
            let route_reason = response
                .headers()
                .get("x-sdkwork-route-reason")
                .and_then(|value| value.to_str().ok())
                .unwrap_or("")
                .to_owned();
            let route_stage = response
                .headers()
                .get("x-sdkwork-route-stage")
                .and_then(|value| value.to_str().ok())
                .unwrap_or("")
                .to_owned();
            crate::application::log_openai_chat_route_selection_failed(
                &invocation_context.request_id,
                invocation_context.trace_id.as_deref(),
                context.api_key_id,
                context.tenant_id,
                context.organization_id,
                context.group_id,
                &context.group_code,
                &request.model,
                http_status,
                &route_stage,
                &route_reason,
            );
            record_request_trace(
                state.usage_recorder.as_ref(),
                build_request_trace_command(
                    &invocation_context,
                    None,
                    Some(http_status),
                    None,
                    Some("route_selection_failed".to_owned()),
                    Some(if http_status >= 500 {
                        "server_error".to_owned()
                    } else {
                        "invalid_request_error".to_owned()
                    }),
                    Some(format!(
                        "upstream route selection failed for model: {}",
                        request.model
                    )),
                ),
            )
            .await;
            return *response;
        }
    };
    let mut route = match route_plan.first_route() {
        Some(route) => route,
        None => {
            return openai_error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "route_plan_empty",
                "internal_error",
                "resolved route plan contains no routes",
            );
        }
    };
    let route_billing_enabled = route_plan.routes.iter().any(|route| route.billing_enabled);
    if let Err(response) = apply_team_service_credit_for_route(
        state.team_service_credit_store.as_ref(),
        &context,
        &mut invocation_context.billing,
        route_billing_enabled,
    )
    .await
    {
        let http_status = response.status().as_u16();
        record_request_trace(
            state.usage_recorder.as_ref(),
            build_request_trace_command(
                &invocation_context,
                Some(&route),
                Some(http_status),
                None,
                Some("team_credits_denied".to_owned()),
                Some("permission_error".to_owned()),
                Some("organization team billing admission denied".to_owned()),
            ),
        )
        .await;
        return *response;
    }
    if let Err(error) =
        notify_after_route_selection(&state.plugins, &invocation_context, &mut route).await
    {
        record_request_trace(
            state.usage_recorder.as_ref(),
            build_request_trace_command(
                &invocation_context,
                Some(&route),
                Some(error.status_code.as_u16()),
                None,
                Some(error.code.to_owned()),
                Some(error.error_type.to_owned()),
                Some(error.message.clone()),
            ),
        )
        .await;
        notify_error(&state.plugins, &invocation_context, Some(&route), &error).await;
        return error.into_openai_response();
    }
    if let Some(first_route) = route_plan.routes.first_mut() {
        *first_route = route.clone();
    }

    if request.stream {
        let Some(stream_relay) = state.stream_relay.as_ref() else {
            // A missing relay is a deployment/configuration fault, not an
            // unimplemented endpoint: answer 503 (retryable, mapped to the
            // platform `50301` problem) instead of 501, which the framework
            // collapses into a generic `50001` and hides the real cause.
            tracing::error!(
                request_id = %invocation_context.request_id,
                "streaming provider relay is not configured for /v1/chat/completions; deploy the metered invocation pipeline or configure a streaming relay"
            );
            record_request_trace(
                state.usage_recorder.as_ref(),
                build_request_trace_command(
                    &invocation_context,
                    Some(&route),
                    Some(StatusCode::SERVICE_UNAVAILABLE.as_u16()),
                    None,
                    Some("streaming_relay_not_configured".to_owned()),
                    Some("server_error".to_owned()),
                    Some(
                        "streaming provider relay is not configured for /v1/chat/completions"
                            .to_owned(),
                    ),
                ),
            )
            .await;
            return openai_error(
                StatusCode::SERVICE_UNAVAILABLE,
                "streaming_relay_not_configured",
                "server_error",
                "streaming provider relay is not configured for /v1/chat/completions",
            );
        };
        return match relay_chat_completion_stream(
            stream_relay.as_ref(),
            state.catalog.as_ref(),
            OpenAiRelayExecution {
                usage_recorder: state.usage_recorder.clone(),
                usage_recording: state.usage_recording.clone(),
                plugins: &state.plugins,
                invocation_context: &invocation_context,
                context,
                route_plan,
                request,
                failure_strategy: state.failure_strategy,
                default_retry_policy: &state.default_retry_policy,
            },
        )
        .await
        {
            Ok(response) => response,
            Err(response) => response,
        };
    }

    let Some(relay) = state.relay.as_ref() else {
        // Same contract as the streaming branch above: a missing relay is a
        // deployment fault (503), never a "not implemented" endpoint (501).
        tracing::error!(
            request_id = %invocation_context.request_id,
            "provider relay is not configured for /v1/chat/completions; deploy the metered invocation pipeline or configure a provider relay"
        );
        record_request_trace(
            state.usage_recorder.as_ref(),
            build_request_trace_command(
                &invocation_context,
                Some(&route),
                Some(StatusCode::SERVICE_UNAVAILABLE.as_u16()),
                None,
                Some("provider_relay_not_configured".to_owned()),
                Some("server_error".to_owned()),
                Some("provider relay is not configured for /v1/chat/completions".to_owned()),
            ),
        )
        .await;
        return openai_error(
            StatusCode::SERVICE_UNAVAILABLE,
            "provider_relay_not_configured",
            "server_error",
            "provider relay is not configured for /v1/chat/completions",
        );
    };

    match relay_chat_completion(
        relay.as_ref(),
        OpenAiRelayExecution {
            usage_recorder: state.usage_recorder.clone(),
            usage_recording: state.usage_recording.clone(),
            plugins: &state.plugins,
            invocation_context: &invocation_context,
            context,
            route_plan,
            request,
            failure_strategy: state.failure_strategy,
            default_retry_policy: &state.default_retry_policy,
        },
    )
    .await
    {
        Ok(response) => response,
        Err(response) => response,
    }
}

fn parse_request(body: &[u8]) -> Result<ParsedOpenAiChatCompletionRequest, String> {
    let request_body: Value =
        serde_json::from_slice(body).map_err(|error| format!("invalid request body: {error}"))?;
    if request_body
        .get("model")
        .and_then(Value::as_str)
        .map(str::trim)
        .is_none_or(str::is_empty)
    {
        return Err("model is required".to_owned());
    }
    let request: OpenAiChatCompletionRequest = serde_json::from_value(request_body.clone())
        .map_err(|error| format!("invalid request body: {error}"))?;
    if request.model.trim().is_empty() {
        return Err("model is required".to_owned());
    }
    if request.messages.is_empty() {
        return Err("messages is required".to_owned());
    }
    let stream = request.stream.unwrap_or(false);
    let request_body = if stream {
        require_stream_usage(request_body).map_err(|error| error.to_string())?
    } else {
        request_body
    };
    Ok(ParsedOpenAiChatCompletionRequest {
        model: request.model,
        stream,
        request_body,
    })
}

async fn relay_chat_completion_stream<C>(
    relay: &(dyn ChatCompletionStreamRelay + Send + Sync),
    catalog: &C,
    execution: OpenAiRelayExecution<'_, C, ParsedOpenAiChatCompletionRequest>,
) -> Result<Response, Response>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let OpenAiRelayExecution {
        usage_recorder,
        usage_recording,
        plugins,
        invocation_context,
        context,
        route_plan,
        request,
        failure_strategy,
        default_retry_policy,
    } = execution;
    let requested_model = request.model;
    let request_body = request.request_body;
    let mut last_error = None;
    let route_count = route_plan.routes.len();
    let relay_failure_strategy = failure_strategy;
    for (index, mut route) in route_plan.routes.into_iter().enumerate() {
        let is_last_route = index + 1 == route_count;
        if let Err(error) = notify_before_relay(plugins, invocation_context, &mut route).await {
            notify_error(plugins, invocation_context, Some(&route), &error).await;
            return Err(error.into_openai_response());
        }
        match relay_chat_completion_stream_route(
            relay,
            catalog,
            OpenAiRouteRelayExecution {
                usage_recorder: usage_recorder.clone(),
                usage_recording: usage_recording.as_ref(),
                plugins,
                invocation_context,
                context: &context,
                route: &route,
                requested_model: &requested_model,
                request_body: request_body.clone(),
                failure_strategy: relay_failure_strategy,
                route_count,
                default_retry_policy,
            },
        )
        .await
        {
            Ok(response) => return Ok(response),
            Err(RouteRelayFailure::Retryable(response))
                if failure_strategy.should_try_next_route(is_last_route) =>
            {
                last_error = Some(response);
                continue;
            }
            Err(RouteRelayFailure::Retryable(response))
            | Err(RouteRelayFailure::Terminal(response)) => return Err(response),
        }
    }
    Err(last_error.unwrap_or_else(|| {
        openai_error(
            StatusCode::BAD_GATEWAY,
            "provider_stream_relay_failed",
            "server_error",
            "streaming provider relay failed for all configured route candidates",
        )
    }))
}

async fn relay_chat_completion_stream_route<C>(
    relay: &(dyn ChatCompletionStreamRelay + Send + Sync),
    catalog: &C,
    execution: OpenAiRouteRelayExecution<'_, C>,
) -> Result<Response, RouteRelayFailure>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let OpenAiRouteRelayExecution {
        usage_recorder,
        usage_recording,
        plugins,
        invocation_context,
        context,
        route,
        requested_model,
        request_body,
        failure_strategy,
        route_count,
        default_retry_policy,
    } = execution;
    let provider_retry_policy =
        provider_relay_attempt_retry_policy(route, failure_strategy, route_count);
    // Preflight pricing before the stream is dispatched: the quotes loaded
    // here are the only prices the streaming usage recorder may use. A
    // pricing failure terminates the request before any upstream tokens are
    // consumed instead of streaming traffic that cannot be billed.
    let prebuilt_usage = match usage_recording {
        Some(usage_recording) => {
            match usage_recording.prepare_usage_command_builder(invocation_context, route, true) {
                Ok(builder) => Some(builder),
                Err(error) => {
                    let message = format!("pricing preflight failed before relay: {error}");
                    record_request_trace(
                        usage_recorder.as_ref(),
                        build_request_trace_command(
                            invocation_context,
                            Some(route),
                            None,
                            None,
                            None,
                            Some("server_error".to_owned()),
                            Some(message.clone()),
                        ),
                    )
                    .await;
                    let error = OpenAiInvocationPluginError::new(
                        StatusCode::SERVICE_UNAVAILABLE,
                        "pricing_unavailable",
                        "server_error",
                        message,
                    );
                    notify_error(plugins, invocation_context, Some(route), &error).await;
                    return Err(RouteRelayFailure::Terminal(error.into_openai_response()));
                }
            }
        }
        None => None,
    };
    let started_at = Instant::now();
    let response = match relay
        .create_chat_completion_stream(ChatCompletionRelayRequest {
            api_key_id: context.api_key_id,
            tenant_id: context.tenant_id,
            organization_id: context.organization_id,
            user_id: context.user_id,
            group_id: route.group_id,
            group_code: route.group_code.clone(),
            pricing_plan_code: route.pricing_plan_code.clone(),
            model: requested_model.to_owned(),
            supplier_code: route.supplier_code.clone(),
            provider_account_id: route.account_id,
            provider_region_code: route.region_code.clone(),
            provider_model: route.provider_model.clone(),
            provider_base_url: route.provider_base_url.clone(),
            provider_secret_ref: route.provider_secret_ref.clone(),
            provider_auth_profile: route.provider_auth_profile.clone(),
            provider_timeout_ms: route.provider_timeout_ms,
            provider_retry_policy,
            request_body,
        })
        .await
    {
        Ok(response) => response,
        Err(error) => {
            let fault = OpenAiInvocationFault::relay_transport(error.to_string())
                .with_latency_ms(elapsed_millis(started_at));
            record_request_trace(
                usage_recorder.as_ref(),
                build_request_trace_command(
                    invocation_context,
                    Some(route),
                    Some(502),
                    fault.latency_ms,
                    Some(fault.error_code.clone()),
                    Some("server_error".to_owned()),
                    Some(fault.message.clone()),
                ),
            )
            .await;
            let plugin_error = OpenAiInvocationPluginError::new(
                StatusCode::BAD_GATEWAY,
                "provider_stream_relay_failed",
                "server_error",
                fault.message.clone(),
            );
            notify_route_fault(plugins, invocation_context, route, &fault).await;
            notify_error(plugins, invocation_context, Some(route), &plugin_error).await;
            return Err(RouteRelayFailure::Retryable(
                plugin_error.into_openai_response(),
            ));
        }
    };

    let status = match StatusCode::from_u16(response.status_code) {
        Ok(status) => status,
        Err(_) => {
            let fault = OpenAiInvocationFault::relay_invalid_status(
                "provider relay returned an invalid HTTP status",
            )
            .with_latency_ms(elapsed_millis(started_at));
            record_request_trace(
                usage_recorder.as_ref(),
                build_request_trace_command(
                    invocation_context,
                    Some(route),
                    Some(502),
                    fault.latency_ms,
                    Some(fault.error_code.clone()),
                    Some("server_error".to_owned()),
                    Some(fault.message.clone()),
                ),
            )
            .await;
            notify_route_fault(plugins, invocation_context, route, &fault).await;
            return Err(RouteRelayFailure::Retryable(openai_error(
                StatusCode::BAD_GATEWAY,
                "provider_relay_invalid_status",
                "server_error",
                "provider relay returned an invalid HTTP status",
            )));
        }
    };
    let mut builder = Response::builder().status(status);
    let content_type = response
        .content_type
        .unwrap_or_else(|| "text/event-stream".to_owned());
    let relay_outcome =
        OpenAiInvocationRelayOutcome::stream(response.status_code, Some(content_type.clone()))
            .with_latency_ms(elapsed_millis(started_at));
    if !status.is_success() {
        let retryable =
            route_http_status_is_retryable(route, default_retry_policy, response.status_code);
        // Prefer the vendor's own rejection message. A bare
        // "provider stream relay returned HTTP 400" describes a transport fact
        // and sends every investigation at the wrong layer; the JSON error body
        // names the field the vendor actually refused.
        let provider_error_body = response
            .error_body_bytes
            .as_deref()
            .and_then(|bytes| serde_json::from_slice::<serde_json::Value>(bytes).ok())
            .unwrap_or(serde_json::Value::Null);
        let fallback_reason = format!(
            "provider stream relay returned HTTP {}",
            response.status_code
        );
        let error_code = provider_error_code_from_body(&provider_error_body, &fallback_reason);
        let error_type = provider_error_type_from_body(&provider_error_body, response.status_code);
        let error_message =
            provider_error_message_from_body(&provider_error_body, &fallback_reason);
        let fault = OpenAiInvocationFault::relay_http_status(
            response.status_code,
            retryable,
            error_message.clone(),
        )
        .with_latency_ms(elapsed_millis(started_at));
        record_request_trace(
            usage_recorder.as_ref(),
            build_request_trace_command(
                invocation_context,
                Some(route),
                Some(response.status_code),
                fault.latency_ms,
                Some(error_code),
                Some(error_type),
                Some(error_message),
            ),
        )
        .await;
        notify_route_fault(plugins, invocation_context, route, &fault).await;
        notify_after_relay_observers(plugins, invocation_context, route, &relay_outcome).await;
        builder = builder.header(CONTENT_TYPE, content_type);
        let response = builder.body(response.body).map_err(|_| {
            RouteRelayFailure::Terminal(openai_error(
                StatusCode::BAD_GATEWAY,
                "provider_stream_relay_failed",
                "server_error",
                "provider stream relay returned an invalid response",
            ))
        })?;
        return if retryable {
            Err(RouteRelayFailure::Retryable(response))
        } else {
            Err(RouteRelayFailure::Terminal(response))
        };
    }
    if let Some(usage_recording) = usage_recording.as_ref() {
        if let Err(fault) = usage_recording
            .record_after_success(invocation_context, &relay_outcome, prebuilt_usage.clone())
            .await
        {
            record_request_trace(
                usage_recorder.as_ref(),
                build_request_trace_command(
                    invocation_context,
                    Some(route),
                    Some(502),
                    fault.latency_ms.or(relay_outcome.latency_ms),
                    Some(fault.error_code.clone()),
                    Some("server_error".to_owned()),
                    Some(fault.message.clone()),
                ),
            )
            .await;
            notify_route_fault(plugins, invocation_context, route, &fault).await;
            let error = OpenAiInvocationPluginError::new(
                StatusCode::BAD_GATEWAY,
                "provider_usage_record_failed",
                "server_error",
                fault.message,
            );
            notify_error(plugins, invocation_context, Some(route), &error).await;
            return Err(RouteRelayFailure::Terminal(error.into_openai_response()));
        }
    }
    builder = builder.header(CONTENT_TYPE, content_type);
    let body = match usage_recorder {
        Some(usage_recorder) if status.is_success() => {
            let command_builder = match prebuilt_usage {
                Some(builder) => builder
                    .with_http_status(response.status_code)
                    .with_latency_ms(relay_outcome.latency_ms),
                None => build_usage_record_command_builder(
                    catalog,
                    invocation_context,
                    context,
                    route,
                    response.status_code,
                    true,
                    chat_usage_billing_profile(),
                )
                .map_err(|error| {
                    RouteRelayFailure::Terminal(openai_error(
                        StatusCode::BAD_GATEWAY,
                        "provider_usage_record_failed",
                        "server_error",
                        error,
                    ))
                })?
                .with_latency_ms(relay_outcome.latency_ms),
            };
            Body::new(StreamingUsageRecordingBody::new(
                restore_relayed_streaming_model(response.body, requested_model),
                usage_recorder,
                command_builder,
                plugins.to_vec(),
                invocation_context.clone(),
                route.clone(),
                relay_outcome,
                chat_usage_from_stream_event,
                OpenAiInvocationEndpoint::ChatCompletions,
            ))
        }
        _ => {
            notify_route_success(plugins, invocation_context, route, &relay_outcome).await;
            notify_after_relay_observers(plugins, invocation_context, route, &relay_outcome).await;
            response.body
        }
    };
    builder.body(body).map_err(|_| {
        RouteRelayFailure::Terminal(openai_error(
            StatusCode::BAD_GATEWAY,
            "provider_stream_relay_failed",
            "server_error",
            "provider stream relay returned an invalid response",
        ))
    })
}

async fn relay_chat_completion<C>(
    relay: &(dyn ChatCompletionRelay + Send + Sync),
    execution: OpenAiRelayExecution<'_, C, ParsedOpenAiChatCompletionRequest>,
) -> Result<Response, Response>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let OpenAiRelayExecution {
        usage_recorder,
        usage_recording,
        plugins,
        invocation_context,
        context,
        route_plan,
        request,
        failure_strategy,
        default_retry_policy,
    } = execution;
    let requested_model = request.model;
    let request_body = request.request_body;
    let mut last_error = None;
    let route_count = route_plan.routes.len();
    let relay_failure_strategy = failure_strategy;
    for (index, mut route) in route_plan.routes.into_iter().enumerate() {
        let is_last_route = index + 1 == route_count;
        if let Err(error) = notify_before_relay(plugins, invocation_context, &mut route).await {
            notify_error(plugins, invocation_context, Some(&route), &error).await;
            return Err(error.into_openai_response());
        }
        match relay_chat_completion_route(
            relay,
            OpenAiRouteRelayExecution {
                usage_recorder: usage_recorder.clone(),
                usage_recording: usage_recording.as_ref(),
                plugins,
                invocation_context,
                context: &context,
                route: &route,
                requested_model: &requested_model,
                request_body: request_body.clone(),
                failure_strategy: relay_failure_strategy,
                route_count,
                default_retry_policy,
            },
        )
        .await
        {
            Ok(response) => return Ok(response),
            Err(RouteRelayFailure::Retryable(response))
                if failure_strategy.should_try_next_route(is_last_route) =>
            {
                last_error = Some(response);
                continue;
            }
            Err(RouteRelayFailure::Retryable(response))
            | Err(RouteRelayFailure::Terminal(response)) => {
                return Err(response);
            }
        }
    }
    Err(last_error.unwrap_or_else(|| {
        openai_error(
            StatusCode::BAD_GATEWAY,
            "provider_relay_failed",
            "server_error",
            "provider relay failed for all configured route candidates",
        )
    }))
}

enum RouteRelayFailure {
    Retryable(Response),
    Terminal(Response),
}

fn elapsed_millis(started_at: Instant) -> i64 {
    started_at.elapsed().as_millis().clamp(1, i64::MAX as u128) as i64
}

async fn relay_chat_completion_route<C>(
    relay: &(dyn ChatCompletionRelay + Send + Sync),
    execution: OpenAiRouteRelayExecution<'_, C>,
) -> Result<Response, RouteRelayFailure>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let OpenAiRouteRelayExecution {
        usage_recorder,
        usage_recording,
        plugins,
        invocation_context,
        context,
        route,
        requested_model,
        request_body,
        failure_strategy,
        route_count,
        default_retry_policy,
    } = execution;
    let provider_retry_policy =
        provider_relay_attempt_retry_policy(route, failure_strategy, route_count);
    // Preflight pricing: resolve and validate every quote for this route once,
    // before any upstream tokens can be consumed. A pricing failure must
    // terminate the request immediately instead of relaying traffic that
    // cannot be billed; the usage recording phase below only reads the
    // preloaded builder and never re-resolves prices.
    let prebuilt_usage = match usage_recording {
        Some(usage_recording) => {
            match usage_recording.prepare_usage_command_builder(invocation_context, route, false) {
                Ok(builder) => Some(builder),
                Err(error) => {
                    let message = format!("pricing preflight failed before relay: {error}");
                    record_request_trace(
                        usage_recorder.as_ref(),
                        build_request_trace_command(
                            invocation_context,
                            Some(route),
                            None,
                            None,
                            None,
                            Some("server_error".to_owned()),
                            Some(message.clone()),
                        ),
                    )
                    .await;
                    let error = OpenAiInvocationPluginError::new(
                        StatusCode::SERVICE_UNAVAILABLE,
                        "pricing_unavailable",
                        "server_error",
                        message,
                    );
                    notify_error(plugins, invocation_context, Some(route), &error).await;
                    return Err(RouteRelayFailure::Terminal(error.into_openai_response()));
                }
            }
        }
        None => None,
    };
    let started_at = Instant::now();
    let response = match relay
        .create_chat_completion(ChatCompletionRelayRequest {
            api_key_id: context.api_key_id,
            tenant_id: context.tenant_id,
            organization_id: context.organization_id,
            user_id: context.user_id,
            group_id: route.group_id,
            group_code: route.group_code.clone(),
            pricing_plan_code: route.pricing_plan_code.clone(),
            model: requested_model.to_owned(),
            supplier_code: route.supplier_code.clone(),
            provider_account_id: route.account_id,
            provider_region_code: route.region_code.clone(),
            provider_model: route.provider_model.clone(),
            provider_base_url: route.provider_base_url.clone(),
            provider_secret_ref: route.provider_secret_ref.clone(),
            provider_auth_profile: route.provider_auth_profile.clone(),
            provider_timeout_ms: route.provider_timeout_ms,
            provider_retry_policy,
            request_body,
        })
        .await
    {
        Ok(response) => response,
        Err(error) => {
            let fault = OpenAiInvocationFault::relay_transport(error.to_string())
                .with_latency_ms(elapsed_millis(started_at));
            record_request_trace(
                usage_recorder.as_ref(),
                build_request_trace_command(
                    invocation_context,
                    Some(route),
                    Some(502),
                    fault.latency_ms,
                    Some(fault.error_code.clone()),
                    Some("server_error".to_owned()),
                    Some(fault.message.clone()),
                ),
            )
            .await;
            let plugin_error = OpenAiInvocationPluginError::new(
                StatusCode::BAD_GATEWAY,
                "provider_relay_failed",
                "server_error",
                fault.message.clone(),
            );
            notify_route_fault(plugins, invocation_context, route, &fault).await;
            notify_error(plugins, invocation_context, Some(route), &plugin_error).await;
            return Err(RouteRelayFailure::Retryable(
                plugin_error.into_openai_response(),
            ));
        }
    };

    let status = match StatusCode::from_u16(response.status_code) {
        Ok(status) => status,
        Err(_) => {
            let fault = OpenAiInvocationFault::relay_invalid_status(
                "provider relay returned an invalid HTTP status",
            )
            .with_latency_ms(elapsed_millis(started_at));
            record_request_trace(
                usage_recorder.as_ref(),
                build_request_trace_command(
                    invocation_context,
                    Some(route),
                    Some(502),
                    fault.latency_ms,
                    Some(fault.error_code.clone()),
                    Some("server_error".to_owned()),
                    Some(fault.message.clone()),
                ),
            )
            .await;
            notify_route_fault(plugins, invocation_context, route, &fault).await;
            return Err(RouteRelayFailure::Retryable(openai_error(
                StatusCode::BAD_GATEWAY,
                "provider_relay_invalid_status",
                "server_error",
                "provider relay returned an invalid HTTP status",
            )));
        }
    };
    let relay_outcome =
        OpenAiInvocationRelayOutcome::json(response.status_code, response.body.clone())
            .with_latency_ms(elapsed_millis(started_at));
    if !status.is_success() {
        let retryable =
            route_http_status_is_retryable(route, default_retry_policy, response.status_code);
        let fault = OpenAiInvocationFault::relay_http_status(
            response.status_code,
            retryable,
            format!("provider relay returned HTTP {}", response.status_code),
        )
        .with_latency_ms(elapsed_millis(started_at));
        record_request_trace(
            usage_recorder.as_ref(),
            build_request_trace_command(
                invocation_context,
                Some(route),
                Some(response.status_code),
                fault.latency_ms,
                Some(provider_error_code_from_body(
                    &response.body,
                    &fault.error_code,
                )),
                Some(provider_error_type_from_body(
                    &response.body,
                    response.status_code,
                )),
                Some(provider_error_message_from_body(
                    &response.body,
                    &fault.message,
                )),
            ),
        )
        .await;
        notify_route_fault(plugins, invocation_context, route, &fault).await;
        notify_after_relay_observers(plugins, invocation_context, route, &relay_outcome).await;
        let response = guarded_openai_relay_response(
            status,
            restore_relayed_model(response.body, requested_model),
            response.body_bytes,
            response.content_type,
            response.headers,
            response.memory_guard,
        );
        return if retryable {
            Err(RouteRelayFailure::Retryable(response))
        } else {
            Err(RouteRelayFailure::Terminal(response))
        };
    }
    if let Some(usage_recording) = usage_recording {
        if let Err(fault) = usage_recording
            .record_after_success(invocation_context, &relay_outcome, prebuilt_usage)
            .await
        {
            record_request_trace(
                usage_recorder.as_ref(),
                build_request_trace_command(
                    invocation_context,
                    Some(route),
                    Some(502),
                    fault.latency_ms.or(relay_outcome.latency_ms),
                    Some(fault.error_code.clone()),
                    Some("server_error".to_owned()),
                    Some(fault.message.clone()),
                ),
            )
            .await;
            notify_route_fault(plugins, invocation_context, route, &fault).await;
            let error = provider_usage_plugin_error_from_fault(fault);
            notify_error(plugins, invocation_context, Some(route), &error).await;
            return Err(RouteRelayFailure::Terminal(error.into_openai_response()));
        }
    }
    notify_route_success(plugins, invocation_context, route, &relay_outcome).await;
    notify_after_relay_observers(plugins, invocation_context, route, &relay_outcome).await;
    Ok(guarded_openai_relay_response(
        status,
        restore_relayed_model(response.body, requested_model),
        response.body_bytes,
        response.content_type,
        response.headers,
        response.memory_guard,
    ))
}

/// Function that pulls the terminal token usage out of one parsed SSE event
/// payload. Chat completion chunks and Responses API events differ in shape,
/// so the recording body is parameterized over the extractor.
pub(crate) type StreamUsageExtractor =
    fn(&Value) -> crate::domain::DomainResult<Option<OpenAiTokenUsage>>;

pub(crate) struct StreamingUsageRecordingBody {
    inner: Body,
    usage_recorder: Option<Arc<dyn GatewayUsageRecorder + Send + Sync>>,
    command_builder: Option<GatewayUsageRecordCommandBuilder>,
    plugins: Vec<OpenAiInvocationPluginRef>,
    invocation_context: OpenAiInvocationContext,
    route: ResolvedOpenAiUpstreamRoute,
    relay_outcome: OpenAiInvocationRelayOutcome,
    usage_extractor: StreamUsageExtractor,
    endpoint: OpenAiInvocationEndpoint,
    event_buffer: Vec<u8>,
    /// Set while the remainder of an oversized SSE event is being drained. The
    /// event's bytes are forwarded untouched; only usage parsing pauses until the
    /// next event boundary.
    skipping_event: bool,
    usage: Option<OpenAiTokenUsage>,
    recording: Option<GatewayUsageRecordFuture<'static>>,
    recording_is_trace_only: bool,
    completion_notification: Option<Pin<Box<dyn Future<Output = ()> + Send>>>,
    fault_notification: Option<Pin<Box<dyn Future<Output = ()> + Send>>>,
    terminal_error: Option<String>,
    trace_recorded: bool,
}

impl StreamingUsageRecordingBody {
    pub(crate) fn new(
        inner: Body,
        usage_recorder: Arc<dyn GatewayUsageRecorder + Send + Sync>,
        command_builder: GatewayUsageRecordCommandBuilder,
        plugins: Vec<OpenAiInvocationPluginRef>,
        invocation_context: OpenAiInvocationContext,
        route: ResolvedOpenAiUpstreamRoute,
        relay_outcome: OpenAiInvocationRelayOutcome,
        usage_extractor: StreamUsageExtractor,
        endpoint: OpenAiInvocationEndpoint,
    ) -> Self {
        Self {
            inner,
            usage_recorder: Some(usage_recorder),
            command_builder: Some(command_builder),
            plugins,
            invocation_context,
            route,
            relay_outcome,
            usage_extractor,
            endpoint,
            event_buffer: Vec::new(),
            skipping_event: false,
            usage: None,
            recording: None,
            recording_is_trace_only: false,
            completion_notification: None,
            fault_notification: None,
            terminal_error: None,
            trace_recorded: false,
        }
    }

    fn observe_chunk(&mut self, chunk: &Bytes) {
        if self.terminal_error.is_some() {
            return;
        }
        if self.skipping_event {
            // Drain the oversized event without retaining it, and resume usage
            // parsing at the next event boundary. The bytes themselves are
            // forwarded by the body wrapper regardless of this observer.
            if let Some(tail) = Self::advance_oversized_event(chunk.as_ref()) {
                self.skipping_event = false;
                if !tail.is_empty() {
                    let tail = Bytes::copy_from_slice(tail);
                    self.observe_chunk(&tail);
                }
            }
            return;
        }
        let maximum_probe_bytes =
            MAX_STREAM_USAGE_EVENT_BUFFER_BYTES + MAX_SSE_EVENT_DELIMITER_BYTES;
        let mut remaining = chunk.as_ref();
        while !remaining.is_empty() {
            let available = maximum_probe_bytes.saturating_sub(self.event_buffer.len());
            if available == 0 {
                self.skip_oversized_event();
                return;
            }
            let take = available.min(remaining.len());
            self.event_buffer.extend_from_slice(&remaining[..take]);
            remaining = &remaining[take..];
            self.observe_buffered_events();
            if self.terminal_error.is_some() {
                return;
            }
            if self.event_buffer.len() > MAX_STREAM_USAGE_EVENT_BUFFER_BYTES {
                self.skip_oversized_event();
                return;
            }
        }
    }

    fn observe_buffered_events(&mut self) {
        let mut consumed = 0;
        while let Some((boundary, boundary_len)) =
            next_sse_event_boundary(&self.event_buffer[consumed..])
        {
            if boundary > MAX_STREAM_USAGE_EVENT_BUFFER_BYTES {
                self.skip_oversized_event();
                return;
            }
            let event_end = consumed + boundary;
            let event = self.event_buffer[consumed..event_end].to_vec();
            consumed = event_end + boundary_len;
            self.observe_event(&event);
            if self.terminal_error.is_some() {
                self.event_buffer.clear();
                return;
            }
        }
        if consumed > 0 {
            let retained = self.event_buffer.len() - consumed;
            self.event_buffer.copy_within(consumed.., 0);
            self.event_buffer.truncate(retained);
        }
    }

    /// Stops parsing usage for the current event without failing the stream.
    ///
    /// A single provider frame may legitimately carry a non-streamed tool call, a
    /// long delta, or an inline attachment. Usage arrives in a small terminal
    /// frame, so skipping one oversized content event costs no billing data, while
    /// aborting the response would cut the client mid-tool-call.
    fn skip_oversized_event(&mut self) {
        self.event_buffer.clear();
        self.skipping_event = true;
    }

    /// Advances through an oversized event and returns the bytes after its
    /// terminating blank line, when that boundary falls inside `chunk`.
    fn advance_oversized_event(chunk: &[u8]) -> Option<&[u8]> {
        let mut newlines = 0usize;
        for (index, byte) in chunk.iter().copied().enumerate() {
            match byte {
                b'\r' => {}
                b'\n' => {
                    newlines += 1;
                    if newlines >= 2 {
                        return Some(&chunk[index + 1..]);
                    }
                }
                _ => newlines = 0,
            }
        }
        None
    }

    fn observe_event(&mut self, event: &[u8]) {
        let Ok(event) = std::str::from_utf8(event) else {
            // Usage accounting must never fail the client stream: a garbled
            // provider frame only costs the usage record for that event, which
            // surfaces later as `provider_usage_missing`.
            tracing::warn!("streaming provider usage event contains invalid UTF-8; skipping it");
            return;
        };
        let data = event
            .lines()
            .filter_map(|line| line.strip_prefix("data:"))
            .map(str::trim_start)
            .collect::<Vec<_>>()
            .join("\n");
        if data.is_empty() || data.trim() == "[DONE]" {
            return;
        }
        let Ok(payload) = serde_json::from_str::<Value>(&data) else {
            return;
        };
        match (self.usage_extractor)(&payload) {
            Ok(Some(usage)) => self.usage = Some(usage),
            Ok(None) => {}
            Err(error) => {
                // Same containment rule as an oversized event: report the failed
                // parse, keep the stream alive, and let the missing-usage trace
                // carry the billing signal.
                tracing::warn!(
                    error = %redact_error_message(&error),
                    "failed to parse streaming provider usage event; skipping it"
                );
            }
        }
    }

    fn prepare_recording(&mut self) {
        if self.recording.is_some() || self.terminal_error.is_some() {
            return;
        }
        let Some(usage_recorder) = self.usage_recorder.clone() else {
            return;
        };
        let Some(command_builder) = self.command_builder.as_ref() else {
            return;
        };
        let Some(usage) = self.usage else {
            observe_provider_usage_missing(self.endpoint, true);
            tracing::error!(
                endpoint = ?self.endpoint,
                streaming = true,
                error_code = "provider_usage_missing",
                reconciliation_required = true,
                supplier_code = %self.route.supplier_code,
                account_id = self.route.account_id,
                request_id = %self.invocation_context.request_id,
                trace_id = self.invocation_context.trace_id.as_deref().unwrap_or_default(),
                "{PROVIDER_STREAM_USAGE_MISSING_MESSAGE}"
            );
            let command = command_builder
                .clone()
                .with_error(
                    Some("provider_usage_missing".to_owned()),
                    Some("server_error".to_owned()),
                    Some(PROVIDER_STREAM_USAGE_MISSING_MESSAGE.to_owned()),
                )
                .trace_command();
            let future: GatewayUsageRecordFuture<'static> =
                Box::pin(async move { usage_recorder.record_gateway_trace(command).await });
            self.recording = Some(future);
            self.recording_is_trace_only = true;
            self.trace_recorded = true;
            return;
        };
        let commands = match command_builder.build(usage) {
            Ok(commands) => commands,
            Err(error) => {
                tracing::warn!(error = %redact_error_message(&error), endpoint = ?self.endpoint, "failed to build streaming provider usage record");
                self.terminal_error = Some(error.to_string());
                return;
            }
        };
        let future: GatewayUsageRecordFuture<'static> =
            Box::pin(async move { usage_recorder.record_gateway_usage_batch(commands).await });
        self.recording = Some(future);
        self.recording_is_trace_only = false;
    }

    fn poll_recording(&mut self, cx: &mut Context<'_>) -> Poll<Result<(), axum::Error>> {
        if self.completion_notification.is_some() {
            return self.poll_completion_notification(cx);
        }
        self.prepare_recording();
        if self.terminal_error.is_some() {
            return self.poll_terminal_error(cx);
        }
        let Some(recording) = self.recording.as_mut() else {
            return Poll::Ready(Ok(()));
        };
        match recording.as_mut().poll(cx) {
            Poll::Ready(Ok(())) => {
                self.recording = None;
                let trace_only = std::mem::take(&mut self.recording_is_trace_only);
                self.usage_recorder = None;
                self.command_builder = None;
                if trace_only {
                    self.prepare_missing_usage_notification();
                } else {
                    self.prepare_success_notification();
                }
                self.poll_completion_notification(cx)
            }
            Poll::Ready(Err(error)) => {
                self.recording = None;
                if self.recording_is_trace_only {
                    tracing::warn!(error = %redact_error_message(&error), "failed to record streaming provider trace");
                    self.recording_is_trace_only = false;
                    self.usage_recorder = None;
                    self.command_builder = None;
                    self.prepare_missing_usage_notification();
                    return self.poll_completion_notification(cx);
                }
                tracing::warn!(error = %redact_error_message(&error), "failed to record streaming provider usage");
                self.terminal_error = Some(error.to_string());
                self.poll_terminal_error(cx)
            }
            Poll::Pending => Poll::Pending,
        }
    }

    fn prepare_success_notification(&mut self) {
        let plugins = self.plugins.clone();
        let invocation_context = self.invocation_context.clone();
        let route = self.route.clone();
        let relay_outcome = self.relay_outcome.clone();
        self.completion_notification = Some(Box::pin(async move {
            notify_route_success(&plugins, &invocation_context, &route, &relay_outcome).await;
            notify_after_relay_observers(&plugins, &invocation_context, &route, &relay_outcome)
                .await;
        }));
    }

    fn prepare_missing_usage_notification(&mut self) {
        let plugins = self.plugins.clone();
        let invocation_context = self.invocation_context.clone();
        let route = self.route.clone();
        let fault =
            OpenAiInvocationFault::provider_usage_missing(PROVIDER_STREAM_USAGE_MISSING_MESSAGE);
        self.completion_notification = Some(Box::pin(async move {
            notify_route_fault(&plugins, &invocation_context, &route, &fault).await;
            let plugin_error = OpenAiInvocationPluginError::new(
                StatusCode::BAD_GATEWAY,
                "provider_usage_missing",
                "server_error",
                fault.message.clone(),
            );
            notify_error(&plugins, &invocation_context, Some(&route), &plugin_error).await;
        }));
    }

    fn poll_completion_notification(
        &mut self,
        cx: &mut Context<'_>,
    ) -> Poll<Result<(), axum::Error>> {
        let Some(notification) = self.completion_notification.as_mut() else {
            return Poll::Ready(Ok(()));
        };
        match notification.as_mut().poll(cx) {
            Poll::Ready(()) => {
                self.completion_notification = None;
                Poll::Ready(Ok(()))
            }
            Poll::Pending => Poll::Pending,
        }
    }

    fn poll_terminal_error(&mut self, cx: &mut Context<'_>) -> Poll<Result<(), axum::Error>> {
        let Some(error) = self.terminal_error.clone() else {
            return Poll::Ready(Ok(()));
        };
        if self.fault_notification.is_none() {
            let plugins = self.plugins.clone();
            let invocation_context = self.invocation_context.clone();
            let route = self.route.clone();
            let usage_recorder = self.usage_recorder.clone();
            let trace_command = self.command_builder.as_ref().map(|command_builder| {
                command_builder
                    .clone()
                    .with_error(
                        Some("provider_usage_record_failed".to_owned()),
                        Some("server_error".to_owned()),
                        Some(error.clone()),
                    )
                    .trace_command()
            });
            let should_record_trace = !self.trace_recorded;
            self.trace_recorded = true;
            let fault = OpenAiInvocationFault::usage_recording(error.clone());
            self.fault_notification = Some(Box::pin(async move {
                if should_record_trace {
                    if let (Some(usage_recorder), Some(trace_command)) =
                        (usage_recorder.as_ref(), trace_command)
                    {
                        if let Err(error) = usage_recorder.record_gateway_trace(trace_command).await
                        {
                            tracing::warn!(error = %redact_error_message(&error), "failed to record streaming usage error trace");
                        }
                    }
                }
                notify_route_fault(&plugins, &invocation_context, &route, &fault).await;
                let plugin_error = OpenAiInvocationPluginError::new(
                    StatusCode::BAD_GATEWAY,
                    "provider_usage_record_failed",
                    "server_error",
                    fault.message.clone(),
                );
                notify_error(&plugins, &invocation_context, Some(&route), &plugin_error).await;
            }));
        }
        let Some(notification) = self.fault_notification.as_mut() else {
            return Poll::Ready(Ok(()));
        };
        match notification.as_mut().poll(cx) {
            Poll::Ready(()) => {
                self.fault_notification = None;
                self.terminal_error = None;
                Poll::Ready(Err(axum::Error::new(std::io::Error::other(error))))
            }
            Poll::Pending => Poll::Pending,
        }
    }
}

fn next_sse_event_boundary(buffer: &[u8]) -> Option<(usize, usize)> {
    (0..buffer.len()).find_map(|index| {
        let suffix = &buffer[index..];
        if suffix.starts_with(b"\r\n\r\n") {
            Some((index, 4))
        } else if suffix.starts_with(b"\n\n") || suffix.starts_with(b"\r\r") {
            Some((index, 2))
        } else {
            None
        }
    })
}

impl HttpBody for StreamingUsageRecordingBody {
    type Data = Bytes;
    type Error = axum::Error;

    fn poll_frame(
        mut self: Pin<&mut Self>,
        cx: &mut Context<'_>,
    ) -> Poll<Option<Result<Frame<Self::Data>, Self::Error>>> {
        if self.terminal_error.is_some() {
            return match self.poll_terminal_error(cx) {
                Poll::Ready(Ok(())) => Poll::Ready(None),
                Poll::Ready(Err(error)) => Poll::Ready(Some(Err(error))),
                Poll::Pending => Poll::Pending,
            };
        }
        match Pin::new(&mut self.inner).poll_frame(cx) {
            Poll::Ready(Some(Ok(frame))) => {
                if let Some(data) = frame.data_ref() {
                    self.observe_chunk(data);
                }
                Poll::Ready(Some(Ok(frame)))
            }
            Poll::Ready(None) => match self.poll_recording(cx) {
                Poll::Ready(Ok(())) => Poll::Ready(None),
                Poll::Ready(Err(error)) => Poll::Ready(Some(Err(error))),
                Poll::Pending => Poll::Pending,
            },
            other => other,
        }
    }
}
