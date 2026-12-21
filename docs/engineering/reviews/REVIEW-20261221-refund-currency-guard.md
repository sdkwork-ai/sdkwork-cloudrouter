# REVIEW-20261221 (continued): Refund flow — currency must match the paid attempt

- Status: hardened and verified (payment repository); no functional defect was
  reproduced through the current callers, but the store lacked a guard any
  caller could slip through.
- Scope: `create_owner_refund_inner` in `postgres_refund.rs` and the refund
  callers across payment backend / order integration.

## What the refund flow already does (checked)

- The order row is locked (`FOR UPDATE`) for the refund transaction, so
  concurrent refunds serialise.
- The refundable bound is the **succeeded payment attempt amount** (not the
  order total): `validate_refund_bounds` rejects `<= 0` and `> paid`.
- Already reserved refund amounts (`submitted`/`processing`/`succeeded` etc.)
  are summed for the same tenant/org/order/currency and the new refund must fit
  the remaining amount.
- Idempotent replay by idempotency key verifies the request (amount, order,
  attempt, purpose...) before returning the existing refund.
- Both the admin refund API (`backend_payment_refund_router.rs`) and the
  app/test refund paths pass `payment.currency_code` / `attempt.currency_code`
  — i.e. the paid attempt's currency — into `CreateOwnerRefundCommand`.
- Provider refund submission uses the stored attempt provider context (provider
  account, provider code) and refuses a missing binding; order-side refund
  requests carry the obligation's currency.

## Gap

`create_owner_refund_inner` read the paid attempt, used `paid_currency_code` for
the reserved-amount sum, but never compared it with `command.currency_code`,
which is what was written to `commerce_refund.currency_code` (and to the
refund event, and what the provider submission treats as the refund currency).
A caller that passed a different currency (e.g. the `CreateOwnerRefundCommand::new`
default `"CNY"` for a USD payment) would therefore persist and submit a refund
in one currency while the bound math ran in another.

## Change (sdkwork-payment)

- `shared.rs`: new `ensure_refund_currency_matches(command_currency, paid_currency)`
  (case/space-insensitive compare; validation error otherwise) with unit test
  `refund_currency_must_match_the_paid_currency`.
- `postgres_refund.rs`: `create_owner_refund_inner` calls the check immediately
  after loading the succeeded attempt and its currency.

## Verification

- `cargo test -p sdkwork-payment-repository-sqlx --lib` — 124 passed
  (123 before + 1 new).
- `cargo check -p sdkwork-payment-repository-sqlx` — passed.

## Still open (from earlier reviews)

- `payment_scene` on order routes is a product name while channel `scene_code`
  and route-rule `client_platform` expect `web` / `app` / `mini_program` / `api`.
- Route-rule filter dimensions (`purchase_type`, `country_code`, `user_segment`,
  `risk_level`) are ignored by `payment_channel.rs`.
- `balance` is allowed by order routes but has no method/channel/payment path.
- Local `sdkwork_ai_dev` migration/seed gap; active sandbox rows in the
  production seed profile.
