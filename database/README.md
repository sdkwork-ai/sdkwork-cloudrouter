# CLOUD_ROUTER Database Module

Canonical lifecycle assets for `sdkwork-cloudrouter` per `DATABASE_FRAMEWORK_SPEC.md`.

- moduleId: `cloudrouter`
- serviceCode: `CLOUD_ROUTER`
- tablePrefix: `ai_` (cloud-router-owned generated schema)

## Composition

Cloud-router **generated schema** (`generated/schema/postgres/schema.sql`) owns gateway, routing, usage settlement projections, and cloud-router operational tables only.

`database.manifest.json` describes only the Cloud Router-owned database module. Sibling modules keep independent manifests, migrations, history, and ownership; they are not duplicated in the Cloud Router baseline.

The product installer performs explicit lifecycle orchestration. It migrates `sdkwork-models` first and then the Cloud Router database host before application-data bootstrap. IAM and other product domains remain independent service or SDK boundaries.

The installer also bootstraps the **federated commerce modules** (`sdkwork-payment`, `sdkwork-order`, `sdkwork-membership`, `sdkwork-promotion`, `sdkwork-partner`) on the shared pool for every explicit lifecycle command (`pnpm db:init`, `pnpm db:ensure`, `pnpm db:upgrade`, and the container/install-package `cloudrouterctl ensure` entrypoint): baseline + migrations + the `standard` seed profile (default locale `zh-CN`, overridable through `SDKWORK_DATABASE_SEED_LOCALE`). This applies the same commercial reference data that development seeds on gateway boot (`SDKWORK_DATABASE_SEED_ON_BOOT=true` in `config/host/postgres.env`) — subscription plans and plan groups (`membership_plan` / `membership_package_group`), payment method catalogs, and promotion/partner bootstrap rows — so packaged and deployed databases are initialized without boot-time seeding.

Every explicit lifecycle command also applies the **Cloud Router module seed set** (`database/seeds/seed.manifest.json`, `standard` profile), the **Drive storage module seed set**, and the **Messaging notification module seed set**:

- Cloud Router's `common/002_storage_center_defaults.sql` installs the storage-center governance reference data — one `storage_provider` row per mainstream cloud vendor, the Tencent Cloud COS `storage_bucket` rows, and the per-logical-scope `storage_default_bucket_policy` rows behind `/admin/storage/defaultBuckets`.
- Migration `0055_ai_capability_collections` provisions the AI capability collection plane (`ai_collection_category`, `ai_collection`, `ai_collection_item`, `ai_collection_release`) behind `/admin/collection`. Collection records are Cloud Router-owned; the referenced capabilities stay owned by the sibling Skills/MCP/Agents/Plugins modules. The five standard collection categories are created per workspace by the admin `collectionCategories.defaults` command (not a global seed), so no tenant receives another tenant's taxonomy. Design: `docs/architecture/tech/TECH-2026-11-28-ai-capability-collections.md`.
- Drive's `common/002_storage_provider_catalog.sql` installs the storage provider configurations behind `/admin/storage/providers` — one row per mainstream cloud vendor plus the credential-free local fallback, with path-style/TLS/encryption defaults and an `env:` credential reference each — and the tenant default binding pointing at Tencent Cloud COS.
- Messaging's `common/002_email_provider_defaults.sql`, `common/003_sms_provider_defaults.sql`, and `locales/{zh-CN,en-US}/001_message_templates.sql` install the notification configuration behind `/admin/notify/email` and `/admin/notify/sms` — 13 email provider accounts with one sender identity each, 8 SMS provider accounts with one `BirdCoder` signature each, four routing rules per channel, a full transactional/marketing template catalogue (89 email + 93 SMS templates per active locale), and 20 verification policies per locale covering login, register, password reset, phone/email binding, OAuth contact binding, payment, withdraw, and MFA. Tencent Enterprise Mail (`enterprise_mail`, `smtp.exmail.qq.com`, `no-reply@birdcoder.com`) and Tencent Cloud SMS (`tencent`, `https://sms.tencentcloudapi.com`, `ap-guangzhou`) are the enabled defaults; every other provider stays disabled until configured.

All sets are idempotent (content-checksummed seed history, `ON CONFLICT DO NOTHING`), so an upgrade only adds what is missing and never rewrites an operator edit.

| Dependency | Lifecycle owner | Runtime role |
| --- | --- | --- |
| `sdkwork-models` | `sdkwork-models` database host | Model catalog tables migrated before Cloud Router bootstrap |
| `sdkwork-iam` | IAM service/database host | Authentication and identity data consumed through IAM boundaries |
| `sdkwork-log` | `sdkwork-log` database host | `log_request` request-log tables (metadata + redacted bodies) — independent database host composed as a workspace dependency via `SDKWORK_LOG_APP_ROOT`; its lifecycle is orchestrated before application-data bootstrap |

Gateway / routing / ops tables remain owned by `cloudrouter` in `generated/schema/postgres/schema.sql`.

See `docs/31-product-composition-model.md`.

## Initialization state

This module is in **initialization state** for greenfield deployments:

1. **Baseline** — `database/ddl/baseline/{engine}/0001_cloudrouter_baseline.sql` contains the full DDL snapshot.
2. **Migrations** - `database/migrations/{engine}/` carries 72 ordered incremental migration(s); the committed baseline plus these migrations replay to the current contract.
3. **Drift** — run `pnpm db:drift:check` before release.

## Commands

```bash
pnpm run db:validate
pnpm run db:materialize:contract
pnpm run db:plan
pnpm run db:init
pnpm run db:migrate
pnpm run db:seed
pnpm run db:status
pnpm run db:drift:check
```
