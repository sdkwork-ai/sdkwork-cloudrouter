# sdkwork-cloudrouter-pc-admin-record

Domain: platform
Capability: router
Package type: node-package
Status: standardizing

This README is the SDKWork module entrypoint for `sdkwork-cloudrouter-pc-admin-record`. The machine-readable component contract is `specs/component.spec.json`; canonical standards are under `../../../../../sdkwork-specs/`.

## Public API

- `src/index.tsx`

## Required SDK Surface

- `@sdkwork/cloudrouter-backend-sdk` through `@sdkwork/cloudroutes-pc-commons/runtime`.
- `system.records.list` supplies request records; `system.records.summary.retrieve` supplies exact seat,
  enterprise-order, token, point, and per-currency aggregates. Seat totals are never derived from
  paginated record rows.

## Configuration

Configuration keys, runtime entrypoints, and integration contracts are declared in `specs/component.spec.json`. Shared modules must receive configuration through typed bootstrap or service boundaries rather than reading host-local environment state directly.

## SaaS/Private/Local Behavior

This component follows the deployment and runtime rules referenced by its `canonicalSpecs` entries. SaaS, private, and local behavior must stay compatible with the relevant SDKWork specs before implementation changes are made.

## Security

Do not add secrets, live tokens, manual auth headers, or app-local credential handling to this module. Protected API and SDK access must use the generated SDK or approved service boundary declared in the component contract.

## Extension Points

Extension points are limited to public exports, runtime entrypoints, SDK clients, events, and config keys declared in `specs/component.spec.json`.

## Verification

- `pnpm --filter sdkwork-cloudrouter-pc-admin-record typecheck`
- `pnpm --filter sdkwork-cloudrouter-pc-admin-record test`

## Owner And Status

Owner and lifecycle status are tracked in `specs/component.spec.json`. Update that contract before changing public integration behavior.
