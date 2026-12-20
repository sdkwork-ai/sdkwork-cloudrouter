# REVIEW-20261221: Token Plan payment recovery and fulfillment receipt

- Status: implemented; payment compensation / convergence verified against an isolated
  PostgreSQL schema; Rust unit tests and compile checks passed.
- Scope: the "payment succeeded but the order/subscription never settled" window of
  the Token Plan payment pipeline. The audit started from the documented
  default of the payment compensation worker and followed an already-succeeded
  payment attempt to its membership fulfillment.

## Findings (all confirmed by code and a live PostgreSQL test)

### 1. The default "all tenants" compensation scan was a silent no-op

`PaymentCompensationPassConfig.tenant_id = None` is documented as "every tenant
with due work". The pass passed the literal tenant `"0"` to all four claim
queries (`claim_due_payment_attempts_postgres`, `claim_succeeded_unsettled_payment_attempts_postgres`,
refund claims), which filter `tenant_id = $1`. Real attempts live under tenants
like `100001`, so with the worker enabled and no tenant override, nothing was
ever claimed. `list_due_compensation_tenants_postgres` existed but was never
called.

The same default was wrong for organization scope: `organization_id = None`
matched only the platform sentinel `'0'` (`organization_id = '0' AND $2 IS NULL`),
so organization-scoped payments were never claimed unless the operator named
one organization. This also affects the order's own retry decisions.

### 2. Settled-attempt convergence rejected its own synthetic amount

`converge_settled_payment_attempt` builds a canonical, server-owned payload
`{amount, currency, query_status, source: "payment-convergence"}` from the
persisted attempt. Settlement integrity validation then called the
provider-shaped extractor (`extract_notified_payment_amount`) on it. Only
Stripe's shape accepts a top-level `amount`; alipay expects `total_amount`,
WeChat expects `amount.total`, sandbox has no extractor. The ingestion rejected
the event with `payment_amount_missing: provider success notification has no
amount` (confirmed by the persisted `commerce_payment_webhook_event` row) and
`converged_payments` still counted the attempt as handled. A settled payment
attempt whose order had not recorded success could therefore never converge for
those providers.

### 3. A paid membership order had no order-side fulfillment receipt and no retry

Membership orders are inserted with `fulfillment_status = 'unfulfilled'`. After
an accepted membership fulfillment the order stayed `unfulfilled` forever, so:

- operations could not distinguish "paid and delivered" from "paid, credit lost";
- `payment_success.retrieve` (and the cashier checkout dialog) treated the order
  as paid/completed as soon as the PSP success was recorded — before the
  subscription existed;
- when the membership fulfillment call failed (for example a membership
  outage/deferred snapshot) the order was already `payment_status = success`,
  so `claim_succeeded_unsettled_payment_attempts_postgres` (which requires
  `payment_status <> 'success'`) no longer claimed it. After the PSP webhook
  retry window there was no path that would ever retry, leaving a paid buyer
  without the plan.

### 4. The DB test fixture could not bootstrap (tests silently skipped)

`split_order_e2e_sql_statements` split the fixture SQL on `;` before removing
SQL line comments. A comment line containing a semicolon left a fragment as a
bogus statement; pool creation failed and the `let Some(pool) = fixture() else
{ "SKIP" }` pattern reported "not configured", so the whole compensation test
file silently skipped even with a reachable PostgreSQL. After fixing the
splitter all 4 existing tests ran and passed; 2 new tests were added.

## Change

### `sdkwork-payment`

- `compensation_claim.rs`
  - new `claim_paid_unfulfilled_membership_attempts_postgres`: claims succeeded
    attempts whose membership order is `paid` + `payment_status in (success,
    succeeded, paid)` + `fulfillment_status = 'unfulfilled'`, excluding
    refund-in-progress orders and orders that already used 8 retries
    (`fulfillment_credit_attempt < 8`); `FOR UPDATE SKIP LOCKED`, min-age windowed.
  - `list_due_compensation_tenants_postgres` now also lists tenants that have
    (a) succeeded attempts whose order never recorded success and (b) paid
    membership orders whose fulfillment never completed.
  - all compensation claim org predicates now treat `organization_id = None`
    as "all organizations in the tenant", not "the `'0'` sentinel only".
- `webhook_amount.rs`: new `extract_internal_converged_payment_amount` for the
  canonical convergence payload (`amount` minor integer + `currency`), still
  compared with the persisted attempt by the existing integrity check.
- `postgres_webhook_ingestion.rs`, `webhook_replay.rs`: use that extractor when
  the persisted settlement source is `InternalConverged` (live ingest and
  operator replay), so the converged event can be applied and replayed.

### `sdkwork-order`

- `run_payment_compensation_pass_with_registries`: when `tenant_id` is unset,
  enumerate due tenants via `list_due_compensation_tenants_postgres` (bounded by
  batch size) and run all claim sweeps once per tenant; claim counts accumulate.
- new paid-membership sweep in the same pass: claims the orders from the new
  claim, re-enters `converge_settled_payment_attempt` (idempotent by the
  membership order-id fulfillment key), and on a failed re-dispatch increments
  the order's retry counter through the order store so the claim is bounded.
- `OwnerOrderPaymentStatePort::mark_owner_order_fulfilled` (default no-op for
  test doubles) implemented by `PostgresCommerceOrderStore`:
  `mark_membership_order_fulfilled` sets `fulfillment_status = 'fulfilled'`
  only for `subject = 'membership'`, `payment_status in success/succeeded/paid`,
  `status = 'paid'`, `fulfillment_status='unfulfilled'` — idempotent, never
  overrides a refunding/terminal order.
- `settle_owner_order_after_payment_success_with_registry`: after the membership
  handler accepted fulfillment (`accepted = true`), calls
  `mark_owner_order_fulfilled`; a storage failure fails the webhook so the PSP
  retry replays the idempotent membership fulfillment.
- `record_membership_fulfillment_retry_failure` increments
  `fulfillment_credit_attempt` for a failed paid-unfulfilled re-dispatch.
- `test_postgres_pool.rs`: strip `--` comment lines before splitting the fixture
  SQL on `;`; DB-backed tests no longer silently skip on the comment fragment.

## Tests added

- `claim_paid_unfulfilled_membership...` path via a real PostgreSQL schema:
  - `paid_membership_order_without_fulfillment_is_recovered_and_marked_fulfilled`:
    seeds a paid membership order (payment_status success, fulfillment
    unfulfilled) with a succeeded attempt; one pass claims it once, the
    accepting membership port runs, the order becomes fulfilled; a second pass
    claims nothing.
  - `compensation_pass_without_tenant_filter_scans_due_tenants`: same fixture
    with `tenant_id: None` / `organization_id: None` proves the default scan is
    no longer a no-op.
- `webhook_amount::tests::internal_converged_amount_uses_canonical_payload_for_any_provider`.

## Verification

| Command | Result |
| --- | --- |
| `cargo check -p sdkwork-payment-repository-sqlx` (WSL toolchain) | passed |
| `cargo check -p sdkwork-order-service -p sdkwork-order-repository-sqlx -p sdkwork-order-integration-payment -p sdkwork-order-service-host` | passed |
| `cargo check --tests -p sdkwork-order-service -p sdkwork-order-repository-sqlx` | passed |
| `cargo test -p sdkwork-payment-repository-sqlx --lib webhook_amount` | 11 passed |
| `SDKWORK_DATABASE_TEST_POSTGRES_URL=<local dev PG> SDKWORK_DATABASE_TEST_POSTGRES_SCHEMA=sdkwork_order_comp_test cargo test -p sdkwork-order-integration-payment --test payment_compensation_standard -- --test-threads=1` | 6 passed (4 existing + 2 new); first run exposed `payment_amount_missing`, the fix was verified in the rerun |

The test schema was a dedicated `sdkwork_order_comp_test` schema created by the
fixture through the documented `SDKWORK_DATABASE_TEST_POSTGRES_SCHEMA` switch,
so no public-schema data was touched.

## Follow-ups not changed

- Personal token-plan action inference still uses `current.status.active`, which
  is `false` in `grace_period` (`membership_status` is reported as `expired`).
  A lapsed personal member is therefore routed to `purchase` rather than
  `renew`. Documented in the previous review; changing it alters shared
  membership status semantics used beyond checkout.
- The order status is intentionally kept `paid` after membership fulfillment;
  only `fulfillment_status` advances to `fulfilled`. Changing the order status
  to `fulfilled` would affect other lifecycle readers (shipping/cancel paths)
  and is a separate contract decision.
- `worker_enabled_from_env()` returns `true` when
  `SDKWORK_ORDER_PAYMENT_COMPENSATION_WORKER_ENABLED` is absent (the
  sdkwork-order operations table calls the default "disabled"), and the order
  API assembly spawns the worker. So the tenant-`0` no-op scan was live in the
  default deployment; this fix makes that default worker actually converge.
  The code/documentation disagreement about the default should be reconciled
  separately.
