use std::sync::Arc;
use std::time::{Duration, Instant};

use super::provider_adapter_dispatch::validate_provider_adapter_target;
use super::provider_request::ProviderRequestBuilder;
use super::{
    adapter_response_status_code, tenant_lease_loss_error, BillingMode, BillingQuantitySource,
    DispatchMode, Invocation, InvocationAccount, InvocationCancellationSignal,
    InvocationDispatchResponse, InvocationError, InvocationErrorKind, InvocationFuture,
    InvocationInterceptor, InvocationRouteAttempt, InvocationRouteCandidate, InvocationShape,
    InvocationSurface, ResolvedProviderSecret,
};
use crate::domain::AiRouteFailureStrategy;
use crate::ports::{
    ensure_managed_secret_belongs_to_account, InvocationDispatchError, InvocationDispatcher,
    ProviderAdapterRouteResolver, ProviderSecretResolver,
};

#[derive(Clone)]
pub struct DispatchExecutor {
    dispatcher: Arc<dyn InvocationDispatcher>,
    secret_resolver: Option<Arc<dyn ProviderSecretResolver + Send + Sync>>,
    adapter_resolver: Option<Arc<dyn ProviderAdapterRouteResolver>>,
}

impl DispatchExecutor {
    pub fn new(dispatcher: Arc<dyn InvocationDispatcher>) -> Self {
        Self {
            dispatcher,
            secret_resolver: None,
            adapter_resolver: None,
        }
    }

    pub fn with_secret_resolver(
        dispatcher: Arc<dyn InvocationDispatcher>,
        secret_resolver: Arc<dyn ProviderSecretResolver + Send + Sync>,
    ) -> Self {
        Self {
            dispatcher,
            secret_resolver: Some(secret_resolver),
            adapter_resolver: None,
        }
    }

    pub fn with_adapter_resolver(
        mut self,
        adapter_resolver: Arc<dyn ProviderAdapterRouteResolver>,
    ) -> Self {
        self.adapter_resolver = Some(adapter_resolver);
        self
    }
}

impl InvocationInterceptor for DispatchExecutor {
    fn name(&self) -> &str {
        "dispatch_executor"
    }

    fn before<'a>(&'a self, invocation: &'a mut Invocation) -> InvocationFuture<'a, ()> {
        Box::pin(async move {
            let cancellation_signal = invocation.request.cancellation_signal();
            match invocation.dispatch.mode {
                DispatchMode::SyntheticLocalResponse => return Ok(()),
                DispatchMode::NoopFree => {
                    if invocation.dispatch.response.is_none() {
                        invocation.dispatch.response = Some(InvocationDispatchResponse::empty(204));
                    }
                    return Ok(());
                }
                DispatchMode::DirectHttpPassthrough | DispatchMode::InternalProviderAdapter => {}
            }

            let candidates = invocation
                .routing
                .route_plan
                .as_ref()
                .map(|plan| plan.candidates.clone())
                .ok_or_else(|| dispatch_error("dispatch requires route plan"))?;
            if candidates.is_empty() {
                return Err(dispatch_error("dispatch route plan has no candidates"));
            }

            let mut last_error: Option<InvocationError> = None;
            let mut last_response: Option<InvocationDispatchResponse> = None;
            // Request-level total deadline: every hop gets its own per-account
            // timeout, but the whole candidate/retry chain must also end so a
            // failing upstream cannot stretch one client request to
            // attempts × (timeout + backoff) with no bound.
            let request_deadline = dispatch_request_deadline(&candidates);
            for (index, candidate) in candidates.iter().enumerate() {
                ensure_dispatch_active(&cancellation_signal)?;
                let account = account_from_candidate(candidate)?;
                apply_candidate_resource(invocation, candidate);
                invocation.account = Some(account.clone());
                if let Some(plan) = invocation.routing.route_plan.as_mut() {
                    plan.selected_index = index;
                }
                refresh_adapter_target(invocation, self.adapter_resolver.as_deref())?;

                let replay_is_safe = request_allows_replay(invocation);
                let max_attempts = max_attempts(candidate, replay_is_safe);
                let mut exhausted_retryable = false;
                let mut dispatch_started = false;
                tracing::debug!(
                    stage = "dispatch",
                    candidate_index = index,
                    supplier_code = %candidate.supplier_code,
                    account_id = candidate.account_id,
                    region_code = %candidate.region_code,
                    max_attempts,
                    request_id = %invocation.request.request_id,
                    trace_id = %invocation.request.trace_id.as_deref().unwrap_or(""),
                    "dispatch candidate attempt loop started"
                );
                for attempt_no in 1..=max_attempts {
                    ensure_dispatch_active(&cancellation_signal)?;
                    if let Err(error) = refresh_provider_request(
                        invocation,
                        &account,
                        candidate.supplier_type.as_deref(),
                        self.secret_resolver.as_deref(),
                    ) {
                        last_response = None;
                        invocation.routing.attempted_routes.push(failed_attempt(
                            candidate,
                            index,
                            None,
                            true,
                            Some("provider_request_prepare_failed".to_owned()),
                            Some(error.message.clone()),
                            Instant::now(),
                        ));
                        last_error = Some(error);
                        exhausted_retryable = true;
                        break;
                    }
                    let started = Instant::now();
                    dispatch_started = true;
                    // A request-level deadline abort is still an observed account
                    // failure: settling it here (instead of only setting
                    // `last_error`) keeps a hanging account visible to the
                    // circuit breaker. `invocation` cannot be touched inside the
                    // select branch while the dispatch future borrows it, so the
                    // attempt is recorded immediately after.
                    let mut deadline_exceeded = false;
                    let dispatch_result = tokio::select! {
                        result = self.dispatcher.dispatch(invocation, &account) => result,
                        _ = tokio::time::sleep_until(tokio::time::Instant::from_std(request_deadline)) => {
                            deadline_exceeded = true;
                            Err(InvocationDispatchError::new(
                                "request_deadline_exceeded",
                                "request dispatch total deadline exceeded",
                                None,
                                false,
                            ))
                        }
                        _ = cancellation_signal.wait_for_tenant_lease_loss() => {
                            return Err(tenant_lease_loss_error());
                        }
                    };
                    if deadline_exceeded {
                        invocation.routing.attempted_routes.push(failed_attempt(
                            candidate,
                            index,
                            None,
                            false,
                            Some("request_deadline_exceeded".to_owned()),
                            Some("request dispatch total deadline exceeded".to_owned()),
                            started,
                        ));
                        last_error = dispatch_result
                            .err()
                            .map(|error| dispatch_error(error_message(&error)));
                        exhausted_retryable = false;
                        break;
                    }
                    ensure_dispatch_active(&cancellation_signal)?;
                    match dispatch_result {
                        Ok(response) if response_is_success(invocation, &response) => {
                            let status_code = effective_response_status_code(invocation, &response);
                            tracing::debug!(
                                stage = "dispatch",
                                attempt_no,
                                status_code,
                                latency_ms = started.elapsed().as_millis() as i64,
                                supplier_code = %candidate.supplier_code,
                                account_id = candidate.account_id,
                                request_id = %invocation.request.request_id,
                                trace_id = %invocation.request.trace_id.as_deref().unwrap_or(""),
                                "dispatch attempt succeeded"
                            );
                            invocation.routing.attempted_routes.push(success_attempt(
                                candidate,
                                index,
                                status_code,
                                started,
                            ));
                            invocation.dispatch.response = Some(response);
                            return Ok(());
                        }
                        Ok(response) => {
                            let status_code = effective_response_status_code(invocation, &response);
                            let retryable = retryable_status(candidate, status_code);
                            // WARN, not DEBUG: a provider rejection is the single
                            // most common reason a caller-visible request fails,
                            // and the production log level is `info`, so a DEBUG
                            // line here made every upstream 4xx invisible in the
                            // gateway log — the operator saw a 400 in the access
                            // event and nothing anywhere saying why.
                            tracing::warn!(
                                stage = "dispatch",
                                attempt_no,
                                status_code,
                                retryable,
                                latency_ms = started.elapsed().as_millis() as i64,
                                supplier_code = %candidate.supplier_code,
                                account_id = candidate.account_id,
                                request_id = %invocation.request.request_id,
                                trace_id = %invocation.request.trace_id.as_deref().unwrap_or(""),
                                provider_error = %upstream_error_message(&response)
                                    .map(|reason| crate::redaction::redact_sensitive_tokens(&reason)
                                        .chars().take(1024).collect::<String>())
                                    .unwrap_or_default(),
                                "dispatch attempt returned non-success provider status"
                            );
                            // Surface the upstream rejection reason (redacted)
                            // so the response can carry the exact cause
                            // instead of a generic gateway error.
                            if let Some(reason) = upstream_error_message(&response) {
                                invocation.telemetry.provider_error_code =
                                    Some(format!("provider_http_{status_code}"));
                                invocation.telemetry.error_message_masked =
                                    Some(crate::redaction::redact_sensitive_tokens(&reason));
                            }
                            if matches!(status_code, 401 | 403) {
                                invocation.dispatch.resolved_secret = None;
                            }
                            invocation.routing.attempted_routes.push(failed_attempt(
                                candidate,
                                index,
                                Some(status_code),
                                retryable,
                                Some("provider_status".to_owned()),
                                Some(provider_status_message(status_code, retryable)),
                                started,
                            ));
                            last_error = Some(dispatch_error(provider_status_message(
                                status_code,
                                retryable,
                            )));
                            last_response = Some(response);
                            exhausted_retryable = retryable;
                            if !should_retry_candidate(max_attempts, attempt_no, retryable) {
                                break;
                            }
                        }
                        Err(error) => {
                            last_response = None;
                            let retryable = retryable_dispatch_error(candidate, &error);
                            tracing::debug!(
                                stage = "dispatch",
                                attempt_no,
                                status_code = error.status_code,
                                error_code = %error.code,
                                error_message = %error.message,
                                retryable,
                                latency_ms = started.elapsed().as_millis() as i64,
                                supplier_code = %candidate.supplier_code,
                                account_id = candidate.account_id,
                                request_id = %invocation.request.request_id,
                                trace_id = %invocation.request.trace_id.as_deref().unwrap_or(""),
                                "dispatch attempt failed"
                            );
                            invocation.routing.attempted_routes.push(failed_attempt(
                                candidate,
                                index,
                                error.status_code,
                                retryable,
                                Some(error.code.clone()),
                                Some(error.message.clone()),
                                started,
                            ));
                            last_error = Some(dispatch_error(error_message(&error)));
                            exhausted_retryable = retryable;
                            if !should_retry_candidate(max_attempts, attempt_no, retryable) {
                                break;
                            }
                        }
                    }
                    sleep_before_retry(candidate, request_deadline, &cancellation_signal).await?;
                }
                ensure_dispatch_active(&cancellation_signal)?;
                // Replay-unsafe requests (POST/PATCH/DELETE) must not be
                // re-dispatched after an upstream may have executed them: that
                // is what keeps a timeout or a 5xx from creating a second
                // billable upstream call. A rejection that happens *before*
                // execution is different — a dead credential (401/403), a
                // model the account cannot serve (404), an exhausted quota or
                // rate limit (402/429) proves the upstream did no work, so a
                // healthy sibling candidate must serve the request instead of
                // failing a ticket that one account alone broke.
                let rejected_before_execution = last_response
                    .as_ref()
                    .map(|response| effective_response_status_code(invocation, response))
                    .is_some_and(status_rejected_before_execution);
                if !should_try_next(
                    invocation.routing.failure_strategy,
                    exhausted_retryable,
                    replay_is_safe || !dispatch_started,
                ) && !should_fail_over_after_pre_execution_rejection(
                    invocation.routing.failure_strategy,
                    rejected_before_execution,
                ) {
                    break;
                }
            }

            if let Some(response) = last_response {
                invocation.dispatch.response = Some(response);
                return Ok(());
            }
            Err(last_error.unwrap_or_else(|| dispatch_error("dispatch failed")))
        })
    }
}

fn response_is_success(invocation: &Invocation, response: &InvocationDispatchResponse) -> bool {
    (200..300).contains(&effective_response_status_code(invocation, response))
}

fn effective_response_status_code(
    invocation: &Invocation,
    response: &InvocationDispatchResponse,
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

fn refresh_adapter_target(
    invocation: &mut Invocation,
    adapter_resolver: Option<&dyn ProviderAdapterRouteResolver>,
) -> Result<(), InvocationError> {
    if invocation.resource.surface != InvocationSurface::ProviderNative {
        return Ok(());
    }
    if matches!(
        invocation.dispatch.mode,
        DispatchMode::SyntheticLocalResponse | DispatchMode::NoopFree
    ) {
        return Ok(());
    }
    let Some(adapter_resolver) = adapter_resolver else {
        return Ok(());
    };
    if let Some(target) = adapter_resolver.resolve_adapter_target(invocation) {
        validate_provider_adapter_target(invocation, &target)?;
        invocation.dispatch.mode = DispatchMode::InternalProviderAdapter;
        invocation.dispatch.invocation_shape = target.shape.clone();
        invocation.dispatch.adapter_target = Some(target);
        if invocation.billing.mode == BillingMode::ExternalUsageLine {
            invocation.billing.quantity_source = BillingQuantitySource::AdapterUsageLines;
        }
    } else {
        invocation.dispatch.mode = DispatchMode::DirectHttpPassthrough;
        invocation.dispatch.invocation_shape = InvocationShape::Json;
        invocation.dispatch.adapter_target = None;
    }
    Ok(())
}

fn refresh_provider_request(
    invocation: &mut Invocation,
    account: &InvocationAccount,
    supplier_type: Option<&str>,
    secret_resolver: Option<&(dyn ProviderSecretResolver + Send + Sync)>,
) -> Result<(), InvocationError> {
    if matches!(
        invocation.dispatch.mode,
        DispatchMode::SyntheticLocalResponse | DispatchMode::NoopFree
    ) {
        return Ok(());
    }

    let resolved_secret = resolve_provider_secret(
        account,
        secret_resolver,
        invocation.dispatch.resolved_secret.as_ref(),
    )?;
    let provider_request = ProviderRequestBuilder.build(
        invocation,
        account,
        supplier_type,
        resolved_secret.as_ref(),
    )?;
    invocation.dispatch.resolved_secret = resolved_secret;
    invocation.dispatch.provider_request = Some(provider_request);
    Ok(())
}

fn resolve_provider_secret(
    account: &InvocationAccount,
    secret_resolver: Option<&(dyn ProviderSecretResolver + Send + Sync)>,
    current_secret: Option<&ResolvedProviderSecret>,
) -> Result<Option<ResolvedProviderSecret>, InvocationError> {
    let Some(secret_ref) = account
        .secret_ref
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    else {
        return Ok(None);
    };
    // The dispatch attempt loop rebuilds the provider request for every retry
    // and every candidate that resolves to the same credential. Reuse the value
    // already resolved for this invocation instead of resolving it again: a
    // retry on the same account must present the same credential, and a remote
    // resolver would otherwise add a lookup to each attempt.
    if let Some(reused) = current_secret.filter(|secret| secret.secret_ref == secret_ref) {
        return Ok(Some(reused.clone()));
    }
    // A managed reference names the credential the route selected. Resolving one
    // that does not belong to this account would read another account's (and
    // potentially another tenant's) credential from the shared resolver map.
    ensure_managed_secret_belongs_to_account(secret_ref, account.credential_id)
        .map_err(|error| dispatch_error(error.to_string()))?;
    let Some(secret_resolver) = secret_resolver else {
        return Err(dispatch_error(format!(
            "provider secret resolver is not available for secret_ref {secret_ref}",
        )));
    };
    let value = secret_resolver
        .resolve_secret_value(secret_ref)
        .map_err(|error| dispatch_error(error.to_string()))?;
    Ok(Some(ResolvedProviderSecret {
        secret_ref: secret_ref.to_owned(),
        value,
    }))
}

/// Maximum dispatch attempts for a candidate.
///
/// A missing retry policy means one attempt. Configured retry budgets are
/// honored only for requests that are intrinsically replay-safe. A local
/// idempotency key is not enough: the current upstream route and adapter
/// contracts do not prove a stable key is both forwarded and supported by the
/// selected provider. Internal provider adapters are also single-attempt until
/// their request contract explicitly carries and honors provider idempotency.
fn max_attempts(candidate: &InvocationRouteCandidate, replay_is_safe: bool) -> usize {
    if !replay_is_safe {
        return 1;
    }
    candidate
        .retry_policy
        .as_ref()
        .map(|policy| policy.max_attempts.max(1))
        .unwrap_or(1)
}

/// Bounds the whole candidate/retry chain to one request-level deadline:
/// each candidate contributes per-hop timeout × attempts plus backoff for
/// the intermediate waits, with a 10% scheduling margin and a 30 s floor.
fn dispatch_request_deadline(candidates: &[InvocationRouteCandidate]) -> Instant {
    let mut budget_ms: u64 = 0;
    for candidate in candidates {
        let per_hop_ms = candidate.timeout_ms.unwrap_or(30_000).max(1000);
        let attempts = candidate
            .retry_policy
            .as_ref()
            .map(|policy| policy.max_attempts.max(1))
            .unwrap_or(1) as u64;
        let backoff_ms = candidate
            .retry_policy
            .as_ref()
            .map(|policy| policy.backoff_ms)
            .unwrap_or(0);
        budget_ms = budget_ms.saturating_add(per_hop_ms.saturating_mul(attempts));
        budget_ms = budget_ms.saturating_add(backoff_ms.saturating_mul(attempts.saturating_sub(1)));
    }
    let budget_ms = budget_ms.saturating_add(budget_ms / 10).max(30_000);
    Instant::now() + Duration::from_millis(budget_ms)
}

fn request_allows_replay(invocation: &Invocation) -> bool {
    let is_streaming = matches!(
        invocation.dispatch.invocation_shape,
        InvocationShape::SseStream | InvocationShape::ByteStream
    );
    !is_streaming
        && invocation.dispatch.mode != DispatchMode::InternalProviderAdapter
        && matches!(
            invocation.request.method,
            axum::http::Method::GET | axum::http::Method::HEAD | axum::http::Method::OPTIONS
        )
}

fn account_from_candidate(
    candidate: &InvocationRouteCandidate,
) -> Result<InvocationAccount, InvocationError> {
    if candidate.supplier_code.trim().is_empty() {
        return Err(dispatch_error(
            "dispatch candidate is missing provider code",
        ));
    }
    if candidate.account_id <= 0 {
        return Err(dispatch_error(
            "dispatch candidate is missing upstream account id",
        ));
    }
    Ok(InvocationAccount {
        supplier_code: candidate.supplier_code.clone(),
        account_id: candidate.account_id,
        region_code: candidate.region_code.clone(),
        credential_id: candidate.credential_id,
        credential_rotation: candidate.credential_rotation.clone(),
        base_url: candidate.base_url.clone(),
        secret_ref: candidate.secret_ref.clone(),
        auth_profile: candidate.auth_profile.clone(),
        timeout_ms: candidate.timeout_ms,
        retry_policy: candidate.retry_policy.clone(),
        provider_model: candidate.provider_model.clone(),
        billing_mode: candidate.billing_mode,
        account_group_id: candidate.account_group_id,
        account_group_code: candidate.account_group_code.clone(),
        pricing_plan_code: candidate.pricing_plan_code.clone(),
    })
}

fn apply_candidate_resource(invocation: &mut Invocation, candidate: &InvocationRouteCandidate) {
    if let Some(catalog_key) = candidate.catalog_key.as_ref() {
        invocation.resource.requested_model_catalog_key = Some(catalog_key.clone());
    }
    if let Some(provider_model) = candidate.provider_model.as_ref() {
        invocation.resource.provider_native_model = Some(provider_model.clone());
    }
}

fn retryable_status(candidate: &InvocationRouteCandidate, status_code: u16) -> bool {
    candidate
        .retry_policy
        .as_ref()
        .map(|policy| policy.is_retryable_status(status_code))
        .unwrap_or_else(|| matches!(status_code, 408 | 409 | 425 | 429 | 500 | 502 | 503 | 504))
}

fn retryable_dispatch_error(
    candidate: &InvocationRouteCandidate,
    error: &InvocationDispatchError,
) -> bool {
    if let Some(status_code) = error.status_code {
        retryable_status(candidate, status_code)
    } else {
        error.retryable
    }
}

fn should_retry_candidate(max_attempts: usize, attempt_no: usize, retryable: bool) -> bool {
    retryable && attempt_no < max_attempts
}

async fn sleep_before_retry(
    candidate: &InvocationRouteCandidate,
    request_deadline: Instant,
    cancellation_signal: &InvocationCancellationSignal,
) -> Result<(), InvocationError> {
    let Some(backoff_ms) = candidate
        .retry_policy
        .as_ref()
        .map(|policy| policy.backoff_ms)
        .filter(|backoff_ms| *backoff_ms > 0)
    else {
        return ensure_dispatch_active(cancellation_signal);
    };
    let sleep = tokio::time::sleep(Duration::from_millis(backoff_ms));
    tokio::pin!(sleep);
    tokio::select! {
        () = &mut sleep => Ok(()),
        _ = tokio::time::sleep_until(tokio::time::Instant::from_std(request_deadline)) => {
            Err(dispatch_error("request dispatch total deadline exceeded during retry backoff"))
        }
        _ = cancellation_signal.wait_for_tenant_lease_loss() => Err(tenant_lease_loss_error()),
    }
}

fn should_try_next(
    strategy: AiRouteFailureStrategy,
    retryable: bool,
    replay_is_safe: bool,
) -> bool {
    replay_is_safe && retryable && matches!(strategy, AiRouteFailureStrategy::Failover)
}

/// Provider statuses that reject a request before the model is executed.
///
/// These cannot have produced upstream output, so failing over to another
/// candidate cannot double-bill or duplicate a side effect. They are the
/// everyday multi-account failures: a rotated/revoked key (401/403), an account
/// without access to the requested model (404), and an exhausted balance or
/// rate limit (402/429).
fn status_rejected_before_execution(status_code: u16) -> bool {
    matches!(status_code, 401 | 402 | 403 | 404 | 429)
}

/// Cross-candidate failover for replay-unsafe requests whose upstream rejected
/// them before execution.
fn should_fail_over_after_pre_execution_rejection(
    strategy: AiRouteFailureStrategy,
    rejected_before_execution: bool,
) -> bool {
    rejected_before_execution && matches!(strategy, AiRouteFailureStrategy::Failover)
}

fn success_attempt(
    candidate: &InvocationRouteCandidate,
    index: usize,
    status_code: u16,
    started: Instant,
) -> InvocationRouteAttempt {
    InvocationRouteAttempt {
        supplier_code: candidate.supplier_code.clone(),
        account_id: candidate.account_id,
        candidate_index: index,
        status_code: Some(status_code),
        success: true,
        retryable: false,
        error_code: None,
        error_message: None,
        latency_ms: Some(elapsed_ms(started)),
    }
}

fn failed_attempt(
    candidate: &InvocationRouteCandidate,
    index: usize,
    status_code: Option<u16>,
    retryable: bool,
    error_code: Option<String>,
    error_message: Option<String>,
    started: Instant,
) -> InvocationRouteAttempt {
    InvocationRouteAttempt {
        supplier_code: candidate.supplier_code.clone(),
        account_id: candidate.account_id,
        candidate_index: index,
        status_code,
        success: false,
        retryable,
        error_code,
        error_message,
        latency_ms: Some(elapsed_ms(started)),
    }
}

fn elapsed_ms(started: Instant) -> i64 {
    i64::try_from(started.elapsed().as_millis()).unwrap_or(i64::MAX)
}

fn error_message(error: &InvocationDispatchError) -> String {
    match error.status_code {
        Some(status_code) => format!("{}: {} ({status_code})", error.code, error.message),
        None => format!("{}: {}", error.code, error.message),
    }
}

/// Extracts a redacted upstream rejection message from a non-success
/// dispatch response: prefers the structured OpenAI `error.message`, falls
/// back to the raw body text (truncated).
fn upstream_error_message(response: &InvocationDispatchResponse) -> Option<String> {
    if let Some(body) = response.body.as_ref() {
        if let Some(message) = body
            .get("error")
            .and_then(|error| error.get("message"))
            .and_then(|value| value.as_str())
            .map(str::trim)
            .filter(|value| !value.is_empty())
        {
            return Some(message.chars().take(512).collect());
        }
    }
    response
        .body_bytes
        .as_deref()
        .map(|bytes| String::from_utf8_lossy(bytes).into_owned())
        .map(|text| text.trim().chars().take(512).collect())
        .filter(|text: &String| !text.is_empty())
}

fn provider_status_message(status_code: u16, retryable: bool) -> String {
    if retryable {
        format!("provider returned retryable status {status_code}")
    } else {
        format!("provider returned status {status_code}")
    }
}

fn dispatch_error(message: impl Into<String>) -> InvocationError {
    InvocationError::new(InvocationErrorKind::Dispatch, message)
}

fn ensure_dispatch_active(
    cancellation_signal: &InvocationCancellationSignal,
) -> Result<(), InvocationError> {
    if cancellation_signal.is_tenant_lease_lost() {
        Err(tenant_lease_loss_error())
    } else {
        Ok(())
    }
}
