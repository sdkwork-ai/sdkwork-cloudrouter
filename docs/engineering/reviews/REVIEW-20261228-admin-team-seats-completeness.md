# Review — Admin organization seat console completeness

- Date: `2026-12-28`
- Scope: `sdkwork-cloudrouter` PC admin memberships console, `sdkwork-membership` admin seat API, `sdkwork-cloudrouter` per-seat usage summary integration.

## Summary

The admin organization seat page previously covered list/assign/release/bulk-release/export/reconcile/allocate/audit and organization policy flags, but had no per-seat usage attribution, no seat detail/history, no login-allocation trigger, and no UI for the membership-admin department policy, unmet-candidate, or blacklist contracts. The membership backend admin seat DTO also omitted `assignmentId`, so the admin console could not key usage summaries by membership seat assignment.

## Changes

- `sdkwork-membership`: `AdminTeamSeatItem` exposes `assignmentId`; backend OpenAPI and generated backend SDK were regenerated.
- `sdkwork-membership`: `teamSeatPolicy.update` renamed to `teamSeats.policy.update` to eliminate the generated SDK collision with `teamSeatPolicies.update`; both SDK operations are generated again.
- `sdkwork-cloudrouter-pc`: `membershipsService` adds typed parsers/services for overview, detail, login trigger, department policies, unmet candidates, blacklist and seat usage summary (`system.records.summary.retrieve` with `membership_seat_assignment_id`).
- `sdkwork-cloudrouter-pc`: `MembershipTeamSeatsPage` adds per-seat usage points/request count, detail drawer, login allocation action, overview status strip, and Assigned members / Department policies / Member blacklist / Audit trail tabs.
- Tests: service suite extended to 23 cases; new DOM regression `admin-team-seats-page.dom.test.tsx` renders the real page against mocked membership/CloudRouter endpoints and asserts usage, policy, unmet, and blacklist content.

## Verification

- `vitest run admin-team-seats-service.runtime.test.ts admin-team-seats-page.dom.test.tsx --config vite.config.ts --configLoader native --pool vmThreads --mode standalone.test`: 24/24 passed.
- i18n key/placeholder parity for `admin.commerce.memberships.teamSeats.*`: 140 keys present in en and zh, zero placeholder mismatches.
- `tsc --noEmit` filtered to the changed admin-memberships files: no own-file diagnostics (repository-defined sibling diagnostics remain unrelated).
