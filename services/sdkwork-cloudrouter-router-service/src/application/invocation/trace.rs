use serde_json::Value;

use super::{
    adapter_response_status_code, DispatchMode, Invocation, InvocationError, InvocationFuture,
    InvocationInterceptor, InvocationRouteAttempt,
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
    } else if let Some(response) = invocation.dispatch.response.as_ref() {
        let status_code = effective_status_code(invocation, response);
        if status_code >= 400 {
            invocation.telemetry.error_type = Some(inferred_error_type(status_code));
            invocation.telemetry.provider_error_code = Some(format!("provider_http_{status_code}"));
            invocation.telemetry.error_message_masked = response
                .body
                .as_ref()
                .and_then(effective_error_body)
                .and_then(provider_error_message)
                .map(|message| mask_error_message(&message));
        }
    }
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

fn effective_error_body(body: &Value) -> Option<&Value> {
    body.get("body").or(Some(body))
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

fn provider_error_message(body: &serde_json::Value) -> Option<String> {
    body.pointer("/error/message")
        .and_then(serde_json::Value::as_str)
        .or_else(|| body.get("message").and_then(serde_json::Value::as_str))
        .map(str::to_owned)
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
        InvocationAuthType, InvocationBilling, InvocationRequest, InvocationResource,
        InvocationSubject,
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
        invocation.telemetry.error_message_masked =
            provider_message.map(str::to_owned);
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
        let mut invocation =
            invocation_with_upstream_400(None, "provider returned status 400");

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
            crate::application::invocation::InvocationErrorKind::Billing,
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
}
