# REVIEW-20261221 (continued): normalize `payment_scene` product codes to the channel platform vocabulary

- Status: fixed and verified (payment repository, channel selection only).
- Scope: `select_payment_channel_postgres` inputs in `pay_owner_order`.

## Finding

`select_payment_channel_postgres` compares the caller's `payment_scene` ($6) with:

- `commerce_payment_channel.scene_code` (preference ranking: exact match first), and
- `commerce_payment_route_rule.client_platform` (rule match).

The seeded channels use the platform vocabulary `web` / `api` / `app` / `mini_program`.
Order routes send the **payment product code** as `payment_scene`
(`wechat_native`, `alipay_qr`, `mobile_cashier_h5`), and the payment App API may send a
`productType` (`native`, `h5`, `jsapi`). Those values never equal a channel `scene_code`
or a route-rule `client_platform`, so:

- route rules carrying `client_platform` never matched an order-route payment;
- the channel `scene_code` preference was a no-op (all channels ranked 1).

(The policy-scene half of the old `payment_scene` mismatch was fixed earlier by deriving
the checkout scene from the order subject; this change addresses the channel-selection
half.)

## Change (sdkwork-payment)

- `crates/sdkwork-payment-repository-sqlx/src/shared.rs`: new pure
  `client_platform_for_payment_scene(scene)` normalizing product codes / product types
  into the platform vocabulary (trimmed, lower-cased):

  | input | platform |
  | --- | --- |
  | `wechat_native`, `alipay_native`, `alipay_qr`, `native`, `sandbox_test` | `api` |
  | `wechat_jsapi`, `alipay_jsapi`, `jsapi`, `miniprogram` | `mini_program` |
  | `wechat_app`, `alipay_app`, `app` | `app` |
  | `wechat_h5`, `alipay_wap`, `alipay_pc`, `wechat_pc`, `h5`, `pc`, `wap`, `web`, `mobile_cashier_h5`, `stripe_card`, `apple_pay`, `google_pay`, `card` | `web` |
  | anything else (already platform-like or unknown) | unchanged (lower-cased) |

- `postgres_owner_order_payment.rs`: `pay_owner_order` passes the normalized value to
  `select_payment_channel_postgres` only. The persisted attempt snapshot, the idempotent
  replay comparison and the attempt-reuse comparison keep the caller's original
  `payment_scene`, so no existing attempt/identity behavior changes.
- unit test `payment_scene_products_map_to_channel_platforms`.

## Verification

- `cargo test -p sdkwork-payment-repository-sqlx --lib` (WSL): **125 passed** (124 before
  + 1 new), including `shared::tests::payment_scene_products_map_to_channel_platforms`.
- Dev DB probe (`commerce_payment_channel` joined to methods `wechat_pay` / `alipay`)
  shows a single channel each (`recharge-wechat-pay` scene `api`; alipay has none in the
  local DB), so the scene-rank ordering outcome for the seeded catalog is unchanged; the
  functional effect is that route rules with `client_platform` now match for direct
  product checkouts.

## Still open

- The cashier-page flow (`cashier_router.rs` → `pay_owner_order` with
  `payment_scene: None`) and `create_payment_attempt` (also `None`) still send no scene,
  so route rules with `client_platform` do not apply to those payments. Setting a scene
  there would change attempt-reuse/idempotency identity for in-flight attempts (a stored
  `None` scene would no longer match), so it needs a deliberate migration/rollout decision.
- Local `sdkwork_ai_dev` migration/seed gap.
- The production/standard seed intentionally keeps the sandbox template active
  (`tests/static/placeholder.test.mjs` asserts it; the sandbox adapter is local-only and
  the unsigned webhook is disabled outside dev/test).
