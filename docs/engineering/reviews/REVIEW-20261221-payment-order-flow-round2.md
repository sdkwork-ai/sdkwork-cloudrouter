# REVIEW-20261221 (continued): Payment order flow — round 2

- Status: one additional defect fixed and verified; remaining findings documented.
- Scope: the order→payment checkout used by the Cloud Router cashier, the payment
  center configuration surface, and the settlement/completion signals.

## Fixed: the PC cashier ignored the order's chosen payment method

`sdkwork-cloudrouter-pc`'s cashier driver took `options.paymentMethod ?? 'wechat_pay'`
and the cashier page always created the driver without options, so it always sent
`{ paymentMethod: 'wechat_pay' }` to `POST /orders/{id}/payments` regardless of the
order the buyer had created.

- An order created with `paymentMethod: 'alipay'` (H5 lets the buyer choose
  WeChat/Alipay) was still paid through the WeChat channel when its cashier link
  was opened in the PC cashier; if WeChat was not configured that channel
  selection failed even though Alipay was active.
- The order read model already returns `paymentMethod`; the PC cashier's
  `CloudRouterCashierOrder` simply did not read it.

Fix (`sdkwork-cloudrouter`, `fix(cashier): pay with the order's chosen payment method`):

- `cashierService.ts`: `CloudRouterCashierOrder.paymentMethod` is mapped from the
  order's `paymentMethod`; the driver defaults to `order.paymentMethod` and only
  falls back to `wechat_pay` when the order carries no method. An explicit
  `options.paymentMethod` still wins.
- The idempotency key (`cloudrouter-cashier-payment:<order>:<method>-…`) therefore
  also reflects the real method.
- Tests in `apps/sdkwork-cloudrouter-pc/tests/cashier-checkout-driver.test.ts`:
  mapping keeps `paymentMethod`; driver sends `alipay` for an alipay order, and an
  explicit option still overrides. 11 passed (9 existing + 2 new); the other
  cashier runtime tests (expiry/idempotency) 8 passed.

## Verified in this round (no change needed)

- When `pay_owner_order` creates a new attempt (different method/scene/metadata),
  `enrich_owner_order_payment_postgres_locked` calls
  `close_owner_order_provider_attempts_postgres(..., Some(&current_attempt_id))`:
  sibling `created/pending/processing` attempts of the same order are closed at
  the provider and locally, so two live PSP trades are not left open by a method
  switch. If a second attempt still manages to succeed after the order is paid,
  `mark_owner_order_payment_succeeded` classifies it as
  `duplicate_payment_success` for operator reconciliation instead of re-crediting.
- `pay_owner_order` locks the order `FOR UPDATE`, takes amount/currency only from
  the order row, validates positive two-decimal money and order expiry, and reuses
  an active attempt only when method, payment scene and payment metadata match.
- `confirm_owner_order_payment` is replay-safe per attempt (`replayed: true`) and
  `settle_owner_order_after_payment_success` runs fulfillment idempotently by
  order id; the membership fulfillment milestone (`fulfillment_status='fulfilled'`)
  is recorded only after the membership port accepted the settlement.

## Remaining findings (still open)

1. **`payment_scene` vocabulary mismatch (previous C1).** Order/App callers send a
   product-oriented value (`wechat_native`, `alipay_qr`, `mobile_cashier_h5`, or
   the payment UI `productType` such as `h5`/`native`/`jsapi`/`app`), while
   `select_payment_channel_postgres` compares it to channel `scene_code`
   (`api/web/app/mini_program`) and route-rule `client_platform`, and
   `owner_order_checkout` passes it to scene-policy `scene`
   (`checkout/membership/points_recharge`). Consequence: the seeded `membership`
   and `points_recharge` scene policies never match order-based checkouts, and
   active route rules with a `client_platform` never match. Because the value
   simply fails every comparison, channel selection falls back to priority/sort
   order; it is inert rather than misrouting. The fix needs an explicit
   scene / clientPlatform / product split across the order→payment contract.
2. **Route rule dimensions that are silently ignored (previous C2).** The admin
   form and API accept `purchase_type`, `country_code`, `user_segment`,
   `risk_level`, but `payment_channel.rs` requires them to be NULL. (CloudRouter's
   own `payment_provider_route_resolver` compares `purchase_type` and
   `client_platform` against `scene_code`, which is another vocabulary mixture.)
3. **`balance` is an accepted order payment method with no implementation.**
   `order_router`, `membership_router`, `recharge_router` and
   `app_template_router` allow `balance`, but there is no `balance` payment method
   or channel seed and no payment-side balance path → "payment method has no
   eligible channel" (409). Either wire it to the account capability or reject it
   with a clear validation error.
4. **No admin surface for checkout scene policies (previous C4).** The payment
   backend and SDK expose list / resolve / upsert
   (`payments.checkoutScenePolicies`), but the Cloud Router payment center tabs do
   not include them.
5. **The payment-success probe conflates "paid" with "fulfilled" for membership.**
   `order_payment_succeeded` returns true for `payment_status=success` even when
   `fulfillment_status` is still `unfulfilled`; `OrderOwnerPaymentStatus` carries
   no subject/fulfillment field. PC/mobile cashiers then report completion while
   the entitlement has not landed. The round-2 compensation sweep retries the
   fulfillment, and the order-side milestone was added, but showing completion
   before the milestone is a remaining truthfulness gap. Fixing it requires
   exposing `subject`/`fulfillment_status` on the probe and teaching the PC driver
   (`SETTLED_STATUSES` includes `paid`) and the mobile cashier phase resolver to
   wait for the milestone.
6. **Local dev database is behind the committed payment seed set.** Read-only
   probes of `sdkwork_ai_dev` show `commerce_payment_checkout_scene_policy` and
   `commerce_payment_domain_setting` missing, no `alipay` alias method /
   `recharge-alipay` channel (WeChat alias exists), empty notify domains and zero
   webhook events. The committed seeds (`009_*_alipay`, `010_checkout_scene_policy`)
   contain those rows, so this is an environment migration/seed gap, not a code
   gap. All methods present there have a channel; channel↔method provider codes,
   currencies and provider accounts matched.
7. **Sandbox seed is active in production profile** (previous C6). Webhook
   adapter is environment-gated, but the active sandbox method/channel row exists
   in the production seed profile.

## Verification

| Command | Result |
| --- | --- |
| `node --import tsx --test tests/cashier-checkout-driver.test.ts` (sdkwork-cloudrouter-pc) | 11 passed |
| `node --import tsx --test tests/cashier-expiry-runtime.test.ts tests/cashier-idempotency-session.test.ts` | 8 passed |
| read-only SQL probes against `sdkwork_ai_dev` | findings 6/7 re-confirmed; no data modified |
