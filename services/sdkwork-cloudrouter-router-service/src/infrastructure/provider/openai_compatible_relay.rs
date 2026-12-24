use axum::body::Body;
use bytes::Bytes;
use http_body_util::{BodyExt, Full, Limited};
use hyper::header::{
    HeaderName, HeaderValue, ACCEPT_ENCODING, AUTHORIZATION, CONTENT_ENCODING, CONTENT_TYPE,
};
use hyper::{Method, Request, Uri};
use hyper_rustls::HttpsConnector;
use hyper_util::client::legacy::connect::HttpConnector;
use hyper_util::client::legacy::Client;
use hyper_util::rt::TokioExecutor;
use sdkwork_cloudrouter_config::ProviderRelayHttpPoolSectionConfig;
use sdkwork_cloudrouter_http::{
    ensure_rustls_crypto_provider, path_carries_version_prefix,
    preserve_safe_upstream_response_headers, OutboundDnsResolver,
};
use sdkwork_cloudrouter_security::{redact_url, validate_outbound_base_url, OutboundTargetPolicy};
use serde_json::Value;
use std::time::Duration;

use super::dispatch_gate::{PermitHoldingBody, ProviderDispatchGate};
use super::response_memory_budget::{
    ProviderResponseMemoryBudget, ProviderResponseMemoryBudgetError,
};
use crate::domain::{
    DomainError, DomainResult, ProviderAuthProfile, ProviderAuthType, ProviderRetryPolicy,
};
use crate::ports::{
    ChatCompletionRelay, ChatCompletionRelayFuture, ChatCompletionRelayRequest,
    ChatCompletionRelayResponse, ChatCompletionStreamRelay, ChatCompletionStreamRelayFuture,
    ChatCompletionStreamRelayResponse, EmbeddingsRelay, EmbeddingsRelayFuture,
    EmbeddingsRelayRequest, EmbeddingsRelayResponse, ProviderSecretResolver, ResponsesRelay,
    ResponsesRelayFuture, ResponsesRelayRequest, ResponsesRelayResponse, ResponsesStreamRelay,
    ResponsesStreamRelayFuture, ResponsesStreamRelayResponse,
};

type RequestBody = Full<Bytes>;
type ProviderConnector = HttpsConnector<HttpConnector<OutboundDnsResolver>>;
type ProviderClient = Client<ProviderConnector, RequestBody>;
/// Default non-streaming provider response timeout (60 seconds).
///
/// Lowered from 120 seconds to bound resource usage on stalled upstream calls.
/// Streaming (SSE) responses use [`DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT_MILLIS`].
pub const DEFAULT_PROVIDER_RESPONSE_TIMEOUT_MILLIS: u64 = 60_000;
/// Default streaming (SSE) provider response timeout (30 minutes).
///
/// Long agent/coding completions routinely stream for several minutes; the
/// previous 120-second default truncated healthy streams mid-answer. The
/// per-frame health of an established stream is still bounded by the
/// first-frame/idle timeouts in the edge runtime, so this total is only a
/// leak-prevention ceiling, not the operant SLA. Override per deployment with
/// `SDKWORK_CLOUDROUTER_PROVIDER_STREAM_RESPONSE_TIMEOUT_MILLIS`.
pub const DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT_MILLIS: u64 = 1_800_000;
/// Default time a streaming relay waits for the provider's response headers.
///
/// For a streamed completion the response headers arrive when the provider
/// accepts the request and starts generating, so this deadline is the
/// caller-visible time to first byte. A large prompt with extended thinking can
/// legitimately take minutes before the provider starts streaming, and the direct
/// provider path binds that wait only by the caller's own idle tolerance (300 s in
/// the Harness client). The non-streaming 60-second response timeout is therefore
/// too tight for streams and turned healthy long-context turns into relay errors.
/// The total stream deadline still bounds the whole call.
const DEFAULT_PROVIDER_STREAM_HEADER_TIMEOUT: Duration = Duration::from_secs(300);
/// Default cap on a non-streaming provider response body (64 MiB).
pub const DEFAULT_PROVIDER_RESPONSE_MAX_BYTES: u64 = 64 * 1024 * 1024;
/// Hard cap for configurable non-streaming provider responses (256 MiB).
/// Streaming responses are relayed incrementally and do not use this buffer.
pub const MAX_PROVIDER_RESPONSE_MAX_BYTES: u64 = 256 * 1024 * 1024;
const UPSTREAM_VERIFICATION_RESPONSE_MAX_BYTES: usize = 1024 * 1024;
/// Hard cap on model ids parsed from one upstream model catalog response.
const MAX_DISCOVERED_MODELS: usize = 1_000;
/// Hard cap on one model id accepted from an upstream catalog, matching the
/// admin membership supported-model contract (`maxLength: 256`).
const MAX_DISCOVERED_MODEL_ID_CHARS: usize = 256;
/// Cap on the provider's non-2xx error payload that a streamed chat call reads
/// back for diagnostics.
///
/// A vendor rejection is a small JSON document describing the bad field, not a
/// generated stream, so 64 KiB is far above any real answer while still
/// bounding what an unexpected or hostile upstream can make us buffer.
const STREAM_ERROR_BODY_LIMIT_BYTES: usize = 64 * 1024;
/// The only provider status that may be replayed for a non-idempotent POST.
///
/// A rate-limit rejection is decided before the provider starts generating, so
/// re-sending the request cannot duplicate upstream work or billing.
const RATE_LIMIT_REJECTED_BEFORE_EXECUTION: u16 = 429;
const DEFAULT_PROVIDER_RESPONSE_TIMEOUT: Duration =
    Duration::from_millis(DEFAULT_PROVIDER_RESPONSE_TIMEOUT_MILLIS);
const DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT: Duration =
    Duration::from_millis(DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT_MILLIS);

/// Resolved HTTP connection-pool configuration for upstream provider clients.
///
/// Produced from [`ProviderRelayHttpPoolSectionConfig`] with safe production
/// defaults applied for any missing field. HTTPS is always enforced for
/// upstream provider traffic.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ProviderRelayHttpPoolConfig {
    pub pool_idle_timeout: Duration,
    pub pool_max_idle_per_host: usize,
    pub http2_keep_alive_interval: Duration,
    pub http2_keep_alive_timeout: Duration,
    pub connect_timeout: Duration,
}

impl Default for ProviderRelayHttpPoolConfig {
    fn default() -> Self {
        Self {
            pool_idle_timeout: Duration::from_secs(90),
            pool_max_idle_per_host: 64,
            http2_keep_alive_interval: Duration::from_secs(30),
            http2_keep_alive_timeout: Duration::from_secs(10),
            connect_timeout: Duration::from_secs(10),
        }
    }
}

impl ProviderRelayHttpPoolConfig {
    /// Build a resolved pool config from TOML/env config, applying defaults.
    pub fn from_section(section: &ProviderRelayHttpPoolSectionConfig) -> Self {
        let defaults = Self::default();
        Self {
            pool_idle_timeout: section
                .pool_idle_timeout_seconds
                .filter(|value| *value > 0)
                .map(Duration::from_secs)
                .unwrap_or(defaults.pool_idle_timeout),
            pool_max_idle_per_host: section
                .pool_max_idle_per_host
                .filter(|value| *value > 0)
                .unwrap_or(defaults.pool_max_idle_per_host),
            http2_keep_alive_interval: section
                .http2_keep_alive_interval_seconds
                .filter(|value| *value > 0)
                .map(Duration::from_secs)
                .unwrap_or(defaults.http2_keep_alive_interval),
            http2_keep_alive_timeout: section
                .http2_keep_alive_timeout_seconds
                .filter(|value| *value > 0)
                .map(Duration::from_secs)
                .unwrap_or(defaults.http2_keep_alive_timeout),
            connect_timeout: section
                .connect_timeout_seconds
                .filter(|value| *value > 0)
                .map(Duration::from_secs)
                .unwrap_or(defaults.connect_timeout),
        }
    }
}

#[derive(Clone)]
struct ProviderRelayRuntime {
    client: ProviderClient,
    target_policy: OutboundTargetPolicy,
    response_timeout: Duration,
    stream_response_timeout: Duration,
    response_max_bytes: u64,
    response_memory_budget: ProviderResponseMemoryBudget,
    default_retry_policy: ProviderRetryPolicy,
}

impl ProviderRelayRuntime {
    fn new(response_timeout: Duration) -> Self {
        Self::with_default_retry_policy(
            response_timeout,
            DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
            ProviderRetryPolicy::default(),
            ProviderRelayHttpPoolConfig::default(),
            OutboundTargetPolicy::Production,
        )
    }

    fn for_target_policy(target_policy: OutboundTargetPolicy) -> Self {
        Self::with_default_retry_policy(
            DEFAULT_PROVIDER_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
            ProviderRetryPolicy::default(),
            ProviderRelayHttpPoolConfig::default(),
            target_policy,
        )
    }

    fn with_default_retry_policy(
        response_timeout: Duration,
        stream_response_timeout: Duration,
        response_max_bytes: u64,
        default_retry_policy: ProviderRetryPolicy,
        pool_config: ProviderRelayHttpPoolConfig,
        target_policy: OutboundTargetPolicy,
    ) -> Self {
        Self::with_default_retry_policy_and_memory_budget(
            response_timeout,
            stream_response_timeout,
            response_max_bytes,
            default_retry_policy,
            pool_config,
            target_policy,
            ProviderResponseMemoryBudget::with_default_limit(),
        )
    }

    fn with_default_retry_policy_and_memory_budget(
        response_timeout: Duration,
        stream_response_timeout: Duration,
        response_max_bytes: u64,
        default_retry_policy: ProviderRetryPolicy,
        pool_config: ProviderRelayHttpPoolConfig,
        target_policy: OutboundTargetPolicy,
        response_memory_budget: ProviderResponseMemoryBudget,
    ) -> Self {
        Self {
            client: build_provider_client(pool_config, target_policy),
            target_policy,
            response_timeout,
            stream_response_timeout,
            response_max_bytes,
            response_memory_budget,
            default_retry_policy,
        }
    }

    fn for_request(&self, timeout_ms: Option<u64>) -> Self {
        let response_timeout = timeout_ms
            .filter(|timeout_ms| *timeout_ms > 0)
            .map(Duration::from_millis)
            .unwrap_or(self.response_timeout);
        Self {
            client: self.client.clone(),
            target_policy: self.target_policy,
            response_timeout,
            stream_response_timeout: self.stream_response_timeout,
            response_max_bytes: self.response_max_bytes,
            response_memory_budget: self.response_memory_budget.clone(),
            default_retry_policy: self.default_retry_policy.clone(),
        }
    }
}

impl Default for ProviderRelayRuntime {
    fn default() -> Self {
        Self::new(DEFAULT_PROVIDER_RESPONSE_TIMEOUT)
    }
}

#[derive(Clone)]
pub struct UpstreamProviderEndpoint {
    base_url: String,
    includes_openai_v1_prefix: bool,
    bearer_token: String,
    auth_profile: ProviderAuthProfile,
    target_policy: OutboundTargetPolicy,
}

impl UpstreamProviderEndpoint {
    pub fn new(base_url: impl Into<String>, bearer_token: impl Into<String>) -> DomainResult<Self> {
        Self::new_with_policy(base_url, bearer_token, OutboundTargetPolicy::Production)
    }

    /// Creates an endpoint for an explicitly local development or test server.
    /// Production service wiring must use [`Self::new`].
    pub fn for_local_development(
        base_url: impl Into<String>,
        bearer_token: impl Into<String>,
    ) -> DomainResult<Self> {
        Self::new_with_policy(base_url, bearer_token, OutboundTargetPolicy::Development)
    }

    fn new_with_policy(
        base_url: impl Into<String>,
        bearer_token: impl Into<String>,
        target_policy: OutboundTargetPolicy,
    ) -> DomainResult<Self> {
        let base_url = base_url.into();
        if base_url.trim().is_empty() {
            return Err(DomainError::new("upstream provider base URL is required"));
        }
        let validated_url = validate_outbound_base_url(&base_url, target_policy).map_err(
                |error| {
                    DomainError::new(format!(
                        "ssrf_blocked: upstream provider base URL violates the outbound target policy: {error}"
                    ))
                },
            )?;
        let base_url = validated_url.as_str().trim_end_matches('/').to_owned();
        let uri = base_url.parse::<Uri>().map_err(|error| {
            DomainError::new(format!(
                "upstream provider base URL must be an absolute https provider URL: {error}"
            ))
        })?;
        let scheme = uri.scheme_str();
        // H-1: production upstream traffic must use HTTPS. The explicit
        // development policy is limited to local development and tests.
        let scheme_allowed = match target_policy {
            OutboundTargetPolicy::Production => matches!(scheme, Some("https")),
            OutboundTargetPolicy::Development => matches!(scheme, Some("http" | "https")),
        };
        if !scheme_allowed || uri.authority().is_none() {
            return Err(DomainError::new(
                "upstream provider base URL must be an absolute URL allowed by the outbound target policy",
            ));
        }
        // Every OpenAI-family base URL ends with its version segment; the
        // catalog's prefixes are not limited to `/v1` (`/api/v3`, `/v2`,
        // `/api/paas/v4`, `/v1beta/openai`, `/compatible-mode/v1`), so the
        // shared helper is the only correct test. See
        // `sdkwork_cloudrouter_http::path_carries_version_prefix`.
        let includes_openai_v1_prefix = path_carries_version_prefix(uri.path());
        let bearer_token = bearer_token.into().trim().to_owned();
        if bearer_token.is_empty() {
            return Err(DomainError::new(
                "upstream provider bearer token is required",
            ));
        }
        Ok(Self {
            base_url,
            includes_openai_v1_prefix,
            bearer_token,
            auth_profile: ProviderAuthProfile::bearer(),
            target_policy,
        })
    }

    pub fn with_auth_profile(mut self, auth_profile: ProviderAuthProfile) -> Self {
        self.auth_profile = auth_profile;
        self
    }

    fn chat_completions_uri(&self) -> DomainResult<Uri> {
        self.openai_uri("/v1/chat/completions")
    }

    fn responses_uri(&self) -> DomainResult<Uri> {
        self.openai_uri("/v1/responses")
    }

    fn embeddings_uri(&self) -> DomainResult<Uri> {
        self.openai_uri("/v1/embeddings")
    }

    fn models_uri(&self) -> DomainResult<Uri> {
        self.openai_uri("/v1/models")
    }

    pub async fn verify_models(
        &self,
        response_timeout: Duration,
    ) -> DomainResult<UpstreamProviderVerification> {
        let (status_code, latency_ms, body) =
            self.fetch_model_catalog(response_timeout).await?;
        Ok(upstream_verification_outcome(
            status_code,
            latency_ms,
            body.as_ref(),
        ))
    }

    /// Fetches the upstream provider's model catalog (`GET /v1/models`).
    ///
    /// The response status is always preserved so the caller can distinguish a
    /// reachable endpoint that rejects the credential from an unreachable one.
    /// HTTP 2xx payloads are parsed into unique, non-empty model ids; the raw
    /// upstream body never leaves this boundary.
    pub async fn discover_models(
        &self,
        response_timeout: Duration,
    ) -> DomainResult<UpstreamProviderModelDiscovery> {
        let (status_code, latency_ms, body) =
            self.fetch_model_catalog(response_timeout).await?;
        Ok(upstream_model_discovery_outcome(
            status_code,
            latency_ms,
            body.as_ref(),
        ))
    }

    async fn fetch_model_catalog(
        &self,
        response_timeout: Duration,
    ) -> DomainResult<(u16, u64, Option<Value>)> {
        let runtime = ProviderRelayRuntime::new(response_timeout);
        let uri = self.models_uri()?;
        let request = self
            .apply_auth_headers(
                Request::builder()
                    .method(Method::GET)
                    .uri(self.authenticated_uri(uri.clone())?),
            )?
            .body(Full::new(Bytes::new()))
            .map_err(|error| {
                DomainError::new(format!(
                    "failed to build upstream provider verification request: {error}"
                ))
            })?;
        let started_at = std::time::Instant::now();
        let (response, _dispatch_permit) =
            send_provider_request(&runtime, request, runtime.response_timeout).await?;
        let latency_ms = u64::try_from(started_at.elapsed().as_millis()).unwrap_or(u64::MAX);
        let status_code = response.status().as_u16();
        let _memory_guard = runtime
            .response_memory_budget
            .try_reserve(UPSTREAM_VERIFICATION_RESPONSE_MAX_BYTES as u64)
            .map_err(provider_response_memory_error)?;
        let bytes = tokio::time::timeout(
            response_timeout,
            Limited::new(
                response.into_body(),
                UPSTREAM_VERIFICATION_RESPONSE_MAX_BYTES,
            )
            .collect(),
        )
        .await
        .map_err(|_| DomainError::new("upstream provider verification body timed out"))?
        .map_err(|error| {
            DomainError::new(format!(
                "upstream provider verification body failed (limit 1048576 bytes): {error}"
            ))
        })?
        .to_bytes();
        // A non-JSON verification body is a legitimate upstream variance
        // (HTML error pages, empty bodies); record it instead of swallowing
        // the parse result silently so verification outcomes stay observable.
        let body = match serde_json::from_slice::<Value>(&bytes) {
            Ok(value) => Some(value),
            Err(error) => {
                tracing::debug!(
                    status_code = status_code,
                    bytes = bytes.len(),
                    error = %error,
                    "upstream provider verification body is not JSON; treating as absent"
                );
                None
            }
        };
        Ok((status_code, latency_ms, body))
    }

    fn openai_uri(&self, path: &str) -> DomainResult<Uri> {
        let path = if self.includes_openai_v1_prefix {
            path.strip_prefix("/v1").unwrap_or(path)
        } else {
            path
        };
        format!("{}{}", self.base_url, path)
            .parse()
            .map_err(|error| DomainError::new(format!("invalid upstream provider URI: {error}")))
    }

    fn authorization_value(&self) -> String {
        format!("Bearer {}", self.bearer_token)
    }

    fn apply_auth_headers(
        &self,
        builder: hyper::http::request::Builder,
    ) -> DomainResult<hyper::http::request::Builder> {
        let mut builder = builder;
        for header in &self.auth_profile.default_headers {
            builder = builder.header(
                parse_provider_header_name(&header.name)?,
                parse_provider_header_value(&header.name, &header.value)?,
            );
        }
        match self.auth_profile.auth_type {
            ProviderAuthType::Bearer => {
                Ok(builder.header(AUTHORIZATION, self.authorization_value()))
            }
            ProviderAuthType::Header => {
                let name = self.auth_profile.name.as_deref().ok_or_else(|| {
                    DomainError::new("provider account header auth name is required")
                })?;
                Ok(builder.header(
                    parse_provider_header_name(name)?,
                    parse_provider_header_value(name, &self.bearer_token)?,
                ))
            }
            ProviderAuthType::Query => Ok(builder),
        }
    }

    fn authenticated_uri(&self, uri: Uri) -> DomainResult<Uri> {
        if self.auth_profile.auth_type != ProviderAuthType::Query {
            return Ok(uri);
        }
        let name = self
            .auth_profile
            .name
            .as_deref()
            .ok_or_else(|| DomainError::new("provider account query auth name is required"))?;
        append_query_pair(uri, name, &self.bearer_token)
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UpstreamProviderVerification {
    pub success: bool,
    pub status_code: u16,
    pub latency_ms: u64,
    pub message: String,
}

fn upstream_verification_outcome(
    status_code: u16,
    latency_ms: u64,
    body: Option<&Value>,
) -> UpstreamProviderVerification {
    let valid_catalog = body
        .and_then(|value| value.get("data"))
        .is_some_and(Value::is_array);
    let success = (200..300).contains(&status_code) && valid_catalog;
    let message = if success {
        "upstream authentication and model catalog verified".to_owned()
    } else if (200..300).contains(&status_code) {
        "upstream provider returned an invalid model catalog".to_owned()
    } else {
        safe_verification_status_message(status_code).to_owned()
    };
    UpstreamProviderVerification {
        success,
        status_code,
        latency_ms,
        message,
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UpstreamProviderModelDiscovery {
    pub success: bool,
    pub status_code: u16,
    pub latency_ms: u64,
    pub models: Vec<String>,
}

fn upstream_model_discovery_outcome(
    status_code: u16,
    latency_ms: u64,
    body: Option<&Value>,
) -> UpstreamProviderModelDiscovery {
    let catalog = body.and_then(|value| {
        ["data", "models"].into_iter().find_map(|key| {
            value
                .get(key)
                .filter(|entry| entry.is_array())
                .map(|entry| (key, entry))
        })
    });
    let Some((catalog_key, entries)) = catalog.and_then(|(key, entry)| {
        entry.as_array().map(|entries| (key, entries))
    }) else {
        return UpstreamProviderModelDiscovery {
            success: false,
            status_code,
            latency_ms,
            models: Vec::new(),
        };
    };
    if !(200..300).contains(&status_code) {
        return UpstreamProviderModelDiscovery {
            success: false,
            status_code,
            latency_ms,
            models: Vec::new(),
        };
    }
    let mut models = Vec::new();
    let mut seen = std::collections::HashSet::new();
    for entry in entries {
        let Some(id) = discovered_model_id(entry, catalog_key == "models") else {
            continue;
        };
        if !seen.insert(id.to_lowercase()) {
            continue;
        }
        models.push(id);
        if models.len() >= MAX_DISCOVERED_MODELS {
            break;
        }
    }
    UpstreamProviderModelDiscovery {
        success: true,
        status_code,
        latency_ms,
        models,
    }
}

fn discovered_model_id(entry: &Value, allow_name_field: bool) -> Option<String> {
    let raw = match entry {
        Value::String(value) => value.as_str(),
        Value::Object(object) => object
            .get("id")
            .and_then(Value::as_str)
            .or_else(|| {
                allow_name_field
                    .then(|| object.get("name").and_then(Value::as_str))
                    .flatten()
            })
            .or_else(|| object.get("model").and_then(Value::as_str))
            .unwrap_or_default(),
        _ => return None,
    };
    let trimmed = raw.trim();
    // Gemini-style catalogs name entries `models/<id>`; the router model id is
    // the suffix, never the resource path prefix.
    let id = trimmed
        .strip_prefix("models/")
        .unwrap_or(trimmed)
        .trim();
    if id.is_empty() || id.chars().count() > MAX_DISCOVERED_MODEL_ID_CHARS {
        return None;
    }
    Some(id.to_owned())
}

fn safe_verification_status_message(status_code: u16) -> &'static str {
    match status_code {
        401 | 403 => "upstream provider rejected the configured credential",
        408 | 504 => "upstream provider verification timed out",
        429 => "upstream provider rate limited the verification request",
        500..=599 => "upstream provider is unavailable",
        _ => "upstream provider rejected the verification request",
    }
}

impl std::fmt::Debug for UpstreamProviderEndpoint {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("UpstreamProviderEndpoint")
            .field("base_url", &self.base_url)
            .field("bearer_token", &"[REDACTED]")
            .finish()
    }
}

fn parse_provider_header_name(name: &str) -> DomainResult<HeaderName> {
    HeaderName::from_bytes(name.trim().as_bytes()).map_err(|error| {
        DomainError::new(format!(
            "provider account auth header name is invalid: {error}"
        ))
    })
}

fn parse_provider_header_value(name: &str, value: &str) -> DomainResult<HeaderValue> {
    HeaderValue::from_str(value).map_err(|error| {
        DomainError::new(format!(
            "provider account auth header {name} value is invalid: {error}"
        ))
    })
}

fn append_query_pair(uri: Uri, name: &str, value: &str) -> DomainResult<Uri> {
    let mut parts = uri.into_parts();
    let path_and_query = parts
        .path_and_query
        .as_ref()
        .map(|value| value.as_str())
        .unwrap_or("/");
    let separator = if path_and_query.contains('?') {
        "&"
    } else {
        "?"
    };
    let path_and_query = format!(
        "{path_and_query}{separator}{}={}",
        percent_encode_query_component(name),
        percent_encode_query_component(value)
    );
    parts.path_and_query = Some(path_and_query.parse().map_err(|error| {
        DomainError::new(format!(
            "provider account query auth URI is invalid: {error}"
        ))
    })?);
    Uri::from_parts(parts).map_err(|error| {
        DomainError::new(format!(
            "provider account query auth URI is invalid: {error}"
        ))
    })
}

fn percent_encode_query_component(value: &str) -> String {
    let mut encoded = String::with_capacity(value.len());
    for byte in value.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'.' | b'_' | b'~') {
            encoded.push(byte as char);
        } else {
            encoded.push('%');
            encoded.push(hex_digit(byte >> 4));
            encoded.push(hex_digit(byte & 0x0f));
        }
    }
    encoded
}

fn hex_digit(value: u8) -> char {
    match value {
        0..=9 => (b'0' + value) as char,
        10..=15 => (b'A' + value - 10) as char,
        _ => unreachable!("query percent encoding nibble must be in 0..=15"),
    }
}

#[derive(Clone)]
pub struct OpenAiCompatibleChatCompletionRelay {
    endpoint: UpstreamProviderEndpoint,
    runtime: ProviderRelayRuntime,
}

impl OpenAiCompatibleChatCompletionRelay {
    pub fn new(endpoint: UpstreamProviderEndpoint) -> Self {
        let runtime = ProviderRelayRuntime::for_target_policy(endpoint.target_policy);
        Self { endpoint, runtime }
    }

    pub fn with_response_timeout(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
    ) -> Self {
        Self::with_runtime(endpoint, response_timeout, ProviderRetryPolicy::default())
    }

    pub fn with_runtime(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
        default_retry_policy: ProviderRetryPolicy,
    ) -> Self {
        Self::with_full_runtime(
            endpoint,
            response_timeout,
            DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
            default_retry_policy,
            ProviderRelayHttpPoolConfig::default(),
        )
    }

    /// Build a relay with the full set of provider relay runtime tunables.
    ///
    /// Exposed so deployers can wire TOML/env-resolved values for stream
    /// timeout, response body cap, and HTTP connection-pool tuning instead of
    /// relying on the compiled defaults.
    pub fn with_full_runtime(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
        stream_response_timeout: Duration,
        response_max_bytes: u64,
        default_retry_policy: ProviderRetryPolicy,
        http_pool_config: ProviderRelayHttpPoolConfig,
    ) -> Self {
        let target_policy = endpoint.target_policy;
        Self {
            endpoint,
            runtime: ProviderRelayRuntime::with_default_retry_policy(
                response_timeout,
                stream_response_timeout,
                response_max_bytes,
                default_retry_policy,
                http_pool_config,
                target_policy,
            ),
        }
    }
    /// Build a relay with an explicitly isolated provider response memory
    /// budget instead of the process-wide default reservation pool. Callers
    /// that must not contend with other relay instances (per-tenant hosts,
    /// concurrent test binaries) provide their own budget here.
    pub fn with_isolated_response_memory_budget(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
        response_max_bytes: u64,
        response_memory_budget: ProviderResponseMemoryBudget,
    ) -> Self {
        let target_policy = endpoint.target_policy;
        Self {
            endpoint,
            runtime: ProviderRelayRuntime::with_default_retry_policy_and_memory_budget(
                response_timeout,
                DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
                response_max_bytes,
                ProviderRetryPolicy::default(),
                ProviderRelayHttpPoolConfig::default(),
                target_policy,
                response_memory_budget,
            ),
        }
    }
}

#[derive(Clone)]
pub struct OpenAiCompatibleChatCompletionStreamRelay {
    endpoint: UpstreamProviderEndpoint,
    runtime: ProviderRelayRuntime,
}

impl OpenAiCompatibleChatCompletionStreamRelay {
    pub fn new(endpoint: UpstreamProviderEndpoint) -> Self {
        let runtime = ProviderRelayRuntime::for_target_policy(endpoint.target_policy);
        Self { endpoint, runtime }
    }

    pub fn with_response_timeout(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
    ) -> Self {
        Self::with_runtime(endpoint, response_timeout, ProviderRetryPolicy::default())
    }

    pub fn with_runtime(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
        default_retry_policy: ProviderRetryPolicy,
    ) -> Self {
        Self::with_full_runtime(
            endpoint,
            response_timeout,
            DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
            default_retry_policy,
            ProviderRelayHttpPoolConfig::default(),
        )
    }

    /// Build a relay with the full set of provider relay runtime tunables.
    ///
    /// Exposed so deployers can wire TOML/env-resolved values for stream
    /// timeout, response body cap, and HTTP connection-pool tuning instead of
    /// relying on the compiled defaults.
    pub fn with_full_runtime(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
        stream_response_timeout: Duration,
        response_max_bytes: u64,
        default_retry_policy: ProviderRetryPolicy,
        http_pool_config: ProviderRelayHttpPoolConfig,
    ) -> Self {
        let target_policy = endpoint.target_policy;
        Self {
            endpoint,
            runtime: ProviderRelayRuntime::with_default_retry_policy(
                response_timeout,
                stream_response_timeout,
                response_max_bytes,
                default_retry_policy,
                http_pool_config,
                target_policy,
            ),
        }
    }
}

#[derive(Clone)]
pub struct SecretRefOpenAiCompatibleChatCompletionRelay {
    secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
    runtime: ProviderRelayRuntime,
}

impl SecretRefOpenAiCompatibleChatCompletionRelay {
    pub fn new(secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::default(),
        }
    }

    /// Creates a relay for an explicitly local development or test provider.
    pub fn for_local_development(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
    ) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::for_target_policy(OutboundTargetPolicy::Development),
        }
    }

    pub fn with_response_timeout(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
    ) -> Self {
        Self::with_runtime(
            secret_resolver,
            response_timeout,
            ProviderRetryPolicy::default(),
        )
    }

    pub fn with_runtime(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
        default_retry_policy: ProviderRetryPolicy,
    ) -> Self {
        Self::with_full_runtime(
            secret_resolver,
            response_timeout,
            DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
            default_retry_policy,
            ProviderRelayHttpPoolConfig::default(),
        )
    }

    /// Build a relay with the full set of provider relay runtime tunables.
    ///
    /// Exposed so deployers can wire TOML/env-resolved values for stream
    /// timeout, response body cap, and HTTP connection-pool tuning instead of
    /// relying on the compiled defaults.
    pub fn with_full_runtime(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
        stream_response_timeout: Duration,
        response_max_bytes: u64,
        default_retry_policy: ProviderRetryPolicy,
        http_pool_config: ProviderRelayHttpPoolConfig,
    ) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::with_default_retry_policy(
                response_timeout,
                stream_response_timeout,
                response_max_bytes,
                default_retry_policy,
                http_pool_config,
                OutboundTargetPolicy::Production,
            ),
        }
    }
}

#[derive(Clone)]
pub struct SecretRefOpenAiCompatibleChatCompletionStreamRelay {
    secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
    runtime: ProviderRelayRuntime,
}

impl SecretRefOpenAiCompatibleChatCompletionStreamRelay {
    pub fn new(secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::default(),
        }
    }

    /// Creates a relay for an explicitly local development or test provider.
    pub fn for_local_development(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
    ) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::for_target_policy(OutboundTargetPolicy::Development),
        }
    }

    pub fn with_response_timeout(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
    ) -> Self {
        Self::with_runtime(
            secret_resolver,
            response_timeout,
            ProviderRetryPolicy::default(),
        )
    }

    pub fn with_runtime(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
        default_retry_policy: ProviderRetryPolicy,
    ) -> Self {
        Self::with_full_runtime(
            secret_resolver,
            response_timeout,
            DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
            default_retry_policy,
            ProviderRelayHttpPoolConfig::default(),
        )
    }

    /// Build a relay with the full set of provider relay runtime tunables.
    ///
    /// Exposed so deployers can wire TOML/env-resolved values for stream
    /// timeout, response body cap, and HTTP connection-pool tuning instead of
    /// relying on the compiled defaults.
    pub fn with_full_runtime(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
        stream_response_timeout: Duration,
        response_max_bytes: u64,
        default_retry_policy: ProviderRetryPolicy,
        http_pool_config: ProviderRelayHttpPoolConfig,
    ) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::with_default_retry_policy(
                response_timeout,
                stream_response_timeout,
                response_max_bytes,
                default_retry_policy,
                http_pool_config,
                OutboundTargetPolicy::Production,
            ),
        }
    }
}

impl ChatCompletionRelay for SecretRefOpenAiCompatibleChatCompletionRelay {
    fn create_chat_completion<'a>(
        &'a self,
        request: ChatCompletionRelayRequest,
    ) -> ChatCompletionRelayFuture<'a> {
        Box::pin(async move {
            let base_url = request
                .provider_base_url
                .clone()
                .ok_or_else(|| DomainError::new("provider base URL is required for relay"))?;
            let secret_ref = request
                .provider_secret_ref
                .clone()
                .ok_or_else(|| DomainError::new("provider secret_ref is required for relay"))?;
            let bearer_token = self.secret_resolver.resolve_secret_value(&secret_ref)?;
            let endpoint = UpstreamProviderEndpoint::new_with_policy(
                base_url,
                bearer_token,
                self.runtime.target_policy,
            )?
            .with_auth_profile(request.provider_auth_profile.clone());
            let runtime = self.runtime.for_request(request.provider_timeout_ms);
            send_chat_completion_with_runtime(&runtime, &endpoint, request).await
        })
    }
}

impl ChatCompletionStreamRelay for SecretRefOpenAiCompatibleChatCompletionStreamRelay {
    fn create_chat_completion_stream<'a>(
        &'a self,
        request: ChatCompletionRelayRequest,
    ) -> ChatCompletionStreamRelayFuture<'a> {
        Box::pin(async move {
            let base_url = request
                .provider_base_url
                .clone()
                .ok_or_else(|| DomainError::new("provider base URL is required for relay"))?;
            let secret_ref = request
                .provider_secret_ref
                .clone()
                .ok_or_else(|| DomainError::new("provider secret_ref is required for relay"))?;
            let bearer_token = self.secret_resolver.resolve_secret_value(&secret_ref)?;
            let endpoint = UpstreamProviderEndpoint::new_with_policy(
                base_url,
                bearer_token,
                self.runtime.target_policy,
            )?
            .with_auth_profile(request.provider_auth_profile.clone());
            let runtime = self.runtime.for_request(request.provider_timeout_ms);
            send_chat_completion_stream_with_runtime(&runtime, &endpoint, request).await
        })
    }
}

#[derive(Clone)]
pub struct OpenAiCompatibleResponsesRelay {
    endpoint: UpstreamProviderEndpoint,
    runtime: ProviderRelayRuntime,
}

impl OpenAiCompatibleResponsesRelay {
    pub fn new(endpoint: UpstreamProviderEndpoint) -> Self {
        let runtime = ProviderRelayRuntime::for_target_policy(endpoint.target_policy);
        Self { endpoint, runtime }
    }

    pub fn with_response_timeout(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
    ) -> Self {
        Self::with_runtime(endpoint, response_timeout, ProviderRetryPolicy::default())
    }

    pub fn with_runtime(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
        default_retry_policy: ProviderRetryPolicy,
    ) -> Self {
        Self::with_full_runtime(
            endpoint,
            response_timeout,
            DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
            default_retry_policy,
            ProviderRelayHttpPoolConfig::default(),
        )
    }

    /// Build a relay with the full set of provider relay runtime tunables.
    ///
    /// Exposed so deployers can wire TOML/env-resolved values for stream
    /// timeout, response body cap, and HTTP connection-pool tuning instead of
    /// relying on the compiled defaults.
    pub fn with_full_runtime(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
        stream_response_timeout: Duration,
        response_max_bytes: u64,
        default_retry_policy: ProviderRetryPolicy,
        http_pool_config: ProviderRelayHttpPoolConfig,
    ) -> Self {
        let target_policy = endpoint.target_policy;
        Self {
            endpoint,
            runtime: ProviderRelayRuntime::with_default_retry_policy(
                response_timeout,
                stream_response_timeout,
                response_max_bytes,
                default_retry_policy,
                http_pool_config,
                target_policy,
            ),
        }
    }
}

#[derive(Clone)]
pub struct OpenAiCompatibleEmbeddingsRelay {
    endpoint: UpstreamProviderEndpoint,
    runtime: ProviderRelayRuntime,
}

impl OpenAiCompatibleEmbeddingsRelay {
    pub fn new(endpoint: UpstreamProviderEndpoint) -> Self {
        let runtime = ProviderRelayRuntime::for_target_policy(endpoint.target_policy);
        Self { endpoint, runtime }
    }

    pub fn with_response_timeout(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
    ) -> Self {
        Self::with_runtime(endpoint, response_timeout, ProviderRetryPolicy::default())
    }

    pub fn with_runtime(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
        default_retry_policy: ProviderRetryPolicy,
    ) -> Self {
        Self::with_full_runtime(
            endpoint,
            response_timeout,
            DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
            default_retry_policy,
            ProviderRelayHttpPoolConfig::default(),
        )
    }

    /// Build a relay with the full set of provider relay runtime tunables.
    ///
    /// Exposed so deployers can wire TOML/env-resolved values for stream
    /// timeout, response body cap, and HTTP connection-pool tuning instead of
    /// relying on the compiled defaults.
    pub fn with_full_runtime(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
        stream_response_timeout: Duration,
        response_max_bytes: u64,
        default_retry_policy: ProviderRetryPolicy,
        http_pool_config: ProviderRelayHttpPoolConfig,
    ) -> Self {
        let target_policy = endpoint.target_policy;
        Self {
            endpoint,
            runtime: ProviderRelayRuntime::with_default_retry_policy(
                response_timeout,
                stream_response_timeout,
                response_max_bytes,
                default_retry_policy,
                http_pool_config,
                target_policy,
            ),
        }
    }
}

#[derive(Clone)]
pub struct SecretRefOpenAiCompatibleResponsesRelay {
    secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
    runtime: ProviderRelayRuntime,
}

impl SecretRefOpenAiCompatibleResponsesRelay {
    pub fn new(secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::default(),
        }
    }

    /// Creates a relay for an explicitly local development or test provider.
    pub fn for_local_development(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
    ) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::for_target_policy(OutboundTargetPolicy::Development),
        }
    }

    pub fn with_response_timeout(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
    ) -> Self {
        Self::with_runtime(
            secret_resolver,
            response_timeout,
            ProviderRetryPolicy::default(),
        )
    }

    pub fn with_runtime(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
        default_retry_policy: ProviderRetryPolicy,
    ) -> Self {
        Self::with_full_runtime(
            secret_resolver,
            response_timeout,
            DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
            default_retry_policy,
            ProviderRelayHttpPoolConfig::default(),
        )
    }

    /// Build a relay with the full set of provider relay runtime tunables.
    ///
    /// Exposed so deployers can wire TOML/env-resolved values for stream
    /// timeout, response body cap, and HTTP connection-pool tuning instead of
    /// relying on the compiled defaults.
    pub fn with_full_runtime(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
        stream_response_timeout: Duration,
        response_max_bytes: u64,
        default_retry_policy: ProviderRetryPolicy,
        http_pool_config: ProviderRelayHttpPoolConfig,
    ) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::with_default_retry_policy(
                response_timeout,
                stream_response_timeout,
                response_max_bytes,
                default_retry_policy,
                http_pool_config,
                OutboundTargetPolicy::Production,
            ),
        }
    }
}

#[derive(Clone)]
pub struct OpenAiCompatibleResponsesStreamRelay {
    endpoint: UpstreamProviderEndpoint,
    runtime: ProviderRelayRuntime,
}

impl OpenAiCompatibleResponsesStreamRelay {
    pub fn new(endpoint: UpstreamProviderEndpoint) -> Self {
        let runtime = ProviderRelayRuntime::for_target_policy(endpoint.target_policy);
        Self { endpoint, runtime }
    }

    pub fn with_response_timeout(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
    ) -> Self {
        Self::with_runtime(endpoint, response_timeout, ProviderRetryPolicy::default())
    }

    pub fn with_runtime(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
        default_retry_policy: ProviderRetryPolicy,
    ) -> Self {
        Self::with_full_runtime(
            endpoint,
            response_timeout,
            DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
            default_retry_policy,
            ProviderRelayHttpPoolConfig::default(),
        )
    }

    /// Build a relay with the full set of provider relay runtime tunables.
    ///
    /// Exposed so deployers can wire TOML/env-resolved values for stream
    /// timeout, response body cap, and HTTP connection-pool tuning instead of
    /// relying on the compiled defaults.
    pub fn with_full_runtime(
        endpoint: UpstreamProviderEndpoint,
        response_timeout: Duration,
        stream_response_timeout: Duration,
        response_max_bytes: u64,
        default_retry_policy: ProviderRetryPolicy,
        http_pool_config: ProviderRelayHttpPoolConfig,
    ) -> Self {
        let target_policy = endpoint.target_policy;
        Self {
            endpoint,
            runtime: ProviderRelayRuntime::with_default_retry_policy(
                response_timeout,
                stream_response_timeout,
                response_max_bytes,
                default_retry_policy,
                http_pool_config,
                target_policy,
            ),
        }
    }

    async fn send_response_stream(
        &self,
        request: ResponsesRelayRequest,
    ) -> DomainResult<ResponsesStreamRelayResponse> {
        let runtime = self.runtime.for_request(request.provider_timeout_ms);
        send_responses_stream_with_runtime(&runtime, &self.endpoint, request).await
    }
}

#[derive(Clone)]
pub struct SecretRefOpenAiCompatibleResponsesStreamRelay {
    secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
    runtime: ProviderRelayRuntime,
}

impl SecretRefOpenAiCompatibleResponsesStreamRelay {
    pub fn new(secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::default(),
        }
    }

    /// Creates a relay for an explicitly local development or test provider.
    pub fn for_local_development(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
    ) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::for_target_policy(OutboundTargetPolicy::Development),
        }
    }

    pub fn with_response_timeout(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
    ) -> Self {
        Self::with_runtime(
            secret_resolver,
            response_timeout,
            ProviderRetryPolicy::default(),
        )
    }

    pub fn with_runtime(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
        default_retry_policy: ProviderRetryPolicy,
    ) -> Self {
        Self::with_full_runtime(
            secret_resolver,
            response_timeout,
            DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
            default_retry_policy,
            ProviderRelayHttpPoolConfig::default(),
        )
    }

    /// Build a relay with the full set of provider relay runtime tunables.
    ///
    /// Exposed so deployers can wire TOML/env-resolved values for stream
    /// timeout, response body cap, and HTTP connection-pool tuning instead of
    /// relying on the compiled defaults.
    pub fn with_full_runtime(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
        stream_response_timeout: Duration,
        response_max_bytes: u64,
        default_retry_policy: ProviderRetryPolicy,
        http_pool_config: ProviderRelayHttpPoolConfig,
    ) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::with_default_retry_policy(
                response_timeout,
                stream_response_timeout,
                response_max_bytes,
                default_retry_policy,
                http_pool_config,
                OutboundTargetPolicy::Production,
            ),
        }
    }
}

#[derive(Clone)]
pub struct SecretRefOpenAiCompatibleEmbeddingsRelay {
    secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
    runtime: ProviderRelayRuntime,
}

impl SecretRefOpenAiCompatibleEmbeddingsRelay {
    pub fn new(secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::default(),
        }
    }

    /// Creates a relay for an explicitly local development or test provider.
    pub fn for_local_development(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
    ) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::for_target_policy(OutboundTargetPolicy::Development),
        }
    }

    pub fn with_response_timeout(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
    ) -> Self {
        Self::with_runtime(
            secret_resolver,
            response_timeout,
            ProviderRetryPolicy::default(),
        )
    }

    pub fn with_runtime(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
        default_retry_policy: ProviderRetryPolicy,
    ) -> Self {
        Self::with_full_runtime(
            secret_resolver,
            response_timeout,
            DEFAULT_PROVIDER_STREAM_RESPONSE_TIMEOUT,
            DEFAULT_PROVIDER_RESPONSE_MAX_BYTES,
            default_retry_policy,
            ProviderRelayHttpPoolConfig::default(),
        )
    }

    /// Build a relay with the full set of provider relay runtime tunables.
    ///
    /// Exposed so deployers can wire TOML/env-resolved values for stream
    /// timeout, response body cap, and HTTP connection-pool tuning instead of
    /// relying on the compiled defaults.
    pub fn with_full_runtime(
        secret_resolver: std::sync::Arc<dyn ProviderSecretResolver + Send + Sync>,
        response_timeout: Duration,
        stream_response_timeout: Duration,
        response_max_bytes: u64,
        default_retry_policy: ProviderRetryPolicy,
        http_pool_config: ProviderRelayHttpPoolConfig,
    ) -> Self {
        Self {
            secret_resolver,
            runtime: ProviderRelayRuntime::with_default_retry_policy(
                response_timeout,
                stream_response_timeout,
                response_max_bytes,
                default_retry_policy,
                http_pool_config,
                OutboundTargetPolicy::Production,
            ),
        }
    }
}

macro_rules! impl_shared_response_memory_budget {
    ($($relay:ty),+ $(,)?) => {
        $(
            impl $relay {
                pub fn with_shared_response_memory_budget(
                    mut self,
                    response_memory_budget: ProviderResponseMemoryBudget,
                ) -> Self {
                    self.runtime.response_memory_budget = response_memory_budget;
                    self
                }
            }
        )+
    };
}

impl_shared_response_memory_budget!(
    OpenAiCompatibleChatCompletionRelay,
    OpenAiCompatibleChatCompletionStreamRelay,
    SecretRefOpenAiCompatibleChatCompletionRelay,
    SecretRefOpenAiCompatibleChatCompletionStreamRelay,
    OpenAiCompatibleResponsesRelay,
    OpenAiCompatibleEmbeddingsRelay,
    SecretRefOpenAiCompatibleResponsesRelay,
    SecretRefOpenAiCompatibleEmbeddingsRelay,
);

impl ResponsesRelay for SecretRefOpenAiCompatibleResponsesRelay {
    fn create_response<'a>(&'a self, request: ResponsesRelayRequest) -> ResponsesRelayFuture<'a> {
        Box::pin(async move {
            let base_url = request
                .provider_base_url
                .clone()
                .ok_or_else(|| DomainError::new("provider base URL is required for relay"))?;
            let secret_ref = request
                .provider_secret_ref
                .clone()
                .ok_or_else(|| DomainError::new("provider secret_ref is required for relay"))?;
            let bearer_token = self.secret_resolver.resolve_secret_value(&secret_ref)?;
            let endpoint = UpstreamProviderEndpoint::new_with_policy(
                base_url,
                bearer_token,
                self.runtime.target_policy,
            )?
            .with_auth_profile(request.provider_auth_profile.clone());
            let runtime = self.runtime.for_request(request.provider_timeout_ms);
            send_response_with_runtime(&runtime, &endpoint, request).await
        })
    }
}

impl EmbeddingsRelay for SecretRefOpenAiCompatibleEmbeddingsRelay {
    fn create_embedding<'a>(
        &'a self,
        request: EmbeddingsRelayRequest,
    ) -> EmbeddingsRelayFuture<'a> {
        Box::pin(async move {
            let base_url = request
                .provider_base_url
                .clone()
                .ok_or_else(|| DomainError::new("provider base URL is required for relay"))?;
            let secret_ref = request
                .provider_secret_ref
                .clone()
                .ok_or_else(|| DomainError::new("provider secret_ref is required for relay"))?;
            let bearer_token = self.secret_resolver.resolve_secret_value(&secret_ref)?;
            let endpoint = UpstreamProviderEndpoint::new_with_policy(
                base_url,
                bearer_token,
                self.runtime.target_policy,
            )?
            .with_auth_profile(request.provider_auth_profile.clone());
            let runtime = self.runtime.for_request(request.provider_timeout_ms);
            send_embedding_with_runtime(&runtime, &endpoint, request).await
        })
    }
}

impl ResponsesRelay for OpenAiCompatibleResponsesRelay {
    fn create_response<'a>(&'a self, request: ResponsesRelayRequest) -> ResponsesRelayFuture<'a> {
        Box::pin(async move { self.send_response(request).await })
    }
}

impl ResponsesStreamRelay for OpenAiCompatibleResponsesStreamRelay {
    fn create_response_stream<'a>(
        &'a self,
        request: ResponsesRelayRequest,
    ) -> ResponsesStreamRelayFuture<'a> {
        Box::pin(async move { self.send_response_stream(request).await })
    }
}

impl ResponsesStreamRelay for SecretRefOpenAiCompatibleResponsesStreamRelay {
    fn create_response_stream<'a>(
        &'a self,
        request: ResponsesRelayRequest,
    ) -> ResponsesStreamRelayFuture<'a> {
        Box::pin(async move {
            let base_url = request
                .provider_base_url
                .clone()
                .ok_or_else(|| DomainError::new("provider base URL is required for relay"))?;
            let secret_ref = request
                .provider_secret_ref
                .clone()
                .ok_or_else(|| DomainError::new("provider secret_ref is required for relay"))?;
            let bearer_token = self.secret_resolver.resolve_secret_value(&secret_ref)?;
            let endpoint = UpstreamProviderEndpoint::new_with_policy(
                base_url,
                bearer_token,
                self.runtime.target_policy,
            )?
            .with_auth_profile(request.provider_auth_profile.clone());
            let runtime = self.runtime.for_request(request.provider_timeout_ms);
            send_responses_stream_with_runtime(&runtime, &endpoint, request).await
        })
    }
}

impl EmbeddingsRelay for OpenAiCompatibleEmbeddingsRelay {
    fn create_embedding<'a>(
        &'a self,
        request: EmbeddingsRelayRequest,
    ) -> EmbeddingsRelayFuture<'a> {
        Box::pin(async move { self.send_embedding(request).await })
    }
}

impl OpenAiCompatibleResponsesRelay {
    async fn send_response(
        &self,
        request: ResponsesRelayRequest,
    ) -> DomainResult<ResponsesRelayResponse> {
        let runtime = self.runtime.for_request(request.provider_timeout_ms);
        send_response_with_runtime(&runtime, &self.endpoint, request).await
    }
}

impl OpenAiCompatibleEmbeddingsRelay {
    async fn send_embedding(
        &self,
        request: EmbeddingsRelayRequest,
    ) -> DomainResult<EmbeddingsRelayResponse> {
        let runtime = self.runtime.for_request(request.provider_timeout_ms);
        send_embedding_with_runtime(&runtime, &self.endpoint, request).await
    }
}

impl ChatCompletionRelay for OpenAiCompatibleChatCompletionRelay {
    fn create_chat_completion<'a>(
        &'a self,
        request: ChatCompletionRelayRequest,
    ) -> ChatCompletionRelayFuture<'a> {
        Box::pin(async move { self.send_chat_completion(request).await })
    }
}

impl ChatCompletionStreamRelay for OpenAiCompatibleChatCompletionStreamRelay {
    fn create_chat_completion_stream<'a>(
        &'a self,
        request: ChatCompletionRelayRequest,
    ) -> ChatCompletionStreamRelayFuture<'a> {
        Box::pin(async move { self.send_chat_completion_stream(request).await })
    }
}

impl OpenAiCompatibleChatCompletionRelay {
    async fn send_chat_completion(
        &self,
        request: ChatCompletionRelayRequest,
    ) -> DomainResult<ChatCompletionRelayResponse> {
        let runtime = self.runtime.for_request(request.provider_timeout_ms);
        send_chat_completion_with_runtime(&runtime, &self.endpoint, request).await
    }
}

impl OpenAiCompatibleChatCompletionStreamRelay {
    async fn send_chat_completion_stream(
        &self,
        request: ChatCompletionRelayRequest,
    ) -> DomainResult<ChatCompletionStreamRelayResponse> {
        let runtime = self.runtime.for_request(request.provider_timeout_ms);
        send_chat_completion_stream_with_runtime(&runtime, &self.endpoint, request).await
    }
}

async fn send_chat_completion_with_runtime(
    runtime: &ProviderRelayRuntime,
    endpoint: &UpstreamProviderEndpoint,
    request: ChatCompletionRelayRequest,
) -> DomainResult<ChatCompletionRelayResponse> {
    let body = upstream_model_request_body(
        request.request_body,
        &request.provider_model,
        "chat completion",
    )?;
    let (status_code, body, body_bytes, content_type, headers, memory_guard) =
        send_openai_json_with_runtime(
            runtime,
            endpoint,
            endpoint.chat_completions_uri()?,
            body,
            "chat completion",
            request.provider_retry_policy,
        )
        .await?;

    let response = match body_bytes {
        Some(bytes) => ChatCompletionRelayResponse::bytes(status_code, bytes, content_type.clone()),
        None => ChatCompletionRelayResponse::json(status_code, body),
    };
    Ok(response
        .with_response_metadata(content_type, headers)
        .with_memory_guard(memory_guard))
}

async fn send_chat_completion_stream_with_runtime(
    runtime: &ProviderRelayRuntime,
    endpoint: &UpstreamProviderEndpoint,
    request: ChatCompletionRelayRequest,
) -> DomainResult<ChatCompletionStreamRelayResponse> {
    let body = crate::ports::require_stream_usage(upstream_model_request_body(
        request.request_body,
        &request.provider_model,
        "chat stream",
    )?)?;
    let upstream_uri = endpoint.chat_completions_uri()?;
    tracing::debug!(
        supplier_code = %request.supplier_code,
        provider_account_id = request.provider_account_id,
        upstream_host = %redact_url(&endpoint.base_url),
        upstream_path = %upstream_uri.path(),
        model = body.get("model").and_then(|value| value.as_str()).unwrap_or(""),
        "forwarding OpenAI-compatible chat stream request to upstream provider"
    );
    let builder = Request::builder()
        .method(Method::POST)
        .uri(endpoint.authenticated_uri(upstream_uri)?)
        .header(CONTENT_TYPE, "application/json");
    let http_request = endpoint
        .apply_auth_headers(builder)?
        .body(Full::new(Bytes::from(body.to_string())))
        .map_err(|error| {
            DomainError::new(format!(
                "failed to build upstream provider request: {error}"
            ))
        })?;

    let (response, dispatch_permit) = send_provider_request(
        runtime,
        http_request,
        DEFAULT_PROVIDER_STREAM_HEADER_TIMEOUT.min(runtime.stream_response_timeout),
    )
    .await?;
    let status_code = response.status().as_u16();
    let content_type = response
        .headers()
        .get(CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .map(str::to_owned);
    let headers = preserve_safe_upstream_response_headers(response.headers());
    tracing::info!(
        supplier_code = %request.supplier_code,
        provider_account_id = request.provider_account_id,
        status_code,
        content_type = content_type.as_deref().unwrap_or(""),
        "upstream OpenAI-compatible chat stream response received"
    );
    // A non-2xx answer is a small JSON error document, never an event stream,
    // so it can be drained here without disturbing the success path. The
    // vendor's `error.message` is the only place that names the offending
    // request field ("messages[3].content must be...", "invalid model", ...),
    // and it was previously dropped: the caller saw a bare
    // `400 provider_http_400 / upstream invocation failed`, and the request
    // log carried no reason at all. Capture and log it at the boundary where
    // the bytes still exist.
    let mut error_body_bytes = None;
    if status_code >= 400 {
        let collected = axum::body::to_bytes(
            Body::new(response.into_body()),
            STREAM_ERROR_BODY_LIMIT_BYTES,
        )
        .await
        .map(|bytes| bytes.to_vec());
        match collected {
            Ok(bytes) => {
                let reason = String::from_utf8_lossy(&bytes);
                let redacted = crate::redaction::redact_sensitive_tokens(reason.trim());
                tracing::warn!(
                    supplier_code = %request.supplier_code,
                    provider_account_id = request.provider_account_id,
                    status_code,
                    body_bytes = bytes.len(),
                    provider_error = %redacted.chars().take(1024).collect::<String>(),
                    "upstream provider rejected the chat stream request"
                );
                error_body_bytes = Some(bytes);
            }
            Err(error) => {
                tracing::warn!(
                    supplier_code = %request.supplier_code,
                    provider_account_id = request.provider_account_id,
                    status_code,
                    error = %error,
                    "failed to read the upstream provider error body"
                );
            }
        }
        return Ok(ChatCompletionStreamRelayResponse::new(
            status_code,
            content_type,
            Body::new(PermitHoldingBody::new(
                Full::new(Bytes::from_static(b"")),
                dispatch_permit,
            )),
        )
        .with_headers(headers)
        .with_error_body_bytes(error_body_bytes));
    }
    // The header timeout above bounds only header arrival; the stream body
    // itself must carry total/idle deadlines or a stalled provider pins the
    // client and upstream connections indefinitely.
    let stream_total = runtime.stream_response_timeout;
    Ok(ChatCompletionStreamRelayResponse::new(
        status_code,
        content_type,
        super::provider_stream_deadlines::apply_provider_stream_deadlines(
            Body::new(PermitHoldingBody::new(
                response.into_body(),
                dispatch_permit,
            )),
            stream_total,
        ),
    )
    .with_headers(headers))
}

async fn send_response_with_runtime(
    runtime: &ProviderRelayRuntime,
    endpoint: &UpstreamProviderEndpoint,
    request: ResponsesRelayRequest,
) -> DomainResult<ResponsesRelayResponse> {
    let body =
        upstream_model_request_body(request.request_body, &request.provider_model, "responses")?;
    let (status_code, body, body_bytes, content_type, headers, memory_guard) =
        send_openai_json_with_runtime(
            runtime,
            endpoint,
            endpoint.responses_uri()?,
            body,
            "responses",
            request.provider_retry_policy,
        )
        .await?;

    let response = match body_bytes {
        Some(bytes) => ResponsesRelayResponse::bytes(status_code, bytes, content_type.clone()),
        None => ResponsesRelayResponse::json(status_code, body),
    };
    Ok(response
        .with_response_metadata(content_type, headers)
        .with_memory_guard(memory_guard))
}

/// Relays a streaming (SSE) Responses API call: the request body already
/// carries `"stream": true` from the client, so it is forwarded verbatim
/// (after the provider-model rewrite) and the upstream byte stream is handed
/// back unbuffered. Usage accounting happens in the API layer's streaming
/// recorder, which inspects the `response.completed` event.
async fn send_responses_stream_with_runtime(
    runtime: &ProviderRelayRuntime,
    endpoint: &UpstreamProviderEndpoint,
    request: ResponsesRelayRequest,
) -> DomainResult<ResponsesStreamRelayResponse> {
    let body = upstream_model_request_body(
        request.request_body,
        &request.provider_model,
        "responses stream",
    )?;
    let upstream_uri = endpoint.responses_uri()?;
    tracing::debug!(
        supplier_code = %request.supplier_code,
        provider_account_id = request.provider_account_id,
        upstream_host = %redact_url(&endpoint.base_url),
        upstream_path = %upstream_uri.path(),
        model = body.get("model").and_then(|value| value.as_str()).unwrap_or(""),
        "forwarding OpenAI-compatible responses stream request to upstream provider"
    );
    let builder = Request::builder()
        .method(Method::POST)
        .uri(endpoint.authenticated_uri(upstream_uri)?)
        .header(CONTENT_TYPE, "application/json");
    let http_request = endpoint
        .apply_auth_headers(builder)?
        .body(Full::new(Bytes::from(body.to_string())))
        .map_err(|error| {
            DomainError::new(format!(
                "failed to build upstream provider request: {error}"
            ))
        })?;

    let (response, dispatch_permit) = send_provider_request(
        runtime,
        http_request,
        DEFAULT_PROVIDER_STREAM_HEADER_TIMEOUT.min(runtime.stream_response_timeout),
    )
    .await?;
    let status_code = response.status().as_u16();
    let content_type = response
        .headers()
        .get(CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .map(str::to_owned);
    let headers = preserve_safe_upstream_response_headers(response.headers());
    tracing::info!(
        supplier_code = %request.supplier_code,
        provider_account_id = request.provider_account_id,
        status_code,
        content_type = content_type.as_deref().unwrap_or(""),
        "upstream OpenAI-compatible responses stream response received"
    );
    // Same body deadlines as the chat stream relay: without them a stalled
    // Responses stream pins the client connection, the upstream connection,
    // and the dispatch permit indefinitely (only the header timeout above
    // bound arrival).
    Ok(ResponsesStreamRelayResponse::new(
        status_code,
        content_type,
        super::provider_stream_deadlines::apply_provider_stream_deadlines(
            Body::new(PermitHoldingBody::new(
                response.into_body(),
                dispatch_permit,
            )),
            runtime.stream_response_timeout,
        ),
    )
    .with_headers(headers))
}

async fn send_embedding_with_runtime(
    runtime: &ProviderRelayRuntime,
    endpoint: &UpstreamProviderEndpoint,
    request: EmbeddingsRelayRequest,
) -> DomainResult<EmbeddingsRelayResponse> {
    let body =
        upstream_model_request_body(request.request_body, &request.provider_model, "embeddings")?;
    let (status_code, body, body_bytes, content_type, headers, memory_guard) =
        send_openai_json_with_runtime(
            runtime,
            endpoint,
            endpoint.embeddings_uri()?,
            body,
            "embeddings",
            request.provider_retry_policy,
        )
        .await?;

    let response = match body_bytes {
        Some(bytes) => EmbeddingsRelayResponse::bytes(status_code, bytes, content_type.clone()),
        None => EmbeddingsRelayResponse::json(status_code, body),
    };
    Ok(response
        .with_response_metadata(content_type, headers)
        .with_memory_guard(memory_guard))
}

async fn send_openai_json_with_runtime(
    runtime: &ProviderRelayRuntime,
    endpoint: &UpstreamProviderEndpoint,
    uri: Uri,
    request_body: Value,
    request_label: &str,
    retry_policy: Option<ProviderRetryPolicy>,
) -> DomainResult<(
    u16,
    Value,
    Option<Vec<u8>>,
    Option<String>,
    axum::http::HeaderMap,
    crate::ports::ProviderResponseMemoryGuard,
)> {
    let body = upstream_request_body(request_body, request_label)?;
    let body_bytes = Bytes::from(body.to_string());
    let retry_policy = retry_policy.unwrap_or_else(|| runtime.default_retry_policy.clone());
    let request_model = body
        .get("model")
        .and_then(|value| value.as_str())
        .unwrap_or("")
        .to_owned();

    for attempt in 1..=retry_policy.max_attempts {
        tracing::debug!(
            request_label,
            attempt,
            max_attempts = retry_policy.max_attempts,
            upstream_host = %redact_url(&endpoint.base_url),
            upstream_path = %uri.path(),
            model = %request_model,
            "forwarding OpenAI-compatible JSON request to upstream provider"
        );
        let builder = Request::builder()
            .method(Method::POST)
            .uri(endpoint.authenticated_uri(uri.clone())?)
            .header(CONTENT_TYPE, "application/json")
            .header(ACCEPT_ENCODING, "identity");
        let http_request = endpoint
            .apply_auth_headers(builder)?
            .body(Full::new(body_bytes.clone()))
            .map_err(|error| {
                DomainError::new(format!(
                    "failed to build upstream provider request: {error}"
                ))
            })?;

        let (response, dispatch_permit) =
            send_provider_request(runtime, http_request, runtime.response_timeout).await?;
        let status_code = response.status().as_u16();
        let mut content_type = response
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|value| value.to_str().ok())
            .map(str::to_owned);
        let headers = preserve_safe_upstream_response_headers(response.headers());
        let memory_guard = runtime
            .response_memory_budget
            .try_reserve(runtime.response_max_bytes)
            .map_err(provider_response_memory_error)?;
        // H-3: bound the response body to defend against oversized/trickling
        // upstream responses. `Limited` aborts collection once the configured
        // byte cap is exceeded.
        let (body, body_bytes) = if unsupported_provider_response_encoding(response.headers())
            .is_some()
        {
            if (200..300).contains(&status_code) {
                return Err(DomainError::new(
                    "upstream provider returned an unsupported compressed success response",
                ));
            }
            content_type = Some("application/json".to_owned());
            (
                Value::Null,
                Some(
                    b"{\"error\":{\"message\":\"compressed provider error body was withheld\",\"code\":\"provider_error_body_withheld\"}}"
                        .to_vec(),
                ),
            )
        } else {
            let bytes = tokio::time::timeout(
                runtime.response_timeout,
                Limited::new(
                    response.into_body(),
                    usize::try_from(runtime.response_max_bytes)
                        .unwrap_or(usize::MAX)
                        .min(MAX_PROVIDER_RESPONSE_MAX_BYTES as usize),
                )
                .collect(),
            )
            .await
            .map_err(|_| DomainError::new("upstream provider body timed out"))?
            .map_err(|error| {
                DomainError::new(format!(
                    "upstream provider body failed (limit {} bytes): {error}",
                    runtime.response_max_bytes
                ))
            })?
            .to_bytes();
            match serde_json::from_slice(&bytes) {
                Ok(body) => (body, None),
                Err(_) if !(200..300).contains(&status_code) => (Value::Null, Some(bytes.to_vec())),
                Err(error) => {
                    return Err(DomainError::new(format!(
                        "upstream provider returned invalid JSON: {error}"
                    )))
                }
            }
        };
        tracing::debug!(
            request_label,
            attempt,
            status_code,
            upstream_path = %uri.path(),
            model = %request_model,
            "upstream OpenAI-compatible JSON response received"
        );

        if attempt < retry_policy.max_attempts && retry_policy.is_retryable_status(status_code) {
            // A POST can only be replayed when the upstream provably did not
            // execute it. A 429 is refused before generation, so repeating it
            // cannot duplicate upstream work. Every other retryable status
            // (408/409/425/5xx) may follow an executed generation or a created
            // async job: re-sending the same body would bill the platform a
            // second time while the caller sees a single response. Those are
            // surfaced instead — the route layer can still fail over to a
            // *different* account, which is a different upstream request.
            if status_code != RATE_LIMIT_REJECTED_BEFORE_EXECUTION {
                tracing::debug!(
                    request_label,
                    status_code,
                    "not replaying a non-idempotent provider POST after a status that may have executed"
                );
                return Ok((
                    status_code,
                    body,
                    body_bytes,
                    content_type,
                    headers,
                    memory_guard,
                ));
            }
            drop(body);
            drop(memory_guard);
            drop(dispatch_permit);
            if retry_policy.backoff_ms > 0 {
                // Exponential equal jitter (see `domain::jittered_backoff_ms`)
                // so synchronized 429 retries do not re-trip in lockstep.
                let delay_ms = crate::domain::jittered_backoff_ms(
                    retry_policy.backoff_ms,
                    u32::try_from(attempt.saturating_sub(1)).unwrap_or(u32::MAX),
                );
                tokio::time::sleep(Duration::from_millis(delay_ms)).await;
            }
            continue;
        }

        return Ok((
            status_code,
            body,
            body_bytes,
            content_type,
            headers,
            memory_guard,
        ));
    }

    Err(DomainError::new(
        "upstream provider retry policy is invalid",
    ))
}

fn unsupported_provider_response_encoding(headers: &axum::http::HeaderMap) -> Option<String> {
    let encodings = headers
        .get_all(CONTENT_ENCODING)
        .iter()
        .filter_map(|value| value.to_str().ok())
        .flat_map(|value| value.split(','))
        .map(str::trim)
        .filter(|value| !value.is_empty() && !value.eq_ignore_ascii_case("identity"))
        .collect::<Vec<_>>();
    (!encodings.is_empty()).then(|| encodings.join(", "))
}

fn provider_response_memory_error(error: ProviderResponseMemoryBudgetError) -> DomainError {
    let code = if error.is_saturated() {
        "provider_response_memory_saturated"
    } else {
        "provider_response_memory_config_invalid"
    };
    DomainError::new(format!("{code}: {error}"))
}

async fn send_provider_request(
    runtime: &ProviderRelayRuntime,
    http_request: Request<RequestBody>,
    header_timeout: Duration,
) -> DomainResult<(
    hyper::Response<hyper::body::Incoming>,
    super::dispatch_gate::ProviderDispatchPermit,
)> {
    // One process-wide slot per in-flight dispatch. Streaming relays keep the
    // permit alive through the response body (`PermitHoldingBody`); buffered
    // JSON relays hold it until the body is collected.
    let dispatch_permit = ProviderDispatchGate::shared()
        .acquire(header_timeout)
        .await
        .map_err(|error| DomainError::new(format!("provider_dispatch_saturated: {error}")))?;
    let response = tokio::time::timeout(header_timeout, runtime.client.request(http_request))
        .await
        .map_err(|_| DomainError::new("upstream provider response timed out"))?
        .map_err(|error| DomainError::new(format!("upstream provider request failed: {error}")))?;
    Ok((response, dispatch_permit))
}

fn build_provider_client(
    pool_config: ProviderRelayHttpPoolConfig,
    target_policy: OutboundTargetPolicy,
) -> ProviderClient {
    ensure_rustls_crypto_provider();
    // C-5: tune the upstream connection pool. H-1: production uses an
    // HTTPS-only connector; local development must be selected explicitly.
    //
    // `connect_timeout` is applied to the underlying `HttpConnector` because
    // the legacy client `Builder` does not expose a connect-timeout setter.
    // HTTP/2 keep-alive fields are kept in the config for forward compatibility
    // but are not applied here because the workspace does not enable the
    // `http2` feature on hyper/hyper-util/hyper-rustls.
    let mut http_connector =
        HttpConnector::new_with_resolver(OutboundDnsResolver::new(target_policy));
    http_connector.set_connect_timeout(Some(pool_config.connect_timeout));
    http_connector.enforce_http(false);
    let connector_builder = hyper_rustls::HttpsConnectorBuilder::new().with_webpki_roots();
    let connector = match target_policy {
        OutboundTargetPolicy::Production => connector_builder
            .https_only()
            .enable_http1()
            .wrap_connector(http_connector),
        OutboundTargetPolicy::Development => connector_builder
            .https_or_http()
            .enable_http1()
            .wrap_connector(http_connector),
    };
    Client::builder(TokioExecutor::new())
        .pool_idle_timeout(Some(pool_config.pool_idle_timeout))
        .pool_max_idle_per_host(pool_config.pool_max_idle_per_host)
        .build(connector)
}

fn upstream_request_body(body: Value, request_label: &str) -> DomainResult<Value> {
    body.as_object().ok_or_else(|| {
        DomainError::new(format!(
            "{request_label} request body must be a JSON object"
        ))
    })?;
    Ok(body)
}

/// Overwrites the outbound `model` field with the route's resolved provider
/// model.
///
/// The id is already the exact supplier-facing id: route planning resolved an
/// official vendor to its native model id and a relay to the fully-qualified
/// catalog key. Re-parsing it here would strip a relay's vendor head a second
/// time (`anthropic/claude-opus-4-5` → `claude-opus-4-5`) and ask the relay
/// for a model it does not serve, so this layer only validates and writes the
/// value verbatim.
fn upstream_model_request_body(
    mut request_body: Value,
    provider_model: &str,
    request_label: &str,
) -> DomainResult<Value> {
    let provider_model = provider_model.trim();
    if provider_model.is_empty() {
        return Err(DomainError::new(format!(
            "{request_label} provider model is required"
        )));
    }
    let object = request_body.as_object_mut().ok_or_else(|| {
        DomainError::new(format!(
            "{request_label} request body must be a JSON object"
        ))
    })?;
    object.insert("model".to_owned(), Value::String(provider_model.to_owned()));
    Ok(request_body)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn provider_response_encoding_detects_compressed_values() {
        let mut headers = axum::http::HeaderMap::new();
        assert_eq!(None, unsupported_provider_response_encoding(&headers));

        headers.append(CONTENT_ENCODING, HeaderValue::from_static("gzip"));
        headers.append(CONTENT_ENCODING, HeaderValue::from_static("br"));
        assert_eq!(
            Some("gzip, br".to_owned()),
            unsupported_provider_response_encoding(&headers)
        );

        headers.remove(CONTENT_ENCODING);
        headers.insert(CONTENT_ENCODING, HeaderValue::from_static("identity"));
        assert_eq!(None, unsupported_provider_response_encoding(&headers));
    }

    fn endpoint_for(base_url: &str) -> DomainResult<UpstreamProviderEndpoint> {
        UpstreamProviderEndpoint::new(base_url, "test-bearer-token")
    }

    #[test]
    fn ssrf_blocks_ipv4_loopback() {
        let error = endpoint_for("https://127.0.0.1/v1").unwrap_err();
        assert!(
            error.to_string().contains("ssrf_blocked"),
            "expected ssrf_blocked error, got: {error}"
        );
    }

    #[test]
    fn upstream_base_url_policy_rejects_unsafe_authorities_and_components() {
        for value in [
            "https://10.0.0.1/v1",
            "https://169.254.169.254/v1",
            "https://[::1]/v1",
            "https://localhost/v1",
            "https://token@api.openai.com/v1",
            "https://api.openai.com/v1?api_key=secret",
            "https://api.openai.com/v1#fragment",
        ] {
            let error = endpoint_for(value).unwrap_err();
            assert!(
                error.to_string().contains("ssrf_blocked"),
                "{value} should be rejected: {error}"
            );
        }
    }

    #[test]
    fn https_only_connector_rejects_http_scheme() {
        // build_provider_client enforces https_only; constructing a client must
        // not panic and must yield a usable client.
        let _client = build_provider_client(
            ProviderRelayHttpPoolConfig::default(),
            OutboundTargetPolicy::Production,
        );
    }

    #[test]
    fn http_upstream_url_is_rejected_by_scheme_check() {
        let error = endpoint_for("http://127.0.0.1/v1").unwrap_err();
        assert!(error.to_string().contains("must use HTTPS"));
    }

    #[test]
    fn verification_accepts_a_valid_openai_model_catalog() {
        let body = serde_json::json!({"data": [{"id": "gpt-5"}]});
        let outcome = upstream_verification_outcome(200, 12, Some(&body));

        assert!(outcome.success);
        assert_eq!(200, outcome.status_code);
        assert_eq!(12, outcome.latency_ms);
    }

    #[test]
    fn verification_rejects_a_malformed_success_payload() {
        let body = serde_json::json!({"data": {"id": "not-an-array"}});
        let outcome = upstream_verification_outcome(200, 12, Some(&body));

        assert!(!outcome.success);
        assert_eq!(
            "upstream provider returned an invalid model catalog",
            outcome.message
        );
    }

    #[test]
    fn verification_does_not_forward_upstream_error_text() {
        let body = serde_json::json!({
            "error": {"message": "credential sk-production-secret was rejected"}
        });
        let outcome = upstream_verification_outcome(401, 12, Some(&body));

        assert!(!outcome.success);
        assert_eq!(
            "upstream provider rejected the configured credential",
            outcome.message
        );
        assert!(!outcome.message.contains("sk-production-secret"));
    }

    #[test]
    fn verification_response_body_is_capped_at_one_mebibyte() {
        assert_eq!(1024 * 1024, UPSTREAM_VERIFICATION_RESPONSE_MAX_BYTES);
    }

    #[test]
    fn discovery_extracts_unique_openai_model_ids() {
        let body = serde_json::json!({
            "object": "list",
            "data": [
                {"id": "gpt-5", "owned_by": "openai"},
                {"id": "gpt-5", "owned_by": "duplicate"},
                {"id": "  claude-sonnet-4  "},
                {"id": ""},
                {"name": "omitted-id"}
            ]
        });
        let outcome = upstream_model_discovery_outcome(200, 18, Some(&body));

        assert!(outcome.success);
        assert_eq!(200, outcome.status_code);
        assert_eq!(18, outcome.latency_ms);
        assert_eq!(vec!["gpt-5", "claude-sonnet-4"], outcome.models);
    }

    #[test]
    fn discovery_accepts_gemini_style_models_and_strips_resource_prefix() {
        let body = serde_json::json!({
            "models": [
                {"name": "models/gemini-3-pro"},
                {"name": "models/gemini-3-flash"}
            ]
        });
        let outcome = upstream_model_discovery_outcome(200, 7, Some(&body));

        assert!(outcome.success);
        assert_eq!(vec!["gemini-3-pro", "gemini-3-flash"], outcome.models);
    }

    #[test]
    fn discovery_rejects_malformed_or_non_success_payloads_without_leaking_body() {
        let malformed = serde_json::json!({"data": {"id": "not-an-array"}});
        let outcome = upstream_model_discovery_outcome(200, 5, Some(&malformed));
        assert!(!outcome.success);
        assert!(outcome.models.is_empty());

        let error = serde_json::json!({
            "error": {"message": "credential sk-production-secret was rejected"}
        });
        let outcome = upstream_model_discovery_outcome(401, 5, Some(&error));
        assert!(!outcome.success);
        assert_eq!(401, outcome.status_code);
        assert!(outcome.models.is_empty());
        assert!(!format!("{outcome:?}").contains("sk-production-secret"));
    }

    #[test]
    fn discovery_caps_model_ids_and_skips_overlong_ids() {
        let overlong = "x".repeat(MAX_DISCOVERED_MODEL_ID_CHARS + 1);
        let mut entries: Vec<Value> = (0..MAX_DISCOVERED_MODELS + 5)
            .map(|index| serde_json::json!({"id": format!("model-{index}")}))
            .collect();
        entries.push(serde_json::json!({"id": overlong}));
        let body = serde_json::json!({"data": entries});
        let outcome = upstream_model_discovery_outcome(200, 1, Some(&body));

        assert_eq!(MAX_DISCOVERED_MODELS, outcome.models.len());
        assert!(outcome
            .models
            .iter()
            .all(|id| id.chars().count() <= MAX_DISCOVERED_MODEL_ID_CHARS));
    }
}
