use axum::http::Method;
use sdkwork_cloudrouter_router_service::application::{
    AccountBillingMode, AuthenticatedApiKeyContext, DispatchMode, Invocation, InvocationAccount,
    InvocationBody, InvocationClassificationRequest, InvocationDispatch, InvocationErrorKind,
    InvocationInterceptor, InvocationRequest, InvocationResourceClassifier,
    OpenAiResourceClassifier, ProviderNativeResourceClassifier, StickyCommitInterceptor,
    StickyMode, StickyResolutionInterceptor, StickyRouting,
};
use sdkwork_cloudrouter_router_service::domain::{BillingMeter, ProviderAuthProfile};
use sdkwork_cloudrouter_router_service::ports::{
    StickyObjectRouteBinding, StickyObjectRouteLookup, StickyObjectRouteUpsert, StickyRouteStore,
    StickyRouteStoreFuture,
};
use serde_json::json;
use std::sync::{Arc, Mutex};

#[derive(Default)]
struct MemoryStickyRouteStore {
    bindings: Mutex<Vec<StickyObjectRouteBinding>>,
    lookups: Mutex<Vec<StickyObjectRouteLookup>>,
    upserts: Mutex<Vec<StickyObjectRouteUpsert>>,
    fail_lookups: bool,
}

impl MemoryStickyRouteStore {
    fn with_binding(binding: StickyObjectRouteBinding) -> Self {
        Self {
            bindings: Mutex::new(vec![binding]),
            lookups: Mutex::new(Vec::new()),
            upserts: Mutex::new(Vec::new()),
            fail_lookups: false,
        }
    }

    fn failing_lookups() -> Self {
        Self {
            fail_lookups: true,
            ..Self::default()
        }
    }
}

impl StickyRouteStore for MemoryStickyRouteStore {
    fn find_binding<'a>(
        &'a self,
        query: StickyObjectRouteLookup,
    ) -> StickyRouteStoreFuture<'a, Option<StickyObjectRouteBinding>> {
        Box::pin(async move {
            self.lookups.lock().expect("lookups").push(query.clone());
            if self.fail_lookups {
                return Err(
                    sdkwork_cloudrouter_router_service::domain::DomainError::new(
                        "sticky store unavailable",
                    ),
                );
            }
            Ok(self
                .bindings
                .lock()
                .expect("bindings")
                .iter()
                .find(|binding| {
                    binding.tenant_id == query.tenant_id
                        && binding.organization_id == query.organization_id
                        && binding.object_type == query.object_type
                        && binding.object_id == query.object_id
                })
                .cloned())
        })
    }

    fn upsert_binding<'a>(
        &'a self,
        command: StickyObjectRouteUpsert,
    ) -> StickyRouteStoreFuture<'a, ()> {
        Box::pin(async move {
            self.upserts.lock().expect("upserts").push(command);
            Ok(())
        })
    }
}

fn test_subject() -> sdkwork_cloudrouter_router_service::application::InvocationSubject {
    sdkwork_cloudrouter_router_service::application::InvocationSubject::from_api_key_context(
        AuthenticatedApiKeyContext {
            tenant_id: 100001,
            organization_id: 0,
            user_id: 30,
            api_key_id: 100,
            api_key_name_snapshot: "Test key".to_owned(),
            group_id: 200,
            group_code: "standard-group".to_owned(),
            pricing_plan_code: "standard".to_owned(),
        },
    )
}

fn classified_invocation(method: Method, path: &str, body: InvocationBody) -> Invocation {
    let classification = OpenAiResourceClassifier
        .classify(&InvocationClassificationRequest::new(method.clone(), path))
        .expect("classification");
    let (resource, billing, routing) = classification.into_parts();
    let mut invocation = Invocation::new(
        InvocationRequest::new(method, path)
            .with_request_id("req-sticky")
            .with_body(body),
        test_subject(),
        resource,
        billing,
    );
    invocation.routing = routing;
    invocation
}

fn sticky_binding(object_type: &str, object_id: &str) -> StickyObjectRouteBinding {
    StickyObjectRouteBinding {
        tenant_id: 100001,
        organization_id: 0,
        object_type: object_type.to_owned(),
        object_id: object_id.to_owned(),
        parent_object_type: None,
        parent_object_id: None,
        supplier_code: "openai".to_owned(),
        account_id: 300,
        account_group_id: Some(200),
        vendor_code: Some("openai".to_owned()),
        api_code: Some("openai.files".to_owned()),
        catalog_key: Some("openai/gpt-4o-mini".to_owned()),
        provider_model: Some("gpt-4o-mini".to_owned()),
        region_code: Some("global".to_owned()),
        sticky_scope: Some("object".to_owned()),
    }
}

fn routed_account() -> InvocationAccount {
    InvocationAccount {
        supplier_code: "openai".to_owned(),
        account_id: 300,
        region_code: "global".to_owned(),
        credential_id: Some(400),
        credential_rotation: Some("primary".to_owned()),
        base_url: Some("https://api.openai.example".to_owned()),
        secret_ref: Some("secret://openai/default".to_owned()),
        auth_profile: ProviderAuthProfile::default(),
        timeout_ms: Some(30_000),
        retry_policy: None,
        provider_model: Some("gpt-4o-mini".to_owned()),
        billing_mode: AccountBillingMode::Prepay,
        account_group_id: None,
        account_group_code: None,
        pricing_plan_code: None,
    }
}

#[tokio::test]
async fn create_then_sticky_prepares_without_store_lookup() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = classified_invocation(Method::POST, "/v1/files", InvocationBody::Empty);

    StickyResolutionInterceptor::new(store.clone())
        .before(&mut invocation)
        .await
        .expect("sticky resolution");

    assert!(invocation.routing.sticky_route.is_none());
    assert!(store.lookups.lock().expect("lookups").is_empty());
}

#[tokio::test]
async fn lookup_sticky_hit_binds_route_constraint() {
    let store = Arc::new(MemoryStickyRouteStore::with_binding(sticky_binding(
        "file", "file_123",
    )));
    let mut invocation = classified_invocation(
        Method::GET,
        "/v1/files/file_123/content",
        InvocationBody::Empty,
    );

    StickyResolutionInterceptor::new(store)
        .before(&mut invocation)
        .await
        .expect("sticky resolution");

    let sticky_route = invocation.routing.sticky_route.expect("sticky route");
    assert_eq!("openai", sticky_route.supplier_code);
    assert_eq!(300, sticky_route.account_id);
    assert_eq!(Some(200), sticky_route.account_group_id);
    assert_eq!(
        Some("openai/gpt-4o-mini"),
        sticky_route.catalog_key.as_deref()
    );
    assert_eq!(Some("gpt-4o-mini"), sticky_route.provider_model.as_deref());
    assert_eq!(Some("global"), sticky_route.region_code.as_deref());
    assert_eq!(
        Some("openai/gpt-4o-mini"),
        invocation.resource.requested_model_catalog_key.as_deref()
    );
}

#[tokio::test]
async fn lookup_sticky_miss_fails_closed() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = classified_invocation(
        Method::GET,
        "/v1/files/file_404/content",
        InvocationBody::Empty,
    );

    let error = StickyResolutionInterceptor::new(store)
        .before(&mut invocation)
        .await
        .expect_err("sticky miss");

    assert_eq!(InvocationErrorKind::Routing, error.kind);
    assert!(
        error.message.contains("sticky route binding not found"),
        "actual error: {}",
        error.message
    );
}

#[tokio::test]
async fn parent_sticky_hit_uses_parent_object_id() {
    let store = Arc::new(MemoryStickyRouteStore::with_binding(sticky_binding(
        "thread",
        "thread_123",
    )));
    let mut invocation = classified_invocation(
        Method::POST,
        "/v1/threads/thread_123/runs",
        InvocationBody::json(json!({"model": "gpt-4o-mini"})),
    );

    StickyResolutionInterceptor::new(store.clone())
        .before(&mut invocation)
        .await
        .expect("sticky resolution");

    let lookup = store
        .lookups
        .lock()
        .expect("lookups")
        .first()
        .cloned()
        .expect("lookup");
    assert_eq!("thread", lookup.object_type);
    assert_eq!("thread_123", lookup.object_id);
    assert_eq!(
        Some(300),
        invocation
            .routing
            .sticky_route
            .map(|route| route.account_id)
    );
}

#[tokio::test]
async fn commit_records_only_successful_sticky_response() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut success = classified_invocation(Method::POST, "/v1/files", InvocationBody::Empty);
    success.account = Some(routed_account());
    success.dispatch = InvocationDispatch::json_response(
        200,
        json!({
            "id": "file_123",
            "object": "file"
        }),
    );

    StickyCommitInterceptor::new(store.clone())
        .after(&mut success)
        .await
        .expect("sticky commit");

    let upsert = store
        .upserts
        .lock()
        .expect("upserts")
        .first()
        .cloned()
        .expect("upsert");
    assert_eq!("file", upsert.object_type);
    assert_eq!("file_123", upsert.object_id);
    assert_eq!("openai", upsert.supplier_code);
    assert_eq!(300, upsert.account_id);
    assert_eq!(
        Some("openai/management/files"),
        upsert.catalog_key.as_deref()
    );
    assert_eq!(
        Some(BillingMeter::ApiRequest.code().to_owned()),
        upsert.meter_code
    );

    let mut failed = classified_invocation(Method::POST, "/v1/files", InvocationBody::Empty);
    failed.account = Some(routed_account());
    failed.dispatch = InvocationDispatch::json_response(
        500,
        json!({
            "error": {"message": "upstream failed"}
        }),
    );

    StickyCommitInterceptor::new(store.clone())
        .after(&mut failed)
        .await
        .expect("failed provider response should not commit sticky route");

    assert_eq!(1, store.upserts.lock().expect("upserts").len());
}

#[tokio::test]
async fn commit_reads_internal_adapter_wrapper_body_for_sticky_response() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = classified_invocation(Method::POST, "/v1/files", InvocationBody::Empty);
    invocation.account = Some(routed_account());
    invocation.dispatch = InvocationDispatch::json_response(
        200,
        json!({
            "statusCode": 202,
            "body": {
                "id": "file_adapter_123",
                "object": "file"
            }
        }),
    );
    invocation.dispatch.mode = DispatchMode::InternalProviderAdapter;

    StickyCommitInterceptor::new(store.clone())
        .after(&mut invocation)
        .await
        .expect("sticky commit");

    let upsert = store
        .upserts
        .lock()
        .expect("upserts")
        .first()
        .cloned()
        .expect("upsert");
    assert_eq!("file_adapter_123", upsert.object_id);
    assert_eq!("openai", upsert.supplier_code);
}

#[tokio::test]
async fn commit_skips_internal_adapter_wrapper_error_status() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = classified_invocation(Method::POST, "/v1/files", InvocationBody::Empty);
    invocation.account = Some(routed_account());
    invocation.dispatch = InvocationDispatch::json_response(
        200,
        json!({
            "statusCode": 500,
            "body": {
                "id": "file_must_not_commit",
                "object": "file"
            }
        }),
    );
    invocation.dispatch.mode = DispatchMode::InternalProviderAdapter;

    StickyCommitInterceptor::new(store.clone())
        .after(&mut invocation)
        .await
        .expect("sticky commit");

    assert!(store.upserts.lock().expect("upserts").is_empty());
}

fn session_sticky_invocation() -> Invocation {
    let mut invocation = classified_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({"model": "gpt-4o-mini", "messages": []})),
    );
    invocation.routing.sticky = Some(StickyRouting::session("session", "sess-1"));
    invocation
}

#[tokio::test]
async fn session_sticky_hit_binds_route_constraint() {
    let mut binding = sticky_binding("session", "sess-1");
    binding.sticky_scope = Some("session".to_owned());
    binding.api_code = Some("openai.chat_completions".to_owned());
    let store = Arc::new(MemoryStickyRouteStore::with_binding(binding));
    let mut invocation = session_sticky_invocation();

    StickyResolutionInterceptor::new(store.clone())
        .before(&mut invocation)
        .await
        .expect("sticky resolution");

    let lookup = store
        .lookups
        .lock()
        .expect("lookups")
        .first()
        .cloned()
        .expect("lookup");
    assert_eq!("session", lookup.object_type);
    assert_eq!("sess-1", lookup.object_id);

    let sticky_route = invocation.routing.sticky_route.expect("sticky route");
    assert_eq!("openai", sticky_route.supplier_code);
    assert_eq!(300, sticky_route.account_id);
    assert_eq!(Some(200), sticky_route.account_group_id);
    assert_eq!(
        Some("openai/gpt-4o-mini"),
        sticky_route.catalog_key.as_deref()
    );
    assert_eq!(
        Some("openai/gpt-4o-mini"),
        invocation.resource.requested_model_catalog_key.as_deref()
    );
}

#[tokio::test]
async fn session_sticky_miss_falls_back_to_regular_routing() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = session_sticky_invocation();

    StickyResolutionInterceptor::new(store)
        .before(&mut invocation)
        .await
        .expect("session sticky miss must be soft");

    assert!(
        invocation.routing.sticky.is_none(),
        "missed session sticky must fall back to regular routing"
    );
    assert!(invocation.routing.sticky_route.is_none());
}

#[tokio::test]
async fn session_sticky_without_session_id_is_skipped() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = classified_invocation(
        Method::POST,
        "/v1/chat/completions",
        InvocationBody::json(json!({"model": "gpt-4o-mini"})),
    );
    invocation.routing.sticky = Some(StickyRouting {
        mode: StickyMode::SessionSticky,
        object_type: "session".to_owned(),
        object_id: None,
        parent_object_type: None,
        parent_object_id: None,
        scope: sdkwork_cloudrouter_router_service::application::StickyScope::Session,
    });

    StickyResolutionInterceptor::new(store)
        .before(&mut invocation)
        .await
        .expect("sticky resolution");

    assert!(invocation.routing.sticky.is_none());
    assert!(invocation.routing.sticky_route.is_none());
}

#[tokio::test]
async fn openai_video_creates_commit_the_shared_video_binding() {
    // Both OpenAI video creation doors answer a `{ id, object: "video" }`
    // object that is read back through `GET /v1/videos/{id}`; each must write
    // the shared `video` binding so the follow-up read pins the same account.
    for path in ["/v1/videos", "/v1/videos/generations"] {
        let store = Arc::new(MemoryStickyRouteStore::default());
        let mut invocation = classified_invocation(
            Method::POST,
            path,
            InvocationBody::json(json!({"model": "sora-2", "prompt": "a paper plane"})),
        );
        let mut account = routed_account();
        account.supplier_code = "openai".to_owned();
        account.account_id = 901;
        invocation.account = Some(account);
        invocation.dispatch = InvocationDispatch::json_response(
            200,
            json!({"id": "video_123", "object": "video", "status": "queued"}),
        );

        StickyCommitInterceptor::new(store.clone())
            .after(&mut invocation)
            .await
            .expect("video sticky commit");

        let upserts = store.upserts.lock().expect("upserts").clone();
        assert_eq!(1, upserts.len(), "{path}");
        assert_eq!("video", upserts[0].object_type, "{path}");
        assert_eq!("video_123", upserts[0].object_id, "{path}");
        assert_eq!("openai", upserts[0].supplier_code, "{path}");
        assert_eq!(901, upserts[0].account_id, "{path}");
    }
}

#[tokio::test]
async fn session_commit_keys_binding_by_session_id() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = session_sticky_invocation();
    invocation.account = Some(routed_account());
    // 响应 id 与会话 id 不同：会话 sticky 必须以会话 id 为绑定键。
    invocation.dispatch = InvocationDispatch::json_response(
        200,
        json!({
            "id": "chatcmpl-resp-1",
            "object": "chat.completion"
        }),
    );

    StickyCommitInterceptor::new(store.clone())
        .after(&mut invocation)
        .await
        .expect("sticky commit");

    let upsert = store
        .upserts
        .lock()
        .expect("upserts")
        .first()
        .cloned()
        .expect("upsert");
    assert_eq!("session", upsert.object_type);
    assert_eq!("sess-1", upsert.object_id);
    assert_eq!("session", upsert.sticky_scope);
    assert_eq!("openai", upsert.supplier_code);
    assert_eq!(300, upsert.account_id);
    assert_eq!("openai.chat_completions", upsert.api_code);
}

#[tokio::test]
async fn session_commit_skips_failed_response() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = session_sticky_invocation();
    invocation.account = Some(routed_account());
    invocation.dispatch =
        InvocationDispatch::json_response(500, json!({"error": {"message": "upstream failed"}}));

    StickyCommitInterceptor::new(store.clone())
        .after(&mut invocation)
        .await
        .expect("sticky commit");

    assert!(store.upserts.lock().expect("upserts").is_empty());
}

#[tokio::test]
async fn session_commit_works_for_streaming_response_without_json_body() {
    // 流式（SSE）响应没有 JSON body/body_bytes：会话绑定不依赖响应体，
    // 必须仍然提交，否则流式会话永远无法建立亲和绑定。
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = session_sticky_invocation();
    invocation.account = Some(routed_account());
    invocation.dispatch = InvocationDispatch {
        mode: DispatchMode::DirectHttpPassthrough,
        invocation_shape:
            sdkwork_cloudrouter_router_service::application::InvocationShape::SseStream,
        adapter_target: None,
        resolved_secret: None,
        provider_request: None,
        response: Some(
            sdkwork_cloudrouter_router_service::application::InvocationDispatchResponse::streaming(
                200,
                Some("text/event-stream".to_owned()),
                axum::body::Body::empty(),
            ),
        ),
        mock: None,
    };

    StickyCommitInterceptor::new(store.clone())
        .after(&mut invocation)
        .await
        .expect("sticky commit");

    let upsert = store
        .upserts
        .lock()
        .expect("upserts")
        .first()
        .cloned()
        .expect("upsert");
    assert_eq!("session", upsert.object_type);
    assert_eq!("sess-1", upsert.object_id);
    assert_eq!("session", upsert.sticky_scope);
}

#[tokio::test]
async fn interrupted_stream_does_not_commit_a_sticky_binding() {
    // A stream that reaches its 200 headers but ends mid-answer (cancel,
    // deadline, upstream failure) keeps `dispatch.response` at 200. Committing
    // its binding would pin every later request in the session to the account
    // that just failed.
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = session_sticky_invocation();
    invocation.account = Some(routed_account());
    invocation.dispatch = InvocationDispatch {
        mode: DispatchMode::DirectHttpPassthrough,
        invocation_shape:
            sdkwork_cloudrouter_router_service::application::InvocationShape::SseStream,
        adapter_target: None,
        resolved_secret: None,
        provider_request: None,
        response: Some(
            sdkwork_cloudrouter_router_service::application::InvocationDispatchResponse::streaming(
                200,
                Some("text/event-stream".to_owned()),
                axum::body::Body::empty(),
            ),
        ),
        mock: None,
    };
    invocation.telemetry.stream_interrupted = true;

    StickyCommitInterceptor::new(store.clone())
        .after(&mut invocation)
        .await
        .expect("sticky commit");

    assert!(
        store.upserts.lock().expect("upserts").is_empty(),
        "an interrupted stream must not be committed as a sticky binding"
    );
}

#[tokio::test]
async fn session_sticky_store_failure_falls_back_to_regular_routing() {
    // 与资源型 sticky 不同，会话亲和查找故障不应拖垮请求。
    let store = Arc::new(MemoryStickyRouteStore::failing_lookups());
    let mut invocation = session_sticky_invocation();

    StickyResolutionInterceptor::new(store)
        .before(&mut invocation)
        .await
        .expect("store failure must degrade to regular routing");

    assert!(invocation.routing.sticky.is_none());
    assert!(invocation.routing.sticky_route.is_none());
}

#[tokio::test]
async fn object_sticky_store_failure_still_fails_closed() {
    let store = Arc::new(MemoryStickyRouteStore::failing_lookups());
    let mut invocation = classified_invocation(
        Method::GET,
        "/v1/files/file_123/content",
        InvocationBody::Empty,
    );

    let error = StickyResolutionInterceptor::new(store)
        .before(&mut invocation)
        .await
        .expect_err("object sticky store failure keeps fail-closed semantics");

    assert_eq!(InvocationErrorKind::Routing, error.kind);
    assert!(error
        .message
        .contains("failed to resolve sticky route binding"));
}

fn provider_native_invocation(
    method: Method,
    vendor: &str,
    path: &str,
    body: InvocationBody,
) -> Invocation {
    let classification = ProviderNativeResourceClassifier
        .classify(
            &InvocationClassificationRequest::new(method.clone(), path).with_supplier_code(vendor),
        )
        .expect("provider native classification");
    let (resource, billing, routing) = classification.into_parts();
    let mut invocation = Invocation::new(
        InvocationRequest::new(method, path)
            .with_request_id("req-sticky-task")
            .with_body(body),
        test_subject(),
        resource,
        billing,
    );
    invocation.routing = routing;
    invocation
}

fn task_binding(object_type: &str, object_id: &str, api_code: &str) -> StickyObjectRouteBinding {
    let mut binding = sticky_binding(object_type, object_id);
    binding.supplier_code = "kling".to_owned();
    binding.account_id = 901;
    binding.api_code = Some(api_code.to_owned());
    binding.catalog_key = None;
    binding.provider_model = None;
    binding
}

/// A vendor-native task poll must reach the account that created the task.
/// The poll path carries only the task id, while the create stored its binding
/// under the typed object type; the poll resolves the shared `task` alias.
#[tokio::test]
async fn provider_native_task_poll_looks_up_the_shared_task_binding() {
    let store = Arc::new(MemoryStickyRouteStore::with_binding(task_binding(
        "task",
        "kling_task_1",
        "kling.task_query",
    )));
    let mut invocation = provider_native_invocation(
        Method::GET,
        "kling",
        "/v1/tasks/kling_task_1",
        InvocationBody::Empty,
    );

    StickyResolutionInterceptor::new(store.clone())
        .before(&mut invocation)
        .await
        .expect("sticky resolution");

    let lookup = store
        .lookups
        .lock()
        .expect("lookups")
        .first()
        .cloned()
        .expect("lookup");
    assert_eq!("task", lookup.object_type);
    assert_eq!("kling_task_1", lookup.object_id);
    assert_eq!(
        Some(901),
        invocation
            .routing
            .sticky_route
            .as_ref()
            .map(|route| route.account_id)
    );
}

/// Vidu's shared creation read carries the task id before `/creations`, and a
/// Gemini operation poll carries the full relative operation name.
#[tokio::test]
async fn provider_native_task_poll_extracts_vendor_specific_task_ids() {
    for (vendor, path, object_id, api_code) in [
        (
            "vidu",
            "/ent/v2/tasks/vidu_task_7/creations",
            "vidu_task_7",
            "vidu.video_task_query",
        ),
        (
            "google",
            "/v1beta/models/veo-3.0-generate-preview/operations/op_1",
            "models/veo-3.0-generate-preview/operations/op_1",
            "gemini.video_task_query",
        ),
    ] {
        let store = Arc::new(MemoryStickyRouteStore::with_binding(task_binding(
            "task", object_id, api_code,
        )));
        let mut invocation =
            provider_native_invocation(Method::GET, vendor, path, InvocationBody::Empty);

        StickyResolutionInterceptor::new(store.clone())
            .before(&mut invocation)
            .await
            .expect("sticky resolution");

        let lookup = store
            .lookups
            .lock()
            .expect("lookups")
            .first()
            .cloned()
            .expect("lookup");
        assert_eq!("task", lookup.object_type, "{path}");
        assert_eq!(object_id, lookup.object_id, "{path}");
        assert_eq!(
            Some(901),
            invocation
                .routing
                .sticky_route
                .as_ref()
                .map(|route| route.account_id),
            "{path}"
        );
    }
}

/// Tasks created before bindings existed (or by a surface that does not pin)
/// must stay pollable: a missing `task` binding degrades to regular account
/// routing instead of failing the poll.
#[tokio::test]
async fn task_poll_without_a_binding_falls_back_to_regular_account_routing() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = provider_native_invocation(
        Method::GET,
        "kling",
        "/v1/tasks/kling_legacy_task",
        InvocationBody::Empty,
    );

    StickyResolutionInterceptor::new(store.clone())
        .before(&mut invocation)
        .await
        .expect("a missing task binding must not fail the poll");

    assert!(invocation.routing.sticky.is_none());
    assert!(invocation.routing.sticky_route.is_none());
    let lookup = store
        .lookups
        .lock()
        .expect("lookups")
        .first()
        .cloned()
        .expect("the poll still asks for the binding first");
    assert_eq!("task", lookup.object_type);
    assert_eq!("kling_legacy_task", lookup.object_id);
}

/// A media task create stores both its typed binding (for object-type aware
/// consumers) and the shared `task` alias the poll routes resolve.
#[tokio::test]
async fn media_task_commit_records_the_typed_binding_and_the_shared_task_alias() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = provider_native_invocation(
        Method::POST,
        "kling",
        "/v1/videos/text2video",
        InvocationBody::json(json!({"model": "kling-v3"})),
    );
    let mut account = routed_account();
    account.supplier_code = "kling".to_owned();
    account.account_id = 901;
    invocation.account = Some(account);
    invocation.dispatch = InvocationDispatch::json_response(
        200,
        json!({
            "code": 0,
            "message": "ok",
            "request_id": "kling_request_trace_1",
            "data": { "task_id": "kling_task_1", "task_status": "submitted" }
        }),
    );

    StickyCommitInterceptor::new(store.clone())
        .after(&mut invocation)
        .await
        .expect("sticky commit");

    let upserts = store.upserts.lock().expect("upserts").clone();
    assert_eq!(2, upserts.len(), "typed binding plus shared task alias");
    assert_eq!("video_task", upserts[0].object_type);
    assert_eq!("kling_task_1", upserts[0].object_id);
    assert_eq!("task", upserts[1].object_type);
    assert_eq!("kling_task_1", upserts[1].object_id);
    assert_eq!(901, upserts[1].account_id);
    assert_eq!("kling.text_to_video", upserts[1].api_code);
}

/// Each async vendor returns its task id in a different shape; every shape must
/// record a binding under the same id the vendor's poll path addresses.
#[tokio::test]
async fn media_task_commit_reads_task_ids_from_wrapped_and_operation_responses() {
    for (vendor, path, response, expected_object_type, expected_id) in [
        (
            "vidu",
            "/ent/v2/text2video",
            json!({"task_id": "vidu_task_9", "state": "created"}),
            "video_task",
            "vidu_task_9",
        ),
        (
            "google",
            "/v1beta/models/veo-3.0-generate-preview:generateVideos",
            json!({"name": "models/veo-3.0-generate-preview/operations/op_9"}),
            "video_task",
            "models/veo-3.0-generate-preview/operations/op_9",
        ),
        (
            "mureka",
            "/v1/song/generate",
            // Mureka echoes both `id` and `task_id`; the poll path carries the
            // task id, so that is the sticky key.
            json!({"id": "echoed_id", "task_id": "mureka_task_9", "status": "preparing"}),
            "music_task",
            "mureka_task_9",
        ),
        (
            "alibaba",
            "/api/v1/services/aigc/text2image/image-synthesis",
            json!({"output": {"task_id": "ali_task_9", "task_status": "PENDING"}}),
            "image_task",
            "ali_task_9",
        ),
        (
            "xai",
            "/v1/videos/generations",
            // xAI answers a request id; the poll path addresses that id.
            json!({"request_id": "xai_req_9"}),
            "video_task",
            "xai_req_9",
        ),
        (
            "pixverse",
            "/openapi/v2/video/text/generate",
            // PixVerse numbers its tasks; the numeric video_id becomes the key.
            json!({"err_code": 0, "resp": {"video_id": 4242, "status": 5}}),
            "video_task",
            "4242",
        ),
        (
            "bytedance",
            "/api/v3/contents/generations/tasks",
            json!({"id": "bd_task_9"}),
            "video_task",
            "bd_task_9",
        ),
        (
            "suno",
            "/v1/music/generations",
            // Suno answers both `id` and `task_id`; the task id is the poll key.
            json!({"id": "suno_echo", "task_id": "suno_task_9", "status": "queued"}),
            "music_task",
            "suno_task_9",
        ),
        (
            "kling",
            "/v1/audio/text-to-audio",
            // Kling's audio envelope keeps the task id inside `data`.
            json!({"code": 0, "data": {"task_id": "kling_audio_9"}, "message": "SUCCEED", "request_id": "req-1"}),
            "audio_task",
            "kling_audio_9",
        ),
        (
            "kling",
            "/v1/images/generations",
            // The Kling image envelope also carries a top-level request_id that
            // must not be mistaken for the task id.
            json!({"code": 0, "data": {"task_id": "kling_image_9", "task_status": "submitted"}, "message": "SUCCEED", "request_id": "req-img-1"}),
            "image_task",
            "kling_image_9",
        ),
        (
            "luma_ai",
            "/dream-machine/v1/generations",
            json!({"id": "luma_task_9", "state": "queued"}),
            "video_task",
            "luma_task_9",
        ),
        (
            "zhipu",
            "/api/paas/v4/videos/generations",
            json!({"id": "zhipu_task_9", "task_status": "PROCESSING"}),
            "video_task",
            "zhipu_task_9",
        ),
        (
            "runway",
            "/v1/text_to_video",
            json!({"id": "runway_task_9"}),
            "video_task",
            "runway_task_9",
        ),
        (
            "black_forest_labs",
            "/v1/flux-2-pro",
            json!({"id": "bfl_image_9", "status": "Pending"}),
            "image_task",
            "bfl_image_9",
        ),
        (
            "black_forest_labs",
            "/v1/flux-3-video",
            json!({"id": "bfl_video_9", "status": "Pending"}),
            "video_task",
            "bfl_video_9",
        ),
        (
            "volcengine",
            "/api/v3/contents/generations/tasks",
            json!({"id": "volc_task_9"}),
            "video_task",
            "volc_task_9",
        ),
        (
            "jimeng",
            "/v1/videos/generations",
            json!({"task_id": "jimeng_task_9", "state": "created"}),
            "video_task",
            "jimeng_task_9",
        ),
    ] {
        let store = Arc::new(MemoryStickyRouteStore::default());
        let mut invocation =
            provider_native_invocation(Method::POST, vendor, path, InvocationBody::Empty);
        let mut account = routed_account();
        account.supplier_code = vendor.to_owned();
        account.account_id = 901;
        invocation.account = Some(account);
        invocation.dispatch = InvocationDispatch::json_response(200, response);

        StickyCommitInterceptor::new(store.clone())
            .after(&mut invocation)
            .await
            .expect("sticky commit");

        let upserts = store.upserts.lock().expect("upserts").clone();
        assert_eq!(2, upserts.len(), "{path}");
        assert_eq!(expected_object_type, upserts[0].object_type, "{path}");
        assert_eq!(expected_id, upserts[0].object_id, "{path}");
        assert_eq!("task", upserts[1].object_type, "{path}");
        assert_eq!(expected_id, upserts[1].object_id, "{path}");
    }
}

#[tokio::test]
async fn minimax_task_poll_records_file_id_alias_for_the_file_retrieve() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = provider_native_invocation(
        Method::GET,
        "minimax",
        "/v1/query/video_generation?task_id=mm_task_1",
        InvocationBody::Empty,
    );
    let mut account = routed_account();
    account.supplier_code = "minimax".to_owned();
    account.account_id = 901;
    invocation.account = Some(account);
    invocation.dispatch = InvocationDispatch::json_response(
        200,
        json!({"task_id": "mm_task_1", "status": "Success", "file_id": "mm_file_1"}),
    );
    assert_eq!(
        invocation
            .routing
            .sticky
            .as_ref()
            .map(|sticky| sticky.mode.clone()),
        Some(StickyMode::LookupSticky),
        "the task query itself is a sticky lookup"
    );

    StickyCommitInterceptor::new(store.clone())
        .after(&mut invocation)
        .await
        .expect("sticky commit");

    let upserts = store.upserts.lock().expect("upserts").clone();
    assert_eq!(1, upserts.len(), "only the derived file alias is recorded");
    assert_eq!("task", upserts[0].object_type);
    assert_eq!("mm_file_1", upserts[0].object_id);
    assert_eq!("minimax", upserts[0].supplier_code);
    assert_eq!(901, upserts[0].account_id);
}

fn voice_binding(voice_id: &str) -> StickyObjectRouteBinding {
    let mut binding = sticky_binding("voice", voice_id);
    binding.supplier_code = "elevenlabs".to_owned();
    binding.account_id = 901;
    binding.vendor_code = Some("elevenlabs".to_owned());
    binding.api_code = Some("elevenlabs.voices_add".to_owned());
    binding.catalog_key = None;
    binding.provider_model = None;
    binding
}

#[tokio::test]
async fn elevenlabs_voice_clone_records_the_voice_binding() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = provider_native_invocation(
        Method::POST,
        "elevenlabs",
        "/v1/voices/add",
        InvocationBody::Empty,
    );
    let mut account = routed_account();
    account.supplier_code = "elevenlabs".to_owned();
    account.account_id = 901;
    invocation.account = Some(account);
    invocation.dispatch = InvocationDispatch::json_response(
        200,
        json!({"status": "ok", "voice_id": "voice_clone_9"}),
    );

    StickyCommitInterceptor::new(store.clone())
        .after(&mut invocation)
        .await
        .expect("voice clone commit");

    let upserts = store.upserts.lock().expect("upserts").clone();
    assert_eq!(1, upserts.len());
    assert_eq!("voice", upserts[0].object_type);
    assert_eq!("voice_clone_9", upserts[0].object_id);
    assert_eq!("elevenlabs", upserts[0].supplier_code);
    assert_eq!(901, upserts[0].account_id);
}

#[tokio::test]
async fn elevenlabs_tts_with_a_cloned_voice_pins_to_the_voice_account() {
    let store = Arc::new(MemoryStickyRouteStore::with_binding(voice_binding(
        "voice_clone_1",
    )));
    let mut invocation = provider_native_invocation(
        Method::GET,
        "elevenlabs",
        "/v1/text-to-speech/voice_clone_1",
        InvocationBody::Empty,
    );

    StickyResolutionInterceptor::new(store)
        .before(&mut invocation)
        .await
        .expect("cloned voice lookup");

    let sticky_route = invocation.routing.sticky_route.expect("voice route");
    assert_eq!("elevenlabs", sticky_route.supplier_code);
    assert_eq!(901, sticky_route.account_id);
}

#[tokio::test]
async fn elevenlabs_builtin_voice_without_binding_uses_regular_routing() {
    let store = Arc::new(MemoryStickyRouteStore::default());
    let mut invocation = provider_native_invocation(
        Method::GET,
        "elevenlabs",
        "/v1/text-to-speech/builtin_voice",
        InvocationBody::Empty,
    );

    StickyResolutionInterceptor::new(store)
        .before(&mut invocation)
        .await
        .expect("built-in voice falls back to regular routing");

    assert!(invocation.routing.sticky.is_none());
    assert!(invocation.routing.sticky_route.is_none());
}
