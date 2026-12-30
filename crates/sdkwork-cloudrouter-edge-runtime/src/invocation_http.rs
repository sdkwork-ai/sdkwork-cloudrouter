use std::net::SocketAddr;
use std::time::Duration;

use axum::body::{to_bytes, Body};
use axum::extract::ConnectInfo;
use axum::http::{header, HeaderMap, HeaderValue, Request, StatusCode, Uri};
use axum::response::{IntoResponse, Response};
use sdkwork_cloudrouter_router_service::application::{
    BillingMode, DeferredStreamInvocation, DeferredStreamResponse, DispatchMode,
    GatewayInvocationPolicyViolation, Invocation, InvocationBody, InvocationClassificationRequest,
    InvocationDispatchResponse, InvocationError, InvocationErrorKind, InvocationPipelineExecution,
    InvocationRequest, InvocationResourceClassifier, InvocationSubject, InvocationSurface,
    OpenAiResourceClassifier, SystemCatalogModelExposureCache, ProviderNativeResourceClassifier,
    ResourceType,
};
use sdkwork_cloudrouter_router_service::ports::{
    BillingSubjectError, StickyObjectRouteLookup, StickyRouteStore, UpstreamAccountRouteCatalog,
};
use sdkwork_cloudrouter_security::{INTERNAL_GATEWAY_AUTH_HEADERS, INTERNAL_GATEWAY_ROUTE_PREFIX};
use serde_json::{json, Value};

use crate::gateway_api_key_auth::{
    authenticate_gateway_request_or_auth_token, authenticate_internal_gateway_request,
    sanitize_authenticated_gateway_uri,
};
use crate::invocation_router::InvocationRouterState;
use crate::invocation_stream::{wrap_invocation_stream, InvocationStreamTimeouts};
use crate::request_identity::generate_server_request_id;

pub(crate) async fn handle_invocation<C>(
    state: InvocationRouterState<C>,
    request: Request<Body>,
) -> Response
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let (parts, body) = request.into_parts();
    let early_protocol = sdkwork_cloudrouter_http::external_protocol_id_for_request_with_headers(
        &parts.method,
        parts.uri.path(),
        &parts.headers,
    );
    // Every response needs a correlation id, including the ones that never reach
    // the pipeline (authentication rejection, malformed query, unroutable path).
    // Those paths used to return a bare body, so a client reporting a failure had
    // no id to quote and no way to find the matching gateway log line.
    let request_id = generate_server_request_id();
    let mut resolved_protocol = None;
    let mut response = handle_public_invocation(
        state,
        parts,
        body,
        request_id.as_str(),
        &mut resolved_protocol,
    )
    .await;
    let error_protocol = resolved_protocol.or(early_protocol);
    normalize_gateway_error_protocol(
        &mut response,
        error_protocol.as_deref(),
        Some(request_id.as_str()),
    )
    .await;
    // The pipeline attaches the invocation's own trace ids; only fill in the
    // paths that produced none, so a dispatched response keeps correlating with
    // the invocation log instead of the outer fallback id.
    if !response.headers().contains_key("x-sdkwork-trace-id") {
        attach_trace_response_headers(&mut response, request_id.as_str(), None);
    }
    response
}

async fn normalize_gateway_error_protocol(
    response: &mut Response,
    protocol_id: Option<&str>,
    request_id: Option<&str>,
) {
    if response.status().is_success() || protocol_id.is_none() {
        return;
    }
    let is_gateway_error =
        sdkwork_cloudrouter_http::take_gateway_generated_error_response(response);
    if !is_gateway_error {
        return;
    }
    let Some(protocol_id) = protocol_id else {
        return;
    };
    if !crate::protocol_error::supports_protocol(protocol_id) {
        return;
    }
    let request_id = request_id
        .map(str::to_owned)
        .or_else(|| {
            response
                .headers()
                .get("x-request-id")
                .and_then(|value| value.to_str().ok())
                .map(str::to_owned)
        })
        .unwrap_or_else(generate_server_request_id);
    let original_body = std::mem::replace(response.body_mut(), Body::empty());
    let Ok(body) = to_bytes(original_body, 64 * 1024).await else {
        if let Some(error_body) = crate::protocol_error::error_body(
            protocol_id,
            response.status().as_u16(),
            "gateway_error",
            "the gateway could not complete the request",
            request_id.as_str(),
        ) {
            *response.body_mut() = Body::from(serde_json::to_vec(&error_body).unwrap_or_default());
            response.headers_mut().remove(header::CONTENT_LENGTH);
            response.headers_mut().remove(header::CONTENT_ENCODING);
            response.headers_mut().insert(
                header::CONTENT_TYPE,
                HeaderValue::from_static("application/json"),
            );
        }
        return;
    };
    let Ok(value) = serde_json::from_slice::<Value>(&body) else {
        *response.body_mut() = Body::from(body);
        return;
    };
    let error = value.get("error").unwrap_or(&value);
    let message = error
        .get("message")
        .or_else(|| error.get("detail"))
        .and_then(Value::as_str)
        .unwrap_or("the gateway could not complete the request");
    let code = error
        .get("code")
        .and_then(Value::as_str)
        .map(str::to_owned)
        .or_else(|| {
            error
                .get("code")
                .and_then(Value::as_u64)
                .map(|value| value.to_string())
        })
        .unwrap_or_else(|| "gateway_error".to_owned());
    let Some(error_body) = crate::protocol_error::error_body(
        protocol_id,
        response.status().as_u16(),
        code.as_str(),
        message,
        request_id.as_str(),
    ) else {
        *response.body_mut() = Body::from(body);
        return;
    };
    *response.body_mut() = Body::from(serde_json::to_vec(&error_body).unwrap_or_default());
    response.headers_mut().remove(header::CONTENT_LENGTH);
    response.headers_mut().remove(header::CONTENT_ENCODING);
    response.headers_mut().insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/json"),
    );
    if !response.headers().contains_key("x-request-id") {
        if let Ok(value) = HeaderValue::from_str(request_id.as_str()) {
            response.headers_mut().insert("x-request-id", value);
        }
    }
}

pub(crate) async fn normalize_gateway_error_protocol_for_request(
    response: &mut Response,
    method: &axum::http::Method,
    path: &str,
) {
    let protocol_id = sdkwork_cloudrouter_http::external_protocol_id_for_request(method, path);
    normalize_gateway_error_protocol(response, protocol_id.as_deref(), None).await;
}

/// Protocol id for the surface the request actually resolved to.
///
/// Colliding official roots and the `anthropic-version` Files tie-breaker are
/// resolved before classification; gateway-generated errors afterwards must be
/// serialized with the resolved vendor protocol, not the generic raw path.
fn resolved_external_protocol_id(
    method: &axum::http::Method,
    raw_path: &str,
    resolved_path: Option<&str>,
) -> Option<String> {
    sdkwork_cloudrouter_http::external_protocol_id_for_request(
        method,
        resolved_path.unwrap_or(raw_path),
    )
}

async fn handle_public_invocation<C>(
    state: InvocationRouterState<C>,
    mut parts: axum::http::request::Parts,
    body: Body,
    request_id: &str,
    resolved_protocol: &mut Option<String>,
) -> Response
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    tracing::debug!(
        method = %parts.method,
        path = %parts.uri.path(),
        request_id = %request_id,
        "invocation.http.request public channel entered"
    );
    // 安全：先鉴权后分类——未认证请求不触发任何分类/解析逻辑，缩小信息暴露面。
    let identity = match authenticate_gateway_request_or_auth_token(
        state.catalog.as_ref(),
        state.api_key_hasher.as_ref(),
        state.auth_token_authenticator.as_deref(),
        &parts.headers,
        &parts.uri,
        state.query_string_api_key_policy,
    )
    .await
    {
        Ok(identity) => identity,
        Err(error) => {
            tracing::warn!(
                method = %parts.method,
                path = %parts.uri.path(),
                request_id = %request_id,
                %error,
                "invocation.http authentication failed"
            );
            return error.into_response();
        }
    };
    parts.uri = match sanitize_authenticated_gateway_uri(&parts.uri) {
        Ok(uri) => uri,
        Err(error) => {
            tracing::warn!(
                path = %parts.uri.path(),
                request_id = %request_id,
                %error,
                "invocation.http request uri rejected"
            );
            return error.into_response();
        }
    };
    handle_authenticated_invocation(
        state,
        Request::from_parts(parts, body),
        identity,
        false,
        resolved_protocol,
    )
    .await
}

pub(crate) async fn handle_internal_invocation<C>(
    state: InvocationRouterState<C>,
    request: Request<Body>,
) -> Response
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let Some(verifier) = state.internal_gateway_verifier.as_ref() else {
        tracing::warn!(
            method = %request.method(),
            path = %request.uri().path(),
            "internal gateway authentication is unavailable (verifier not configured)"
        );
        return response_from_invocation_error(&InvocationError::new(
            InvocationErrorKind::Authentication,
            "internal gateway authentication is unavailable",
        ));
    };
    let (mut parts, body) = request.into_parts();
    tracing::debug!(
        method = %parts.method,
        path = %parts.uri.path(),
        "invocation.http internal channel entered"
    );
    if contains_public_api_key_credential(&parts.headers) {
        return response_from_invocation_error(&InvocationError::new(
            InvocationErrorKind::Authentication,
            "internal gateway requests must not contain public API key credentials",
        ));
    }
    // Reject before reading the body. The internal channel authenticates with an
    // HMAC over the payload, so the body must be read before the signature can
    // be verified; but a request that does not even carry the internal auth
    // headers can never authenticate, and buffering up to the body limit for it
    // is pure amplification on an unauthenticated surface.
    if !INTERNAL_GATEWAY_AUTH_HEADERS
        .iter()
        .any(|name| parts.headers.contains_key(*name))
    {
        return response_from_invocation_error(&InvocationError::new(
            InvocationErrorKind::Authentication,
            "internal gateway request is missing its authentication headers",
        ));
    }
    if content_length_from_headers(&parts.headers)
        .is_some_and(|content_length| content_length > state.body_limit_bytes)
    {
        return response_from_invocation_error(&invalid_request(format!(
            "request body exceeds the maximum allowed size of {} bytes",
            state.body_limit_bytes
        )));
    }
    let body = match to_bytes(body, state.body_limit_bytes).await {
        Ok(body) => body,
        Err(error) => {
            return response_from_invocation_error(&invalid_request(format!(
                "request body is invalid: {error}"
            )))
        }
    };
    let auth_context = match authenticate_internal_gateway_request(
        state.catalog.as_ref(),
        verifier.as_ref(),
        &parts.headers,
        &parts.method,
        &parts.uri,
        &body,
    )
    .await
    {
        Ok(context) => {
            tracing::debug!(
                api_key_id = context.api_key_id,
                tenant_id = context.tenant_id,
                organization_id = context.organization_id,
                account_group_id = context.group_id,
                account_group_code = %context.group_code,
                "invocation.http internal authentication succeeded"
            );
            context
        }
        Err(error) => {
            tracing::warn!(
                method = %parts.method,
                path = %parts.uri.path(),
                %error,
                "invocation.http internal authentication failed"
            );
            return error.into_response();
        }
    };
    parts.uri = match internal_gateway_target_uri(&parts.uri)
        .and_then(|uri| sanitize_authenticated_gateway_uri(&uri).map_err(|_| ()))
    {
        Ok(uri) => uri,
        Err(()) => {
            return response_from_invocation_error(&invalid_request(
                "internal gateway target URI is invalid",
            ))
        }
    };
    for header in INTERNAL_GATEWAY_AUTH_HEADERS {
        parts.headers.remove(*header);
    }
    let mut ignored_protocol = None;
    handle_authenticated_invocation(
        state,
        Request::from_parts(parts, Body::from(body)),
        crate::gateway_api_key_auth::GatewayIdentity::ApiKey(auth_context),
        true,
        &mut ignored_protocol,
    )
    .await
}

async fn handle_authenticated_invocation<C>(
    state: InvocationRouterState<C>,
    request: Request<Body>,
    identity: crate::gateway_api_key_auth::GatewayIdentity,
    internal: bool,
    resolved_protocol: &mut Option<String>,
) -> Response
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let (parts, body) = request.into_parts();
    // The web framework injects its correlation id — the `traceId` a caller sees
    // in a problem body — as a request extension before the handler runs. Keep
    // it on the invocation so a failure log line, and the recorded request
    // trace, can be found from the id the user reports instead of a two-hop
    // search through span ids.
    let client_request_id = parts
        .extensions
        .get::<sdkwork_web_core::request_identity::ServerRequestId>()
        .map(|request_id| request_id.0.clone())
        .filter(|request_id| !request_id.is_empty());
    // `[server] trust_forwarded_headers` (default false) decides whether the
    // caller-supplied `x-forwarded-for` chain may define the client IP used by
    // the access-policy allowlist, the call-chain IP stage and the risk rules.
    // The router state carries the resolved flag; ignoring it here made the
    // setting silently inert for every deployment.
    let client_ip = extract_client_ip(&parts, state.trust_forwarded_headers);
    // Read the body before resolving the account group: the auth-token channel
    // resolves the caller's model → group rules, which requires the requested
    // model. Authentication already ran before this function, so buffering the
    // (body-limit-capped) payload here does not expose work to unauthenticated
    // callers.
    // Vendor file-upload routes carry an opaque binary object rather than a
    // JSON prompt, so they are gated by the dedicated upload ceiling instead of
    // the JSON/invocation budget.
    let body_limit = if is_vendor_upload_path(parts.uri.path()) {
        state.upload_body_limit_bytes
    } else {
        state.body_limit_bytes
    };
    let body = match invocation_body_from_http(&parts.headers, body, body_limit).await {
        Ok(body) => body,
        Err(error) => {
            if is_vendor_upload_path(parts.uri.path()) {
                // File uploads are rejected by size far more often than by any
                // other cause, and the mapped ProblemDetail is deliberately
                // terse. Leave an operator-facing trace with the numbers that
                // explain it so a rejected upload is diagnosable from the log.
                tracing::warn!(
                    stage = "payload_extraction",
                    path = %parts.uri.path(),
                    declared_content_length =
                        content_length_from_headers(&parts.headers).unwrap_or(0),
                    body_limit_bytes = body_limit,
                    "vendor upload body rejected by the upload gate"
                );
            }
            return response_from_invocation_error(&error);
        }
    };
    // Official vendor base URLs are host-replaced only: the request arrives at
    // the vendor's own root path (`/v1/messages`, `/v1beta/models/...`,
    // `/ent/v2/...`). Resolve the unambiguous aliases up front; paths shared by
    // several vendors (for example `/v1/videos/generations`) use the body's
    // model to pick the same vendor namespace the router already understands.
    // The namespaced compatibility paths (`/anthropic`, `/google`, ...) are
    // left untouched.
    let requested_model_hint =
        requested_model_from_http(&parts.method, &parts.uri, &parts.headers, &body);
    let official_path = official_root_path_for_request(
        parts.uri.path(),
        requested_model_hint.as_deref(),
        state.catalog.as_ref(),
    );
    let official_path = match official_path {
        Some(path) => Some(path),
        None if (parts.uri.path() == "/v1/files" || parts.uri.path().starts_with("/v1/files/"))
            && parts.headers.contains_key("anthropic-version") =>
        {
            // The Anthropic Files API shares `/v1/files` with OpenAI. The
            // Anthropic SDK always sends `anthropic-version`; use that as a
            // tie-breaker so the same official URL reaches the right vendor
            // namespace without changing the OpenAI surface.
            Some(format!("/anthropic{}", parts.uri.path()))
        }
        None => official_sticky_poll_path(&state, &identity, parts.uri.path()).await,
    };
    // The resolved (namespaced/canonical) path is the protocol authority:
    // official colliding roots (`/v1/images/generations`, `/v1/videos/...`)
    // and the `anthropic-version` Files tie-breaker have already selected the
    // vendor surface, so gateway-generated errors must use that surface's
    // schema instead of the generic raw-path protocol.
    *resolved_protocol = resolved_external_protocol_id(
        &parts.method,
        parts.uri.path(),
        official_path.as_deref(),
    );
    // Classify before resolving the session's account group: an auth-token
    // session resolves to the subject's default group **for the request
    // modality**, so the modality must be known first. Authentication has
    // already run, so no classification work reaches unauthenticated callers.
    let classified = match classify_request(&parts.method, &parts.uri, official_path.as_deref()) {
        Ok(classified) => classified,
        // Unknown `/v1` paths keep answering 404 (pre-modality behaviour)
        // instead of surfacing a classification 400.
        Err(_) if is_openai_prefixed_path(parts.uri.path()) || official_path.is_some() => {
            return not_found_response()
        }
        Err(error) => return response_from_invocation_error(&error),
    };
    let (classification, invocation_path) = classified;
    let (resource, billing, routing) = classification.into_parts();
    let capability = resource.capability;
    let request = invocation_request_from_http(
        parts.method,
        invocation_path,
        parts.uri,
        parts.headers,
        body,
        // The request keeps a copy for downstream logs; the policy guard below
        // still needs the caller's address.
        client_ip.clone(),
        client_request_id,
    );
    let requested_model =
        sdkwork_cloudrouter_router_service::application::peek_requested_model(&request);
    let requested_group = request
        .headers
        .get(sdkwork_cloudrouter_router_service::domain::ACCOUNT_GROUP_ROUTING_HEADER)
        .and_then(|value| value.to_str().ok())
        .map(str::trim)
        .filter(|value| !value.is_empty());
    let (auth_context, session_usage_attribution) = match identity {
        crate::gateway_api_key_auth::GatewayIdentity::ApiKey(context) => (
            sdkwork_cloudrouter_router_service::api::apply_api_key_account_group_override(
                state.catalog.as_ref(),
                context,
                requested_group,
            ),
            None,
        ),
        crate::gateway_api_key_auth::GatewayIdentity::Session(identity) => {
            let usage_attribution = identity.usage_attribution.clone();
            match sdkwork_cloudrouter_router_service::api::authenticated_context_from_auth_token_identity_with_routing(
                state.catalog.as_ref(),
                identity,
                Some(capability),
                requested_model.as_deref(),
                requested_group,
            ) {
                Ok(context) => (context, Some(usage_attribution)),
                Err(mut response) => {
                    sdkwork_cloudrouter_http::mark_gateway_generated_error_response(&mut response);
                    return *response;
                }
            }
        }
    };
    tracing::debug!(
        api_key_id = auth_context.api_key_id,
        tenant_id = auth_context.tenant_id,
        organization_id = auth_context.organization_id,
        account_group_id = auth_context.group_id,
        account_group_code = %auth_context.group_code,
        requested_model = requested_model.as_deref().unwrap_or(""),
        capability = %capability_code(capability),
        "invocation.http authentication succeeded"
    );
    if let Err(violation) = state
        .invocation_policy_guard
        .enforce(
            state.catalog.as_ref(),
            &auth_context,
            capability,
            client_ip.as_deref(),
        )
        .await
    {
        return response_from_policy_violation(&violation);
    }
    let account_group_id = auth_context.group_id;
    // 计费主体解析（团队计费）：key → 用户 → IAM 组织成员关系 → 组织钱包。
    // MembershipRequired（key 绑定组织但非成员）显式 403；其余解析失败
    // 降级个人主体（fail-safe，保持既有行为）。
    let billing_resolution = match state.billing_subject_resolver.as_ref() {
        Some(resolver) => match resolver.resolve(&auth_context).await {
            Ok(resolved) => Some(resolved),
            Err(BillingSubjectError::MembershipRequired { organization_id }) => {
                return forbidden_billing_subject_response(organization_id);
            }
            Err(BillingSubjectError::TeamSeatRequired {
                organization_id,
                reason_code,
            }) => {
                return response_from_invocation_error(&InvocationError::new(
                    InvocationErrorKind::TeamSeatRequired,
                    format!(
                        "organization {organization_id} team traffic requires an active commercial membership team seat ({reason_code})"
                    ),
                ));
            }
            Err(BillingSubjectError::TeamSeatUnavailable {
                organization_id,
                message,
            }) => {
                tracing::warn!(
                    error = %message,
                    organization_id,
                    "membership team seat admission unavailable; failing closed for organization traffic"
                );
                return response_from_invocation_error(&InvocationError::new(
                    InvocationErrorKind::TeamSeatUnavailable,
                    "organization team seat admission is temporarily unavailable",
                ));
            }
            Err(BillingSubjectError::Transient(message)) => {
                if auth_context.organization_id != 0 {
                    tracing::warn!(
                        error = %message,
                        tenant_id = auth_context.tenant_id,
                        user_id = auth_context.user_id,
                        organization_id = auth_context.organization_id,
                        "billing subject resolution failed for organization team traffic; failing closed"
                    );
                    return response_from_invocation_error(&InvocationError::new(
                        InvocationErrorKind::TeamSeatUnavailable,
                        "organization team seat admission is temporarily unavailable",
                    ));
                }
                tracing::warn!(
                    error = %message,
                    tenant_id = auth_context.tenant_id,
                    user_id = auth_context.user_id,
                    "billing subject resolution failed; falling back to personal billing"
                );
                None
            }
        },
        None => None,
    };
    // 内部网关请求携带独立的 auth_type（InternalService），管道可据此
    // 对内部/外部调用应用差异化策略（限流、审计、决策日志等）。
    let mut subject = if let Some(usage_attribution) = session_usage_attribution {
        InvocationSubject::from_app_session_context(auth_context, usage_attribution)
    } else if internal {
        InvocationSubject::from_internal_api_key_context(auth_context)
    } else {
        InvocationSubject::from_api_key_context(auth_context)
    };
    if let Some(resolved) = billing_resolution.as_ref() {
        subject.apply_billing_resolution(resolved);
    }
    let mut invocation = Invocation::new(request, subject, resource, billing);
    invocation.routing = routing;
    // (dispatch defaults + pipeline run pinned below, one catalog generation)

    tracing::debug!(
        route_key = %invocation.resource.route_key,
        api_code = %invocation.resource.api_code,
        requested_model = %invocation.resource.requested_model.as_deref().unwrap_or(""),
        request_id = %invocation.request.request_id,
        trace_id = %invocation.request.trace_id.as_deref().unwrap_or(""),
        "invocation.pipeline entered"
    );
    let started_at = std::time::Instant::now();
    // Pin one catalog generation for catalog reads in dispatch defaults,
    // route planning, pricing preflight, and account screening alike.
    // The trait pin API is type-erased (dyn-compatible), so the pipeline
    // result travels back through a shared cell.
    let pipeline_result: std::sync::Arc<
        std::sync::Mutex<
            Option<
                Result<
                    InvocationPipelineExecution,
                    sdkwork_cloudrouter_router_service::application::InvocationPipelineFailure,
                >,
            >,
        >,
    > = std::sync::Arc::new(std::sync::Mutex::new(None));
    let pinned_catalog = std::sync::Arc::clone(&state.catalog);
    let pipeline_ref = &state.pipeline;
    let open_api_model_exposure = state.open_api_model_exposure.clone();
    state
        .catalog
        .with_pinned_snapshot(Box::pin({
            let pipeline_result = std::sync::Arc::clone(&pipeline_result);
            async move {
                apply_gateway_dispatch_defaults(
                    &mut invocation,
                    pinned_catalog.as_ref(),
                    account_group_id,
                    open_api_model_exposure.as_deref(),
                )
                .await;
                let result = pipeline_ref.execute_for_response(invocation).await;
                *pipeline_result
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner()) = Some(result);
            }
        }))
        .await;
    let response = match pipeline_result
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .take()
        .expect("pinned pipeline run always stores its result")
    {
        Ok(InvocationPipelineExecution::Completed(invocation)) => {
            let status = invocation
                .telemetry
                .normalized_response
                .as_ref()
                .map(|normalized| normalized.status_code)
                .unwrap_or(0);
            tracing::debug!(
                status,
                latency_ms = started_at.elapsed().as_millis() as i64,
                trace_id = %invocation.telemetry.trace_id.as_deref().unwrap_or(""),
                "invocation.pipeline completed"
            );
            let mut response = invocation
                .telemetry
                .normalized_response
                .map(normalized_response_to_http)
                .unwrap_or_else(empty_response);
            attach_route_failure_headers(
                &mut response,
                status,
                invocation.telemetry.provider_error_code.as_deref(),
                invocation.telemetry.error_message_masked.as_deref(),
            );
            attach_trace_response_headers(
                &mut response,
                &invocation.request.request_id,
                invocation.telemetry.trace_id.as_deref(),
            );
            response
        }
        Ok(InvocationPipelineExecution::DeferredStream(deferred)) => {
            let (deferred_request_id, deferred_trace_id) = deferred.trace_context();
            let mut response =
                deferred_stream_response_to_http(deferred, state.stream_response_timeout);
            attach_trace_response_headers(
                &mut response,
                &deferred_request_id,
                deferred_trace_id.as_deref(),
            );
            response
        }
        Err(failure) => {
            if failure.invocation.telemetry.normalized_response.is_none() {
                tracing::debug!(
                    %failure.error,
                    request_id = %failure.invocation.request.request_id,
                    trace_id = %failure
                        .invocation
                        .telemetry
                        .trace_id
                        .as_deref()
                        .unwrap_or(""),
                    "invocation.pipeline failed"
                );
                let mut response = response_from_invocation_error(&failure.error);
                attach_route_failure_headers(
                    &mut response,
                    failure
                        .invocation
                        .telemetry
                        .normalized_response
                        .as_ref()
                        .map(|normalized| normalized.status_code)
                        .unwrap_or(0),
                    failure.invocation.telemetry.provider_error_code.as_deref(),
                    failure.invocation.telemetry.error_message_masked.as_deref(),
                );
                attach_trace_response_headers(
                    &mut response,
                    &failure.invocation.request.request_id,
                    failure.invocation.telemetry.trace_id.as_deref(),
                );
                return response;
            }
            let failure_status = failure
                .invocation
                .telemetry
                .normalized_response
                .as_ref()
                .map(|normalized| normalized.status_code)
                .unwrap_or(0);
            let failure_stage = failure.invocation.telemetry.provider_error_code.clone();
            let failure_reason = failure.invocation.telemetry.error_message_masked.clone();
            let mut response = failure
                .invocation
                .telemetry
                .normalized_response
                .map(normalized_response_to_http)
                .unwrap_or_else(empty_response);
            attach_route_failure_headers(
                &mut response,
                failure_status,
                failure_stage.as_deref(),
                failure_reason.as_deref(),
            );
            attach_trace_response_headers(
                &mut response,
                &failure.invocation.request.request_id,
                failure.invocation.telemetry.trace_id.as_deref(),
            );
            response
        }
    };
    response
}

/// Attaches machine-readable failure reason headers on non-success responses
/// so callers (agents runtime, SDK users) can surface the exact cause instead
/// of a generic "gateway unavailable" message:
///   - `x-sdkwork-route-stage`: stable machine code (e.g. `provider_http_401`,
///     `pricing_failed`, `dispatch_failed`);
///   - `x-sdkwork-route-reason`: masked human-readable reason (credential
///     material redacted, length-capped).
///
/// The web framework preserves these into the problem `detail`/`failedStage`
/// when present, so the information survives normalization.
fn attach_route_failure_headers(
    response: &mut Response,
    status_code: u16,
    provider_error_code: Option<&str>,
    error_message_masked: Option<&str>,
) {
    if (200..300).contains(&status_code) {
        return;
    }
    let stage = provider_error_code
        .filter(|value| !value.is_empty())
        .unwrap_or("dispatch_failed");
    let reason: String = error_message_masked
        .filter(|value| !value.is_empty())
        .map(sanitized_route_reason)
        .unwrap_or("upstream invocation failed")
        .chars()
        .take(512)
        .collect();
    if let Ok(value) = HeaderValue::from_str(stage) {
        response
            .headers_mut()
            .insert("x-sdkwork-route-stage", value);
    }
    if let Ok(value) = HeaderValue::from_str(&reason) {
        response
            .headers_mut()
            .insert("x-sdkwork-route-reason", value);
    }
}

/// Axum middleware that guarantees a correlation id on every response.
///
/// Applied to the whole router because the early-exit answers — authentication
/// rejection, unknown path, malformed query, CORS preflight rejection — are
/// produced before any invocation exists. The pipeline's own ids are preserved
/// when present, so a dispatched response still correlates with its invocation
/// log rather than this fallback.
pub(crate) async fn ensure_response_correlation_id(
    request: Request<Body>,
    next: axum::middleware::Next,
) -> Response {
    let mut response = next.run(request).await;
    if !response.headers().contains_key("x-sdkwork-trace-id") {
        let request_id = response
            .headers()
            .get("x-request-id")
            .and_then(|value| value.to_str().ok())
            .filter(|value| !value.is_empty())
            .map(str::to_owned)
            .unwrap_or_else(generate_server_request_id);
        attach_trace_response_headers(&mut response, request_id.as_str(), None);
    } else if !response.headers().contains_key("x-request-id") {
        if let Some(trace_id) = response
            .headers()
            .get("x-sdkwork-trace-id")
            .and_then(|value| value.to_str().ok())
            .map(str::to_owned)
        {
            if let Ok(value) = HeaderValue::from_str(trace_id.as_str()) {
                response.headers_mut().insert("x-request-id", value);
            }
        }
    }
    response
}

/// Replaces a failure reason that carries gateway-internal detail.
///
/// The header is genuinely useful when it describes the *provider* answer
/// ("provider_http_429"), but the dispatch layer also folds in gateway-side
/// failures — database errors, connection strings, panic locations, file paths.
/// Those describe our infrastructure, not the caller's request, and a response
/// header is readable by any browser client.
fn sanitized_route_reason(reason: &str) -> &str {
    const INTERNAL_MARKERS: &[&str] = &[
        "postgres://",
        "postgresql://",
        "redis://",
        "sqlx",
        "sql state",
        "pool timed out",
        "database error",
        "panicked at",
        "backtrace",
        "os error",
        "no such file",
        "permission denied",
        "connection refused",
        ".rs:",
    ];
    let lowered = reason.to_ascii_lowercase();
    if INTERNAL_MARKERS
        .iter()
        .any(|marker| lowered.contains(marker))
    {
        return "upstream invocation failed";
    }
    reason
}

/// Attaches `x-sdkwork-trace-id` and a W3C `traceparent` to gateway responses
/// so callers (including the agents runtime and external SDK users) can
/// correlate their logs with the gateway's invocation logs on both sides of
/// the wire. The trace id is taken from the parsed inbound trace context and
/// falls back to the request id when absent.
pub(crate) fn attach_trace_response_headers(
    response: &mut Response,
    request_id: &str,
    trace_id: Option<&str>,
) {
    let trace_id = trace_id
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or(request_id);
    let trace_id = trace_id_from_wire_value(trace_id).unwrap_or_else(|| trace_id.to_owned());
    if !trace_id.is_empty() {
        if let Ok(value) = HeaderValue::from_str(trace_id.as_str()) {
            response.headers_mut().insert("x-sdkwork-trace-id", value);
        }
    }
    // OpenAI SDKs surface the server request id from `x-request-id` and print it
    // in client-side errors. The gateway preserved the upstream header when the
    // provider sent one, but never emitted its own, so a request that failed
    // before reaching the provider had no correlating id at all.
    if !response.headers().contains_key("x-request-id") {
        if let Ok(value) = HeaderValue::from_str(request_id) {
            response.headers_mut().insert("x-request-id", value);
        }
    }
    if let Ok(value) = HeaderValue::from_str(&format!(
        "00-{trace_id}-{}-01",
        span_id_for_trace(request_id)
    )) {
        response.headers_mut().insert("traceparent", value);
    }
}

/// Derives a stable, non-zero 16-hex parent-id for the `traceparent` header.
///
/// W3C Trace Context forbids an all-zero parent-id; emitting one makes strict
/// collectors drop the whole trace, which is exactly the correlation this
/// header exists to carry. The value is derived from the request id (FNV-1a) so
/// a retried read of the same request keeps the same span identity without
/// pulling in an RNG dependency.
fn span_id_for_trace(request_id: &str) -> String {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in request_id.as_bytes() {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    if hash == 0 {
        hash = 1;
    }
    format!("{hash:016x}")
}

/// Extracts the 32-hex W3C trace id from a `traceparent` value
/// (`00-<trace-id>-<span-id>-<flags>`); any other value is returned unchanged.
fn trace_id_from_wire_value(value: &str) -> Option<String> {
    let parts = value.split('-').collect::<Vec<_>>();
    (parts.len() == 4 && parts[0] == "00" && parts[1].len() == 32).then(|| parts[1].to_owned())
}

fn contains_public_api_key_credential(headers: &HeaderMap) -> bool {
    ["authorization", "x-api-key", "x-goog-api-key", "api-key"]
        .iter()
        .any(|name| headers.contains_key(*name))
}

fn internal_gateway_target_uri(uri: &Uri) -> Result<Uri, ()> {
    let target_path = uri
        .path()
        .strip_prefix(INTERNAL_GATEWAY_ROUTE_PREFIX)
        .filter(|path| path.starts_with('/') && path.len() > 1)
        .ok_or(())?;
    let path_and_query = match uri.query() {
        Some(query) => format!("{target_path}?{query}"),
        None => target_path.to_owned(),
    };
    path_and_query.parse::<Uri>().map_err(|_| ())
}

fn deferred_stream_response_to_http(
    mut deferred: DeferredStreamInvocation,
    stream_response_timeout: Duration,
) -> Response {
    let DeferredStreamResponse {
        status_code,
        content_type,
        headers,
        body,
    } = match deferred.take_response() {
        Ok(response) => response,
        Err(error) => return response_from_invocation_error(&error),
    };
    let timeout = InvocationStreamTimeouts::for_stream_ceiling(stream_response_timeout);
    let suppress_usage_only_events = deferred.suppress_usage_only_chunks();
    let body = wrap_invocation_stream(
        body,
        content_type.as_deref(),
        deferred,
        timeout,
        suppress_usage_only_events,
    );
    let status = StatusCode::from_u16(status_code).unwrap_or(StatusCode::BAD_GATEWAY);
    let mut response = Response::new(body);
    *response.status_mut() = status;
    if let Some(content_type) = content_type
        .as_deref()
        .filter(|value| !value.trim().is_empty())
        .and_then(|value| HeaderValue::from_str(value).ok())
    {
        response
            .headers_mut()
            .insert(header::CONTENT_TYPE, content_type);
    }
    response.headers_mut().extend(headers);
    // A streamed answer is per-request and must not be cached by an
    // intermediary. The upstream's own `cache-control` is not part of the
    // preserved upstream-header allowlist, so without this the SSE response
    // travels with no cache directive at all.
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache"));
    // Ask buffering reverse proxies (nginx and anything else that honours the
    // de-facto X-Accel-Buffering contract) to flush every frame as it arrives.
    // With proxy buffering left on, a proxy holds small SSE frames until its
    // buffer fills, which turns token-at-a-time delivery into bursts and lets a
    // long tool-call argument stream look stalled to the caller.
    response.headers_mut().insert(
        header::HeaderName::from_static("x-accel-buffering"),
        HeaderValue::from_static("no"),
    );
    response
}

async fn invocation_body_from_http(
    headers: &HeaderMap,
    body: Body,
    limit: usize,
) -> Result<InvocationBody, InvocationError> {
    // Pre-check Content-Length before buffering any bytes so oversized
    // requests are rejected immediately without allocating memory.
    if let Some(content_length) = content_length_from_headers(headers) {
        if content_length > limit {
            return Err(invalid_request(format!(
                "request body exceeds the maximum allowed size of {limit} bytes"
            )));
        }
    }
    let bytes = to_bytes(body, limit)
        .await
        .map_err(|error| invalid_request(format!("request body is invalid: {error}")))?;
    if bytes.is_empty() {
        return Ok(InvocationBody::Empty);
    }
    if request_body_should_parse_json(headers, &bytes) {
        let value = serde_json::from_slice::<Value>(&bytes)
            .map_err(|error| invalid_request(format!("invalid request body: {error}")))?;
        return Ok(InvocationBody::Json(value));
    }
    Ok(InvocationBody::Bytes(bytes.to_vec()))
}

/// Vendor file-upload surfaces: the request carries an opaque binary object
/// (multipart form or raw body) instead of a JSON prompt.
///
/// These are the paths the gateway advertises as vendor file APIs —
/// `POST /v1/files`, `/v1/uploads`, `/v1/containers/{container_id}/files`,
/// `/anthropic/v1/files`, `/google/v1beta/files` — plus their sub-resources.
/// The list stays literal on purpose: a prefix test against `/v1` would hand
/// the wider upload ceiling to every model route, which is exactly the memory
/// hazard the separate knob exists to avoid.
fn is_vendor_upload_path(path: &str) -> bool {
    let path = path.trim_end_matches('/');
    matches!(
        path,
        "/v1/files"
            | "/v1/uploads"
            | "/anthropic/v1/files"
            | "/google/v1beta/files"
            | "/v1beta/files"
            | "/upload/v1beta/files"
    ) || path.starts_with("/v1/files/")
        || path.starts_with("/v1/uploads/")
        || path.starts_with("/v1/containers/")
        || path.starts_with("/anthropic/v1/files/")
        || path.starts_with("/google/v1beta/files/")
        || path.starts_with("/v1beta/files/")
        || path.starts_with("/upload/v1beta/files/")
}

fn request_body_should_parse_json(headers: &HeaderMap, bytes: &[u8]) -> bool {
    headers
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .map(|value| value.to_ascii_lowercase().contains("application/json"))
        .unwrap_or_else(|| {
            let trimmed = bytes
                .iter()
                .copied()
                .find(|byte| !byte.is_ascii_whitespace());
            matches!(trimmed, Some(b'{') | Some(b'['))
        })
}

fn requested_model_from_http(
    method: &axum::http::Method,
    uri: &Uri,
    headers: &HeaderMap,
    body: &InvocationBody,
) -> Option<String> {
    let mut request =
        InvocationRequest::new(method.clone(), uri.path().to_owned()).with_body(body.clone());
    request.headers = headers.clone();
    if let Some(query) = uri.query() {
        request = request.with_query(query);
    }
    sdkwork_cloudrouter_router_service::application::peek_requested_model(&request)
}

/// Resolve an official vendor root path to the canonical namespaced path the
/// router already classifies.
///
/// Unambiguous official paths are resolved by
/// [`sdkwork_cloudrouter_http::official_open_api_paths::canonical_official_open_api_path`].
/// For paths that several vendors publish (for example
/// `/v1/images/generations`, `/v1/videos/generations`, `/api/v3/...`) the
/// request's `model` selects the vendor surface through the catalog. When the
/// model is unknown the OpenAI-compatible surface keeps handling
/// `/v1/chat/completions` and `/v1/images/generations`; ambiguous GET task polls
/// without a model stay on their explicit namespaced compatibility path.
fn official_root_path_for_request<C>(
    path: &str,
    requested_model: Option<&str>,
    catalog: &C,
) -> Option<String>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    if let Some(canonical) =
        sdkwork_cloudrouter_http::official_open_api_paths::canonical_official_open_api_path(path)
    {
        return Some(canonical);
    }
    let route_vendors = requested_model
        .map(|model| {
            catalog
                .model_vendor_codes_by_name(model)
                .into_iter()
                .filter_map(|vendor| {
                    sdkwork_cloudrouter_http::official_open_api_paths::
                        official_route_vendor_for_catalog_vendor(vendor.as_str())
                })
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();
    sdkwork_cloudrouter_http::official_open_api_paths::official_colliding_open_api_path(
        path,
        &route_vendors,
    )
}

fn invocation_identity_scope(
    identity: &crate::gateway_api_key_auth::GatewayIdentity,
) -> Option<(i64, i64)> {
    use crate::gateway_api_key_auth::GatewayIdentity;
    match identity {
        GatewayIdentity::ApiKey(context) => Some((context.tenant_id, context.organization_id)),
        GatewayIdentity::Session(session) => Some((session.tenant_id, session.organization_id)),
    }
}

fn first_path_segment(rest: &str) -> Option<String> {
    rest.trim_matches('/')
        .split('/')
        .next()
        .filter(|segment| !segment.is_empty())
        .map(str::to_owned)
}

/// Sticky object types that can own a task/result poll reached through an
/// official root path shared by several vendors.
fn official_sticky_object_candidates(path: &str) -> Vec<(&'static str, String)> {
    let mut candidates = Vec::new();
    if let Some(rest) = path.strip_prefix("/v1/tasks/") {
        if let Some(id) = first_path_segment(rest) {
            candidates.push(("task", id));
        }
    }
    if let Some(rest) = path.strip_prefix("/api/v3/contents/generations/tasks/") {
        if let Some(id) = first_path_segment(rest) {
            candidates.push(("task", id));
        }
    }
    if let Some(rest) = path.strip_prefix("/v1/music/generations/") {
        if let Some(id) = first_path_segment(rest) {
            candidates.push(("task", id));
        }
    }
    if let Some(rest) = path.strip_prefix("/v1/videos/") {
        if let Some(id) = first_path_segment(rest) {
            if !matches!(
                id.as_str(),
                "generations" | "edits" | "extensions" | "characters" | "remix"
            ) {
                candidates.push(("video_task", id.clone()));
                candidates.push(("video", id));
            }
        }
    }
    if let Some(rest) = path.strip_prefix("/v1/images/") {
        if let Some(id) = first_path_segment(rest) {
            if !matches!(id.as_str(), "generations" | "edits" | "variations") {
                candidates.push(("image_task", id));
            }
        }
    }
    candidates
}

/// Recover the creating supplier for a model-less poll from the shared sticky
/// route store. The binding is tenant/organization scoped, exactly like the
/// routing decision that wrote it.
async fn official_sticky_poll_path<C>(
    state: &InvocationRouterState<C>,
    identity: &crate::gateway_api_key_auth::GatewayIdentity,
    path: &str,
) -> Option<String>
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let store: &dyn StickyRouteStore = state.sticky_store.as_deref()?;
    let (tenant_id, organization_id) = invocation_identity_scope(identity)?;
    for (object_type, object_id) in official_sticky_object_candidates(path) {
        let lookup = StickyObjectRouteLookup {
            tenant_id,
            organization_id,
            object_type: object_type.to_owned(),
            object_id,
        };
        let Ok(Some(binding)) = store.find_binding(lookup).await else {
            continue;
        };
        let supplier = binding.supplier_code.trim();
        if supplier.is_empty() || matches!(supplier, "openai" | "openai_compatible") {
            // OpenAI's own video/image/status routes stay on the OpenAI
            // classifier path.
            continue;
        }
        return Some(format!("/{supplier}{path}"));
    }
    None
}

fn classify_request(
    method: &axum::http::Method,
    uri: &Uri,
    official_path: Option<&str>,
) -> Result<
    (
        sdkwork_cloudrouter_router_service::application::InvocationClassification,
        String,
    ),
    InvocationError,
> {
    let path: &str = match official_path {
        Some(path) => path,
        None => uri.path(),
    };
    let mut request = InvocationClassificationRequest::new(method.clone(), path);
    if let Some(query) = uri.query() {
        request.query = Some(query.to_owned());
    }

    if path == "/v1" || path.starts_with("/v1/") {
        return OpenAiResourceClassifier
            .classify(&request)
            .map(|classification| (classification, path.to_owned()));
    }

    let Some((supplier_code, standard_path)) = provider_native_parts(path) else {
        return Err(InvocationError::new(
            InvocationErrorKind::ResourceClassification,
            format!("unsupported invocation route: {} {}", method, path),
        ));
    };
    request.path = standard_path;
    request.supplier_code = Some(supplier_code);
    let invocation_path = request.path.clone();
    ProviderNativeResourceClassifier
        .classify(&request)
        .map(|classification| (classification, invocation_path))
}

fn is_openai_prefixed_path(path: &str) -> bool {
    path == "/v1" || path.starts_with("/v1/")
}

/// Stable machine label of the invocation capability, for diagnostics only.
fn capability_code(
    capability: sdkwork_cloudrouter_router_service::domain::RoutingCapability,
) -> &'static str {
    use sdkwork_cloudrouter_router_service::domain::RoutingCapability;
    match capability {
        RoutingCapability::Chat => "chat",
        RoutingCapability::Image => "image",
        RoutingCapability::Audio => "audio",
        RoutingCapability::Music => "music",
        RoutingCapability::Video => "video",
        RoutingCapability::Embedding => "embedding",
        RoutingCapability::Rerank => "rerank",
        RoutingCapability::Network => "network",
    }
}

fn provider_native_parts(path: &str) -> Option<(String, String)> {
    let mut segments = path.trim_matches('/').split('/').filter(|value| {
        let value = value.trim();
        !value.is_empty()
    });
    let first = segments.next()?;
    let provider = if first == "provider" || first == "providers" {
        segments.next()?
    } else {
        first
    };
    if provider == "v1" || provider.is_empty() {
        return None;
    }
    let rest = segments.collect::<Vec<_>>();
    let standard_path = if rest.is_empty() {
        "/".to_owned()
    } else {
        format!("/{}", rest.join("/"))
    };
    Some((provider.to_owned(), standard_path))
}

fn invocation_request_from_http(
    method: axum::http::Method,
    path: String,
    uri: Uri,
    headers: HeaderMap,
    body: InvocationBody,
    client_ip: Option<String>,
    client_request_id: Option<String>,
) -> InvocationRequest {
    let request_id = generate_server_request_id();
    let trace_id =
        header_text(&headers, "x-trace-id").or_else(|| header_text(&headers, "traceparent"));
    let idempotency_key = header_text(&headers, "idempotency-key");
    let user_agent = header_text(&headers, header::USER_AGENT.as_str());
    let content_type = header_text(&headers, header::CONTENT_TYPE.as_str());

    let mut request = InvocationRequest::new(method, path)
        .with_request_id(request_id)
        .with_body(body);
    if let Some(query) = uri.query() {
        request = request.with_query(query.to_owned());
    }
    request.headers = headers;
    request.content_type = content_type;
    request.user_agent = user_agent;
    request.trace_id = trace_id;
    request.client_request_id = client_request_id;
    request.idempotency_key = idempotency_key;
    request.client_ip = client_ip;
    request
}

async fn apply_gateway_dispatch_defaults<C>(
    invocation: &mut Invocation,
    catalog: &C,
    account_group_id: i64,
    open_api_model_exposure: Option<&SystemCatalogModelExposureCache>,
) where
    C: UpstreamAccountRouteCatalog,
{
    if invocation.resource.surface == InvocationSurface::OpenAiCompatible
        && invocation.resource.resource_type == ResourceType::FreeEndpoint
        && invocation.resource.api_code == "openai.models"
        && invocation.request.method == axum::http::Method::GET
        && invocation.request.path == "/v1/models"
    {
        // The open-api list is catalog-wide: every vendor `sdkwork-models`
        // publishes, regardless of the caller's account group or reachable
        // accounts. It defaults to the LLM channel; media channels are
        // requested explicitly (`?channel=video|image|audio|music|...`). The
        // admin Models page enables/disables a model through `ai_model.status`;
        // that enabled key set is read from PostgreSQL and cached for 15 min.
        let channel = match sdkwork_cloudrouter_router_service::api::parse_openai_models_channel(
            invocation.request.query.as_deref(),
        ) {
            Ok(channel) => channel,
            Err(message) => {
                invocation.dispatch.mode = DispatchMode::SyntheticLocalResponse;
                invocation.dispatch.response = Some(InvocationDispatchResponse::json(
                    StatusCode::BAD_REQUEST.as_u16(),
                    json!({
                        "error": {
                            "message": message,
                            "type": "invalid_request_error",
                            "param": sdkwork_cloudrouter_router_service::api::OPENAI_MODELS_CHANNEL_QUERY_PARAM,
                            "code": "invalid_request"
                        }
                    }),
                ));
                return;
            }
        };
        let enabled_catalog_keys = match open_api_model_exposure {
            Some(cache) => match cache.enabled_catalog_keys().await {
                Ok(keys) => Some(keys),
                Err(error) => {
                    tracing::warn!(
                        %error,
                        channel = channel.as_str(),
                        "open-api model exposure could not be loaded; falling back to the catalog channel"
                    );
                    None
                }
            },
            None => None,
        };
        let response = sdkwork_cloudrouter_router_service::api::list_openai_models(
            catalog,
            channel,
            enabled_catalog_keys.as_ref(),
        );
        invocation.dispatch.mode = DispatchMode::SyntheticLocalResponse;
        invocation.dispatch.response = Some(InvocationDispatchResponse::json(200, json!(response)));
        return;
    }

    if invocation.resource.surface == InvocationSurface::OpenAiCompatible
        && invocation.resource.resource_type == ResourceType::FreeEndpoint
        && invocation.resource.api_code == "openai.models"
        && invocation.request.method == axum::http::Method::GET
        && invocation.request.path.starts_with("/v1/models/")
        && invocation.request.path.ends_with("/groups")
    {
        // Cloud Router extension: the account groups that can serve one model.
        // The classifier keys every `/v1/models/<id>…` path to `openai.models`,
        // so this branch must come before the generic not-implemented default.
        let model = invocation
            .request
            .path
            .trim_start_matches("/v1/models/")
            .trim_end_matches("/groups")
            .trim_end_matches('/');
        let found =
            sdkwork_cloudrouter_router_service::application::resolve_catalog_model(catalog, model);
        let not_found = found.is_none();
        let response = match found {
            Some(found) => {
                let data = sdkwork_cloudrouter_router_service::application::model_group_options_for_context(
                    catalog,
                    &found,
                    invocation.subject.tenant_id,
                    invocation.subject.organization_id,
                    None,
                    Some(account_group_id),
                )
                .into_iter()
                .map(|group| {
                    json!({
                        "id": group.group_id.to_string(),
                        "code": group.group_code,
                        "name": group.group_name,
                        "defaultForModel": group.selected,
                    })
                })
                .collect::<Vec<_>>();
                json!({ "object": "list", "data": data })
            }
            None => json!({
                "error": {
                    "message": "model not found",
                    "type": "invalid_request_error",
                    "param": null,
                    "code": "model_not_found"
                }
            }),
        };
        invocation.dispatch.mode = DispatchMode::SyntheticLocalResponse;
        invocation.dispatch.response = Some(InvocationDispatchResponse::json(
            if not_found { 404 } else { 200 },
            response,
        ));
        return;
    }

    // Cloud Router extension: the OpenAI voice-management list path returns the
    // model catalog's curated voices for every speech vendor, with vendor and
    // voice metadata. `POST /v1/audio/voices` (voice creation/cloning) stays on
    // the normal upstream route; the wire shape stays OpenAI-compatible.
    if invocation.resource.surface == InvocationSurface::OpenAiCompatible
        && invocation.resource.api_code == "openai.audio.voices"
        && invocation.request.method == axum::http::Method::GET
        && invocation.request.path == "/v1/audio/voices"
    {
        let (status, response) =
            match sdkwork_cloudrouter_router_service::application::voice_catalog::voice_catalog_list_response() {
                Ok(response) => (200, response),
                Err(error) => (
                    500,
                    json!({
                        "error": {
                            "message": format!("voice catalog is unavailable: {error}"),
                            "type": "server_error",
                            "param": null,
                            "code": "voice_catalog_unavailable",
                        }
                    }),
                ),
            };
        invocation.dispatch.mode = DispatchMode::SyntheticLocalResponse;
        invocation.dispatch.response = Some(InvocationDispatchResponse::json(status, response));
        return;
    }

    if invocation.resource.surface == InvocationSurface::OpenAiCompatible
        && invocation.resource.resource_type == ResourceType::FreeEndpoint
        && invocation.resource.api_code == "openai.vendors"
        && invocation.request.method == axum::http::Method::GET
        && invocation.request.path == "/v1/vendors"
    {
        // Cloud Router extension: vendors (with their models) reachable for
        // the authenticated key's account group, mirroring the router path.
        let data = sdkwork_cloudrouter_router_service::api::list_group_scoped_vendors(
            catalog,
            account_group_id,
            invocation.subject.tenant_id,
            invocation.subject.organization_id,
        )
        .into_iter()
        .map(|vendor| {
            let models = vendor
                .models
                .into_iter()
                .map(|model| {
                    let mut entry = json!({ "id": model.id, "displayName": model.display_name });
                    if let Some(context_tokens) = model.context_tokens {
                        entry["contextTokens"] = json!(context_tokens);
                    }
                    if let Some(max_output_tokens) = model.max_output_tokens {
                        entry["maxOutputTokens"] = json!(max_output_tokens);
                    }
                    if !model.groups.is_empty() {
                        entry["groups"] = json!(model
                            .groups
                            .into_iter()
                            .map(|group| json!({
                                "id": group.id.to_string(),
                                "code": group.code,
                                "name": group.name,
                                "defaultForModel": group.selected,
                            }))
                            .collect::<Vec<_>>());
                    }
                    entry
                })
                .collect::<Vec<_>>();
            json!({
                "code": vendor.code,
                "name": vendor.name,
                "models": models
            })
        })
        .collect::<Vec<_>>();
        invocation.dispatch.mode = DispatchMode::SyntheticLocalResponse;
        invocation.dispatch.response = Some(InvocationDispatchResponse::json(
            200,
            json!({
                "object": "list",
                "data": data
            }),
        ));
        return;
    }

    if invocation.billing.mode == BillingMode::Free {
        invocation.dispatch.mode = DispatchMode::NoopFree;
    }
    apply_declared_not_implemented_defaults(invocation);
}

/// Synthesises the `501` the contract publishes for locally-answered
/// management operations that have no upstream route account.
///
/// A free endpoint with no synthetic body falls through to `NoopFree`, which
/// answers `204 No Content`. That is the wrong status for the operations below:
/// the open-api contract publishes each of them with an explicit `501`
/// response, so a caller driving the generated SDK receives a documented
/// status instead of an empty success body it cannot branch on. The
/// classification (and therefore the contract key) is unchanged — only the
/// locally-synthesised status differs, so routing, pricing and the free
/// billing mode stay exactly as classified.
fn apply_declared_not_implemented_defaults(invocation: &mut Invocation) {
    if invocation.resource.surface != InvocationSurface::OpenAiCompatible
        || invocation.resource.resource_type != ResourceType::FreeEndpoint
        || invocation.dispatch.mode != DispatchMode::NoopFree
    {
        return;
    }
    let declared_not_implemented = match invocation.resource.api_code.as_str() {
        // `GET /v1/models/{model}` — the model *list* is served locally; a
        // single-model lookup has no upstream route account.
        "openai.models" => {
            invocation.request.method == axum::http::Method::GET
                && invocation.request.path.starts_with("/v1/models/")
        }
        // `GET /v1/audio/voices/{voice_id}` — voice create/list are routed
        // management surfaces; per-voice retrieval is not.
        "openai.audio.voices" => {
            invocation.request.method == axum::http::Method::GET
                && invocation.request.path.starts_with("/v1/audio/voices/")
        }
        // `POST /v1/realtime/client_secrets` — minting is local; the durable
        // session surface is `POST /v1/realtime/sessions`.
        "openai.realtime" => {
            invocation.request.method == axum::http::Method::POST
                && invocation.request.path == "/v1/realtime/client_secrets"
        }
        _ => false,
    };
    if !declared_not_implemented {
        return;
    }
    invocation.dispatch.mode = DispatchMode::SyntheticLocalResponse;
    invocation.dispatch.response = Some(InvocationDispatchResponse::json(
        NOT_IMPLEMENTED_STATUS_CODE,
        json!({
            "error": {
                "message": format!(
                    "{} {} is declared by the Cloud Router Open API contract but has no upstream route account on this deployment",
                    invocation.request.method, invocation.request.path
                ),
                "type": "invalid_request_error",
                "param": null,
                "code": "not_implemented",
            }
        }),
    ));
}

/// The status the contract declares for published operations the gateway
/// answers locally. Kept as a named constant so the classifier, the contract
/// and this synthesis cannot drift on the number.
const NOT_IMPLEMENTED_STATUS_CODE: u16 = 501;

fn normalized_response_to_http(
    normalized: sdkwork_cloudrouter_router_service::application::InvocationNormalizedResponse,
) -> Response {
    let sdkwork_cloudrouter_router_service::application::InvocationNormalizedResponse {
        status_code,
        body,
        body_bytes,
        content_type,
        mut headers,
        stream_body,
        memory_guard,
    } = normalized;
    let gateway_generated_error =
        sdkwork_cloudrouter_http::take_gateway_generated_error(&mut headers);
    let status = StatusCode::from_u16(status_code).unwrap_or(StatusCode::BAD_GATEWAY);

    // For streaming responses, return the body directly without buffering
    if let Ok(Some(stream)) = stream_body.lock().map(|mut guard| guard.take()) {
        let mut response = Response::new(stream);
        *response.status_mut() = status;
        if let Some(ct) = content_type
            .as_deref()
            .filter(|value| !value.trim().is_empty())
            .and_then(|value| HeaderValue::from_str(value).ok())
        {
            response.headers_mut().insert(header::CONTENT_TYPE, ct);
        }
        response.headers_mut().extend(headers);
        if gateway_generated_error {
            sdkwork_cloudrouter_http::mark_gateway_generated_error_response(&mut response);
        }
        return response;
    }

    let body = body_bytes
        .or_else(|| body.map(|body| serde_json::to_vec(&body).unwrap_or_else(|_| b"{}".to_vec())));
    let body = body.unwrap_or_default();
    // Provider error responses are passed through, but the body must be
    // scrubbed so a provider that echoes the outbound credential (e.g.
    // `sk-...` or `Bearer ...` in a rejection reason) cannot leak it to the
    // gateway client across tenants.
    //
    // Only real text is scrubbed: `from_utf8_lossy` replaces every non-UTF-8
    // byte with U+FFFD, which corrupts a binary provider error page or a
    // truncated frame that is otherwise forwarded verbatim.
    let body = if !status.is_success() {
        match std::str::from_utf8(&body) {
            Ok(text) => redact_sensitive_tokens(text).into_bytes(),
            Err(_) => body,
        }
    } else {
        body
    };
    let body = match memory_guard {
        Some(memory_guard) => memory_guard.wrap_body(body),
        None => Body::from(body),
    };
    let mut response = Response::new(body);
    *response.status_mut() = status;
    if let Some(content_type) = content_type
        .as_deref()
        .filter(|value| !value.trim().is_empty())
        .and_then(|value| HeaderValue::from_str(value).ok())
    {
        response
            .headers_mut()
            .insert(header::CONTENT_TYPE, content_type);
    }
    response.headers_mut().extend(headers);
    if gateway_generated_error {
        sdkwork_cloudrouter_http::mark_gateway_generated_error_response(&mut response);
    }
    response
}

/// Extract the client IP address from request parts.
///
/// When `trust_forwarded_headers` is `false` (the default), the function
/// reads the IP from the axum `ConnectInfo<SocketAddr>` request extension
/// and ignores any client-supplied `x-forwarded-for` or `x-real-ip` headers
/// to prevent IP spoofing and rate-limit bypass.
///
/// When `trust_forwarded_headers` is `true`, the function trusts the first
/// valid IP from `x-forwarded-for` (falling back to `x-real-ip`). This must
/// only be enabled behind a controlled reverse proxy.
pub(crate) fn extract_client_ip(
    parts: &axum::http::request::Parts,
    trust_forwarded_headers: bool,
) -> Option<String> {
    if !trust_forwarded_headers {
        return parts
            .extensions
            .get::<ConnectInfo<SocketAddr>>()
            .map(|ConnectInfo(addr)| addr.ip().to_string());
    }
    extract_client_ip_from_headers(&parts.headers, true)
}

pub(crate) fn extract_client_ip_from_headers(
    headers: &HeaderMap,
    trust_forwarded_headers: bool,
) -> Option<String> {
    if !trust_forwarded_headers {
        return None;
    }
    header_text(headers, "x-forwarded-for")
        .and_then(|value| value.split(',').next().map(str::trim).map(str::to_owned))
        .filter(|value| !value.is_empty())
        .or_else(|| header_text(headers, "x-real-ip"))
}

/// Redact sensitive credential tokens from error messages before they are
/// returned to API clients, using the shared redaction helper so the gateway
/// HTTP error path matches the invocation pipeline's error body redaction.
fn redact_sensitive_tokens(message: &str) -> String {
    sdkwork_cloudrouter_router_service::redaction::redact_sensitive_tokens(message)
}

/// key 绑定组织但用户已不是该组织成员：显式 403（对齐行业行为，
/// 失效 key 不允许继续消耗团队余额）。
fn forbidden_billing_subject_response(organization_id: i64) -> Response {
    let body = json!({
        "error": {
            "message": format!(
                "api key is bound to organization {organization_id} but the user is no longer an active member; billing subject resolution failed"
            ),
            "type": "invalid_request_error",
            "param": null,
            "code": "billing_subject_membership_required"
        }
    });
    let body = serde_json::to_vec(&body).unwrap_or_else(|_| b"{}".to_vec());
    let mut response = Response::new(Body::from(body));
    *response.status_mut() = StatusCode::FORBIDDEN;
    response.headers_mut().insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/json"),
    );
    sdkwork_cloudrouter_http::mark_gateway_generated_error_response(&mut response);
    response
}

pub(crate) fn response_from_policy_violation(
    violation: &GatewayInvocationPolicyViolation,
) -> Response {
    match violation {
        GatewayInvocationPolicyViolation::Forbidden(message) => {
            let error = InvocationError::new(InvocationErrorKind::Authorization, message.clone());
            response_from_invocation_error(&error)
        }
        GatewayInvocationPolicyViolation::RateLimited {
            message,
            retry_after_secs,
        } => {
            let body = json!({
                "error": {
                    "message": message,
                    "type": "rate_limit_error",
                    "param": null,
                    "code": "rate_limit_exceeded"
                }
            });
            let body = serde_json::to_vec(&body).unwrap_or_else(|_| b"{}".to_vec());
            let mut response = Response::new(Body::from(body));
            *response.status_mut() = StatusCode::TOO_MANY_REQUESTS;
            response.headers_mut().insert(
                header::CONTENT_TYPE,
                HeaderValue::from_static("application/json"),
            );
            if let Ok(value) = HeaderValue::from_str(&retry_after_secs.to_string()) {
                response.headers_mut().insert(header::RETRY_AFTER, value);
            }
            sdkwork_cloudrouter_http::mark_gateway_generated_error_response(&mut response);
            response
        }
    }
}

pub(crate) fn response_from_invocation_error(error: &InvocationError) -> Response {
    let status = match error.kind {
        InvocationErrorKind::InvalidRequest | InvocationErrorKind::ResourceClassification => {
            StatusCode::BAD_REQUEST
        }
        InvocationErrorKind::Authentication => StatusCode::UNAUTHORIZED,
        InvocationErrorKind::Authorization
        | InvocationErrorKind::ModelForbidden
        | InvocationErrorKind::TeamSeatRequired
        | InvocationErrorKind::TeamCreditsRequired => StatusCode::FORBIDDEN,
        // No routable upstream account/model: the gateway cannot serve the
        // request right now → 503, consistent with the router-service explicit
        // routers (`upstream_route_unavailable`) and the auth-token channel.
        InvocationErrorKind::Routing
        | InvocationErrorKind::TeamSeatUnavailable
        | InvocationErrorKind::TeamCreditsUnavailable => StatusCode::SERVICE_UNAVAILABLE,
        // Published operation whose vendor billing/reconciliation path is not
        // enabled. A retry will not help; 501 tells the caller this gateway
        // deliberately does not implement that billing mode yet.
        InvocationErrorKind::BillingUnavailable => StatusCode::NOT_IMPLEMENTED,
        // Genuine upstream/transport failures after a route was selected → 502.
        InvocationErrorKind::Pricing
        | InvocationErrorKind::Dispatch
        | InvocationErrorKind::ProviderPassthroughFailed
        | InvocationErrorKind::Usage
        | InvocationErrorKind::Telemetry
        | InvocationErrorKind::Internal => StatusCode::BAD_GATEWAY,
        // A rejected precharge hold means the caller cannot fund the request
        // right now. 402 keeps it distinguishable from a genuine bad gateway so
        // clients surface a recharge action instead of a retry hint.
        InvocationErrorKind::InsufficientBalance => StatusCode::PAYMENT_REQUIRED,
        InvocationErrorKind::Idempotency => StatusCode::CONFLICT,
        InvocationErrorKind::RateLimit => StatusCode::TOO_MANY_REQUESTS,
    };
    let body = json!({
        "error": {
            // Client-caused rejections keep their authored reason; server-side
            // failures expose a flat message so internal detail (database
            // errors, connection strings, file paths) never reaches the caller.
            // The full reason is logged above with the same machine `code`.
            "message": if error.kind.exposes_message() {
                redact_sensitive_tokens(&error.message)
            } else {
                tracing::error!(
                    error_kind = ?error.kind,
                    error_code = error.kind.code(),
                    internal_message = %error.message,
                    "suppressing internal error detail from the client response"
                );
                error.kind.public_message().to_owned()
            },
            // Official OpenAI error type for SDK/client compatibility; the
            // detailed internal reason stays in `code`.
            "type": error.kind.openai_error_type(),
            "param": null,
            "code": error.kind.code()
        }
    });
    let body = serde_json::to_vec(&body).unwrap_or_else(|_| b"{}".to_vec());
    let mut response = Response::new(Body::from(body));
    *response.status_mut() = status;
    response.headers_mut().insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/json"),
    );
    if status == StatusCode::TOO_MANY_REQUESTS {
        if let Some(retry_after) = error.retry_after_secs {
            if let Ok(value) = HeaderValue::from_str(&retry_after.to_string()) {
                response.headers_mut().insert(header::RETRY_AFTER, value);
            }
        }
    }
    sdkwork_cloudrouter_http::mark_gateway_generated_error_response(&mut response);
    response
}

fn not_found_response() -> Response {
    let body = json!({
        "error": {
            "message": "Not found",
            "type": "invalid_request_error",
            "param": null,
            "code": "not_found"
        }
    });
    let body = serde_json::to_vec(&body).unwrap_or_else(|_| b"{}".to_vec());
    let mut response = Response::new(Body::from(body));
    *response.status_mut() = StatusCode::NOT_FOUND;
    response.headers_mut().insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/json"),
    );
    sdkwork_cloudrouter_http::mark_gateway_generated_error_response(&mut response);
    response
}

fn empty_response() -> Response {
    let mut response = Response::new(Body::empty());
    *response.status_mut() = StatusCode::NO_CONTENT;
    response
}

fn header_text(headers: &HeaderMap, name: &str) -> Option<String> {
    headers
        .get(name)
        .and_then(|value| value.to_str().ok())
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_owned)
}

/// Parse the `Content-Length` header into a byte count.
///
/// Returns `None` when the header is absent or not a valid non-negative
/// integer. A malformed `Content-Length` is treated as unknown rather than
/// an error so the downstream `to_bytes` limit still applies as a safety net.
fn content_length_from_headers(headers: &HeaderMap) -> Option<usize> {
    headers
        .get(header::CONTENT_LENGTH)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.trim().parse::<usize>().ok())
}

fn invalid_request(message: impl Into<String>) -> InvocationError {
    InvocationError::new(InvocationErrorKind::InvalidRequest, message)
}

#[cfg(test)]
mod gateway_dispatch_defaults_tests {
    use super::apply_gateway_dispatch_defaults;
    use axum::http::Method;
    use sdkwork_cloudrouter_router_service::application::{
        AuthenticatedApiKeyContext, DispatchMode, Invocation, InvocationBilling, InvocationRequest,
        InvocationResource, InvocationSubject,
    };
    use sdkwork_cloudrouter_router_service::domain::{
        AiModel, DecimalValue, GatewayApiKey, ModelUpstreamRoute, ModelVendor,
        ModelVendorDefinition, RoutingCapability, UpstreamAccountGroup, UpstreamAccountRoute,
    };
    use sdkwork_cloudrouter_router_service::infrastructure::InMemoryPricingCatalog;

    fn subject() -> InvocationSubject {
        InvocationSubject::from_api_key_context(AuthenticatedApiKeyContext {
            tenant_id: 100001,
            organization_id: 0,
            user_id: 30,
            api_key_id: 100,
            api_key_name_snapshot: "Test key".to_owned(),
            group_id: 10,
            group_code: "standard-group".to_owned(),
            pricing_plan_code: "standard".to_owned(),
        })
    }

    fn vendors_invocation() -> Invocation {
        Invocation::new(
            InvocationRequest::new(Method::GET, "/v1/vendors"),
            subject(),
            InvocationResource::free_endpoint(
                "openai/management/vendors",
                "openai.vendors",
                RoutingCapability::Network,
            ),
            InvocationBilling::free(),
        )
    }

    fn catalog() -> InMemoryPricingCatalog {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_vendor(ModelVendorDefinition::new(
            "openai",
            ModelVendor::OpenAi,
            "OpenAI",
        ));
        catalog.add_model(AiModel::new(
            "gpt-4o-mini",
            "GPT-4o mini",
            "openai",
            vec!["chat", "tools"],
        ));
        // A model the group cannot route to: no upstream model route exists,
        // so group-scoped model listings must exclude it.
        catalog.add_model(AiModel::new(
            "gpt-4o",
            "GPT-4o",
            "openai",
            vec!["chat", "tools"],
        ));
        catalog.add_upstream_account_group(UpstreamAccountGroup::new(
            10,
            "standard-group",
            "standard",
            DecimalValue::parse("1.000000").unwrap(),
        ));
        catalog.add_upstream_account_route(
            UpstreamAccountRoute::new("openai-supplier", 1001)
                .with_account_group_binding(10, 100, 100)
                .with_upstream_endpoint(Some("https://api.openai.com"), Some("cred:openai")),
        );
        catalog.add_model_upstream_route(ModelUpstreamRoute::new(
            "gpt-4o-mini",
            "openai-supplier",
            1001,
            "gpt-4o-mini",
        ));
        catalog.add_api_key(GatewayApiKey::new(101, 10, "sk-live", "hash"));
        catalog
    }

    fn model_groups_invocation(model: &str) -> Invocation {
        Invocation::new(
            InvocationRequest::new(Method::GET, format!("/v1/models/{model}/groups")),
            subject(),
            InvocationResource::free_endpoint(
                "openai/management/models",
                "openai.models",
                RoutingCapability::Network,
            ),
            InvocationBilling::free(),
        )
    }

    #[tokio::test]
    async fn model_groups_endpoint_lists_the_groups_that_serve_the_model() {
        let mut invocation = model_groups_invocation("gpt-4o-mini");
        apply_gateway_dispatch_defaults(&mut invocation, &catalog(), 10, None).await;
        assert_eq!(
            invocation.dispatch.mode,
            DispatchMode::SyntheticLocalResponse
        );
        let response = invocation.dispatch.response.expect("synthetic response");
        assert_eq!(200, response.status_code);
        let body = response.body.expect("json body");
        assert_eq!("list", body["object"]);
        let groups = body["data"].as_array().expect("group data array");
        assert_eq!(1, groups.len());
        assert_eq!("10", groups[0]["id"]);
        assert_eq!("standard-group", groups[0]["code"]);
    }

    #[tokio::test]
    async fn model_groups_endpoint_accepts_vendor_prefixed_and_encoded_model_ids() {
        for model in ["openai/gpt-4o-mini", "openai%2Fgpt-4o-mini"] {
            let mut invocation = model_groups_invocation(model);
            apply_gateway_dispatch_defaults(&mut invocation, &catalog(), 10, None).await;
            let response = invocation.dispatch.response.expect("synthetic response");
            assert_eq!(200, response.status_code, "model id {model}");
            let body = response.body.expect("json body");
            let groups = body["data"].as_array().expect("group data array");
            assert_eq!(1, groups.len(), "model id {model}");
        }
    }

    #[tokio::test]
    async fn model_groups_endpoint_returns_404_for_an_unknown_model() {
        let mut invocation = model_groups_invocation("does-not-exist");
        apply_gateway_dispatch_defaults(&mut invocation, &catalog(), 10, None).await;
        let response = invocation.dispatch.response.expect("synthetic response");
        assert_eq!(404, response.status_code);
        let body = response.body.expect("json body");
        assert_eq!("model_not_found", body["error"]["code"]);
    }

    #[tokio::test]
    async fn vendors_request_becomes_synthetic_response_scoped_to_the_account_group() {
        let mut invocation = vendors_invocation();
        apply_gateway_dispatch_defaults(&mut invocation, &catalog(), 10, None).await;
        assert_eq!(
            invocation.dispatch.mode,
            DispatchMode::SyntheticLocalResponse
        );
        let response = invocation.dispatch.response.expect("synthetic response");
        assert_eq!(200, response.status_code);
        let body = response.body.expect("json body");
        assert_eq!("list", body["object"]);
        let vendors = body["data"].as_array().expect("vendor data array");
        assert_eq!(1, vendors.len());
        assert_eq!("openai", vendors[0]["code"]);
        assert_eq!("OpenAI", vendors[0]["name"]);
        assert_eq!("gpt-4o-mini", vendors[0]["models"][0]["id"]);
        assert_eq!("GPT-4o mini", vendors[0]["models"][0]["displayName"]);
    }

    #[tokio::test]
    async fn vendors_response_is_empty_for_groups_without_callable_accounts() {
        let mut invocation = vendors_invocation();
        apply_gateway_dispatch_defaults(&mut invocation, &catalog(), 99, None).await;
        assert_eq!(
            invocation.dispatch.mode,
            DispatchMode::SyntheticLocalResponse
        );
        let response = invocation.dispatch.response.expect("synthetic response");
        let body = response.body.expect("json body");
        assert_eq!(0, body["data"].as_array().expect("data array").len());
    }

    #[tokio::test]
    async fn models_response_lists_every_vendor_regardless_of_account_group_scope() {
        let mut catalog = catalog();
        catalog.add_model(AiModel::new(
            "deepseek-flash",
            "DeepSeek Flash",
            "deepseek",
            vec!["chat"],
        ));
        let mut invocation = models_invocation();
        apply_gateway_dispatch_defaults(&mut invocation, &catalog, 10, None).await;
        assert_eq!(
            invocation.dispatch.mode,
            DispatchMode::SyntheticLocalResponse
        );
        let body = invocation
            .dispatch
            .response
            .expect("synthetic response")
            .body
            .expect("json body");
        let models = body["data"].as_array().expect("model data array");
        let ids = models
            .iter()
            .map(|model| model["id"].as_str().unwrap_or_default())
            .collect::<Vec<_>>();
        // Catalog-wide: every vendor and even models this account group cannot
        // currently route to are listed.
        assert_eq!(vec!["gpt-4o-mini", "gpt-4o", "deepseek-flash"], ids);
        assert_eq!("GPT-4o mini", models[0]["displayName"]);
        assert_eq!("OpenAI", models[0]["vendorDisplayName"]);
        assert!(models.iter().all(|model| model.get("groups").is_none()));
    }

    #[tokio::test]
    async fn models_response_defaults_to_llm_and_media_channels_are_explicit() {
        let mut catalog = catalog();
        catalog.add_model(AiModel::new(
            "gpt-image-2",
            "GPT Image 2",
            "openai",
            vec!["image"],
        ));
        catalog.add_model(AiModel::new("sora-2", "Sora 2", "openai", vec!["video"]));
        catalog.add_model(AiModel::new(
            "gpt-realtime",
            "GPT Realtime",
            "openai",
            vec!["audio", "text_to_speech"],
        ));
        catalog.add_model(AiModel::new(
            "mureka-o2",
            "Mureka O2",
            "mureka",
            vec!["music"],
        ));

        let model_ids = |invocation: &Invocation| -> Vec<String> {
            invocation
                .dispatch
                .response
                .as_ref()
                .and_then(|response| response.body.as_ref())
                .and_then(|body| body["data"].as_array())
                .map(|models| {
                    models
                        .iter()
                        .map(|model| model["id"].as_str().unwrap_or_default().to_owned())
                        .collect()
                })
                .unwrap_or_default()
        };

        let mut invocation = models_invocation();
        apply_gateway_dispatch_defaults(&mut invocation, &catalog, 10, None).await;
        assert_eq!(
            vec!["gpt-4o-mini".to_owned(), "gpt-4o".to_owned()],
            model_ids(&invocation)
        );

        for (channel, expected) in [
            ("image", "gpt-image-2"),
            ("video", "sora-2"),
            ("audio", "gpt-realtime"),
            ("music", "mureka-o2"),
        ] {
            let mut invocation = models_invocation_with_query(&format!("channel={channel}"));
            apply_gateway_dispatch_defaults(&mut invocation, &catalog, 10, None).await;
            assert_eq!(
                vec![expected.to_owned()],
                model_ids(&invocation),
                "channel {channel}"
            );
        }

        let mut invocation = models_invocation_with_query("channel=not_a_channel");
        apply_gateway_dispatch_defaults(&mut invocation, &catalog, 10, None).await;
        let response = invocation.dispatch.response.expect("synthetic response");
        assert_eq!(400, response.status_code);
        let body = response.body.expect("json body");
        assert_eq!("invalid_request", body["error"]["code"]);
        assert_eq!("channel", body["error"]["param"]);
    }

    #[tokio::test]
    async fn other_free_endpoints_keep_the_noop_free_dispatch() {
        let mut invocation = Invocation::new(
            InvocationRequest::new(Method::GET, "/v1/batches"),
            subject(),
            InvocationResource::free_endpoint(
                "openai/management/batches",
                "openai.batches",
                RoutingCapability::Network,
            ),
            InvocationBilling::free(),
        );
        apply_gateway_dispatch_defaults(&mut invocation, &catalog(), 10, None).await;
        assert_eq!(invocation.dispatch.mode, DispatchMode::NoopFree);
        assert!(invocation.dispatch.response.is_none());
    }

    fn models_invocation() -> Invocation {
        Invocation::new(
            InvocationRequest::new(Method::GET, "/v1/models"),
            subject(),
            InvocationResource::free_endpoint(
                "openai/management/models",
                "openai.models",
                RoutingCapability::Network,
            ),
            InvocationBilling::free(),
        )
    }

    fn models_invocation_with_query(query: &str) -> Invocation {
        Invocation::new(
            InvocationRequest::new(Method::GET, format!("/v1/models?{query}")),
            subject(),
            InvocationResource::free_endpoint(
                "openai/management/models",
                "openai.models",
                RoutingCapability::Network,
            ),
            InvocationBilling::free(),
        )
    }

    #[tokio::test]
    async fn models_request_lists_the_catalog_even_without_callable_accounts() {
        let mut invocation = models_invocation();
        apply_gateway_dispatch_defaults(&mut invocation, &catalog(), 99, None).await;

        let response = invocation.dispatch.response.expect("synthetic response");
        let body = response.body.expect("json body");
        let models = body["data"].as_array().expect("models array");
        let ids = models
            .iter()
            .map(|model| model["id"].as_str().unwrap_or_default())
            .collect::<Vec<_>>();
        assert_eq!(vec!["gpt-4o-mini", "gpt-4o"], ids);
    }

    struct FakeEnabledModels(std::collections::BTreeSet<String>);

    impl sdkwork_cloudrouter_router_service::application::SystemCatalogModelExposureSource
        for FakeEnabledModels
    {
        fn load_enabled_catalog_keys(
            &self,
        ) -> sdkwork_cloudrouter_router_service::application::SystemCatalogModelExposureFuture<
            '_,
            std::collections::BTreeSet<String>,
        > {
            let keys = self.0.clone();
            Box::pin(async move { Ok(keys) })
        }
    }

    #[tokio::test]
    async fn models_response_only_lists_admin_enabled_models() {
        use sdkwork_cloudrouter_router_service::application::SystemCatalogModelExposureCache;

        let mut catalog = catalog();
        catalog.add_model(AiModel::new(
            "gpt-image-2",
            "GPT Image 2",
            "openai",
            vec!["image"],
        ));
        let keys: std::collections::BTreeSet<String> = [
            "openai/gpt-4o-mini".to_owned(),
            "openai/gpt-image-2".to_owned(),
        ]
        .into_iter()
        .collect();
        let exposure = SystemCatalogModelExposureCache::new(std::sync::Arc::new(FakeEnabledModels(keys)));

        let mut invocation = models_invocation();
        apply_gateway_dispatch_defaults(&mut invocation, &catalog, 10, Some(&exposure)).await;
        let body = invocation
            .dispatch
            .response
            .expect("synthetic response")
            .body
            .expect("json body");
        let ids = body["data"]
            .as_array()
            .expect("models array")
            .iter()
            .map(|model| model["id"].as_str().unwrap_or_default())
            .collect::<Vec<_>>();
        assert_eq!(vec!["gpt-4o-mini"], ids);

        let mut invocation = models_invocation_with_query("channel=image");
        apply_gateway_dispatch_defaults(&mut invocation, &catalog, 10, Some(&exposure)).await;
        let body = invocation
            .dispatch
            .response
            .expect("synthetic response")
            .body
            .expect("json body");
        let ids = body["data"]
            .as_array()
            .expect("models array")
            .iter()
            .map(|model| model["id"].as_str().unwrap_or_default())
            .collect::<Vec<_>>();
        assert_eq!(vec!["gpt-image-2"], ids);
    }
}

#[cfg(test)]
mod billing_unavailable_tests {
    use super::response_from_invocation_error;
    use axum::http::StatusCode;
    use sdkwork_cloudrouter_router_service::application::{InvocationError, InvocationErrorKind};

    #[tokio::test]
    async fn billing_unavailable_maps_to_not_implemented() {
        let error = InvocationError::new(
            InvocationErrorKind::BillingUnavailable,
            "async usage reconciliation is not enabled",
        );
        let response = response_from_invocation_error(&error);
        assert_eq!(StatusCode::NOT_IMPLEMENTED, response.status());
        let bytes = axum::body::to_bytes(response.into_body(), 4096)
            .await
            .expect("error body");
        let body: serde_json::Value = serde_json::from_slice(&bytes).expect("json error");
        assert_eq!("billing_unavailable", body["error"]["code"]);
        assert_eq!("server_error", body["error"]["type"]);
    }
}

#[cfg(test)]
mod error_sanitization_tests {
    use axum::http::StatusCode;
    use sdkwork_cloudrouter_router_service::application::{InvocationError, InvocationErrorKind};

    use super::{attach_route_failure_headers, response_from_invocation_error};

    async fn body_json(response: axum::response::Response) -> serde_json::Value {
        let bytes = axum::body::to_bytes(response.into_body(), 8192)
            .await
            .expect("error body");
        serde_json::from_slice(&bytes).expect("json error")
    }

    /// A server-side failure must not echo database or infrastructure text.
    #[tokio::test]
    async fn internal_error_detail_is_not_returned_to_the_client() {
        let error = InvocationError::new(
            InvocationErrorKind::Internal,
            "postgres://sdkwork_ai_dev:secret@127.0.0.1:5432/db pool timed out while waiting for an open connection",
        );
        let response = response_from_invocation_error(&error);
        assert_eq!(StatusCode::BAD_GATEWAY, response.status());
        let body = body_json(response).await;
        let message = body["error"]["message"].as_str().expect("message");
        assert_eq!(
            InvocationErrorKind::Internal.public_message(),
            message,
            "internal detail must be replaced: {body}"
        );
        assert!(!message.contains("postgres"));
        assert!(body["error"]["message"]
            .as_str()
            .is_some_and(|value| !value.contains("secret")));
        // The machine code still tells the caller which stage failed.
        assert_eq!(
            "internal_error",
            body["error"]["code"].as_str().unwrap_or("")
        );
    }

    /// Client-caused rejections keep their authored, actionable reason.
    #[tokio::test]
    async fn client_errors_keep_their_message() {
        let error = InvocationError::new(
            InvocationErrorKind::InvalidRequest,
            "model `gpt-9` does not exist",
        );
        let body = body_json(response_from_invocation_error(&error)).await;
        assert_eq!(
            Some("model `gpt-9` does not exist"),
            body["error"]["message"].as_str()
        );
    }

    /// The route-reason header is browser-readable, so internal detail must not
    /// ride on it; a provider-side reason stays useful.
    #[test]
    fn route_reason_drops_internal_detail_but_keeps_provider_reasons() {
        let mut response = axum::response::Response::new(axum::body::Body::empty());
        attach_route_failure_headers(
            &mut response,
            502,
            Some("dispatch_failed"),
            Some("pool timed out while waiting for an open connection"),
        );
        assert_eq!(
            Some("upstream invocation failed"),
            response
                .headers()
                .get("x-sdkwork-route-reason")
                .and_then(|value| value.to_str().ok())
        );

        let mut provider_response = axum::response::Response::new(axum::body::Body::empty());
        attach_route_failure_headers(
            &mut provider_response,
            429,
            Some("provider_http_429"),
            Some("provider rate limit reached; retry later"),
        );
        assert_eq!(
            Some("provider rate limit reached; retry later"),
            provider_response
                .headers()
                .get("x-sdkwork-route-reason")
                .and_then(|value| value.to_str().ok())
        );
    }
}

#[cfg(test)]
mod trace_header_tests {
    use axum::body::Body;
    use axum::http::{HeaderValue, StatusCode};
    use axum::response::Response;

    use super::attach_trace_response_headers;

    fn empty_response() -> Response {
        let mut response = Response::new(Body::empty());
        *response.status_mut() = StatusCode::OK;
        response
    }

    /// OpenAI SDKs read the server request id from `x-request-id`; the gateway
    /// must provide its own when the provider did not send one, and must never
    /// overwrite the provider's.
    #[test]
    fn gateway_request_id_is_exposed_unless_the_provider_sent_one() {
        let mut response = empty_response();
        attach_trace_response_headers(
            &mut response,
            "req-gateway",
            Some("4bf92f3577b34da6a3ce929d0e0e4736"),
        );
        assert_eq!(
            Some("req-gateway"),
            response
                .headers()
                .get("x-request-id")
                .and_then(|value| value.to_str().ok())
        );
        assert_eq!(
            Some("4bf92f3577b34da6a3ce929d0e0e4736"),
            response
                .headers()
                .get("x-sdkwork-trace-id")
                .and_then(|value| value.to_str().ok())
        );
        // The W3C parent-id must be non-zero or strict collectors drop the trace.
        let traceparent = response
            .headers()
            .get("traceparent")
            .and_then(|value| value.to_str().ok())
            .expect("traceparent");
        assert!(
            !traceparent.contains("-0000000000000000-"),
            "all-zero parent-id is invalid: {traceparent}"
        );

        let mut upstream_named = empty_response();
        upstream_named
            .headers_mut()
            .insert("x-request-id", HeaderValue::from_static("req_upstream"));
        attach_trace_response_headers(&mut upstream_named, "req-gateway", None);
        assert_eq!(
            Some("req_upstream"),
            upstream_named
                .headers()
                .get("x-request-id")
                .and_then(|value| value.to_str().ok())
        );
    }
}

#[cfg(test)]
mod protocol_error_mapping_tests {
    use axum::body::Body;
    use axum::http::{header, HeaderValue, StatusCode};
    use axum::response::Response;

    use super::normalize_gateway_error_protocol;

    #[tokio::test]
    async fn upstream_protocol_error_is_forwarded_without_rewriting() {
        let upstream_body = r#"{"type":"error","error":{"type":"overloaded_error","message":"busy","retry_after":2}}"#;
        let mut response = Response::new(Body::from(upstream_body));
        *response.status_mut() = StatusCode::TOO_MANY_REQUESTS;
        response.headers_mut().insert(
            header::CONTENT_TYPE,
            HeaderValue::from_static("application/json"),
        );
        normalize_gateway_error_protocol(&mut response, Some("anthropic-messages"), None).await;
        let body = axum::body::to_bytes(response.into_body(), 2048)
            .await
            .expect("upstream response body");
        assert_eq!(
            upstream_body,
            std::str::from_utf8(&body).expect("utf8 body")
        );
    }

    #[tokio::test]
    async fn marked_gateway_error_is_converted_to_anthropic_wire_shape() {
        let mut response = Response::new(Body::from(
            r#"{"error":{"message":"invalid input","type":"invalid_request_error","code":"bad_request"}}"#,
        ));
        *response.status_mut() = StatusCode::BAD_REQUEST;
        sdkwork_cloudrouter_http::mark_gateway_generated_error_response(&mut response);
        normalize_gateway_error_protocol(&mut response, Some("anthropic-messages"), None).await;
        let body = axum::body::to_bytes(response.into_body(), 2048)
            .await
            .expect("gateway response body");
        let body: serde_json::Value = serde_json::from_slice(&body).expect("JSON error");
        assert_eq!("error", body["type"]);
        assert_eq!("invalid_request_error", body["error"]["type"]);
        assert_eq!("invalid input", body["error"]["message"]);
    }

    #[tokio::test]
    async fn marked_organization_account_group_error_keeps_the_actionable_message() {
        let message = "organization login scope has 16 organization-scoped upstream account group(s) serving capability 'llm' for model 'deepseek/deepseek-flash', but none is selected as the default for this request; mark one of this organization's account groups as the default for that capability or configure a model routing rule to one of them";
        let mut response = Response::new(Body::from(
            serde_json::to_vec(&serde_json::json!({
                "error": {
                    "message": message,
                    "type": "server_error",
                    "param": null,
                    "code": "organization_account_group_unavailable"
                }
            }))
            .expect("error body"),
        ));
        *response.status_mut() = StatusCode::SERVICE_UNAVAILABLE;
        response.headers_mut().insert(
            header::CONTENT_TYPE,
            HeaderValue::from_static("application/json"),
        );
        sdkwork_cloudrouter_http::mark_gateway_generated_error_response(&mut response);
        normalize_gateway_error_protocol(&mut response, Some("anthropic-messages"), None).await;
        assert_eq!(StatusCode::SERVICE_UNAVAILABLE, response.status());
        let body = axum::body::to_bytes(response.into_body(), 4096)
            .await
            .expect("gateway response body");
        let body: serde_json::Value = serde_json::from_slice(&body).expect("JSON error");
        assert_eq!("error", body["type"]);
        assert_eq!("overloaded_error", body["error"]["type"]);
        assert_eq!(message, body["error"]["message"]);
        assert!(body["request_id"].as_str().is_some());
    }
}

#[cfg(test)]
mod official_root_path_tests {
    use super::{classify_request, official_sticky_object_candidates};
    use axum::http::{Method, Uri};

    fn classify(method: Method, original: &str, canonical: Option<&str>) -> (String, String) {
        let uri: Uri = original.parse().expect("valid uri");
        let (classification, invocation_path) =
            classify_request(&method, &uri, canonical).expect("request classifies");
        (classification.resource.route_key, invocation_path)
    }

    #[test]
    fn official_anthropic_root_classifies_and_keeps_deepseek_compat_path() {
        let (route_key, invocation_path) =
            classify(Method::POST, "/v1/messages", Some("/anthropic/v1/messages"));
        assert_eq!("anthropic.messages", route_key);
        assert_eq!("/v1/messages", invocation_path);

        let (route_key, invocation_path) = classify(Method::POST, "/anthropic/v1/messages", None);
        assert_eq!("anthropic.messages", route_key);
        assert_eq!("/v1/messages", invocation_path);
    }

    #[test]
    fn official_google_and_openai_compatible_roots_classify() {
        let (route_key, invocation_path) = classify(
            Method::POST,
            "/v1beta/models/gemini-2.5-pro:generateContent",
            Some("/google/v1beta/models/gemini-2.5-pro:generateContent"),
        );
        assert_eq!("gemini.generate_content", route_key);
        assert_eq!(
            "/v1beta/models/gemini-2.5-pro:generateContent",
            invocation_path
        );

        let (route_key, invocation_path) = classify(
            Method::POST,
            "/v1beta/openai/chat/completions",
            Some("/v1/chat/completions"),
        );
        assert_eq!("openai/model/chat_completions", route_key);
        assert_eq!("/v1/chat/completions", invocation_path);
    }

    #[test]
    fn official_media_roots_classify_after_canonicalization() {
        let (route_key, _) = classify(
            Method::POST,
            "/ent/v2/text2video",
            Some("/vidu/ent/v2/text2video"),
        );
        assert_eq!("vidu.text_to_video", route_key);

        let (route_key, _) = classify(Method::POST, "/v1/t2a_v2", Some("/minimax/v1/t2a_v2"));
        assert_eq!("minimax.text_to_speech", route_key);

        let (route_key, _) = classify(
            Method::POST,
            "/v1/flux-2-pro",
            Some("/black_forest_labs/v1/flux-2-pro"),
        );
        assert_eq!("black_forest_labs.image_generation", route_key);
    }

    #[test]
    fn ambiguous_poll_paths_are_resolved_through_sticky_object_candidates() {
        assert_eq!(
            official_sticky_object_candidates("/v1/tasks/task-1"),
            vec![("task", "task-1".to_owned())]
        );
        assert_eq!(
            official_sticky_object_candidates("/api/v3/contents/generations/tasks/task-1"),
            vec![("task", "task-1".to_owned())]
        );
        assert_eq!(
            official_sticky_object_candidates("/v1/videos/video-1"),
            vec![
                ("video_task", "video-1".to_owned()),
                ("video", "video-1".to_owned()),
            ]
        );
        assert_eq!(
            official_sticky_object_candidates("/v1/images/image-1"),
            vec![("image_task", "image-1".to_owned())]
        );
        assert!(official_sticky_object_candidates("/v1/images/generations").is_empty());
        assert!(official_sticky_object_candidates("/v1/videos/generations").is_empty());
        assert!(official_sticky_object_candidates("/v1/chat/completions").is_empty());
    }
}

#[cfg(test)]
mod official_contract_root_tests {
    use super::classify_request;
    use axum::http::{Method, Uri};
    use sdkwork_cloudrouter_http::official_open_api_paths::{
        canonical_official_open_api_path, official_colliding_open_api_path,
        OFFICIAL_OPEN_API_ROOT_PREFIXES,
    };
    use serde_json::Value;

    const CONTRACT: &str =
        include_str!("../../../apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json");

    fn concrete_path(path: &str) -> String {
        let mut output = String::new();
        let mut characters = path.chars();
        while let Some(character) = characters.next() {
            if character == '{' {
                for inner in characters.by_ref() {
                    if inner == '}' {
                        break;
                    }
                }
                output.push_str("sample");
            } else {
                output.push(character);
            }
        }
        output
    }

    fn is_root_path(path: &str) -> bool {
        if path == "/v1" || path.starts_with("/v1/") {
            return true;
        }
        OFFICIAL_OPEN_API_ROOT_PREFIXES
            .iter()
            .any(|prefix| path == *prefix || path.starts_with(&format!("{prefix}/")))
    }

    /// Maps a published contract alias to the vendor's official root path.
    ///
    /// The contract keeps the legacy `/<vendor>/...` rows so the existing SDKs
    /// keep working; this table is the independent official-path expectation
    /// the runtime must satisfy for a drop-in client.
    fn official_path_for_contract(path: &str) -> String {
        match path {
            "/kling/v1/tasks/{task_id}" => "/v1/images/generations/{task_id}".to_owned(),
            "/kling/v1/videos/generations" => "/v1/videos/text2video".to_owned(),
            "/kling/v1/videos/generations/{task_id}" => {
                "/v1/videos/text2video/{task_id}".to_owned()
            }
            "/kling/v1/videos/avatar" => "/v1/videos/avatar/image2video".to_owned(),
            "/kling/v1/videos/motion-control" => "/motion-control/kling-2.6".to_owned(),
            "/luma_ai/dream-machine/v1/generations" => {
                "/dream-machine/v1/generations/video".to_owned()
            }
            "/alibaba/api/v1/services/audio/tts/SpeechSynthesizer" => {
                "/api/v1/services/aigc/multimodal-generation/generation".to_owned()
            }
            "/minimax/v1/image_generation" => "/v1/images/generations".to_owned(),
            _ if path.starts_with("/google/v1beta/models/") => {
                let relative = path.strip_prefix("/google").unwrap_or(path);
                if let Some(prefix) = relative.strip_suffix(":generateImages") {
                    format!("{prefix}:predict")
                } else if let Some(prefix) = relative.strip_suffix(":generateVideos") {
                    format!("{prefix}:predictLongRunning")
                } else {
                    relative.to_owned()
                }
            }
            _ => {
                let mut segments = path.split('/');
                let _leading_empty = segments.next();
                let namespace = segments.next().unwrap_or_default();
                let rest: Vec<&str> = segments.collect();
                if namespace.is_empty() || rest.is_empty() {
                    path.to_owned()
                } else {
                    format!("/{}", rest.join("/"))
                }
            }
        }
    }

    #[test]
    fn every_published_operation_keeps_namespaced_and_official_root_classification() {
        let document: Value =
            serde_json::from_str(CONTRACT).expect("open-api contract must be valid JSON");
        let paths = document
            .get("paths")
            .and_then(Value::as_object)
            .expect("open-api contract must have paths");
        let mut checked = 0usize;
        let mut failures = Vec::new();

        for (path, item) in paths {
            let Some(item) = item.as_object() else {
                continue;
            };
            for method_name in ["get", "post", "put", "patch", "delete"] {
                let Some(operation) = item.get(method_name) else {
                    continue;
                };
                let method = Method::from_bytes(method_name.to_ascii_uppercase().as_bytes())
                    .expect("valid HTTP method");
                let namespace = operation
                    .get("x-sdkwork-vendor-namespace")
                    .and_then(Value::as_str)
                    .or_else(|| item.get("x-sdkwork-vendor-namespace").and_then(Value::as_str));
                let legacy_path = concrete_path(
                    operation
                        .get("x-sdkwork-legacy-contract-path")
                        .and_then(Value::as_str)
                        .unwrap_or(path),
                );
                let legacy_uri: Uri = legacy_path.parse().expect("valid legacy contract URI");
                if let Err(error) = classify_request(&method, &legacy_uri, None) {
                    failures.push(format!(
                        "legacy {method} {legacy_path} failed to classify: {}",
                        error.message
                    ));
                }

                let Some(namespace) = namespace else {
                    let uri: Uri = legacy_path.parse().expect("valid root URI");
                    if let Err(error) = classify_request(&method, &uri, None) {
                        failures.push(format!(
                            "root {method} {path} failed to classify: {}",
                            error.message
                        ));
                    }
                    checked += 1;
                    continue;
                };
                let official_path = operation
                    .get("x-sdkwork-official-path")
                    .or_else(|| operation.get("x-sdkwork-official-path-candidate"))
                    .and_then(Value::as_str)
                    .unwrap_or(path);
                let official_concrete = concrete_path(official_path);
                let canonical = canonical_official_open_api_path(&official_concrete)
                    .or_else(|| official_colliding_open_api_path(&official_concrete, &[namespace]));
                // Anthropic's Files API shares `/v1/files` with OpenAI. The
                // gateway uses the `anthropic-version` request header as the
                // tie-breaker; simulate that signed-client header here.
                let canonical = if canonical.is_none()
                    && namespace == "anthropic"
                    && (official_concrete == "/v1/files"
                        || official_concrete.starts_with("/v1/files/"))
                {
                    Some(format!("/anthropic{official_concrete}"))
                } else {
                    canonical
                };
                let Some(canonical) = canonical else {
                    failures.push(format!(
                        "official root for {method} {path} ({official_path}) has no runtime alias mapping"
                    ));
                    continue;
                };
                let official_uri: Uri = official_concrete.parse().expect("valid official URI");
                if let Err(error) =
                    classify_request(&method, &official_uri, Some(canonical.as_str()))
                {
                    failures.push(format!(
                        "official root {method} {official_path} (contract {path}) failed: {}",
                        error.message
                    ));
                }
                checked += 1;
            }
        }

        assert!(
            failures.is_empty(),
            "published open-api operations must remain reachable through both namespaced and official-root paths:\n{}",
            failures.join("\n")
        );
        assert!(
            checked >= 200,
            "expected to cover the full published open-api contract, checked {checked}"
        );
    }

    #[test]
    fn every_catalog_protocol_base_prefix_classifies_common_protocol_operations() {
        let catalog_root =
            std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../sdkwork-models/models");
        if !catalog_root.is_dir() {
            return;
        }
        let candidates: &[(&str, Method, &str)] = &[
            ("openai_compatible", Method::POST, "/v1/chat/completions"),
            ("openai_compatible", Method::POST, "/v1/completions"),
            ("openai_compatible", Method::GET, "/v1/models"),
            ("openai_compatible", Method::POST, "/v1/embeddings"),
            ("openai_compatible", Method::POST, "/v1/responses"),
            ("openai_compatible", Method::POST, "/v1/audio/speech"),
            ("openai_compatible", Method::POST, "/v1/images/generations"),
            ("openai_responses", Method::POST, "/v1/responses"),
            ("anthropic_messages", Method::POST, "/anthropic/v1/messages"),
            (
                "anthropic_messages",
                Method::POST,
                "/anthropic/v1/messages/count_tokens",
            ),
        ];
        let mut failures = Vec::new();
        for vendor_entry in std::fs::read_dir(&catalog_root).expect("catalog root") {
            let vendor_dir = vendor_entry.expect("vendor dir").path();
            if !vendor_dir.is_dir() {
                continue;
            }
            for region_entry in std::fs::read_dir(&vendor_dir).expect("vendor region root") {
                let region_dir = region_entry.expect("region dir").path();
                let vendor_file = region_dir.join("vendor.json");
                if !vendor_file.is_file() {
                    continue;
                }
                let record: Value = serde_json::from_str(
                    &std::fs::read_to_string(&vendor_file).expect("vendor.json"),
                )
                .expect("vendor.json JSON");
                let vendor_code = record
                    .get("vendorCode")
                    .and_then(Value::as_str)
                    .unwrap_or_default();
                let Some(protocols) = record.get("protocolBaseUrls").and_then(Value::as_object)
                else {
                    continue;
                };
                for (protocol, base) in protocols {
                    let Some(prefix) = base.get("pathPrefix").and_then(Value::as_str) else {
                        continue;
                    };
                    for (candidate_protocol, method, contract_path) in candidates {
                        if protocol.as_str() != *candidate_protocol {
                            continue;
                        }
                        let suffix = if *candidate_protocol == "anthropic_messages" {
                            contract_path.strip_prefix("/anthropic")
                        } else {
                            contract_path.strip_prefix("/v1")
                        };
                        let Some(suffix) = suffix else {
                            continue;
                        };
                        let official_path =
                            concrete_path(&format!("{}{}", prefix.trim_end_matches('/'), suffix));
                        let canonical = canonical_official_open_api_path(&official_path);
                        let uri: Uri = official_path.parse().expect("valid protocol URI");
                        if let Err(error) = classify_request(method, &uri, canonical.as_deref()) {
                            failures.push(format!(
                                "{vendor_code} {} {protocol} {official_path}: {}",
                                method, error.message
                            ));
                        }
                    }
                }
            }
        }
        assert!(
            failures.is_empty(),
            "catalog protocol base prefixes must classify common official operations:\n{}",
            failures.join("\n")
        );
    }
}

#[cfg(test)]
mod resolved_protocol_tests {
    use super::resolved_external_protocol_id;
    use axum::http::Method;

    #[test]
    fn resolved_protocol_uses_vendor_surface_for_colliding_and_shared_paths() {
        assert_eq!(
            Some("kling-v1".to_owned()),
            resolved_external_protocol_id(
                &Method::POST,
                "/v1/images/generations",
                Some("/kling/v1/images/generations"),
            )
        );
        assert_eq!(
            Some("anthropic-messages".to_owned()),
            resolved_external_protocol_id(
                &Method::POST,
                "/v1/files",
                Some("/anthropic/v1/files"),
            )
        );
        assert_eq!(
            Some("openai-v1".to_owned()),
            resolved_external_protocol_id(
                &Method::POST,
                "/v1/chat/completions",
                None,
            )
        );
    }
}
