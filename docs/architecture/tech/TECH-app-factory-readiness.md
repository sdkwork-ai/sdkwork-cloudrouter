# App Factory Commercial Readiness

Status: **active** (2026-11-20). This document is the delivery checklist for the
multi-tenant SDKWork application factory. It records what is implemented, the
identity contract, the verified commands, and the remaining external
dependencies. It is not a claim that the factory is commercially complete.
Cross-repository blockers and their required contracts are tracked in
[TECH-app-factory-blockers.md](./TECH-app-factory-blockers.md).

## 1. Identity contract (IAM ↔ Deploy)

- `deploy_app.id` (decimal `BIGINT`) is the IAM installation anchor:
  `iam_application_installation.deploy_application_id`.
- `deploy_app.uuid` is the public Deploy application id used by app paths and by
  `apps/{appId}`.
- `deploy_app.identity_provisioning_key = 'deploy:' || deploy_app.id` is the
  replay key; `apps.create` calls `apps.identityProvision` once and records the
  outcome on `deploy_app.identity_status`.
- The IAM partial unique index `uk_iam_application_installation_deploy` enforces one
  installation per anchor. The anchor is the access-token `app_id`/`aud`; token
  issuance fails closed when it is absent.
- The installer resolves the decimal anchor first (reusing the installation
  `apps.create` provisioned), then falls back to a legacy uuid anchor and
  relinks it to decimal when its instance key proves the same application.
- The console exposes `identityStatus` and a `apps.identityProvision` retry.
- `deploy_app.identity_status` values: `pending_identity`, `active`, `failed`.

## 2. Application kind matrix

| Deploy kind | IAM type | Console card |
| --- | --- | --- |
| `H5_WEB` | `h5` | H5 |
| `PC_WEB` | `pc` | PC web |
| `STATIC_WEB` / legacy `SPA_WEB` | `pc` | Static / legacy web |
| `API_SERVICE` | `api` | API service |
| `DOCKER_APP` | `api` | Docker container service |
| `PAD_APP` | `desktop` | PAD tablet app |
| `WECHAT_MINIPROGRAM` | `miniprogram` | WeChat mini program |
| `DOUYIN_MINIPROGRAM` | `miniprogram` | Douyin mini program |
| `IOS_APP` | `ios` | iOS |
| `ANDROID_APP` | `android` | Android |
| `HARMONYOS_APP` | `harmonyos` | HarmonyOS |
| `FLUTTER_APP` | `flutter` | Flutter (multi-target) |
| `DESKTOP_APP` | `desktop` | Desktop (Electron/Tauri/Qt/Flutter) |

Frameworks/languages offered by the create/publish dialog: React, Vue, Next,
Nuxt, Svelte, uni-app, Taro, React Native, Kotlin, Java, Swift, Flutter,
Electron, Tauri, Qt, Rust, Node, Go, Python.

## 3. Create and publish flow

1. An operator/user with `deploy.apps.write` creates the Deploy application
   (`apps.create`) from the app-kind card; the create provisions the IAM
   installation and records `identity_status`.
2. If identity provisioning failed, retry from the App Center row menu
   (`apps.identityProvision`).
3. Publish a source: Git repository, uploaded archive/artifact, or a local
   scaffold directory selected in the Deploy publishing dialog.
4. The publish dialog resolves the app kind to a platform target
   (`deploy_app_platform_target`), creates a release, and submits a deployment.
5. Tenant/owner isolation is enforced by `tenant_id`, `organization_id`,
   `owner_type`, and `user_id`; `ACTIVE_APPS` quota is enforced before create.

## 4. Scaffold status
- A local scaffold can be published today: any framework/language directory is
  detected, its build-output path is recorded in `metadata`, and the normal
  release/deploy path applies.
- A **free scaffold** can be installed as a new app:
  `POST /app/v3/api/marketplace/scaffolds/{scaffoldUuid}/install` creates an app
  of the scaffold's source kind and copies the source. A published version
  captures the source app's Git declaration (provider, url, default branch,
  clone mode, credential reference) in `metadata.git`; install prefers that
  version snapshot and falls back to the source app's current declaration for
  older versions. Archive sources use the published version artifact, cloned
  under the installed app (same Drive node/checksum) so the source belongs to
  that app. The App Center scaffold panel exposes it as **Create from
  scaffold** for `APP` + `FREE` + `PUBLISHED` listings; the marketplace
  storefront (Deploy console) calls it after a free acquire order is paid.
- The scaffold marketplace schema/repository (`deploy_application_scaffold*`)
  and browse/authoring routes exist. `install_count` increments once per
  installed application (the `app.template.install` audit entry keys the
  idempotent replay), and the installed app records its scaffold provenance in
  `metadata.template`. PostgreSQL integration tests cover artifact-clone
  replay and paid-order verification (buyer, payment state, scaffold, refunded).
- A **paid** scaffold install requires the settled `orderId`; Deploy verifies the
  order read-only against `commerce_order` (buyer, paid state, `app_template`
  subject, scaffold UUID) and uses the order id as the app-create idempotency
  key, so one purchase creates one app. The order center reads the scaffold
  marketplace first and falls back to the legacy catalog, so a
  storefront listing can actually be purchased. The order fulfillment remains
  the only writer of the paid install count.
### 4.1 Scaffold surface (2026-11-21)

The App Center scaffold library is the canonical surface. The App Center routes
use the scaffold vocabulary only: `/admin/applications/scaffolds`,
`/admin/applications/scaffold-reviews`, and
`/admin/applications/scaffold-categories`. The legacy `/templates` route aliases
were removed so the console URL matches the Deploy scaffold API and the
`deploy_application_scaffold*` database identity. The deploy API authority
was renamed in the same change: `/app/v3/api/scaffolds`,
`/app/v3/api/scaffold_categories`, `/app/v3/api/marketplace/scaffolds`, and the
backend-admin equivalents. Operation IDs are `scaffolds.*`,
`scaffolds.categories.*`, `scaffolds.versions.*`, and `marketplace.scaffolds.*`;
the database-aligned wire fields `templateKey`, `templateType`, and
`templateVersion` are unchanged and are mapped to the console's
`scaffoldKey`/`scaffoldType` view model. See
`sdkwork-deployments/apis/CHANGELOG.md` for the migration table.

- **Still missing:** a real deployment run of the refund sweep. App-token
  issuance refuses a refunded order, `cloudrouterctl revoke-refunded-apps
  --apply` archives it manually, and the
  `sdkwork-deploy-refund-revocation-worker` binary runs on an interval; the
  worker is wired into `deployments/docker/docker-compose.yml` and
  `deployments/kubernetes/refund-revocation-worker.yaml`, but no target
  environment has executed it yet.

## 5. Verified commands

Evidence captured on 2026-11-20 from this workspace:

| Gate | Result |
|---|---|
| `cargo test --workspace` (Deploy) | green |
| `pnpm test:postgres` (Deploy, local PostgreSQL 17) | 36/36 binaries |
| `pnpm test` (CloudRouter) | green |
| IAM installation ownership (real DB) | 7 passed |
| IAM audit writer parity (real DB) | 4 passed |
| App-token refund gate (real DB) | 1 passed |
| Refund sweep (real DB) | 1 passed |
| Identity audit / relink / duplicate cleanup | executed on real DB |

```bash
# Cross-repository app-factory capability gate
node scripts/check-app-factory-readiness.mjs
# Deploy full workspace (green 2026-11-20)
CARGO_TARGET_DIR=D:\crt cargo test --workspace
# Deploy PostgreSQL integration gate (local cluster; green 2026-11-20)
SDKWORK_DATABASE_TEST_POSTGRES_URL=postgres://postgres@127.0.0.1:55432/sdkwork_test \
  pnpm test:postgres
# Refund sweep against real SQL
SDKWORK_DATABASE_TEST_POSTGRES_URL=postgres://postgres@127.0.0.1:55432/sdkwork_test \
  cargo test -p sdkwork-deploy-refund-revocation-worker \
  --test refund_revocation_postgres -- --ignored
# App-token refund gate against real SQL
SDKWORK_DATABASE_TEST_POSTGRES_URL=postgres://postgres@127.0.0.1:55432/sdkwork_test \
  cargo test -p sdkwork-deploy-app-token \
  --test refund_revocation_postgres -- --ignored
# Deploy identity mapping + service
CARGO_TARGET_DIR=D:\crt cargo test -p sdkwork-deploy-identity-provisioning-port \
  -p sdkwork-intelligence-deploy-service --lib
# Installer (Windows long-path workaround)
CARGO_TARGET_DIR=D:\crt cargo test -p sdkwork-cloudrouter-installer
# IAM installation registry
cargo test -p sdkwork-iam-web-adapter --lib
# IAM real-DB identity scope (local canonical test database)
SDKWORK_DATABASE_URL=postgres://sdkwork_ai_test:test@127.0.0.1:55432/sdkwork_ai_test \
  cargo test -p sdkwork-iam-web-adapter \
  --test installation_ownership_scope_postgres -- --ignored
# Identity audit / relink / duplicate cleanup (real DB, dry-run by default)
cargo run -p sdkwork-cloudrouter-installer -- audit-identities
cargo run -p sdkwork-cloudrouter-installer -- reconcile-identities --apply
cargo run -p sdkwork-cloudrouter-installer -- cleanup-identity-duplicates --apply
# Deploy create/publish service
pnpm --dir apps/sdkwork-deployments-pc exec vitest run --maxWorkers=1 \
  packages/sdkwork-deployments-pc-console-publishing/tests/deploy-app-publishing.spec.ts \
  packages/sdkwork-deployments-pc-console-publishing/tests/locked-app-type-v6.spec.ts \
  packages/sdkwork-deployments-pc-console-publishing/tests/app-publish-dialog.spec.tsx
# CloudRouter App Center
pnpm --dir apps/sdkwork-cloudrouter-pc/packages/sdkwork-cloudrouter-pc-admin-application \
  exec tsc --noEmit
```

Known pre-existing environment failures: Deploy console component tests resolve a
second React copy from `sdkwork-birdcoder2`; Deploy PC typecheck reports sibling
package errors; Deploy layering reports the mini-program raw-HTTP violation.
None is introduced by the factory changes.

## 6. Remaining external dependencies

1. Deployment execution of the refund revocation worker, plus cross-module
   order/IAM database tests; the Deploy PostgreSQL gate itself now runs green.
2. IAM runtime consumption of Deploy resource links: the signed-in WeChat payment
   OAuth (H5 cashier openid) now prefers the app-environment binding and fails
   closed on an unusable binding; full login OAuth and the anonymous cashier still
   resolve IAM-owned/tenant-wide integrations (see blockers item 3).
3. Real target-environment publish/deploy verification and mobile
   signing/store-delivery pipeline.
4. Legacy duplicate IAM rows (uuid + decimal) cleanup; `audit-identities`
   reports them, `reconcile-identities --apply` relinks unambiguous links, and
   `cleanup-identity-duplicates --apply` disables the legacy uuid installation
   (never deletes it).
