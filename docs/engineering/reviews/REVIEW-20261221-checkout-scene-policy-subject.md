# REVIEW-20261221 (continued): Checkout scene policy now resolves the scene from the order subject

- Status: fixed and verified (payment repository).
- Scope: which "checkout scene" feeds `commerce_payment_checkout_scene_policy`
  during owner-order checkout enrichment.

## Finding

`owner_order_checkout.rs` resolved the scene-policy product with

```
resolve_checkout_scene_product_postgres(..., context.payment_scene.unwrap_or("checkout"), ...)
```

`context.payment_scene` is the client/channel scene selector supplied by the
caller. Order routes set it to a product name (`wechat_native`, `alipay_qr`,
`mobile_cashier_h5`); the payment app UI sends `productType` values such as
`h5`, `native`, `jsapi`, `app`. None of these are the policy vocabulary
(`checkout`, `membership`, `points_recharge`) that the seed matrix and the
admin resolve endpoint use. So whenever the checkout carried `appArchitecture`
(required to consult the policy), the seeded membership / points_recharge
matrices could never match and the policy silently returned no product.

The same field is also used for channel `scene_code` preference and route-rule
`client_platform` — that part is unchanged here.

## Change (sdkwork-payment)

- `crates/sdkwork-payment-repository-sqlx/src/owner_order_checkout.rs`
  - new `checkout_scene_for_subject`: `membership` -> `membership`; the
    account-value/recharge subjects (`points_recharge`, `token_bank_recharge`,
    `token_bank_plan_purchase`, `token_bank_plan_renewal`,
    `account_recharge_package`, `coupon_recharge`) -> `points_recharge`; anything
    else -> `checkout`.
  - new `load_checkout_scene_postgres`: reads `commerce_order.subject` scoped by
    tenant, organization (same `'0'` fallback as the payment queries), owner and
    order id.
  - the policy resolution in `enrich_owner_order_payment_postgres_locked` now
    uses that scene instead of `context.payment_scene`.
  - `payment_scene` itself is untouched: it remains the client/channel selector
    for channel scene preference and route-rule platform matching, and the
    persisted attempt snapshot keeps the same value.
- unit test `checkout_scene_is_derived_from_the_order_subject`.

## Verification

- `cargo test -p sdkwork-payment-repository-sqlx --lib` — 123 passed
  (122 before + 1 new).
- `cargo check -p sdkwork-payment-repository-sqlx` — passed.

## Still open

- Order routes still pass product names as `payment_scene`, while channel
  `scene_code` and route-rule `client_platform` expect `web` / `app` /
  `mini_program` / `api`. The value never matches, so those operator
  configurations remain inert for order checkouts (the selector falls back to
  priority/sort order). Fixing this needs a real client-platform input (the
  order routes do not receive one today) or a contract change.
- The scene policy is only consulted when the checkout metadata carries
  `appArchitecture` / `osFamily`; the payment app API accepts these, but the
  order routes do not send them. Order-route checkouts therefore still derive
  the product from the selected method, which is what they did before.
- The other findings from the earlier reviews (route-rule filter dimensions,
  `balance` dead-end, `payment_success` paid-vs-fulfilled, local dev DB
  migration/seed gap, active sandbox rows in the production seed profile)
  remain open.
