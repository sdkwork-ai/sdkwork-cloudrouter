# REVIEW-20261221 (continued): `balance` was accepted by order routes but no payment side can charge it

- Status: fixed and verified (order app API routes).
- Scope: payment-method validation in order / membership / recharge / app-template
  order routes.

## Finding

Four order app API routers accepted `balance` in their payment-method whitelist:

- `order_router.rs` `ALLOWED_PAYMENT_METHODS`
- `membership_router.rs` `ALLOWED_PAYMENT_METHODS`
- `recharge_router.rs` `ALLOWED_PAYMENT_METHODS`
- `app_template_router.rs` `ALLOWED_PAYMENT_METHODS`

The order routes do not settle a balance themselves: they forward the method to the
payment service (`pay_owner_order`), which selects a channel via
`select_payment_channel_postgres` and resolves a provider adapter. The payment repository
contains **no** `balance` method, channel, provider code, or adapter (grep for `balance` /
`wallet_balance` in `sdkwork-payment/crates` returns nothing). A caller sending `balance`
therefore passed order validation and failed later at channel selection with an opaque
"no eligible payment channel" conflict, with a payment intent row created for a method that
can never settle.

The mobile client already hides `balance` by default; its comment says only a host that
mounts an account-balance capability would inject it through the runtime override. Such a
host would still fail at the payment step, because nothing on the payment side implements
the ledger hold/settle path.

## Change (sdkwork-order)

- Removed `"balance"` from `ALLOWED_PAYMENT_METHODS` in the four routers above (allowed
  methods are now `wechat_pay`, `wechat_h5`, `wechat_jsapi`, `alipay`, `alipay_wap` for
  orders; `wechat_pay`, `alipay` for membership / recharge / app-template).
- Documented in `order_router.rs` why `balance` is absent.
- Unit test `balance_is_rejected_until_the_payment_service_can_charge_it` (order router):
  `balance` is rejected with the "payment method must be one of" validation error;
  `wechat_pay` still passes.
- The legacy `wallet_balance` payment-product mapping in `recharge_router.rs` /
  `postgres_recharge.rs` is left untouched for reading existing stored rows.

Callers sending `balance` now receive a 400 validation error that lists the accepted
methods, instead of a payment that can never select a channel. If a real balance payment
is implemented later (payment method + channel + provider adapter + ledger settlement),
`balance` can be re-added to the whitelist.

## Verification

- `cargo test -p sdkwork-routes-order-app-api --lib` (WSL): **78 passed**, including
  `order_router::tests::balance_is_rejected_until_the_payment_service_can_charge_it`.
- `git diff --stat` limited to the four router files.

## Still open

- `payment_scene` on order routes is a product name while channel `scene_code` /
  route-rule `client_platform` expect `web` / `app` / `mini_program` / `api`; the
  selector's platform match still never fires for order-route checkouts.
- Local `sdkwork_ai_dev` migration/seed gap.
- The production/standard seed intentionally keeps the sandbox template active
  (`tests/static/placeholder.test.mjs` asserts it; sandbox adapter is local-only and the
  unsigned webhook is disabled outside dev/test). Operators who do not want the visible
  `sandbox_test` method in production should remove it from the production seed profile.
