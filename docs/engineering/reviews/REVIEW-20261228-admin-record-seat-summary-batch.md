# Review — Batched membership seat summary (`records.seatSummaries.list`)

- Date: `2026-12-28`
- Scope: `sdkwork-cloudrouter` backend API/read model, generated TypeScript SDK, and CloudRouter PC admin team-seat roster.
- Trigger: `LIST_QUERY_SPEC.md` §3/§8/§10 regression of the CloudRouter and enterprise-admin team seat rosters.

## Problem

Both team seat rosters listed a page of membership seat assignments and then issued
one `GET /backend/v3/api/system/records/summary?membership_seat_assignment_id=...`
request per visible row through `Promise.all(seats.map(...))`. The page request
count grew linearly with the page size (up to 50-100 seats per page), saturating
the gateway/read model under concurrency. In `sdkwork-enterprise-admin`,
`TeamSeatsPage` repeated the same per-row fan-out through its injected
`seatConsumptionService`.

## Owning-module fix (`sdkwork-cloudrouter`)

- New backend-admin read operation `GET /backend/v3/api/system/records/summaries`
  (`records.seatSummaries.list`, `bounded_collection_max: 100`):
  - Query: required `membership_seat_assignment_ids` (array, `style: form`,
    `explode: false`, max 100 distinct ids, each 1-64 visible ASCII characters)
    and optional `enterprise_order_id`.
  - Response: `AdminRecordSummaryListResponse` (`items: AdminRecordSummary[]`
    max 100, `pageInfo`), preserving requested-id order and returning a zero-total
    entry for every requested id with no attributed traces.
- `AdminRecordStore::summarize_membership_seats` (`PostgresAdminRecordStore`)
  computes every requested seat summary in one SQL statement
  (`SUMMARIZE_ADMIN_RECORD_LOGS_BY_SEAT`): resolved counts/windows per seat,
  unresolved counts from the shared tenant/org/authorship window per seat,
  token/point totals and per-currency costs per seat, left-joined onto the
  requested id list. Statement count is constant (`1`) independent of seat count.
- Handler caps: 100 distinct ids, 64-character visible ASCII ids, enterprise order
  id capped to 64; invalid/empty/over-bound requests fail with 400 before the
  store is called.
- Contract chain regenerated: `frontend-field-contracts.yaml` →
  `generated/api/api-contract-manifest.json` → backend OpenAPI authorities →
  route manifests → `http_route_manifest.rs` → `@sdkwork/cloudrouter-backend-sdk`
  TypeScript generated source and runtime dist (`records.seatSummaries.list`).
- CloudRouter PC admin memberships now exposes
  `fetchMembershipsAdminTeamSeatUsages(assignmentIds)` and
  `MembershipTeamSeatsPage` issues ONE batch request per visible seat page;
  single-row `fetchMembershipsAdminTeamSeatUsage` remains for the single-seat
  detail surface.
- Added API-level test `admin_record_summaries_batch_requires_ids_and_returns_every_requested_seat`
  (validation, deduplication, bounded max, ordered response, captured store query),
  Postgres test `admin_record_store_batches_membership_seat_summaries_in_one_query`
  (two seats + zero-total requested seat + decoys; batch item equals single-seat
  summary), and PC service/DOM regressions for one-request batch reads.

## Consumer fix (`sdkwork-enterprise-admin`)

- `seatConsumptionService` adds `fetchSeatSummaries` over
  `records.seatSummaries.list`: validates 1-100 unique assignment ids before
  dispatch, parses every summary, requires complete set equality with the
  requested ids, and preserves requested order.
- `TeamSeatsPage` replaces `Promise.all(seats.map(fetchSeatSummary))` with ONE
  `fetchSeatSummaries({ membershipSeatAssignmentIds })` request per visible page;
  missing assignment ids never dispatch an empty selector; a failed batch marks
  the visible usage rows unavailable without per-row retries. The detail drawer
  still loads the single-seat summary only on explicit row click.

## Verification

```bash
# sdkwork-cloudrouter (contract chain + SDK)
python -B -m tools.api_contract_manifest --check
python -B -m tools.cloudrouter_openapi_generator --check
node tools/sync-cloudrouter-api-standard-extensions.mjs --check
node tools/generate-cloudrouter-http-route-manifest-rs.mjs --check
node ../sdkwork-specs/tools/check-api-operation-patterns.mjs --workspace .
node ../sdkwork-specs/tools/check-pagination.mjs --workspace .
# PC tests
vitest run admin-team-seats-service.runtime.test.ts admin-team-seats-page.dom.test.tsx \
  --config vite.config.ts --configLoader native --pool vmThreads --mode standalone.test
```

Observed: contract/OpenAPI/route checks current; operation-pattern check passed;
CloudRouter team-seat service + page tests 26/26 passed; `recordService.test.ts`
6/6 passed (including batch parameter dedupe/order/bounds validation);
`cloudrouter_sdk_guardian` passed and `verify-sdk.mjs --language typescript`
verified the regenerated family. The repo-wide `check-pagination.mjs --workspace .`
scan still reports the pre-existing generated OpenAI-compatible open-SDK
`limit`/`pageSize` query debt (unrelated to this operation). Rust `cargo check`
was left pending because a sibling `cargo test` process held the shared WSL
target directory lock during the run; the new Rust API/store tests are committed
in source and all changed Rust files pass `rustfmt --check`.

## Consumer verification

- `seatConsumptionService.test.mjs`: 8/8 passed (including one-call batch,
  dedupe/order, empty/over-100/invalid validation, incomplete/mismatched response).
- `vitest run seatConsumptionPanel.ui.test.tsx teamSubscriptionPages.ui.test.tsx`:
  62/62 passed (including multi-row page = one batch request).
- `typecheck-strict --scope own` for admin-cloudrouter: `own=0, external=0`;
  for admin-subscription: `own=0` (external sibling diagnostics 122, unchanged).
