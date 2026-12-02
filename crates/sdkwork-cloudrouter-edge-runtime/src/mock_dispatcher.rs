use std::sync::Arc;

use axum::body::Body;
use axum::http::{HeaderName, HeaderValue};
use serde_json::Value;

use sdkwork_cloudrouter_mock_vendor::{MockRequest, MockResponse, MockVendorEngine};
use sdkwork_cloudrouter_router_service::application::{
    Invocation, InvocationAccount, InvocationBody, InvocationDispatchResponse,
    InvocationProviderRequest, InvocationShape,
};
use sdkwork_cloudrouter_router_service::ports::{InvocationDispatcher, InvocationDispatcherFuture};

/// Invocation dispatcher decorator that answers mock accounts locally.
///
/// The decorator wraps the real outbound dispatcher and forwards every call to
/// it unless the invocation carries a `MockVendorDispatch` marker. A mock
/// account therefore exercises the complete gateway pipeline — authentication,
/// routing, pricing, billing, usage recording, async reconciliation — with only
/// the vendor hop replaced by the mock engine. The real dispatcher stays the
/// single owner of egress policy, TLS, proxying, timeouts and response limits.
pub struct MockAwareInvocationDispatcher {
    inner: Arc<dyn InvocationDispatcher>,
    engine: Arc<MockVendorEngine>,
}

impl MockAwareInvocationDispatcher {
    /// Wraps `inner` with the mock engine.
    #[must_use]
    pub fn new(inner: Arc<dyn InvocationDispatcher>, engine: Arc<MockVendorEngine>) -> Self {
        Self { inner, engine }
    }
}

impl InvocationDispatcher for MockAwareInvocationDispatcher {
    fn dispatch<'a>(
        &'a self,
        invocation: &'a Invocation,
        account: &'a InvocationAccount,
    ) -> InvocationDispatcherFuture<'a> {
        Box::pin(async move {
            let Some(mock) = invocation.dispatch.mock.as_ref() else {
                return self.inner.dispatch(invocation, account).await;
            };
            let body = request_body_value(invocation);
            let request = mock_request(invocation, account, body.as_ref());
            let response = self.engine.respond(&request);
            mock_vendor_requests_total()
                .with_label_values(&[
                    mock.supplier_code.as_str(),
                    if response.matched { "true" } else { "false" },
                ])
                .inc();
            tracing::debug!(
                stage = "mock_vendor",
                supplier_code = %mock.supplier_code,
                account_id = mock.account_id,
                operation_id = response.operation_id.as_deref().unwrap_or(""),
                matched = response.matched,
                status_code = response.status_code,
                request_id = %invocation.request.request_id,
                "mock vendor answered the provider call"
            );
            Ok(to_dispatch_response(response))
        })
    }
}

/// Counts mock-answered provider calls, labelled by supplier and whether the
/// catalog matched. A `matched="false"` series is a routing/catalog defect: the
/// account is in mock mode but the requested path is not published.
fn mock_vendor_requests_total() -> prometheus::IntCounterVec {
    static METRIC: std::sync::OnceLock<prometheus::IntCounterVec> = std::sync::OnceLock::new();
    METRIC
        .get_or_init(|| {
            let metric = prometheus::IntCounterVec::new(
                prometheus::Opts::new(
                    "sdkwork_cloudrouter_mock_vendor_requests_total",
                    "Provider calls answered by the vendor-aligned mock engine.",
                ),
                &["supplier", "matched"],
            )
            .expect("mock vendor metric definition must be valid");
            let _ = prometheus::register(Box::new(metric.clone()));
            metric
        })
        .clone()
}

fn mock_request<'a>(
    invocation: &'a Invocation,
    account: &'a InvocationAccount,
    body: Option<&'a Value>,
) -> MockRequest<'a> {
    let provider_request = invocation.dispatch.provider_request.as_ref();
    // The catalog is keyed by the published open-api path. An internal
    // provider adapter rewrites `provider_request.path` to the adapter's own
    // route, so the inbound request is the authority here; the provider request
    // only contributes the rewritten body and credential headers.
    let path = invocation.request.path.as_str();
    let method = invocation.request.method.as_str();
    let query = provider_request
        .and_then(|request| request.query.as_deref())
        .or(invocation.request.query.as_deref());
    let accept = invocation
        .request
        .headers
        .get("accept")
        .or_else(|| provider_request.and_then(|request| request.headers.get("accept")))
        .and_then(|value| value.to_str().ok());
    let body_bytes = provider_request
        .map(|request| &request.body)
        .unwrap_or(&invocation.request.body);
    let body_bytes = match body_bytes {
        InvocationBody::Bytes(bytes) => Some(bytes.as_slice()),
        _ => None,
    };
    MockRequest::new(method, path)
        .with_query(query)
        .with_body_opt(body)
        .with_body_bytes(body_bytes)
        .with_account(&account.supplier_code, account.account_id)
        .with_request_id(invocation.request.request_id.as_str())
        .with_stream(invocation.dispatch.invocation_shape == InvocationShape::SseStream)
        .with_accept(accept)
}

fn request_body_value(invocation: &Invocation) -> Option<Value> {
    let provider_request: Option<&InvocationProviderRequest> =
        invocation.dispatch.provider_request.as_ref();
    match provider_request
        .map(|request| &request.body)
        .unwrap_or(&invocation.request.body)
    {
        InvocationBody::Json(value) => Some(value.clone()),
        InvocationBody::Bytes(bytes) => serde_json::from_slice::<Value>(bytes).ok(),
        InvocationBody::Empty => None,
    }
}

fn to_dispatch_response(response: MockResponse) -> InvocationDispatchResponse {
    let mut dispatch = if let Some(stream) = response.stream {
        let content_type = stream.content_type().to_owned();
        InvocationDispatchResponse::streaming(
            response.status_code,
            Some(content_type),
            Body::from(stream.text().to_owned()),
        )
    } else if let Some(bytes) = response.body_bytes {
        InvocationDispatchResponse::bytes(response.status_code, bytes, response.content_type)
    } else if let Some(body) = response.body {
        let mut dispatch = InvocationDispatchResponse::json(response.status_code, body);
        dispatch.content_type = response.content_type;
        dispatch
    } else {
        InvocationDispatchResponse::empty(response.status_code)
    };
    for (name, value) in response.headers {
        if let (Ok(name), Ok(value)) = (
            HeaderName::try_from(name.as_str()),
            HeaderValue::try_from(value.as_str()),
        ) {
            dispatch.headers.insert(name, value);
        }
    }
    dispatch
}

#[cfg(test)]
mod tests {
    use std::sync::Mutex;

    use axum::http::Method;
    use serde_json::json;

    use sdkwork_cloudrouter_router_service::application::{
        AccountBillingMode, InvocationAuthType, InvocationBilling, InvocationClassificationRequest,
        InvocationDispatch, InvocationRequest, InvocationResourceClassifier, InvocationSubject,
        MockVendorDispatch, OpenAiResourceClassifier,
    };
    use sdkwork_cloudrouter_router_service::domain::{BillingOwnerKind, ProviderAuthProfile};

    use super::*;

    #[derive(Default)]
    struct RecordingDispatcher {
        calls: Mutex<usize>,
    }

    impl InvocationDispatcher for RecordingDispatcher {
        fn dispatch<'a>(
            &'a self,
            _invocation: &'a Invocation,
            _account: &'a InvocationAccount,
        ) -> InvocationDispatcherFuture<'a> {
            *self.calls.lock().expect("calls") += 1;
            Box::pin(async { Ok(InvocationDispatchResponse::json(200, json!({"real": true}))) })
        }
    }

    fn invocation(path: &str, mock: Option<MockVendorDispatch>) -> Invocation {
        let method = Method::POST;
        let classification = OpenAiResourceClassifier
            .classify(&InvocationClassificationRequest::new(method.clone(), path))
            .expect("classify");
        let (resource, _billing, routing) = classification.into_parts();
        let mut invocation = Invocation::new(
            InvocationRequest::new(method, path).with_request_id("req-mock"),
            InvocationSubject {
                session_usage_attribution: None,
                auth_type: InvocationAuthType::GatewayApiKey,
                api_key_id: Some(1),
                api_key_name_snapshot: None,
                tenant_id: 1,
                organization_id: 1,
                user_id: 1,
                billing_organization_id: 1,
                billing_owner: BillingOwnerKind::Personal,
                account_group_id: None,
                account_group_code: None,
                pricing_plan_code: None,
                roles: Vec::new(),
                scopes: Vec::new(),
            },
            resource,
            InvocationBilling::free(),
        );
        invocation.routing = routing;
        invocation.request.body = InvocationBody::Json(json!({"stream": true}));
        invocation.dispatch = InvocationDispatch::sse_stream();
        invocation.dispatch.mock = mock;
        invocation
    }

    fn account() -> InvocationAccount {
        InvocationAccount {
            supplier_code: "openai".to_owned(),
            account_id: 7,
            region_code: "global".to_owned(),
            credential_id: None,
            credential_rotation: None,
            base_url: None,
            secret_ref: None,
            auth_profile: ProviderAuthProfile::default(),
            timeout_ms: None,
            retry_policy: None,
            provider_model: None,
            billing_mode: AccountBillingMode::Prepay,
            account_group_id: None,
            account_group_code: None,
            pricing_plan_code: None,
        }
    }

    fn engine() -> Arc<MockVendorEngine> {
        Arc::new(MockVendorEngine::from_embedded().expect("catalog"))
    }

    #[tokio::test]
    async fn a_mock_marked_invocation_never_reaches_the_real_dispatcher() {
        let real = Arc::new(RecordingDispatcher::default());
        let dispatcher = MockAwareInvocationDispatcher::new(real.clone(), engine());
        let invocation = invocation(
            "/v1/chat/completions",
            Some(MockVendorDispatch {
                supplier_code: "openai".to_owned(),
                account_id: 7,
            }),
        );
        let response = dispatcher
            .dispatch(&invocation, &account())
            .await
            .expect("mock dispatch");
        assert_eq!(0, *real.calls.lock().expect("calls"));
        assert_eq!(
            Some("true"),
            response
                .headers
                .get("x-mock-vendor")
                .and_then(|value| value.to_str().ok())
        );
        assert!(response.take_stream_body().is_some());
    }

    #[tokio::test]
    async fn an_unmarked_invocation_still_reaches_the_real_dispatcher() {
        let real = Arc::new(RecordingDispatcher::default());
        let dispatcher = MockAwareInvocationDispatcher::new(real.clone(), engine());
        let invocation = invocation("/v1/chat/completions", None);
        let response = dispatcher
            .dispatch(&invocation, &account())
            .await
            .expect("real dispatch");
        assert_eq!(1, *real.calls.lock().expect("calls"));
        assert_eq!(Some(&json!({"real": true})), response.body.as_ref());
    }

    #[tokio::test]
    async fn the_decorator_answers_a_namespace_stripped_native_call() {
        let real = Arc::new(RecordingDispatcher::default());
        let dispatcher = MockAwareInvocationDispatcher::new(real.clone(), engine());
        // The gateway dials Kling with the vendor namespace stripped; the mock
        // must still resolve the Kling operation, not the OpenAI video face.
        let invocation = invocation(
            "/v1/videos/generations",
            Some(MockVendorDispatch {
                supplier_code: "kling".to_owned(),
                account_id: 7,
            }),
        );
        let mut account = account();
        account.supplier_code = "kling".to_owned();

        let response = dispatcher
            .dispatch(&invocation, &account)
            .await
            .expect("mock dispatch");
        assert_eq!(0, *real.calls.lock().expect("calls"));
        let operation = response
            .headers
            .get("x-mock-operation")
            .and_then(|value| value.to_str().ok())
            .expect("mock operation header");
        let expected = engine()
            .catalog()
            .operations()
            .iter()
            .find(|operation| {
                operation.method == "POST" && operation.path == "/kling/v1/videos/generations"
            })
            .expect("Kling create is published")
            .operation_id
            .clone();
        assert_eq!(expected, operation);
    }
}
