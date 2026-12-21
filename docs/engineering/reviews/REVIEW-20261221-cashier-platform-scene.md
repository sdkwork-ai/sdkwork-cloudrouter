# REVIEW-20261221 (continued): cashier payments now carry a platform scene (with legacy-null compatibility)

- Status: fixed and verified (order app API cashier router + payment repository
  scene comparison).
- Scope: the cashier-page payment flow (`cashier_router.rs` → `pay_owner_order`),
  which is the dominant checkout path (orders created with the default
  `mobile_cashier_h5` product).

## Finding

`cashier_router.rs` built `PayOwnerOrderCommand` with `payment_scene: None`
("the cashier scene is display metadata"). As a consequence:

- `commerce_payment_channel.scene_code` preference never matched a cashier
  payment (all channels ranked 1);
- route rules carrying `client_platform` never matched a cashier payment.

The previous change normalized product codes passed by the direct order routes
(`wechat_native`, ...) and the payment App API `productType`, but the cashier
path still sent `None`, so the operator configuration stayed inert for the main
flow.

## Change

### sdkwork-order — `cashier_router.rs`

- new `cashier_payment_scene(payment_method)` mapping the chosen cashier method
  to the platform vocabulary:

  | method | scene |
  | --- | --- |
  | `wechat_pay` | `api` |
  | `wechat_h5`, `alipay`, `alipay_wap` | `web` |
  | `wechat_jsapi` | `mini_program` |
  | anything else | `None` |

- the `PayOwnerOrderCommand` now carries that scene (the provider method key is
  still `payment_method`; the payment service already normalizes product codes
  at the same boundary).
- unit test `cashier_payment_scene_maps_methods_to_channel_platforms`.

### sdkwork-payment — `shared.rs` (rollout compatibility)

In-flight attempts created before this change were persisted with
`paymentScene: null`. Under the strict comparison a retry or a refreshed cashier
page (same idempotency key / same pending attempt) would suddenly be a scene
mismatch → idempotency conflict or a new attempt (invalidating the displayed
QR). To keep those attempts usable:

- `ensure_owner_payment_idempotency_replay_matches`: a persisted `paymentScene`
  of `null` is treated as compatible with a requested platform scene;
- `owner_payment_reuse_matches`: same legacy-null wildcard for attempt reuse;
- two explicit, different non-null scenes still conflict exactly as before;
- unit test `legacy_null_scene_attempts_stay_reusable_and_replayable` (legacy
  null reusable/replayable with `web`; explicit `api` still conflicts).

New cashier attempts persist the platform scene, so subsequent requests compare
the same explicit scene.

## Verification

- `cargo test -p sdkwork-payment-repository-sqlx --lib` (WSL): **126 passed**
  (125 before + 1 new), including
  `shared::tests::legacy_null_scene_attempts_stay_reusable_and_replayable`.
- `cargo test -p sdkwork-routes-order-app-api --lib` (WSL): **79 passed**
  (78 before + 1 new), including
  `cashier_router::tests::cashier_payment_scene_maps_methods_to_channel_platforms`.

## Still open

- Local `sdkwork_ai_dev` migration/seed gap.
- The production/standard seed intentionally keeps the sandbox template active
  (`tests/static/placeholder.test.mjs` asserts it; the sandbox adapter is
  local-only and the unsigned webhook is disabled outside dev/test).
