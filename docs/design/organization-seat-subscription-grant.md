# Organization Seat Subscription Grant (Trial Provisioning)

## Problem

Customer marketing needs to open a team (seat) subscription for a customer
during a sales conversation without creating an order or collecting a payment.
The trial must behave like a purchased team subscription — same plan, same seat
pool, same entitlements — and it must stop by itself on the agreed date.

## Surface

The action lives on the admin IAM organization list:

`Admin → IAM → Organizations → row action "开通席位订阅"`

The IAM organization workspace stays product-agnostic: it exposes the optional
`renderOrganizationRowActions` render prop, and Cloud Router injects the
commerce action through it. The action is only rendered when the signed-in
operator holds `commerce.memberships.manage`.

## Flow

1. The operator opens the dialog from one organization row.
2. The dialog loads the sellable team catalog exactly like the Cloud Router
   Token Plan team page — `team` + `token` package groups (billing cycles),
   packages and plan tiers — and the organization's current team subscription.
3. The operator picks a billing-cycle tab (continuous monthly / quarterly /
   annual, single month), a plan tier and a seat count. The dialog previews the
   subscription's expiry from the package's own fixed-day term.
4. Submit calls `POST /backend/v3/api/memberships/team_subscriptions/grant`
   through the generated `@sdkwork/membership-backend-sdk`.
5. The backend records the grant and returns the active subscription. The
   dialog reports the status, seats, and expiry, including the automatic-expiry
   rule.

## API

`POST /backend/v3/api/memberships/team_subscriptions/grant`

Permission: `commerce.memberships.manage` · Response: HTTP 200, `data.item`

```json
{
  "organizationId": "930003",
  "packageId": "1001",
  "seats": "8",
  "extendExisting": false,
  "reason": "marketing trial",
  "idempotencyKey": "018f5f0e-4d8e-7c1a-9f0e-2d1a3c4b5d6e"
}
```

`packageId` and `seats` are int64 decimal strings on the wire
(`API_SPEC.md` §13.6). `organizationId` is the **target** organization of an
administration operation, not the caller's own scope; the server verifies it
belongs to the caller's tenant through the IAM directory port.

## Semantics

| Rule | Behavior |
| --- | --- |
| Package | Must be an active `team` + `token` package; the package's plan decides the benefits. |
| Seats | The package's `seatMin..seatMax` is authoritative. On an extension the new total must not drop below `seatsUsed` under the strict policy. |
| New term | When the organization has no running subscription, the term starts now and a new subscription row is created. |
| Extension | When a term is running, `extendExisting: true` keeps the same subscription, plan, and owner, and starts the new period at the current expiry. A different plan is refused with `team_subscription_plan_mismatch`. |
| Without extension | A running subscription is never overwritten: the command fails with `team_subscription_already_exists`. |
| Billing term | The subscription uses the selected package's own billing term — the same fixed-day term a paid team purchase uses. There is no operator-chosen calendar term. |
| Seat expansion | The new total is written to the same seat pool; assigned seats are preserved. |
| Owner | A new term's owner is the organization's IAM owner (resolved through the directory port), falling back to the operator. An extension keeps the existing owner. |
| Audit | `membership_change_log` records `activate` (new) or `renew` (extension) with reason `admin_team_subscription_grant` and metadata `mode=admin_team_grant`, seats, duration, idempotency key, and the operator note. |
| Idempotency | `idempotencyKey` is persisted as the grant's `source_order_id`; a replay returns the same subscription. A transaction-scoped advisory lock serializes concurrent retries of the same key. |

## Lifecycle

- The grant uses the same paid lifecycle as a team purchase: the package term
  ends at `expires_at`, the standard renewal grace window applies, and the
  membership lifecycle worker (every
  `MEMBERSHIP_LIFECYCLE_SWEEP_INTERVAL_SECONDS`, default 300 s, under an
  advisory lock) moves the subscription through the same states and expires its
  periods, entitlement grants, qualification grants and entitlement accounts.
- Team subscription reads use the same expiry/grace rules as a paid
  subscription.

## Reuse of the paid purchase path

The grant does not re-implement fulfillment. It builds the same
`SubmitMembershipPurchaseCommand` the paid team order uses — package term,
grace window and all — and runs the same `reserve_membership_purchase` +
activation sequence in one transaction. Plan and package resolution, the seat
pool, the period row, entitlement grants and the seat audit therefore behave
exactly like a purchase. The only differences are:

- no order/payment row, and an `admin-grant:` correlation id;
- an immediate `active` status instead of `pending_activation`.

## Verification

Membership (Rust):

```text
cargo test -p sdkwork-membership-repository-sqlx --lib
cargo test -p sdkwork-routes-membership-backend-api --lib --test backend_route_registration
SDKWORK_DATABASE_TEST_POSTGRES_URL=postgres://... \
  cargo test -p sdkwork-membership-repository-sqlx \
    --test admin_team_subscription_grant_live_postgres -- --ignored
node ../sdkwork-specs/tools/check-api-operation-patterns.mjs --workspace .
node ../sdkwork-specs/tools/check-api-response-envelope.mjs --workspace .
```

Cloud Router (frontend):

```text
node --import tsx --import ./scripts/css-stub-loader.mjs --test admin-organization-seat-grant.runtime.test.ts
pnpm exec vitest run admin-organization-seat-grant.dom.test.tsx --config vite.config.ts --configLoader native --pool vmThreads --mode standalone.test
pnpm run typecheck
pnpm run build
```
