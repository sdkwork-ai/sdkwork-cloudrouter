# Docs

## Purpose
`docs/` stores repository documentation, architecture decisions, runbooks, design notes, changelogs, installation guides, and product delivery evidence.

## Owner
SDKWork Cloud Router maintainers and documentation owners.

## Allowed Content
Architecture documentation, installation guides, release notes, runbooks, schema registry documentation, design evidence, and documentation assets.

## Forbidden Content
Generated SDK transport output, live credentials, private customer data, runtime databases, local logs, caches, and copied root standards.

## Related Specs
- `../../sdkwork-specs/SDKWORK_WORKSPACE_SPEC.md`
- `../../sdkwork-specs/DOCUMENTATION_SPEC.md`
- `../../sdkwork-specs/ARCHITECTURE_DECISION_SPEC.md`

## Verification
- `python -B tools/architecture_standard_guardian.py`
- `pnpm check:alignment:audit`

## Canon And Active Documents

| Document | Path |
| --- | --- |
| Product PRD | [product/prd/PRD.md](product/prd/PRD.md) |
| Upstream supplier PRD | [product/prd/PRD-upstream-supplier.md](product/prd/PRD-upstream-supplier.md) |
| Technical architecture | [architecture/tech/TECH_ARCHITECTURE.md](architecture/tech/TECH_ARCHITECTURE.md) |
| Browser access contract | [browser-access-contract.md](browser-access-contract.md) |
| Mock vendor framework | [mock-vendor-framework.md](mock-vendor-framework.md) |
| Community integration map | [community-integration.md](community-integration.md) |
| Active production-readiness requirement | [product/requirements/REQ-2026-0001-commercial-production-readiness.md](product/requirements/REQ-2026-0001-commercial-production-readiness.md) |
| Active readiness revalidation | [engineering/reviews/REVIEW-20260714-production-readiness-revalidation.md](engineering/reviews/REVIEW-20260714-production-readiness-revalidation.md) |
| Schema registry catalog | [schema-registry/table-catalog.md](schema-registry/table-catalog.md) |
| Production runbook | [../deployments/runbooks/production-operations.md](../deployments/runbooks/production-operations.md) |
| Runbook index | [runbooks/README.md](runbooks/README.md) |
| Commercial pricing | [commercial/PRICING.md](commercial/PRICING.md) |
| Pricing and billing decision | [architecture/decisions/ADR-20260815-composable-pricing-and-billing.md](architecture/decisions/ADR-20260815-composable-pricing-and-billing.md) |
| WeChat channel dual mode decision | [architecture/decisions/ADR-20261121-wechat-channel-dual-mode.md](architecture/decisions/ADR-20261121-wechat-channel-dual-mode.md) |
| WeChat channel dual mode design | [architecture/tech/TECH-2026-11-21-wechat-channel-dual-mode-design.md](architecture/tech/TECH-2026-11-21-wechat-channel-dual-mode-design.md) |
| Pricing and billing migration | [migrations/MIG-2026-0002-composable-pricing-billing.md](migrations/MIG-2026-0002-composable-pricing-billing.md) |
| Vendor pricing alignment audit | [audit/PRICING-VENDOR-ALIGNMENT-2026-11-23.md](audit/PRICING-VENDOR-ALIGNMENT-2026-11-23.md) |
| Pricing reconciliation checker | [../tools/check_pricing_reconciliation.py](../tools/check_pricing_reconciliation.py) |
| Service Level Agreement | [legal/SLA.md](legal/SLA.md) |
| Edition tier matrix | [legal/TIER_MATRIX.md](legal/TIER_MATRIX.md) |

## Superseded Redirects

The following stable paths are retained only as redirect stubs. They are not
current product, route, schema, or architecture authorities:

- [product/prd/PRD-01-prd-sdkwork-cloudrouter.md](product/prd/PRD-01-prd-sdkwork-cloudrouter.md)
- [architecture/tech/TECH-12-featuresmodules.md](architecture/tech/TECH-12-featuresmodules.md)
- [architecture/tech/TECH-13-schemaregistry-design.md](architecture/tech/TECH-13-schemaregistry-design.md)
- [architecture/tech/TECH-16-design.md](architecture/tech/TECH-16-design.md)
- [architecture/tech/TECH-usage.md](architecture/tech/TECH-usage.md)
- [architecture/tech/TECH-usage-2.md](architecture/tech/TECH-usage-2.md)
- [standard-alignment-audit.md](standard-alignment-audit.md)

## Archived Trees

Retired historical documentation trees are preserved as path manifests under
`docs/archive/`. The original files were ingested into Canon shards and removed;
each manifest lists the retired paths and names their live authority.

- [archive/migrated-legacy/README.md](archive/migrated-legacy/README.md) — numbered
  design roots (`00-` … `34-`) ingested into Canon shards.
- [archive/migrated-superpowers/README.md](archive/migrated-superpowers/README.md) —
  `docs/superpowers/{plans,specs}/` ingested into `architecture/tech/TECH-*.md`
  on 2026-06-24 and retired on 2026-09-21.

Active versus superseded status is registered in [INDEX.yaml](INDEX.yaml).

## Document Domains

| Domain | Path | Owner |
| --- | --- | --- |
| gateway | `architecture/tech/TECH-*.md`, `runbooks/gateway-*.md` | cloudrouter-gateway |
| commerce | `architecture/tech/TECH-commerce-*.md`, `runbooks/commerce-*.md` | cloudrouter-data |
| iam | `architecture/tech/TECH-iam-*.md`, `runbooks/iam-*.md` | cloudrouter-security |
| security | `SECURITY.md`, `runbooks/security-*.md` | cloudrouter-security |
| observability | `architecture/tech/TECH-observability-*.md` | cloudrouter-observability |
| release | `release/CHANGELOG.md`, `release/VERSION.md` | cloudrouter-release |
| deployment | `../deployments/`, `../etc/nginx/` | cloudrouter-release |
| frontend | `architecture/tech/TECH-portal-*.md` | cloudrouter-frontend |
| commercial | `commercial/PRICING.md` | cloudrouter-commercial |
| legal | `legal/SLA.md`, `legal/TIER_MATRIX.md` | cloudrouter-commercial |

## Index

See [INDEX.yaml](INDEX.yaml) for the machine-readable document registry. Every
new or modified REQ-*, ADR-*, TECH-*, and PLAN-* document must be registered
there before merge. A superseded stable path must be marked `superseded` and
must point readers to its current authority.
