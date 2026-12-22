# REVIEW-20261222: Admin organization seat subscription flow hardening

- Status: implemented; runtime, DOM and membership live-PostgreSQL regressions passed.
- Scope: CloudRouter admin organization seat grant/expansion UI and service-facing
  timestamp parsing; paired with `sdkwork-membership` renewal period continuity.
  No API contract or SDK generation change.

## Problem

Re-opening "Open seat subscription" for an organization that already held an
active team subscription returned:

```text
409 team_subscription_already_exists: the organization already has an active
team subscription; extend it instead
```

The dialog also kept showing "Open N seats" instead of the current-subscription
state. The root cause was `parseBackendTimestamp`: PostgreSQL `timestamptz::text`
returns values such as `2027-12-20 04:55:33+00`; the parser appended `Z` without
checking for an existing offset, producing the invalid `...+00Z`. The expiry
parse failed, `subscriptionIsRunning` became false, and the grant request was
sent with `extendExisting=false`.

The extension state also allowed editing the seat count. Membership renewals
must keep the licensed seat total; immediate growth is the separate
`team_subscriptions/expand_seats` operation. Changing seats in the renewal
dialog therefore failed with `membership_renew_seat_quantity_locked`.

## Changes

- `seatGrantTerm.ts` normalizes short offsets (`+00`), full offsets, `Z`, and
  microsecond precision before parsing, and still treats zone-less timestamps as
  UTC. The expansion dialog uses the same parser for expiry checks.
- A running subscription opens in "Extend seat subscription" state. Renewal seat
  input and steppers are locked to the current licensed total with an explicit
  hint.
- The current-subscription banner offers "Expand seats" and switches the host
  from the grant dialog to the dedicated expansion dialog, so operators can
  expand immediately or renew the same subscription without changing seats.
- Success copy distinguishes opening from extending; the organization row action
  is labelled "Open / renew seat subscription".
- New en-US/zh-CN copy covers the renewal lock hint, expansion hint and renewal
  success title.

## Verification

| Command | Result |
| --- | --- |
| `node --import tsx --import ./scripts/css-stub-loader.mjs --test admin-organization-seat-grant.runtime.test.ts admin-organization-seat-expansion.runtime.test.ts` | 7 passed |
| `pnpm exec vitest run admin-organization-seat-grant.dom.test.tsx admin-organization-seat-expansion.dom.test.tsx --config vite.config.ts --configLoader native --pool vmThreads --mode standalone.test` | 10 passed (open, renew, switch-to-expand, expired-new-term, row action) |
| `sdkwork-membership` admin grant live PostgreSQL suite (serial) | 7 passed |
| `sdkwork-membership` team seat renewal live PostgreSQL suite (serial) | 13 passed |
| `pnpm exec vitest run admin-team-seats-service.runtime.test.ts tests/token-plan-commerce-modal.dom.test.tsx ...` | 12 passed |
| `node --test apps/sdkwork-cloudrouter-h5/tests/h5-membership-token-plan-alignment.test.mjs` | 17 passed |
| shared membership subscription plan-rank-action test (`vitest`) | 4 passed (renew/upgrade/downgrade/expired no-current-plan) |

## Broader Token Plan audit

- Searched every CloudRouter PC/H5 subscription surface for custom timestamp
  normalization. The `+00` + appended `Z` defect existed only in
  `parseBackendTimestamp`; other surfaces use ECMAScript `Date` parsing, which
  accepts PostgreSQL short offsets and microseconds.
- The shared `@sdkwork/membership-pc-subscription` catalog already distinguishes
  renewal (same rank), upgrade (higher rank), blocked downgrade (lower rank),
  and an expired/no-current-plan member (all plans are fresh purchases). Its
  plan-rank-action regression passed.
- Membership's admin grant live suite now also proves an exhausted team
  Credits wallet refuses a new seat with
  `enterprise_service_unavailable: no_usable_token_bank_credits`, and that an
  immediate admin seat expansion posts prorated Credits so the same assignment
  then succeeds. Grant/expiry/renewal/period-promotion/expansion are covered
  by the two live suites.
- H5 membership token-plan alignment (17 assertions) confirms the PC and H5
  catalogs, benefits, seat bounds, error vocabulary, checkout action, and
  edge-state handling stay aligned.

## Residual notes

- `pnpm run typecheck` in this workspace currently reports pre-existing missing
  workspace package/module diagnostics (for example `@sdkwork/ui-pc-react`);
  none of the reported diagnostics point at the changed files.
- The full shared subscription Vitest directory cannot load in the current
  workspace because `@sdkwork/ui-pc-react` / `/theme` cannot be resolved; its
  pure plan-rank-action suite ran and passed, and the remaining failures are
  module-resolution failures rather than assertion failures.
- Cross-plan admin upgrades remain intentionally refused by membership; the
  dialog filters to the running plan. Paid renewal/upgrade checkout owns plan
  changes.

## Second regression pass

- Admin grant now treats `pending_activation` as an occupied subscription:
  the dialog explains the state and disables a second grant instead of
  surfacing `team_subscription_pending_activation`.
- Immediate expansion is offered only for a genuinely `active` membership;
  `grace_period`, `expired`, and `pending_activation` states no longer expose
  an action the backend must refuse. The grace-period case has a DOM regression.
- CloudRouter Token Plan no longer keeps a stale optimistic checkout tier after
  expiry or sign-out. The pure tier projection is covered by four runtime tests
  (expired override, live rank, active checkout hint, guest/signed-out).
- The shared PC and H5 team surfaces now hide "buy more seats" for expired or
  grace-period subscriptions while keeping renew/upgrade available; an expired
  shared-surface regression was added to the PC team-surface suite.

Additional verification:

| Command | Result |
| --- | --- |
| CloudRouter seat DOM suite with pending/grace cases | 12 passed |
| CloudRouter Token Plan tier runtime tests | 4 passed |
| Shared membership subscription suite | 101 passed; 1 unrelated points-purchase-modal test failed to find its button |
| CloudRouter H5 token-plan alignment | 17 passed |
