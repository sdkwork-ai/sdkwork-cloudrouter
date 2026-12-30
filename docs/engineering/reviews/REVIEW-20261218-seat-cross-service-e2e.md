# REVIEW-20261218: Live cross-service seat E2E (membership ⇄ order ⇄ payment ⇄ account ⇄ CloudRouter)

> 历史记录（2026-12-30 更新）：测试夹具已不再写入 `iam_gateway_membership`（该表已由
> migration `0087_retire_iam_gateway_membership` 删除）；成员关系直接使用 IAM
> `iam_organization_membership`，见 `REVIEW-20261230-iam-membership-billing-subject-authority.md`。

- Status: implemented and PASSED locally (1 test, one process, one disposable PostgreSQL schema).
- Scope: `sdkwork-cloudrouter` (new test crate), with narrow production fixes in
  `sdkwork-order` and `sdkwork-payment` found by running the chain.
- Timeline reference: tree `tree-653cf2ab1f27f981`, task `seat-e2e-regression`.

## Test location and command

- Package: `services/sdkwork-cloudrouter-seat-e2e-tests`
- Test: `services/sdkwork-cloudrouter-seat-e2e-tests/tests/seat_cross_service_live_e2e.rs`
  (single `#[tokio::test] fn seat_cross_service_live_e2e`, requires
  `SDKWORK_DATABASE_TEST_POSTGRES_URL`; without it the test prints a skip and returns).
- Command actually run (Windows, MSVC linker + `CFLAGS=/std:c11` needed only to build the
  aws-lc-sys dependency on this host):

```text
SDKWORK_DATABASE_TEST_POSTGRES_URL=postgresql://postgres@127.0.0.1:55451/postgres?sslmode=disable \
  cargo test -p sdkwork-cloudrouter-seat-e2e-tests --test seat_cross_service_live_e2e -- --nocapture
```

The local wrapper `.tmp/run-seat-xsvc.bat` additionally calls `vcvars64.bat`, sets
`CFLAGS=/std:c11`, `TEMP/TMP` to a workspace temp dir, then runs the command above.
The same commands are in `.tmp/build-seat-xsvc.bat` (compile only).

Final result (2026-12-18):

```text
running 1 test
test seat_cross_service_live_e2e ... ok

test result: ok. 1 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 14.19s
```

An earlier clean run after the last production fix also passed in 13.32s (exit 0).

## Disposable database

- Fresh PostgreSQL 16.4 instance from `D:/sdkwork-space/.local-pg/bin`, own data dir
  `D:/sdkwork-space/.local-pg/data-seat-xsvc-e2e-20261218`, port `55451`, database
  `postgres` (fresh `initdb`, trust auth, no shared data).
- Log: `D:/sdkwork-space/.local-pg/pg-seat-xsvc-e2e-20261218.log`.
- The test creates one schema `seat_xsvc_e2e_<pid>_<micros>` and sets
  `search_path = <schema>, public`; it drops that schema (CASCADE) in a finally-style
  block even when an assertion unwinds. It installs only the shared `pg_trgm` extension
  (the CloudRouter baseline creates a `gin_trgm_ops` index before its own trailing
  `CREATE EXTENSION` statement) and cleans schemas left by earlier failed runs of this
  test by its own name prefix.
- The instance is stopped after the run; the disposable data dir/log are left in place
  for inspection.

## What ran in ONE process against ONE schema

All baselines are the modules' real DDL: account, CloudRouter, gateway IAM,
sdkwork-models, membership, order, payment, IAM, plus the real tenant/seat migrations
(membership 0004/0005/0014–0020, order 0038–0041, CloudRouter 0020/0025–0028/0030).

| # | Link | Real code exercised and asserted |
| --- | --- | --- |
| 1 | Seed | IAM tenant/user/org/owner membership/department/closure/department assignment + canonical RBAC (role, permission `commerce.memberships.seats.manage`, role-permission, organization-scope binding), `iam_gateway_membership` projection, team package group/plan/package (seat credit policy), CloudRouter model/resource/upstream supplier/account/group/pricing fixtures. |
| 2 | Paid purchase | Real `PostgresCommerceMembershipOrderStore::create_membership_order` (`purchase`, 8 seats) → real order settlement snapshot → `fulfill_paid_purchase` (the method the paid callback path calls) → active organization-bound team subscription + frozen term + credit cycle. |
| 3 | Paid add_seats | Real order store `create_membership_order` (`add_seats`, 2) freezes the prorated term quote → real `fulfill_paid_purchase` → `seats_purchased` 8 → 10. |
| 4 | Token Bank lot | Real `process_due_team_credit_postings` with real `PostgresCommerceAccountStore` → `acct_token_bank_lot` / `membership_team_credit_posting` posted. |
| 5 | Seat admission | Real membership `create_team_seat_policy` (`login`) → real `billing_subject_resolver_for_pool` (login trigger + `PostgresTeamSeatAdmissionResolver`) allocates an active `dept_login` seat and admits it; asserted active seat assignment + active `dept_login` claim. |
| 6 | Invocation + gate | One request through `invocation_router_with_full_pipeline_and_provider_adapter_config` with `PostgresGatewayBillingStore` (team credit gate + hold + settlement), `PostgresGatewayUsageRecorder`, real pricing snapshot, loopback mock provider. Asserted 200, provider reached once with the resolved upstream credential and model. |
| 7 | Usage attribution + debit | Two `ai_metering_usage` facts persisted: `commerce_subscription_id` = membership subscription, `usage_attribution_status='resolved'`, `seat_attribution_status='not_applicable'`, attribution snapshot membership subscription + seat-assignment ids, `billing_organization_id` = org; the team Token Bank lot remaining decreased and a DEBIT ledger entry exists. |
| 8 | Paid top-up | Real account `grant_token_bank_lot` with source `paid_token_bank_topup` (cap-eligible) as a different source pool. |
| 9 | Seat shrink + refund | Real order store `create_membership_seat_shrink_request` with the REAL `StorePaymentRefundExecutorAdapter::postgres` (sandbox provider) → membership shrink receipt; credit-cap posting via `process_due_team_credit_postings` → only `team_seat_credit` lot is capped, paid top-up lot stays 7000/7000. Replay with the same idempotency key: `replayed=true`, identical frozen quote, no extra `commerce_refund` / refund request / obligation (no second PSP submission). |
| 10 | Zero-Credits denial | Org lots zeroed (exhausted-wallet state), second team request → 403 `team_credits_required` from the pipeline's `TeamServiceCreditInterceptor`, provider captured count unchanged, no new usage rows, no new account ledger entry. |

## Production bugs found by this live chain and fixed minimally

1. **Paid team term always failed when the package had a seat-credit policy**
   (`sdkwork-order`, `crates/sdkwork-order-repository-sqlx/src/postgres_membership_order.rs`,
   lines 162 and 202). `membership_package.seat_credit_monthly_amount` is `INTEGER`
   (migration 0017) but the order package loader selected it raw and decoded it as
   `Option<i64>` with `try_get(...).ok().flatten()`. SQLx's strict type check failed and
   silently produced `None`, while `seat_credit_policy_version` was `Some`, so
   membership rejected the paid capture with
   `team term capture has an invalid monthly credit policy`.
   Fix: `CAST(p.seat_credit_monthly_amount AS BIGINT) AS seat_credit_monthly_amount` in
   both package-loading SELECTs (scoped and public-platform). The package-row fixture
   with 2000 already proved the column read `Some(2000)` before the fix; the order
   snapshot captured `None` until the cast.

2. **Multi-line seat-shrink partial refunds always failed payment evidence validation**
   (`sdkwork-payment`,
   `crates/sdkwork-payment-repository-sqlx/src/postgres_refund.rs`, line 1083).
   `ensure_dedicated_membership_seat_shrink_refund` joined the aggregate
   `commerce_membership_seat_refund_quote` (`request_id = shrink request`) and compared
   its sums with one line's obligation/captured payment. With a shrink spanning the
   purchase order and the add_seats order the aggregate quote is 39,598 / paid 99,000 /
   captured NULL while the obligation line is 31,679 against captured 79,200, so the
   payment refund was marked failed with
   `membership_seat_shrink_refund_evidence_invalid`. Single-order shrink tests passed
   because aggregate == line there.
   Fix: join `commerce_membership_seat_refund_quote_line q` on
   `q.tenant_id = o.tenant_id AND q.id = o.quote_line_id`. The per-line quote row carries
   every compared field (quoted refund, paid, prior refunds, refundable-before,
   captured amount/currency, payment attempt).

No other production change was made. Temporary diagnostics added while debugging
(the usage-recorder rate identity mismatch warning) were removed again.

## Narrow infrastructure/visibility change

- `crates/sdkwork-cloudrouter-edge-runtime/src/lib.rs`: re-export
  `PostgresGatewayBillingStore` (`pub use gateway_billing_account::PostgresGatewayBillingStore;`)
  so the dedicated test crate can use the real production billing store. No behaviour change.
- New workspace package `services/sdkwork-cloudrouter-seat-e2e-tests` plus its
  `Cargo.toml`/`src/lib.rs`/test and `Cargo.lock` entries; workspace deps gained
  `sdkwork_order_integration_membership` and `sdkwork_order_integration_payment` (the
  latter is used by the test for the sandbox refund executor; the former is catalogued for
  the paid-path adapters).

## Deliberately not exercised / residual risks

- No HTTP cashier or PSP webhook signature path: the test uses the real order store
  (order + settlement snapshot) and the real membership `fulfill_paid_purchase` method
  that the paid-notify path calls. The captured `commerce_payment_attempt` rows
  (provider `sandbox`) are fixture facts, as in the existing order/membership live
  harnesses; the resulting membership subscription/term/cycle/posting, seat, account
  lot and ledger rows are all written by real repository code.
- The sandbox payment provider is local by design: its refund returns success without a
  remote PSP call, and the real `StorePaymentRefundExecutorAdapter` still creates the
  `commerce_refund` record, drives `commerce_order_refund_request` and the refund
  obligation to `completed`.
- Zero-Credits is reached by zeroing the organization's usable lot rows after the asserted
  consumptions (an exhausted-wallet state); the gate itself is read-only and real.
- The optional BYOK zero-credit-with-seat scenario is not included.
- The membership login trigger is exercised through CloudRouter's real composed resolver;
  the membership-side manager login trigger (not used by CloudRouter) is not re-tested
  here.

## Reproduce / inspect

- Test: `services/sdkwork-cloudrouter-seat-e2e-tests/tests/seat_cross_service_live_e2e.rs`
- Command and pass output: see the top of this document and `.tmp/run-seat-xsvc.log`
  (last line: `test result: ok. 1 passed; 0 failed; ... finished in 14.19s`).
- Build log: `.tmp/build-seat-xsvc.log`.
