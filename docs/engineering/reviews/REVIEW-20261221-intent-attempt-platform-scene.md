# REVIEW-20261221 (continued): intent → attempt path derives the platform scene from the payment method

- Status: fixed and verified (payment repository).
- Scope: `create_owner_payment_attempt` in `postgres_payment_intent.rs` — the
  path that creates an attempt for an existing payment intent.

## Finding

After the cashier and direct-product fixes, `create_owner_payment_attempt` still
called `select_payment_channel_postgres(..., None)` for the scene argument. The
payment intent table stores `payment_method` but no scene (the schema has no
scene column), so the operator configurations that depend on the scene stayed
inert on this path:

- channel `scene_code` preference was a no-op;
- route rules with `client_platform` never matched.

## Change (sdkwork-payment)

- `shared.rs` `client_platform_for_payment_scene` now also accepts the display
  method keys that appear as `commerce_payment_intent.payment_method`:
  - `wechat_pay` → `api` (its seeded channel is `recharge-wechat-pay`, scene `api`);
  - `alipay` → `web` (its seeded channel is `recharge-alipay`, scene `web`).
  The existing product-code / productType mappings are unchanged. Test
  `payment_scene_products_map_to_channel_platforms` gained the two assertions.
- `postgres_payment_intent.rs`: `create_owner_payment_attempt` derives
  `platform_scene = client_platform_for_payment_scene(&intent.payment_method)`
  and passes `Some(platform_scene.as_str())` to
  `select_payment_channel_postgres`. The stored intent/attempt rows are
  untouched (the intent has no scene field).

## Verification

- `cargo test -p sdkwork-payment-repository-sqlx --lib` (WSL): **126 passed**
  (assertions extended in `shared::tests::payment_scene_products_map_to_channel_platforms`).

## Still open

- Local `sdkwork_ai_dev` migration/seed gap.
- The production/standard seed intentionally keeps the sandbox template active
  (`tests/static/placeholder.test.mjs` asserts it; the sandbox adapter is
  local-only and the unsigned webhook is disabled outside dev/test).
