use sqlx::{PgPool, Row};

use crate::application::{
    FinishReconciliationRunCommand, LoadReconciliationLedgerCommand,
    LoadReconciliationStatementCommand, PaymentReconciliationItemRecord,
    PaymentReconciliationRuntimeStore, PaymentReconciliationRuntimeStoreFuture,
    PaymentStatementItemRecord, PaymentStatementRecord, ReconciliationRunClaimCommand,
    ReconciliationRunRecord, RuntimeReconciliationLedgerEntry,
};
use crate::domain::{
    major_decimal_to_minor, minor_to_major_decimal, DomainError, DomainResult, PaymentMoneyError,
};
use crate::infrastructure::sql::store_error::redacted_store_error;

#[derive(Debug, Clone)]
pub struct PostgresPaymentReconciliationRuntimeStore {
    pool: PgPool,
}

impl PostgresPaymentReconciliationRuntimeStore {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl PaymentReconciliationRuntimeStore for PostgresPaymentReconciliationRuntimeStore {
    fn load_statement_by_idempotency(
        &self,
        tenant_id: String,
        organization_id: String,
        idempotency_key: String,
    ) -> PaymentReconciliationRuntimeStoreFuture<'_, Option<PaymentStatementRecord>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            load_statement_by_idempotency(&pool, &tenant_id, &organization_id, &idempotency_key)
                .await
        })
    }

    fn load_statement_items(
        &self,
        tenant_id: String,
        organization_id: String,
        statement_id: String,
    ) -> PaymentReconciliationRuntimeStoreFuture<'_, Vec<PaymentStatementItemRecord>> {
        let pool = self.pool.clone();
        Box::pin(async move {
            load_statement_items(&pool, &tenant_id, &organization_id, &statement_id).await
        })
    }

    fn insert_statement(
        &self,
        statement: PaymentStatementRecord,
        items: Vec<PaymentStatementItemRecord>,
    ) -> PaymentReconciliationRuntimeStoreFuture<'_, PaymentStatementRecord> {
        let pool = self.pool.clone();
        Box::pin(async move { insert_statement(&pool, statement, items).await })
    }

    fn insert_reconciliation_items(
        &self,
        items: Vec<PaymentReconciliationItemRecord>,
    ) -> PaymentReconciliationRuntimeStoreFuture<'_, Vec<PaymentReconciliationItemRecord>> {
        let pool = self.pool.clone();
        Box::pin(async move { insert_reconciliation_items(&pool, items).await })
    }

    fn claim_due_reconciliation_runs(
        &self,
        command: ReconciliationRunClaimCommand,
    ) -> PaymentReconciliationRuntimeStoreFuture<'_, Vec<ReconciliationRunRecord>> {
        let pool = self.pool.clone();
        Box::pin(async move { claim_due_reconciliation_runs(&pool, command).await })
    }

    fn load_statement_for_reconciliation_run(
        &self,
        command: LoadReconciliationStatementCommand,
    ) -> PaymentReconciliationRuntimeStoreFuture<'_, Option<PaymentStatementRecord>> {
        let pool = self.pool.clone();
        Box::pin(async move { load_statement_for_reconciliation_run(&pool, command).await })
    }

    fn load_reconciliation_ledger_entries(
        &self,
        command: LoadReconciliationLedgerCommand,
    ) -> PaymentReconciliationRuntimeStoreFuture<'_, Vec<RuntimeReconciliationLedgerEntry>> {
        let pool = self.pool.clone();
        Box::pin(async move { load_reconciliation_ledger_entries(&pool, command).await })
    }

    fn finish_reconciliation_run(
        &self,
        command: FinishReconciliationRunCommand,
    ) -> PaymentReconciliationRuntimeStoreFuture<'_, ()> {
        let pool = self.pool.clone();
        Box::pin(async move { finish_reconciliation_run(&pool, command).await })
    }
}

async fn load_statement_by_idempotency(
    pool: &PgPool,
    tenant_id: &str,
    organization_id: &str,
    idempotency_key: &str,
) -> DomainResult<Option<PaymentStatementRecord>> {
    require_organization_scope_id(organization_id)?;
    let row = sqlx::query(
        r#"
        SELECT id, tenant_id, organization_id, statement_no, supplier_code, provider_account_id,
               statement_type, settlement_currency, period_start, period_end, provider_statement_id,
               file_ref, file_digest, download_status, parse_status, row_count, total_amount,
               fee_amount, net_amount, downloaded_at, parsed_at, request_no, idempotency_key,
               created_at, updated_at
        FROM commerce_payment_statement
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
    .map_err(|error| store_error("failed to load payment statement by idempotency", error))?;
    row.map(|row| statement_from_row(&row)).transpose()
}

async fn load_statement_items(
    pool: &PgPool,
    tenant_id: &str,
    organization_id: &str,
    statement_id: &str,
) -> DomainResult<Vec<PaymentStatementItemRecord>> {
    require_organization_scope_id(organization_id)?;
    let rows = sqlx::query(
        r#"
        SELECT id, tenant_id, organization_id, statement_id, supplier_code, provider_account_id,
               row_no, native_trade_id, native_refund_id, native_order_no, sdkwork_out_trade_no,
               sdkwork_out_refund_no, transaction_type, occurred_at, settled_at, gross_amount,
               fee_amount, net_amount, currency_code, provider_status, raw_row_digest,
               metadata_json, created_at
        FROM commerce_payment_statement_item
        WHERE tenant_id = $1
          AND organization_id = $2
          AND statement_id = $3
        ORDER BY row_no, id
        "#,
    )
    .bind(tenant_id)
    .bind(organization_id)
    .bind(statement_id)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to load payment statement items", error))?;
    rows.iter().map(statement_item_from_row).collect()
}

async fn insert_statement(
    pool: &PgPool,
    statement: PaymentStatementRecord,
    items: Vec<PaymentStatementItemRecord>,
) -> DomainResult<PaymentStatementRecord> {
    require_organization_scope_id(&statement.organization_id)?;
    for item in &items {
        require_organization_scope_id(&item.organization_id)?;
        if item.tenant_id != statement.tenant_id
            || item.organization_id != statement.organization_id
            || item.statement_id != statement.id
        {
            return Err(DomainError::new(
                "payment statement item scope must match the statement",
            ));
        }
    }
    let mut tx = pool
        .begin()
        .await
        .map_err(|error| store_error("failed to begin payment statement transaction", error))?;
    sqlx::query(
        r#"
        INSERT INTO commerce_payment_statement
            (id, tenant_id, organization_id, statement_no, supplier_code, provider_account_id,
             statement_type, settlement_currency, period_start, period_end, provider_statement_id,
             file_ref, file_digest, download_status, parse_status, row_count, total_amount,
             fee_amount, net_amount, downloaded_at, parsed_at, request_no, idempotency_key,
             created_at, updated_at)
        VALUES
            ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamptz, $10::timestamptz, $11, $12, $13, $14, $15, $16,
             $17, $18, $19, $20::timestamptz, $21::timestamptz, $22, $23, $24::timestamptz, $25::timestamptz)
        "#,
    )
    .bind(&statement.id)
    .bind(&statement.tenant_id)
    .bind(&statement.organization_id)
    .bind(&statement.statement_no)
    .bind(&statement.supplier_code)
    .bind(statement.provider_account_id.as_deref())
    .bind(&statement.statement_type)
    .bind(&statement.settlement_currency)
    .bind(&statement.period_start)
    .bind(&statement.period_end)
    .bind(statement.provider_statement_id.as_deref())
    .bind(statement.file_ref.as_deref())
    .bind(&statement.file_digest)
    .bind(&statement.download_status)
    .bind(&statement.parse_status)
    .bind(statement.row_count)
    .bind(&statement.total_amount)
    .bind(&statement.fee_amount)
    .bind(&statement.net_amount)
    .bind(statement.downloaded_at.as_deref())
    .bind(statement.parsed_at.as_deref())
    .bind(&statement.request_no)
    .bind(&statement.idempotency_key)
    .bind(&statement.created_at)
    .bind(&statement.updated_at)
    .execute(&mut *tx)
    .await
    .map_err(|error| store_error("failed to insert payment statement", error))?;

    for item in &items {
        sqlx::query(
            r#"
            INSERT INTO commerce_payment_statement_item
                (id, tenant_id, organization_id, statement_id, supplier_code, provider_account_id,
                 row_no, native_trade_id, native_refund_id, native_order_no, sdkwork_out_trade_no,
                 sdkwork_out_refund_no, transaction_type, occurred_at, settled_at, gross_amount,
                 fee_amount, net_amount, currency_code, provider_status, raw_row_digest,
                 metadata_json, created_at)
            VALUES
                ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::timestamptz, $15::timestamptz,
                 $16, $17, $18, $19, $20, $21, $22::jsonb, $23::timestamptz)
            "#,
        )
        .bind(&item.id)
        .bind(&item.tenant_id)
        .bind(&item.organization_id)
        .bind(&item.statement_id)
        .bind(&item.supplier_code)
        .bind(item.provider_account_id.as_deref())
        .bind(&item.row_no)
        .bind(item.native_trade_id.as_deref())
        .bind(item.native_refund_id.as_deref())
        .bind(item.native_order_no.as_deref())
        .bind(item.sdkwork_out_trade_no.as_deref())
        .bind(item.sdkwork_out_refund_no.as_deref())
        .bind(&item.transaction_type)
        .bind(&item.occurred_at)
        .bind(item.settled_at.as_deref())
        .bind(&item.gross_amount)
        .bind(&item.fee_amount)
        .bind(&item.net_amount)
        .bind(&item.currency_code)
        .bind(&item.provider_status)
        .bind(&item.raw_row_digest)
        .bind(item.metadata_json.to_string())
        .bind(&item.created_at)
        .execute(&mut *tx)
        .await
        .map_err(|error| store_error("failed to insert payment statement item", error))?;
    }
    tx.commit()
        .await
        .map_err(|error| store_error("failed to commit payment statement transaction", error))?;
    Ok(statement)
}

async fn insert_reconciliation_items(
    pool: &PgPool,
    items: Vec<PaymentReconciliationItemRecord>,
) -> DomainResult<Vec<PaymentReconciliationItemRecord>> {
    for item in &items {
        require_organization_scope_id(&item.organization_id)?;
    }
    let mut tx = pool.begin().await.map_err(|error| {
        store_error("failed to begin payment reconciliation transaction", error)
    })?;
    for item in &items {
        sqlx::query(
            r#"
            INSERT INTO commerce_payment_reconciliation_item
                (id, tenant_id, organization_id, reconciliation_run_id, statement_id, statement_item_id,
                 payment_attempt_id, refund_id, refund_attempt_id, supplier_code, difference_type,
                 match_status, internal_amount, provider_amount, difference_amount, currency_code,
                 internal_status, provider_status, resolution_status, resolution_note, resolved_by,
                 resolved_at, created_at, updated_at)
            VALUES
                ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
                 $16, $17, $18, $19, $20, $21, $22::timestamptz, $23::timestamptz, $24::timestamptz)
            "#,
        )
        .bind(&item.id)
        .bind(&item.tenant_id)
        .bind(&item.organization_id)
        .bind(&item.reconciliation_run_id)
        .bind(&item.statement_id)
        .bind(item.statement_item_id.as_deref())
        .bind(item.payment_attempt_id.as_deref())
        .bind(item.refund_id.as_deref())
        .bind(item.refund_attempt_id.as_deref())
        .bind(&item.supplier_code)
        .bind(item.difference_type.as_str())
        .bind(&item.match_status)
        .bind(item.internal_amount.as_deref())
        .bind(item.provider_amount.as_deref())
        .bind(item.difference_amount.as_deref())
        .bind(item.currency_code.as_deref())
        .bind(item.internal_status.as_deref())
        .bind(item.provider_status.as_deref())
        .bind(&item.resolution_status)
        .bind(item.resolution_note.as_deref())
        .bind(item.resolved_by.as_deref())
        .bind(item.resolved_at.as_deref())
        .bind(&item.created_at)
        .bind(&item.updated_at)
        .execute(&mut *tx)
        .await
        .map_err(|error| store_error("failed to insert payment reconciliation item", error))?;
    }
    tx.commit().await.map_err(|error| {
        store_error("failed to commit payment reconciliation transaction", error)
    })?;
    Ok(items)
}

fn statement_from_row(row: &sqlx::postgres::PgRow) -> DomainResult<PaymentStatementRecord> {
    Ok(PaymentStatementRecord {
        id: string_cell(row, "id"),
        tenant_id: string_cell(row, "tenant_id"),
        organization_id: required_organization_scope_cell(row, "organization_id")?,
        statement_no: string_cell(row, "statement_no"),
        supplier_code: string_cell(row, "supplier_code"),
        provider_account_id: optional_string_cell(row, "provider_account_id"),
        statement_type: string_cell(row, "statement_type"),
        settlement_currency: string_cell(row, "settlement_currency"),
        period_start: string_cell(row, "period_start"),
        period_end: string_cell(row, "period_end"),
        provider_statement_id: optional_string_cell(row, "provider_statement_id"),
        file_ref: optional_string_cell(row, "file_ref"),
        file_digest: optional_string_cell(row, "file_digest").unwrap_or_default(),
        download_status: string_cell(row, "download_status"),
        parse_status: string_cell(row, "parse_status"),
        row_count: row
            .try_get::<i64, _>("row_count")
            .map_err(|error| store_error("failed to read statement row_count", error))?,
        total_amount: string_cell(row, "total_amount"),
        fee_amount: string_cell(row, "fee_amount"),
        net_amount: string_cell(row, "net_amount"),
        downloaded_at: optional_string_cell(row, "downloaded_at"),
        parsed_at: optional_string_cell(row, "parsed_at"),
        request_no: string_cell(row, "request_no"),
        idempotency_key: string_cell(row, "idempotency_key"),
        created_at: string_cell(row, "created_at"),
        updated_at: string_cell(row, "updated_at"),
    })
}

fn statement_item_from_row(
    row: &sqlx::postgres::PgRow,
) -> DomainResult<PaymentStatementItemRecord> {
    let metadata_json = optional_string_cell(row, "metadata_json")
        .and_then(|value| serde_json::from_str(&value).ok())
        .unwrap_or(serde_json::Value::Null);
    Ok(PaymentStatementItemRecord {
        id: string_cell(row, "id"),
        tenant_id: string_cell(row, "tenant_id"),
        organization_id: required_organization_scope_cell(row, "organization_id")?,
        statement_id: string_cell(row, "statement_id"),
        supplier_code: string_cell(row, "supplier_code"),
        provider_account_id: optional_string_cell(row, "provider_account_id"),
        row_no: string_cell(row, "row_no"),
        native_trade_id: optional_string_cell(row, "native_trade_id"),
        native_refund_id: optional_string_cell(row, "native_refund_id"),
        native_order_no: optional_string_cell(row, "native_order_no"),
        sdkwork_out_trade_no: optional_string_cell(row, "sdkwork_out_trade_no"),
        sdkwork_out_refund_no: optional_string_cell(row, "sdkwork_out_refund_no"),
        transaction_type: string_cell(row, "transaction_type"),
        occurred_at: string_cell(row, "occurred_at"),
        settled_at: optional_string_cell(row, "settled_at"),
        gross_amount: string_cell(row, "gross_amount"),
        fee_amount: string_cell(row, "fee_amount"),
        net_amount: string_cell(row, "net_amount"),
        currency_code: string_cell(row, "currency_code"),
        provider_status: string_cell(row, "provider_status"),
        raw_row_digest: string_cell(row, "raw_row_digest"),
        metadata_json,
        created_at: string_cell(row, "created_at"),
    })
}

async fn claim_due_reconciliation_runs(
    pool: &PgPool,
    command: ReconciliationRunClaimCommand,
) -> DomainResult<Vec<ReconciliationRunRecord>> {
    require_organization_scope_id(&command.organization_id)?;
    let rows = sqlx::query(
        r#"
        UPDATE commerce_payment_reconciliation_run AS run
        SET status = 'running',
            version = run.version + 1,
            updated_at = $4::timestamptz
        WHERE run.id IN (
            SELECT run.id
            FROM commerce_payment_reconciliation_run AS run
            WHERE (run.tenant_id = $1)
              AND run.deleted_at IS NULL
              AND run.status IN ('queued', 'pending')
              AND (run.organization_id = $2::text)
            ORDER BY run.created_at, run.id
            LIMIT $3
            FOR UPDATE OF run SKIP LOCKED
        )
        RETURNING run.id, run.tenant_id, run.organization_id, run.run_no, run.provider_code,
                  TO_CHAR(run.period_start AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS period_start,
                  TO_CHAR(run.period_end AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS period_end,
                  run.status, run.currency_code
        "#,
    )
    .bind(&command.tenant_id)
    .bind(&command.organization_id)
    .bind(command.limit)
    .bind(&command.claimed_at)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to claim payment reconciliation runs", error))?;
    rows.iter().map(reconciliation_run_from_row).collect()
}

async fn load_statement_for_reconciliation_run(
    pool: &PgPool,
    command: LoadReconciliationStatementCommand,
) -> DomainResult<Option<PaymentStatementRecord>> {
    require_organization_scope_id(&command.organization_id)?;
    let row = sqlx::query(
        r#"
        SELECT id, tenant_id, organization_id, statement_no, supplier_code, provider_account_id,
               statement_type, settlement_currency, period_start, period_end, provider_statement_id,
               file_ref, file_digest, download_status, parse_status, row_count, total_amount,
               fee_amount, net_amount, downloaded_at, parsed_at, request_no, idempotency_key,
               created_at, updated_at
        FROM commerce_payment_statement
        WHERE tenant_id = $1
          AND organization_id = $2
          AND supplier_code = $3
          AND period_start::timestamptz = $4::timestamptz
          AND period_end::timestamptz = $5::timestamptz
          AND deleted_at IS NULL
          AND parse_status = 'parsed'
        ORDER BY created_at, id
        LIMIT 1
        "#,
    )
    .bind(&command.tenant_id)
    .bind(&command.organization_id)
    .bind(&command.provider_code)
    .bind(&command.period_start)
    .bind(&command.period_end)
    .fetch_optional(pool)
    .await
    .map_err(|error| {
        store_error(
            "failed to load payment statement for reconciliation run",
            error,
        )
    })?;
    row.map(|row| statement_from_row(&row)).transpose()
}

async fn load_reconciliation_ledger_entries(
    pool: &PgPool,
    command: LoadReconciliationLedgerCommand,
) -> DomainResult<Vec<RuntimeReconciliationLedgerEntry>> {
    require_organization_scope_id(&command.organization_id)?;
    let rows = sqlx::query(
        r#"
        SELECT pa.id AS payment_attempt_id,
               NULL::text AS refund_id,
               NULL::text AS refund_attempt_id,
               pa.provider_code AS supplier_code,
               COALESCE(NULLIF(pa.out_trade_no, ''), pa.id) AS sdkwork_out_trade_no,
               NULL::text AS sdkwork_out_refund_no,
               pa.amount AS internal_amount_minor,
               '0.00' AS provider_amount,
               '0.00' AS internal_fee_amount,
               '0.00' AS provider_fee_amount,
               pa.currency_code AS currency_code,
               pa.status AS internal_status,
               NULL::text AS provider_status,
               TO_CHAR(pa.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS occurred_at
        FROM commerce_payment_attempt AS pa
        WHERE (pa.tenant_id = $1)
          AND pa.deleted_at IS NULL
          AND pa.status IN ('created', 'pending', 'processing', 'succeeded', 'closed')
          AND (pa.organization_id = $2::text)
          AND ($3::text IS NULL OR pa.provider_code = $3::text)
          AND pa.created_at >= $4::timestamptz
          AND pa.created_at <= $5::timestamptz

        UNION ALL

        SELECT NULL::text AS payment_attempt_id,
               r.id AS refund_id,
               NULL::text AS refund_attempt_id,
               pa2.provider_code AS supplier_code,
               NULL::text AS sdkwork_out_trade_no,
               COALESCE(NULLIF(r.refund_no, ''), r.id) AS sdkwork_out_refund_no,
               r.amount AS internal_amount_minor,
               '0.00' AS provider_amount,
               '0.00' AS internal_fee_amount,
               '0.00' AS provider_fee_amount,
               r.currency_code AS currency_code,
               r.status AS internal_status,
               NULL::text AS provider_status,
               TO_CHAR(r.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS occurred_at
        FROM commerce_refund AS r
        JOIN commerce_payment_attempt AS pa2
          ON pa2.tenant_id = r.tenant_id
         AND pa2.organization_id = r.organization_id
         AND pa2.id = r.payment_attempt_id
         AND pa2.deleted_at IS NULL
        WHERE (r.tenant_id = $1)
          AND r.deleted_at IS NULL
          AND r.status IN ('processing', 'succeeded')
          AND (r.organization_id = $2::text)
          AND ($3::text IS NULL OR pa2.provider_code = $3::text)
          AND r.created_at >= $4::timestamptz
          AND r.created_at <= $5::timestamptz
        "#,
    )
    .bind(&command.tenant_id)
    .bind(&command.organization_id)
    .bind(command.provider_code.as_deref())
    .bind(&command.period_start)
    .bind(&command.period_end)
    .fetch_all(pool)
    .await
    .map_err(|error| store_error("failed to load payment reconciliation ledger", error))?;
    rows.iter().map(ledger_entry_from_row).collect()
}

async fn finish_reconciliation_run(
    pool: &PgPool,
    command: FinishReconciliationRunCommand,
) -> DomainResult<()> {
    require_organization_scope_id(&command.organization_id)?;
    // `commerce_payment_reconciliation_run.total_difference_amount` is a
    // payment-owned BIGINT minor unit.
    let amount_minor = major_decimal_to_minor(
        &command.total_difference_amount,
        &command.currency_code,
    )
    .map_err(money_error)?;
    if amount_minor < 0 {
        return Err(DomainError::new(
            "payment reconciliation total difference amount must not be negative",
        ));
    }
    sqlx::query(
        r#"
        UPDATE commerce_payment_reconciliation_run
        SET status = $2,
            matched_count = $3,
            mismatched_count = $4,
            unmatched_count = $5,
            total_difference_amount = $6::bigint,
            version = version + 1,
            updated_at = $7::timestamptz
        WHERE id = $1
          AND tenant_id = $8
          AND organization_id = $9
          AND deleted_at IS NULL
        "#,
    )
    .bind(&command.reconciliation_run_id)
    .bind(&command.status)
    .bind(command.matched_count)
    .bind(command.mismatched_count)
    .bind(command.unmatched_count)
    .bind(amount_minor)
    .bind(&command.finished_at)
    .bind(&command.tenant_id)
    .bind(&command.organization_id)
    .execute(pool)
    .await
    .map_err(|error| store_error("failed to finish payment reconciliation run", error))?;
    Ok(())
}

fn reconciliation_run_from_row(
    row: &sqlx::postgres::PgRow,
) -> DomainResult<ReconciliationRunRecord> {
    Ok(ReconciliationRunRecord {
        id: string_cell(row, "id"),
        tenant_id: string_cell(row, "tenant_id"),
        organization_id: required_organization_scope_cell(row, "organization_id")?,
        run_no: string_cell(row, "run_no"),
        provider_code: optional_string_cell(row, "provider_code"),
        period_start: string_cell(row, "period_start"),
        period_end: string_cell(row, "period_end"),
        status: string_cell(row, "status"),
        currency_code: string_cell(row, "currency_code"),
    })
}

fn ledger_entry_from_row(
    row: &sqlx::postgres::PgRow,
) -> DomainResult<RuntimeReconciliationLedgerEntry> {
    let currency_code = string_cell(row, "currency_code");
    let internal_amount_minor = row
        .try_get::<i64, _>("internal_amount_minor")
        .map_err(|error| store_error("failed to read payment amount minor units", error))?;
    Ok(RuntimeReconciliationLedgerEntry {
        supplier_code: string_cell(row, "supplier_code"),
        payment_attempt_id: optional_string_cell(row, "payment_attempt_id"),
        refund_id: optional_string_cell(row, "refund_id"),
        refund_attempt_id: optional_string_cell(row, "refund_attempt_id"),
        sdkwork_out_trade_no: optional_string_cell(row, "sdkwork_out_trade_no"),
        sdkwork_out_refund_no: optional_string_cell(row, "sdkwork_out_refund_no"),
        internal_amount: minor_to_major_decimal(internal_amount_minor, &currency_code),
        provider_amount: string_cell(row, "provider_amount"),
        internal_fee_amount: string_cell(row, "internal_fee_amount"),
        provider_fee_amount: string_cell(row, "provider_fee_amount"),
        currency_code,
        internal_status: string_cell(row, "internal_status"),
        provider_status: string_cell(row, "provider_status"),
        occurred_at: string_cell(row, "occurred_at"),
    })
}

fn string_cell(row: &sqlx::postgres::PgRow, name: &str) -> String {
    row.try_get::<String, _>(name).unwrap_or_default()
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

fn store_error(context: &str, error: sqlx::Error) -> DomainError {
    redacted_store_error(context, error)
}

fn money_error(error: PaymentMoneyError) -> DomainError {
    DomainError::new(error.to_string())
}
