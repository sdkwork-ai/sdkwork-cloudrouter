# REVIEW-20261221: Cloud Router organization-admin seat expansion entry

- Status: implemented; runtime, DOM and owned-source typecheck passed.
- Scope: Cloud Router PC organization admin entry plus the generated membership
  backend SDK operation `teamSubscriptions.expandSeats` (owned and implemented in
  `sdkwork-membership`, see its
  `docs/engineering/reviews/REVIEW-20261221-admin-team-seat-expansion.md`).

## Problem

Cloud Router's organization admin had only "Open seat subscription" and the
organization-seats page (assign/release/reconcile). It had no operator action to add
seats/credits to a running subscription, so an operator could not rescue an
organization whose shared team Credits were consumed.

The existing grant command cannot be used for this: on a running subscription its
`seats` value must equal `seats_purchased`; seat expansion is the separate paid
`add_seats` action.

## Change

### Service

`membershipsService.ts` adds
`expandMembershipsAdminTeamSubscriptionSeats(input)` which calls the generated
`teamSubscriptions.expandSeats` operation. It keeps the added seat count as an int64
decimal string, sends `idempotencyKey`, and validates positive seats / request id
before dispatch.

### Admin UI

- New `ExpandTeamSubscriptionSeatsDialog`:
  - loads the organization's current team subscription (through the existing generated
    `teamSubscriptions.list` service call);
  - shows plan, purchased/assigned/available seats;
  - validates the added seat count client-side and shows load/no-subscription/inactive,
    validation, error-with-retry and success states;
  - submits the added seats + optional operator note with the existing operator
    permission (`commerce.memberships.manage`).
- New `OrganizationSeatExpansionAction` row menu item "Expand seats" (zh-CN
  "扩容席位") mounted next to the existing grant action in the IAM organization row
  menu. The shell owns the dialog state so it survives the row menu closing.
- Added en-US and zh-CN copy under `admin.commerce.memberships.seatExpansion.*`.
- Package subpath exports for the new action/dialog.

The completion copy states the added seats contribute a prorated team Credit for the
remainder of the cycle and that no seat reassignment is required.

## Verification

| Command | Result |
| --- | --- |
| `node --import tsx --import ./scripts/css-stub-loader.mjs --test admin-organization-seat-expansion.runtime.test.ts` | 2 passed |
| `pnpm exec vitest run admin-organization-seat-expansion.dom.test.tsx --config vite.config.ts --configLoader native --pool vmThreads --mode standalone.test` | 4 passed |
| existing `admin-organization-seat-grant.runtime.test.ts` | 4 passed |
| existing `admin-organization-seat-grant.dom.test.tsx` | 3 passed |
| `node scripts/typecheck-owned-sources.mjs` | Cloud Router owned sources passed; 22 pre-existing external sibling diagnostics reported separately (order=18, agents=4) |

The new service test asserts the wire path `/memberships/team_subscriptions/expand_seats`,
the decimal-string seat count, the operator note and the idempotency key. The DOM test
covers loading + success, client-side validation, the no-subscription state, and the
organization row menu action.
