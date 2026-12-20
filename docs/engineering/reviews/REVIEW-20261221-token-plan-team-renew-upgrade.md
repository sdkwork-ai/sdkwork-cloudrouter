# REVIEW-20261221: Token Plan subscription payment completeness (team renew / upgrade)

- Status: implemented; membership PC vitest + CloudRouter H5 alignment tests + owned-source typechecks passed.
- Scope: the Token Plan payment entry for every subscription audience it exposes
  (personal, team, angel, board), with the fix concentrated on the team audience.
  Backend order/payment/membership fulfilment code was audited read-only; no
  server-side protocol was changed.

## Findings

### 1. Team subscriptions could not be renewed or upgraded from the Token Plan

The order and membership backends already support the full lifecycle
(`purchase` / `renew` / `upgrade` / `add_seats`) for `audience = team`, including
the locked seat count and the immutable team-term capture. The Token Plan team
surfaces, however, only ever sent `purchase` (when no subscription existed) or
`add_seats` (seat expansion). When an organization already held a team
subscription:

- clicking a plan card sent `purchase`, which membership rejects with
  `team_subscription_already_exists: ... use renew or add_seats`;
- there was no `renew` entry, so a term could not be extended;
- there was no `upgrade` entry, so a team could not move to a higher plan.

This is the missing payment implementation for an existing team subscription.

### 2. Renewal / upgrade must keep the licensed seat count

The order repository locks the quantity of `renew`/`upgrade` to the live
`membership_subscription.seats_purchased` (`resolve_locked_team_seat_quantity`)
and then validates it against the target package's `seat_min..=seat_max`. The
new cards therefore:

- show the current purchased seat count as a locked quantity (no stepper change);
- send that exact count as `quantity`;
- disable a higher plan whose `seat_min` is above the current pool and show
  "add seats before upgrading", instead of charging for a quantity the order
  layer would reject.

### 3. Stale organization-confirmation tests

Two existing shared team-surface tests predated the
"selecting a payer row never commits the purchase" change and the synthetic
organization choice for an overview-scoped account:

- the switch-organization test now clicks the explicit "去支付" button after
  selecting the payer row;
- the no-organization certification test uses an overview with no organization
  scope, so no billing organization can be synthesized.

## Change

### `sdkwork-membership` (shared `membership-pc-subscription` team surface)

- `team-subscription-port.ts`: `SdkworkTeamCheckoutAction` adds `renew` and
  `upgrade`.
- `team-plan-cards.tsx`:
  - `SdkworkTeamBuyRequest` carries the resolved order `action`;
  - new optional props `hasActiveSubscription` / `currentPlanRank`;
  - the card resolves `purchase` (first buy), `renew` (same rank), `upgrade`
    (higher rank) or `add_seats` (expand mode);
  - renewal/upgrade lock the seat quantity to the current pool, downgrade is
    disabled, and a plan whose minimum exceeds the current pool is disabled with
    guidance;
  - CTA / hint copy per action.
- `team-subscription-surface.tsx`: a "续费 / 升级" action on the active
  subscription summary opens the plan cards in renew/upgrade mode; the order
  action comes from the card; success copy and state reset cover both modes.
- `team-subscription-summary.tsx`: new optional `onManagePlan` action.
- Tests: added renewal and upgrade checkout cases (action + seats + package id)
  and updated the two stale confirmation-flow tests.
- Commit: `6b9c0c0 feat(membership): add team subscription renew and upgrade checkout`.

### `sdkwork-cloudrouter` (Token Plan PC copy + H5 team surface)

- H5 `teamContract.ts`: `TeamCheckoutAction` adds `renew` / `upgrade`.
- H5 `TeamPlanCards.tsx`: same action resolution, locked current seat count,
  downgrade / below-minimum disable, CTA and hints.
- H5 `TeamMembershipSurface.tsx`: "续费 / 升级" entry on the active team hero;
  renew mode composes the plan cards; seat management is hidden while choosing.
- H5 i18n and PC `token_plan.team.*` bundles: new en-US / zh-CN copy.
- `h5-membership-token-plan-alignment.test.mjs`: asserts the new action mapping
  and the renew entry.
- Commit: `be1d7c002 feat(token-plan): wire team subscription renew/upgrade checkout`.

The team checkout reuses the existing order flow: the same
`Idempotency-Key` header, the client single-flight/retry key in
`createSdkworkMembershipCheckoutService`, the server purchase-intent key and the
order-payment settlement replay. No new endpoint or idempotency key scheme was
added. The server re-derives the order price, re-reads the live subscription for
`renew`/`upgrade`, and validates the seat count and immutable term.

## Verification

| Command | Result |
| --- | --- |
| `pnpm exec vitest run --config vitest.config.ts --configLoader native --pool vmThreads --maxWorkers=1 apps/sdkwork-membership-pc/packages/sdkwork-membership-pc-subscription/tests/subscription.team-cycle-tabs.test.tsx apps/sdkwork-membership-pc/packages/sdkwork-membership-pc-subscription/tests/subscription.team-surface.test.tsx apps/sdkwork-membership-pc/packages/sdkwork-membership-pc-subscription/tests/subscription.team-composition.test.ts` (in `sdkwork-membership`) | 3 files, 37 passed |
| `pnpm typecheck` (in `membership-pc-subscription`) | passed |
| `node --test apps/sdkwork-cloudrouter-h5/tests/h5-membership-token-plan-alignment.test.mjs` | 17 passed |
| `node scripts/typecheck-owned-sources.mjs` (in `apps/sdkwork-cloudrouter-pc`) | Cloud Router owned sources passed; 22 pre-existing external sibling diagnostics (order=18, agents=4) unchanged |
| `pnpm exec tsc --noEmit -p tsconfig.app.json` (in `apps/sdkwork-cloudrouter-h5`) filtered to `cloudrouter-h5-membership` / `cloudrouter-h5-i18n` | no diagnostics in the edited packages; pre-existing `sdkwork-order` mobile diagnostics remain |
| `node ../sdkwork-specs/tools/check-i18n-standard.mjs --root .` | fails on the pre-existing `apps/.../admin-memberships/src/i18n/planWorkspace.ts` locale-directory violation; no violation reported for the edited bundles |

## Audited and unchanged

The personal token-plan purchase/renew/upgrade inference, angel/board gift-quota
and qualification fulfilment, and the membership quota-recharge path were read
through order snapshot -> payment settlement -> membership fulfilment. Their
idempotency is keyed by `order_id`/`idempotency_key` (`load_fulfillment_outcome_by_idempotency`,
`membership_purchase_fulfillment` unique `(tenant_id, order_id)`, quota recharge
grant id), and the webhook replay re-enters settlement for an already-succeeded
attempt (`applied = true` on a duplicate succeeded status). No additional
server-side defect was identified in those paths in this round.

Follow-ups (not changed here):

- personal token-plan action inference still derives from `current.status.active`;
  `grace_period` rows report `active = false` and `membership_status = expired`,
  so a lapsed personal member is routed to `purchase` rather than `renew`. Left
  untouched because it changes shared membership status semantics used beyond
  checkout.
- `check-i18n-standard.mjs` and the H5 external `sdkwork-order` module
  resolution failures above are pre-existing and outside this change.
