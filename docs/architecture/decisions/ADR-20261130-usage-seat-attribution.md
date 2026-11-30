# ADR-20261130-usage-seat-attribution

Status: accepted
Requirement: REQ-2026-0001
Owner: cloudrouter-platform
Date: 2026-11-30
Specs: `DATABASE_SPEC.md`, `DATABASE_FRAMEWORK_SPEC.md`, `MIGRATION_SPEC.md`, `API_SPEC.md`, `SECURITY_SPEC.md`, `PRIVACY_SPEC.md`

## Context

`ai_metering_usage` and `ai_metering_request_trace` currently persist one
`organization_id`. Runtime code uses it as the billing-organization scope, while
routing authorization uses `InvocationSubject.organization_id`. Team billing
can therefore make the two organizations different, and request logs can become
invisible to the organization that authorized the request.

IAM enterprise seat, application, and enterprise authorization order primary
keys are opaque TEXT values. Cloud Router subject IDs are BIGINT. Casting one
into the other would create false relationships. IAM application authorization
orders are entitlements, not Order/Payment commerce orders.

## Decision

Cloud Router remains the system of record for usage facts and request traces.
IAM remains the system of record for active enterprise seats and application
authorization orders. Order and Payment remain the authorities for commerce
orders, subscriptions, payments, wallets, and financial ledgers.

The existing `organization_id` and its idempotency/unique keys remain unchanged
during the expand phase. New rows additionally persist:

- Cloud Router numeric `authorization_organization_id` and
  `billing_organization_id`;
- opaque IAM `application_id`, `enterprise_order_id`, `enterprise_order_no`,
  `seat_id`, seat assignment time, allocation method, policy, and seat name;
- user and organization display snapshots;
- attribution and seat-attribution status, reason, schema version, resolution
  time, and a bounded JSON snapshot;
- nullable commerce order, subscription, payment, and wallet references on
  usage facts, populated only by verified owning-module identities.

Historical rows are backfilled as `legacy_unresolved`; their authorization
organization and seat are not guessed. New API-key traffic can resolve
user/organization attribution while marking seat attribution `not_applicable`.
Application-session traffic without a verified active-seat result marks seat
attribution `unresolved` and never invents a seat.

Seat/application identity must come from a verified token or trusted deployment
binding and an IAM-owned published resolver contract. Client-supplied seat or
application headers are never authoritative. Cross-module references are not
foreign keys because the owning repositories and ID domains differ.

Attribution is captured at request completion and is immutable on replay.
Versioned content fingerprints reject same-key payload drift, including
attribution, quantity, pricing, and amount changes.

Every attribution column is projected by the `ON CONFLICT ... DO UPDATE` branch
of both usage-fact and request-trace writes. The replay guard compares a
fingerprint that covers the attribution, so projecting the columns cannot
rewrite a fact under a different identity; omitting them instead froze the
first writer's seat, user name and organization onto the fact and left the
stored attribution disagreeing with the stored scalars.

The short-TTL auth-token identity cache stores the resolved session attribution
alongside the identity. An entry without one (written before the field existed)
falls back to an authoritative database resolution instead of being served as
a resolved seat.

## Alternatives

### Replace `organization_id` with authorization organization

Rejected for the expand phase because it is part of live unique/idempotency keys
and existing billing, pricing, measurement, rating, charge, and settlement
queries. Changing it would split historical request identity.

### Cast IAM TEXT IDs to BIGINT

Rejected because opaque IDs are not numeric identities and casts can collide,
fail, or silently fabricate lineage.

### Add direct foreign keys to IAM/Order/Payment tables

Rejected because it couples independently deployed databases and leaks table
ownership. Verified opaque references plus reconciliation are the boundary.

### Store only a JSON attribution blob

Rejected because tenant/user/seat/order reporting, isolation, retention, and
reconciliation require indexed scalar columns. JSON is a bounded audit snapshot,
not the only query surface.

## Consequences

- Authorization-organization reporting can be corrected without rewriting the
  billing idempotency key.
- Historical data remains honest about missing seat lineage.
- New columns and indexes increase storage and write cost.
- A trusted IAM resolver contract and generated SDK integration are required
  before application-session seat attribution can be marked resolved.
- Commerce references remain nullable until Order/Payment ownership and identity
  mapping are verified.

## Verification

- Schema registry materializer check and PostgreSQL migration tests.
- SQL contract tests for every placeholder and immutable attribution column.
- Unit tests for attribution validation and payload fingerprint drift.
- Real PostgreSQL tests for replay, concurrent same-key writes, tenant and
  organization isolation, legacy backfill, and unresolved-seat behavior.
- IAM resolver contract tests proving client headers cannot select a seat.
- Human review of this ADR, migration, public contract, and security boundary
  before activation.
