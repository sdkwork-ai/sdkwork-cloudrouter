# REVIEW-20261221 (continued): Payment center — checkout scene policy admin + SDK contract

- Status: implemented and typechecked.
- Scope: the payment center configuration surface (checkout scene policy) and
  the generated payment backend SDK it calls.

## Findings

### 1. The payment center had no checkout scene policy surface

The payment backend already exposes `GET /payments/checkout_scene_policies`,
`PUT /payments/checkout_scene_policies/{policyId}` and
`GET /payments/checkout_scene_policy/resolve`, and the seeds ship a platform
matrix (`checkout` / `membership` / `points_recharge`). The Cloud Router payment
center tabs covered providers, accounts, domain settings, cashier token,
methods, channels, route rules, intents, attempts, webhook events,
reconciliation runs and refunds — but there was no page for the scene policy.
An operator could not see or change which product serves a platform/OS.

### 2. The generated SDK could not satisfy the backend's required Idempotency-Key

The OpenAPI operation `checkoutScenePolicies.update` declared only the path
parameter `policyId`; it did not declare `Idempotency-Key`. The generated SDK
therefore took `requestOptions?: ApiRequestOptions` (only `signal` / `timeout`)
and could not send the header. The backend's `validate_backend_write_payload`
requires `Idempotency-Key`, so any SDK caller of this PUT would be rejected.
The operation's `200` response also referenced
`CheckoutScenePolicyResolution` (`configured` / `productCode` / `matchedScope`)
while the handler returns the saved `CheckoutScenePolicyItem` (through the
standard `{ code, data: { item }, traceId }` envelope).

## Change

### `sdkwork-payment` (OpenAPI authority + regenerated SDK)

- `sdks/sdkwork-payment-backend-sdk/openapi/sdkwork-payment-backend-api.openapi.yaml`
  and `…sdkgen.yaml`:
  - `checkoutScenePolicies.update` now declares
    `#/components/parameters/IdempotencyKey`;
  - the `200` response references a new `CheckoutScenePolicyResponse` schema
    (the standard `SdkWorkApiResponse` envelope with `data.item` of
    `CheckoutScenePolicyItem`) instead of the resolution DTO;
  - added the `CheckoutScenePolicyResponse` component schema.
- Regenerated the TypeScript backend SDK through the canonical generator
  (`sdkwork-sdk-generator/bin/sdkgen.js`). The generated `payments.ts` now has
  `update(policyId, body, params: { idempotencyKey }, requestOptions?)` sending
  the `Idempotency-Key` header and returning `CheckoutScenePolicyItem`; the new
  `checkout-scene-policy-response` type is exported. Unrelated generator
  metadata (version/README) was restored to the committed values so the diff is
  limited to the contract change.

### `sdkwork-cloudrouter` (payment center admin)

- `sdkwork-cloudrouter-pc-admin-core/src/sdk/index.ts`: re-exports
  `CheckoutScenePolicyItem` / `CheckoutScenePolicyUpsertRequest`.
- `sdkwork-cloudrouter-pc-admin-payments/src/paymentsService.ts`:
  `backendPaymentsCheckoutScenePoliciesList` and
  `backendPaymentCheckoutScenePolicyUpsert` (passes the idempotency key).
- `.../forms/PaymentMaintenanceDialogs.tsx`: `ScenePolicyFormValues`,
  `emptyScenePolicyFormValues`, `scenePolicyFormValuesFromRecord`,
  `buildCheckoutScenePolicyUpsertCommand`, `ScenePolicyFormDialog` (policy id,
  scene, app architecture, OS family, payment method, product code, status,
  priority; validates required fields and non-negative integer priority).
- `.../src/index.tsx`: new `scenePolicies` tab in the payment center
  (Provider Setup group) listing id/scene/architecture/OS/method/product/status/
  priority, create + edit actions gated by
  `commerce.payments.checkout_scene_policy.write`, and the two dialog states.
- `sdkwork-cloudrouter-pc-i18n/src/resources/admin/payments.ts`: en-US and
  zh-CN copy for the tab, dialogs and form labels.

## Verification

| Command | Result |
| --- | --- |
| `node scripts/typecheck-owned-sources.mjs` (CloudRouter PC) | owned sources passed; 22 pre-existing external sibling diagnostics unchanged |
| `node --import tsx --test payment-provider-brand.test.ts payment-provider-runtime.test.ts payment-records-query.test.ts payment-console-regression.test.ts` (admin-payments) | 21 passed |
| SDK generation via `sdkwork-sdk-generator/bin/sdkgen.js` | succeeded after the envelope schema fix; diff limited to `payments.ts`, `types/index.ts` and the new response type |
| `git status`/`git diff` review | only the enumerated files changed; unrelated AI-routing working-tree edits left untouched |

The generator's own `publish-core.mjs --action check/build` is not present in
this checkout's SDK language directory and was not run; the generated output was
typechecked through CloudRouter PC (the consumer) instead.

## Remaining (from the earlier reviews)

- `payment_scene` vocabulary mismatch (order → payment) — still open.
- Route-rule dimensions (`purchase_type`, `country_code`, `user_segment`,
  `risk_level`) ignored by `payment_channel.rs` — still open.
- `balance` accepted as an order method but has no payment method/channel — still open.
- `payment_success` probe still treats paid as fulfilled for membership — still open.
- Local `sdkwork_ai_dev` migration/seed gap and active sandbox rows in the
  production seed profile — still open.
