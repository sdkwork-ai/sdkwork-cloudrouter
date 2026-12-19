use std::sync::Mutex;

use axum::body::Body;
use axum::http::HeaderMap;
use bytes::Bytes;
use futures_util::StreamExt;
use serde_json::{json, Value};

use super::{
    DispatchMode, Invocation, InvocationDispatchResponse, InvocationError, InvocationFuture,
    InvocationInterceptor, InvocationNormalizedResponse, InvocationSurface,
};

#[derive(Debug, Clone, Default)]
pub struct ResponseNormalizationInterceptor;

impl InvocationInterceptor for ResponseNormalizationInterceptor {
    fn name(&self) -> &str {
        "response_normalization"
    }

    fn finalizes_response(&self) -> bool {
        true
    }

    fn completes_before_stream(&self) -> bool {
        true
    }

    fn observe_pipeline_errors(&self) -> bool {
        true
    }

    fn after<'a>(&'a self, invocation: &'a mut Invocation) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            // Take the stream body out of the dispatch response before normalization
            let stream_body = invocation
                .dispatch
                .response
                .as_ref()
                .and_then(|r| r.take_stream_body());
            let normalized = invocation
                .dispatch
                .response
                .as_ref()
                .map(|response| normalize_dispatch_response(invocation, response, stream_body))
                .unwrap_or_else(|| InvocationNormalizedResponse {
                    status_code: 204,
                    body: None,
                    body_bytes: None,
                    content_type: None,
                    headers: axum::http::HeaderMap::new(),
                    stream_body: Mutex::new(None),
                    memory_guard: None,
                });
            invocation.telemetry.normalized_response = Some(normalized);
            Ok(())
        })
    }

    fn on_error<'a>(
        &'a self,
        invocation: &'a mut Invocation,
        error: &'a InvocationError,
    ) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            // The dispatch already produced a real provider response — the
            // vendor's own status and error body, or a completed stream — and a
            // later `after` hook (accounting, settlement, trace) failed. That
            // failure is the gateway's, not the caller's: rewriting the vendor
            // response into a generic problem body would report a vendor 400/429
            // as a gateway 502 and hide the `error.type`/`retry-after` the SDK
            // branches on. Only synthesise a problem body when no response has
            // been normalised yet (routing, pricing, dispatch or config errors).
            if invocation.telemetry.normalized_response.is_some() {
                return Ok(());
            }
            let status_code = status_code_for_error(error);
            invocation.telemetry.normalized_response = Some(InvocationNormalizedResponse {
                status_code,
                body: Some(json!({
                    "error": {
                        // Official OpenAI error `type` vocabulary so SDK
                        // clients can match authentication_error /
                        // rate_limit_error / server_error / ...; the detailed
                        // internal reason stays in `code`.
                        "code": error.kind.code(),
                        "message": masked_message(&error.message),
                        "type": error.kind.openai_error_type()
                    }
                })),
                body_bytes: None,
                content_type: Some("application/json".to_owned()),
                headers: gateway_error_headers(),
                stream_body: Mutex::new(None),
                memory_guard: None,
            });
            Ok(())
        })
    }
}

fn normalize_dispatch_response(
    invocation: &Invocation,
    response: &InvocationDispatchResponse,
    stream_body: Option<Body>,
) -> InvocationNormalizedResponse {
    if invocation.dispatch.mode == DispatchMode::InternalProviderAdapter {
        if let Some(mut normalized) = normalize_adapter_response(response) {
            if let Some(stream_body) = stream_body {
                normalized.stream_body =
                    Mutex::new(Some(restore_streaming_model(invocation, stream_body)));
                return normalized;
            }
            return restore_openai_compatible_model(invocation, normalized);
        }
    }
    // For streaming responses, pass the stream body through and skip body serialization.
    // OpenAI-compatible SSE frames carry a `model` field that must be restored to
    // the client-requested model (the outbound request rewrote it to the
    // provider-native id), matching the non-streaming restore path.
    if let Some(stream) = stream_body {
        return InvocationNormalizedResponse {
            status_code: response.status_code,
            body: None,
            body_bytes: None,
            content_type: response.content_type.clone(),
            headers: response.headers.clone(),
            stream_body: Mutex::new(Some(restore_streaming_model(invocation, stream))),
            memory_guard: response.memory_guard.clone(),
        };
    }
    let mut normalized = InvocationNormalizedResponse {
        status_code: response.status_code,
        body: response.body.clone(),
        body_bytes: response.body_bytes.clone(),
        content_type: response.content_type.clone().or_else(|| {
            response
                .body
                .as_ref()
                .map(|_| "application/json".to_owned())
        }),
        headers: response.headers.clone(),
        stream_body: Mutex::new(None),
        memory_guard: response.memory_guard.clone(),
    };
    if invocation.dispatch.mode == DispatchMode::SyntheticLocalResponse
        && !(200..300).contains(&normalized.status_code)
    {
        sdkwork_cloudrouter_http::mark_gateway_generated_error_header(&mut normalized.headers);
    }
    restore_openai_compatible_model(invocation, normalized)
}

fn gateway_error_headers() -> HeaderMap {
    let mut headers = HeaderMap::new();
    sdkwork_cloudrouter_http::mark_gateway_generated_error_header(&mut headers);
    headers
}

fn normalize_adapter_response(
    response: &InvocationDispatchResponse,
) -> Option<InvocationNormalizedResponse> {
    let body = response.body.as_ref()?;
    let status_code = body
        .get("statusCode")
        .or_else(|| body.get("status_code"))
        .and_then(Value::as_u64)
        .and_then(|value| u16::try_from(value).ok())
        .unwrap_or(response.status_code);
    let adapter_headers = body.get("headers").and_then(Value::as_object);
    let content_type = adapter_headers
        .and_then(|headers| header_value(headers, "content-type"))
        .or_else(|| response.content_type.clone())
        .or_else(|| Some("application/json".to_owned()));
    let provider_body = body.get("body").cloned();
    let mut headers = response.headers.clone();
    if let Some(adapter_headers) = adapter_headers {
        let safe_headers = adapter_headers
            .iter()
            .filter_map(|(name, value)| Some((name.clone(), value.as_str()?.to_owned())))
            .collect::<std::collections::BTreeMap<_, _>>();
        headers.extend(sdkwork_cloudrouter_http::preserve_adapter_response_headers(
            &safe_headers,
        ));
    }
    headers.remove(axum::http::header::CONTENT_TYPE);
    Some(InvocationNormalizedResponse {
        status_code,
        body: provider_body,
        body_bytes: None,
        content_type,
        headers,
        stream_body: Mutex::new(None),
        memory_guard: response.memory_guard.clone(),
    })
}

fn header_value(headers: &serde_json::Map<String, Value>, name: &str) -> Option<String> {
    headers.iter().find_map(|(header_name, value)| {
        (header_name.eq_ignore_ascii_case(name))
            .then(|| value.as_str().map(str::to_owned))
            .flatten()
    })
}

/// OpenAI-compatible clients send a catalog/alias `model` and must receive that
/// same id back. The outbound request rewrites `model` to the account's
/// provider-native id; restore the inbound id on JSON responses so the wire
/// matches `OpenAiChatCompletion` / embeddings / responses contracts.
fn restore_openai_compatible_model(
    invocation: &Invocation,
    mut normalized: InvocationNormalizedResponse,
) -> InvocationNormalizedResponse {
    if invocation.resource.surface != InvocationSurface::OpenAiCompatible
        || !(200..300).contains(&normalized.status_code)
    {
        return normalized;
    }
    let Some(requested_model) = invocation
        .resource
        .requested_model
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    else {
        return normalized;
    };
    if let Some(body) = normalized.body.as_mut() {
        if restore_json_model_field(body, requested_model) {
            if normalized.body_bytes.is_some() {
                normalized.body_bytes = serde_json::to_vec(body).ok();
            }
            return normalized;
        }
    }
    if let Some(bytes) = normalized.body_bytes.as_ref() {
        if let Ok(mut body) = serde_json::from_slice::<Value>(bytes) {
            if restore_json_model_field(&mut body, requested_model) {
                normalized.body_bytes = serde_json::to_vec(&body).ok();
                normalized.body = Some(body);
            }
        }
    }
    normalized
}

fn restore_json_model_field(body: &mut Value, requested_model: &str) -> bool {
    let Some(object) = body.as_object_mut() else {
        return false;
    };
    let mut restored = restore_model_fields_in_object(object, requested_model);
    // Responses streaming events wrap the response object; `response.created`,
    // `response.in_progress`, and `response.completed` carry the model under
    // `response.model`, not at the event's top level.
    if let Some(response) = object.get_mut("response").and_then(Value::as_object_mut) {
        restored |= restore_model_fields_in_object(response, requested_model);
    }
    restored
}

fn restore_model_fields_in_object(
    object: &mut serde_json::Map<String, Value>,
    requested_model: &str,
) -> bool {
    let mut restored = false;
    for field in crate::domain::MODEL_REQUEST_FIELD_NAMES {
        if let Some(Value::String(current)) = object.get(field) {
            if current != requested_model {
                object.insert(field.to_owned(), Value::String(requested_model.to_owned()));
                restored = true;
            }
        }
    }
    restored
}

/// Restores the client-requested `model` in each OpenAI-compatible SSE frame.
/// The outbound request rewrites `model` to the provider-native id; streaming
/// frames echo that id back, so we rewrite the `model` field inside each
/// `data: {json}` payload line (and `data: [DONE]` is left untouched). All
/// other bytes (event names, comments, blank separators, non-`data:` fields)
/// are forwarded verbatim so the SSE framing is never corrupted.
fn restore_streaming_model(invocation: &Invocation, stream: Body) -> Body {
    if invocation.resource.surface != InvocationSurface::OpenAiCompatible {
        return stream;
    }
    let Some(requested_model) = invocation
        .resource
        .requested_model
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    else {
        return stream;
    };
    let provider_model = invocation
        .account
        .as_ref()
        .and_then(|account| account.provider_model.as_deref());
    let Some(requested_model) = streaming_model_restore_target(provider_model, requested_model)
    else {
        return stream;
    };
    let state = SseModelRestoreState::new(stream, requested_model);
    let restored = futures_util::stream::unfold(state, next_sse_model_restore_frame);
    Body::from_stream(restored)
}

/// Returns the client-facing model a stream must be rewritten back to, or
/// `None` when no rewrite is necessary.
///
/// The outbound request writes the provider-native model id into the body, and
/// providers echo that id in every frame. When the provider-native id already
/// equals the client-requested id the frames are correct as they arrive, so the
/// transformer is skipped entirely instead of JSON-decoding and re-encoding
/// every `data:` line on a latency-sensitive path.
fn streaming_model_restore_target(
    provider_model: Option<&str>,
    requested_model: &str,
) -> Option<String> {
    // `provider_model` is already the exact outbound id (native for an official
    // vendor, qualified for a relay). Compare it verbatim: re-parsing here
    // would make a relay's qualified id look equal to a bare requested id and
    // skip the restore, leaking the relay spelling to the client.
    let provider_model = provider_model
        .map(str::trim)
        .filter(|value| !value.is_empty());
    if provider_model == Some(requested_model.trim()) {
        return None;
    }
    Some(requested_model.to_owned())
}

/// Line-buffered SSE transformer: rewrites `model` inside `data: {json}` lines
/// and forwards everything else byte-for-byte.
async fn next_sse_model_restore_frame(
    mut state: SseModelRestoreState,
) -> Option<(Result<Bytes, axum::Error>, SseModelRestoreState)> {
    if state.terminated {
        return None;
    }
    // Pull one upstream frame and flush every complete line it contains. The
    // per-frame output is concatenated so downstream receives the same framing
    // cadence as upstream.
    let Some(frame) = state.upstream.next().await else {
        // EOF. SSE allows a final event whose last line is terminated by the
        // end of the stream instead of by `\n`; dropping `pending_line` here
        // would silently truncate that line (typically the `[DONE]` sentinel or
        // the usage-bearing tail) from the client's view.
        if state.pending_line.is_empty() {
            return None;
        }
        let line = take_sse_line(&mut state.pending_line);
        return Some((
            Ok(Bytes::from(rewrite_sse_model_line(
                &line,
                &state.requested_model,
            ))),
            state,
        ));
    };
    let mut output: Vec<u8> = Vec::new();
    match frame {
        Ok(bytes) => {
            for byte in bytes.iter().copied() {
                if byte == b'\n' {
                    if state.passthrough_line {
                        // The oversized line ended; resume rewriting at the next.
                        state.passthrough_line = false;
                        output.push(b'\n');
                        continue;
                    }
                    let line = take_sse_line(&mut state.pending_line);
                    output
                        .extend_from_slice(&rewrite_sse_model_line(&line, &state.requested_model));
                    output.push(b'\n');
                    continue;
                }
                if state.passthrough_line {
                    output.push(byte);
                    continue;
                }
                if state.pending_line.len() >= MAX_SSE_LINE_BYTES {
                    // A line this size cannot be one this service rewrites, and it
                    // may be a tool call the client is still assembling. Forward
                    // what is buffered unchanged and keep forwarding to the end of
                    // the line: the buffer stays bounded, the `model` field on that
                    // one frame is not restored, and the payload is never truncated.
                    state.passthrough_line = true;
                    output.append(&mut state.pending_line);
                    output.push(byte);
                    continue;
                }
                state.pending_line.push(byte);
            }
            Some((Ok(Bytes::from(output)), state))
        }
        Err(error) => Some((Err(error), state)),
    }
}

/// Hard cap for one buffered SSE line.
///
/// The largest legitimate frame the gateway rewrites is a chat completion chunk
/// (provider usage frames included), far below this bound. Past the bound the
/// transformer stops rewriting and forwards the rest of that line unchanged: a
/// line this large may be a tool call the client is still assembling, so cutting
/// the stream would corrupt it, while buffering it whole would let a malformed or
/// hostile upstream grow memory without bound.
const MAX_SSE_LINE_BYTES: usize = 256 * 1024;

/// Moves the buffered line out of the state, dropping the SSE `\r` of a CRLF
/// terminator so the rewritten line is re-emitted with LF framing.
fn take_sse_line(pending: &mut Vec<u8>) -> Vec<u8> {
    let mut line = std::mem::take(pending);
    if line.last() == Some(&b'\r') {
        line.pop();
    }
    line
}

/// Rewrites a single SSE line's `model` field if it is a `data: {json}` line
/// with a model field; otherwise returns the line unchanged.
fn rewrite_sse_model_line(line: &[u8], requested_model: &str) -> Vec<u8> {
    let trimmed = line
        .iter()
        .position(|byte| !byte.is_ascii_whitespace())
        .map(|start| &line[start..])
        .unwrap_or(&[]);
    let Some(data) = trimmed.strip_prefix(b"data:") else {
        return line.to_vec();
    };
    let data = data
        .iter()
        .position(|byte| !byte.is_ascii_whitespace())
        .map(|start| &data[start..])
        .unwrap_or(&[]);
    if data == b"[DONE]" {
        return line.to_vec();
    }
    let Ok(mut value) = serde_json::from_slice::<Value>(data) else {
        return line.to_vec();
    };
    if !restore_json_model_field(&mut value, requested_model) {
        return line.to_vec();
    }
    let mut rewritten = Vec::with_capacity(line.len());
    rewritten.extend_from_slice(&line[..trimmed.as_ptr() as usize - line.as_ptr() as usize]);
    rewritten.extend_from_slice(b"data: ");
    rewritten.extend_from_slice(serde_json::to_vec(&value).unwrap_or_default().as_slice());
    rewritten
}

struct SseModelRestoreState {
    upstream: axum::body::BodyDataStream,
    pending_line: Vec<u8>,
    requested_model: String,
    terminated: bool,
    /// Set while an over-budget line is forwarded unchanged; rewriting resumes at
    /// the next line boundary.
    passthrough_line: bool,
}

impl SseModelRestoreState {
    fn new(stream: Body, requested_model: String) -> Self {
        Self {
            upstream: stream.into_data_stream(),
            pending_line: Vec::new(),
            requested_model,
            terminated: false,
            passthrough_line: false,
        }
    }
}

fn status_code_for_error(error: &InvocationError) -> u16 {
    match error.kind {
        super::InvocationErrorKind::InvalidRequest
        | super::InvocationErrorKind::ResourceClassification => 400,
        super::InvocationErrorKind::Authentication => 401,
        super::InvocationErrorKind::Authorization
        | super::InvocationErrorKind::ModelForbidden
        | super::InvocationErrorKind::TeamSeatRequired
        | super::InvocationErrorKind::TeamCreditsRequired => 403,
        super::InvocationErrorKind::Idempotency => 409,
        // Insufficient balance is a client-side, self-healable funding problem:
        // 402 (Payment Required) instead of the 502 used for infrastructure
        // faults, so clients can route the user to recharge.
        super::InvocationErrorKind::InsufficientBalance => 402,
        super::InvocationErrorKind::BillingUnavailable => 501,
        // Capacity/routing failures are "the gateway cannot serve this request
        // right now" → 503, matching `invocation_http::response_from_invocation_error`
        // and the usage/trace status. Previously this arm returned 502 while the
        // HTTP layer recorded 503 for the same failure, so clients saw one status
        // and incident reports another.
        super::InvocationErrorKind::Routing
        | super::InvocationErrorKind::TeamSeatUnavailable
        | super::InvocationErrorKind::TeamCreditsUnavailable => 503,
        super::InvocationErrorKind::Pricing
        | super::InvocationErrorKind::Dispatch
        | super::InvocationErrorKind::ProviderPassthroughFailed
        | super::InvocationErrorKind::Usage
        | super::InvocationErrorKind::Telemetry
        | super::InvocationErrorKind::Internal => 502,
        // H-9: tenant in-flight / rate-limit rejection maps to HTTP 429.
        super::InvocationErrorKind::RateLimit => 429,
    }
}

/// Redacts credential-like material from error messages before they reach
/// clients, using the shared redaction helper so behavior matches the gateway
/// HTTP error path.
fn masked_message(message: &str) -> String {
    crate::redaction::redact_sensitive_tokens(message)
}

/// Extracts the provider-reported HTTP status from an adapter response body.
///
/// Internal provider adapters report the upstream call result in-band, using
/// either camelCase (`statusCode`) or snake_case (`status_code`). Both
/// spellings are accepted because adapters are authored against different
/// upstream wire formats.
///
/// This is the single authority for that derivation: every invocation
/// interceptor (settlement, sticky, trace, usage extraction, usage recording)
/// shares this helper rather than re-declaring it.
pub(crate) fn adapter_response_status_code(body: &Value) -> Option<u16> {
    body.get("statusCode")
        .or_else(|| body.get("status_code"))
        .and_then(Value::as_u64)
        .and_then(|value| u16::try_from(value).ok())
}

/// Resolves the effective HTTP status code for a completed dispatch.
///
/// Only internal provider-adapter dispatches carry an in-band adapter status;
/// for every other dispatch mode the transport-level status is already
/// authoritative. When the adapter body omits a status, fall back to the
/// transport status so callers always observe a concrete code.
pub(crate) fn effective_dispatch_status_code(
    invocation: &Invocation,
    response: &InvocationDispatchResponse,
) -> Option<u16> {
    if invocation.dispatch.mode != DispatchMode::InternalProviderAdapter {
        return Some(response.status_code);
    }
    response
        .body
        .as_ref()
        .and_then(adapter_response_status_code)
        .or(Some(response.status_code))
}

/// Reports whether the provider call completed successfully (2xx).
///
/// Prefers the normalized response status when response normalization has
/// already run, then falls back to the effective dispatch status — the raw
/// dispatch response status for direct HTTP passthrough, and the in-band
/// adapter status for internal provider adapters. Using
/// [`effective_dispatch_status_code`] here is required: `usage_recording` and
/// `billing_settlement` run their `after` hooks *before* response
/// normalization, so reading only the transport status would treat an adapter
/// body reporting 4xx/5xx as a billable success, keep a precharge hold that
/// should be released, and log a successful charge for a failed provider call.
pub(crate) fn provider_response_succeeded(invocation: &Invocation) -> bool {
    if let Some(response) = invocation.telemetry.normalized_response.as_ref() {
        return (200..300).contains(&response.status_code);
    }
    invocation
        .dispatch
        .response
        .as_ref()
        .and_then(|response| effective_dispatch_status_code(invocation, response))
        .is_some_and(|status_code| (200..300).contains(&status_code))
}

#[cfg(test)]
mod tests {
    use super::super::InvocationDispatchResponse;
    use super::super::{InvocationError, InvocationErrorKind};
    use super::{normalize_adapter_response, rewrite_sse_model_line, status_code_for_error};

    #[test]
    fn billing_unavailable_maps_to_501() {
        let error = InvocationError::new(
            InvocationErrorKind::BillingUnavailable,
            "async usage reconciliation is not enabled",
        );
        assert_eq!(501, status_code_for_error(&error));
    }

    #[test]
    fn team_credit_denials_map_to_forbidden_and_service_unavailable() {
        assert_eq!(
            403,
            status_code_for_error(&InvocationError::new(
                InvocationErrorKind::TeamCreditsRequired,
                "no usable team Credits",
            ))
        );
        assert_eq!(
            503,
            status_code_for_error(&InvocationError::new(
                InvocationErrorKind::TeamCreditsUnavailable,
                "team credit availability unavailable",
            ))
        );
    }

    /// Capacity/routing failures must read as "try again later" and match the
    /// status the HTTP layer and usage/trace records carry for the same failure.
    #[test]
    fn routing_failures_map_to_service_unavailable() {
        for kind in [
            InvocationErrorKind::Routing,
            InvocationErrorKind::Pricing,
            InvocationErrorKind::Dispatch,
        ] {
            let error = InvocationError::new(kind, "no routable upstream account");
            let status = status_code_for_error(&error);
            if kind == InvocationErrorKind::Routing {
                assert_eq!(503, status, "routing failures are capacity failures");
            } else {
                assert_eq!(502, status, "upstream faults stay bad-gateway");
            }
        }
    }

    #[test]
    fn adapter_response_keeps_public_provider_headers_and_filters_transport_headers() {
        let response = InvocationDispatchResponse::json(
            200,
            serde_json::json!({
                "statusCode": 429,
                "headers": {
                    "Content-Type": "application/problem+json",
                    "Retry-After": "3",
                    "X-Request-Id": "provider-request-42",
                    "x-ratelimit-remaining-requests": "0",
                    "Connection": "x-private-hop, keep-alive",
                    "x-private-hop": "discard",
                    "keep-alive": "timeout=5",
                    "content-length": "999",
                    "set-cookie": "session=secret",
                    "access-control-allow-origin": "*"
                },
                "body": { "error": { "type": "rate_limit_error" } }
            }),
        );

        let normalized = normalize_adapter_response(&response).expect("adapter envelope");
        assert_eq!(429, normalized.status_code);
        assert_eq!(
            "application/problem+json",
            normalized.content_type.as_deref().unwrap()
        );
        assert_eq!("3", normalized.headers.get("retry-after").unwrap());
        assert_eq!(
            "provider-request-42",
            normalized.headers.get("x-request-id").unwrap()
        );
        assert_eq!(
            "0",
            normalized
                .headers
                .get("x-ratelimit-remaining-requests")
                .unwrap()
        );
        for filtered in [
            "content-type",
            "connection",
            "x-private-hop",
            "keep-alive",
            "content-length",
            "set-cookie",
            "access-control-allow-origin",
        ] {
            assert!(
                normalized.headers.get(filtered).is_none(),
                "adapter header {filtered} must not be forwarded"
            );
        }
        assert_eq!(
            "rate_limit_error",
            normalized.body.unwrap()["error"]["type"]
        );
    }

    #[test]
    fn sse_model_line_is_rewritten_to_requested_model() {
        let line = r#"data: {"id":"x","object":"chat.completion.chunk","model":"provider-native-9","choices":[]}"#;
        let rewritten = rewrite_sse_model_line(line.as_bytes(), "gpt-4o-mini");
        let text = String::from_utf8(rewritten).unwrap();
        assert!(text.starts_with("data: "), "{text}");
        assert!(text.contains(r#""model":"gpt-4o-mini""#), "{text}");
        assert!(!text.contains("provider-native-9"), "{text}");
        assert!(text.contains(r#""id":"x""#), "{text}");
    }

    #[test]
    fn sse_model_rewrite_preserves_thinking_history() {
        let line = r#"data: {"id":"x","object":"chat.completion.chunk","model":"provider-native-9","choices":[{"index":0,"delta":{"reasoning_content":"need the tool","tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"read","arguments":"{}"}}]}}]}"#;
        let rewritten = rewrite_sse_model_line(line.as_bytes(), "deepseek/deepseek-flash");
        let text = String::from_utf8(rewritten).expect("UTF-8 SSE line");
        assert!(
            text.contains(r#""reasoning_content":"need the tool""#),
            "{text}"
        );
        assert!(text.contains(r#""tool_calls""#), "{text}");
        assert!(
            text.contains(r#""model":"deepseek/deepseek-flash""#),
            "{text}"
        );
    }

    #[test]
    fn sse_model_rewrite_restores_nested_responses_model_and_output() {
        let line = r#"data: {"type":"response.completed","sequence_number":9,"response":{"id":"resp_1","object":"response","status":"completed","model":"deepseek-flash","output":[{"id":"rs_1","type":"reasoning","content":[{"type":"reasoning_text","text":"plan"}]},{"id":"msg_1","type":"message","role":"assistant","content":[{"type":"output_text","text":"done"}]}]}}"#;
        let rewritten = rewrite_sse_model_line(line.as_bytes(), "deepseek/deepseek-flash");
        let text = String::from_utf8(rewritten).expect("UTF-8 SSE line");
        let value: serde_json::Value =
            serde_json::from_str(text.strip_prefix("data: ").unwrap()).unwrap();
        assert_eq!(value["response"]["model"], "deepseek/deepseek-flash");
        assert_eq!(value["response"]["output"][0]["content"][0]["text"], "plan");
        assert_eq!(value["response"]["output"][1]["content"][0]["text"], "done");
    }

    #[test]
    fn sse_model_line_matching_requested_model_is_unchanged() {
        let line = r#"data: {"id":"x","model":"gpt-4o-mini","choices":[]}"#;
        let rewritten = rewrite_sse_model_line(line.as_bytes(), "gpt-4o-mini");
        assert_eq!(line.as_bytes(), rewritten.as_slice());
    }

    #[test]
    fn sse_done_sentinel_is_forwarded_unchanged() {
        let line = b"data: [DONE]";
        let rewritten = rewrite_sse_model_line(line, "gpt-4o-mini");
        assert_eq!(line, rewritten.as_slice());
    }

    #[test]
    fn non_json_or_non_data_lines_are_forwarded_verbatim() {
        for line in [
            "event: response.output_text.delta".as_bytes(),
            ": keepalive comment".as_bytes(),
            "id: 1".as_bytes(),
            "data: not-json".as_bytes(),
            "".as_bytes(),
        ] {
            let rewritten = rewrite_sse_model_line(line, "gpt-4o-mini");
            assert_eq!(line, rewritten.as_slice());
        }
    }

    /// The per-frame rewrite is pure overhead when the provider already echoes
    /// the requested model id.
    #[test]
    fn streaming_restore_is_skipped_when_the_provider_echoes_the_requested_model() {
        assert_eq!(
            None,
            super::streaming_model_restore_target(Some("gpt-4o-mini"), "gpt-4o-mini")
        );
        assert_eq!(
            Some("gpt-4o-mini".to_owned()),
            super::streaming_model_restore_target(Some("gpt-4o-mini-2024-07-18"), "gpt-4o-mini")
        );
        // No provider model on the invocation: keep the conservative rewrite.
        assert_eq!(
            Some("gpt-4o-mini".to_owned()),
            super::streaming_model_restore_target(None, "gpt-4o-mini")
        );
        assert_eq!(
            Some("gpt-4o-mini".to_owned()),
            super::streaming_model_restore_target(Some("   "), "gpt-4o-mini")
        );
    }

    /// SSE permits the last event's line to be terminated by the end of the
    /// stream instead of by `\n`; dropping it truncates the client's tail.
    #[tokio::test]
    async fn final_sse_line_terminated_by_eof_is_flushed_and_rewritten() {
        let upstream = axum::body::Body::from(
            r#"data: {"model":"provider-native-9","choices":[]}"#.to_owned(),
        );
        let state = super::SseModelRestoreState::new(upstream, "gpt-4o-mini".to_owned());

        let (first, state) = super::next_sse_model_restore_frame(state)
            .await
            .expect("upstream frame");
        assert!(
            first.expect("no transport error").is_empty(),
            "an unterminated line must not be emitted early"
        );

        let (second, state) = super::next_sse_model_restore_frame(state)
            .await
            .expect("EOF must flush the pending line");
        let text =
            String::from_utf8(second.expect("no transport error").to_vec()).expect("utf8 SSE line");
        assert!(text.starts_with("data: "), "{text}");
        assert!(text.contains(r#""model":"gpt-4o-mini""#), "{text}");
        assert!(!text.contains("provider-native-9"), "{text}");
        assert!(
            !text.ends_with('\n'),
            "the flush must not invent framing upstream did not send: {text}"
        );

        assert!(super::next_sse_model_restore_frame(state).await.is_none());
    }

    /// A line beyond the rewrite budget is forwarded unchanged, never cut.
    ///
    /// A single oversized `data:` line can be a tool call the client is still
    /// assembling; terminating the stream there would leave the client holding an
    /// incomplete payload and blaming the provider's JSON.
    #[tokio::test]
    async fn oversized_sse_line_is_forwarded_unchanged_instead_of_terminating() {
        let oversized = "x".repeat(super::MAX_SSE_LINE_BYTES + 1024);
        let upstream = axum::body::Body::from(format!("{oversized}\n"));
        let state = super::SseModelRestoreState::new(upstream, "gpt-4o-mini".to_owned());

        let mut forwarded = Vec::new();
        let mut state = state;
        while let Some((frame, next)) = super::next_sse_model_restore_frame(state).await {
            forwarded
                .extend_from_slice(&frame.expect("an oversized line must not fail the stream"));
            state = next;
        }

        let expected = format!("{oversized}\n");
        assert_eq!(
            forwarded.len(),
            expected.len(),
            "every byte of the oversized line must reach the client"
        );
        assert_eq!(
            String::from_utf8(forwarded).expect("utf8"),
            expected,
            "the oversized line is forwarded byte for byte"
        );
    }

    #[test]
    fn sse_line_without_model_field_is_unchanged() {
        let line = r#"data: {"id":"x","type":"response.output_text.delta","delta":"hi"}"#;
        let rewritten = rewrite_sse_model_line(line.as_bytes(), "gpt-4o-mini");
        assert_eq!(line.as_bytes(), rewritten.as_slice());
    }

    fn dispatch_test_invocation() -> super::Invocation {
        use super::super::{
            Invocation, InvocationAuthType, InvocationBilling, InvocationRequest,
            InvocationResource, InvocationSubject,
        };
        use crate::domain::{BillingOwnerKind, RoutingCapability};

        let request = InvocationRequest::new(axum::http::Method::POST, "/v1/chat/completions")
            .with_request_id("provider-response-succeeded-test");
        Invocation::new(
            request,
            InvocationSubject {
                session_usage_attribution: None,
                auth_type: InvocationAuthType::GatewayApiKey,
                api_key_id: Some(1),
                api_key_name_snapshot: None,
                tenant_id: 10,
                organization_id: 20,
                user_id: 30,
                billing_organization_id: 0,
                billing_owner: BillingOwnerKind::Personal,
                account_group_id: None,
                account_group_code: None,
                pricing_plan_code: None,
                roles: Vec::new(),
                scopes: Vec::new(),
            },
            InvocationResource::api_resource(
                "openai/chat/completions",
                "openai.chat.completions",
                RoutingCapability::Chat,
            ),
            InvocationBilling::free(),
        )
    }

    /// `usage_recording` and `billing_settlement` run their `after` hooks before
    /// response normalization, so the in-band adapter status is the only
    /// success signal available to them.
    #[test]
    fn adapter_in_band_status_decides_provider_success_before_normalization() {
        use super::super::{DispatchMode, InvocationDispatchResponse};

        let mut failed = dispatch_test_invocation();
        failed.dispatch.mode = DispatchMode::InternalProviderAdapter;
        failed.dispatch.response = Some(InvocationDispatchResponse::json(
            200,
            serde_json::json!({ "statusCode": 502, "body": { "error": "upstream failed" } }),
        ));
        assert!(
            !super::provider_response_succeeded(&failed),
            "a 200 transport status with an in-band 502 adapter status is not a success"
        );

        let mut succeeded = dispatch_test_invocation();
        succeeded.dispatch.mode = DispatchMode::InternalProviderAdapter;
        succeeded.dispatch.response = Some(InvocationDispatchResponse::json(
            200,
            serde_json::json!({ "statusCode": 200, "body": { "ok": true } }),
        ));
        assert!(super::provider_response_succeeded(&succeeded));

        // Direct passthrough keeps the transport status authoritative.
        let mut passthrough = dispatch_test_invocation();
        passthrough.dispatch.mode = DispatchMode::DirectHttpPassthrough;
        passthrough.dispatch.response = Some(InvocationDispatchResponse::json(
            400,
            serde_json::json!({ "statusCode": 200 }),
        ));
        assert!(!super::provider_response_succeeded(&passthrough));
    }
}
