# REVIEW-20261221: Payment center configuration and payment-order checkout

- Status: one checkout defect fixed and verified; the remaining configuration
  gaps are documented below with evidence and the recommended owner/decision.
- Scope: the payment-center configuration chain (provider accounts -> methods ->
  channels -> route rules -> checkout scene policy) and the order-payment
  checkout that consumes it, for membership / points recharge / generic orders.

## Fixed: a scene-policy product code was used as the provider code

`owner_order_checkout.rs` resolves the checkout product from
`commerce_payment_checkout_scene_policy` when the checkout metadata carries
`appArchitecture` (the payment app API `POST /app/v3/api/payments` accepts and
forwards `appArchitecture` / `osFamily`). The policy returns a **product code**
such as `wechat_h5`, `alipay_pc`, `alipay_wap` or `stripe_card`.

The code assigned that product to the local `provider_code` variable and passed
it to `enrich_owner_order_payment_outcome`. That context is used to:

1. resolve the provider adapter (`registry.resolve(provider_code)`);
2. select the provider account by provider code;
3. build the provider notify URL (`.../webhooks/<provider_code>`).

Adapters/accounts/notify URLs are registered under provider codes
(`wechat_pay`, `alipay`, `stripe`, `paypal`, `sandbox`), not product codes.
`registry.resolve("wechat_h5")` returned `None`, so every architecture-aware
checkout that actually matched a scene policy failed with
`provider_unavailable: payment provider wechat_h5 is not configured`
(and no provider call or settlement happened).

Fix (sdkwork-payment `fix(payment): keep scene product separate from provider code`):

- the policy result is kept as `checkout_product_code: Option<String>`;
- enrichment still receives the attempt's provider code (`wechat_pay`) so
  adapter, account and notify URL resolve correctly;
- the resolved product is fed to the provider request as the method key
  (`outcome.payment_method` during enrichment -> `provider_request_context` ->
  adapter `payment_scene`), which is the field the WeChat/Alipay/Stripe adapters
  use to choose Native/H5/JSAPI or `alipay.trade.precreate` etc.;
- after enrichment the attempt's original method key is restored, so the
  persisted `commerce_payment_attempt.payment_method` and the API response keep
  the value the buyer selected.

`cargo check -p sdkwork-payment-repository-sqlx` and
`cargo test -p sdkwork-payment-repository-sqlx --lib` (120 passed) were run.

## Configuration gaps found (not changed)

### C1. `payment_scene` carries a product name, so three consumers never match

The order routes pass `payment_scene = payment_scene(&payment_product)`:
`wechat_native`, `alipay_qr`, or `mobile_cashier_h5`. The cashier's later
`POST /orders/{id}/payments` passes `pay_owner_order(payment_scene: None)`.

That one value is consumed as three different vocabularies:

| consumer | expected vocabulary | value actually passed |
| --- | --- | --- |
| `commerce_payment_checkout_scene_policy.scene` | `checkout` / `membership` / `points_recharge` | `wechat_native`, `alipay_qr`, `mobile_cashier_h5` (or NULL -> `checkout`) |
| `commerce_payment_route_rule.client_platform` | `web` / `app` / `mini_program` | the same product names / NULL |
| `commerce_payment_channel.scene_code` (scene preference) | `api` / `web` / `app` / `mini_program` | the same product names / NULL |

Consequences in the order-based checkout:

- the seeded `membership` and `points_recharge` scene-policy matrices (22 rows)
  are never read for the membership / recharge order routes;
- any route rule that sets `client_platform` is skipped by the
  `rr.client_platform IS NULL OR LOWER(rr.client_platform)=...` predicate;
- the channel `scene_code` preference never matches (all scenes tie at rank 1).

This is a cross-service contract decision (order -> payment): a single
`payment_scene` cannot be product, platform and checkout scene at once. The
minimal proposal is: send the checkout scene (`membership` / `points_recharge`
/ `checkout`) as `payment_scene`, add a separate `clientPlatform`
(`web` / `app` / `mini_program`) and `osFamily` for the scene policy, and stop
using the product name as a scene. `payment_scene` is also part of the payment
idempotency payload, so changing it affects in-flight payment-attempt reuse and
should be released with care.

### C2. Route rules with purchase type / country / user segment / risk are ignored

`payment_channel.rs` (`select_payment_channel_postgres`) only considers rules
whose `purchase_type`, `country_code`, `user_segment` and `risk_level` are
NULL:

```
AND rr.purchase_type IS NULL
AND rr.country_code IS NULL
AND rr.user_segment IS NULL
AND rr.risk_level IS NULL
```

The admin payment center lets an operator create/update all of those fields
(`backend_payment_admin_router.rs` upsert, `routeRules` search fields), and
the list shows them. After saving such a rule, the rule never participates in
channel selection; the operator sees an active high-priority rule while the
channel choice is unaffected. Either the selection must match those dimensions
(the payment command currently has no purchase/country/user-segment input) or
the admin form must mark them unsupported. Until then these settings are a
silent no-op.

### C3. `balance` is an allowed method but has no payment method/channel row

`order_router.rs` and `recharge_router.rs` accept `payment_method = "balance"`
(`ALLOWED_PAYMENT_METHODS`), but `001_payment_method_catalog.sql` and
`002_production_templates.sql` seed no `balance` method and no channel. A
`balance` payment would go through `select_payment_channel_postgres` and fail
with "payment method has no eligible channel" (409). The order module comments
say balance authorization belongs to the account capability, so either the
order route must route `balance` to that capability, or `balance` must be
removed from the accepted list with a clear validation error.

### C4. Payment admin center has no checkout-scene-policy surface

The payment backend exposes full CRUD for checkout scene policies
(`/backend/v3/api/payments/checkout_scene_policies`,
`/checkout_scene_policy/resolve`), and the seeds ship a platform matrix. The
Cloud Router payment center tabs cover providers, provider accounts, domain
settings, cashier token, methods, channels, route rules, intents, attempts,
webhook events, reconciliation runs and refunds, but there is no page for
`checkout_scene_policy`. An operator cannot see or change which product serves
a platform/OS. This is the "configuration incomplete" side of the same
features: the backend exists, the admin surface does not.

### C5. Observed in the local dev database `sdkwork_ai_dev` (not modified)

Read-only queries showed this database is behind the committed payment seed /
migration set:

- `commerce_payment_checkout_scene_policy` and
  `commerce_payment_domain_setting` tables do not exist;
- there is no `commerce_payment_method` row with `method_key='alipay'` and no
  `commerce_payment_channel` row `recharge-alipay` (the 009 seed), while the
  `wechat_pay` alias exists -- so `paymentMethod=alipay` on this DB would fail
  channel selection;
- `commerce_payment_domain_setting` / `commerce_payment_notify_domain` are
  empty and there are zero webhook events.

This is a deployment/migration completeness issue rather than a code change:
the payment engine needs the full ordered migration + seed set (including
`009_production_recharge_checkout_alipay.sql` and
`010_checkout_scene_policy.sql`) applied on each environment. The verification
commands / migration steps should be run per environment by the owner, not
patched ad hoc.

### C6. Sandbox method/channel is active in every profile

`005_production_sandbox_template.sql` is in the `production` / `standard`
profiles and inserts an active `sandbox_test` method, sandbox provider account
and channel. The sandbox *webhook* adapter is correctly gated on the
environment (`SDKWORK_PAYMENT_SANDBOX_WEBHOOK_ENABLED`, default off outside
dev/test), and the order/membership/recharge routes do not allow
`sandbox_test`. But the generic payment app API accepts any `paymentMethod`
string and resolves channels only by the DB rows; an operator enabling the
sandbox webhook in production would make the active sandbox channel reachable
through that API. Recommendation: mark the sandbox channel/method inactive (or
environment-scoped) in production seeds.

## Things that were checked and are consistent

- The generic checkout method aliases required by the order routes exist in the
  committed seeds: `008_*_recharge_checkout_wechat_pay.sql` (`wechat_pay`) and
  `009_*_recharge_checkout_alipay.sql` (`alipay`); the WeChat adapter declares
  `wechat_pay` and the Alipay adapter declares `alipay` in its product
  capabilities, and the adapters route `wechat_pay` to the Native API and
  `alipay` to `alipay.trade.precreate`.
- `select_payment_channel_postgres` filters channels by the order's real
  currency, active provider account, active method and provider code; the
  fallback only applies when the method has no channel rows at all.
- Provider credentials are write-only; `commerce_payment_provider_account`
  carries provider code/environment/settlement currency/capability flags and
  per-provider secret refs. The dev DB's Alipay account has no
  `webhook_secret_ref` but does have `certificate_ref` (Alipay callback
  verification uses the certificate/public key), which matches the adapter.
- Payment attempt reuse matches payment metadata and scene and is filtered by
  method key; amount/currency are always taken from the order row.

## Verification

| Command | Result |
| --- | --- |
| `cargo check -p sdkwork-payment-repository-sqlx` (WSL) | passed |
| `cargo test -p sdkwork-payment-repository-sqlx --lib` | 120 passed |
| read-only SQL probes against `sdkwork_ai_dev` | findings C5 confirmed; no data modified |

No live payment call was made; provider calls (WeChat/Alipay/Stripe) cannot be
exercised against real credentials in this environment.
