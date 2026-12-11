> Owner: SDKWork Cloud Router maintainers
> Status: implemented (2026-12-11)

# Application Configuration (应用配置)

## 1. Problem

Every deployed application needs two kinds of operator configuration that
previously had no per-application home:

- **Login verification** — whether the application offers personal login,
  enterprise login, personal registration, and enterprise registration. The
  switches were deployment-wide only (environment variables / an injected
  snapshot), so one product could not be personal-only while another offered
  enterprise login.
- **Downloads** — the installer matrix the official website and the desktop
  clients offer per operating-system platform and architecture. The Deploy
  download catalog already models this, but there was no per-application
  entry point next to the application it belongs to.

This change adds an **application configuration** page to the App Center:
from a deploy application's row menu ("应用配置"), an operator opens
`/admin/applications/:appId/configuration` — a page with a left sidebar of
configuration sections. Two sections ship today; future sections join the
same registry without touching the entry point or the route.

## 2. Scope and ownership

The page is a shell over two backend-owned policies. **No new Cloud Router
table is introduced** — each section edits the owning platform's record:

| Section | Owner | Storage | Write API |
| --- | --- | --- | --- |
| 登录验证配置 (`login-verification`) | IAM | `iam_application_login_policy` (IAM database, migration `0068`) | IAM backend-api `applicationLoginPolicies.{list,retrieve,update}` |
| 下载配置 (`downloads`) | Deployments | download catalog (`downloads.downloadCatalog` …) | Deploy backend SDK, via the existing download-management editor |

- The login switches must live in IAM because IAM enforces them: the app-api
  resolves the effective policy per application at credential entry, login
  continuation, registration, context switching, and in the public runtime
  metadata (`accountScopePolicy`). Storing them in Cloud Router would create
  a second, unenforceable copy.
- Cloud Router owns no application entity (the App Center aggregates Deploy,
  IAM installations, and App Store listings), so the configuration page keys
  off the two existing application identifiers instead of inventing a third:
  - `:appId` in the path is the **IAM deploy-application anchor**
    (`deployApplicationId`, a decimal snowflake) — the value credential entry
    resolves and the login policy is keyed by.
  - the `app` query parameter carries the **Deployments application id**
    (uuid/slug) the download catalog links to. It is optional; without it the
    downloads section cannot preselect a linked catalog and says so.

## 3. Database design (IAM side)

`iam_application_login_policy` — one optional row per (tenant, application):

- `tenant_id`, `organization_id = '0'` (DB089 tenant-level sentinel),
  `application_id` (deploy anchor) — unique together.
- `personal_login_enabled`, `enterprise_login_enabled`,
  `personal_registration_enabled`, `enterprise_registration_enabled`
  (all default `true`).
- `extensions_json JSONB` (object-checked) — the reserved, namespaced
  extension point for future configuration sections (login security, MFA,
  password policy). Unknown keys are preserved verbatim on write.
- `revision` (optimistic concurrency, starts at 1), `updated_by`, timestamps.
- CHECK: at least one login channel stays enabled. Both registration
  channels may close (invite/SSO-only onboarding); the UI warns.

An absent row means "deployment default" (env/injected policy, then
all-open), so upgrading changes nothing until an operator saves a row.
Resolution precedence: **application row > deployment policy > all-open**.
A lookup failure falls back to the deployment policy — a configuration read
must never lock users out of their own login page.

## 4. API design (IAM backend-api)

- `GET /backend/v3/api/iam/application_login_policies` — paged list of saved
  rows for the caller's tenant (`page`/`page_size`/`q`).
- `GET /backend/v3/api/iam/application_login_policies/{applicationId}` —
  resolved policy; deployment defaults with `configured=false, revision=0`
  when nothing is saved.
- `PUT /backend/v3/api/iam/application_login_policies/{applicationId}` —
  merge update (only supplied fields change) with optional `expectedRevision`;
  a stale revision is refused with 409 `iam_application_login_policy_conflict`
  so two consoles cannot silently overwrite each other. Every update writes
  an `iam_audit_event`.

Permissions are split read/manage (`iam.application_login_policies.read` /
`.manage`, mapped in `operation_permissions.rs`): closing a login channel is
a security-boundary change, not directory maintenance. All operations are
dual-token and tenant-scoped from the verified principal.

## 5. Frontend design

Package `@sdkwork/cloudrouter-pc-admin-application` (the App Center package
that already owns `/admin/applications/*`, the row menu, and both services):

- `src/types/application-config.ts` — section registry
  (`APPLICATION_CONFIG_SECTION_IDS`) plus the policy record/draft vocabulary.
  **Adding a section = one registry entry + one section component.**
- `src/services/application-login-policy.ts` — the IAM seam: generated
  `@sdkwork/iam-backend-sdk` client behind a transport interface, wire
  mapping, and failure classification (conflict vs forbidden vs unavailable).
- `src/pages/ApplicationConfigPage.tsx` — the shell (back navigation, anchor
  identification, left sidebar) and the two section components. The login
  section reloads and warns on a 409 instead of overwriting; the downloads
  section embeds the existing `DownloadManagementPage`, preselecting the
  catalog whose `appId` matches the `app` query parameter.
- `ApplicationRowActionsMenu` gains the "应用配置" item, offered only for
  deploy rows that carry a `deployApplicationId`.
- Host mount registers `applications/:appId/configuration[/:section]` before
  the `applications/*` wildcard with the IAM backend + Deployments SDK
  families declared.

### 5.1 Menu grouping (capability areas)

The sidebar is grouped by capability area (`APPLICATION_CONFIG_GROUPS`), so
the page reads as the application's SaaS control plane rather than a flat
settings list:

| Group | Sections |
| --- | --- |
| 身份与登录 `identity-access` | 登录验证配置， 访问令牌 |
| 渠道与集成 `channels` | 渠道集成（公众号 / 小程序 / 支付） |
| 发布与分发 `distribution` | 下载配置， 更新分发 |
| 部署与域名 `deployment` | 部署详情（摘要 + 详情/历史入口） |
| 源码与供应链 `source` | 源码与混源 |

Record-driven sections (访问令牌， 渠道集成， 更新分发， 部署详情， 源码与混源）
resolve the deploy application record once
(`ApplicationConfigRecordSections.tsx`) and embed the **same** drawers and
dialogs the application list row menu opens — unified entry, single editing
implementation. The record is resolved by IAM anchor (path) and Deployments
id (`app` query) through the existing catalog loaders; when it cannot be
resolved the section explains itself instead of rendering dead controls.

Future SaaS capabilities join as new groups/sections on the same shell
(e.g. 企业授权与席位 under 身份与登录， 订阅与计费 under a commerce group,
域名与证书 under 部署与域名）, each backed by its owning platform's record —
never by shadow state in this page.

The official website consumes the published side of the same records: the
login surface reads `accountScopePolicy` from IAM runtime metadata, and the
Deploy download catalog's published items are what the site offers per
platform/architecture. Neither requires a new public endpoint.

## 6. Extending the page

1. Add the section id to `APPLICATION_CONFIG_SECTION_IDS` and its icon/label.
2. Add a section component + service under `src/services/` (pages never
   construct SDK clients).
3. Add copy to `src/types/application-config.ts` messages and both locales.
4. If the section persists IAM-owned state, prefer a namespaced key in
   `iam_application_login_policy.extensions_json` (or a sibling IAM-owned
   table if it needs its own lifecycle) — never a Cloud Router shadow copy.
