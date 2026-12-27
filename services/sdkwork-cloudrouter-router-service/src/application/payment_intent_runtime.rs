use crate::application::{
    EntityUuidGenerator, PaymentAdapterOperation, PaymentCancelPaymentIntentRequest,
    PaymentCapturePaymentIntentRequest, PaymentConfirmPaymentIntentRequest,
    PaymentCreateIntentRequest, PaymentProviderAdapter, PaymentProviderOperationOutcome,
    PaymentProviderRegistry, PaymentProviderRegistryError, PaymentProviderRouteResolver,
    RegistryPaymentProviderRouteResolver, ResolvePaymentProviderRouteQuery,
    ResolvedPaymentProviderRoute,
};
use crate::domain::{DomainError, DomainResult, PaymentMoneyError, positive_major_decimal_to_minor};
use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;

/// Canonical notify business type for a plain order payment (the default
/// when no explicit business type is declared at intent creation).
pub const PAYMENT_NOTIFY_BUSINESS_ORDER: &str = "order";
/// Standard `metadata_json`/`callback_payload` JSON key carrying the business
/// type declared at payment intent creation time.
pub const PAYMENT_NOTIFY_BUSINESS_TYPE_PAYLOAD_KEY: &str = "businessType";

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum PaymentIntentStatus {
    RequiresConfirmation,
    RequiresAction,
    Processing,
    Succeeded,
    Failed,
    Canceled,
}

impl PaymentIntentStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::RequiresConfirmation => "requires_confirmation",
            Self::RequiresAction => "requires_action",
            Self::Processing => "processing",
            Self::Succeeded => "succeeded",
            Self::Failed => "failed",
            Self::Canceled => "canceled",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RuntimeCreatePaymentIntentCommand {
    pub tenant_id: String,
    /// Verified payment-owner organization scope: `"0"` for a `TENANT`
    /// login and the positive organization id for an `ORGANIZATION` login.
    pub organization_id: String,
    pub owner_user_id: String,
    pub merchant_order_no: String,
    pub amount: String,
    pub currency_code: String,
    pub subject: String,
    /// Canonical notify business type (defaults to `order`). The value is
    /// persisted on the payment attempt so the notify pipeline dispatches the
    /// callback to the matching business handler.
    pub business_type: Option<String>,
    /// Explicit notify URL override. When absent, the deployment standard
    /// notify URL (or the provider account metadata) is used.
    pub notify_url: Option<String>,
    /// Optional synchronous return URL override (Alipay page pay).
    pub return_url: Option<String>,
    pub supplier_code: String,
    pub payment_method: Option<String>,
    pub scene: Option<String>,
    pub idempotency_key: String,
    pub requested_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RuntimeConfirmPaymentIntentCommand {
    pub tenant_id: String,
    pub organization_id: String,
    pub payment_intent_id: String,
    pub idempotency_key: String,
    pub requested_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RuntimeCapturePaymentIntentCommand {
    pub tenant_id: String,
    pub organization_id: String,
    pub payment_intent_id: String,
    pub amount: Option<String>,
    pub final_capture: bool,
    pub idempotency_key: String,
    pub requested_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RuntimeCancelPaymentIntentCommand {
    pub tenant_id: String,
    pub organization_id: String,
    pub payment_intent_id: String,
    pub reason: Option<String>,
    pub idempotency_key: String,
    pub requested_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PaymentIntentRuntimeRecord {
    pub id: String,
    pub tenant_id: String,
    pub organization_id: String,
    pub owner_user_id: String,
    pub merchant_order_no: String,
    pub amount: String,
    pub currency_code: String,
    pub subject: String,
    /// Canonical notify business type. Persisted at creation for the callback
    /// dispatch; reloaded records default to the plain `order` type because
    /// operational flows never re-dispatch business fulfillment.
    pub business_type: String,
    pub supplier_code: String,
    pub payment_method: String,
    pub scene: String,
    pub status: PaymentIntentStatus,
    pub idempotency_key: String,
    pub created_at: String,
    pub updated_at: String,
}

/// Creation outcome that carries the provider order response so the API layer
/// can render the normalized next action (e.g. WeChat native or Alipay
/// precreate scan-to-pay QR code) without re-querying the provider.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PaymentIntentCreationResult {
    pub intent: PaymentIntentRuntimeRecord,
    pub provider_outcome: Option<PaymentProviderOperationOutcome>,
    /// Effective notify URL registered with the provider for this intent
    /// (explicit override or the deployment standard URL). Echoed so order
    /// placement observes exactly what the provider will call back on.
    pub notify_url: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PaymentRouteDecisionRecord {
    pub id: String,
    pub tenant_id: String,
    pub organization_id: String,
    pub payment_intent_id: String,
    pub payment_attempt_id: String,
    pub route_rule_id: Option<String>,
    pub account_id: String,
    pub supplier_code: String,
    pub provider_account_id: Option<String>,
    pub method_code: String,
    pub scene_code: String,
    pub currency_code: String,
    pub amount: String,
    pub decision_reason: String,
    pub created_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PaymentOperationAttemptRecord {
    pub id: String,
    pub tenant_id: String,
    pub organization_id: String,
    pub operation_no: String,
    pub supplier_code: String,
    pub operation: PaymentAdapterOperation,
    pub sdkwork_resource_type: String,
    pub sdkwork_resource_id: String,
    pub idempotency_key: String,
    pub request_digest: String,
    pub response_digest: Option<String>,
    pub provider_error_code: Option<String>,
    pub provider_error_message: Option<String>,
    pub status: String,
    pub started_at: String,
    pub completed_at: Option<String>,
}

pub type PaymentIntentRuntimeStoreFuture<'a, T> =
    Pin<Box<dyn Future<Output = DomainResult<T>> + Send + 'a>>;

pub trait PaymentIntentRuntimeStore: Send + Sync {
    fn load_by_idempotency(
        &self,
        tenant_id: String,
        organization_id: String,
        idempotency_key: String,
    ) -> PaymentIntentRuntimeStoreFuture<'_, Option<PaymentIntentRuntimeRecord>>;

    fn load_by_id(
        &self,
        tenant_id: String,
        organization_id: String,
        id: String,
    ) -> PaymentIntentRuntimeStoreFuture<'_, Option<PaymentIntentRuntimeRecord>>;

    fn load_route_decision(
        &self,
        tenant_id: String,
        organization_id: String,
        payment_intent_id: String,
    ) -> PaymentIntentRuntimeStoreFuture<'_, Option<PaymentRouteDecisionRecord>>;

    fn insert_payment_intent(
        &self,
        intent: PaymentIntentRuntimeRecord,
        route_decision: PaymentRouteDecisionRecord,
    ) -> PaymentIntentRuntimeStoreFuture<'_, PaymentIntentRuntimeRecord>;

    /// Persists the outcome of the provider dispatch that follows a durable
    /// intent insert. Success records the intent status plus the normalized
    /// next-action payload; failure records `failed` so a provider error can
    /// never leave an intent silently pending.
    fn record_intent_provider_dispatch(
        &self,
        tenant_id: String,
        organization_id: String,
        intent_id: String,
        status: PaymentIntentStatus,
        next_action_json: Option<String>,
        updated_at: String,
    ) -> PaymentIntentRuntimeStoreFuture<'_, ()>;

    fn insert_operation_attempt(
        &self,
        attempt: PaymentOperationAttemptRecord,
    ) -> PaymentIntentRuntimeStoreFuture<'_, PaymentOperationAttemptRecord>;

    fn finish_operation_attempt(
        &self,
        tenant_id: String,
        organization_id: String,
        id: String,
        status: String,
        response_digest: Option<String>,
        provider_error_code: Option<String>,
        provider_error_message: Option<String>,
        completed_at: String,
    ) -> PaymentIntentRuntimeStoreFuture<'_, PaymentOperationAttemptRecord>;
}

pub struct PaymentIntentRuntimeService<'a, S>
where
    S: PaymentIntentRuntimeStore + ?Sized,
{
    store: &'a S,
    provider_registry: PaymentProviderRegistry,
    route_resolver: Option<Arc<dyn PaymentProviderRouteResolver>>,
    entity_uuid_generator: &'a (dyn EntityUuidGenerator + Send + Sync),
}

impl<'a, S> PaymentIntentRuntimeService<'a, S>
where
    S: PaymentIntentRuntimeStore + ?Sized,
{
    pub fn new(
        store: &'a S,
        provider_registry: PaymentProviderRegistry,
        entity_uuid_generator: &'a (dyn EntityUuidGenerator + Send + Sync),
    ) -> Self {
        Self {
            store,
            provider_registry,
            route_resolver: None,
            entity_uuid_generator,
        }
    }

    pub fn with_route_resolver(
        store: &'a S,
        route_resolver: Arc<dyn PaymentProviderRouteResolver>,
        entity_uuid_generator: &'a (dyn EntityUuidGenerator + Send + Sync),
    ) -> Self {
        Self {
            store,
            provider_registry: PaymentProviderRegistry::empty(),
            route_resolver: Some(route_resolver),
            entity_uuid_generator,
        }
    }

    async fn resolve_create_route(
        &self,
        command: &RuntimeCreatePaymentIntentCommand,
        payment_method: &str,
        scene: &str,
    ) -> DomainResult<ResolvedPaymentProviderRoute> {
        let query = ResolvePaymentProviderRouteQuery {
            tenant_id: command.tenant_id.clone(),
            organization_id: command.organization_id.clone(),
            supplier_code: command.supplier_code.clone(),
            method_code: payment_method.to_owned(),
            scene_code: scene.to_owned(),
            currency_code: command.currency_code.clone(),
            amount: command.amount.clone(),
        };
        match &self.route_resolver {
            Some(resolver) => resolver.resolve_route(query).await,
            None => {
                RegistryPaymentProviderRouteResolver::new(self.provider_registry.clone())
                    .resolve_route(query)
                    .await
            }
        }
    }

    async fn resolve_persisted_adapter(
        &self,
        intent: &PaymentIntentRuntimeRecord,
    ) -> DomainResult<Arc<dyn PaymentProviderAdapter>> {
        if let Some(resolver) = &self.route_resolver {
            let decision = self
                .store
                .load_route_decision(
                    intent.tenant_id.clone(),
                    intent.organization_id.clone(),
                    intent.id.clone(),
                )
                .await?
                .ok_or_else(|| DomainError::not_found("payment route decision was not found"))?;
            resolver.resolve_persisted_route(decision).await
        } else {
            self.provider_registry
                .resolve(&intent.supplier_code)
                .map_err(registry_error)
        }
    }

    pub async fn create_payment_intent(
        &self,
        command: RuntimeCreatePaymentIntentCommand,
    ) -> DomainResult<PaymentIntentCreationResult> {
        validate_create_command(&command)?;
        let business_type = validate_business_type(command.business_type.as_deref())?;
        let canonical_supplier =
            PaymentProviderRegistry::empty().canonical_supplier_code(&command.supplier_code);
        let payment_method = command
            .payment_method
            .clone()
            .unwrap_or_else(|| default_payment_method(&canonical_supplier).to_owned());
        let scene = command.scene.clone().unwrap_or_else(|| "web".to_owned());
        let resolved_route = self
            .resolve_create_route(&command, &payment_method, &scene)
            .await?;
        let adapter = resolved_route.adapter;
        let supplier_code = resolved_route.supplier_code.clone();
        // The notify URL is resolved by the order gateway at checkout (or by
        // the client explicitly); the intent runtime only passes it through.
        let notify_url = command.notify_url.clone();

        if let Some(existing) = self
            .store
            .load_by_idempotency(
                command.tenant_id.clone(),
                command.organization_id.clone(),
                command.idempotency_key.clone(),
            )
            .await?
        {
            return Ok(PaymentIntentCreationResult {
                intent: existing,
                provider_outcome: None,
                notify_url,
            });
        }

        let intent_id = self.entity_uuid_generator.generate_entity_uuid()?;
        let payment_attempt_id = self.entity_uuid_generator.generate_entity_uuid()?;
        let route_decision_id = self.entity_uuid_generator.generate_entity_uuid()?;
        let intent = PaymentIntentRuntimeRecord {
            id: intent_id.clone(),
            tenant_id: command.tenant_id.clone(),
            organization_id: command.organization_id.clone(),
            owner_user_id: command.owner_user_id.clone(),
            merchant_order_no: command.merchant_order_no.clone(),
            amount: command.amount.clone(),
            currency_code: command.currency_code.clone(),
            subject: command.subject.clone(),
            business_type: business_type.clone(),
            supplier_code: supplier_code.clone(),
            payment_method: payment_method.clone(),
            scene: scene.clone(),
            status: PaymentIntentStatus::RequiresConfirmation,
            idempotency_key: command.idempotency_key.clone(),
            created_at: command.requested_at.clone(),
            updated_at: command.requested_at.clone(),
        };
        let decision_reason = if resolved_route.route_rule_id.is_some() {
            "route_rule_resolved".to_owned()
        } else {
            "standard_provider_requested".to_owned()
        };
        let route_decision = PaymentRouteDecisionRecord {
            id: route_decision_id,
            tenant_id: command.tenant_id.clone(),
            organization_id: command.organization_id.clone(),
            payment_intent_id: intent_id,
            payment_attempt_id,
            route_rule_id: resolved_route.route_rule_id,
            account_id: resolved_route.account_id,
            supplier_code: supplier_code.clone(),
            provider_account_id: Some(resolved_route.provider_account_id),
            method_code: payment_method.clone(),
            scene_code: scene.clone(),
            currency_code: command.currency_code.clone(),
            amount: command.amount.clone(),
            decision_reason,
            created_at: command.requested_at.clone(),
        };

        // Real provider adapters (sandbox_only = false) place the order at
        // creation time so the response carries the normalized next action
        // (WeChat native code_url, Alipay precreate qr_code) for scan-to-pay.
        // Sandbox registry entries never place a provider order.
        //
        // The intent row is durably inserted BEFORE the provider call: a
        // crash or provider error then leaves an auditable local fact (and a
        // compensating `failed` status) instead of a live provider order with
        // no local record. A lost insert race surfaces as a typed conflict,
        // in which case the concurrent winner's record is replayed and no
        // second provider order is placed.
        let mut intent = match self
            .store
            .insert_payment_intent(intent, route_decision)
            .await
        {
            Ok(intent) => intent,
            Err(error) if error.is_conflict() => {
                let existing = self
                    .store
                    .load_by_idempotency(
                        command.tenant_id.clone(),
                        command.organization_id.clone(),
                        command.idempotency_key.clone(),
                    )
                    .await?
                    .ok_or(error)?;
                return Ok(PaymentIntentCreationResult {
                    intent: existing,
                    provider_outcome: None,
                    notify_url,
                });
            }
            Err(error) => return Err(error),
        };

        let provider_outcome = if adapter.capabilities().sandbox_only {
            None
        } else {
            let attempt = self
                .store
                .insert_operation_attempt(self.operation_attempt(
                    &intent,
                    PaymentAdapterOperation::CreatePaymentIntent,
                    &command.idempotency_key,
                    &command.requested_at,
                )?)
                .await?;
            match adapter
                .create_payment_intent(PaymentCreateIntentRequest {
                    tenant_id: command.tenant_id.parse::<i64>().ok(),
                    merchant_order_no: Some(command.merchant_order_no.clone()),
                    amount_minor: Some(
                        positive_major_decimal_to_minor(&command.amount, &command.currency_code)
                            .map_err(money_error)?,
                    ),
                    currency: Some(command.currency_code.clone()),
                    notify_url: notify_url.clone(),
                    return_url: command.return_url.clone(),
                    metadata: serde_json::json!({
                        "description": command.subject.clone(),
                        "subject": command.subject.clone(),
                        "payment_method": payment_method.clone(),
                        "scene": scene.clone(),
                        "idempotency_key": command.idempotency_key.clone(),
                    }),
                })
                .await
            {
                Ok(outcome) => {
                    let _ = self
                        .store
                        .finish_operation_attempt(
                            intent.tenant_id.clone(),
                            intent.organization_id.clone(),
                            attempt.id.clone(),
                            "SUCCESS".to_owned(),
                            Some(format!("{outcome:?}")),
                            None,
                            None,
                            command.requested_at.clone(),
                        )
                        .await?;
                    // The provider order is live and waits for the payer's
                    // action: record it durably instead of keeping the
                    // outcome in-process only.
                    self.store
                        .record_intent_provider_dispatch(
                            intent.tenant_id.clone(),
                            intent.organization_id.clone(),
                            intent.id.clone(),
                            PaymentIntentStatus::RequiresAction,
                            Some(outcome.payload.to_string()),
                            command.requested_at.clone(),
                        )
                        .await?;
                    // The returned intent is the durable read model the caller
                    // receives. Keep it in lockstep with the provider-dispatch
                    // transition just persisted; otherwise the purchase response
                    // says `requires_confirmation` even though the provider order
                    // is live and the database already says `requires_action`.
                    intent.status = PaymentIntentStatus::RequiresAction;
                    intent.updated_at = command.requested_at.clone();
                    Some(outcome)
                }
                Err(error) => {
                    let _ = self
                        .store
                        .finish_operation_attempt(
                            intent.tenant_id.clone(),
                            intent.organization_id.clone(),
                            attempt.id.clone(),
                            "FAILED".to_owned(),
                            None,
                            Some("provider_request_failed".to_owned()),
                            Some(error.to_string()),
                            command.requested_at.clone(),
                        )
                        .await?;
                    self.store
                        .record_intent_provider_dispatch(
                            intent.tenant_id.clone(),
                            intent.organization_id.clone(),
                            intent.id.clone(),
                            PaymentIntentStatus::Failed,
                            None,
                            command.requested_at.clone(),
                        )
                        .await?;
                    return Err(registry_error(error));
                }
            }
        };

        Ok(PaymentIntentCreationResult {
            intent,
            provider_outcome,
            notify_url,
        })
    }

    pub async fn confirm_payment_intent(
        &self,
        command: RuntimeConfirmPaymentIntentCommand,
    ) -> DomainResult<PaymentIntentRuntimeRecord> {
        validate_confirm_command(&command)?;
        let intent = self
            .store
            .load_by_id(
                command.tenant_id.clone(),
                command.organization_id.clone(),
                command.payment_intent_id.clone(),
            )
            .await?
            .ok_or_else(|| DomainError::not_found("payment intent was not found"))?;
        let adapter = self.resolve_persisted_adapter(&intent).await?;
        let attempt = self
            .store
            .insert_operation_attempt(self.operation_attempt(
                &intent,
                PaymentAdapterOperation::ConfirmPaymentIntent,
                &command.idempotency_key,
                &command.requested_at,
            )?)
            .await?;

        match adapter
            .confirm_payment_intent(PaymentConfirmPaymentIntentRequest {
                payment_intent_id: Some(intent.id.clone()),
                metadata: serde_json::json!({
                    "idempotency_key": command.idempotency_key.clone(),
                }),
            })
            .await
        {
            Ok(outcome) => {
                let _ = self
                    .store
                    .finish_operation_attempt(
                        attempt.tenant_id.clone(),
                        attempt.organization_id.clone(),
                        attempt.id.clone(),
                        "SUCCESS".to_owned(),
                        Some(format!("{outcome:?}")),
                        None,
                        None,
                        command.requested_at.clone(),
                    )
                    .await?;
                Ok(intent)
            }
            Err(error) => {
                let _ = self
                    .store
                    .finish_operation_attempt(
                        attempt.tenant_id.clone(),
                        attempt.organization_id.clone(),
                        attempt.id.clone(),
                        "FAILED".to_owned(),
                        None,
                        Some("unsupported_capability".to_owned()),
                        Some(error.to_string()),
                        command.requested_at.clone(),
                    )
                    .await?;
                Err(registry_error(error))
            }
        }
    }

    pub async fn capture_payment_intent(
        &self,
        command: RuntimeCapturePaymentIntentCommand,
    ) -> DomainResult<PaymentIntentRuntimeRecord> {
        validate_capture_command(&command)?;
        let intent = self
            .store
            .load_by_id(
                command.tenant_id.clone(),
                command.organization_id.clone(),
                command.payment_intent_id.clone(),
            )
            .await?
            .ok_or_else(|| DomainError::not_found("payment intent was not found"))?;
        let capture_amount_minor = command
            .amount
            .as_deref()
            .map(|amount| {
                positive_major_decimal_to_minor(amount, &intent.currency_code).map_err(money_error)
            })
            .transpose()?;
        let adapter = self.resolve_persisted_adapter(&intent).await?;
        let attempt = self
            .store
            .insert_operation_attempt(self.operation_attempt(
                &intent,
                PaymentAdapterOperation::CapturePaymentIntent,
                &command.idempotency_key,
                &command.requested_at,
            )?)
            .await?;

        match adapter
            .capture_payment_intent(PaymentCapturePaymentIntentRequest {
                payment_intent_id: Some(intent.id.clone()),
                amount_minor: capture_amount_minor,
                metadata: serde_json::json!({
                    "idempotency_key": command.idempotency_key.clone(),
                }),
            })
            .await
        {
            Ok(outcome) => {
                let _ = self
                    .store
                    .finish_operation_attempt(
                        attempt.tenant_id.clone(),
                        attempt.organization_id.clone(),
                        attempt.id.clone(),
                        "SUCCESS".to_owned(),
                        Some(format!("{outcome:?}")),
                        None,
                        None,
                        command.requested_at.clone(),
                    )
                    .await?;
                Ok(intent)
            }
            Err(error) => {
                let _ = self
                    .store
                    .finish_operation_attempt(
                        attempt.tenant_id.clone(),
                        attempt.organization_id.clone(),
                        attempt.id.clone(),
                        "FAILED".to_owned(),
                        None,
                        Some("unsupported_capability".to_owned()),
                        Some(error.to_string()),
                        command.requested_at.clone(),
                    )
                    .await?;
                Err(registry_error(error))
            }
        }
    }

    pub async fn cancel_payment_intent(
        &self,
        command: RuntimeCancelPaymentIntentCommand,
    ) -> DomainResult<PaymentIntentRuntimeRecord> {
        validate_cancel_command(&command)?;
        let intent = self
            .store
            .load_by_id(
                command.tenant_id.clone(),
                command.organization_id.clone(),
                command.payment_intent_id.clone(),
            )
            .await?
            .ok_or_else(|| DomainError::not_found("payment intent was not found"))?;
        let adapter = self.resolve_persisted_adapter(&intent).await?;
        let attempt = self
            .store
            .insert_operation_attempt(self.operation_attempt(
                &intent,
                PaymentAdapterOperation::CancelPaymentIntent,
                &command.idempotency_key,
                &command.requested_at,
            )?)
            .await?;

        match adapter
            .cancel_payment_intent(PaymentCancelPaymentIntentRequest {
                payment_intent_id: Some(intent.id.clone()),
                reason: command.reason.clone(),
                metadata: serde_json::json!({
                    "idempotency_key": command.idempotency_key.clone(),
                }),
            })
            .await
        {
            Ok(outcome) => {
                let _ = self
                    .store
                    .finish_operation_attempt(
                        attempt.tenant_id.clone(),
                        attempt.organization_id.clone(),
                        attempt.id.clone(),
                        "SUCCESS".to_owned(),
                        Some(format!("{outcome:?}")),
                        None,
                        None,
                        command.requested_at.clone(),
                    )
                    .await?;
                Ok(intent)
            }
            Err(error) => {
                let _ = self
                    .store
                    .finish_operation_attempt(
                        attempt.tenant_id.clone(),
                        attempt.organization_id.clone(),
                        attempt.id.clone(),
                        "FAILED".to_owned(),
                        None,
                        Some("unsupported_capability".to_owned()),
                        Some(error.to_string()),
                        command.requested_at.clone(),
                    )
                    .await?;
                Err(registry_error(error))
            }
        }
    }

    fn operation_attempt(
        &self,
        intent: &PaymentIntentRuntimeRecord,
        operation: PaymentAdapterOperation,
        idempotency_key: &str,
        requested_at: &str,
    ) -> DomainResult<PaymentOperationAttemptRecord> {
        let id = self.entity_uuid_generator.generate_entity_uuid()?;
        Ok(PaymentOperationAttemptRecord {
            operation_no: id.clone(),
            id,
            tenant_id: intent.tenant_id.clone(),
            organization_id: intent.organization_id.clone(),
            supplier_code: intent.supplier_code.clone(),
            operation,
            sdkwork_resource_type: "payment_intent".to_owned(),
            sdkwork_resource_id: intent.id.clone(),
            idempotency_key: idempotency_key.to_owned(),
            request_digest: format!(
                "{}:{}:{}",
                intent.supplier_code,
                operation.as_code(),
                idempotency_key
            ),
            response_digest: None,
            provider_error_code: None,
            provider_error_message: None,
            status: "RECEIVED".to_owned(),
            started_at: requested_at.to_owned(),
            completed_at: None,
        })
    }
}

impl PaymentAdapterOperation {
    pub fn as_code(self) -> &'static str {
        match self {
            Self::Capabilities => "capabilities",
            Self::CreatePaymentIntent => "create_payment_intent",
            Self::ConfirmPaymentIntent => "confirm_payment_intent",
            Self::CapturePaymentIntent => "capture_payment_intent",
            Self::CancelPaymentIntent => "cancel_payment_intent",
            Self::CreateRefund => "create_refund",
            Self::QueryRefund => "query_refund",
            Self::CancelRefund => "cancel_refund",
            Self::VerifyWebhook => "verify_webhook",
            Self::NormalizeWebhook => "normalize_webhook",
            Self::DownloadStatement => "download_statement",
            Self::ParseStatement => "parse_statement",
            Self::InvokeNativeOperation => "invoke_native_operation",
        }
    }
}

/// Resolves the canonical notify business type from the create command.
/// Business types must be lowercase snake-case tokens (`^[a-z][a-z0-9_]{0,63}$`)
/// so they stay safe as JSON keys, URL segments, and registry keys. Absent
/// values default to the plain `order` business; invalid values are rejected
/// so business fulfillment can never be silently mis-routed.
fn validate_business_type(business_type: Option<&str>) -> DomainResult<String> {
    let Some(business_type) = business_type
        .map(str::trim)
        .filter(|value| !value.is_empty())
    else {
        return Ok(PAYMENT_NOTIFY_BUSINESS_ORDER.to_owned());
    };
    let valid = business_type.len() <= 64
        && business_type
            .chars()
            .next()
            .is_some_and(|character| character.is_ascii_lowercase())
        && business_type.chars().all(|character| {
            character.is_ascii_lowercase() || character.is_ascii_digit() || character == '_'
        });
    if valid {
        Ok(business_type.to_owned())
    } else {
        Err(DomainError::new(
            "payment business_type must match ^[a-z][a-z0-9_]{0,63}$",
        ))
    }
}

fn validate_create_command(command: &RuntimeCreatePaymentIntentCommand) -> DomainResult<()> {
    require_non_empty("tenant_id", &command.tenant_id)?;
    validate_organization_scope(&command.organization_id)?;
    require_non_empty("owner_user_id", &command.owner_user_id)?;
    require_non_empty("merchant_order_no", &command.merchant_order_no)?;
    require_non_empty("amount", &command.amount)?;
    require_non_empty("currency_code", &command.currency_code)?;
    require_non_empty("subject", &command.subject)?;
    require_non_empty("supplier_code", &command.supplier_code)?;
    require_non_empty("idempotency_key", &command.idempotency_key)?;
    require_non_empty("requested_at", &command.requested_at)?;
    if command.currency_code.len() != 3
        || !command
            .currency_code
            .chars()
            .all(|ch| ch.is_ascii_uppercase())
    {
        return Err(DomainError::new("payment currency_code must be ISO 4217"));
    }
    positive_major_decimal_to_minor(&command.amount, &command.currency_code).map_err(money_error)?;
    Ok(())
}

fn validate_confirm_command(command: &RuntimeConfirmPaymentIntentCommand) -> DomainResult<()> {
    require_non_empty("tenant_id", &command.tenant_id)?;
    validate_organization_scope(&command.organization_id)?;
    require_non_empty("payment_intent_id", &command.payment_intent_id)?;
    require_non_empty("idempotency_key", &command.idempotency_key)?;
    require_non_empty("requested_at", &command.requested_at)
}

fn validate_capture_command(command: &RuntimeCapturePaymentIntentCommand) -> DomainResult<()> {
    require_non_empty("tenant_id", &command.tenant_id)?;
    validate_organization_scope(&command.organization_id)?;
    require_non_empty("payment_intent_id", &command.payment_intent_id)?;
    require_non_empty("idempotency_key", &command.idempotency_key)?;
    require_non_empty("requested_at", &command.requested_at)
}

fn validate_cancel_command(command: &RuntimeCancelPaymentIntentCommand) -> DomainResult<()> {
    require_non_empty("tenant_id", &command.tenant_id)?;
    validate_organization_scope(&command.organization_id)?;
    require_non_empty("payment_intent_id", &command.payment_intent_id)?;
    require_non_empty("idempotency_key", &command.idempotency_key)?;
    require_non_empty("requested_at", &command.requested_at)
}

fn require_non_empty(field: &str, value: &str) -> DomainResult<()> {
    if value.trim().is_empty() {
        Err(DomainError::new(format!(
            "payment {field} must not be empty"
        )))
    } else {
        Ok(())
    }
}

/// Payment ownership requires a concrete organization scope: `"0"` for a
/// `TENANT` login or a canonical positive organization id for an
/// `ORGANIZATION` login. Absent, wildcard, or non-canonical scopes fail closed.
pub(crate) fn validate_organization_scope(organization_id: &str) -> DomainResult<()> {
    let canonical = !organization_id.is_empty()
        && organization_id == organization_id.trim()
        && organization_id.bytes().all(|byte| byte.is_ascii_digit())
        && (organization_id == "0" || !organization_id.starts_with('0'));
    if !canonical {
        return Err(DomainError::new(
            "payment organization_id must be a concrete canonical scope id",
        ));
    }
    Ok(())
}

fn default_payment_method(supplier_code: &str) -> &'static str {
    match supplier_code {
        "wechat_pay" => "wechat_jsapi",
        "alipay" => "alipay_page",
        "paypal" => "paypal_checkout",
        "apple_pay" => "apple_pay",
        "google_pay" => "google_pay",
        _ => "card",
    }
}

fn money_error(error: PaymentMoneyError) -> DomainError {
    DomainError::new(error.to_string())
}

fn registry_error(error: PaymentProviderRegistryError) -> DomainError {
    DomainError::new(error.to_string())
}
