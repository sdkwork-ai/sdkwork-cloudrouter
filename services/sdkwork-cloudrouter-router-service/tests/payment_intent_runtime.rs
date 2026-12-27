pub mod common;
use std::sync::Arc;
use std::sync::Mutex;

use common::payment_in_memory_stores::InMemoryPaymentIntentRuntimeStore;
use sdkwork_cloudrouter_router_service::application::{
    default_payment_provider_registry, EntityUuidGenerator, PaymentAdapterFuture,
    PaymentAdapterOperation, PaymentCancelPaymentIntentRequest, PaymentCancelRefundRequest,
    PaymentCapturePaymentIntentRequest, PaymentConfirmPaymentIntentRequest,
    PaymentCreateIntentRequest, PaymentCreateRefundRequest, PaymentDownloadStatementRequest,
    PaymentIntentRuntimeService, PaymentIntentStatus, PaymentNativeOperationOutcome,
    PaymentNativeOperationRequest, PaymentNormalizeWebhookRequest, PaymentNormalizedWebhookEvent,
    PaymentParseStatementRequest, PaymentProviderAdapter, PaymentProviderCapabilities,
    PaymentProviderOperationOutcome, PaymentProviderRegistryError, PaymentQueryRefundRequest,
    PaymentStatementDownloadOutcome, PaymentStatementParseOutcome, PaymentVerifyWebhookRequest,
    PaymentWebhookVerificationOutcome, RuntimeCancelPaymentIntentCommand,
    RuntimeCapturePaymentIntentCommand, RuntimeConfirmPaymentIntentCommand,
    RuntimeCreatePaymentIntentCommand, StripePaymentHttpClient, StripePaymentProviderAdapter,
    StripePaymentProviderConfig,
};
use sdkwork_cloudrouter_router_service::domain::DomainResult;
use serde_json::json;

struct TestUuidGenerator {
    prefix: &'static str,
}

impl EntityUuidGenerator for TestUuidGenerator {
    fn generate_entity_uuid(&self) -> DomainResult<String> {
        use std::sync::atomic::{AtomicU64, Ordering};
        static COUNTER: AtomicU64 = AtomicU64::new(1);
        Ok(format!(
            "{}-{}",
            self.prefix,
            COUNTER.fetch_add(1, Ordering::SeqCst)
        ))
    }
}

#[tokio::test]
async fn create_payment_intent_records_route_decision_and_is_idempotent() {
    let store = InMemoryPaymentIntentRuntimeStore::default();
    let service = PaymentIntentRuntimeService::new(
        &store,
        default_payment_provider_registry(),
        &TestUuidGenerator { prefix: "pay" },
    );

    let command = create_command("idem-create-1001", "order-1001", "stripe");
    let first = service
        .create_payment_intent(command.clone())
        .await
        .unwrap();
    let second = service.create_payment_intent(command).await.unwrap();
    assert!(
        first.provider_outcome.is_none(),
        "sandbox registry adapters never place a provider order"
    );
    assert!(second.provider_outcome.is_none());
    let first = first.intent;
    let second = second.intent;

    assert_eq!(first.id, second.id);
    assert_eq!(PaymentIntentStatus::RequiresConfirmation, first.status);
    assert_eq!("stripe", first.supplier_code);
    assert_eq!("order-1001", first.merchant_order_no);

    let route_decisions = store.route_decisions();
    assert_eq!(1, route_decisions.len());
    assert_eq!(first.id, route_decisions[0].payment_intent_id);
    assert_eq!("stripe", route_decisions[0].supplier_code);
    assert_eq!("card", route_decisions[0].method_code);
    assert_eq!("web", route_decisions[0].scene_code);
    assert_eq!("CNY", route_decisions[0].currency_code);
    assert_eq!(
        "standard_provider_requested",
        route_decisions[0].decision_reason
    );
}

#[tokio::test]
async fn create_payment_intent_rejects_extension_provider_before_persistence() {
    let store = InMemoryPaymentIntentRuntimeStore::default();
    let service = PaymentIntentRuntimeService::new(
        &store,
        default_payment_provider_registry(),
        &TestUuidGenerator { prefix: "pay" },
    );

    let error = service
        .create_payment_intent(create_command("idem-create-1002", "order-1002", "unionpay"))
        .await
        .unwrap_err();

    assert!(error.to_string().contains("unionpay"));
    assert!(store.payment_intents().is_empty());
    assert!(store.route_decisions().is_empty());
    assert!(store.operation_attempts().is_empty());
}

#[tokio::test]
async fn confirm_payment_intent_records_provider_operation_attempt() {
    let store = InMemoryPaymentIntentRuntimeStore::default();
    let service = PaymentIntentRuntimeService::new(
        &store,
        default_payment_provider_registry(),
        &TestUuidGenerator { prefix: "pay" },
    );
    let intent = service
        .create_payment_intent(create_command("idem-create-1003", "order-1003", "stripe"))
        .await
        .unwrap()
        .intent;

    let error = service
        .confirm_payment_intent(RuntimeConfirmPaymentIntentCommand {
            tenant_id: "100001".to_owned(),
            organization_id: "100".to_owned(),
            payment_intent_id: intent.id.clone(),
            idempotency_key: "idem-confirm-1003".to_owned(),
            requested_at: "2026-05-29T00:00:00Z".to_owned(),
        })
        .await
        .unwrap_err();

    assert!(!error.to_string().contains("CreatePaymentIntent"));
    assert!(error.to_string().contains("ConfirmPaymentIntent"));

    let attempts = store.operation_attempts();
    assert_eq!(1, attempts.len());
    assert_eq!(intent.id, attempts[0].sdkwork_resource_id);
    assert_eq!("stripe", attempts[0].supplier_code);
    assert_eq!(
        PaymentAdapterOperation::ConfirmPaymentIntent,
        attempts[0].operation
    );
    assert_eq!("FAILED", attempts[0].status);
    assert_eq!("idem-confirm-1003", attempts[0].idempotency_key);
}

#[tokio::test]
async fn capture_and_cancel_payment_intent_record_provider_operation_attempts() {
    let store = InMemoryPaymentIntentRuntimeStore::default();
    let service = PaymentIntentRuntimeService::new(
        &store,
        default_payment_provider_registry(),
        &TestUuidGenerator { prefix: "pay" },
    );
    let intent = service
        .create_payment_intent(create_command("idem-create-1004", "order-1004", "stripe"))
        .await
        .unwrap()
        .intent;

    let capture = service
        .capture_payment_intent(RuntimeCapturePaymentIntentCommand {
            tenant_id: "100001".to_owned(),
            organization_id: "100".to_owned(),
            payment_intent_id: intent.id.clone(),
            amount: Some("20.00".to_owned()),
            final_capture: true,
            idempotency_key: "idem-capture-1004".to_owned(),
            requested_at: "2026-05-29T00:00:00Z".to_owned(),
        })
        .await
        .unwrap_err();
    let cancel = service
        .cancel_payment_intent(RuntimeCancelPaymentIntentCommand {
            tenant_id: "100001".to_owned(),
            organization_id: "100".to_owned(),
            payment_intent_id: intent.id.clone(),
            reason: Some("customer_cancelled".to_owned()),
            idempotency_key: "idem-cancel-1004".to_owned(),
            requested_at: "2026-05-29T00:00:01Z".to_owned(),
        })
        .await
        .unwrap_err();

    assert!(capture.to_string().contains("CapturePaymentIntent"));
    assert!(cancel.to_string().contains("CancelPaymentIntent"));

    let attempts = store.operation_attempts();
    assert_eq!(2, attempts.len());
    assert_eq!(
        PaymentAdapterOperation::CapturePaymentIntent,
        attempts[0].operation
    );
    assert_eq!("idem-capture-1004", attempts[0].idempotency_key);
    assert_eq!("FAILED", attempts[0].status);
    assert_eq!(
        PaymentAdapterOperation::CancelPaymentIntent,
        attempts[1].operation
    );
    assert_eq!("idem-cancel-1004", attempts[1].idempotency_key);
    assert_eq!("FAILED", attempts[1].status);
}

#[tokio::test]
async fn create_payment_intent_places_provider_order_when_adapter_is_real() {
    let store = InMemoryPaymentIntentRuntimeStore::default();
    let registry = default_payment_provider_registry().with_adapter(
        "wechat_pay",
        Arc::new(FakeQrProviderAdapter {
            capabilities: &WECHAT_FAKE_QR_CAPABILITIES,
            code_url: "weixin://wxpay/bizpayurl?pr=fake".to_owned(),
        }),
    );
    let service =
        PaymentIntentRuntimeService::new(&store, registry, &TestUuidGenerator { prefix: "pay" });

    let mut command = create_command("idem-create-2001", "order-qr-2001", "wechat_pay");
    command.payment_method = Some("wechat_native".to_owned());

    let result = service.create_payment_intent(command).await.unwrap();

    assert_eq!("wechat_pay", result.intent.supplier_code);
    assert_eq!("wechat_native", result.intent.payment_method);
    assert_eq!(PaymentIntentStatus::RequiresAction, result.intent.status);
    let outcome = result
        .provider_outcome
        .expect("real adapter places an order");
    assert_eq!("wechat_pay", outcome.supplier_code);
    assert_eq!(
        "weixin://wxpay/bizpayurl?pr=fake",
        outcome.payload["code_url"]
    );
    assert_eq!("wechat_native", outcome.payload["requested_method"]);
    assert_eq!("web", outcome.payload["requested_scene"]);

    let attempts = store.operation_attempts();
    assert_eq!(1, attempts.len());
    assert_eq!(
        PaymentAdapterOperation::CreatePaymentIntent,
        attempts[0].operation
    );
    assert_eq!("SUCCESS", attempts[0].status);
    assert_eq!("idem-create-2001", attempts[0].idempotency_key);
    assert_eq!(result.intent.id, attempts[0].sdkwork_resource_id);
    assert_eq!(
        PaymentIntentStatus::RequiresAction,
        store.payment_intents()[0].status,
        "the returned intent must match the durable requires_action state"
    );

    let replay = service
        .create_payment_intent(create_command(
            "idem-create-2001",
            "order-qr-2001",
            "wechat_pay",
        ))
        .await
        .unwrap();
    assert_eq!(
        PaymentIntentStatus::RequiresAction,
        replay.intent.status,
        "an idempotent retry replays the dispatched intent state"
    );
    assert!(replay.provider_outcome.is_none());
    assert_eq!(
        1,
        store.operation_attempts().len(),
        "an idempotent retry must not place a second provider order"
    );
}

#[tokio::test]
async fn create_payment_intent_marks_intent_failed_but_keeps_durable_record_when_provider_order_fails(
) {
    let store = InMemoryPaymentIntentRuntimeStore::default();
    let registry = default_payment_provider_registry().with_adapter(
        "wechat_pay",
        Arc::new(FailingCreateProviderAdapter {
            capabilities: &WECHAT_FAKE_QR_CAPABILITIES,
        }),
    );
    let service =
        PaymentIntentRuntimeService::new(&store, registry, &TestUuidGenerator { prefix: "pay" });

    let error = service
        .create_payment_intent(create_command(
            "idem-create-2002",
            "order-qr-2002",
            "wechat_pay",
        ))
        .await
        .unwrap_err();

    assert!(error.to_string().contains("provider"));
    // The intent is durably persisted BEFORE the provider call, so a provider
    // failure leaves an auditable record transitioned to `failed` (and the
    // failed operation attempt) instead of a live provider order with no
    // local fact.
    let intents = store.payment_intents();
    assert_eq!(1, intents.len());
    assert_eq!(
        PaymentIntentStatus::Failed,
        intents[0].status,
        "provider failure must mark the intent failed"
    );
    assert_eq!(1, store.route_decisions().len());
    let attempts = store.operation_attempts();
    assert_eq!(1, attempts.len());
    assert_eq!("FAILED", attempts[0].status);
}

/// Local stand-in for the third-party Stripe API. It records every provider
/// call so the regression can prove a purchase (and an idempotent replay)
/// reaches the real adapter exactly once with the intended form fields.
struct MockStripeApi {
    requests: Mutex<Vec<MockStripeRequest>>,
}

struct MockStripeRequest {
    path: String,
    idempotency_key: Option<String>,
    form: Vec<(String, String)>,
}

impl StripePaymentHttpClient for MockStripeApi {
    fn post_form<'a>(
        &'a self,
        path: &'a str,
        idempotency_key: Option<&'a str>,
        form: Vec<(String, String)>,
    ) -> PaymentAdapterFuture<'a, serde_json::Value> {
        Box::pin(async move {
            self.requests.lock().unwrap().push(MockStripeRequest {
                path: path.to_owned(),
                idempotency_key: idempotency_key.map(str::to_owned),
                form,
            });
            Ok(json!({
                "id": "pi_mock_purchase_1",
                "status": "requires_payment_method",
                "client_secret": "pi_mock_purchase_1_secret"
            }))
        })
    }

    fn get<'a>(&'a self, _path: &'a str) -> PaymentAdapterFuture<'a, serde_json::Value> {
        Box::pin(async move { Ok(json!({})) })
    }
}

#[tokio::test]
async fn real_stripe_purchase_uses_mocked_provider_api_and_returns_the_dispatched_state() {
    let store = InMemoryPaymentIntentRuntimeStore::default();
    let api = Arc::new(MockStripeApi {
        requests: Mutex::new(Vec::new()),
    });
    let adapter = StripePaymentProviderAdapter::new(
        StripePaymentProviderConfig {
            secret_key: "sk_test_runtime_mock".to_owned(),
            webhook_secret: None,
        },
        api.clone(),
    )
    .unwrap();
    let registry = default_payment_provider_registry().with_adapter("stripe", Arc::new(adapter));
    let service =
        PaymentIntentRuntimeService::new(&store, registry, &TestUuidGenerator { prefix: "pay" });

    let command = create_command("idem-stripe-purchase-1", "token-plan-order-1", "stripe");
    let first = service
        .create_payment_intent(command.clone())
        .await
        .unwrap();

    assert_eq!(PaymentIntentStatus::RequiresAction, first.intent.status);
    let outcome = first
        .provider_outcome
        .expect("real Stripe order was placed");
    assert_eq!("stripe", outcome.supplier_code);
    assert_eq!(Some("pi_mock_purchase_1".to_owned()), outcome.native_id);
    assert_eq!(
        Some("requires_payment_method".to_owned()),
        outcome.raw_status
    );
    assert_eq!(
        "pi_mock_purchase_1_secret",
        outcome.payload["client_secret"]
    );

    let requests = api.requests.lock().unwrap();
    assert_eq!(1, requests.len());
    assert_eq!("/v1/payment_intents", requests[0].path);
    assert_eq!(
        Some("idem-stripe-purchase-1".to_owned()),
        requests[0].idempotency_key
    );
    assert!(requests[0]
        .form
        .iter()
        .any(|(name, value)| name == "amount" && value == "8850"));
    assert!(requests[0]
        .form
        .iter()
        .any(|(name, value)| name == "currency" && value == "cny"));
    assert!(requests[0].form.iter().any(
        |(name, value)| name == "metadata[merchant_order_no]" && value == "token-plan-order-1"
    ));
    drop(requests);

    let replay = service.create_payment_intent(command).await.unwrap();
    assert_eq!(PaymentIntentStatus::RequiresAction, replay.intent.status);
    assert!(replay.provider_outcome.is_none());
    assert_eq!(
        1,
        api.requests.lock().unwrap().len(),
        "idempotent retry must not call the third-party payment API again"
    );
    assert_eq!(1, store.operation_attempts().len());
    assert_eq!("SUCCESS", store.operation_attempts()[0].status);
    assert_eq!(
        first.intent.id, replay.intent.id,
        "idempotent retry replays the original intent"
    );
}

const FAKE_QR_OPERATIONS: &[PaymentAdapterOperation] = &[
    PaymentAdapterOperation::Capabilities,
    PaymentAdapterOperation::CreatePaymentIntent,
];

static WECHAT_FAKE_QR_CAPABILITIES: PaymentProviderCapabilities = PaymentProviderCapabilities {
    supplier_code: "wechat_pay",
    operations: FAKE_QR_OPERATIONS,
    sandbox_only: false,
};

/// Real-mode (non-sandbox) adapter that records the received create request
/// and returns a WeChat Native style `code_url` scan-to-pay payload.
struct FakeQrProviderAdapter {
    capabilities: &'static PaymentProviderCapabilities,
    code_url: String,
}

impl PaymentProviderAdapter for FakeQrProviderAdapter {
    fn capabilities(&self) -> &'static PaymentProviderCapabilities {
        self.capabilities
    }

    fn create_payment_intent<'a>(
        &'a self,
        request: PaymentCreateIntentRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        Box::pin(async move {
            Ok(PaymentProviderOperationOutcome {
                supplier_code: self.capabilities.supplier_code.to_owned(),
                native_id: request.merchant_order_no.clone(),
                raw_status: Some("CREATED".to_owned()),
                payload: json!({
                    "code_url": self.code_url,
                    "merchant_order_no": request.merchant_order_no,
                    "amount_minor": request.amount_minor,
                    "requested_method": request.metadata["payment_method"],
                    "requested_scene": request.metadata["scene"],
                }),
            })
        })
    }

    fn confirm_payment_intent<'a>(
        &'a self,
        _request: PaymentConfirmPaymentIntentRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::ConfirmPaymentIntent,
        )
    }

    fn capture_payment_intent<'a>(
        &'a self,
        _request: PaymentCapturePaymentIntentRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::CapturePaymentIntent,
        )
    }

    fn cancel_payment_intent<'a>(
        &'a self,
        _request: PaymentCancelPaymentIntentRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::CancelPaymentIntent,
        )
    }

    fn create_refund<'a>(
        &'a self,
        _request: PaymentCreateRefundRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::CreateRefund,
        )
    }

    fn query_refund<'a>(
        &'a self,
        _request: PaymentQueryRefundRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::QueryRefund,
        )
    }

    fn cancel_refund<'a>(
        &'a self,
        _request: PaymentCancelRefundRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::CancelRefund,
        )
    }

    fn verify_webhook<'a>(
        &'a self,
        _request: PaymentVerifyWebhookRequest,
    ) -> PaymentAdapterFuture<'a, PaymentWebhookVerificationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::VerifyWebhook,
        )
    }

    fn normalize_webhook<'a>(
        &'a self,
        _request: PaymentNormalizeWebhookRequest,
    ) -> PaymentAdapterFuture<'a, PaymentNormalizedWebhookEvent> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::NormalizeWebhook,
        )
    }

    fn download_statement<'a>(
        &'a self,
        _request: PaymentDownloadStatementRequest,
    ) -> PaymentAdapterFuture<'a, PaymentStatementDownloadOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::DownloadStatement,
        )
    }

    fn parse_statement<'a>(
        &'a self,
        _request: PaymentParseStatementRequest,
    ) -> PaymentAdapterFuture<'a, PaymentStatementParseOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::ParseStatement,
        )
    }

    fn invoke_native_operation<'a>(
        &'a self,
        _request: PaymentNativeOperationRequest,
    ) -> PaymentAdapterFuture<'a, PaymentNativeOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::InvokeNativeOperation,
        )
    }
}

/// Real-mode adapter whose create order always fails, to assert that a failed
/// provider order does not persist a payment intent.
struct FailingCreateProviderAdapter {
    capabilities: &'static PaymentProviderCapabilities,
}

impl PaymentProviderAdapter for FailingCreateProviderAdapter {
    fn capabilities(&self) -> &'static PaymentProviderCapabilities {
        self.capabilities
    }

    fn create_payment_intent<'a>(
        &'a self,
        _request: PaymentCreateIntentRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::CreatePaymentIntent,
        )
    }

    fn confirm_payment_intent<'a>(
        &'a self,
        _request: PaymentConfirmPaymentIntentRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::ConfirmPaymentIntent,
        )
    }

    fn capture_payment_intent<'a>(
        &'a self,
        _request: PaymentCapturePaymentIntentRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::CapturePaymentIntent,
        )
    }

    fn cancel_payment_intent<'a>(
        &'a self,
        _request: PaymentCancelPaymentIntentRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::CancelPaymentIntent,
        )
    }

    fn create_refund<'a>(
        &'a self,
        _request: PaymentCreateRefundRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::CreateRefund,
        )
    }

    fn query_refund<'a>(
        &'a self,
        _request: PaymentQueryRefundRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::QueryRefund,
        )
    }

    fn cancel_refund<'a>(
        &'a self,
        _request: PaymentCancelRefundRequest,
    ) -> PaymentAdapterFuture<'a, PaymentProviderOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::CancelRefund,
        )
    }

    fn verify_webhook<'a>(
        &'a self,
        _request: PaymentVerifyWebhookRequest,
    ) -> PaymentAdapterFuture<'a, PaymentWebhookVerificationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::VerifyWebhook,
        )
    }

    fn normalize_webhook<'a>(
        &'a self,
        _request: PaymentNormalizeWebhookRequest,
    ) -> PaymentAdapterFuture<'a, PaymentNormalizedWebhookEvent> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::NormalizeWebhook,
        )
    }

    fn download_statement<'a>(
        &'a self,
        _request: PaymentDownloadStatementRequest,
    ) -> PaymentAdapterFuture<'a, PaymentStatementDownloadOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::DownloadStatement,
        )
    }

    fn parse_statement<'a>(
        &'a self,
        _request: PaymentParseStatementRequest,
    ) -> PaymentAdapterFuture<'a, PaymentStatementParseOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::ParseStatement,
        )
    }

    fn invoke_native_operation<'a>(
        &'a self,
        _request: PaymentNativeOperationRequest,
    ) -> PaymentAdapterFuture<'a, PaymentNativeOperationOutcome> {
        fake_unsupported(
            self.capabilities.supplier_code,
            PaymentAdapterOperation::InvokeNativeOperation,
        )
    }
}

fn fake_unsupported<T>(
    supplier_code: &'static str,
    operation: PaymentAdapterOperation,
) -> PaymentAdapterFuture<'static, T> {
    Box::pin(async move {
        Err(PaymentProviderRegistryError::UnsupportedCapability {
            supplier_code: supplier_code.to_owned(),
            operation,
        })
    })
}

fn create_command(
    idempotency_key: &str,
    merchant_order_no: &str,
    supplier_code: &str,
) -> RuntimeCreatePaymentIntentCommand {
    RuntimeCreatePaymentIntentCommand {
        tenant_id: "100001".to_owned(),
        organization_id: "100".to_owned(),
        owner_user_id: "1".to_owned(),
        merchant_order_no: merchant_order_no.to_owned(),
        amount: "88.50".to_owned(),
        currency_code: "CNY".to_owned(),
        subject: "standard checkout".to_owned(),
        business_type: None,
        notify_url: None,
        return_url: None,
        supplier_code: supplier_code.to_owned(),
        payment_method: Some("card".to_owned()),
        scene: Some("web".to_owned()),
        idempotency_key: idempotency_key.to_owned(),
        requested_at: "2026-05-29T00:00:00Z".to_owned(),
    }
}

#[tokio::test]
async fn payment_intent_reads_and_writes_are_isolated_by_exact_organization_scope() {
    let store = InMemoryPaymentIntentRuntimeStore::default();
    let service = PaymentIntentRuntimeService::new(
        &store,
        default_payment_provider_registry(),
        &TestUuidGenerator { prefix: "pay" },
    );
    let mut org_a = create_command("idem-scope-shared", "order-scope-shared", "stripe");
    org_a.organization_id = "100".to_owned();
    let mut org_b = org_a.clone();
    org_b.organization_id = "200".to_owned();

    let first = service.create_payment_intent(org_a).await.unwrap().intent;
    let second = service.create_payment_intent(org_b).await.unwrap().intent;
    assert_ne!(
        first.id, second.id,
        "the same idempotency key in two organizations must not collapse into one payment"
    );
    assert_eq!("100", first.organization_id);
    assert_eq!("200", second.organization_id);

    let cross_org = service
        .confirm_payment_intent(RuntimeConfirmPaymentIntentCommand {
            tenant_id: "100001".to_owned(),
            organization_id: "200".to_owned(),
            payment_intent_id: first.id.clone(),
            idempotency_key: "idem-scope-cross".to_owned(),
            requested_at: "2026-05-29T00:00:00Z".to_owned(),
        })
        .await
        .unwrap_err();
    assert!(
        cross_org.is_not_found(),
        "a payment intent must not be readable or writable from another organization: {cross_org}"
    );
    assert_eq!(
        1,
        store
            .payment_intents()
            .iter()
            .filter(|intent| intent.organization_id == "100")
            .count()
    );
    assert_eq!(
        1,
        store
            .payment_intents()
            .iter()
            .filter(|intent| intent.organization_id == "200")
            .count()
    );
}
