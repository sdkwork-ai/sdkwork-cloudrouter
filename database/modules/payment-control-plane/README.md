# payment-control-plane module

Cloud Router-owned payment routing and settlement bookkeeping.

## Owned tables

| Table | Purpose |
|---|---|
| `commerce_payment_route_decision` | Which upstream account/rule Cloud Router picked for a payment attempt, and why. |
| `commerce_payment_operation_attempt` | One upstream provider operation issued by Cloud Router, with request/response digests and the provider's native ids. |
| `commerce_refund_attempt` | One refund leg sent to an upstream provider. |
| `commerce_refund_item` | Per-line amounts inside a Cloud Router refund. |

These are written and read by
`services/sdkwork-cloudrouter-router-service/src/infrastructure/sql/postgres/payment_intent_runtime_store.rs`.

## Ownership boundary

The merchant-facing commerce payment facts are **not** owned here. They belong to the
federated `sdkwork-payment` module:

- `commerce_payment_intent`
- `commerce_payment_attempt`
- `commerce_refund`
- `commerce_refund_event`

`sdkwork-payment` is registered as the **first** federated commerce module by
`services/sdkwork-cloudrouter-installer/src/federated.rs`, so it creates its tables before
this application's own modules run.

## Runtime projection guard

Cloud Router projects a provider-dispatch payload (`next_action_json`,
`provider_native_json`), the merchant order reference, and the
`requires_confirmation` / `requires_action` statuses onto those federated
facts. When `payment-runtime` was retired those projections stopped being
provisioned, and every payment-intent insert failed on a freshly installed
database. The module baseline now appends an additive `ALTER TABLE ... ADD
COLUMN IF NOT EXISTS` guard plus the widened status checks, and migration
`0047_payment_runtime_shape_guard` applies the same statements on upgrade.

This guard is temporary by ownership: `sdkwork-payment` remains the authority
for those tables. Remove the guard once its baseline ships the projection
columns and status values itself.

The guard deliberately does **not** declare payment money columns. In
particular `commerce_payment_intent.captured_amount` / `refunded_amount` used to
be added here as `NUMERIC(18,2)` major-unit decimals even though Cloud Router
never reads them; `sdkwork-payment` stores every money column as a `BIGINT`
integer minor unit. Cloud Router now neither creates nor writes those columns,
and `pnpm check:payment-money-units`
(`scripts/check-payment-money-units.mjs`) fails if a Cloud Router baseline or new
migration declares a `NUMERIC(18,2)` money column on a `sdkwork-payment` table
again. Historical migration `0047_payment_runtime_shape_guard` keeps its old
text because applied migrations are checksum-immutable; fresh installs use this
baseline and never replay it.

## Why this module replaced `payment-runtime`

The retired `payment-runtime` module declared all eight tables above. Because its baseline
used `CREATE TABLE IF NOT EXISTS` and the federated payment module ran first, the four
`commerce_payment_intent` / `commerce_payment_attempt` / `commerce_refund` /
`commerce_refund_event` definitions **silently no-opped** — so the migration ledger recorded
the module as applied while the live tables kept `sdkwork-payment`'s shape. The two
definitions had also drifted: `payment-runtime` declared 25/15/17/9 columns where the live
tables have 27/25/21/14.

This module keeps only the four tables Cloud Router genuinely owns. It no longer competes
with the federated module for any table name, so a fresh database provisions them from this
baseline instead of inheriting a no-op.

## Column types

Types follow the `commerce_*` family convention set by `sdkwork-payment`, which differs from
Cloud Router's `ai_*` family:

| Family | Identifiers | Money |
|---|---|---|
| `commerce_*` (this module, `sdkwork-payment`, `payment-reconciliation`) | `TEXT` | `BIGINT` integer minor units for `sdkwork-payment`-owned tables; Cloud Router's own projection tables keep `TEXT` decimal strings |
| `ai_*` (Cloud Router root baseline) | `BIGINT` / `VARCHAR(n)` | `NUMERIC(38,12)` |

This is deliberate: these tables share a database with the federated commerce modules, so
their key types must stay wire-compatible with them. It also means the tables **cannot** be
compiled from `docs/schema-registry/sdkwork-cloudrouter.tables.yaml` — that compiler injects
BIGINT common columns from the `ai_*` convention. This module is therefore hand-authored, the
same way `payment-reconciliation` is.

The `commerce_payment_intent` money columns are part of `sdkwork-payment`'s
BIGINT minor-unit contract. Cloud Router must not declare or write its own
decimal money columns on that table.

## Money conversion boundary

The public Cloud Router payment API keeps publishing decimal-major strings
(`"9.99"`). The store converts them exactly once on write through
`domain::payment_money::positive_major_decimal_to_minor`, binds the resulting
BIGINT integer minor unit, and converts it back with
`minor_to_major_decimal` on every read. The converter uses the currency's ISO
4217 exponent (2 for CNY/USD, 0 for JPY, 3 for KWD), rejects more fractional
digits than the currency supports, and rejects zero/negative charges. SQL never
casts a payment money column through `::numeric` and never binds a decimal
literal into one; `pnpm check:payment-money-units` enforces both rules, together
with the DDL rule above.

## Organization scope

`organization_id` is `NOT NULL DEFAULT '0'` (DATABASE_SPEC DB089). The sentinel `'0'` is the
concrete tenant-global payment partition for a `TENANT` login; an `ORGANIZATION` login binds its
canonical positive organization id. `NULL` is never valid (DB090).

- Write path: binds the concrete `organization_id` carried by the verified runtime record; a
  missing, wildcard, or non-canonical scope fails closed before SQL execution instead of falling
  back to `'0'`.
- Read path: reads `organization_id` as a required concrete string and fails the storage
  projection when the column is missing/`NULL`; every read, join, update, and idempotency lookup
  binds exact `(tenant_id, organization_id)`.

## Regenerating

The baseline is hand-authored and must **not** be regenerated from the schema registry. Edit
`ddl/baseline/postgres/0001_payment_control_plane_baseline.sql` directly and keep
`contract/schema.yaml`, `contract/table-registry.json` and `database.manifest.json` in sync.
