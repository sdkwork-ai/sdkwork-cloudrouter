# sdkwork-cloudrouter-router-service

Domain: platform
Capability: router
Package type: rust-crate
Status: standardizing

This README is the SDKWork module entrypoint for `sdkwork-cloudrouter-router-service`. The machine-readable component contract is `specs/component.spec.json`; canonical standards are under `../../../sdkwork-specs/`.

## Public API

- `.`

## Required SDK Surface

- None declared in `specs/component.spec.json`.

## Configuration

Configuration keys, runtime entrypoints, and integration contracts are declared in `specs/component.spec.json`. Shared modules must receive configuration through typed bootstrap or service boundaries rather than reading host-local environment state directly.

## SaaS/Private/Local Behavior

This component follows the deployment and runtime rules referenced by its `canonicalSpecs` entries. SaaS, private, and local behavior must stay compatible with the relevant SDKWork specs before implementation changes are made.

## Billing Participation

Each upstream account carries `organization_id` and an explicit
`billing_enabled` flag (database default true). Effective Token Bank billing
requires both `organization_id = 0` and `billing_enabled = true`: only
tenant-global default accounts deduct Token Bank balance and create customer
charges. Organization-scoped accounts (`organization_id > 0`, including every
account created through `sdkwork-enterprise-admin`) are routed only by `ok-`
organization API keys and serve organization-internal statistics only with
zero-charge usage facts (`account_billing_disabled` waiver). A seat-based
auth-token `ORGANIZATION` login routes exclusively through the verified tenant's
unified (`organization_id = 0`) account group, records usage/request traces on
the verified organization plus its membership subscription/seat evidence, and
debits that organization's Token Bank wallet and team seat-credit lots when the
tenant-unified account is billing-enabled. Only `ok-` keys use the
organization's own configured account groups/accounts. Organization traffic
still requires a membership seat; the Credits gate is skipped when every
planned account excludes billing. `billing_mode` (`prepay`/`postpay`) only
selects the funding timing for effectively billing accounts. See
`docs/architecture/decisions/ADR-20261130-usage-seat-attribution.md`
("Per-account billing participation and organization scope" and the
2026-12-31 tenant-unified seat-routing addendum).

## Security

Do not add secrets, live tokens, manual auth headers, or app-local credential handling to this module. Protected API and SDK access must use the generated SDK or approved service boundary declared in the component contract.

## Extension Points

Extension points are limited to public exports, runtime entrypoints, SDK clients, events, and config keys declared in `specs/component.spec.json`.

## Verification

- `cargo test --manifest-path apps/sdkwork-cloudrouter/services/sdkwork-cloudrouter-router-service/Cargo.toml`

## Owner And Status

Owner and lifecycle status are tracked in `specs/component.spec.json`. Update that contract before changing public integration behavior.
