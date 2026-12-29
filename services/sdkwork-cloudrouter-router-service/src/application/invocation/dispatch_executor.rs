use std::sync::Arc;
use std::time::{Duration, Instant};

use super::provider_adapter_dispatch::validate_provider_adapter_target;
use super::provider_request::ProviderRequestBuilder;
use super::{
    adapter_response_status_code, apply_account_billing_waiver, mock_enabled_for_dispatch,
    tenant_lease_loss_error, BillingMode, BillingQuantitySource, DispatchMode, Invocation,
    InvocationAccount, InvocationBody, InvocationCancellationSignal, InvocationDispatchResponse,
    InvocationError, InvocationErrorKind, InvocationFuture, InvocationInterceptor,
    InvocationRouteAttempt, InvocationRouteCandidate, InvocationShape, InvocationSurface,
    MockVendorDispatch, ResolvedProviderSecret,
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
                apply_account_billing_waiver(invocation, candidate.billing_enabled);
                // Keep the mock marker on the candidate that is actually being
                // dispatched: a failover from a mock account to a real account
                // must reach the vendor again.
                invocation.dispatch.mock =
                    mock_enabled_for_dispatch(candidate.mock_enabled).then(|| MockVendorDispatch {
                        supplier_code: candidate.supplier_code.clone(),
                        account_id: candidate.account_id,
                    });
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
                            // One extraction feeds both the operator log and
                            // the caller-visible reason; both must name the
                            // vendor's own words, not the raw JSON envelope.
                            let provider_error = upstream_error_message(&response)
                                .map(|reason| crate::redaction::redact_sensitive_tokens(&reason));
                            let failure_cause = provider_failure_cause(provider_error.as_deref());
                            let facts = dispatch_failure_facts(invocation, candidate);
                            // WARN, not DEBUG: a provider rejection is the single
                            // most common reason a caller-visible request fails,
                            // and the production log level is `info`, so a DEBUG
                            // line here made every upstream 4xx invisible in the
                            // gateway log — the operator saw a 400 in the access
                            // event and nothing anywhere saying why.
                            //
                            // The line carries the request-side facts a rejection
                            // cannot be diagnosed without (`model`, the completion
                            // budget `max_tokens`, the prompt size `request_bytes`,
                            // `streaming`, the surface `api_code` and the exact
                            // `request_path`) plus a stable `failure_cause` class,
                            // so a redeployed build answers "which route, which
                            // limit, which model" from a single log line.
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
                                client_request_id = %facts.client_request_id,
                                api_code = %facts.api_code,
                                request_path = %facts.request_path,
                                model = %facts.model,
                                provider_model = %facts.provider_model,
                                streaming = facts.streaming,
                                request_bytes = facts.request_bytes,
                                max_tokens = facts.max_tokens,
                                failure_cause = failure_cause.unwrap_or("unclassified_provider_rejection"),
                                provider_error = %provider_error.as_deref().unwrap_or(""),
                                "dispatch attempt returned non-success provider status"
                            );
                            // A context-window overflow is the one rejection a
                            // caller can recover from by itself (compact the
                            // conversation or lower the completion budget), and
                            // the vendor's arithmetic is the whole diagnosis.
                            // Emit it as its own event so an operator can grep a
                            // redeployed build for `provider_context_window_exceeded`
                            // instead of reconstructing the request from a status.
                            if failure_cause == Some("context_window_exceeded") {
                                tracing::warn!(
                                    event = "provider_context_window_exceeded",
                                    stage = "dispatch",
                                    api_code = %facts.api_code,
                                    request_path = %facts.request_path,
                                    model = %facts.model,
                                    provider_model = %facts.provider_model,
                                    streaming = facts.streaming,
                                    request_bytes = facts.request_bytes,
                                    max_tokens = facts.max_tokens,
                                    supplier_code = %candidate.supplier_code,
                                    account_id = candidate.account_id,
                                    request_id = %invocation.request.request_id,
                                    trace_id = %invocation.request.trace_id.as_deref().unwrap_or(""),
                                    client_request_id = %facts.client_request_id,
                                    upstream_message = %provider_error.as_deref().unwrap_or(""),
                                    remediation = "compact the conversation or lower max_tokens so \
                                                   prompt_tokens + max_tokens stays within the \
                                                   model context window",
                                    "provider rejected the request because prompt plus max_tokens \
                                     exceeds the model context window"
                                );
                            }
                            // Surface the upstream rejection reason (redacted)
                            // so the response can carry the exact cause
                            // instead of a generic gateway error.
                            //
                            // The stage code is recorded even when the vendor
                            // sent no readable message: a caller must still learn
                            // that the provider (not this gateway) rejected the
                            // request, and only the reason text depends on the
                            // body being parseable.
                            invocation.telemetry.provider_error_code =
                                Some(format!("provider_http_{status_code}"));
                            if let Some(reason) = provider_error {
                                invocation.telemetry.error_message_masked = Some(reason);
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
                            let facts = dispatch_failure_facts(invocation, candidate);
                            let failure_cause =
                                provider_failure_cause(Some(error.message.as_str()));
                            // WARN for the same reason as a provider status: a
                            // transport failure, timeout, or invalid provider
                            // answer is caller-visible, and the production log
                            // level (`info`) dropped this line entirely before.
                            tracing::warn!(
                                stage = "dispatch",
                                attempt_no,
                                status_code = error.status_code.unwrap_or_default(),
                                error_code = %error.code,
                                error_message = %crate::redaction::redact_sensitive_tokens(&error.message),
                                failure_cause = failure_cause.unwrap_or("unclassified_dispatch_failure"),
                                retryable,
                                latency_ms = started.elapsed().as_millis() as i64,
                                supplier_code = %candidate.supplier_code,
                                account_id = candidate.account_id,
                                request_id = %invocation.request.request_id,
                                trace_id = %invocation.request.trace_id.as_deref().unwrap_or(""),
                                client_request_id = %facts.client_request_id,
                                api_code = %facts.api_code,
                                request_path = %facts.request_path,
                                model = %facts.model,
                                provider_model = %facts.provider_model,
                                streaming = facts.streaming,
                                request_bytes = facts.request_bytes,
                                max_tokens = facts.max_tokens,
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
                    sleep_before_retry(
                        candidate,
                        attempt_no,
                        request_deadline,
                        &cancellation_signal,
                    )
                    .await?;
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
    attempt_no: usize,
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
    // Exponential equal jitter: fixed sleeps synchronized fleet retries into
    // lockstep after provider-wide 429s.
    let delay_ms =
        crate::domain::jittered_backoff_ms(backoff_ms, attempt_no.saturating_sub(1) as u32);
    let sleep = tokio::time::sleep(Duration::from_millis(delay_ms));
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
        circuit_failure_threshold: candidate.circuit_failure_threshold,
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
        circuit_failure_threshold: candidate.circuit_failure_threshold,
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

/// Character budget for a provider-authored rejection reason. The vendor
/// sentence is bounded by the vendor; this cap only protects the log line, the
/// response header (which caps again at 512) and the telemetry column.
pub(super) const UPSTREAM_ERROR_MESSAGE_MAX_CHARS: usize = 1024;

/// Extracts the vendor's own rejection message from a non-success dispatch
/// response: `error.message` (OpenAI/DeepSeek/Anthropic shape), then a bare
/// `message`, then the raw body text (truncated).
///
/// A non-2xx provider answer is stored by the HTTP dispatcher as raw
/// `body_bytes` — it never parses a failure body into `body` — so reading only
/// `body` returns nothing. That is why every vendor 4xx used to reach the log as
/// the whole JSON document and the telemetry as `None`; the bytes must be parsed
/// here before falling back to raw text.
pub(super) fn upstream_error_message(response: &InvocationDispatchResponse) -> Option<String> {
    let structured = response
        .body
        .as_ref()
        .and_then(provider_error_message)
        .or_else(|| {
            response
                .body_bytes
                .as_deref()
                .and_then(|bytes| serde_json::from_slice::<serde_json::Value>(bytes).ok())
                .and_then(|body| provider_error_message(&body))
        });
    if let Some(message) = structured {
        return Some(
            message
                .chars()
                .take(UPSTREAM_ERROR_MESSAGE_MAX_CHARS)
                .collect(),
        );
    }
    response
        .body_bytes
        .as_deref()
        .map(|bytes| String::from_utf8_lossy(bytes).into_owned())
        .map(|text| {
            text.trim()
                .chars()
                .take(UPSTREAM_ERROR_MESSAGE_MAX_CHARS)
                .collect()
        })
        .filter(|text: &String| !text.is_empty())
}

fn provider_error_message(body: &serde_json::Value) -> Option<String> {
    body.pointer("/error/message")
        .and_then(serde_json::Value::as_str)
        .or_else(|| body.get("message").and_then(serde_json::Value::as_str))
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_owned)
}

/// Stable, greppable class for the provider's rejection.
///
/// The class is derived from the vendor's own sentence, so it stays meaningful
/// across vendors and does not depend on a numeric status that many different
/// failures share (a 400 is a context overflow, a bad field, a credential
/// problem, an unknown model, ...).
pub(super) fn provider_failure_cause(message: Option<&str>) -> Option<&'static str> {
    let message = message?.to_ascii_lowercase();
    const CONTEXT_MARKERS: &[&str] = &[
        "maximum context length",
        "context_length_exceeded",
        "context length",
        "context window",
        "prompt is too long",
        "prompt too long",
        "too many tokens",
    ];
    if CONTEXT_MARKERS
        .iter()
        .any(|marker| message.contains(marker))
    {
        return Some("context_window_exceeded");
    }
    if message.contains("invalid api key")
        || message.contains("incorrect api key")
        || message.contains("authentication")
    {
        return Some("invalid_credential");
    }
    if message.contains("insufficient_quota")
        || message.contains("insufficient balance")
        || message.contains("quota")
    {
        return Some("insufficient_quota");
    }
    if message.contains("rate limit") {
        return Some("rate_limited");
    }
    if message.contains("model_not_found")
        || message.contains("does not exist")
        || message.contains("no such model")
    {
        return Some("model_not_found");
    }
    None
}

/// Size of the JSON request body the caller sent, in bytes.
///
/// Only computed on a provider rejection (one extra serialization per failed
/// request), where the prompt size is the fact that explains a context-window
/// refusal.
pub(super) fn request_body_bytes(invocation: &Invocation) -> usize {
    match &invocation.request.body {
        InvocationBody::Empty => 0,
        InvocationBody::Bytes(bytes) => bytes.len(),
        InvocationBody::Json(value) => serde_json::to_vec(value)
            .map(|bytes| bytes.len())
            .unwrap_or_default(),
    }
}

/// Completion budget the caller requested (`max_tokens` for the OpenAI and
/// Anthropic faces, `max_completion_tokens`/`max_output_tokens` for the newer
/// ones). Logged next to `request_bytes` because prompt + completion is exactly
/// the sum a context-window limit is enforced on.
pub(super) fn requested_max_tokens(invocation: &Invocation) -> Option<i64> {
    const KEYS: &[&str] = &["max_tokens", "max_completion_tokens", "max_output_tokens"];
    let pick = |value: &serde_json::Value| {
        KEYS.iter()
            .find_map(|key| value.get(*key).and_then(serde_json::Value::as_i64))
    };
    match &invocation.request.body {
        InvocationBody::Empty => None,
        InvocationBody::Json(value) => pick(value),
        InvocationBody::Bytes(bytes) => serde_json::from_slice::<serde_json::Value>(bytes)
            .ok()
            .and_then(|value| pick(&value)),
    }
}

/// Request-side facts every provider-failure log line needs to be actionable
/// without a second lookup: which surface and path, which model the caller
/// asked for, which upstream model the account serves, the prompt size, the
/// completion budget, and whether the request streamed.
struct DispatchFailureFacts {
    client_request_id: String,
    api_code: String,
    request_path: String,
    model: String,
    provider_model: String,
    request_bytes: usize,
    max_tokens: i64,
    streaming: bool,
}

fn dispatch_failure_facts(
    invocation: &Invocation,
    candidate: &InvocationRouteCandidate,
) -> DispatchFailureFacts {
    DispatchFailureFacts {
        client_request_id: invocation
            .request
            .client_request_id
            .clone()
            .unwrap_or_default(),
        api_code: invocation.resource.api_code.clone(),
        request_path: invocation.request.path.clone(),
        model: invocation
            .resource
            .requested_model
            .clone()
            .or_else(|| candidate.requested_model.clone())
            .or_else(|| candidate.catalog_key.clone())
            .unwrap_or_default(),
        provider_model: candidate.provider_model.clone().unwrap_or_default(),
        request_bytes: request_body_bytes(invocation),
        max_tokens: requested_max_tokens(invocation).unwrap_or_default(),
        streaming: invocation.dispatch.invocation_shape == InvocationShape::SseStream,
    }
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn provider_4xx_body_bytes_yield_the_vendor_message() {
        // The dispatcher stores every non-2xx body as raw bytes; reading only
        // `body` is what made the vendor sentence unreachable.
        let response = InvocationDispatchResponse::bytes(
            400,
            br#"{"type":"error","error":{"type":"invalid_request_error","message":"This model's maximum context length is 1048576 tokens."}}"#
                .to_vec(),
            Some("application/json".to_owned()),
        );

        assert_eq!(
            upstream_error_message(&response).as_deref(),
            Some("This model's maximum context length is 1048576 tokens."),
        );
    }

    #[test]
    fn structured_body_prefers_the_error_message() {
        let response = InvocationDispatchResponse::json(
            400,
            serde_json::json!({"error": {"message": "messages[3].content must not be empty"}}),
        );

        assert_eq!(
            upstream_error_message(&response).as_deref(),
            Some("messages[3].content must not be empty"),
        );
    }

    #[test]
    fn unparseable_body_falls_back_to_raw_text() {
        let response = InvocationDispatchResponse::bytes(
            502,
            b"upstream connect error or disconnect".to_vec(),
            None,
        );

        assert_eq!(
            upstream_error_message(&response).as_deref(),
            Some("upstream connect error or disconnect"),
        );
    }

    #[test]
    fn context_window_overflow_is_a_stable_cause() {
        assert_eq!(
            provider_failure_cause(Some(
                "This model's maximum context length is 1048576 tokens. However, you requested \
                 1077301 tokens (684085 in the messages, 393216 in the completion)."
            )),
            Some("context_window_exceeded"),
        );
        assert_eq!(
            provider_failure_cause(Some("context_length_exceeded")),
            Some("context_window_exceeded"),
        );
        assert_eq!(
            provider_failure_cause(Some("invalid_request_error: field required")),
            None,
        );
        assert_eq!(provider_failure_cause(None), None);
    }
}
