# TECH-20261130-admin-record-contract

Status: active
Owner: cloudrouter-platform
Related: `ADR-20261130-usage-seat-attribution.md`, `REVIEW-20261130-usage-seat-attribution`

## Scope

This record fixes the published request-record contract so the OpenAPI authority,
the Rust router service, and every generated backend SDK family agree on one
`AdminRecordLogItem` shape and one honest seat-summary metric.

## Authority Chain

The backend authority is generated, never hand-edited:

1. `docs/schema-registry/frontend-field-contracts.yaml` is the authored operation
   and payload source (`frontend_operations`).
2. `apis/backend-api/cloudrouter/cloudrouter-backend-contract-overrides.json`
   carries authored component schemas that are not database tables (for example
   `UsageAttributionView`).
3. `python -B -m tools.api_contract_manifest` compiles
   `generated/api/api-contract-manifest.json`.
4. `python -B -m tools.cloudrouter_openapi_generator` writes
   `generated/openapi/cloudrouter-backend-openapi.json` and
   `apis/backend-api/cloudrouter/cloudrouter-backend-api.openapi.json`.
5. `node tools/sync-cloudrouter-api-standard-extensions.mjs --apply` stamps the
   route-manifest extensions.
6. `node sdks/cloudrouter-backend-sdk/bin/generate-sdk.mjs --all` regenerates all
   nine SDK targets from the family snapshot.

## `AdminRecordLogItem`

The published schema is the serialization shape of the Rust
`sdkwork_cloudrouter_router_service::ports::AdminRecordLogItem` DTO. Three fields
the server already returned are now declared:

| Field | Wire shape | Meaning |
| --- | --- | --- |
| `gatewayRequestId` | string, required, max 128 | The upstream gateway request id persisted on `ai_metering_request_trace.request_id`. |
| `pointsPerUnit` | string, required, max 32 | Configured Token-Bank points per one major unit of the record currency, resolved from the recharge exchange settings; an empty string means no configured rate. |
| `attribution` | `UsageAttributionView`, required | Immutable request-time usage/seat attribution. |

### Why `gatewayRequestId`, not `requestId`

`API_SPEC.md` section 15 forbids the wire field `requestId` for SDKWork HTTP
contracts, and `SDK_SPEC.md` section 546 requires an upstream or external request
id to be named for its domain source instead of reusing the SDKWork correlation
id. The sibling app-api surface already publishes the same identifier as
`gatewayRequestId`, so the backend-admin record surface now matches that
precedent. The SDKWork correlation id remains the envelope `traceId`.

### `UsageAttributionView`

The schema mirrors `services/sdkwork-cloudrouter-router-service/src/ports/usage_attribution_view.rs`:
`tenantId`, `userId`, `authorizationOrganizationId`, `billingOrganizationId`,
`applicationId`, `enterpriseOrderId`, `enterpriseOrderNo`, `seatId`,
`seatNameSnapshot`, `seatAssignedAtEpochMillis`, `seatAllocationMethod`,
`seatPolicyId`, `userNameSnapshot`,
`authorizationOrganizationNameSnapshot`, `billingOrganizationNameSnapshot`,
`status` and `seatStatus` (required, `resolved | unresolved | not_applicable |
legacy_unresolved`), `reasonCode`, `resolvedAtEpochMillis`, `commerceOrderId`,
`commerceSubscriptionId`, `commercePaymentId`, `billingWalletId`,
`membershipSubscriptionId`, `membershipSeatAssignmentId`, `membershipSeatNo`,
`membershipSubscriptionStatus`, and `snapshot`.

The membership team-seat fields are also persisted as first-class scalar columns
on `ai_metering_usage`, `ai_metering_request_trace`, and `ai_chat_message` and
exposed on both the admin record log item and app usage log item. The enterprise
seat fields keep their IAM enterprise-seat meaning; membership team-seat
attribution is additive and never overwrites `seatId`.

Request-time writes must keep the database attribution check satisfied: a
resolved seat attribution always carries a seat id, and a non-resolved
attribution never carries one.

## Query Parameter Caps

`GET /backend/v3/api/system/records` and
`GET /backend/v3/api/system/records/summary` accepts
`seat_id` (legacy IAM enterprise seat) or
`membership_seat_assignment_id` (membership team seat assignment); at least
one selector is required and both use the same 64-character cap. When the
membership selector is supplied, the response `seatId` echoes that assignment
id so existing summary consumers keep one non-empty seat identifier.

## Honest Seat Summary

`AdminRecordSummary` is scoped to one seat:

- `resolvedSeatRequestCount` counts requests attributed to this exact seat.
- `unresolvedSeatRequestCount` counts requests in the same
  tenant/authorization organization, from the seat's user, with the same
  enterprise order when that filter is provided, inside the seat's
  first..last request window whose seat attribution is not `resolved`.
- `requestCount` is `resolvedSeatRequestCount + unresolvedSeatRequestCount`.
- `inputTokens`, `cacheReadTokens`, `outputTokens`, `totalTokens`, `points`,
  `costs`, and the first/last request timestamps stay seat-only.

The unresolved count cannot reuse the seat-id predicate: the database forbids a
seat id on a non-resolved seat attribution, so a `t.seat_id = $4` denominator is
structurally always zero. When the membership selector is used, rows already
attributed to a membership seat assignment (`membership_seat_assignment_id`
present) are not double-counted as unresolved; only rows without a membership
assignment in the same user/window remain candidates.

## Batched Seat Summaries

List surfaces (team seat rosters) MUST NOT issue one
`GET /backend/v3/api/system/records/summary` request per visible seat row.
`GET /backend/v3/api/system/records/summaries` (`records.seatSummaries.list`)
accepts `membership_seat_assignment_ids` (comma-separated via OpenAPI
`style: form`, `explode: false`, at most `100` distinct visible-ASCII ids of at
most 64 characters each) plus the optional shared `enterprise_order_id` filter.
It returns a bounded `SdkWorkPageData` collection (`items` of
`AdminRecordSummary`, `pageInfo` offset with total) in requested-id order,
including a zero-total entry for every requested id with no attributed traces.

`AdminRecordStore::summarize_membership_seats` executes one SQL statement for
the whole requested set. The statement resolves each seat's resolved traces,
user set, first..last request window, unresolved denominator, token/point
totals and per-currency costs, so statement count is constant (`1`)
independent of the requested seat count. The single-seat
`records.summary.retrieve` operation remains for explicit detail surfaces
(such as a seat detail panel).

## Console Parser Expectations

The console record service in this repository (`sdkwork-cloudrouter-pc-admin-record`)
must keep:

- `gatewayRequestId` present on every record;
- `pointsPerUnit` optional (blank when no rate is configured);
- `resolvedSeatRequestCount + unresolvedSeatRequestCount === requestCount`;
- `inputTokens + cacheReadTokens + outputTokens === totalTokens`.

`sdkwork-enterprise-admin` is a separate repository and is not modified by this
change; these expectations are the documented contract it must consume.

## Verification

```bash
python -B -m tools.api_contract_manifest --check
python -B -m tools.cloudrouter_openapi_generator --check
node tools/sync-cloudrouter-api-standard-extensions.mjs --check
node tools/generate-cloudrouter-http-route-manifest-rs.mjs --check
python -B -m tools.schema_quality_gate
node ../sdkwork-specs/tools/check-api-operation-patterns.mjs --workspace .
node ../sdkwork-specs/tools/check-api-response-envelope.mjs --workspace .
```
