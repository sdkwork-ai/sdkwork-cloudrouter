use axum::http::{HeaderName, HeaderValue, Method};
use sdkwork_cloudrouter_provider_adapter_contract::AdapterInvocationShape;
use sdkwork_cloudrouter_router_service::application::{
    AccountBillingMode, AuthenticatedApiKeyContext, DispatchExecutor, DispatchMode, Invocation,
    InvocationAccount, InvocationAdapterTarget, InvocationBilling, InvocationBody,
    InvocationDispatch, InvocationDispatchResponse, InvocationErrorKind, InvocationInterceptor,
    InvocationProviderRequest, InvocationRequest, InvocationResource, InvocationRouteCandidate,
    InvocationRouteCandidateKind, InvocationRoutePlan, InvocationRouting, InvocationShape,
    InvocationSubject, MockVendorDispatch, ResolvedProviderSecret,
};
use sdkwork_cloudrouter_router_service::domain::{
    AiRouteModelRequirement, AiRouteStrategy, BillingMeter, DomainError, DomainResult,
    ProviderAuthProfile, ProviderRetryPolicy, RoutingCapability,
};
use sdkwork_cloudrouter_router_service::ports::{
    InvocationDispatchError, InvocationDispatcher, InvocationDispatcherFuture,
    ProviderAdapterRouteResolver, ProviderSecretResolver,
};
use serde_json::{json, Value};
use std::collections::{HashMap, VecDeque};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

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

fn invocation_with_plan(
    strategy: AiRouteStrategy,
    candidates: Vec<InvocationRouteCandidate>,
) -> Invocation {
    let mut invocation = Invocation::new(
        InvocationRequest::new(Method::POST, "/v1/chat/completions")
            .with_request_id("req-dispatch"),
        subject(),
        InvocationResource::model_call(
            "openai/model/chat_completions",
            "openai.chat_completions",
            RoutingCapability::Chat,
            AiRouteModelRequirement::Required,
        )
        .with_requested_model("gpt-4o-mini"),
        InvocationBilling::composite(BillingMeter::LlmInputToken),
    );
    invocation.routing = InvocationRouting::new(strategy, None);
    invocation.routing.route_plan = Some(InvocationRoutePlan::new(candidates));
    invocation
}

fn candidate(supplier_code: &str, account_id: i64) -> InvocationRouteCandidate {
    InvocationRouteCandidate {
        kind: InvocationRouteCandidateKind::Model,
        supplier_code: supplier_code.to_owned(),
        account_id,
        account_group_id: Some(10),
        account_group_code: Some("standard-group".to_owned()),
        pricing_plan_code: Some("standard".to_owned()),
        api_code: "openai.chat_completions".to_owned(),
        catalog_key: Some("openai/gpt-4o-mini".to_owned()),
        requested_model: Some("gpt-4o-mini".to_owned()),
        provider_model: Some(format!("{supplier_code}-model")),
        supplier_type: None,
        region_code: "global".to_owned(),
        credential_id: None,
        credential_rotation: None,
        base_url: Some(format!("https://provider.example/{supplier_code}")),
        secret_ref: None,
        auth_profile: ProviderAuthProfile::default(),
        timeout_ms: None,
        retry_policy: None,
        billing_mode: AccountBillingMode::Prepay,
        billing_enabled: true,
        mock_enabled: false,
        circuit_failure_threshold: None,
    }
}

fn with_secret_ref(mut candidate: InvocationRouteCandidate) -> InvocationRouteCandidate {
    candidate.secret_ref = Some(format!("vault://provider/{}", candidate.supplier_code));
    candidate
}

fn with_retry_attempts(
    mut candidate: InvocationRouteCandidate,
    attempts: usize,
    statuses: Vec<u16>,
) -> InvocationRouteCandidate {
    candidate.retry_policy = Some(ProviderRetryPolicy::new(attempts, statuses, 0).unwrap());
    candidate
}

#[derive(Clone)]
struct FakeDispatcher {
    outcomes: Arc<Mutex<Vec<Result<InvocationDispatchResponse, InvocationDispatchError>>>>,
    providers: Arc<Mutex<Vec<String>>>,
    provider_requests: Arc<Mutex<Vec<Option<InvocationProviderRequest>>>>,
    mocks: Arc<Mutex<Vec<Option<MockVendorDispatch>>>>,
}

#[derive(Clone, Debug)]
struct MapSecretResolver {
    secrets: HashMap<String, String>,
}

#[derive(Debug)]
struct RotatingSecretResolver {
    secrets: Mutex<HashMap<String, VecDeque<String>>>,
}

impl ProviderSecretResolver for MapSecretResolver {
    fn resolve_secret_value(&self, secret_ref: &str) -> DomainResult<String> {
        self.secrets
            .get(secret_ref)
            .cloned()
            .ok_or_else(|| DomainError::new(format!("secret not found: {secret_ref}")))
    }
}

impl ProviderSecretResolver for RotatingSecretResolver {
    fn resolve_secret_value(&self, secret_ref: &str) -> DomainResult<String> {
        let mut secrets = self.secrets.lock().expect("secrets");
        let values = secrets
            .get_mut(secret_ref)
            .ok_or_else(|| DomainError::new(format!("secret not found: {secret_ref}")))?;
        values
            .pop_front()
            .ok_or_else(|| DomainError::new(format!("secret exhausted: {secret_ref}")))
    }
}

#[derive(Debug)]
struct AccountProviderAdapterResolver;

impl ProviderAdapterRouteResolver for AccountProviderAdapterResolver {
    fn resolve_adapter_target(&self, invocation: &Invocation) -> Option<InvocationAdapterTarget> {
        let account = invocation.account.as_ref()?;
        Some(InvocationAdapterTarget {
            supplier_code: account.supplier_code.clone(),
            endpoint_key: format!("{}.text2video", account.supplier_code),
            base_url: format!("https://adapter.example/{}", account.supplier_code),
            path_template: "/providers/{supplier_code}{standard_path}".to_owned(),
            standard_path: "/v1/videos/text2video".to_owned(),
            gateway_token: Some(format!("adapter-token-{}", account.supplier_code)),
            shape: InvocationShape::Json,
            adapter_invocation_shape: AdapterInvocationShape::SyncJson,
        })
    }
}

#[derive(Debug)]
struct FallbackStreamingAdapterResolver;

impl ProviderAdapterRouteResolver for FallbackStreamingAdapterResolver {
    fn resolve_adapter_target(&self, invocation: &Invocation) -> Option<InvocationAdapterTarget> {
        let account = invocation.account.as_ref()?;
        (account.supplier_code == "fallback").then(|| InvocationAdapterTarget {
            supplier_code: account.supplier_code.clone(),
            endpoint_key: "fallback.stream".to_owned(),
            base_url: "https://adapter.example".to_owned(),
            path_template: "/providers/{supplier_code}{standard_path}".to_owned(),
            standard_path: "/v1/stream".to_owned(),
            gateway_token: Some("adapter-token-fallback".to_owned()),
            shape: InvocationShape::SseStream,
            adapter_invocation_shape: AdapterInvocationShape::SseStream,
        })
    }
}

impl FakeDispatcher {
    fn new(outcomes: Vec<Result<InvocationDispatchResponse, InvocationDispatchError>>) -> Self {
        Self {
            outcomes: Arc::new(Mutex::new(outcomes)),
            providers: Arc::new(Mutex::new(Vec::new())),
            provider_requests: Arc::new(Mutex::new(Vec::new())),
            mocks: Arc::new(Mutex::new(Vec::new())),
        }
    }

    fn providers(&self) -> Vec<String> {
        self.providers.lock().expect("providers").clone()
    }

    fn provider_requests(&self) -> Vec<Option<InvocationProviderRequest>> {
        self.provider_requests
            .lock()
            .expect("provider requests")
            .clone()
    }

    fn mocks(&self) -> Vec<Option<MockVendorDispatch>> {
        self.mocks.lock().expect("mocks").clone()
    }
}

impl InvocationDispatcher for FakeDispatcher {
    fn dispatch<'a>(
        &'a self,
        invocation: &'a Invocation,
        account: &'a InvocationAccount,
    ) -> InvocationDispatcherFuture<'a> {
        Box::pin(async move {
            let _ = invocation;
            self.providers
                .lock()
                .expect("providers")
                .push(account.supplier_code.clone());
            self.provider_requests
                .lock()
                .expect("provider requests")
                .push(invocation.dispatch.provider_request.clone());
            self.mocks
                .lock()
                .expect("mocks")
                .push(invocation.dispatch.mock.clone());
            let mut outcomes = self.outcomes.lock().expect("outcomes");
            if outcomes.is_empty() {
                return Err(InvocationDispatchError::new(
                    "fake_exhausted",
                    "fake dispatcher has no outcome",
                    None,
                    false,
                ));
            }
            outcomes.remove(0)
        })
    }
}

fn ok(
    status_code: u16,
    body: Value,
) -> Result<InvocationDispatchResponse, InvocationDispatchError> {
    Ok(InvocationDispatchResponse::json(status_code, body))
}

fn dispatch_err(
    code: &str,
    retryable: bool,
) -> Result<InvocationDispatchResponse, InvocationDispatchError> {
    Err(InvocationDispatchError::new(
        code,
        format!("{code} happened"),
        None,
        retryable,
    ))
}

#[tokio::test]
async fn dispatches_direct_http_route() {
    let dispatcher = FakeDispatcher::new(vec![ok(200, json!({"id": "ok"}))]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("openrouter", 3001)],
    );

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(vec!["openrouter"], dispatcher.providers());
    assert_eq!(
        Some(200),
        invocation
            .dispatch
            .response
            .as_ref()
            .map(|response| response.status_code)
    );
    assert_eq!(
        DispatchMode::DirectHttpPassthrough,
        invocation.dispatch.mode
    );
    assert_eq!(1, invocation.routing.attempted_routes.len());
    assert!(invocation.routing.attempted_routes[0].success);
}

#[tokio::test]
async fn dispatches_internal_adapter_route() {
    let dispatcher = FakeDispatcher::new(vec![ok(200, json!({"task_id": "vid_1"}))]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("kling", 4001)],
    );
    invocation.dispatch.mode = DispatchMode::InternalProviderAdapter;
    invocation.dispatch.adapter_target = Some(adapter_target());

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(vec!["kling"], dispatcher.providers());
    assert_eq!(
        DispatchMode::InternalProviderAdapter,
        invocation.dispatch.mode
    );
    assert_eq!(
        Some("vid_1"),
        invocation
            .dispatch
            .response
            .as_ref()
            .and_then(|response| response.body.as_ref())
            .and_then(|body| body.get("task_id"))
            .and_then(Value::as_str)
    );
}

#[tokio::test]
async fn a_mock_enabled_candidate_marks_the_dispatch_for_the_mock_dispatcher() {
    // Mock dispatch is confined to development/test environments (resolved
    // from the process environment at dispatch time); pin it for this test
    // instead of depending on the developer shell exporting it.
    let previous_environment =
        std::env::var("SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT").ok();
    std::env::set_var("SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT", "test");
    let dispatcher = FakeDispatcher::new(vec![ok(200, json!({"mock": true}))]);
    let mut mock_candidate = candidate("openai", 1);
    mock_candidate.mock_enabled = true;
    let mut invocation =
        invocation_with_plan(AiRouteStrategy::PrimaryAccount, vec![mock_candidate]);

    let dispatch_result = DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await;
    match previous_environment {
        Some(value) => std::env::set_var("SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT", value),
        None => std::env::remove_var("SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT"),
    }
    dispatch_result.expect("dispatch");

    let mocks = dispatcher.mocks();
    assert_eq!(1, mocks.len());
    let mock = mocks[0].as_ref().expect("mock marker");
    assert_eq!("openai", mock.supplier_code);
    assert_eq!(1, mock.account_id);
}

#[tokio::test]
async fn a_real_candidate_leaves_the_dispatch_unmarked() {
    let dispatcher = FakeDispatcher::new(vec![ok(200, json!({"real": true}))]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::PrimaryAccount,
        vec![candidate("openai", 1)],
    );

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(vec![None], dispatcher.mocks());
}

#[tokio::test]
async fn synthetic_local_response_does_not_call_dispatcher() {
    let dispatcher = FakeDispatcher::new(vec![ok(200, json!({"unexpected": true}))]);
    let mut invocation =
        invocation_with_plan(AiRouteStrategy::PrimaryAccount, vec![candidate("local", 1)]);
    invocation.dispatch = InvocationDispatch {
        mode: DispatchMode::SyntheticLocalResponse,
        invocation_shape: InvocationShape::Json,
        adapter_target: None,
        resolved_secret: None,
        provider_request: None,
        response: Some(InvocationDispatchResponse::json(
            200,
            json!({"local": true}),
        )),
        mock: None,
    };

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert!(dispatcher.providers().is_empty());
    assert_eq!(
        Some(true),
        invocation
            .dispatch
            .response
            .as_ref()
            .and_then(|response| response.body.as_ref())
            .and_then(|body| body.get("local"))
            .and_then(Value::as_bool)
    );
}

#[tokio::test]
async fn noop_free_response_does_not_call_dispatcher() {
    let dispatcher = FakeDispatcher::new(vec![ok(200, json!({"unexpected": true}))]);
    let mut invocation =
        invocation_with_plan(AiRouteStrategy::PrimaryAccount, vec![candidate("free", 1)]);
    invocation.dispatch.mode = DispatchMode::NoopFree;

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert!(dispatcher.providers().is_empty());
    assert_eq!(
        Some(204),
        invocation.dispatch.response.as_ref().map(|r| r.status_code)
    );
}

#[tokio::test]
async fn non_idempotent_chat_post_fails_over_after_dead_credential() {
    // A revoked upstream key rejects the request before any model work: the
    // sibling account must serve it instead of failing the caller.
    let dispatcher = FakeDispatcher::new(vec![
        ok(401, json!({"error": "invalid api key"})),
        ok(200, json!({"id": "fallback-ok"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );
    invocation.request = InvocationRequest::new(Method::POST, "/v1/chat/completions")
        .with_request_id("req-post-401-failover")
        .with_body(InvocationBody::json(
            json!({"model": "gpt-4o-mini", "messages": []}),
        ));

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(vec!["primary", "fallback"], dispatcher.providers());
    assert_eq!(2, invocation.routing.attempted_routes.len());
    assert!(invocation.routing.attempted_routes[1].success);
    assert_eq!(
        Some("fallback-ok"),
        invocation
            .dispatch
            .response
            .as_ref()
            .and_then(|response| response.body.as_ref())
            .and_then(|body| body.get("id"))
            .and_then(Value::as_str)
    );
}

#[tokio::test]
async fn non_idempotent_chat_post_fails_over_after_rate_limit() {
    // 429 also proves the upstream did no work; the remaining candidates are
    // the whole point of a multi-account pool.
    let dispatcher = FakeDispatcher::new(vec![
        ok(429, json!({"error": "rate limited"})),
        ok(200, json!({"id": "fallback-ok"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );
    invocation.request = InvocationRequest::new(Method::POST, "/v1/chat/completions")
        .with_request_id("req-post-429-failover")
        .with_body(InvocationBody::json(
            json!({"model": "gpt-4o-mini", "messages": []}),
        ));

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(vec!["primary", "fallback"], dispatcher.providers());
    assert_eq!(2, invocation.routing.attempted_routes.len());
}

#[tokio::test]
async fn non_idempotent_chat_post_does_not_replay_after_server_error() {
    // A 5xx may have been produced after the provider already executed the
    // request. Replaying it on another account could double the upstream
    // charge, so the replay-unsafe contract keeps the single attempt.
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "fallback-must-not-run"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );
    invocation.request = InvocationRequest::new(Method::POST, "/v1/chat/completions")
        .with_request_id("req-post-503-no-replay")
        .with_body(InvocationBody::json(
            json!({"model": "gpt-4o-mini", "messages": []}),
        ));

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("provider status remains the final response");

    assert_eq!(vec!["primary"], dispatcher.providers());
    assert_eq!(1, invocation.routing.attempted_routes.len());
    assert_eq!(
        Some(503),
        invocation
            .dispatch
            .response
            .as_ref()
            .map(|response| response.status_code)
    );
}

#[derive(Debug, Default)]
struct HangingDispatcher {
    calls: AtomicUsize,
}

impl InvocationDispatcher for HangingDispatcher {
    fn dispatch<'a>(
        &'a self,
        _invocation: &'a Invocation,
        _account: &'a InvocationAccount,
    ) -> InvocationDispatcherFuture<'a> {
        self.calls.fetch_add(1, Ordering::SeqCst);
        Box::pin(async move {
            std::future::pending::<()>().await;
            unreachable!("a hanging dispatcher never resolves")
        })
    }
}

/// A request-level deadline abort must still be recorded as an observed account
/// failure: otherwise a hanging account never reaches the circuit breaker.
#[tokio::test(start_paused = true)]
async fn request_deadline_records_a_failed_attempt_for_the_hanging_account() {
    let dispatcher = Arc::new(HangingDispatcher::default());
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001)],
    );
    invocation.request = InvocationRequest::new(Method::POST, "/v1/chat/completions")
        .with_request_id("req-dispatch-deadline")
        .with_body(InvocationBody::json(
            json!({"model": "gpt-4o-mini", "messages": []}),
        ));

    let error = DispatchExecutor::new(dispatcher.clone())
        .before(&mut invocation)
        .await
        .expect_err("the request deadline must abort the dispatch");

    assert!(
        error.message.contains("total deadline"),
        "unexpected error: {}",
        error.message
    );
    assert_eq!(1, dispatcher.calls.load(Ordering::SeqCst));
    assert_eq!(1, invocation.routing.attempted_routes.len());
    let attempt = &invocation.routing.attempted_routes[0];
    assert!(!attempt.success);
    assert_eq!(
        Some("request_deadline_exceeded"),
        attempt.error_code.as_deref()
    );
}

#[tokio::test]
async fn retries_failover_candidate_after_retryable_status() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "fallback-ok"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );
    invocation.request.method = Method::GET;

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(vec!["primary", "fallback"], dispatcher.providers());
    assert_eq!(2, invocation.routing.attempted_routes.len());
    assert!(!invocation.routing.attempted_routes[0].success);
    assert!(invocation.routing.attempted_routes[0].retryable);
    assert!(invocation.routing.attempted_routes[1].success);
    assert_eq!(
        Some("fallback-ok"),
        invocation
            .dispatch
            .response
            .as_ref()
            .and_then(|response| response.body.as_ref())
            .and_then(|body| body.get("id"))
            .and_then(Value::as_str)
    );
}

#[tokio::test]
async fn failover_rejects_billable_streaming_adapter_before_second_dispatch() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "fallback-must-not-run"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );
    invocation.resource.surface =
        sdkwork_cloudrouter_router_service::application::InvocationSurface::ProviderNative;
    invocation.request.method = Method::GET;

    let error = DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .with_adapter_resolver(Arc::new(FallbackStreamingAdapterResolver))
        .before(&mut invocation)
        .await
        .expect_err("billable fallback adapter stream must fail before dispatch");

    assert_eq!(InvocationErrorKind::Usage, error.kind);
    assert!(error.message.contains("terminal usage envelope"));
    assert_eq!(vec!["primary"], dispatcher.providers());
    assert_eq!(1, invocation.routing.attempted_routes.len());
    assert!(invocation.dispatch.adapter_target.is_none());
}

#[tokio::test]
async fn returns_non_retryable_provider_status_as_final_response() {
    let dispatcher = FakeDispatcher::new(vec![ok(
        400,
        json!({"error": {"message": "bad provider request"}}),
    )]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(vec!["primary"], dispatcher.providers());
    assert_eq!(1, invocation.routing.attempted_routes.len());
    assert!(!invocation.routing.attempted_routes[0].success);
    assert!(!invocation.routing.attempted_routes[0].retryable);
    assert_eq!(
        Some(400),
        invocation
            .dispatch
            .response
            .as_ref()
            .map(|response| response.status_code)
    );
    assert_eq!(
        Some("bad provider request"),
        invocation
            .dispatch
            .response
            .as_ref()
            .and_then(|response| response.body.as_ref())
            .and_then(|body| body.pointer("/error/message"))
            .and_then(Value::as_str)
    );
}

#[tokio::test]
async fn returns_last_retryable_provider_status_when_failover_is_exhausted() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": {"message": "primary unavailable"}})),
        ok(503, json!({"error": {"message": "fallback unavailable"}})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );
    invocation.request.method = Method::GET;

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(vec!["primary", "fallback"], dispatcher.providers());
    assert_eq!(2, invocation.routing.attempted_routes.len());
    assert_eq!(
        Some(503),
        invocation
            .dispatch
            .response
            .as_ref()
            .map(|response| response.status_code)
    );
    assert_eq!(
        Some("fallback unavailable"),
        invocation
            .dispatch
            .response
            .as_ref()
            .and_then(|response| response.body.as_ref())
            .and_then(|body| body.pointer("/error/message"))
            .and_then(Value::as_str)
    );
}

#[tokio::test]
async fn failover_rebuilds_provider_request_for_selected_candidate() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "fallback-ok"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );
    invocation.request.method = Method::GET;

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    let provider_requests = dispatcher.provider_requests();
    assert_eq!(2, provider_requests.len());
    assert_eq!(
        Some("https://provider.example/primary/v1/chat/completions"),
        provider_requests[0]
            .as_ref()
            .and_then(|request| request.url.as_deref())
    );
    assert_eq!(
        Some("https://provider.example/fallback/v1/chat/completions"),
        provider_requests[1]
            .as_ref()
            .and_then(|request| request.url.as_deref())
    );
}

#[tokio::test]
async fn failover_updates_invocation_resource_for_selected_candidate() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "fallback-ok"})),
    ]);
    let mut fallback = candidate("fallback", 3002);
    fallback.catalog_key = Some("openai/fallback-model".to_owned());
    fallback.provider_model = Some("fallback-provider-model".to_owned());
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), fallback],
    );
    invocation.request.method = Method::GET;

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(
        Some("openai/fallback-model"),
        invocation.resource.requested_model_catalog_key.as_deref()
    );
    assert_eq!(
        Some("fallback-provider-model"),
        invocation.resource.provider_native_model.as_deref()
    );
}

#[tokio::test]
async fn failover_rewrites_query_model_for_selected_candidate() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "fallback-ok"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );
    invocation.request = InvocationRequest::new(Method::GET, "/v1/models")
        .with_request_id("req-dispatch-query")
        .with_query("model=gpt-4o-mini&page_size=10");

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    let provider_requests = dispatcher.provider_requests();
    assert_eq!(2, provider_requests.len());
    assert_eq!(
        Some("model=primary-model&page_size=10"),
        provider_requests[0]
            .as_ref()
            .and_then(|request| request.query.as_deref())
    );
    assert_eq!(
        Some("model=fallback-model&page_size=10"),
        provider_requests[1]
            .as_ref()
            .and_then(|request| request.query.as_deref())
    );
    assert_eq!(
        Some("https://provider.example/fallback/v1/models?model=fallback-model&page_size=10"),
        provider_requests[1]
            .as_ref()
            .and_then(|request| request.url.as_deref())
    );
}

#[tokio::test]
async fn non_idempotent_adapter_post_does_not_failover_after_retryable_status() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "fallback-ok"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );
    invocation.dispatch.mode = DispatchMode::InternalProviderAdapter;
    invocation.dispatch.adapter_target = Some(adapter_target());
    invocation.request = InvocationRequest::new(Method::POST, "/v1/videos/text2video")
        .with_request_id("req-dispatch-adapter")
        .with_body(InvocationBody::json(json!({"prompt": "make video"})));

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("provider status remains the final response");

    let provider_requests = dispatcher.provider_requests();
    assert_eq!(1, provider_requests.len());
    let Some(InvocationProviderRequest {
        body: InvocationBody::Json(body),
        ..
    }) = provider_requests[0].as_ref()
    else {
        panic!("expected primary adapter json request");
    };
    assert_eq!(
        Some("primary"),
        body.pointer("/provider/providerCode")
            .and_then(Value::as_str)
    );
    assert_eq!(
        Some("primary-model"),
        body.pointer("/provider/providerModel")
            .and_then(Value::as_str)
    );
    assert_eq!(
        Some("https://adapter.example/providers/kling/v1/videos/text2video"),
        provider_requests[0]
            .as_ref()
            .and_then(|request| request.url.as_deref())
    );
    assert_eq!(
        Some("Bearer adapter-token"),
        provider_requests[0]
            .as_ref()
            .and_then(|request| request.headers.get("authorization"))
            .and_then(|value| value.to_str().ok())
    );
    assert_eq!(
        Some("/v1/videos/text2video"),
        body.pointer("/invocation/standardPath")
            .and_then(Value::as_str)
    );
    assert_eq!(1, invocation.routing.attempted_routes.len());
    assert_eq!(
        Some(503),
        invocation
            .dispatch
            .response
            .as_ref()
            .map(|response| response.status_code)
    );
}

#[tokio::test]
async fn internal_provider_adapter_does_not_failover_for_safe_get() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "fallback-ok"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );
    invocation.dispatch.mode = DispatchMode::InternalProviderAdapter;
    invocation.dispatch.adapter_target = Some(adapter_target());
    invocation.resource.surface =
        sdkwork_cloudrouter_router_service::application::InvocationSurface::ProviderNative;
    invocation.request = InvocationRequest::new(Method::GET, "/v1/videos/text2video")
        .with_request_id("req-dispatch-adapter-refresh");

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .with_adapter_resolver(Arc::new(AccountProviderAdapterResolver))
        .before(&mut invocation)
        .await
        .expect("provider status remains the final response");

    let provider_requests = dispatcher.provider_requests();
    assert_eq!(vec!["primary"], dispatcher.providers());
    assert_eq!(1, provider_requests.len());
    assert_eq!(
        Some("https://adapter.example/primary/providers/primary/v1/videos/text2video"),
        provider_requests[0]
            .as_ref()
            .and_then(|request| request.url.as_deref())
    );
    assert_eq!(
        Some("Bearer adapter-token-primary"),
        provider_requests[0]
            .as_ref()
            .and_then(|request| request.headers.get("authorization"))
            .and_then(|value| value.to_str().ok())
    );
    let Some(InvocationProviderRequest {
        body: InvocationBody::Json(body),
        ..
    }) = provider_requests[0].as_ref()
    else {
        panic!("expected primary adapter json request");
    };
    assert_eq!(
        Some("primary"),
        body.pointer("/provider/providerCode")
            .and_then(Value::as_str)
    );
    assert_eq!(
        Some("primary.text2video"),
        body.pointer("/invocation/endpointKey")
            .and_then(Value::as_str)
    );
    assert_eq!(1, invocation.routing.attempted_routes.len());
    assert_eq!(
        Some(503),
        invocation
            .dispatch
            .response
            .as_ref()
            .map(|response| response.status_code)
    );
}

#[tokio::test]
async fn adapter_wrapper_retryable_status_does_not_fail_over_for_safe_get() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(
            200,
            json!({
                "statusCode": 503,
                "body": {"error": {"message": "adapter upstream unavailable"}}
            }),
        ),
        ok(
            200,
            json!({
                "statusCode": 202,
                "body": {"id": "fallback-task"}
            }),
        ),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );
    invocation.dispatch.mode = DispatchMode::InternalProviderAdapter;
    invocation.dispatch.adapter_target = Some(adapter_target());
    invocation.request = InvocationRequest::new(Method::GET, "/v1/videos/text2video")
        .with_request_id("req-adapter-wrapper-failover");

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(vec!["primary"], dispatcher.providers());
    assert_eq!(1, invocation.routing.attempted_routes.len());
    assert_eq!(
        Some(503),
        invocation.routing.attempted_routes[0].status_code
    );
    assert!(!invocation.routing.attempted_routes[0].success);
    assert!(invocation.routing.attempted_routes[0].retryable);
    assert_eq!(
        Some(503),
        invocation
            .dispatch
            .response
            .as_ref()
            .and_then(|response| response.body.as_ref())
            .and_then(|body| body.get("statusCode"))
            .and_then(Value::as_u64)
    );
}

fn adapter_target() -> InvocationAdapterTarget {
    InvocationAdapterTarget {
        supplier_code: "kling".to_owned(),
        endpoint_key: "kling.text2video".to_owned(),
        base_url: "https://adapter.example".to_owned(),
        path_template: "/providers/{supplier_code}{standard_path}".to_owned(),
        standard_path: "/v1/videos/text2video".to_owned(),
        gateway_token: Some("adapter-token".to_owned()),
        shape: InvocationShape::Json,
        adapter_invocation_shape: AdapterInvocationShape::SyncJson,
    }
}

#[test]
fn adapter_target_debug_redacts_gateway_token() {
    let mut dispatch = InvocationDispatch::pending();
    dispatch.mode = DispatchMode::InternalProviderAdapter;
    dispatch.adapter_target = Some(adapter_target());

    let debug = format!("{dispatch:?}");

    assert!(!debug.contains("adapter-token"));
    assert!(debug.contains("<redacted>"));
}

#[tokio::test]
async fn failover_resolves_candidate_secret_and_auth_per_attempt() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "fallback-ok"})),
    ]);
    let secret_resolver = Arc::new(MapSecretResolver {
        secrets: HashMap::from([
            (
                "vault://provider/primary".to_owned(),
                "sk-primary-provider".to_owned(),
            ),
            (
                "vault://provider/fallback".to_owned(),
                "sk-fallback-provider".to_owned(),
            ),
        ]),
    });
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![
            with_secret_ref(candidate("primary", 3001)),
            with_secret_ref(candidate("fallback", 3002)),
        ],
    );
    invocation.request.method = Method::GET;

    DispatchExecutor::with_secret_resolver(Arc::new(dispatcher.clone()), secret_resolver)
        .before(&mut invocation)
        .await
        .expect("dispatch");

    let provider_requests = dispatcher.provider_requests();
    assert_eq!(2, provider_requests.len());
    assert_eq!(
        Some("Bearer sk-primary-provider"),
        provider_requests[0]
            .as_ref()
            .and_then(|request| request.headers.get("authorization"))
            .and_then(|value| value.to_str().ok())
    );
    assert_eq!(
        Some("Bearer sk-fallback-provider"),
        provider_requests[1]
            .as_ref()
            .and_then(|request| request.headers.get("authorization"))
            .and_then(|value| value.to_str().ok())
    );
    assert_eq!(
        Some("vault://provider/fallback"),
        invocation
            .dispatch
            .resolved_secret
            .as_ref()
            .map(|secret| secret.secret_ref.as_str())
    );
}

#[tokio::test]
async fn non_idempotent_post_preparation_failure_can_try_fallback_before_provider_io() {
    let dispatcher = FakeDispatcher::new(vec![ok(200, json!({"id": "fallback-ok"}))]);
    let secret_resolver = Arc::new(MapSecretResolver {
        secrets: HashMap::new(),
    });
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![
            with_secret_ref(candidate("primary", 3001)),
            with_secret_ref(candidate("fallback", 3002)),
        ],
    );

    let error =
        DispatchExecutor::with_secret_resolver(Arc::new(dispatcher.clone()), secret_resolver)
            .before(&mut invocation)
            .await
            .expect_err("all candidate preparation failures must fail closed");

    assert!(dispatcher.providers().is_empty());
    assert_eq!(2, invocation.routing.attempted_routes.len());
    for (candidate_index, attempt) in invocation.routing.attempted_routes.iter().enumerate() {
        assert_eq!(candidate_index, attempt.candidate_index);
        assert!(!attempt.success);
        assert_eq!(
            Some("provider_request_prepare_failed"),
            attempt.error_code.as_deref()
        );
    }
    assert_eq!(InvocationErrorKind::Dispatch, error.kind);
    assert!(error.message.contains("secret not found"));
}

#[tokio::test]
async fn dispatch_executor_preserves_pre_resolved_matching_secret_without_resolver() {
    let dispatcher = FakeDispatcher::new(vec![ok(200, json!({"id": "ok"}))]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![with_secret_ref(candidate("primary", 3001))],
    );
    invocation.dispatch.resolved_secret = Some(ResolvedProviderSecret {
        secret_ref: "vault://provider/primary".to_owned(),
        value: "sk-pre-resolved-primary".to_owned(),
    });

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    let provider_requests = dispatcher.provider_requests();
    assert_eq!(1, provider_requests.len());
    assert_eq!(
        Some("Bearer sk-pre-resolved-primary"),
        provider_requests[0]
            .as_ref()
            .and_then(|request| request.headers.get("authorization"))
            .and_then(|value| value.to_str().ok())
    );
    assert_eq!(
        Some("vault://provider/primary"),
        invocation
            .dispatch
            .resolved_secret
            .as_ref()
            .map(|secret| secret.secret_ref.as_str())
    );
}

#[tokio::test]
async fn retries_same_candidate_before_failover_when_policy_allows() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "same-candidate-ok"})),
        ok(200, json!({"id": "fallback-must-not-run"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![
            with_retry_attempts(candidate("primary", 3001), 2, vec![503]),
            candidate("fallback", 3002),
        ],
    );
    invocation.request.method = Method::GET;

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(vec!["primary", "primary"], dispatcher.providers());
    assert_eq!(2, invocation.routing.attempted_routes.len());
    assert!(!invocation.routing.attempted_routes[0].success);
    assert!(invocation.routing.attempted_routes[0].retryable);
    assert!(invocation.routing.attempted_routes[1].success);
    assert_eq!(0, invocation.routing.attempted_routes[0].candidate_index);
    assert_eq!(0, invocation.routing.attempted_routes[1].candidate_index);
    assert_eq!(
        Some("same-candidate-ok"),
        invocation
            .dispatch
            .response
            .as_ref()
            .and_then(|response| response.body.as_ref())
            .and_then(|body| body.get("id"))
            .and_then(Value::as_str)
    );
}

#[tokio::test]
async fn retries_reuse_the_same_credential_for_the_same_account() {
    // A same-account retry must present the credential already resolved for this
    // invocation: re-resolving per attempt would advance a remote resolver and
    // could present a different key to the same upstream request id.
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "same-candidate-ok"})),
    ]);
    let secret_resolver = Arc::new(RotatingSecretResolver {
        secrets: Mutex::new(HashMap::from([(
            "vault://provider/primary".to_owned(),
            VecDeque::from([
                "sk-primary-attempt-1".to_owned(),
                "sk-primary-attempt-2".to_owned(),
            ]),
        )])),
    });
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![with_retry_attempts(
            with_secret_ref(candidate("primary", 3001)),
            2,
            vec![503],
        )],
    );
    invocation.request.method = Method::GET;

    DispatchExecutor::with_secret_resolver(Arc::new(dispatcher.clone()), secret_resolver)
        .before(&mut invocation)
        .await
        .expect("dispatch");

    let provider_requests = dispatcher.provider_requests();
    assert_eq!(2, provider_requests.len());
    for request in &provider_requests {
        assert_eq!(
            Some("Bearer sk-primary-attempt-1"),
            request
                .as_ref()
                .and_then(|request| request.headers.get("authorization"))
                .and_then(|value| value.to_str().ok())
        );
    }
}

#[tokio::test]
async fn retries_keep_the_same_credential_until_the_provider_rejects_it() {
    // Authentication statuses cannot be declared retryable on an account
    // policy (`with_retry_attempts` rejects them), so rotation is exercised at
    // the cross-candidate level instead: the retry after a 401 resolves the
    // sibling candidate's own credential rather than resending the refused key.
    let dispatcher = FakeDispatcher::new(vec![
        ok(401, json!({"error": "invalid api key"})),
        ok(200, json!({"id": "rotated-ok"})),
    ]);
    let secret_resolver = Arc::new(MapSecretResolver {
        secrets: HashMap::from([
            (
                "vault://provider/primary".to_owned(),
                "sk-primary-dead".to_owned(),
            ),
            (
                "vault://provider/fallback".to_owned(),
                "sk-fallback-live".to_owned(),
            ),
        ]),
    });
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![
            with_secret_ref(candidate("primary", 3001)),
            with_secret_ref(candidate("fallback", 3002)),
        ],
    );
    invocation.request = InvocationRequest::new(Method::POST, "/v1/chat/completions")
        .with_request_id("req-post-401-credential-rotation")
        .with_body(InvocationBody::json(
            json!({"model": "gpt-4o-mini", "messages": []}),
        ));

    DispatchExecutor::with_secret_resolver(Arc::new(dispatcher.clone()), secret_resolver)
        .before(&mut invocation)
        .await
        .expect("dispatch");

    let provider_requests = dispatcher.provider_requests();
    assert_eq!(2, provider_requests.len());
    assert_eq!(
        Some("Bearer sk-primary-dead"),
        provider_requests[0]
            .as_ref()
            .and_then(|request| request.headers.get("authorization"))
            .and_then(|value| value.to_str().ok())
    );
    assert_eq!(
        Some("Bearer sk-fallback-live"),
        provider_requests[1]
            .as_ref()
            .and_then(|request| request.headers.get("authorization"))
            .and_then(|value| value.to_str().ok())
    );
}

#[tokio::test]
async fn failover_runs_after_same_candidate_retries_are_exhausted() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(503, json!({"error": "still unavailable"})),
        ok(200, json!({"id": "fallback-ok"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![
            with_retry_attempts(candidate("primary", 3001), 2, vec![503]),
            candidate("fallback", 3002),
        ],
    );
    invocation.request.method = Method::GET;

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(
        vec!["primary", "primary", "fallback"],
        dispatcher.providers()
    );
    assert_eq!(3, invocation.routing.attempted_routes.len());
    assert_eq!(0, invocation.routing.attempted_routes[0].candidate_index);
    assert_eq!(0, invocation.routing.attempted_routes[1].candidate_index);
    assert_eq!(1, invocation.routing.attempted_routes[2].candidate_index);
    assert!(invocation.routing.attempted_routes[2].success);
}

#[tokio::test]
async fn final_fallback_transport_error_does_not_return_stale_primary_response() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "primary unavailable"})),
        dispatch_err("fallback_transport_failed", false),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![
            with_retry_attempts(candidate("primary", 3001), 1, vec![503]),
            with_retry_attempts(candidate("fallback", 3002), 1, vec![]),
        ],
    );
    invocation.request.method = Method::GET;

    let error = DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect_err("latest fallback transport error must win over stale primary response");

    assert_eq!(vec!["primary", "fallback"], dispatcher.providers());
    assert_eq!(InvocationErrorKind::Dispatch, error.kind);
    assert!(error.message.contains("fallback_transport_failed"));
    assert!(invocation.dispatch.response.is_none());
    assert_eq!(2, invocation.routing.attempted_routes.len());
    assert_eq!(1, invocation.routing.route_plan.unwrap().selected_index);
}

#[tokio::test]
async fn safe_get_retries_same_candidate_after_retryable_dispatch_error() {
    let dispatcher = FakeDispatcher::new(vec![
        dispatch_err("provider_http_timeout", true),
        ok(200, json!({"id": "same-candidate-ok"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![with_retry_attempts(
            candidate("primary", 3001),
            2,
            vec![503],
        )],
    );
    invocation.request.method = Method::GET;

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(vec!["primary", "primary"], dispatcher.providers());
    assert_eq!(2, invocation.routing.attempted_routes.len());
    assert_eq!(
        Some("provider_http_timeout"),
        invocation.routing.attempted_routes[0].error_code.as_deref()
    );
    assert!(invocation.routing.attempted_routes[0].retryable);
    assert!(invocation.routing.attempted_routes[1].success);
}

#[tokio::test]
async fn retryable_post_dispatch_error_is_not_retried_or_failed_over() {
    let dispatcher = FakeDispatcher::new(vec![
        dispatch_err("provider_http_timeout", true),
        ok(200, json!({"id": "duplicate-must-not-run"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::StatelessFailover,
        vec![
            with_retry_attempts(candidate("primary", 3001), 3, vec![503]),
            candidate("fallback", 3002),
        ],
    );
    invocation.request.idempotency_key = Some("local-only-idempotency-key".to_owned());
    invocation.request.headers.insert(
        HeaderName::from_static("idempotency-key"),
        HeaderValue::from_static("client-idempotency-key"),
    );

    let error = DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect_err("unproven provider-side idempotency must block POST replay");

    assert_eq!(vec!["primary"], dispatcher.providers());
    assert_eq!(1, invocation.routing.attempted_routes.len());
    assert!(invocation.routing.attempted_routes[0].retryable);
    assert_eq!(
        Some("client-idempotency-key"),
        dispatcher
            .provider_requests()
            .first()
            .and_then(|request| request.as_ref())
            .and_then(|request| request.headers.get("idempotency-key"))
            .and_then(|value| value.to_str().ok())
    );
    assert_eq!(InvocationErrorKind::Dispatch, error.kind);
    assert!(error.message.contains("provider_http_timeout"));
}

#[tokio::test]
async fn fail_closed_stops_after_first_retryable_failure() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "must-not-run"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::CreateThenSticky,
        vec![candidate("primary", 3001), candidate("fallback", 3002)],
    );

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("dispatch");

    assert_eq!(vec!["primary"], dispatcher.providers());
    assert_eq!(1, invocation.routing.attempted_routes.len());
    assert_eq!(
        Some(503),
        invocation
            .dispatch
            .response
            .as_ref()
            .map(|response| response.status_code)
    );
}

#[tokio::test]
async fn non_idempotent_sticky_create_ignores_explicit_retry_budget_without_key() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "duplicate-must-not-run"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::CreateThenSticky,
        vec![with_retry_attempts(
            candidate("primary", 3001),
            3,
            vec![503],
        )],
    );

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("provider status remains the final response");

    assert_eq!(vec!["primary"], dispatcher.providers());
    assert_eq!(1, invocation.routing.attempted_routes.len());
    assert_eq!(
        Some(503),
        invocation
            .dispatch
            .response
            .as_ref()
            .map(|response| response.status_code)
    );
}

#[tokio::test]
async fn sticky_create_with_unverified_idempotency_key_does_not_replay() {
    let dispatcher = FakeDispatcher::new(vec![
        ok(503, json!({"error": "retry later"})),
        ok(200, json!({"id": "created-on-retry"})),
    ]);
    let mut invocation = invocation_with_plan(
        AiRouteStrategy::CreateThenSticky,
        vec![with_retry_attempts(
            candidate("primary", 3001),
            2,
            vec![503],
        )],
    );
    invocation.request.idempotency_key = Some("create-idempotency-key".to_owned());

    DispatchExecutor::new(Arc::new(dispatcher.clone()))
        .before(&mut invocation)
        .await
        .expect("provider status remains the final response");

    assert_eq!(vec!["primary"], dispatcher.providers());
    assert_eq!(1, invocation.routing.attempted_routes.len());
    assert_eq!(
        Some(503),
        invocation
            .dispatch
            .response
            .as_ref()
            .map(|response| response.status_code)
    );
}
