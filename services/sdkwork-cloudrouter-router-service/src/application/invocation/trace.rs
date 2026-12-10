use super::{
    adapter_response_status_code, DispatchMode, Invocation, InvocationError, InvocationFuture,
    InvocationInterceptor, InvocationRouteAttempt, InvocationShape,
};

#[derive(Debug, Clone, Default)]
pub struct TraceTelemetryInterceptor;

impl InvocationInterceptor for TraceTelemetryInterceptor {
    fn name(&self) -> &str {
        "trace_telemetry"
    }

    fn observe_pipeline_errors(&self) -> bool {
        true
    }

    fn after<'a>(&'a self, invocation: &'a mut Invocation) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            update_trace_from_invocation(invocation, None);
            Ok(())
        })
    }

    fn on_error<'a>(
        &'a self,
        invocation: &'a mut Invocation,
        error: &'a InvocationError,
    ) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            update_trace_from_invocation(invocation, Some(error));
            Ok(())
        })
    }
}

fn update_trace_from_invocation(invocation: &mut Invocation, error: Option<&InvocationError>) {
    if let Some(attempt) = invocation.routing.attempted_routes.last().cloned() {
        apply_attempt(invocation, &attempt);
    }
    if let Some(error) = error {
        invocation.telemetry.error_type = Some(error.kind.code().to_owned());
        // Derived pipeline errors (e.g. settlement after an upstream 4xx)
        // must not overwrite the provider's real rejection reason: the
        // dispatch stage already recorded `provider_http_<status>` and the
        // redacted upstream message, which is what operators and callers need
        // to diagnose upstream credential/config problems.
        let has_upstream_rejection = invocation
            .telemetry
            .provider_error_code
            .as_deref()
            .is_some_and(|code| code.starts_with("provider_http_"));
        if !has_upstream_rejection {
            invocation.telemetry.error_message_masked = Some(mask_error_message(&error.message));
        }
        log_invocation_failure(
            invocation,
            None,
            invocation.telemetry.error_message_masked.as_deref(),
        );
    } else if let Some(response) = invocation.dispatch.response.as_ref() {
        let status_code = effective_status_code(invocation, response);
        if status_code >= 400 {
            invocation.telemetry.error_type = Some(inferred_error_type(status_code));
            invocation.telemetry.provider_error_code = Some(format!("provider_http_{status_code}"));
            // A non-2xx provider answer reaches this layer as raw `body_bytes`
            // (the dispatcher never parses a failure body into `body`), so the
            // extraction must read the bytes — and a message the dispatch stage
            // already captured must never be replaced with `None`. Overwriting
            // it here is what collapsed every vendor rejection into the generic
            // "upstream invocation failed" placeholder that `attach_route_failure_headers`
            // falls back to, leaving `error_message_masked` empty in production
            // (request 0fb3028d, `400 provider_http_400`, DeepSeek context
            // overflow) and making the rejection unclassifiable for the caller.
            if let Some(message) = super::dispatch_executor::upstream_error_message(response) {
                invocation.telemetry.error_message_masked = Some(mask_error_message(&message));
            }
            log_invocation_failure(
                invocation,
                Some(status_code),
                invocation.telemetry.error_message_masked.as_deref(),
            );
        }
    } else if let Some(normalized) = invocation.telemetry.normalized_response.as_ref() {
        // A rejected invocation that never produced a dispatch response (routing,
        // pricing, billing, policy) still needs one summary line an operator can
        // grep by request id.
        if normalized.status_code >= 400 {
            log_invocation_failure(
                invocation,
                Some(normalized.status_code),
                invocation.telemetry.error_message_masked.as_deref(),
            );
        }
    }
}

/// Emits exactly one `invocation_failed` summary per rejected invocation.
///
/// Every failure class used to leave its explanation in a different stage log —
/// or nowhere at all above `debug` — while the caller only saw
/// `40002 Malformed request`. This line joins the caller-visible request id with
/// the surface, path, model, prompt size, completion budget, failure stage and
/// the (already redacted) reason, so online triage starts from the id in the
/// error body instead of a multi-container log hunt.
fn log_invocation_failure(invocation: &Invocation, status_code: Option<u16>, reason: Option<&str>) {
    let stage = invocation
        .telemetry
        .provider_error_code
        .as_deref()
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| {
            invocation
                .telemetry
                .error_type
                .as_deref()
                .filter(|value| !value.is_empty())
                .unwrap_or("dispatch_failed")
        });
    tracing::warn!(
        event = "invocation_failed",
        request_id = %invocation.request.request_id,
        trace_id = %invocation.request.trace_id.as_deref().unwrap_or(""),
        client_request_id = %invocation.request.client_request_id.as_deref().unwrap_or(""),
        api_code = %invocation.resource.api_code,
        request_path = %invocation.request.path,
        model = %invocation.resource.requested_model.as_deref().unwrap_or(""),
        http_status = status_code.unwrap_or_default(),
        failure_stage = %stage,
        failure_cause = super::dispatch_executor::provider_failure_cause(reason)
            .unwrap_or("unclassified"),
        streaming = invocation.dispatch.invocation_shape == InvocationShape::SseStream,
        request_bytes = super::dispatch_executor::request_body_bytes(invocation),
        max_tokens = super::dispatch_executor::requested_max_tokens(invocation)
            .unwrap_or_default(),
        reason = %reason.unwrap_or(""),
        "invocation finished with a non-success response"
    );
}

fn effective_status_code(
    invocation: &Invocation,
    response: &super::InvocationDispatchResponse,
) -> u16 {
    if invocation.dispatch.mode != DispatchMode::InternalProviderAdapter {
        return response.status_code;
    }
    response
        .body
        .as_ref()
        .and_then(adapter_response_status_code)
        .unwrap_or(response.status_code)
}

fn apply_attempt(invocation: &mut Invocation, attempt: &InvocationRouteAttempt) {
    invocation.telemetry.latency_ms = attempt.latency_ms;
    if !attempt.success {
        // A dispatch-stage `provider_http_*` record (with the redacted
        // upstream rejection message) is more precise than the attempt's
        // generic status message; keep it when already present so later
        // derived failures cannot downgrade the cause.
        //
        // Preserving the code alone is not enough: `provider_http_400` with no
        // message is not diagnosable, because a vendor's 4xx `error.message`
        // ("Invalid request body", "messages[3].content must be ...") is the
        // only place that names the offending field. Only the *message* is
        // kept here; the attempt's generic "provider returned status 400" is
        // what we must not let overwrite it.
        let has_upstream_rejection = invocation
            .telemetry
            .provider_error_code
            .as_deref()
            .is_some_and(|code| code.starts_with("provider_http_"));
        let has_upstream_message = invocation
            .telemetry
            .error_message_masked
            .as_deref()
            .is_some_and(|message| !message.trim().is_empty());
        if !has_upstream_rejection {
            invocation.telemetry.provider_error_code = attempt.error_code.clone();
        }
        // `contains` is used instead of a `let`-chain so this compiles on the
        // workspace's Rust 1.85 / edition 2021 baseline.
        if !(has_upstream_rejection && has_upstream_message) {
            if let Some(message) = attempt.error_message.as_ref() {
                invocation.telemetry.error_message_masked = Some(mask_error_message(message));
            }
        }
    }
}

fn inferred_error_type(status_code: u16) -> String {
    if status_code >= 500 {
        "server_error".to_owned()
    } else {
        "invalid_request_error".to_owned()
    }
}

fn mask_error_message(message: &str) -> String {
    // Use the shared redaction authority so exported traces never carry raw
    // `sk-`/`sp-`/`Bearer` credential material into the observability backend.
    let mut value = crate::redaction::redact_sensitive_tokens(message.trim());
    if value.chars().count() > 1024 {
        value = value.chars().take(1024).collect::<String>();
        value.push_str("...");
    }
    value
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::invocation::{
        InvocationAuthType, InvocationBilling, InvocationDispatchResponse, InvocationRequest,
        InvocationResource, InvocationSubject,
    };
    use crate::domain::{BillingOwnerKind, RoutingCapability};

    fn test_invocation() -> Invocation {
        let request = InvocationRequest::new(axum::http::Method::POST, "/v1/chat/completions")
            .with_request_id("upstream-rejection-trace-test");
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

    /// Builds an invocation whose telemetry looks like the dispatch stage had
    /// already recorded an upstream rejection, plus one failed route attempt
    /// carrying the generic status message.
    fn invocation_with_upstream_400(
        provider_message: Option<&str>,
        attempt_message: &str,
    ) -> Invocation {
        let mut invocation = test_invocation();
        invocation.telemetry.provider_error_code = Some("provider_http_400".to_owned());
        invocation.telemetry.error_type = Some("invalid_request_error".to_owned());
        invocation.telemetry.error_message_masked = provider_message.map(str::to_owned);
        invocation
            .routing
            .attempted_routes
            .push(InvocationRouteAttempt {
                supplier_code: "deepseek".to_owned(),
                account_id: 1,
                candidate_index: 0,
                status_code: Some(400),
                success: false,
                retryable: false,
                error_code: Some("provider_status".to_owned()),
                error_message: Some(attempt_message.to_owned()),
                latency_ms: Some(42),
                circuit_failure_threshold: None,
            });
        invocation
    }

    /// The vendor's own `error.message` must survive `apply_attempt`.
    ///
    /// Regression: production answered `400 provider_http_400
    /// invalid_request_error` with an empty `error_message_masked`, so the
    /// offending field named by DeepSeek was unrecoverable and the caller only
    /// saw "upstream invocation failed".
    #[test]
    fn upstream_rejection_message_survives_attempt_application() {
        let mut invocation = invocation_with_upstream_400(
            Some("Invalid request: messages[3].content must not be empty"),
            "provider returned status 400",
        );

        update_trace_from_invocation(&mut invocation, None);

        assert_eq!(
            invocation.telemetry.provider_error_code.as_deref(),
            Some("provider_http_400"),
        );
        assert_eq!(
            invocation.telemetry.error_message_masked.as_deref(),
            Some("Invalid request: messages[3].content must not be empty"),
        );
    }

    /// When the dispatch stage recorded the code but no message, the attempt's
    /// message fills the gap instead of leaving the trace undiagnosable.
    #[test]
    fn attempt_message_fills_a_missing_upstream_message() {
        let mut invocation = invocation_with_upstream_400(None, "provider returned status 400");

        update_trace_from_invocation(&mut invocation, None);

        assert_eq!(
            invocation.telemetry.provider_error_code.as_deref(),
            Some("provider_http_400"),
        );
        assert_eq!(
            invocation.telemetry.error_message_masked.as_deref(),
            Some("provider returned status 400"),
        );
    }

    /// A derived pipeline error (settlement after a vendor 4xx) must not
    /// replace the vendor's rejection reason.
    #[test]
    fn derived_pipeline_error_does_not_overwrite_upstream_reason() {
        let mut invocation = invocation_with_upstream_400(
            Some("Invalid request: invalid model"),
            "provider returned status 400",
        );
        let error = InvocationError::new(
            crate::application::invocation::InvocationErrorKind::BillingUnavailable,
            "settlement did not produce a billable amount",
        );

        update_trace_from_invocation(&mut invocation, Some(&error));

        assert_eq!(
            invocation.telemetry.provider_error_code.as_deref(),
            Some("provider_http_400"),
        );
        assert_eq!(
            invocation.telemetry.error_message_masked.as_deref(),
            Some("Invalid request: invalid model"),
        );
    }

    /// The exact production failure of 2026-12-02 must keep the vendor's
    /// sentence.
    ///
    /// `POST /anthropic/v1/messages` (DeepSeek `deepseek-flash`) answered
    /// `400 provider_http_400` because the prompt plus the completion budget
    /// exceeded the model context window. The dispatcher stores a non-2xx body
    /// as raw `body_bytes`, so `update_trace_from_invocation` used to read `body`
    /// = `None` and overwrite the captured reason with `None`; the response then
    /// carried the generic `upstream invocation failed` placeholder and the
    /// caller could not classify the rejection as a context overflow.
    #[test]
    fn provider_4xx_body_bytes_keep_the_vendor_rejection_message() {
        let deepseek_body = r#"{"type":"error","error":{"type":"invalid_request_error","message":"This model's maximum context length is 1048576 tokens. However, you requested 1077301 tokens (684085 in the messages, 393216 in the completion). Please reduce the length of the messages or completion."}}"#;
        let mut invocation = invocation_with_upstream_400(None, "provider returned status 400");
        invocation.dispatch.response = Some(InvocationDispatchResponse::bytes(
            400,
            deepseek_body.as_bytes().to_vec(),
            Some("application/json".to_owned()),
        ));

        update_trace_from_invocation(&mut invocation, None);

        let message = invocation
            .telemetry
            .error_message_masked
            .as_deref()
            .unwrap_or_default();
        assert!(
            message.contains("maximum context length"),
            "the vendor sentence must survive, got {message:?}"
        );
        assert!(
            !message.starts_with('{'),
            "the extracted `error.message` must be used, not the whole JSON envelope"
        );
        assert_eq!(
            invocation.telemetry.provider_error_code.as_deref(),
            Some("provider_http_400"),
        );
    }

    /// A response with no readable body must not erase a reason the dispatch
    /// stage already captured: `None` is an absence of new information, not a
    /// correction.
    #[test]
    fn provider_4xx_without_a_body_keeps_the_captured_reason() {
        let mut invocation = invocation_with_upstream_400(
            Some("invalid_request_error: messages[3].content must not be empty"),
            "provider returned status 400",
        );
        invocation.dispatch.response = Some(InvocationDispatchResponse::empty(400));

        update_trace_from_invocation(&mut invocation, None);

        assert_eq!(
            invocation.telemetry.error_message_masked.as_deref(),
            Some("invalid_request_error: messages[3].content must not be empty"),
        );
    }

    /// The stage code must be recorded from the status alone, so a vendor
    /// rejection whose body is unreadable still maps to `provider_http_<status>`
    /// rather than the generic `dispatch_failed` stage.
    #[test]
    fn provider_4xx_stage_is_recorded_without_a_readable_body() {
        let mut invocation = invocation_with_upstream_400(None, "provider returned status 400");
        invocation.telemetry.provider_error_code = None;
        invocation.dispatch.response = Some(InvocationDispatchResponse::empty(400));

        update_trace_from_invocation(&mut invocation, None);

        assert_eq!(
            invocation.telemetry.provider_error_code.as_deref(),
            Some("provider_http_400"),
        );
    }
}
