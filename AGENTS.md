# Repository Guidelines

<!-- SDKWORK-AGENTS-GENERATED: v2 -->

## SDKWORK Soul

Read `../sdkwork-specs/SOUL.md` before executing tasks in this root. Follow specs before memory, dictionary before context, stop on ambiguity, and evidence before completion.

## SDKWORK Standards

<!-- SDKWORK-PROGRESSIVE-LOADING: v1 -->
Resolve this standards root once and use it as the global authority for the current task:

- `../sdkwork-specs/README.md`
- `../sdkwork-specs/SOUL.md`
- `../sdkwork-specs/AGENTS_SPEC.md`

Read only the relevant README task-matrix row or navigation heading, then load the selected authority sections.
<!-- /SDKWORK-PROGRESSIVE-LOADING: v1 -->

Canonical SDKWORK specs path from this root:

- `../sdkwork-specs/README.md`
- `../sdkwork-specs/SOUL.md`
- `../sdkwork-specs/AGENTS_SPEC.md`
- `../sdkwork-specs/PNPM_SCRIPT_SPEC.md`
- `../sdkwork-specs/GITHUB_WORKFLOW_SPEC.md`
- `../sdkwork-specs/CODE_STYLE_SPEC.md`
- `../sdkwork-specs/NAMING_SPEC.md`

Do not copy root standard text into this repository. If these relative paths do not resolve, stop and report the broken workspace layout.

## Application Identity

Read `agent.app.config.json` only when changing Cloud Router application behavior, runtime config, SDK wiring, release metadata, app-owned capabilities, package identity, or deployment metadata.

## Local Dictionary Structure

- `AGENTS.md`: repository agent entrypoint and relative SDKWork spec index.
- `CLAUDE.md`, `GEMINI.md`, `CODEX.md`: compatibility shims that point to `AGENTS.md` and must not duplicate rules.
- `agent.app.config.json`: application identity and owned capability metadata.
- `agent.workflow.json`: GitHub packaging/release workflow manifest governed by `GITHUB_WORKFLOW_SPEC.md`.
- `.github/workflows/package.yml`: thin reusable workflow call only.
- `.sdkwork/`: local skills, plugins, manifests, and AI workspace metadata.
- `specs/`: local application/component contracts and narrowing rules.
- `apis/`: authored API contracts, route authority inputs, API examples, changelogs, and validation fixtures.
- `apps/`: runnable application surfaces such as `apps/sdkwork-cloudrouter-pc/`.
- `crates/`: Rust crates, including `sdkwork-routes-<capability>-<surface>` route crates.
- `sdks/`: SDK families, OpenAPI authorities, derived generator inputs, and generated SDK artifacts.
- `packages/`: governed shared TypeScript or React package families.
- `etc/`: source-controlled deployment index, topology profiles, gateway templates, and safe runtime examples governed by `SOURCE_CONFIG_SPEC.md`.
- `deployments/`, `scripts/`, `tools/`, `docs/`, `tests/`: infrastructure descriptors, thin command entrypoints, validators, documentation, and verification assets.
- `package.json`, `Cargo.toml`: language/build manifests.

## Documentation Canon

- [docs/README.md](docs/README.md)
- [docs/product/prd/PRD.md](docs/product/prd/PRD.md)
- [docs/architecture/tech/TECH_ARCHITECTURE.md](docs/architecture/tech/TECH_ARCHITECTURE.md)

## Spec Resolution Order

<!-- SDKWORK-PROGRESSIVE-LOADING: v1 -->
Use dynamic progressive loading for the current task: resolve the selected root and task category before reading broad source context.

1. Read this `AGENTS.md` routing material and classify the owned surface.
2. Read `agent.app.config.json`, module `specs/`, repository/application `specs/`, and `.sdkwork/` only when the task reaches the contract each item governs.
3. Locate only the relevant task-matrix row or navigation heading in `../sdkwork-specs/README.md`; do not load the full catalog.
4. Read only the task-specific global spec sections selected by that route, then inspect implementation files.
<!-- /SDKWORK-PROGRESSIVE-LOADING: v1 -->

Use dynamic progressive loading:

1. Read this `AGENTS.md` and any nearer component-level `AGENTS.md`.
2. Read `agent.app.config.json` only when app identity, runtime config, SDK wiring, release, packaging, or owned capabilities are touched.
3. Read local `specs/README.md` and `specs/component.spec.json` only when local contracts are relevant.
4. Read local `.sdkwork/README.md`, `.sdkwork/skills/`, and `.sdkwork/plugins/` only when local agent extensions are relevant.
5. Read `../sdkwork-specs/README.md`, then only the task-specific root specs.
6. Inspect implementation files after the dictionary and relevant specs are clear.

Do not load all specs, generated SDKs, data catalogs, or source trees before the task surface is known.

## Required Specs By Task Type

- Agent/workflow changes: `../sdkwork-specs/SOUL.md`, `../sdkwork-specs/AGENTS_SPEC.md`, `../sdkwork-specs/SDKWORK_WORKSPACE_SPEC.md`, `../sdkwork-specs/GITHUB_WORKFLOW_SPEC.md`, and `../sdkwork-specs/TEST_SPEC.md`.
- Package script changes: `../sdkwork-specs/PNPM_SCRIPT_SPEC.md`, `../sdkwork-specs/APP_RUNTIME_TOPOLOGY_SPEC.md`, `../sdkwork-specs/CONFIG_SPEC.md`, and `../sdkwork-specs/TEST_SPEC.md`.
- Any code change: `../sdkwork-specs/CODE_STYLE_SPEC.md`, `../sdkwork-specs/NAMING_SPEC.md`, plus only the touched language/framework spec.
- Rust code: `../sdkwork-specs/RUST_CODE_SPEC.md`; add `../sdkwork-specs/RUST_RPC_SPEC.md` when RPC is touched.
- TypeScript/Node code: `../sdkwork-specs/TYPESCRIPT_CODE_SPEC.md`.
- Frontend/UI code: `../sdkwork-specs/FRONTEND_CODE_SPEC.md`, `../sdkwork-specs/FRONTEND_SPEC.md`, `../sdkwork-specs/UI_ARCHITECTURE_SPEC.md`, and exactly one detailed UI architecture spec.
- API/SDK changes: `../sdkwork-specs/API_SPEC.md`, `../sdkwork-specs/WEB_FRAMEWORK_SPEC.md`, `../sdkwork-specs/WEB_BACKEND_SPEC.md`, `../sdkwork-specs/SDK_SPEC.md`, `../sdkwork-specs/SDK_WORKSPACE_GENERATION_SPEC.md`, and `../sdkwork-specs/TEST_SPEC.md`.
- User-facing copy, locale negotiation, or i18n resources: `../sdkwork-specs/I18N_SPEC.md`, plus `../sdkwork-specs/FRONTEND_SPEC.md` for client copy, `../sdkwork-specs/API_SPEC.md` for problem-detail localization metadata, and `../sdkwork-specs/TEST_SPEC.md` with `../sdkwork-specs/tools/check-i18n-standard.mjs` for layout, duplicate-key, missing-key, fallback, and retired-header validation.
- Runtime/deployment/release changes: `../sdkwork-specs/CONFIG_SPEC.md`, `../sdkwork-specs/ENVIRONMENT_SPEC.md`, `../sdkwork-specs/DEPLOYMENT_SPEC.md`, `../sdkwork-specs/RELEASE_SPEC.md`, `../sdkwork-specs/SUPPLY_CHAIN_SECURITY_SPEC.md`, and `../sdkwork-specs/GITHUB_WORKFLOW_SPEC.md`.
- Certificate/TLS/HTTPS changes: `../sdkwork-specs/CERTIFICATE_SPEC.md`, `../sdkwork-specs/NGINX_SPEC.md`, and `../sdkwork-specs/SDKWORK_WEBSERVER_SPEC.md`; generate and verify with `../sdkwork-specs/bin/cert-generate.sh` and `../sdkwork-specs/bin/cert-verify.sh`.
- Security/auth changes: `../sdkwork-specs/IAM_SPEC.md`, `../sdkwork-specs/IAM_LOGIN_INTEGRATION_SPEC.md`, `../sdkwork-specs/SECURITY_SPEC.md`, and `../sdkwork-specs/PRIVACY_SPEC.md`.

Language-specific specs are on-demand; do not load Rust, Java, TypeScript, and frontend specs for unrelated tasks.

<!-- SDKWORK-INT64-WIRE-STANDARD: v1 -->
## Int64/LONG Values Cross the JSON Boundary as Decimal Strings (API_SPEC §13.6)

Every 64-bit integer value — Rust `i64`/`u64`, Java `long`, Go `int64`/`uint64`, C# `long`/`ulong` —
MUST cross the HTTP JSON boundary as a decimal string. Native numeric types stay numeric
inside the server, the database, and domain code; only the wire representation is a string.
The rule is decided by the type's range, never by today's sample values: ids currently below
`Number.MAX_SAFE_INTEGER` (2^53) are still strings, because the next allocated id may pass 2^53
and silently round in every JavaScript client, replaying wrong ids into lookups. No frontend
change can recover digits already lost to JSON number parsing, so the backend owns this rule.

- OpenAPI `int64` properties and parameters MUST be `type: string`, `format: int64`, a decimal
  `pattern`, and `x-sdkwork-int64-string: true`. `type: integer, format: int64` is a contract
  violation: generated TypeScript SDKs then emit `number` and browsers round past 2^53.
- Generated TypeScript SDKs MUST keep `int64` as `string` (request bodies, responses, path and
  query parameters, arrays, maps). Frontend code MUST NOT convert ids, snowflake ids, versions,
  sequence numbers, byte counters, or monetary minor units to `number` for storage, comparison,
  formatting, or submission — round-tripping a string through `Number` is a violation even when
  the current sample survives it.
- Rust response DTOs MUST serialize 64-bit wire fields with
  `#[serde(with = "sdkwork_utils_rust::serde_int64")]` (`i64`) or
  `#[serde(with = "sdkwork_utils_rust::serde_uint64")]` (`u64`), or the `::option` variant; other
  languages' HTTP adapters MUST write the same decimal strings. Request boundaries MUST parse
  inbound int64 strings (accepting the legacy numeric form only where a lenient reader is
  documented) and pass native numerics into domain and database code.
- The only exemption is a document declared `x-sdkwork-int64-openai-compat: true` mirroring a
  third-party wire protocol whose values stay below 2^53 (API_SPEC §13.6); the marker MUST be
  present on the authority and every derived mirror.

Authority: `../sdkwork-specs/API_SPEC.md` section 13.6, `../sdkwork-specs/SDK_SPEC.md` (generated SDK int64 mapping).

Verification (from the repository root):

```bash
node ../sdkwork-specs/tools/check-api-operation-patterns.mjs --workspace .
node ../sdkwork-specs/tools/sync-agent-int64-wire-standard.mjs --root . --check
```

The first fails when a contract declares `type: integer, format: int64` or omits the int64-string
marker; the second fails when this block is out of date.
<!-- /SDKWORK-INT64-WIRE-STANDARD: v1 -->

## HTTP Request Header Contract (I18N_SPEC §4, API_SPEC §10.2)

- Request headers carry credentials (`Authorization`, `Access-Token`) plus standard
  HTTP headers only. Do not add an SDKWork-invented request header, and do not widen a
  CORS request-header allow-list for one: a custom header is invisible to the shared
  framework default allow-list and turns every browser call into a preflight failure
  (`net::ERR_FAILED`) before the route runs.
- Locale negotiation is standard-header only. Clients send `Accept-Language`;
  responses carry `Content-Language` and `Vary: Accept-Language`. A custom locale
  request header (for example `X-SdkWork-Locale`) is retired: it `MUST NOT` be sent,
  parsed, documented, added to an allow-list, or reintroduced by a transport wrapper.
  Locale-selection preference lookup stays an in-process resolver extension point.
- Identity projection headers (`x-sdkwork-tenant-id` and the legacy
  `X-Tenant-Id`/`X-Platform`/`X-User-Id` family) `MUST NOT` appear on the wire
  (40001 surface classification).
- Verification: `node <sdkwork-specs>/tools/check-i18n-standard.mjs --root .`

## Code Style Rules

Read `../sdkwork-specs/CODE_STYLE_SPEC.md` and `../sdkwork-specs/NAMING_SPEC.md` before code changes. Keep route, service, repository, SDK, UI, data, and workflow responsibilities inside their owning modules. Generated SDK output is changed only through source contracts, generator inputs, or approved composed facades.

Build scripts, dev runners, and `pnpm clean` must follow `CODE_STYLE_SPEC.md` §7 (Build Source Integrity And Self-Healing). Git-tracked build-critical source files must be verified before builds and self-healed from git when missing; `clean` must not delete them.

## Build, Test, and Verification

<!-- SDKWORK-VERIFICATION-ROUTING: v1 -->
Choose only the narrowest verification selected by the changed surface. This is not a default full-suite command list.
Run workspace-wide checks only when the change crosses that boundary.
`bootstrap-*`, `align-*`, `sync-*`, `--write`, and other mutating repair commands are not verification defaults; use them only for an explicitly scoped repair, migration, bootstrap, or alignment task and inspect the resulting diff.
<!-- /SDKWORK-VERIFICATION-ROUTING: v1 -->

Use canonical root package scripts from `PNPM_SCRIPT_SPEC.md`:

- `pnpm dev`: default PostgreSQL, `standalone` browser dev workflow.
- `pnpm dev:browser` and `pnpm dev:desktop`: same PostgreSQL standalone defaults for development orchestration.
- `pnpm dev:desktop:sqlite`: explicit client-local SQLite development variant.
- `pnpm build`, `pnpm test`, `pnpm check`, `pnpm verify`, `pnpm clean`: standard root lifecycle commands.
- `pnpm check:pnpm-script-standard`: validate package script standardization.
- `pnpm check:agent-workflow-standard`: validate AGENTS and GitHub packaging workflow standardization.

Run the narrowest relevant check first, then broader verification when API contracts, SDK generation, persistence, security, packaging, or cross-package boundaries change.

## Dev Web Access Contract (Adaptive Web)

Authority: `../sdkwork-specs/APP_RUNTIME_ENV_SPEC.md` (umbrella runtime-env
standard for EVERY application surface: the four-quadrant
standalone×cloud / dev×build base-URL lifecycle matrix, `browser-document`
vs `transport` surface styles, the unified tooling-side
`resolveBaseUrl({ deploymentProfile, environment, phase, surface })` with
multi-domain splitting in `../sdkwork-specs/tools/app-base-url.mjs`, and the
shared Vite integration
`../sdkwork-specs/tools/browser-runtime-env-vite.mjs` — do not re-declare the
matrix or the middleware wiring per app),
`APP_RUNTIME_TOPOLOGY_SPEC.md` §8.2, `PNPM_SCRIPT_SPEC.md` §3,
`ENVIRONMENT_SPEC.md` §5.1.4.0 and §6.3 (runtime `resolveBaseUrl` from
`@sdkwork/sdk-common`),
`../sdkwork-specs/BROWSER_RUNTIME_ENV_SPEC.md` (browser annex: dev runtime
document + `SDKWORK_RUNTIME_ENV` global bridge + SDK base integration rules;
canonical tool `../sdkwork-specs/tools/browser-runtime-env.mjs`); values live
only in `etc/topology/*.env` and `specs/topology.spec.json`. This repository
binds the canonical matrix through
`scripts/lib/cloud-router-browser-env-contract.mjs` `resolveCloudRouterBaseUrl`.
Full Chinese rule summary (all environments, dev + build) and debt ledger:
[docs/browser-access-contract.md](docs/browser-access-contract.md).

- `pnpm dev` / `pnpm dev:browser` (standalone.development, PostgreSQL) expose
  ONE browser entry: the adaptive same-origin ingress bound by
  `SDKWORK_CLOUDROUTER_ROUTER_WEB_DEV_INGRESS_BIND` (default `127.0.0.1:4734`).
  Device class (Sec-CH-UA-Mobile → mobile UA → desktop) selects the PC
  (`apps/sdkwork-cloudrouter-pc`) or H5 (`apps/sdkwork-cloudrouter-h5`)
  renderer with cross-renderer fallback. The renderers bind private loopback
  ports (`..._PC_INTERNAL_DEV_PORT` 4736 / `..._H5_INTERNAL_DEV_PORT` 4737);
  they are internal client tooling, never access URLs or console entries.
- Canonical API paths (`/v1`, `/app/v3/api`, `/backend/v3/api`,
  `/openapi.json`) are proxied by the ingress to `application.public-ingress`
  (3905 in development), so browser SDK base URLs stay same-origin
  (`CONFIG_SPEC.md` §3.1).
- `pnpm dev:cloud` (cloud.development) starts the same ingress plus the private
  renderers only; every gateway-attached base URL (platform gateway plus the
  application surface URLs) binds to the locally started
  `sdkwork-api-cloud-gateway` via `SDKWORK_LOCAL_PLATFORM_API_GATEWAY_HTTP_URL`
  (`http://127.0.0.1:3900`, declared in `etc/topology/cloud.development.env`).
  The gateway process itself is started by that sibling repository's `pnpm dev`;
  `dev:cloud` health-checks it and fails closed — never remote
  `api-<suffix>.<base-domain>` domains in a dev surface.
- Builds are domain-bound: standalone `dist/standalone/<env>` is served
  same-origin by the standalone gateway (device-class static delivery); cloud
  `dist/cloud/<env>` targets the unified `api-<suffix>.<base-domain>` family.
- Renderer dev-server output is forwarded under `[renderer pc-web]` /
  `[renderer h5]` tags; an untagged access URL in dev console output is always
  the adaptive ingress origin.
- Dev runtime documents (`/runtime-env.js` bag, `/runtime-env.json`) must be
  authored same-origin relative (contract helpers +
  `assertBrowserDevRuntimeEnvDocument` in
  `scripts/lib/cloud-router-browser-env-contract.mjs`, shared by both apps).
  Process-only topology `_HTTP_URL` bindings never enter a browser document;
  deploy-time domain values stay in build surfaces only.
- Regression gate for the whole matrix (both modes × both surfaces, driven
  from `specs/topology.spec.json` + `etc/topology/*.env`):
  `pnpm test:topology` (includes `scripts/dev/browser-dev-access-contract.test.mjs`).

## Packaging And Deployment (bin/ entrypoints — MANDATORY)

**All image build, package, deploy, rollback, log, backup, and config operations MUST go through
the `bin/` entrypoints.** Never invoke `docker build`, `docker compose`, `cargo build --release`,
or hand-edit a deployed bundle directly — the entrypoints resolve the image tag from
`agent.app.config.json` → `release.currentVersion`, bridge Windows→WSL automatically
(`sdkwork_local_run`), pass the full registry reference required by `DOCKER_SPEC.md` §2.1, and
append audit evidence to `target/bin-evidence/evidence.log`. Raw `docker`/`cargo` calls bypass
version pinning, WSL bridging, and the evidence trap.

Full reference: [`bin/README.md`](bin/README.md). Entrypoint contract:
`../sdkwork-specs/MODULE_BIN_SPEC.md`.

### Release workflow (build → deploy → verify)

```sh
# 0. Bump release.currentVersion in agent.app.config.json FIRST (tag source of truth).
# 1. Build the container image (runs in WSL where required).
bin/docker-image.sh build --image-tag <version>
# 2. Deploy per environment (production mutations require --yes).
bin/docker-deploy.sh install --environment development
bin/docker-deploy.sh install --environment test
bin/docker-deploy.sh install --environment staging
bin/docker-deploy.sh install --environment demo
bin/docker-deploy.sh install --environment production --yes
# 3. Verify after each environment: containers healthy + healthz probe + status.
bin/docker-deploy.sh status --environment <env>
```

Versioning rules: a behavior-change rebuild always gets a **new version tag** — bump
`release.currentVersion` before building; never reuse or overwrite an existing tag so rollback
targets stay addressable. If `cargo metadata --locked` fails with "cannot update the lock file",
the lock is out of sync with the workspace manifests: regenerate it (run `cargo metadata
--format-version 1` with the same feature set) and commit `Cargo.lock` **before** rebuilding.

### Operational entrypoints

```sh
bin/docker-image.sh <build|push|save|load|update|inspect> [--image-tag <v>]
bin/docker-deploy.sh <install|upgrade|rollback|status|logs|down|start|stop|restart|check-config|doctor> --environment <env>
                     [--image-tag <v>] [--deps external|embedded] [--to <version>] [--yes] [--dry-run]
bin/config.sh  <list|show|get|set|diff|validate|edit> --environment <env>   # live bundle config, secrets redacted
bin/doctor.sh  --environment <env>                                          # read-only, exit 70 on failure
bin/backup.sh  <create|list|verify|restore> --environment <env>
bin/docker-deploy.sh logs --environment <env> [--tail N|all] [--since <d>] [--follow] [--export <dir>]
```

Safety rules: run `--dry-run` first when the command is unfamiliar or the environment is not
dev; production mutations always require `--yes`; `--purge` requires `--yes` in every
environment; prefer `upgrade` over `down`+`install` so bundle state and release history persist;
`rollback --to <version>` uses bundle-owned release history. The host-native channel
(`bin/apps-build.sh` / `apps-package.sh` / `apps-deploy.sh`) covers production-only bare-metal
delivery where the repo declares it — every containerized environment uses the
`docker-image.sh`/`docker-deploy.sh` path.

## Agent Execution Rules

<!-- SDKWORK-PROGRESSIVE-LOADING: v1 -->
Use dynamic progressive loading for the current task; treat indexes and cross-references as discovery, not as a startup bundle.
Keep `../sdkwork-specs/SOUL.md` and the task-selected standards authoritative; expand context only when evidence exposes a new contract boundary.
Language-specific specs are on-demand: only the touched language loads `../sdkwork-specs/RUST_CODE_SPEC.md`, `../sdkwork-specs/JAVA_CODE_SPEC.md`, `../sdkwork-specs/TYPESCRIPT_CODE_SPEC.md`, or `../sdkwork-specs/FRONTEND_CODE_SPEC.md`.
Package command standardization loads `../sdkwork-specs/PNPM_SCRIPT_SPEC.md` only when the current task changes package commands or scripts; GitHub packaging work loads `../sdkwork-specs/GITHUB_WORKFLOW_SPEC.md` only when it reaches that workflow boundary.
Do not infer a recursive workspace scan or a broad validation suite from the presence of a path alone.
<!-- /SDKWORK-PROGRESSIVE-LOADING: v1 -->

Use dynamic progressive loading and the convention dictionary instead of broad context loading. Do not hand-edit generated SDK output unless the source contract is verified. Do not replace generated SDK integration with raw HTTP. Do not preserve retired commands, copied workflow bodies, or legacy local guidance blocks. Record exact verification commands and important outputs before reporting completion.

Workspace packages (`@sdkwork/*`, `*-generated-typescript`) must resolve through pnpm `workspace:*` installs and `package.json#exports`; consumer Vite configs must not remap them with `resolve.alias`. Authority: `../sdkwork-specs/DEPENDENCY_MANAGEMENT_SPEC.md` section 1.3.1.

## Task-Specific Standards

API work loads `../sdkwork-specs/API_SPEC.md` and its validators. List/search work loads `../sdkwork-specs/PAGINATION_SPEC.md` and `check-pagination.mjs`. Source configuration work loads `../sdkwork-specs/SOURCE_CONFIG_SPEC.md` and `check-source-config-standard.mjs`. Link these authorities instead of copying their normative bodies into `AGENTS.md`.

Rust naming work loads `../sdkwork-specs/NAMING_SPEC.md` section 3.1 (package/directory/lib/module naming) and section 3.2 (dependency declaration integrity), and verifies with `../sdkwork-specs/tools/check-rust-crate-naming-standard.mjs`. Any `Cargo.toml` change must pass that check and must commit the regenerated `Cargo.lock` in the same change.

<!-- SDKWORK-NAMING-STANDARD: v1 -->
## Rust Naming And Dependency Declaration

Authority: `../sdkwork-specs/NAMING_SPEC.md` section 3.1 and section 3.2.

Two identifier planes exist in every Rust crate and they MUST NOT be mixed: the package plane
(Cargo, filesystem, lock file) uses kebab-case, and the crate plane (lib target, modules, source
imports) uses snake_case.

- `[package].name`, the crate directory, `[features]` keys, and `[[bin]].name` use kebab-case.
- `[lib].name`, module files, module directories, and Rust imports use snake_case.
- A crate whose `[package].name` contains a hyphen SHOULD declare `[lib].name` explicitly
  (default: package name with every `-` replaced by `_`). A shorter lib name is allowed only
  when declared explicitly and used consistently by every consumer.
- Cargo dependency keys, `[workspace.dependencies]` keys, and `Cargo.lock` entries use the
  dependency package name. Use `package = "..."` when an alias is required.
- Every external crate referenced by `src/` MUST be declared in that crate's `[dependencies]`.
  Test-only crates belong in `[dev-dependencies]`; `build.rs` crates belong in
  `[build-dependencies]`.
- Never delete a dependency line, and never demote one from `[dependencies]` to
  `[dev-dependencies]`, while `src/` still imports it. Verify manifest cleanups with the
  command below before committing them.
- Regenerate and commit `Cargo.lock` in the same change as any dependency table edit.

Verification:

```bash
node ../sdkwork-specs/tools/check-rust-crate-naming-standard.mjs --root .
```
<!-- /SDKWORK-NAMING-STANDARD: v1 -->

## HTTP API Response Envelope

All L2+ SDKWork-owned custom HTTP contracts, including `app-api`, `backend-api`, and SDKWork-owned business `open-api`, `MUST` follow `API_SPEC.md` section 4.5, section 14, and section 15:

- **Default classification:** omitted `x-sdkwork-wire-protocol` means SDKWork-owned custom API (`sdkwork-v3`); only operation-level `x-sdkwork-wire-protocol: external` plus `x-sdkwork-external-protocol-id` identifies a third-party compatibility `open-api` operation.
- **Input:** typed request bodies, section 14.1 list/search/command input, `SdkWorkListQuery`, and `q` for free-text search.
- **Success output:** `SdkWorkApiResponse` with `{ "code": 0, "data": <payload>, "traceId": "<server-uuid>" }`.
- **Error output:** HTTP 4xx/5xx `application/problem+json` (`ProblemDetail`) with numeric `code` and `traceId`; SDKWork-owned errors may include `i18nKey` and `locale` presentation metadata.
- Success `code` is numeric `int32`; HTTP 2xx JSON bodies `MUST` use `0` only. REST semantics remain on HTTP status (`201`, `202`, etc.).
- Platform error codes are numeric non-zero values per section 15.3 (`40001`, `40101`, `40401`, …).
- Single resource: `data.item`
- Lists: `data.items` + `data.pageInfo` (`PageInfo.mode` is `offset` or `cursor`)
- Commands: `data.accepted` plus optional `resourceId` / `status`
- Async accept (`202`): `data.operationId`, `data.status`, optional `pollUrl`
- Operation patterns: retrieve/list/search/create/update/delete/command/async/bulk semantics follow `API_SPEC.md` section 15.4; create uses `201`, delete uses `204` with no JSON body, and `PUT`/`PATCH` use SDK action `update`.

Vendor compatibility `open-api` routes that mirror upstream tool or provider wire (for example OpenAI `/v1/*`, Anthropic/Claude `/anthropic/v1/*`, Google/Gemini `/google/v1beta/*`, Claude Code, or Codex) `MAY` opt out only when every exempt operation declares operation-level `x-sdkwork-wire-protocol: external` and `x-sdkwork-external-protocol-id` per `API_SPEC.md` section 4.5.2. SDKWork-owned business `open-api` operations `MUST NOT` opt out. Mixed OpenAPI documents are validated per operation; one external operation never exempts SDKWork-owned operations in the same document.

Errors `MUST` use HTTP 4xx/5xx with `application/problem+json` (`ProblemDetail`) including required numeric `code` and `traceId`. Optional `i18nKey` and `locale` are display metadata only. Business failures `MUST NOT` use HTTP 2xx with non-zero `code`, string wire codes, `success`, or human `message`.

Forbidden legacy envelopes and fields: `PlusApiResult`, `AppbaseApiResult`, `StoreApiResult`, `SdkWorkResponse`, per-domain `*ApiResult`, wire field `requestId`, bare domain DTOs at the HTTP root, and top-level `{ items, pageInfo, traceId }` without `data`.

Handlers `MUST` serialize success and map errors through `sdkwork-web-framework` response mapping. Generated HTTP SDKs (`--standard-profile sdkwork-v3`) unwrap `data` by default and expose typed numeric `ProblemDetail.code` / `traceId` and returned localization metadata on errors; use `.raw` when the full envelope is required.

Before completing API contract, SDK generation, or frontend service work, run:

```bash
node <sdkwork-specs>/tools/check-api-operation-patterns.mjs --workspace <workspace-root>
node <sdkwork-specs>/tools/check-api-response-envelope.mjs --workspace <workspace-root>
```

Authority: `sdkwork-specs/API_SPEC.md` section 4.5 and sections 14–16, `SDK_SPEC.md` section 4.2, `FRONTEND_SPEC.md`, `MIGRATION_SPEC.md` section 4.2.

## Human Review Rules

Request human review before breaking SDKWork standards, changing public naming, altering security/auth behavior, changing database migrations or production deployment config, deleting data/files, changing generated SDK ownership, or modifying release/deployment governance. Surface unresolved spec paths, app identity conflicts, component ownership conflicts, and API authority ambiguity instead of guessing.

<!-- SDKWORK-RUST-CODE-STANDARD: v1 -->
## Rust Code Standard

Authority: `../sdkwork-specs/RUST_CODE_SPEC.md` (v2, industry-best baseline); package/crate
naming and dependency declaration are normative in `../sdkwork-specs/NAMING_SPEC.md` section 3.1
and 3.2.

- Crates are responsibility-shaped: service, repository-sqlx, routes, service-host, native-host,
  worker, assembly, gateway. No generic `core`/`common`/`backend`/`runtime` suffixes.
- Errors are typed enums (`thiserror`) implementing `std::error::Error` with a `source` chain.
  `anyhow` only at binary/CLI/test boundaries, never in lib `[dependencies]`.
- No `unsafe` without a `// SAFETY:` comment; crates default to `unsafe_code = "forbid"`.
  No `unwrap`/`expect`/`panic!`/`todo!`/`dbg!` in library code reachable from public API.
- No lock guard held across `.await`; every external await has a timeout; spawned tasks are
  awaited/detached with a documented owner; retries are bounded, jittered, and idempotent.
- Public API is minimal, documented, `#[must_use]` where applicable, and semver-clean. Leaking
  framework types (`sqlx::Row`, axum extractors) through public signatures is forbidden.
- Workspace root declares `[workspace.package]` (edition, rust-version) and `[workspace.lints]`
  (RUST_CODE_SPEC.md section 13 baseline); every member inherits both with
  `edition.workspace = true` and `[lints] workspace = true`.

### Internal HTTP Calls To SDKWork Surfaces

- When a Rust HTTP client (generated open-api SDK or raw `reqwest`) must call an SDKWork surface, resolve through `sdkwork_utils_rust::service_base_url` registry-first in **both** `standalone` and `cloud`; never derive a static loopback from bind/listener state. A declared in-process port stays the first choice when the composition root provides one.
- A `standalone` profile MUST NOT short-circuit an HTTP-only generated SDK to `EmbeddedInProcess`: the gateway registers every surface and SDK alias before dependency assemblies build clients, and a healthy registry target (this instance or another replica) is selected.
- Multi-replica deployments advertise a reachable endpoint per replica (host published port, never host LAN IP with the container listener port), report success/failure, and use a spreading strategy (`round_robin` default for gateway bundles, `weighted_random` when weights matter) in the best priority tier. See `APP_SDK_INTEGRATION_SPEC.md` §5.2.3 and §5.4, `DISCOVERY_SPEC.md` §12.1.
- Verify `node ../sdkwork-specs/tools/check-http-registry-resolution.mjs --workspace ..` and `check-embedded-self-loop.mjs --workspace ..`.

Verification:

```bash
node ../sdkwork-specs/tools/check-rust-crate-naming-standard.mjs --root .
node ../sdkwork-specs/tools/check-rust-manifest-standard.mjs --root .
# when service/repository/route/gateway dependencies change:
node ../sdkwork-specs/tools/check-rust-backend-composition.mjs --root .
```
<!-- /SDKWORK-RUST-CODE-STANDARD: v1 -->

<!-- SDKWORK-TYPESCRIPT-CODE-STANDARD: v1 -->
## TypeScript Code Standard

Authority: `../sdkwork-specs/TYPESCRIPT_CODE_SPEC.md` (v2, industry-best baseline).

- `tsconfig` runs `strict: true` and the strict family; public APIs are typed and `any`-free.
  `import type` is required for type-only imports (`verbatimModuleSyntax`).
- Errors are typed at package/service boundaries; no empty catches, no swallowed promise
  rejections, no bare `throw new Error('...')` for business failures.
- Async: every promise is settled; external awaits have timeouts; `AbortSignal` accepted for
  cancellable work; bounded concurrency; no unbounded `Promise.all`.
- Public API is minimal, JSDoc-documented, `@deprecated` where applicable, and semver-clean.
- Discriminated unions model closed variant sets; no `as`/`@ts-ignore` bypasses without a guard.
- Node/build runners verify build-critical sources and self-heal from git (CODE_STYLE_SPEC §7);
  `pnpm clean` never deletes git-tracked build-critical files.

Verification:

```bash
pnpm typecheck && pnpm test && pnpm lint
node ../sdkwork-specs/tools/check-application-layering.mjs --root .
```
<!-- /SDKWORK-TYPESCRIPT-CODE-STANDARD: v1 -->

<!-- SDKWORK-DART-CODE-STANDARD: v1 -->
## Dart Code Standard

Authority: `../sdkwork-specs/DART_CODE_SPEC.md` (v1); Flutter root/UI rules follow
`../sdkwork-specs/FLUTTER_APP_MOBILE_ARCHITECTURE_SPEC.md` and `../sdkwork-specs/APP_FLUTTER_UI_SPEC.md`.

- Sound null safety; `lints`/`flutter_lints` baseline; `dart analyze` and `dart format` clean.
- `lib/<package>.dart` barrel exports only public API; no `src/` imports across packages.
- Errors are typed exceptions or results; no bare `Exception('...')`, swallowed catches, or
  unhandled futures (`unawaited` only with a documented reason).
- `build()` is pure (no IO/network/timers); `const` constructors where possible; stable list
  keys; controllers/subscriptions disposed.
- Null safety discipline: no `!` assertions or `as` casts in public API paths; sealed classes
  for closed variant sets.
- External awaits have timeouts; blocking work moves to `compute`/isolates; no UI-thread blocking.

Verification:

```bash
dart analyze && dart format --output=none --set-exit-if-changed
flutter test   # or: dart test for pure Dart packages
node ../sdkwork-specs/tools/check-application-layering.mjs --root .
```
<!-- /SDKWORK-DART-CODE-STANDARD: v1 -->

<!-- SDKWORK-FRONTEND-CODE-STANDARD: v1 -->
## Frontend Code Standard

Authority: `../sdkwork-specs/FRONTEND_CODE_SPEC.md` (v2); language rules follow
`../sdkwork-specs/TYPESCRIPT_CODE_SPEC.md` (React/TS) or `../sdkwork-specs/DART_CODE_SPEC.md` (Flutter).

- UI -> service -> injected SDK flow is preserved; components never construct SDK clients or
  assemble raw HTTP/auth headers.
- React: hooks rules clean (`react-hooks`), `useEffect` with full deps and cleanup, stable
  list keys, error boundaries at route/page level, derived state during render (not in effects).
- State: server state behind services/query layer; client state local or minimal typed store;
  no duplication of server state in client stores.
- Accessibility: accessible names, keyboard behavior, visible focus, color is never the only
  signal; error states announced.
- i18n for all user-facing copy in reusable/user-facing packages (I18N_SPEC §6.1).
- PC/H5 `outDir` uses `dist/{standalone,cloud}/{dev,test,staging,prod}`.

Verification:

```bash
pnpm typecheck && pnpm test && pnpm lint
node ../sdkwork-specs/tools/check-application-layering.mjs --root .
node ../sdkwork-specs/tools/check-browser-dist-layout.mjs --root .   # PC/H5 apps
```
<!-- /SDKWORK-FRONTEND-CODE-STANDARD: v1 -->

<!-- SDKWORK-PNPM-WORKSPACE-STANDARD: v1 -->
## pnpm Workspace Dependency And Package Import

Authority: `../sdkwork-specs/PNPM_WORKSPACE_DEPENDENCY_SPEC.md` (companion to
`../sdkwork-specs/DEPENDENCY_MANAGEMENT_SPEC.md`).

Sibling SDKWork repositories are consumed through a dual-track model that MUST stay consistent:

- **Local development** (`pnpm dev`, `pnpm build`): pnpm workspace protocol. Each sibling
  package is declared ONCE in this repository root `pnpm-workspace.yaml` `packages:` as a
  `../sdkwork-*` relative path, and consumed with `workspace:*` in `package.json`. Never use
  `file:`/`link:`/git-URL specifiers for SDKWork sibling packages in any environment.
- **CI / release packaging**: git-repository dependency checkout. Every sibling referenced by the
  local workspace MUST have a matching `dependencies[]` entry in `agent.workflow.json` so CI
  clones the sibling into the same `../sdkwork-*` relative layout (`GITHUB_WORKFLOW_SPEC.md`).
  `package.json` is never rewritten for CI.

Import rules for sibling SDKWork packages:

- Import by package name only: `import { X } from "@sdkwork/package-name"`. The specifier MUST
  equal the target package's `package.json` `name` exactly - no shortening, renaming, or alias.
- Forbidden: relative imports that cross a package boundary into another SDKWork repository or
  another workspace package's `src/` (for example `import ... from "../../sdkwork-appbase/.../src/..."`).
- Consume only the public `exports` surface of a package; never deep-import sibling `src/` internals.
- Every non-relative import in a workspace member MUST resolve to that member's own
  `dependencies`/`devDependencies`/`peerDependencies` (import closure).
- Vite aliases MUST NOT rename or redirect `@sdkwork/*` packages, MUST NOT be added to make a
  resolution error pass, and are allowed only for documented bootstrap/SDK-generation entrypoints.
- Fix a resolution failure by correcting the workspace declaration or the package `exports`,
  not by adding an alias.

Verification:

```bash
node ../sdkwork-specs/tools/verify-repo.mjs --root .
node ../sdkwork-specs/tools/check-workspace-member-protocol.mjs --root .
node ../sdkwork-specs/tools/check-dependency-list-completeness.mjs --root .
```
<!-- /SDKWORK-PNPM-WORKSPACE-STANDARD: v1 -->

<!-- SDKWORK-SDK-GENERATION-STANDARD: v1 -->
## Generated SDK Output Is Generator-Owned

Authority: `../sdkwork-specs/SDK_SPEC.md` and `../sdkwork-specs/SDK_WORKSPACE_GENERATION_SPEC.md`.

Everything generated under `sdks/` — `generated/server-openapi/` trees, generated language
workspaces, `dist/` build output, generated `sdkwork-sdk.json`, generated
`.sdkwork/sdkwork-generator-*` reports, and standardizer-synced OpenAPI snapshots — is produced by
the canonical SDK generator `../sdkwork-sdk-generator/bin/sdkgen.js` (`@sdkwork/sdk-generator`).

- Do not hand-edit generated SDK files, including type definitions, dist bundles, and generated
  package metadata. Manual edits are overwritten by the next generation run and break
  reproducibility and contract audits.
- When generated or compiled SDK output does not meet a contract or standard, fix the upstream
  source — authored API contract, route manifest, OpenAPI authority, derived `*.sdkgen.*` input,
  generator profile, or `custom/` runtime build scripts — then regenerate through the standard
  generation command. Do not patch generated output in place.
- Remove stale generated files by re-running the family generation command, which owns cleanup of
  disappeared routes and models; do not hand-prune generated trees.
- The only approved handwritten surfaces are `custom/` roots inside generated workspaces and
  authored `composed/` facades outside `generated/server-openapi`.

Verification:

```bash
node ../sdkwork-specs/tools/sync-agent-sdk-generation-standard.mjs --root . --check
```
<!-- /SDKWORK-SDK-GENERATION-STANDARD: v1 -->


## Deployment Standard (bin/)

Per `../sdkwork-specs/MODULE_BIN_SPEC.md`, this module ships the standardized
nine-entrypoint `bin/` family; all build/package/deploy/installer work `MUST`
go through them. See `bin/README.md` for the usage card and
`bin/lib/module.sh` for the delegation wiring (hooks not yet wired to a
canonical repository command fail fast with guidance).

- App types declared: see `SDKWORK_APP_TYPES` in `bin/lib/module.sh`;
  environments: `development`, `test`, `staging`, `demo`, `production`.
- Image reference: `registry.sdkwork.com/apps/<docker-name>:<version>`
  (`DOCKER_SPEC.md` §2.1; no `latest`, no env-suffixed tags).
- Authoritative specs: `MODULE_BIN_SPEC.md`, `DOCKER_SPEC.md`,
  `DEPLOYMENT_SPEC.md`, `OPERATIONS_SPEC.md`.
<!-- /SDKWORK-DEPLOYMENT-STANDARD: scaffolded -->

<!-- SDKWORK-DESTRUCTIVE-OPERATION-STANDARD: v1 -->
## Destructive Operation Safety

Authority: `../sdkwork-specs/DESTRUCTIVE_OPERATION_SPEC.md`.

Deletion must be explicit, enumerated, and reviewable. Deleting by pattern instead of by named
path is forbidden. Wildcards are for read-only commands only.

- `git rm -r`, `git rm` over a directory or pattern, and `git clean -f`/`-fd`/`-fdx` are
  FORBIDDEN. A recursive `git rm` stages many deletions in one index transaction; if the process
  is interrupted (SIGTERM, timeout, sandbox kill, crash) entries are already gone from disk while
  the index is only half-written, which is silent non-atomic mass data loss.
- Delete tracked files with `rm <exact/path>` on each named path, let `git status --short`
  record the `D` entries, then stage only the enumerated paths. Commit the deletion separately
  from functional changes.
- Shell and script deletion by wildcard is FORBIDDEN: `rm -rf`/`rm -r`/`rm -f` with
  `*`/`**`/`?`/`[...]`/brace expansion, `find ... -delete`, `find ... -exec rm`,
  `find ... | xargs rm`, `for f in *; do rm ...`, `del /S /Q`, `rd /S /Q`,
  `Remove-Item -Recurse -Force` on a glob, `shutil.rmtree`, `fs.rm(dir, { recursive: true })`,
  and `rimraf` over a glob.
- A deletion MUST NOT be combined in one shell invocation with a build, install, network, or
  publish step, and MUST NOT derive its targets from an unvalidated argument, environment
  variable, or configuration value.
- Permitted narrow deletion: `rm <exact/path>`; a short literal path list owned by the tool that
  declares it; the module's own generated artifacts through its owning tool
  (`pnpm clean`, `cargo clean`) per `CODE_STYLE_SPEC.md` §7; and
  `git restore --worktree --source=HEAD -- <exact paths>`.
- Required sequence before any deletion: enumerate exact paths; confirm every path resolves inside
  the active repository or module root; classify tracked/generated/cached/unknown; prefer `rm`
  plus tracked `git status`; delete in batches of 20 or fewer with a status check between
  batches; report the removed paths and the authorizing decision.
- Request explicit human confirmation before deleting any git-tracked path, any directory tree,
  any path resolving outside the active repository root, or more than 20 paths.
- Recovery after an accidental mass deletion: clear a stale `.git/index.lock`, write the path
  list to a file INSIDE the repository (never `/tmp` on Windows, where the Git Bash path space
  and the native tool path space disagree), and run a single
  `git restore --worktree --pathspec-from-file=<repo-relative-list>`. Never loop one
  version-control call per path; the same termination cause interrupts the loop part-way.

Verification (from the repository root):

```bash
node ../sdkwork-specs/tools/sync-agent-destructive-operation-standard.mjs --root . --check
```
<!-- /SDKWORK-DESTRUCTIVE-OPERATION-STANDARD: v1 -->

<!-- SDKWORK-ROLLBACK-RESTRICTION-STANDARD: v1 -->
## Rollback Restriction And Fix-Forward Discipline

Authority: `../sdkwork-specs/ROLLBACK_RESTRICTION_SPEC.md`.

Errors are fixed forward. Version-control history is never rewound to make an error disappear.

- A rollback is any operation that moves a ref, resets the index or the working tree to an earlier
  state, discards uncommitted or committed work, or rewrites published history. It is FORBIDDEN as
  the remedy for a defect — a build failure, a type error, a lint failure, a failing test, a merge
  conflict, a runtime regression, a bad refactor, or an unclear diff. Repair forward instead, by
  adding, editing, or restoring content through a new commit.
- FORBIDDEN by an agent or a human-issued command: `git reset --hard` in any form;
  `git reset --merge`/`--keep`; `git reset <ref>` that discards staged or working-tree content;
  `git checkout -f`, `git switch -f`, `git restore --source=<ref> --worktree .`;
  `git revert` as a reflex error remedy; `git stash drop`/`clear` and `git stash pop` over a
  conflict; `git branch -D` on a branch with unmerged work; `git update-ref -d` and direct
  `.git/refs/` edits; `git reflog expire`, `git gc --prune=now`, `git prune`;
  `git commit --amend` over a pushed commit; `git rebase`, `git rebase -i`, `git rebase --onto`;
  `git filter-branch`; `git push --force`, `git push --force-with-lease`, and
  `git push --delete`.
- A rollback is never inferred from context or tone. "Fix it", "it's broken", "this is a mess",
  "start over", "just revert it", and "退回" are not rollback instructions. If the intent is
  ambiguous, STOP and ask — including whether the instruction means to discard work or to restore
  lost work, because that distinction decides the permissible operation.
- Discarding work requires a separate, explicit, human-issued instruction that names the operation,
  the target ref, the discarded span, and the reason, and that acknowledges the loss. The
  authorization must be quoted in the commit message. A standing authorization is not accepted.
- Recovery is ADDITIVE: `git restore --worktree --source=<ref> -- <exact paths>`, or
  `git checkout <good-ref> --pathspec-from-file=<repo-relative-list>` with the list written inside
  the repository. The pathspec must be an explicit enumerated list — never a directory, glob, brace
  expansion, or the repository root — and a restore is never combined with a build, install,
  publish, or commit step in the same shell invocation.
- Before a bulk restore: commit any local modification as a checkpoint; create a backup branch AND a
  tag AND a patch file and verify they point at the pre-restore state; produce a written
  three-snapshot blob comparison (damaged revision vs its parent vs the candidate older snapshot)
  that separates REPLACED files from files the damaged revision legitimately AUTHORED; restore the
  relative complement, not the whole tree; and keep the files the damaged revision added.
- Never treat a local tracking ref as evidence about a remote. Confirm with
  `git ls-remote <remote> <branch>` and record the returned object id.
- After a restore, verify by content hash rather than by reading files, re-run the gates that cover
  the restored surface, and classify each remaining failure as caused-by-the-restore or
  pre-existing. A pre-existing claim must be proven by showing the same failure at the prior
  revision with `git show <ref>:<path>`, not reasoned about. Fix forward. Never un-restore.
- Never bypass a hook, signature, or gate with `--force`, `--no-verify`, or `--no-gpg-sign` to
  land a repair.

Verification (from the repository root):

```bash
node ../sdkwork-specs/tools/sync-agent-rollback-restriction-standard.mjs --root . --check
```
<!-- /SDKWORK-ROLLBACK-RESTRICTION-STANDARD: v1 -->

<!-- SDKWORK-MAIN-BRANCH-STANDARD: v1 -->
## Main-Branch Development

Authority: `../sdkwork-specs/REPOSITORY_BASELINE_SPEC.md` section 1.

Development happens on `main`. Everything authored in this repository is committed onto `main`.

- A working tree that receives authored content MUST have `main` checked out as its current branch
  for the whole time that work is in progress. Commit onto `main` directly; do not commit onto a
  branch a later merge is expected to bring in.
- A detached HEAD MUST NOT be used as a development venue. A commit created while HEAD is detached
  from every branch is reachable only through the reflog — absent from every branch history, from a
  fresh `git clone` of this repository, and from every other working tree — so the work it carries
  is one `git gc` away from being unrecoverable. Do not check out a bare commit, a tag, or an older
  ref in order to "get a clean starting point" and commit there.
- A side branch MUST NOT be used as a development venue either. There is no long-lived feature,
  release, maintenance, or personal branch, and this repository MUST NOT accumulate local commits
  that `main` cannot reach: making them findable would then depend on a merge that may never happen.
- A checkout off `main` is legitimate only while it stays read-only — a dependency or SDK pinned to
  an explicit commit, a release artifact checkout, or a bisect. No authored change is committed there.
- A working tree found detached, or on a branch other than `main`, with work in it is a STOP, not a
  cleanup. Do not move refs, do not rewrite history, and do not discard the commits. Report the
  branch, the commits, and the state, and let a human decide: moving commits onto `main` and
  discarding work are both governed by `../sdkwork-specs/DESTRUCTIVE_OPERATION_SPEC.md` and
  `../sdkwork-specs/ROLLBACK_RESTRICTION_SPEC.md`.

Verification (from the repository root):

```bash
node ../sdkwork-specs/tools/audit-repository-baseline.mjs --root . --only branch-main
node ../sdkwork-specs/tools/sync-agent-main-branch-standard.mjs --root . --check
```

The first fails when the current branch is anything other than `main`, and reports a detached HEAD
as `detached`. The second fails when this block is out of date.
<!-- /SDKWORK-MAIN-BRANCH-STANDARD: v1 -->

<!-- SDKWORK-TENANT-IDENTITY-STANDARD: v4 -->
## Tenant And Organization Login Scope Is Server-Resolved (API_SPEC §10.4, IAM_SPEC §5.1)

The caller's login scope, tenant, and organization are resolved by the server from the verified
credential. Two login scopes exist; every protected page and endpoint reachable under a scope
MUST behave correctly for it. An application MAY be organization-only by IAM login policy
(`requiredLoginScope`), enforced server-side rather than by a hard-coded client assumption:

| Login scope | Verified token claims | Resolved `organization_id` | Data rule |
| --- | --- | --- | --- |
| `TENANT` | `login_scope = "TENANT"`, organization absent or `0` | sentinel `0` (tenant-global bucket shared by every user of the tenant) | tenant-global rows (`organization_id = 0`) only; never every organization — except an explicitly declared cross-scope analytics read model (API_SPEC §10.4.1) |
| `ORGANIZATION` | `login_scope = "ORGANIZATION"`, positive `organization_id` bound to tenant/user membership | that organization id | only that organization's rows inside the verified tenant by default; tenant-global `0` rows only through an explicitly declared, allowlisted fallback (API_SPEC §10.4.2); never another organization |

- The verified `auth_token` decides whether this is a `TENANT` or an `ORGANIZATION` login; the
  matching `access_token` MUST carry the same `login_scope`, `organization_id`, `tenant_id`,
  subject, and session. Missing, unsupported, or contradictory claims fail `40103`. Never infer scope
  from the route, host, application mode, membership list, a request field, or a deployment default.
- Server: project the resolved scope once into
  `WebRequestContext.tenancy.organization_id` — `0` for a `TENANT` login and the positive claim
  id for an `ORGANIZATION` login. Every read, write, uniqueness check, join/CTE/subquery, aggregate,
  cache/idempotency/rate-limit key, queue partition, object-storage prefix, audit record, and
  database seed/initialization MUST bind both `tenant_id` and this organization scope. A
  NULL-optional predicate, a widening to all organizations, or an implicit fallback to a
  default organization or the tenant-global bucket is a defect. A target organization id in a
  path/body is a resource identifier
  authorized against the resolved scope, never an ambient selector; mismatches fail `40304`.
- A `TENANT` login is tenant-level isolation, not an unscoped admin credential. An operation
  contractually bound to one non-zero organization MUST reject a `TENANT` request with `40304`
  instead of degrading to tenant-level data or selecting an organization.
- The only exception to the tenant-level sentinel is a read-only analytics operation that the
  owning API contract explicitly declares as a cross-scope read model and registers in
  `API_SPEC.md` §10.4.1. For such an operation a `TENANT` login aggregates every organization
  row of its verified tenant while an `ORGANIZATION` login still binds only its own organization;
  the tenant predicate is always bound and no other operation inherits the exception. Any read or
  write not registered there follows the sentinel rule above.
- Tenant-global sharing and fallback: `organization_id = 0` is the tenant-global bucket shared by
  all users of the verified tenant, not a private scope for a `TENANT` login. An `ORGANIZATION`
  login MUST NOT include `0` rows (`IN (:organization_id, 0)`, `= :organization_id OR = 0`,
  or any equivalent predicate) unless the owning module/API contract explicitly declares the
  fallback in an allowlisted domain under `API_SPEC.md` §10.4.2: payment, storage, SMS, email,
  model pricing, base data, system role catalog. The system role catalog fallback covers only
  platform-defined system role definitions read through an organization-scoped binding; role
  bindings, grants, and assignments never fall back. Routing resources (account groups, upstream
  accounts, credentials, membership, quotas) are never fallback domains. Absence of a declaration
  means no fallback.
- Frontend: when the application login policy permits both scopes, the same page/service MUST work
  in both without sending its own tenant or organization as request context. A client MUST NOT
  decode a JWT to obtain scope, hard-code an organization id, pick the first membership, or append
  the caller's own id to make a request pass. An organization-only application relies on the
  server-enforced IAM login policy and MUST NOT emulate a tenant-level view.
  A server-projected `loginScope`/`organizationId` MAY drive display, copy, and cache namespacing
  only; it is not a credential. On `40304` under `TENANT`, render an honest organization-login-
  required/unavailable state — never silently fall back to tenant-level data, choose an
  organization, or render an empty list as success.
- A tenant/organization switch or a `40304` scope response MUST invalidate organization-derived
  caches and state and use only the newly issued token pair. The same rules apply to app-api,
  backend-api, and open-api credential records.
- The only permitted client-supplied tenant and organization ids are **target** ids of a
  `backend-admin` or platform-scoped administration operation (tenant/organization CRUD,
  cross-tenant membership, installation or application provisioning) verified server-side; a
  caller lacking the permission is rejected with `40301`/`40303`, never defaulted to a scope.
- When the client cannot resolve a tenant projection it MUST still send the request with its
  credential and let the server resolve or reject it. A client-side throw before dispatch is a
  defect.

Authority (load only the section the current task reaches):
`../sdkwork-specs/API_SPEC.md` §10.4-10.6 (including §10.4.1 and §10.4.2), `../sdkwork-specs/IAM_SPEC.md` §5.1,
`../sdkwork-specs/DATABASE_SPEC.md` §16, `../sdkwork-specs/FRONTEND_SPEC.md` §6.

Verification (from the repository root):

```bash
node ../sdkwork-specs/tools/check-api-operation-patterns.mjs --workspace .
node ../sdkwork-specs/tools/check-tenant-isolation-sql.mjs --root .
node ../sdkwork-specs/tools/sync-agent-tenant-identity-standard.mjs --root . --check
```

The first fails when a protected contract declares a current-tenant selector, the second when an
executable SQL predicate makes tenant/organization scope optional or nullable, and the third when
this block is out of date.
<!-- /SDKWORK-TENANT-IDENTITY-STANDARD: v4 -->

<!-- SDKWORK-OEM-DEPLOYMENT-STANDARD: v1 -->
## OEM Deployment And Release (Progressive Loading)

An OEM/white-label build selects exactly one binding from `etc/oem/oem.catalog.json` and
`etc/oem/<key>/oem.json` by its registrable domain. `--oem-domain <domain>` and
`SDKWORK_OEM_DOMAIN` are the only OEM selection inputs on every user-facing entrypoint
(authoring, development, build, registration, gates, and deployment). The binding key and the
recorded `SDKWORK_OEM` value are provenance, never selectors; there is no `--oem <key>` alias.
Load the following authority sections only when the current task touches OEM binding, domain
selection, release/packaging, access-token generation, developer credentials, or deployment.
Do not eagerly load them for unrelated work.

1. `../sdkwork-specs/OEM_DEPLOYMENT_SPEC.md` §2-§9 — catalog/binding, selection, lifecycle origins,
   surface anchors and set validation.
2. `../sdkwork-specs/OEM_SURFACE_CONFIG_SPEC.md` §2-§7 — explicit `--oem-domain`, domain-named
   surface-config sets, build context and artifact readback.
3. `../sdkwork-specs/OEM_NATIVE_IDENTITY_SPEC.md` §1, §2, §2.8 — the domain-derived native
   application id, the application and surface segment, and the module packaging projection.
4. `../sdkwork-specs/APP_ACCESS_TOKEN_SPEC.md` §2.1, §8 — OEM token matrix and runtime API refresh.
5. `../sdkwork-specs/IAM_APPLICATION_BOOTSTRAP_SPEC.md` §5.2 — domain-isolated local developer profile.
6. `../sdkwork-specs/PACKAGING_SPEC.md` §4.0, `../sdkwork-specs/RELEASE_SPEC.md` §4, and
   `../sdkwork-specs/GITHUB_WORKFLOW_SPEC.md` §4 — access-token env hook, artifact identity, and
   release preflight.
7. `../sdkwork-specs/SDKWORK_DEPLOY_SPEC.md` §16 — OEM deployment and remote access.
8. `../sdkwork-specs/OEM_BRANDING_SPEC.md` — only when installed/desktop brand identity is touched.

Rules (the linked specs remain authoritative):

- Every OEM-resolving entrypoint MUST accept `--oem-domain <domain>` or
  `SDKWORK_OEM_DOMAIN` and MUST NOT accept a binding key as a selection (no `--oem <key>`
  compatibility alias and no selection from a recorded `SDKWORK_OEM` value). Release, package,
  and public-token generation MUST pass the domain explicitly; the catalog default is never a
  release input.
- The installed native application id MUST be derived from the selected domain by
  `../sdkwork-specs/tools/oem-native-identity.mjs` (base plus application/surface segment:
  `com.sdkwork.<application>[.<surface>]` for the family, `<oem-base>.<application>[.<surface>]`
  for an OEM build, bare `<oem-base>` for the OEM primary product). Never hand-type an
  `applicationId`, `bundleName`, `CFBundleIdentifier`, Tauri `identifier`, electron-builder
  `appId`, Capacitor `appId`, or `agent.app.config.json` identifier; null identifiers are
  required for surfaces with no native identity (mini-program, browser-only, SDK). Check with
  `node ../sdkwork-specs/tools/audit-oem-native-identity.mjs --root . --strict`.
- For a client architecture build, materialize/verify the selected domain's build context:
  `node ../sdkwork-specs/tools/oem-build-context.mjs --root . --oem-domain <domain>`
  (add `--check` in a read-only gate). This writes the canonical carriers and the
  domain-named OEM env set `etc/oem/<key>/config/<domain>/<domain>.<surfaceId>.<profileId>.<env|json>`.
- For a server/container release, do not switch OEMs by rewriting tracked topology carriers. Use
  `oem-release-env.mjs --root . --oem-domain <domain>` to render binding-owned runtime env into
  isolated package inputs and run the binding gate with `--release-context`. The canonical
  container image is OEM-neutral; the domain-isolated install bundle carries and verifies the OEM
  identity.
- OEM-hosting container modules expose one idempotent release command:
  `bin/docker-release.sh --environment <env> --oem-domain <domain> [--version <v>] --yes`.
  The explicit domain selects one binding for preflight, image/package identity, backup, deploy,
  and health verification. Repeated execution for the same healthy identity reuses verified
  artifacts and is a no-op; mismatched source/OEM under an existing tag fails closed.
- OEM container pre-change backups contain Docker installer packages only, with no database dump
  or runtime volume archive, and retain the newest five verified packages.
- The OEM env file is the build input. It carries the selected binding's API base URL, application
  entry base URL, and public application token. Build, package, and deploy MUST use the file for
  the same domain; never build from the canonical default-brand env and rewrite its base URL or
  token after compilation. That pairs another brand's token with the customer IAM and fails with
  `40103 invalid or expired IAM access token`.
- Build and package wrappers MUST accept/forward `--oem-domain <domain>` (or export
  `SDKWORK_OEM_DOMAIN` to every child tool), including `sdkwork-app build`, browser/app builds,
  `bin/apps-build.sh`, `bin/apps-package.sh`, `bin/apps-pkg-installer.sh`, and
  `bin/docker-image.sh build`. A missing domain for an OEM-hosting module fails before output and
  names the OEM env path to use.
- The GitHub packaging entrypoint MUST pass the `oem_domain` input to the reusable
  `sdkwork-package.yml` workflow (falling back to the repository variable
  `SDKWORK_OEM_DOMAIN`). A reusable workflow run for a module with `etc/oem/oem.catalog.json`
  and no domain fails at the release-token preflight.
- Public application tokens are generated locally but require the OEM domain. A signed runtime
  token refresh MUST call the selected binding's `environments.<environment>.iamBaseUrl` at
  `appAccessTokens.create`; a missing local developer fails closed.
- Local developer profiles live only at `~/.sdkwork/iam-bootstrap/<domain>/<profile>.json`;
  issued credential bundles live only at
  `~/.sdkwork/oem/<domain>/<application-code>/credentials/<profile-id>.json`. Never read the
  flat/legacy profile or a sibling domain's credential.
- Packaging of every application architecture/OS runs `../sdkwork-specs/tools/release-access-token-hook.mjs`
  (or the reusable workflow's release-token preflight) before build, with anchor enforcement;
  a missing, stale, foreign or placeholder token env file blocks the run.
- Remote deployment for a selected OEM domain uses key-based non-interactive
  `ssh ubuntu@api.<brand.primaryDomain>` (production API role host; tier hosts use
  `api-<tier>.<brand.primaryDomain>`). Never deploy to another OEM's host, prompt for a password,
  or fall back when the key/developer is missing.
- Deployment entrypoints (`bin/apps-deploy.sh`, `bin/docker-deploy.sh`, and the bundle
  `deploy.sh`) MUST require `--oem-domain <domain>` for an OEM-hosting module, verify the built
  artifact/runtime document records that OEM key, binding digest, API origin, and application
  origin (and, for browser artifacts, that the dist embeds the selected OEM env token), and print
  the OEM env configuration paths they verified. A deployment without a domain or with an
  artifact from a sibling/default OEM fails before SSH or mutation.
- The server's default invite-free login (`login_required=false`) never substitutes for the
  domain-local developer credential.

Do not hand-edit this block; edit the owning sync tool or authority spec and rerun:
`node ../sdkwork-specs/tools/sync-agent-oem-standard.mjs --root . --apply`.
<!-- /SDKWORK-OEM-DEPLOYMENT-STANDARD: v1 -->

<!-- SDKWORK-SINGLE-WORKSPACE-SCHEMA-STANDARD: v1 -->
## Single Workspace Schema Contract

Authority: `../sdkwork-specs/DATABASE_SPEC.md` §3.3 and
`../sdkwork-specs/DATABASE_FRAMEWORK_SPEC.md` §4.1.1, §7.4.

One deployed SDKWork workspace has one authoritative PostgreSQL database and exactly one active
business schema, whose name equals the database name. All bundled modules in that workspace share
that one schema.

- Request code, repositories, services, handlers, and workers MUST consume the current schema
  directly. They MUST NOT probe `pg_attribute`, `information_schema`, `to_regclass`, migration
  history, or equivalent metadata to choose between old and new schema generations.
- Cross-schema compatibility branches, legacy/mirror schemas, and per-request schema fallback are
  forbidden. `public` is not an alternate application schema; production keeps
  `SDKWORK_DATABASE_SCHEMA_FALLBACK_PUBLIC=false`.
- Repository SQL that references a new column, table, index, constraint, function, or type MUST
  land with the reviewed forward migration, the matching baseline end state, and the materialized
  database contract in the same change.
- Existing deployments converge only through ordered forward migrations. Fresh installs use the
  committed baseline, which MUST express the same end state as the migration chain.
- A missing or stale schema object is a migration/deployment defect. Startup and readiness MUST
  fail closed before serving traffic; request paths MUST NOT turn it into per-request 500/503
  errors or silently skip the missing SQL.
- Repository and migration tests MUST provision their schema from committed baseline and
  migration assets. Ad hoc production-column patches inside tests are forbidden because they hide
  missing migrations.
- Cross-application data access MUST use the owner's HTTP, SDK, RPC, or event contract rather
  than reading another application's database or schema.

Verification (from the repository root):

```bash
node ../sdkwork-specs/tools/sync-agent-single-schema-standard.mjs --root . --check
```
<!-- /SDKWORK-SINGLE-WORKSPACE-SCHEMA-STANDARD: v1 -->

<!-- SDKWORK-APP-PERFORMANCE-STANDARD: v1 -->
## Application Architecture, Page-Load Performance, And Delivery Security

Every client/web application in this module is bound by the SDKWork page-load performance architecture and delivery security standard before any route, page, bundle, asset, SSR/edge, or client-renderer change. High-performance structure is the default at creation time: scaffold the route/service/SDK lazy boundaries, performance contract, and gates before implementing features.

- Authorities: `../sdkwork-specs/APP_PERFORMANCE_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/PERFORMANCE_SPEC.md` §4, `../sdkwork-specs/SECURITY_SPEC.md` §4, `../sdkwork-specs/FRONTEND_CODE_SPEC.md` §6, and the matching root architecture spec (`../sdkwork-specs/APP_PC_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/APP_H5_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/APP_PAD_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/APP_STATIC_WEB_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/FLUTTER_APP_MOBILE_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/MINI_PROGRAM_APP_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/UNIAPP_APP_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/UNIAPP_X_APP_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/ANDROID_APP_MOBILE_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/IOS_APP_MOBILE_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/HARMONY_APP_MOBILE_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/DESKTOP_APP_ARCHITECTURE_SPEC.md`, `../sdkwork-specs/UNITY_APP_ARCHITECTURE_SPEC.md`).
- **First screen must not download the application**: the initial graph is measured from the built HTML entry (entry script + module preloads + CSS + static import closure). Page-class budgets: `web-desktop` <= 400 KiB JS / 48 KiB CSS / 448 KiB total / 160 KiB largest chunk / 96 assets; `web-mobile` <= 260/40/300/150/64; `transactional` <= 120/10/130/32/32; `static-web` content readable without JS, JS <= 50 KiB, CSS <= 60 KiB, total <= 110 KiB. A home/landing/sign-in/payment first route MUST NOT fetch unrelated feature bundles, admin/console bundles, editors, charts, PDF/office engines, 3D/maps/media players, WASM runtimes, or generated SDKs of other routes.
- **Mandatory code splitting**: every PC/pad/H5/web route is a dynamic `import()`/lazy route boundary; entry and shell modules load only bootstrap, providers, shell layout, router, session/auth, i18n, and theme. Sign-in/registration/OAuth/QR pages are their own lazy boundary only for unauthenticated auth routes, separate from the authenticated shell and auth status/fallback component. Heavy libraries (charts, rich editors/Markdown/syntax highlighters, PDF/office, 3D, maps, media players, QR/barcode, WASM, admin SDKs, feature barrels) MUST load on demand at the point of use. Use narrow subpath/named imports; never `import * as` over large UI/icon barrel packages.
- **Route/service/SDK lazy boundary**: a data-backed route loads its page module, feature service module, and owning generated SDK clients together through a route-scoped lazy service registry/boundary with localized loading and accessible error-with-retry state. Generated SDK clients use memoized lazy getters scoped per session/auth composition (return `null` without importing when the app/backend base URL is unconfigured; release rejected promises for retry). Shells MUST NOT statically import all feature services, construct every admin service at boot, or issue a boot-time `Promise.all` over all generated SDK imports. Optional cross-domain aggregate ports (dashboards/overviews) load only when invoked and contain a lazy chunk failure as that section's limitation. Route/subroute or authorization-scope change resets the lazy boundary/registry so a previous route's service value is never reused.
- **Bundler and asset delivery**: explicit shared vendor chunks (react/router/i18n); lazy route chunks MUST NOT be swept into the entry vendor chunk; no broad `manualChunks` grouping of whole sibling repositories or all auth/admin/app feature directories into one catch-all chunk; preload helper isolated; build fails on static chunk cycles. Production output uses content-hashed assets, `.gz`/`.br` sidecars for payloads >= 1 KiB or declared equivalent edge compression, immutable `/assets/*` cache, revalidated HTML and `no-store`/no-cache runtime env, and no public source maps.
- **HTML boot, SSR, and rendering**: module entry with `crossorigin` + `fetchpriority="high"`, deferred non-critical bootstrap scripts, preload of `/runtime-env.json`, and a minimal loading fallback. SSR/SSG is bounded by timeout/concurrency with a static/CSR fallback; hydration is route/island-bounded. Cache P0 session/current-user/runtime/branding with invalidation on logout/tenant or organization switch/permission change. First-screen fetches are bounded, deduplicated/single-flight, cancellable (`AbortController`), with bounded jittered retries and `429`/`Retry-After` respect. Lists MUST follow `../sdkwork-specs/LIST_QUERY_SPEC.md`: no per-row query/SDK request fan-out or N+1, constant query/request count per page with batch hydration and owner-module list contracts; server pagination plus virtualisation beyond ~100 rows; no client-side slicing over fully downloaded arrays.
- **Images, media, fonts**: declare intrinsic dimensions/aspect ratio to prevent CLS; lazy-load below the fold; at most one `fetchpriority="high"` LCP image and never lazy-load the LCP image; use responsive modern formats and rendered-size thumbnails; system fonts or self-hosted WOFF2 subsets with `font-display: swap`; no oversized base64 payloads in HTML/entry chunks; icons tree-shaken per icon.
- **High concurrency and scale**: public pages and immutable artifacts are static-first, edge/CDN-cached so browser traffic does not scale origin application replicas. SSR/edge compute is bounded; request-storm amplification is prevented by single-flight refresh/session load, deduplicated mount fetches, bounded backoff/jitter, no unbounded polling. Claiming high-concurrency readiness requires load-test evidence (steady state, >= 3x peak headroom, p95 budgets) and cache-cold client load evidence on the declared device/network baseline.
- **Delivery security**: production edge emits CSP (`default-src 'self'`; `script-src 'self'` without `unsafe-inline`/`eval`; `object-src 'none'`; `base-uri 'self'`; bounded `connect-src`), HSTS, `X-Content-Type-Options: nosniff`, referrer/permissions policy. Only declared HTTPS third-party resources load (non-blocking, SRI + `crossorigin` where supported). Never ship secrets, session/auth/refresh tokens, private endpoints, or public source maps in artifacts; no `eval`/`new Function` in business code. Performance budgets never waive security controls.
- **Cross-architecture defaults** (`../sdkwork-specs/APP_PERFORMANCE_ARCHITECTURE_SPEC.md` §9): PC/pad/H5 use route lazy + route service/SDK lazy boundaries + named vendor chunks + static cycle guard (H5 also dynamic feature runtime loaders and dedicated framework-free `transactional` entries). Static web puts primary content in HTML with progressive JS only. Flutter uses deferred components/lazy routes, AOT, `--tree-shake-icons`, split debug info, lazy lists and sized images, and no blocking UI-isolate work. Mini programs/uni-app/uni-app x use platform subpackages (root package target <= 1.5 MiB under 2 MiB platform limit, non-startup capabilities in subpackages), lazy component loading, bounded setData, no full-subpackage preload, and per-target contracts. Native Android/iOS/Harmony enable release shrinking, lazy feature modules, virtualised lists, downsampled images, off-main-thread work, and startup/jank evidence. Desktop renderers follow browser budgets with host/local work off the main thread (cold start <= 3 s). Unity uses a minimal boot scene, Addressables/on-demand asset bundles per feature/scene, stripping, and startup/scene-load evidence. Browser and non-browser roots record first-screen/startup evidence in `specs/performance.spec.json`.
- **Project contract and gates**: every client application root (browser and non-browser) records `specs/performance.spec.json` (schema `../sdkwork-specs/schemas/sdkwork.performance.spec.schema.v1.json`) with architecture-matching entry `kind`, `pageClass`, budgets (non-browser: `firstInteractiveMsP75`/`routeTransitionMs`/`jankFrameRatioPercent`/`coldStartMsP75`/`rootPackageBytesMax`/`startupAssetBytesMax` as applicable), non-empty `lazyBoundaries`, `gateCommand`, and `evidence`, and wires the bundle/startup budget gate into build/verification/release. Scaffold these defaults before feature work. Before completion run:
  - `node ../sdkwork-specs/tools/check-app-performance-standard.mjs --root .`
  - `node ../sdkwork-specs/tools/audit-web-app-bundle-budget.mjs --dist <dist-dir> --html <entry.html> --class <page-class>` (add `--no-sidecars` only when the edge compresses dynamically).
- **AGENTS alignment gate**: this block is tool-owned; refresh with `node ../sdkwork-specs/tools/sync-agent-app-performance-standard.mjs --workspace <workspace-root> --recursive --apply` (or `--root <repo-root> --recursive --apply` for one repository) and verify with `--recursive --check`. Repository/app verification/release automation MUST include the `--check` gate so implementation automatically aligns with the current standard.
- Exceptions follow `../sdkwork-specs/GOVERNANCE_SPEC.md`; an exception never waives route/service/SDK splitting, forbidden-eager-import rules, delivery security headers, or first-screen limits without a dated removal milestone.
<!-- /SDKWORK-APP-PERFORMANCE-STANDARD: v1 -->

<!-- SDKWORK-LIST-QUERY-STANDARD: v1 -->
## List And Search Pagination

All L2+ list/search APIs and their backing services, repositories, projection/read models, generated SDKs, BFF adapters, and interactive frontend/desktop/mobile lists MUST follow `../sdkwork-specs/LIST_QUERY_SPEC.md` and `../sdkwork-specs/PAGINATION_SPEC.md`:

- **Row fan-out / N+1 is strictly forbidden:** serving or rendering a list of `N` rows MUST NOT issue `O(N)` queries, repository calls, external requests, or SDK calls. Never query detail, members, counts, status, usage, or any relation per row or per row-discovered id. Forbidden: backend `for row { repo.get_detail(row.id) }`, ORM lazy relation loads, per-row `COUNT(*)`/aggregate/external calls, BFF per-row module calls, frontend `Promise.all(rows.map(r => client.x.members.list(r.id)))`, and per-row `useEffect`/render fetches. Bounded-concurrency wrappers, semaphores, and cancellable legacy fallbacks do NOT make N+1 compliant.
- **Batch hydration is mandatory:** fetch the page once with store-level filtering/sorting/pagination (`PAGINATION_SPEC.md` §2/§5/§6), then hydrate related fields for the whole page with a constant number of set-based operations independent of row count (`JOIN`, batch `WHERE parent_id = ANY($ids)`, `GROUP BY`/CTE aggregate, or fixed batched lookups keyed by page ids). Preserve page order; a missing relation projects as `[]`/default, never as another per-row query. Nested collections in list items MUST be documented and bounded (`maxItems`), and counts MUST be precomputed in the owner projection.
- **High cohesion, low coupling, owner contract:** the owning independent module owns the list query, tenant/organization scope, authorization, batch hydration, aggregation, projection, and generated SDK DTO. List DTOs MUST expose every field the standard list view renders; if a field is missing, repair the owner module's API/backend/tests and regenerate its SDK — never orchestrate other modules' row-level endpoints from the page, use raw HTTP, mocks, or local business persistence. Row components receive hydrated rows and MUST NOT fetch their own detail/count/relation on mount/render.
- **Pagination and zero-debt wire contract:** standard `SdkWorkListQuery` or `page`/`page_size` or `cursor`/`page_size` per `API_SPEC.md` §14.1; default `page_size` 20, max 200 unless a documented exception exists; output `SdkWorkApiResponse.data.items` + `pageInfo` with `PageInfo.mode` per `API_SPEC.md` §16. No `pageSize`/`limit`/`page_no`/`pageNo`/`per_page`/`size` query aliases, no default `listAll*` on P0/P1 interactive paths, and no client `slice` pagination over full downloads.
- **High performance and concurrency:** query/statement/request count per list page MUST be `O(1)` with respect to row count (a documented constant `K`), never proportional to visible/total rows. Push filtering/sorting/aggregation to SQL or maintained indexes; batch all enrichment; bound nested payload by `page_size × documented bound`; use single-flight/dedupe, cancellation (`AbortSignal`), timeouts, and bounded concurrency only for fixed independent work — never an unbounded `Promise.all` or per-row fan-out. Meet `PERFORMANCE_SPEC.md` p95 budgets and index/plan evidence requirements.
- **Exceptions:** only an explicit single-row user action (detail drawer for one clicked row) or an explicit export/background batch job with progress, cancellation, rate limits, and idempotency may load child data row by row. A time-boxed legacy fallback for an old backend response MUST record owner, window, removal milestone, risk, and monitoring, must not be the default new-list path, and must be removed once the hydrated contract is released. Per-row hydration is NEVER an exception for a normal list page.

Before completing list/search API, repository, read-model, SDK list helper, or page work, run:

```bash
node ../sdkwork-specs/tools/check-pagination.mjs --workspace <workspace-root>
node ../sdkwork-specs/tools/sync-agent-list-query-standard.mjs --root . --check
```

Also add repository/service/UI regression tests proving the query or request count for a 1-row page and a many-row page is the same constant, that batch hydration returns every row's related data, and that opening the list never issues per-row detail/member/count requests.

Authority: `../sdkwork-specs/LIST_QUERY_SPEC.md`, `../sdkwork-specs/PAGINATION_SPEC.md`, `../sdkwork-specs/API_SPEC.md` §14.1/§16, `../sdkwork-specs/DATABASE_SPEC.md` §20.5, `../sdkwork-specs/WEB_BACKEND_SPEC.md` §12, `../sdkwork-specs/SDK_SPEC.md` §4.2/§6, `../sdkwork-specs/FRONTEND_SPEC.md`, `../sdkwork-specs/APP_SDK_INTEGRATION_SPEC.md` §9, `../sdkwork-specs/PERFORMANCE_SPEC.md`.
<!-- /SDKWORK-LIST-QUERY-STANDARD: v1 -->

<!-- SDKWORK-IAM-ACCOUNT-OPERATIONS-STANDARD: v1 -->
## Server-Side IAM Accounts And Password Reset

Authority: `../sdkwork-specs/IAM_ACCOUNT_OPERATIONS_SPEC.md` (also
`IAM_SPEC.md`, `SECURITY_SPEC.md`, `APP_ACCESS_TOKEN_SPEC.md`, and
`OPERATIONS_SPEC.md`).

Before registering `admin`, `developer`, `ops`, or any future account type,
resetting a password, or assigning account roles in a deployed backend:

- Use the server-only `iam-account` command supplied by the deployment bundle.
  It is owned by `sdkwork-iam/tools/account-operations/iam-account/`, has no listener,
  must not be exposed through HTTP/CGI/an agent tool, and reuses the deployed
  production configuration instead of a new database URL.
- `register` creates or idempotently resolves an account, expands declarative
  `--account-type` roles (`admin`, `developer`, `ops` built in, plus
  `manager`, `open_developer`, `finance`, `content_operator`, and
  `publisher`), applies any explicit `--role` additions, and verifies a real
  login. The retired `operator` type fails closed. Adding a future type is a
  catalog overlay, not a code branch or redeployment.
- Password reset is explicit:
  `sudo ./iam-account reset-password --actor <admin> --user <account-or-email>`.
  It uses the official IAM backend user update with Argon2 hashing and lockout
  clearing, then verifies the replacement password. Repeating `register` must
  never overwrite an existing password.
- Passwords and tokens must not enter argv, shell history, generated profiles,
  or output. Use a hidden interactive prompt, stdin, or a protected file
  descriptor/file whose mode is 0600.
- Never insert users, password hashes, credentials, memberships, or role
  bindings with raw SQL. Standalone and cloud backends both call their deployed
  IAM HTTP authority through a server-local/private endpoint.
- For the first missing administrator credential, use the shipped server-local
  deployment-account command (for the gateway,
  `sdkwork-api-cloud-gateway --account-set-password admin`) with its password
  supplied through a protected environment/file descriptor. Automatic
  super-admin password bootstrapping from normal service startup environment is
  forbidden outside explicit development IAM deployments.
- Verify the deployment environment/database evidence, active role resolution,
  tenant or organization scope, repeated-registration idempotency, and the
  resulting login/current-session roles before reporting success.

Verification (from the repository root):

```bash
node ../sdkwork-specs/tools/sync-agent-iam-account-operations-standard.mjs --root . --check
```
<!-- /SDKWORK-IAM-ACCOUNT-OPERATIONS-STANDARD: v1 -->

<!-- SDKWORK-OPEN-LIBS-STANDARD: v1 -->
## Open Platform Integration

Third-party open platform work: OAuth/OIDC and social login, mini programs, official accounts/open-platform authorization, payments, cloud, messaging, storage, open APIs, webhooks, and media — MUST follow `../sdkwork-specs/OPEN_LIBS_SPEC.md`.

- Provider protocol definitions, endpoints/metadata, signing, cryptography, token exchange, userinfo parsing, and webhook verification live in `sdkwork-open-libs`; this repository MUST NOT reimplement them or call provider endpoints directly.
- Load `OPEN_LIBS_SPEC.md` only when the task reaches a third-party integration boundary, then load only the consumed capability crate/facade rules. Do not add provider endpoints to this block or AGENTS.md.
- Before completing such work, run `node ../sdkwork-specs/tools/check-open-libs-standard.mjs --root .`. A migration gap requires an entry in `specs/open-libs-exceptions.json` with owner and expiry.

Authority: `../sdkwork-specs/OPEN_LIBS_SPEC.md`.
<!-- /SDKWORK-OPEN-LIBS-STANDARD: v1 -->
