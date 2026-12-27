use sqlx::{PgPool, Row};

use crate::application::{
    PaymentIntentRuntimeRecord, PaymentIntentRuntimeStore, PaymentIntentRuntimeStoreFuture,
    PaymentIntentStatus, PaymentOperationAttemptRecord, PaymentRefundAttemptRecord,
    PaymentRefundEventRecord, PaymentRefundItemRecord, PaymentRefundRuntimeRecord,
    PaymentRefundRuntimeStore, PaymentRefundRuntimeStoreFuture, PaymentRefundStatus,
    PaymentRouteDecisionRecord, PAYMENT_NOTIFY_BUSINESS_ORDER,
    PAYMENT_NOTIFY_BUSINESS_TYPE_PAYLOAD_KEY,
};
use crate::domain::{
    minor_to_major_decimal, positive_major_decimal_to_minor, DomainError, DomainResult,
    PaymentMoneyError,
};

#[derive(Debug, Clone)]
pub struct PostgresPaymentIntentRuntimeStore {
    pool: PgPool,
}

impl PostgresPaymentIntentRuntimeStore {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl PaymentIntentRuntimeStore for PostgresPaymentIntentRuntimeStore {
    fn load_by_idempotency(
        &self,
        tenant_id: String,
        organization_id: String,
        idempotency_key: String,
    ) -> PaymentIntentRuntimeStoreFuture<'_, Option<PaymentIntentRuntimeRecord>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            load_intent_by_idempotency(&pool, &tenant_id, &organization_id, &idempotency_key).await
        })
    }

    fn load_by_id(
        &self,
        tenant_id: String,
        organization_id: String,
        id: String,
    ) -> PaymentIntentRuntimeStoreFuture<'_, Option<PaymentIntentRuntimeRecord>> {
        let pool = self.pool.clone();
        Box::pin(async move { load_intent_by_id(&pool, &tenant_id, &organization_id, &id).await })
    }

    fn load_route_decision(
        &self,
        tenant_id: String,
        organization_id: String,
        payment_intent_id: String,
    ) -> PaymentIntentRuntimeStoreFuture<'_, Option<PaymentRouteDecisionRecord>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            load_route_decision(&pool, &tenant_id, &organization_id, &payment_intent_id).await
        })
    }

    fn insert_payment_intent(
        &self,
        intent: PaymentIntentRuntimeRecord,
        route_decision: PaymentRouteDecisionRecord,
    ) -> PaymentIntentRuntimeStoreFuture<'_, PaymentIntentRuntimeRecord> {
        let pool = self.pool.clone();
        Box::pin(async move { insert_payment_intent(&pool, intent, route_decision).await })
    }

    fn record_intent_provider_dispatch(
        &self,
        tenant_id: String,
        organization_id: String,
        intent_id: String,
        status: PaymentIntentStatus,
        next_action_json: Option<String>,
        updated_at: String,
    ) -> PaymentIntentRuntimeStoreFuture<'_, ()> {
        let pool = self.pool.clone();
        Box::pin(async move {
            record_intent_provider_dispatch(
                &pool,
                &tenant_id,
                &organization_id,
                &intent_id,
                status,
                next_action_json,
                &updated_at,
            )
            .await
        })
    }

    fn insert_operation_attempt(
        &self,
        attempt: PaymentOperationAttemptRecord,
    ) -> PaymentIntentRuntimeStoreFuture<'_, PaymentOperationAttemptRecord> {
        let pool = self.pool.clone();
        Box::pin(async move { insert_operation_attempt(&pool, attempt).await })
    }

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
    ) -> PaymentIntentRuntimeStoreFuture<'_, PaymentOperationAttemptRecord> {
        let pool = self.pool.clone();
        Box::pin(async move {
            finish_operation_attempt(
                &pool,
                &tenant_id,
                &organization_id,
                &id,
                &status,
                response_digest,
                provider_error_code,
                provider_error_message,
                &completed_at,
            )
            .await
        })
    }
}

impl PaymentRefundRuntimeStore for PostgresPaymentIntentRuntimeStore {
    fn load_refund_by_idempotency(
        &self,
        tenant_id: String,
        organization_id: String,
        idempotency_key: String,
    ) -> PaymentRefundRuntimeStoreFuture<'_, Option<PaymentRefundRuntimeRecord>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            load_refund_by_idempotency(&pool, &tenant_id, &organization_id, &idempotency_key).await
        })
    }

    fn load_refund_by_id(
        &self,
        tenant_id: String,
        organization_id: String,
        id: String,
    ) -> PaymentRefundRuntimeStoreFuture<'_, Option<PaymentRefundRuntimeRecord>> {
        let pool = self.pool.clone();
        Box::pin(async move { load_refund_by_id(&pool, &tenant_id, &organization_id, &id).await })
    }

    fn insert_refund(
        &self,
        refund: PaymentRefundRuntimeRecord,
        attempt: PaymentRefundAttemptRecord,
        items: Vec<PaymentRefundItemRecord>,
    ) -> PaymentRefundRuntimeStoreFuture<'_, PaymentRefundRuntimeRecord> {
        let pool = self.pool.clone();
        Box::pin(async move { insert_refund(&pool, refund, attempt, items).await })
    }

    fn finish_refund_attempt(
        &self,
        tenant_id: String,
        organization_id: String,
        id: String,
        status: String,
        provider_refund_id: Option<String>,
        failure_code: Option<String>,
        failure_message: Option<String>,
        finished_at: String,
    ) -> PaymentRefundRuntimeStoreFuture<'_, PaymentRefundAttemptRecord> {
        let pool = self.pool.clone();
        Box::pin(async move {
            finish_refund_attempt(
                &pool,
                &tenant_id,
                &organization_id,
                &id,
                &status,
                provider_refund_id,
                failure_code,
                failure_message,
                &finished_at,
            )
            .await
        })
    }

    fn finish_refund(
        &self,
        tenant_id: String,
        organization_id: String,
        id: String,
        status: PaymentRefundStatus,
        updated_at: String,
        event: PaymentRefundEventRecord,
    ) -> PaymentRefundRuntimeStoreFuture<'_, PaymentRefundRuntimeRecord> {
        let pool = self.pool.clone();
        Box::pin(async move {
            finish_refund(
                &pool,
                &tenant_id,
                &organization_id,
                &id,
                status,
                &updated_at,
                event,
            )
            .await
        })
    }
}

async fn load_intent_by_idempotency(
    pool: &PgPool,
    tenant_id: &str,
    organization_id: &str,
    idempotency_key: &str,
) -> DomainResult<Option<PaymentIntentRuntimeRecord>> {
    require_organization_scope_id(organization_id)?;
    let row = sqlx::query(
        r#"
        SELECT id, tenant_id, organization_id, owner_user_id, merchant_order_no, subject,
               supplier_code, payment_method, scene_code, CAST(amount AS TEXT) AS amount_minor,
               currency_code, status,
               idempotency_key, created_at::text AS created_at,
               updated_at::text AS updated_at
        FROM commerce_payment_intent
        WHERE tenant_id = $1
          AND organization_id = $2
          AND idempotency_key = $3
        LIMIT 1
        "#,
    )
    .bind(tenant_id)
    .bind(organization_id)
    .bind(idempotency_key)
    .fetch_optional(pool)
    .await
    .map_err(|error| store_error("failed to load payment intent by idempotency", error))?;
    row.map(|row| intent_from_row(&row)).transpose()
}

async fn load_intent_by_id(
    pool: &PgPool,
    tenant_id: &str,
    organization_id: &str,
    id: &str,
) -> DomainResult<Option<PaymentIntentRuntimeRecord>> {
    require_organization_scope_id(organization_id)?;
    let row = sqlx::query(
        r#"
        SELECT id, tenant_id, organization_id, owner_user_id, merchant_order_no, subject,
               supplier_code, payment_method, scene_code, CAST(amount AS TEXT) AS amount_minor,
               currency_code, status,
               idempotency_key, created_at::text AS created_at,
               updated_at::text AS updated_at
        FROM commerce_payment_intent
        WHERE tenant_id = $1
          AND organization_id = $2
          AND id = $3
        LIMIT 1
        "#,
    )
    .bind(tenant_id)
    .bind(organization_id)
    .bind(id)
    .fetch_optional(pool)
    .await
    .map_err(|error| store_error("failed to load payment intent by id", error))?;
    row.map(|row| intent_from_row(&row)).transpose()
}

async fn load_route_decision(
    pool: &PgPool,
    tenant_id: &str,
    organization_id: &str,
    payment_intent_id: &str,
) -> DomainResult<Option<PaymentRouteDecisionRecord>> {
    require_organization_scope_id(organization_id)?;
    let row = sqlx::query(
        r#"
        SELECT id, tenant_id, organization_id, payment_intent_id, payment_attempt_id,
               route_rule_id, account_id, supplier_code, provider_account_id, method_code,
               scene_code, currency_code, CAST(amount AS TEXT) AS amount,
               decision_reason, created_at::text AS created_at
        FROM commerce_payment_route_decision
        WHERE tenant_id = $1
          AND organization_id = $2
          AND payment_intent_id = $3
        ORDER BY created_at DESC, id DESC
        LIMIT 1
        "#,
    )
    .bind(tenant_id)
    .bind(organization_id)
    .bind(payment_intent_id)
    .fetch_optional(pool)
    .await
    .map_err(|error| store_error("failed to load payment route decision", error))?;
    Ok(row.map(|row| PaymentRouteDecisionRecord {
        id: string_cell(&row, "id"),
        tenant_id: string_cell(&row, "tenant_id"),
        organization_id: string_cell(&row, "organization_id"),
        payment_intent_id: string_cell(&row, "payment_intent_id"),
        payment_attempt_id: string_cell(&row, "payment_attempt_id"),
        route_rule_id: optional_string_cell(&row, "route_rule_id"),
        account_id: string_cell(&row, "account_id"),
        supplier_code: string_cell(&row, "supplier_code"),
        provider_account_id: optional_string_cell(&row, "provider_account_id"),
        method_code: string_cell(&row, "method_code"),
        scene_code: string_cell(&row, "scene_code"),
        currency_code: string_cell(&row, "currency_code"),
        amount: string_cell(&row, "amount"),
        decision_reason: string_cell(&row, "decision_reason"),
        created_at: string_cell(&row, "created_at"),
    }))
}

async fn insert_payment_intent(
    pool: &PgPool,
    intent: PaymentIntentRuntimeRecord,
    route_decision: PaymentRouteDecisionRecord,
) -> DomainResult<PaymentIntentRuntimeRecord> {
    // The federated `commerce_payment_intent.amount` is a BIGINT integer minor
    // unit. Convert the API's decimal-major string exactly once here; binding
    // the decimal string and casting in SQL would round 9.99 to 10.
    require_organization_scope_id(&intent.organization_id)?;
    require_organization_scope_id(&route_decision.organization_id)?;
    if route_decision.tenant_id != intent.tenant_id
        || route_decision.organization_id != intent.organization_id
    {
        return Err(DomainError::new(
            "payment route decision scope must match the payment intent",
        ));
    }
    let amount_minor = positive_major_decimal_to_minor(&intent.amount, &intent.currency_code)
        .map_err(money_error)?;
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin payment intent transaction", error))?;
    // ON CONFLICT DO NOTHING turns the owner-inclusive idempotency arbiter
    // (tenant_id, organization_id, idempotency_key) into an atomic dedupe: a
    // lost insert race is reported as a typed conflict so the caller can
    // replay the winner's record instead of double-placing a provider order.
    // The federated `sdkwork-payment` shape declares `payment_intent_no` as
    // NOT NULL with a tenant-scoped unique index, and CloudRouter never used to
    // set it. The merchant order number is unique per tenant and is the
    // operator-facing reference for this attempt, so it is the stable value.
    // The remaining runtime-only columns still require the owning module's
    // forward shape (tracked in docs/audit/REMEDIATION-2026-10-21.md §3.1).
    let inserted_rows = sqlx::query(
        r#"
        INSERT INTO commerce_payment_intent
            (id, tenant_id, organization_id, owner_user_id, order_id, merchant_order_no, subject, provider, supplier_code, provider_code, payment_method, scene_code, amount, currency_code, status, request_no, idempotency_key, metadata_json, provider_native_json, next_action_json, created_at, updated_at, payment_intent_no)
        VALUES
            ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9, $10, $11, $12, $13, $14, $15, $16, $17::jsonb, NULL, NULL, $18::timestamptz, $19::timestamptz, $20)
        ON CONFLICT DO NOTHING
        "#,
    )
    .bind(&intent.id)
    .bind(&intent.tenant_id)
    .bind(&intent.organization_id)
    .bind(&intent.owner_user_id)
    .bind(&intent.merchant_order_no)
    .bind(&intent.merchant_order_no)
    .bind(&intent.subject)
    .bind(&intent.supplier_code)
    .bind(&intent.supplier_code)
    .bind(&intent.payment_method)
    .bind(&intent.scene)
    .bind(amount_minor)
    .bind(&intent.currency_code)
    .bind(intent.status.as_str())
    .bind(&intent.merchant_order_no)
    .bind(&intent.idempotency_key)
    .bind(payment_intent_metadata(&intent))
    .bind(&intent.created_at)
    .bind(&intent.updated_at)
    .bind(&intent.merchant_order_no)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to insert payment intent", error))?
    .rows_affected();
    if inserted_rows == 0 {
        return Err(DomainError::conflict(
            "payment intent idempotency key already exists",
        ));
    }
    sqlx::query(
        r#"
        INSERT INTO commerce_payment_attempt
            (id, tenant_id, organization_id, owner_user_id, payment_intent_id, order_id, provider, out_trade_no, amount, currency_code, status, callback_payload, created_at, paid_at, updated_at, payment_method, provider_code, idempotency_key)
        VALUES
            ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::timestamptz, NULL, $14::timestamptz, $15, $16, $17)
        "#,
    )
    .bind(&route_decision.payment_attempt_id)
    .bind(&intent.tenant_id)
    .bind(&intent.organization_id)
    .bind(&intent.owner_user_id)
    .bind(&intent.id)
    .bind(&intent.merchant_order_no)
    .bind(&intent.supplier_code)
    .bind(&intent.merchant_order_no)
    .bind(amount_minor)
    .bind(&intent.currency_code)
    .bind(intent.status.as_str())
    .bind(payment_attempt_callback_payload(&intent))
    .bind(&intent.created_at)
    .bind(&intent.updated_at)
    .bind(&intent.payment_method)
    .bind(&intent.supplier_code)
    .bind(&intent.idempotency_key)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to insert payment attempt", error))?;
    sqlx::query(
        r#"
        INSERT INTO commerce_payment_route_decision
            (id, tenant_id, organization_id, payment_intent_id, payment_attempt_id, route_rule_id, account_id, supplier_code, provider_account_id, method_code, scene_code, country_code, currency_code, amount, risk_level, decision_reason, fallback_from_account_id, created_at)
        VALUES
            ($1, $2, $3, $4, $5, $15, $6, $7, $8, $9, $10, NULL, $11, $12, NULL, $13, NULL, $14::timestamptz)
        "#,
    )
    .bind(&route_decision.id)
    .bind(&route_decision.tenant_id)
    .bind(&route_decision.organization_id)
    .bind(&route_decision.payment_intent_id)
    .bind(&route_decision.payment_attempt_id)
    .bind(&route_decision.account_id)
    .bind(&route_decision.supplier_code)
    .bind(route_decision.provider_account_id.as_deref())
    .bind(&route_decision.method_code)
    .bind(&route_decision.scene_code)
    .bind(&route_decision.currency_code)
    .bind(&route_decision.amount)
    .bind(&route_decision.decision_reason)
    .bind(&route_decision.created_at)
    .bind(route_decision.route_rule_id.as_deref())
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to insert payment route decision", error))?;
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit payment intent transaction", error))?;
    Ok(intent)
}

/// Persists the provider dispatch outcome for an intent that was durably
/// inserted before the provider call. Success records the terminal intent
/// status plus the normalized next action payload; failure records `failed`
/// so no intent row is left silently pending on a provider error.
async fn record_intent_provider_dispatch(
    pool: &PgPool,
    tenant_id: &str,
    organization_id: &str,
    intent_id: &str,
    status: PaymentIntentStatus,
    next_action_json: Option<String>,
    updated_at: &str,
) -> DomainResult<()> {
    require_organization_scope_id(organization_id)?;
    sqlx::query(
        r#"
        UPDATE commerce_payment_intent
        SET status = $1,
            next_action_json = $2,
            updated_at = $3::timestamptz
        WHERE tenant_id = $4
          AND organization_id = $5
          AND id = $6
          AND status NOT IN ('succeeded', 'failed', 'canceled')
        "#,
    )
    .bind(status.as_str())
    .bind(next_action_json.as_deref())
    .bind(updated_at)
    .bind(tenant_id)
    .bind(organization_id)
    .bind(intent_id)
    .execute(pool)
    .await
    .map_err(|error| store_error("failed to record payment intent provider dispatch", error))?;
    Ok(())
}

/// Standard `commerce_payment_intent.metadata_json` payload. The business
/// type is the canonical notify dispatch key; keeping it in the intent JSON
/// makes the payment fact self-describing without a dedicated column.
fn payment_intent_metadata(intent: &PaymentIntentRuntimeRecord) -> String {
    serde_json::json!({
        PAYMENT_NOTIFY_BUSINESS_TYPE_PAYLOAD_KEY: intent.business_type,
    })
    .to_string()
}

/// Standard `commerce_payment_attempt.callback_payload` payload. The notify
/// pipeline reads `businessType` from this JSON text to dispatch the callback
/// to the business handler registered for the type.
fn payment_attempt_callback_payload(intent: &PaymentIntentRuntimeRecord) -> String {
    serde_json::json!({
        PAYMENT_NOTIFY_BUSINESS_TYPE_PAYLOAD_KEY: intent.business_type,
    })
    .to_string()
}

async fn insert_operation_attempt(
    pool: &PgPool,
    attempt: PaymentOperationAttemptRecord,
) -> DomainResult<PaymentOperationAttemptRecord> {
    require_organization_scope_id(&attempt.organization_id)?;
    sqlx::query(
        r#"
        INSERT INTO commerce_payment_operation_attempt
            (id, tenant_id, organization_id, operation_no, supplier_code, provider_account_id, account_id, operation_code, sdkwork_resource_type, sdkwork_resource_id, idempotency_key, request_digest, response_digest, native_request_id, native_trade_id, native_refund_id, http_status, provider_error_code, provider_error_message, retryable, status, started_at, completed_at, created_at)
        VALUES
            ($1, $2, $3, $4, $5, NULL, NULL, $6, $7, $8, $9, $10, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, $11, $12::timestamptz, NULL, $13::timestamptz)
        "#,
    )
    .bind(&attempt.id)
    .bind(&attempt.tenant_id)
    .bind(&attempt.organization_id)
    .bind(&attempt.operation_no)
    .bind(&attempt.supplier_code)
    .bind(attempt.operation.as_code())
    .bind(&attempt.sdkwork_resource_type)
    .bind(&attempt.sdkwork_resource_id)
    .bind(&attempt.idempotency_key)
    .bind(&attempt.request_digest)
    .bind(&attempt.status)
    .bind(&attempt.started_at)
    .bind(&attempt.started_at)
    .execute(pool)
    .await
    .map_err(|error| store_error("failed to insert payment operation attempt", error))?;
    Ok(attempt)
}

async fn finish_operation_attempt(
    pool: &PgPool,
    tenant_id: &str,
    organization_id: &str,
    id: &str,
    status: &str,
    response_digest: Option<String>,
    provider_error_code: Option<String>,
    provider_error_message: Option<String>,
    completed_at: &str,
) -> DomainResult<PaymentOperationAttemptRecord> {
    require_organization_scope_id(organization_id)?;
    sqlx::query(
        r#"
        UPDATE commerce_payment_operation_attempt
        SET status = $1,
            response_digest = $2,
            provider_error_code = $3,
            provider_error_message = $4,
            completed_at = $5::timestamptz
        WHERE id = $6
          AND tenant_id = $7
          AND organization_id = $8
          AND status NOT IN ('SUCCESS', 'FAILED')
        "#,
    )
    .bind(status)
    .bind(response_digest.as_deref())
    .bind(provider_error_code.as_deref())
    .bind(provider_error_message.as_deref())
    .bind(completed_at)
    .bind(id)
    .bind(tenant_id)
    .bind(organization_id)
    .execute(pool)
    .await
    .map_err(|error| store_error("failed to finish payment operation attempt", error))?;
    let row = sqlx::query(
        r#"
        SELECT id, tenant_id, organization_id, operation_no, supplier_code, operation_code,
               sdkwork_resource_type, sdkwork_resource_id, idempotency_key, request_digest,
               response_digest, provider_error_code, provider_error_message, status,
               started_at::text AS started_at, completed_at::text AS completed_at
        FROM commerce_payment_operation_attempt
        WHERE id = $1
          AND tenant_id = $2
          AND organization_id = $3
        "#,
    )
    .bind(id)
    .bind(tenant_id)
    .bind(organization_id)
    .fetch_one(pool)
    .await
    .map_err(|error| store_error("failed to reload payment operation attempt", error))?;
    operation_attempt_from_row(&row)
}

/// Federated `commerce_refund` projection mapped back onto the Cloud Router
/// refund record. The refund→intent linkage is recovered from `request_no`
/// (which `insert_refund` writes as the intent id); `supplier_code` comes from
/// the latest refund attempt row because the federated aggregate does not
/// carry supplier columns. Literals only — the workspace SQL audit rejects
/// interpolated statements, and every expansion stays `&'static`.
macro_rules! refund_federated_projection_sql {
    ($predicate:literal) => {
        concat!(
            "SELECT r.id, r.tenant_id, r.organization_id, \
             COALESCE(pi.payment_intent_id, '') AS payment_intent_id, \
             r.payment_attempt_id, r.refund_no, \
             CAST(r.amount AS TEXT) AS amount_minor, r.currency_code, \
             att.supplier_code AS supplier_code, \
             COALESCE(r.refund_reason_code, '') AS reason, r.status, r.idempotency_key, \
             r.created_at::text AS created_at, r.updated_at::text AS updated_at \
             FROM commerce_refund r \
             LEFT JOIN LATERAL ( \
                 SELECT i.id AS payment_intent_id \
                 FROM commerce_payment_intent i \
                 WHERE i.tenant_id = r.tenant_id \
                   AND i.organization_id = r.organization_id \
                   AND i.id = NULLIF(r.request_no, '') \
                   AND i.deleted_at IS NULL \
                 LIMIT 1 \
             ) pi ON true \
             LEFT JOIN LATERAL ( \
                 SELECT a.supplier_code \
                 FROM commerce_refund_attempt a \
                 WHERE a.tenant_id = r.tenant_id \
                   AND a.organization_id = r.organization_id \
                   AND a.refund_id = r.id \
                 ORDER BY a.created_at DESC, a.id DESC \
                 LIMIT 1 \
             ) att ON true",
            $predicate
        )
    };
}

async fn load_refund_by_idempotency(
    pool: &PgPool,
    tenant_id: &str,
    organization_id: &str,
    idempotency_key: &str,
) -> DomainResult<Option<PaymentRefundRuntimeRecord>> {
    require_organization_scope_id(organization_id)?;
    let row = sqlx::query(refund_federated_projection_sql!(
        " WHERE r.tenant_id = $1 AND r.organization_id = $2 AND r.idempotency_key = $3 LIMIT 1"
    ))
    .bind(tenant_id)
    .bind(organization_id)
    .bind(idempotency_key)
    .fetch_optional(pool)
    .await
    .map_err(|error| store_error("failed to load payment refund by idempotency", error))?;
    if let Some(row) = row {
        let mut refund = refund_from_row(&row)?;
        refund.items = load_refund_items(pool, tenant_id, organization_id, &refund.id).await?;
        Ok(Some(refund))
    } else {
        Ok(None)
    }
}

async fn load_refund_by_id(
    pool: &PgPool,
    tenant_id: &str,
    organization_id: &str,
    id: &str,
) -> DomainResult<Option<PaymentRefundRuntimeRecord>> {
    require_organization_scope_id(organization_id)?;
    let row = sqlx::query(refund_federated_projection_sql!(
        " WHERE r.tenant_id = $1 AND r.organization_id = $2 AND r.id = $3 LIMIT 1"
    ))
    .bind(tenant_id)
    .bind(organization_id)
    .bind(id)
    .fetch_optional(pool)
    .await
    .map_err(|error| store_error("failed to load payment refund by id", error))?;
    if let Some(row) = row {
        let mut refund = refund_from_row(&row)?;
        refund.items = load_refund_items(pool, tenant_id, organization_id, &refund.id).await?;
        Ok(Some(refund))
    } else {
        Ok(None)
    }
}

async fn insert_refund(
    pool: &PgPool,
    refund: PaymentRefundRuntimeRecord,
    attempt: PaymentRefundAttemptRecord,
    items: Vec<PaymentRefundItemRecord>,
) -> DomainResult<PaymentRefundRuntimeRecord> {
    // `commerce_refund.amount` is payment-owned BIGINT minor units; the refund
    // attempt/item rows below stay Cloud Router-owned TEXT decimal strings.
    require_organization_scope_id(&refund.organization_id)?;
    require_organization_scope_id(&attempt.organization_id)?;
    if attempt.tenant_id != refund.tenant_id
        || attempt.organization_id != refund.organization_id
        || attempt.refund_id != refund.id
    {
        return Err(DomainError::new(
            "payment refund attempt scope must match the refund",
        ));
    }
    for item in &items {
        require_organization_scope_id(&item.organization_id)?;
        if item.tenant_id != refund.tenant_id
            || item.organization_id != refund.organization_id
            || item.refund_id != refund.id
        {
            return Err(DomainError::new(
                "payment refund item scope must match the refund",
            ));
        }
    }
    let amount_minor = positive_major_decimal_to_minor(&refund.amount, &refund.currency_code)
        .map_err(money_error)?;
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin payment refund transaction", error))?;
    // Atomic idempotency against the federated `sdkwork-payment` arbiter
    // (`ux_commerce_refund_idempotency`: tenant_id, organization_id, order_id,
    // idempotency_key WHERE deleted_at IS NULL). The row is written in the federated column
    // contract: `order_id` carries the intent's commerce order reference,
    // `request_no` carries the Cloud Router intent id so reads can recover the
    // refund→intent linkage, and `refund_reason_code` carries the reason. A
    // zero-row insert reports a typed conflict so the caller replays the
    // winner's record instead of double-refunding; the owner-scoped arbiter
    // lookup below separates an idempotency replay from an unrelated identity
    // collision.
    let inserted_rows = sqlx::query(
        r#"
        INSERT INTO commerce_refund
            (id, tenant_id, organization_id, order_id, payment_attempt_id, refund_no, amount, currency_code, status, refund_reason_code, request_no, idempotency_key, created_at, updated_at)
        VALUES
            ($1, $2, $3,
             (SELECT i.order_id FROM commerce_payment_intent i
              WHERE i.tenant_id = $2
                AND i.organization_id = $3
                AND i.id = $4),
             $5, $6, $7, $8, $9, $10, $4, $11, $12::timestamptz, $13::timestamptz)
        ON CONFLICT (tenant_id, organization_id, order_id, idempotency_key) WHERE deleted_at IS NULL
        DO NOTHING
        "#,
    )
    .bind(&refund.id)
    .bind(&refund.tenant_id)
    .bind(&refund.organization_id)
    .bind(&refund.payment_intent_id)
    .bind(&refund.payment_attempt_id)
    .bind(&refund.merchant_refund_no)
    .bind(amount_minor)
    .bind(&refund.currency_code)
    .bind(refund.status.as_str())
    .bind(&refund.reason)
    .bind(&refund.idempotency_key)
    .bind(&refund.created_at)
    .bind(&refund.updated_at)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to insert payment refund", error))?
    .rows_affected();
    if inserted_rows == 0 {
        let same_arbiter_rows: i64 = sqlx::query_scalar(
            r#"
            SELECT COUNT(*)
            FROM commerce_refund
            WHERE tenant_id = $1
              AND organization_id = $2
              AND idempotency_key = $3
            "#,
        )
        .bind(&refund.tenant_id)
        .bind(&refund.organization_id)
        .bind(&refund.idempotency_key)
        .fetch_one(&mut *tx)
        .await
        .map_err(|error| {
            store_error(
                "failed to inspect payment refund idempotency arbiter",
                error,
            )
        })?;
        if same_arbiter_rows > 0 {
            return Err(DomainError::conflict(
                "payment refund idempotency key already exists",
            ));
        }
        return Err(DomainError::conflict(
            "payment refund identity conflicts with an existing refund record",
        ));
    }
    // Cumulative refund-cap reservation. The UPDATE row-locks the intent, so
    // concurrent refunds of the same intent serialize here and each guard
    // re-reads the active refund sum: `sum(active refunds) + this refund`
    // must never exceed the intent amount. The just-inserted row of THIS
    // refund is visible to the same-statement subquery, so it is excluded by
    // id — otherwise the amount would be counted twice and full refunds
    // would always be rejected. A zero-row update rolls the whole
    // transaction back, so no orphan refund row survives a rejected cap.
    // Failed/canceled refunds are excluded from the sum, which releases their
    // reservation without dedicated bookkeeping.
    let reserved_rows = sqlx::query(
        r#"
        UPDATE commerce_payment_intent
        SET version = version + 1,
            updated_at = $5::timestamptz
        WHERE tenant_id = $1
          AND organization_id = $2
          AND id = $3
          AND deleted_at IS NULL
          AND status NOT IN ('failed', 'canceled')
          AND $4::bigint + COALESCE((
                SELECT SUM(active.amount)
                FROM commerce_refund active
                WHERE active.tenant_id = $1
                  AND active.organization_id = $2
                  AND active.order_id = (
                      SELECT i.order_id FROM commerce_payment_intent i
                      WHERE i.tenant_id = $1
                        AND i.organization_id = $2
                        AND i.id = $3
                  )
                  AND active.deleted_at IS NULL
                  AND active.id <> $6
                  AND active.status IN ('submitted', 'processing', 'succeeded')
              ), 0) <= amount
        "#,
    )
    .bind(&refund.tenant_id)
    .bind(&refund.organization_id)
    .bind(&refund.payment_intent_id)
    .bind(amount_minor)
    .bind(&refund.updated_at)
    .bind(&refund.id)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to reserve payment refund amount", error))?
    .rows_affected();
    if reserved_rows == 0 {
        return Err(DomainError::conflict(
            "payment refund amount exceeds the remaining refundable amount of the payment intent",
        ));
    }
    sqlx::query(
        r#"
        INSERT INTO commerce_refund_attempt
            (id, tenant_id, organization_id, refund_attempt_no, refund_id, supplier_code, provider_account_id, out_refund_no, provider_refund_id, amount, currency_code, status, failure_code, failure_message, submitted_at, succeeded_at, failed_at, created_at, updated_at)
        VALUES
            ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::timestamptz, $16::timestamptz, $17::timestamptz, $18::timestamptz, $19::timestamptz)
        "#,
    )
    .bind(&attempt.id)
    .bind(&attempt.tenant_id)
    .bind(&attempt.organization_id)
    .bind(&attempt.refund_attempt_no)
    .bind(&attempt.refund_id)
    .bind(&attempt.supplier_code)
    .bind(attempt.provider_account_id.as_deref())
    .bind(&attempt.out_refund_no)
    .bind(attempt.provider_refund_id.as_deref())
    .bind(&attempt.amount)
    .bind(&attempt.currency_code)
    .bind(&attempt.status)
    .bind(attempt.failure_code.as_deref())
    .bind(attempt.failure_message.as_deref())
    .bind(attempt.submitted_at.as_deref())
    .bind(attempt.succeeded_at.as_deref())
    .bind(attempt.failed_at.as_deref())
    .bind(&attempt.created_at)
    .bind(&attempt.updated_at)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to insert payment refund attempt", error))?;
    for item in &items {
        sqlx::query(
            r#"
            INSERT INTO commerce_refund_item
                (id, tenant_id, organization_id, refund_id, order_item_id, quantity, refund_amount, tax_refund_amount, shipping_refund_amount, created_at)
            VALUES
                ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz)
            "#,
        )
        .bind(&item.id)
        .bind(&item.tenant_id)
        .bind(&item.organization_id)
        .bind(&item.refund_id)
        .bind(&item.order_item_id)
        .bind(item.quantity)
        .bind(&item.refund_amount)
        .bind(&item.tax_refund_amount)
        .bind(&item.shipping_refund_amount)
        .bind(&item.created_at)
        .execute(&mut *tx)
        .await
        .map_err(|error| store_error("failed to insert payment refund item", error))?;
    }
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit payment refund transaction", error))?;
    Ok(refund)
}

async fn load_refund_items(
    pool: &PgPool,
    tenant_id: &str,
    organization_id: &str,
    refund_id: &str,
) -> DomainResult<Vec<PaymentRefundItemRecord>> {
    let rows = sqlx::query(
        r#"
        SELECT id, tenant_id, organization_id, refund_id, order_item_id, quantity,
               refund_amount, tax_refund_amount, shipping_refund_amount,
               created_at::text AS created_at
        FROM commerce_refund_item
        WHERE tenant_id = $1
          AND organization_id = $2
          AND refund_id = $3
        ORDER BY created_at, id
        "#,
    )
    .bind(tenant_id)
    .bind(organization_id)
    .bind(refund_id)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to load payment refund items", error))?;
    rows.iter().map(refund_item_from_row).collect()
}

async fn finish_refund_attempt(
    pool: &PgPool,
    tenant_id: &str,
    organization_id: &str,
    id: &str,
    status: &str,
    provider_refund_id: Option<String>,
    failure_code: Option<String>,
    failure_message: Option<String>,
    finished_at: &str,
) -> DomainResult<PaymentRefundAttemptRecord> {
    require_organization_scope_id(organization_id)?;
    sqlx::query(
        r#"
        UPDATE commerce_refund_attempt
        SET status = $1,
            provider_refund_id = $2,
            failure_code = $3,
            failure_message = $4,
            succeeded_at = CASE WHEN $1 = 'SUCCEEDED' THEN $5::timestamptz ELSE succeeded_at END,
            failed_at = CASE WHEN $1 = 'FAILED' THEN $5::timestamptz ELSE failed_at END,
            updated_at = $5::timestamptz
        WHERE (id = $6 OR refund_id = $6)
          AND tenant_id = $7
          AND organization_id = $8
          AND status NOT IN ('SUCCEEDED', 'FAILED')
        "#,
    )
    .bind(status)
    .bind(provider_refund_id.as_deref())
    .bind(failure_code.as_deref())
    .bind(failure_message.as_deref())
    .bind(finished_at)
    .bind(id)
    .bind(tenant_id)
    .bind(organization_id)
    .execute(pool)
    .await
    .map_err(|error| store_error("failed to finish payment refund attempt", error))?;
    let row = sqlx::query(
        r#"
        SELECT id, tenant_id, organization_id, refund_attempt_no, refund_id, supplier_code,
               provider_account_id, out_refund_no, provider_refund_id, amount, currency_code,
               status, failure_code, failure_message, submitted_at::text AS submitted_at,
               succeeded_at::text AS succeeded_at, failed_at::text AS failed_at,
               created_at::text AS created_at, updated_at::text AS updated_at
        FROM commerce_refund_attempt
        WHERE (id = $1 OR refund_id = $1)
          AND tenant_id = $2
          AND organization_id = $3
        LIMIT 1
        "#,
    )
    .bind(id)
    .bind(tenant_id)
    .bind(organization_id)
    .fetch_one(pool)
    .await
    .map_err(|error| store_error("failed to reload payment refund attempt", error))?;
    refund_attempt_from_row(&row)
}

async fn finish_refund(
    pool: &PgPool,
    tenant_id: &str,
    organization_id: &str,
    id: &str,
    status: PaymentRefundStatus,
    updated_at: &str,
    event: PaymentRefundEventRecord,
) -> DomainResult<PaymentRefundRuntimeRecord> {
    require_organization_scope_id(organization_id)?;
    require_organization_scope_id(&event.organization_id)?;
    if event.tenant_id != tenant_id
        || event.organization_id != organization_id
        || event.refund_id != id
    {
        return Err(DomainError::new(
            "payment refund event scope must match the refund",
        ));
    }
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin finish payment refund transaction", error))?;
    sqlx::query(
        r#"
        UPDATE commerce_refund
        SET status = $1,
            updated_at = $2::timestamptz
        WHERE id = $3
          AND tenant_id = $4
          AND organization_id = $5
          AND status IN ('submitted', 'processing')
        "#,
    )
    .bind(status.as_str())
    .bind(updated_at)
    .bind(id)
    .bind(tenant_id)
    .bind(organization_id)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to finish payment refund", error))?;
    sqlx::query(
        r#"
        INSERT INTO commerce_refund_event
            (id, tenant_id, organization_id, event_no, refund_id, event_type, from_status, to_status, actor_type, reason, idempotency_key, created_at)
        VALUES
            ($1, $2, $3, $1, $4, $5, $6, $7, 'system', $8, $1, $9::timestamptz)
        "#,
    )
    .bind(&event.id)
    .bind(&event.tenant_id)
    .bind(&event.organization_id)
    .bind(&event.refund_id)
    .bind(&event.event_type)
    .bind(event.from_status.as_deref())
    .bind(&event.to_status)
    .bind(event.reason.as_deref())
    .bind(&event.created_at)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to insert payment refund event", error))?;
    let row = sqlx::query(refund_federated_projection_sql!(
        " WHERE r.id = $1 AND r.tenant_id = $2 AND r.organization_id = $3"
    ))
    .bind(id)
    .bind(tenant_id)
    .bind(organization_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|error| store_error("failed to reload payment refund", error))?;
    let refund = refund_from_row(&row)?;
    tx.commit().await.map_err(|error| {
        store_error("failed to commit finish payment refund transaction", error)
    })?;
    Ok(refund)
}

fn intent_from_row(row: &sqlx::postgres::PgRow) -> DomainResult<PaymentIntentRuntimeRecord> {
    let status = match string_cell(row, "status").as_str() {
        "requires_confirmation" => PaymentIntentStatus::RequiresConfirmation,
        "requires_action" => PaymentIntentStatus::RequiresAction,
        "processing" => PaymentIntentStatus::Processing,
        "succeeded" => PaymentIntentStatus::Succeeded,
        "failed" => PaymentIntentStatus::Failed,
        "canceled" => PaymentIntentStatus::Canceled,
        value => {
            return Err(DomainError::new(format!(
                "unsupported payment intent status: {value}"
            )));
        }
    };
    let currency_code = string_cell(row, "currency_code");
    Ok(PaymentIntentRuntimeRecord {
        id: string_cell(row, "id"),
        tenant_id: string_cell(row, "tenant_id"),
        organization_id: required_organization_scope_cell(row, "organization_id")?,
        owner_user_id: string_cell(row, "owner_user_id"),
        merchant_order_no: string_cell(row, "merchant_order_no"),
        amount: money_from_row(row, "amount_minor", &currency_code)?,
        currency_code,
        subject: string_cell(row, "subject"),
        // Reloaded intents serve operational flows (confirm/capture/cancel)
        // that never re-dispatch business fulfillment, so the canonical
        // dispatch key defaults to the plain order business.
        business_type: PAYMENT_NOTIFY_BUSINESS_ORDER.to_owned(),
        supplier_code: string_cell(row, "supplier_code"),
        payment_method: string_cell(row, "payment_method"),
        scene: string_cell(row, "scene_code"),
        status,
        idempotency_key: string_cell(row, "idempotency_key"),
        created_at: string_cell(row, "created_at"),
        updated_at: string_cell(row, "updated_at"),
    })
}

fn refund_from_row(row: &sqlx::postgres::PgRow) -> DomainResult<PaymentRefundRuntimeRecord> {
    let status = match string_cell(row, "status").as_str() {
        "submitted" | "pending" => PaymentRefundStatus::Pending,
        "processing" => PaymentRefundStatus::Processing,
        "succeeded" => PaymentRefundStatus::Succeeded,
        "failed" => PaymentRefundStatus::Failed,
        "canceled" => PaymentRefundStatus::Canceled,
        value => {
            return Err(DomainError::new(format!(
                "unsupported payment refund status: {value}"
            )));
        }
    };
    let currency_code = string_cell(row, "currency_code");
    Ok(PaymentRefundRuntimeRecord {
        id: string_cell(row, "id"),
        tenant_id: string_cell(row, "tenant_id"),
        organization_id: required_organization_scope_cell(row, "organization_id")?,
        payment_intent_id: string_cell(row, "payment_intent_id"),
        payment_attempt_id: string_cell(row, "payment_attempt_id"),
        merchant_refund_no: string_cell(row, "refund_no"),
        amount: money_from_row(row, "amount_minor", &currency_code)?,
        currency_code,
        supplier_code: string_cell(row, "supplier_code"),
        reason: string_cell(row, "reason"),
        status,
        idempotency_key: string_cell(row, "idempotency_key"),
        items: Vec::new(),
        created_at: string_cell(row, "created_at"),
        updated_at: string_cell(row, "updated_at"),
    })
}

fn refund_item_from_row(row: &sqlx::postgres::PgRow) -> DomainResult<PaymentRefundItemRecord> {
    Ok(PaymentRefundItemRecord {
        id: string_cell(row, "id"),
        tenant_id: string_cell(row, "tenant_id"),
        organization_id: required_organization_scope_cell(row, "organization_id")?,
        refund_id: string_cell(row, "refund_id"),
        order_item_id: string_cell(row, "order_item_id"),
        quantity: row
            .try_get::<i64, _>("quantity")
            .map_err(|error| store_error("failed to read refund item quantity", error))?,
        refund_amount: string_cell(row, "refund_amount"),
        tax_refund_amount: string_cell(row, "tax_refund_amount"),
        shipping_refund_amount: string_cell(row, "shipping_refund_amount"),
        created_at: string_cell(row, "created_at"),
    })
}

fn refund_attempt_from_row(
    row: &sqlx::postgres::PgRow,
) -> DomainResult<PaymentRefundAttemptRecord> {
    Ok(PaymentRefundAttemptRecord {
        id: string_cell(row, "id"),
        tenant_id: string_cell(row, "tenant_id"),
        organization_id: required_organization_scope_cell(row, "organization_id")?,
        refund_attempt_no: string_cell(row, "refund_attempt_no"),
        refund_id: string_cell(row, "refund_id"),
        supplier_code: string_cell(row, "supplier_code"),
        provider_account_id: optional_string_cell(row, "provider_account_id"),
        out_refund_no: string_cell(row, "out_refund_no"),
        provider_refund_id: optional_string_cell(row, "provider_refund_id"),
        amount: string_cell(row, "amount"),
        currency_code: string_cell(row, "currency_code"),
        status: string_cell(row, "status"),
        failure_code: optional_string_cell(row, "failure_code"),
        failure_message: optional_string_cell(row, "failure_message"),
        submitted_at: optional_string_cell(row, "submitted_at"),
        succeeded_at: optional_string_cell(row, "succeeded_at"),
        failed_at: optional_string_cell(row, "failed_at"),
        created_at: string_cell(row, "created_at"),
        updated_at: string_cell(row, "updated_at"),
    })
}

fn operation_attempt_from_row(
    row: &sqlx::postgres::PgRow,
) -> DomainResult<PaymentOperationAttemptRecord> {
    Ok(PaymentOperationAttemptRecord {
        id: string_cell(row, "id"),
        tenant_id: string_cell(row, "tenant_id"),
        organization_id: required_organization_scope_cell(row, "organization_id")?,
        operation_no: string_cell(row, "operation_no"),
        supplier_code: string_cell(row, "supplier_code"),
        operation: operation_from_code(&string_cell(row, "operation_code"))?,
        sdkwork_resource_type: string_cell(row, "sdkwork_resource_type"),
        sdkwork_resource_id: string_cell(row, "sdkwork_resource_id"),
        idempotency_key: string_cell(row, "idempotency_key"),
        request_digest: string_cell(row, "request_digest"),
        response_digest: optional_string_cell(row, "response_digest"),
        provider_error_code: optional_string_cell(row, "provider_error_code"),
        provider_error_message: optional_string_cell(row, "provider_error_message"),
        status: string_cell(row, "status"),
        started_at: string_cell(row, "started_at"),
        completed_at: optional_string_cell(row, "completed_at"),
    })
}

fn operation_from_code(code: &str) -> DomainResult<crate::application::PaymentAdapterOperation> {
    match code {
        "confirm_payment_intent" => {
            Ok(crate::application::PaymentAdapterOperation::ConfirmPaymentIntent)
        }
        "capture_payment_intent" => {
            Ok(crate::application::PaymentAdapterOperation::CapturePaymentIntent)
        }
        "cancel_payment_intent" => {
            Ok(crate::application::PaymentAdapterOperation::CancelPaymentIntent)
        }
        "create_refund" => Ok(crate::application::PaymentAdapterOperation::CreateRefund),
        "cancel_refund" => Ok(crate::application::PaymentAdapterOperation::CancelRefund),
        value => Err(DomainError::new(format!(
            "unsupported payment operation code: {value}"
        ))),
    }
}

fn string_cell(row: &sqlx::postgres::PgRow, name: &str) -> String {
    row.try_get::<String, _>(name).unwrap_or_default()
}

/// Converts a BIGINT integer minor-unit cell back to the exact major-unit
/// decimal string the payment API publishes.
fn money_from_row(
    row: &sqlx::postgres::PgRow,
    column: &str,
    currency_code: &str,
) -> DomainResult<String> {
    let minor = string_cell(row, column).parse::<i64>().map_err(|_| {
        DomainError::new(format!("invalid payment {column} integer minor units"))
    })?;
    Ok(minor_to_major_decimal(minor, currency_code))
}

fn optional_string_cell(row: &sqlx::postgres::PgRow, name: &str) -> Option<String> {
    row.try_get::<Option<String>, _>(name).ok().flatten()
}

/// Rejects a missing, wildcard, or non-canonical payment owner scope before any
/// SQL write. `"0"` is the concrete tenant-global sentinel; an organization
/// login always uses its canonical positive organization id.
fn require_organization_scope_id(organization_id: &str) -> DomainResult<()> {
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

/// Reads the payment owner `organization_id` cell as a required concrete
/// string. A missing or `NULL` scope is a storage defect and fails closed
/// instead of being normalized to the tenant-global sentinel.
fn required_organization_scope_cell(
    row: &sqlx::postgres::PgRow,
    name: &str,
) -> DomainResult<String> {
    let value = row
        .try_get::<String, _>(name)
        .map_err(|error| store_error("failed to read payment organization scope", error))?;
    if value.trim().is_empty() {
        return Err(DomainError::new("payment organization scope must not be empty"));
    }
    Ok(value)
}

fn store_error(message: &str, error: sqlx::Error) -> DomainError {
    DomainError::new(format!("{message}: {error}"))
}

fn money_error(error: PaymentMoneyError) -> DomainError {
    DomainError::new(error.to_string())
}
