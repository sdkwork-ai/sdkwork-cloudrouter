# Developer Guide

Local setup, verification, debugging, admin module workflow, and code style summary for SDKWork Cloud Router contributors.

Specs: `../../sdkwork-specs/DOCUMENTATION_SPEC.md` section 2, `../../sdkwork-specs/CODE_STYLE_SPEC.md`, `../../sdkwork-specs/NAMING_SPEC.md`, `../../sdkwork-specs/FRONTEND_CODE_SPEC.md`, `../../sdkwork-specs/RUST_CODE_SPEC.md`.

## 1. Local Setup

### Prerequisites

- Node.js 22+ (LTS)
- pnpm 10.33.0 (`corepack enable && corepack prepare pnpm@10.33.0 --activate`)
- Git with `git-lfs` on `PATH` (`.gitattributes` keeps `data/skills/**` JSON behind LFS; without it a checkout keeps pointer files)
- Rust stable toolchain with `rustfmt` and `clippy`
- PostgreSQL 16 for the standalone product server; SQLite is reserved for the client-local `dev:desktop:sqlite` variant

#### Windows native toolchain

`pnpm dev` builds the Rust services through `scripts/dev/start-workspace.mjs`, which runs
`cargo build -p ...` **without `--target`**, so the host toolchain is the one that has to
link. `rust-toolchain.toml` pins `channel = "stable"`, and rustup resolves that against its
default host — `x86_64-pc-windows-msvc` on a standard Windows rustup install. A Windows
machine therefore needs the MSVC toolchain, not MinGW.

Two components must **both** be present: the MSVC toolset (`cl.exe`, `link.exe`, `lib\x64`)
and the Windows SDK (`Lib\<version>\um\x64`, `Lib\<version>\ucrt\x64`). rustc resolves them
as a single unit, so a machine with a complete MSVC toolset but no Windows SDK is reported as
`error: linker link.exe not found` — the SDK never gets mentioned. That message is therefore
ambiguous, and both halves have to be verified before concluding MSVC is missing.

**`LIB` must be set — rustc does not discover the SDK lib directories by itself.** Measured
2026-09-15 against toolset `14.44.35207` + Windows Kits `10.0.26100.0`, from an otherwise
clean environment with only `…\bin\Hostx64\x64` prepended to `PATH`: `link.exe` resolved to
the MSVC linker, and the build still failed with
`LINK : fatal error LNK1181: cannot open input file 'kernel32.lib'`. Adding `LIB` — the MSVC
`lib\x64` **together with** the SDK `ucrt\x64` and `um\x64` — was required to link. An
earlier revision of this guide claimed no `LIB`/`INCLUDE` setup was needed; that was wrong and
the audit note linked below already contradicted it.

Take the environment from `vcvars64.bat` instead of hand-listing directories, then persist it
at user scope so plain `pnpm.cmd dev` in a new terminal inherits it:

```powershell
# Inspect what the installed toolset actually exports:
cmd /c "`"$env:VSINSTALLDIR\VC\Auxiliary\Build\vcvars64.bat`" >nul 2>&1 && set" |
  Select-String '^(INCLUDE|LIB)='
```

A Build Tools install outside the default `C:\Program Files (x86)\Microsoft Visual Studio`
root (as on this machine, where the toolset lives in a `<drive>:\programs\vs-buildtools` directory and the SDK
in `D:\Windows Kits\10`) is invisible to `vswhere` and to any registry-based MSVC
auto-detection, so nothing derives these paths on its own — set them explicitly.
Environment variables only reach processes started **after** the change, so restart terminals
(and the IDE, and any long-running agent host) before re-running `pnpm dev`.

1. **MSVC toolset and Windows SDK.** Either add `Microsoft.VisualStudio.Workload.VCTools`
   ("Desktop development with C++") to an existing Visual Studio, or install the standalone
   Windows SDK, which is independent of the Visual Studio Installer:

   ```powershell
   # Keep the SDK off the system drive by pre-setting KitsRoot10 (the standalone installer
   # honours it and logs the resolved root as KITSROOT="D:\Windows Kits\10\"):
   New-ItemProperty 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows Kits\Installed Roots' `
     -Name KitsRoot10 -Value 'D:\Windows Kits\10' -PropertyType String -Force
   # https://go.microsoft.com/fwlink/?linkid=2327008 -> winsdksetup.exe
   & .\winsdksetup.exe /features OptionId.DesktopCPPx64 /quiet /norestart
   ```

   When driving the Visual Studio Installer from the command line, two switches bite:

   - `setup.exe ... modify` **rejects `--wait`** and exits with code `87`.
   - `--norestart` is accepted **only together with `--quiet` or `--passive`**; on its own it
     is rejected with code `87` as well. `--passive` shows a progress bar, `--quiet` is fully
     silent.

   A VS install that only carries the IDE/MSBuild/dotnet components has no `VC\` directory,
   and then every build script dies at the link step — surfacing as a burst of
   `could not compile <crate> (build script) due to 1 previous error` for `proc-macro2`,
   `serde`, `quote`, `getrandom`, `parking_lot_core`, `libm`, `num-traits` and friends. The
   shared `1 previous error` is the misleading part: the real message
   (`error: linker link.exe not found`) is printed once, further up the log.

2. **CMake and NASM** on `PATH`. `aws-lc-sys` — reached through
   `rustls <- aws-smithy-http-client <- aws-smithy-runtime <- aws-config <- sdkwork-drive-storage-s3`
   — compiles from source on `windows-msvc` and needs both; `aws-lc-rs` does not enable
   `aws-lc-sys/prebuilt-nasm`, so NASM is mandatory rather than optional.

3. **Keep Git Bash's coreutils `link` off `PATH`** when building from a Bash shell. `link` in
   `usr/bin` is the coreutils hard-link utility, and on a machine where rustc falls back to
   the bare name `link.exe` that shadowing produces `link: extra operand '...rcgu.o'` instead
   of a clear diagnostic. PowerShell/cmd sessions are unaffected.

   Bash needs more than a persisted `PATH`, because MSYS always puts its own `/usr/bin` ahead
   of every Windows entry — `command -v link.exe` returns `/usr/bin/link.exe` even after the
   MSVC directory is persisted at user scope. Prepend the toolset directory for that shell:

   ```bash
   export PATH="/d/programs/vs-buildtools/VC/Tools/MSVC/14.44.35207/bin/Hostx64/x64:$PATH"
   command -v link.exe   # expected: the Hostx64/x64 path, not /usr/bin/link.exe
   ```

A previously verified combination is recorded in
[`../../audit/CORS-HEADER-GATE-SDK-LOCALE-2026-09-11.md`](../../audit/CORS-HEADER-GATE-SDK-LOCALE-2026-09-11.md)
(MSVC toolset `14.44.35207` `bin\HostX64\x64` plus Windows Kits `10.0.26100`).

### Install and Start

```powershell
pnpm.cmd install
pnpm.cmd dev
```

`pnpm.cmd install` is optional on a fresh clone or right after a pull that moved
`pnpm-lock.yaml`: the root entrypoints invoke
`node scripts/lib/ensure-cloud-router-node-deps.mjs` before `pnpm exec sdkwork-app`,
and it completes the workspace install whenever `node_modules` is missing,
half-linked (an interrupted install leaves `node_modules/.pnpm` without `.bin`), or
older than the lockfile. Run `pnpm check:dev-bootstrap` if you add a new entrypoint
and want to confirm it bootstraps; that check sits in `pnpm check`.

`pnpm dev` starts the default topology profile `standalone.development`. The integrated Rust edge listens on `http://127.0.0.1:3900`; the portal Vite dev server runs on `http://127.0.0.1:3901`.

The first `pnpm dev` after a clone is dominated by a **blocking cold Rust build**
(`rust-prebuild`: `cargo build -p sdkwork-cloudrouter-installer -p sdkwork-api-cloudrouter-standalone-gateway`
into `target/dev-workspace`). `pnpm dev` cannot reach the two dev servers until that step
exits zero, so a machine without the Windows toolchain above fails before either port opens.

For SQLite development (no PostgreSQL required):

```powershell
pnpm.cmd dev:desktop:sqlite
```

### Database

```powershell
pnpm.cmd db:status        # show migration status
pnpm.cmd db:init          # initialize schema
pnpm.cmd db:migrate       # apply pending migrations
pnpm.cmd db:seed          # seed reference data
pnpm.cmd admin:reset:dev # reset admin account (dev mode)
```

### Environment

Copy `.env.example` to `.env` and configure:

- `VITE_CLOUDROUTER_*` for browser-visible SDK paths
- `SDKWORK_CLOUDROUTER_BROWSER_DEV_PROXY_*` for private dev-server proxy upstreams

Do not put `PORTAL_PUBLIC_*` or legacy `PORTAL_DEV_PROXY_*` in `.env.standalone.development`. See `specs/application-env-standard.md` for the full environment contract.

## 2. Repository Layout

```
apps/sdkwork-cloudrouter-pc/   React PC portal (Vite + React 19 + TypeScript)
crates/                       Rust crates (routes, gateway, services)
sdks/                         Generated TypeScript SDK families
packages/                     Governed shared TypeScript/React packages
services/                     Rust service binaries
specs/                        Local application/component contracts
tests/                        Python static hygiene guards and contract tests
docs/                         Architecture, guides, runbooks
deployments/                  Deployment descriptors and runbooks
scripts/                      Build, dev, release, and verification scripts
```

## 3. Verification

Run the narrowest relevant check first, then broader verification:

```powershell
# Frontend targeted checks
pnpm.cmd --dir apps/sdkwork-cloudrouter-pc typecheck
pnpm.cmd --dir apps/sdkwork-cloudrouter-pc lint
pnpm.cmd --dir apps/sdkwork-cloudrouter-pc test
pnpm.cmd --dir apps/sdkwork-cloudrouter-pc size

# Python static hygiene guards
python -B -m unittest tests.test_frontend_source_hygiene_standard
python -B -m unittest tests.test_frontend_xss_runtime_standard
python -B -m unittest tests.test_frontend_clipboard_standard
python -B -m unittest tests.test_frontend_contract_guardian

# Full product verification
pnpm.cmd verify
```

## 4. Debugging

### Frontend

- Vite dev server HMR is enabled by default; changes to `packages/*/src/**` hot-reload without a full page refresh.
- The portal routes all backend calls through `@sdkwork/cloudrouter-app-sdk` and `@sdkwork/cloudrouter-backend-sdk`. Inspect SDK request/response shapes in `sdks/cloudrouter-app-sdk/` and `sdks/cloudrouter-backend-sdk/`.
- The `PortalErrorBoundary` in `apps/sdkwork-cloudrouter-pc/packages/sdkwork-cloudroutes-pc-commons/src/PortalErrorBoundary.tsx` catches render errors. Check browser DevTools Console for the boundary payload.
- E2E debugging: `pnpm.cmd --dir apps/sdkwork-cloudrouter-pc exec playwright test --debug` opens Playwright Inspector.

### Identity Projection Headers

Clients must not send identity projection headers. The Web Framework surface classification rejects any request carrying `x-sdkwork-tenant-id`, `x-sdkwork-organization-id`, `x-sdkwork-user-id`, or the legacy `X-Tenant-Id` / `X-Organization-Id` / `X-Platform` / `X-User-Id` family with `40001` (`detail: "client must not send identity projection header x-sdkwork-tenant-id"`). Tenancy and identity come only from the dual-token credentials (`Authorization: Bearer <auth_token>` plus `Access-Token`) — see `../../sdkwork-specs/API_SPEC.md` §10.2 and `SECURITY_SPEC.md` §5.1.

If 40001 appears on all SDK calls, the client build resolves an old `@sdkwork/sdk-common` (registry ≤1.0.3) that emits these headers from the legacy `setTenantId`/`setPlatform` setters. Keep the root `package.json` `pnpm.overrides` entry `"@sdkwork/sdk-common": "workspace:*"` and re-run `pnpm install` after SDK regeneration so every package resolves the fixed workspace version (1.0.4 in `sdkwork-sdk-commons`). The portal SDK boundary (`sdkwork-cloudrouter-commons` `sdk-clients.ts`) additionally strips projection headers from request options on every surface; feature code must route through that boundary and never call `setTenantId`/`setOrganizationId`/`setUserId`/`setPlatform` on SDK clients.

### Rust

```powershell
pnpm.cmd format:rust:check         # format check
cargo clippy --all-targets -- -D warnings  # lint
pnpm.cmd test:rust:quick           # quick Rust test subset
```

Set `RUSTFLAGS="-D warnings"` in CI to enforce zero warnings.

## 5. Admin Module Workflow

Admin modules live under `apps/sdkwork-cloudrouter-pc/packages/sdkwork-cloudrouter-pc-admin-*/`. Each admin module follows the same structure:

- `src/index.tsx` — page component (list, form, detail)
- `src/*Service.ts` — service layer calling `@sdkwork/cloudrouter-backend-sdk`
- `specs/component.spec.json` — component contract and ownership metadata

### Adding a New Admin Module

1. Create `packages/sdkwork-cloudrouter-pc-admin-<feature>/` with `package.json`, `tsconfig.json`, `src/index.tsx`.
2. Register the package in the portal root `package.json` workspace dependencies.
3. Implement the service layer using `readRequiredApiItems`, `readRequiredRecord`, and `readRequiredString` from `@sdkwork/cloudroutes-pc-commons/runtime` to fail closed on contract drift.
4. Use `requiredSafePathSegment(id, '<featureId>')` for all SDK path ids.
5. Add the admin route to `packages/sdkwork-cloudrouter-pc-admin-shell/src/adminModuleRegistry.ts`.
6. Add the permission hint to `packages/sdkwork-cloudrouter-pc-admin-shell/src/admin-route-permission-hints.ts`.
7. Add a runtime test at the portal root (e.g., `admin-<feature>-runtime.test.ts`).

### Service Layer Contract

Services must:

- Call generated SDK operations (not raw fetch/axios).
- Use `ensurePlusApiSuccess` to validate SDK success status before reading items.
- Use `readRequiredApiItems` / `readRequiredRecord` to validate response shapes.
- Never use `.filter(isRecord)` or silent fallbacks that hide contract drift.
- Normalize all enum values with `throw new Error(...)` on unknown values.

## 6. Code Style Summary

### TypeScript/React

- Strict mode (`strict: true`, `noImplicitAny`, `strictNullChecks`, `noUncheckedIndexedAccess`).
- No `any` in production source. Use `unknown` + type guards.
- No `dangerouslySetInnerHTML`. Render content through React nodes.
- No `console.log/error/warn` in production source. Surface errors through UI state.
- Use `focus-visible:ring` (not `focus:ring`) for keyboard focus indicators.
- Icon-only buttons must carry `aria-label`.
- Overlay containers (`fixed inset-0`) must carry `role="dialog"` and `aria-modal="true"`.
- Media fields are `MediaResource` objects end-to-end. URL extraction belongs only at display/input boundaries.

### Rust

- `#![deny(warnings)]` enforced in CI.
- Use `sqlx::query!` with compile-time checked SQL.
- Modules follow `crates/sdkwork-cloudroutes-<capability>-<surface>/` naming.

### Naming

- Root scripts follow `<command>[:runtimeTarget][:database][:deploymentProfile][:tier]` grammar.
- No application-code prefixes (`cloudrouter:dev` is forbidden; use `dev`).
- Use `api`, not `apis`, for new root scripts.

## 7. Sourcemap Error Monitoring (Future Integration)

The portal production build is configured to emit sourcemaps for debugging, but there is currently no runtime error monitoring integration (e.g., Sentry, Glitchtip, or self-hosted collector). This section documents the planned integration path so future work can pick it up without re-discovery.

### Current State

- Vite production build emits sourcemaps for debugging.
- Runtime errors are caught by `PortalErrorBoundary` and surfaced through React error boundary UI state.
- No telemetry is sent to external services.

### Planned Integration

When error monitoring is added:

1. **Sourcemap upload**: Configure the build pipeline to upload sourcemaps to the chosen provider during `pnpm build`. Sourcemaps must not be served publicly to avoid exposing source code.
2. **Error boundary hook**: Extend `PortalErrorBoundary` to forward caught errors (with component stack and route context) to the monitoring provider. Respect user privacy: do not send request bodies, tokens, or PII.
3. **Release tagging**: Tag events with the release version from `docs/release/VERSION.md` so errors can be correlated to deployments.
4. **DSN configuration**: Add the provider DSN as a `PORTAL_PUBLIC_*` key on the release host (`.env.standalone.production`), mapped to browser `VITE_*` through `/runtime-env.js`.
5. **Consent**: If the deployment region requires it (e.g., GDPR), gate error reporting behind user consent.

### What Not to Do

- Do not add SDK error reporting to the generated SDK transport layer. Reporting belongs at the application boundary (`PortalErrorBoundary` and the top-level `App` component).
- Do not ship sourcemaps as publicly accessible static assets. Upload them to the provider and delete from the production bundle.
- Do not log secrets, auth headers, or user PII to the monitoring provider.

## 8. cc-switch Client Integration

[cc-switch](https://github.com/farion1231/cc-switch) is a cross-platform desktop manager (Tauri 2 + React + TypeScript + Rust) that switches Claude Code, Codex, Gemini CLI, OpenCode, and Hermes Agent between different provider configurations. Contributors run it locally to point these CLI agents at the dev Cloud Router gateway for end-to-end routing, billing, and provider-adapter testing, without editing `~/.claude` or `~/.codex` config files by hand.

### Why use it during development

The Rust edge is a drop-in host replacement for the official vendor base URLs: keep the official paths and change only the host. The legacy vendor-prefixed compatibility surfaces (`/anthropic`, `/google`) remain valid for existing configurations, including the `/anthropic` compatibility path used by DeepSeek and other Anthropic-compatible vendors.

| CLI agent | Official base URL | Gateway Base URL (dev) | Wire protocol |
| --- | --- | --- | --- |
| Claude Code | `https://api.anthropic.com` | `http://127.0.0.1:3900` | Anthropic Messages |
| Codex | `https://api.openai.com/v1` | `http://127.0.0.1:3900/v1` | OpenAI Chat / Responses |
| Gemini CLI | `https://generativelanguage.googleapis.com` | `http://127.0.0.1:3900` | Google Generative Language |

### Prerequisites

1. Local dev topology running: `pnpm.cmd dev` (edge on `http://127.0.0.1:3900`, portal on `http://127.0.0.1:3901`).
2. At least one provider credential, model, and channel configured in the admin console (`/admin`) so the gateway can dispatch requests.
3. A gateway API key created in the end-user console (`/console` → API Keys). Copy the key value; it is the `Bearer` token for all three surfaces.
4. cc-switch installed from the [latest release](https://github.com/farion1231/cc-switch/releases).

### Configure Cloud Router as a provider

In cc-switch, add a new provider under the tab for each CLI agent you want to test. Use the gateway API key from step 3 as the API key, and the Base URL from the table above.

| cc-switch agent tab | Base URL | API Key |
| --- | --- | --- |
| Claude Code | `http://127.0.0.1:3900` | Cloud Router gateway API key |
| Codex | `http://127.0.0.1:3900/v1` | Cloud Router gateway API key |
| Gemini CLI | `http://127.0.0.1:3900` | Cloud Router gateway API key |

Compatibility aliases also keep working for callers that already configured them:
Claude Code may use `http://127.0.0.1:3900/anthropic`; Gemini CLI may use
`http://127.0.0.1:3900/google`. DeepSeek (and other vendors whose official
Anthropic-compatible base URL already carries `/anthropic`) must continue to use
that path, for example `https://<deployed-domain>/anthropic/v1/messages`.

### Official-path OpenAPI projection

The aggregate
[`cloudrouter-open-api.openapi.json`](../../../apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json)
keeps the historical `/<vendor>/...` rows for the existing generated SDKs and
compatibility clients. For drop-in official tools, each vendor also has an
additive official-root OpenAPI view under
[`generated/openapi/official/`](../../../generated/openapi/official/):
the paths are the vendor's official root paths (for example
`/v1/videos/text2video` for Kling, `/v1/music_generation` for MiniMax), while
each operation records its legacy contract path in
`x-sdkwork-legacy-contract-path`. Protocol-compatible vendors (OpenAI-compatible,
OpenAI Responses, Anthropic Messages) also get the shared protocol operations
projected onto their declared `protocolBaseUrls.pathPrefix`; these carry
`x-sdkwork-path-projection: protocol:<name>`. Regenerate and check the views with:

```powershell
python -B -m tools.cloudrouter_official_vendor_openapi --root .
python -B -m tools.cloudrouter_official_vendor_openapi --root . --check
node --test scripts/dev/openapi-official-vendor-documents.test.mjs
```

Switch the active provider to the Cloud Router entry, then launch (or restart) the CLI agent from cc-switch so it picks up the new base URL and token.

### Verify the request hits Cloud Router

1. Send a prompt through the CLI agent (e.g. run `claude`, `codex`, or `gemini` and ask a question).
2. Confirm the model name is one configured in your Cloud Router model catalog; the gateway rejects unknown models.
3. Check the gateway request landed:
   - Portal: `/console/usage` shows the call record with tokens, latency, and the routed provider.
   - Edge logs: structured stdout logs include the route, model, and provider relay latency.
   - `curl http://127.0.0.1:3900/v1/models -H "Authorization: Bearer <key>"` lists models the gateway can serve.

### Notes and limits

- The three vendor-compatible surfaces share one API key and one gateway rate-limit budget; rotating the key in `/console` invalidates all cc-switch provider entries that use it.
- Prefer `127.0.0.1` over `localhost` in Base URLs; some CLI agents reject `localhost`.
- cc-switch writes the chosen base URL and token into the CLI agent's own config (`~/.claude`, `~/.codex`, Gemini CLI config). To return to the official upstream, switch the active provider back in cc-switch rather than hand-editing those files.
- For streaming, the standalone dev profile streams directly with no buffering proxy in front.
- The console's quick-import deep links follow the CC Switch `v1/import` contract (`birdcoder://v1/import` / `ccswitch://v1/import`). Birdcoder links additionally carry the gateway's OpenAI-compatible base URL as `modelsBaseUrl` (`&modelsBaseUrl={host}/v1`). At import time Birdcoder queries the Cloud Router extension `GET {modelsBaseUrl}/vendors` with the same API key; the endpoint returns the vendors the key can actually reach (scoped to its account group) with their models (`id` / `displayName` / `contextTokens` / `maxOutputTokens`), and Birdcoder writes them straight into the channel offerings — no vendor selection in the console, and the imported channel's models are selectable in Settings → Model Access right away. Links without `modelsBaseUrl` (or when the query fails) fall back to the legacy `vendor` parameters, then to a channel without offerings.
- DeepSeek Harness desktop (`dsh://`) does not accept the `v1/import` deep-link contract yet, so its quick-import entry is manual-only. The console first requires a model available to that API key, then writes it to the `llm-pi-ai.providers.cloudrouter.models` list and `agent-default-model` selection in `~/.dsh/settings.yaml`, alongside the `CLOUDROUTER_API_KEY` entry for `~/.dsh/.credentials.yaml`.

## 9. Related

- [Portal README](../../../apps/sdkwork-cloudrouter-pc/README.md)
- [Technical architecture](../../architecture/tech/TECH_ARCHITECTURE.md)
- [Standard alignment audit](../../standard-alignment-audit.md)
- [Runbooks](../../runbooks/README.md)
- [Contributing guide](../../../CONTRIBUTING.md)
