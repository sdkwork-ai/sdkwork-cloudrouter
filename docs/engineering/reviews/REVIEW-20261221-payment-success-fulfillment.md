# REVIEW-20261221 (continued): payment_success now waits for the membership fulfillment milestone

- Status: fixed and verified (order service/repository/routes, mobile cashier,
  CloudRouter PC cashier).
- Scope: the order `payment_success` probe and the cashiers that use it.

## Finding

`order_payment_succeeded` (order app API) reported `paid = true` whenever the
order `status` was `paid`/`completed`/`fulfilled` or `payment_status` was
`success`/`paid`. For a membership order the fulfillment is executed by the
membership service: the order can be `payment_status = success` while
`fulfillment_status` is still `unfulfilled` (the round-2 change added the
delivery milestone and the compensation retry, but the probe never read it).

Consequence: for the window (or an extended outage) between "payment recorded"
and "membership entitlement delivered" the cashier dialog reported
**completed**, and the PC/mobile cashier phase resolvers also treated order
status `paid` as paid success. The buyer could see "Payment completed / Instant
activation" before the subscription existed.

## Change

### sdkwork-order

- `crates/sdkwork-order-service/src/queries/owner.rs`
  `OrderOwnerPaymentStatus` now carries `subject` and `fulfillment_status`.
- `crates/sdkwork-order-repository-sqlx/src/postgres_order.rs`
  `RETRIEVE_OWNER_ORDER_PAYMENT_STATUS` selects `o.subject`,
  `o.fulfillment_status`; the mapping fills the new fields.
- `crates/sdkwork-routes-order-app-api/src/order_router.rs`
  `order_payment_succeeded`:
  - for `subject = membership`: returns true only when the order recorded
    `fulfillment_status = fulfilled` (or reached a `fulfilled` / `completed`
    order status); `paid` + `unfulfilled` → false; refunding/refunded/cancelled/
    closed/expired/timeout/failed → false even if the milestone exists;
  - non-membership subjects keep the previous rule.
  - tests updated + `membership_payment_success_waits_for_the_fulfilled_milestone`.
- `apps/sdkwork-order-common/.../sdkwork-order-mobile-react-orders/src/services/CashierLogic.ts`
  `resolveCashierPhaseFromPaymentStatus`: an order status of `paid` with
  `status.paid = false` from the probe now stays **pending** (was `paid`);
  `fulfilled` / `completed` / `shipped` / `delivered` still resolve to paid, as
  does any probe `paid = true`. Test updated + new case.

### sdkwork-cloudrouter

- `apps/sdkwork-cloudrouter-pc/packages/sdkwork-cloudrouter-pc-cashier/src/cashierService.ts`
  `getPaymentStatus`: after the authoritative probe returns `paid = false`, a
  latest order status of `paid` returns `pending` (awaiting fulfillment) instead
  of deriving `completed` from the status. Other settled statuses
  (`fulfilled`/`completed`/…) still complete; closed states still fail.
- test updated (`paid` now expects pending) + new test
  "cashier polling waits for fulfillment before reporting a paid membership order
  complete" (pending while probe false → completed once the probe confirms).

## Verification

| Command | Result |
| --- | --- |
| `cargo check -p sdkwork-order-service -p sdkwork-order-repository-sqlx -p sdkwork-routes-order-app-api` (WSL) | passed |
| `cargo test -p sdkwork-routes-order-app-api --lib` | 77 passed |
| `node --import tsx --test tests/cashier-checkout-driver.test.ts` (sdkwork-cloudrouter-pc) | 12 passed |
| mobile `resolveCashierPhaseFromPaymentStatus` direct check via CloudRouter's tsx | passed (`paid` unconfirmed → pending; `fulfilled` → paid; probe-paid → paid; cancelled → cancelled) |
| `node scripts/typecheck-owned-sources.mjs` (CloudRouter PC) | owned sources passed; 22 pre-existing external sibling diagnostics unchanged |

The mobile package's vitest suite could not start in this checkout because
`react` is not installed at the sdkwork-order repo root (`vitest.config.ts`
requires `node_modules/react/package.json`); the pure helper was verified
directly with tsx instead.

## Note

- The membership order keeps order `status = paid` after fulfillment; the
  probe now keys on `fulfillment_status = fulfilled`. If the order is
  refunded/refunding it reports not-paid for membership even if the milestone
  is still set.
- Non-membership paid orders are unchanged (probe still returns paid from
  payment_status success); their fulfillment pages may legitimately show paid
  before physical delivery.

## Remaining from earlier reviews

- `payment_scene` is still a product name on order routes while channel
  `scene_code` / route-rule `client_platform` expect `web` / `app` /
  `mini_program` / `api` (operator config remains inert for order checkouts).
- Route-rule filter dimensions (`purchase_type`, `country_code`,
  `user_segment`, `risk_level`) are ignored by `payment_channel.rs`.
- `balance` accepted by order routes but has no method/channel/payment path.
- Local `sdkwork_ai_dev` migration/seed gap; active sandbox rows in the
  production seed profile.
