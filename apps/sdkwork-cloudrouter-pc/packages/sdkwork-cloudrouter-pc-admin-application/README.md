# CloudRouter Admin — Application Center

The App Center is the operator workspace for the platform's "app factory": it
unifies the IAM, Deploy, and App Store application systems, application
scaffolds, and the App Store's governance surfaces behind one information
architecture, plus the product download and auto-update catalog.

## Navigation

| Group | Route | Purpose |
| --- | --- | --- |
| Overview | `/admin/applications` | KPI snapshot, pending reviews, quick links, recent scaffolds |
| Applications | `/admin/applications/deploy` · `/admin/applications/app-store` | Unified application catalog, integration bindings (official account, mini program, payment) |
| App Store · Categories | `/admin/applications/categories` | Store taxonomy as a five-column cascade with per-level CRUD |
| App Store · Visibility | `/admin/applications/listings` | Listing storefront visibility with audit reason |
| App Store · Collections | `/admin/applications/collections` | Editorial collections and ordered listing sets |
| App Store · Publishers | `/admin/applications/publishers` | Publisher profiles and verification reviews |
| App Store · Featured | `/admin/applications/featured` | Featured-slot placement windows |
| App Store · Moderation | `/admin/applications/moderation` | Review queue, review detail/assignment, approve/reject/request-changes decisions |
| App Store · Appeals | `/admin/applications/appeals` | Moderation appeals with decision notes |
| Scaffolds · Library | `/admin/applications/scaffolds` | Scaffold list, create/edit/delete, versions, submit review |
| Scaffolds · Reviews | `/admin/applications/scaffold-reviews` | Pending-review queue with backend-admin decisions |
| Scaffolds · Categories | `/admin/applications/scaffold-categories` | Scaffold taxonomy as a five-column cascade with per-level CRUD |
| Operations · Analytics | `/admin/applications/analytics` | Exact totals: pending reviews, publishers, listings, collections, categories |
| Update & downloads | `/admin/applications/downloads` | Product download catalog, surfaces, platform/CPU installers, per-installer update feeds, version history |

## Category cascade

Both taxonomies render through the shared
`@sdkwork/cloudroutes-pc-commons` `CascadeCategoryManager`:

- five fixed columns (level 1 through level 5); selecting a node reveals its
  children in the next column;
- per-node actions live in one dropdown trigger (add child / edit / move /
  lifecycle / delete) so the category name keeps the row width;
- siblings can be reordered with the accessible up/down buttons or by dragging a
  node onto a sibling; the page reindexes the sibling group and persists gaps;
- a locate box jumps to a category by name/code and selects its ancestor path;
- the depth cap is enforced in the UI (column create hidden at level 5, forms
  reject a parent whose subtree would exceed five levels);
- the App Store backend has no hard-delete operation, so “delete” is the
  contract's soft-delete status transition;
- category forms start with zh-CN/en-US slots and can add optional storefront
  locales (for example ja-JP, ko-KR, fr-FR); saved locales are preserved and
  cannot be removed because the backend only upserts localizations;
- scaffold categories are maintained on the Deploy backend API
  (`/backend/v3/api/scaffold_categories`); the app-plane
  `/app/v3/api/scaffold_categories` list is a read-only fallback used when the
  Deploy backend URL is unavailable, and the panel disables every write action
  in that state.

## Data planes

- **Deploy app SDK** — author-side scaffolds, versions, categories and submission.
  Confirmed surface (route manifest
  `sdks/_route-manifests/app-api/sdkwork-routes-deploy-app-api.route-manifest.json`):
  `scaffolds.list|create|retrieve|update|delete|submit` on
  `/app/v3/api/scaffolds`, `scaffolds.versions.list|create` on
  `/app/v3/api/scaffolds/{scaffoldUuid}/versions`, and
  `scaffolds.categories.list` on `/app/v3/api/scaffold_categories`.
  `/app/v3/api/marketplace/scaffolds` is the browse/install surface
  (`marketplace.scaffolds.list|retrieve|install`) and creates a deploy
  application from a published scaffold.
- **Deploy account bindings** — `apps.resourceLinks.list|update|delete` on
  `/app/v3/api/apps/{appId}/resource_links` is the authority for the official
  account, mini program and payment accounts an environment acts as
  (`deploy_application_resource_link`). `deploy_app.metadata.integrations` is
  **not** a binding authority: the console writes only `linkedApplications`
  there (the IAM / App Store anchor) and reads the pre-migration `environments`
  document once as a seed, so an operator can migrate without a second writer.
  A `migratedEnvironments` ledger in the same key records which legacy
  environments have already been written to the authority, so clearing a
  binding does not resurrect it from the untouched document.
  A binding is only addressable on a fleet lifecycle environment
  (`development`, `test`, `staging`, `demo`, `production`); the drawer explains
  that limit for a custom Deploy environment key instead of sending a request
  the API rejects.
- **Official-account login authorization** — the official-account drawer edits
  `metadata.loginAuthorization` on the same `deploy_application_resource_link`
  row: whether the application exposes official-account login, the WeChat web
  scope (`base` = silent `snsapi_base`, `userinfo` = consent
  `snsapi_userinfo`), the existing-account association channel (`phone` or
  `email`), whether a provider-verified contact may link silently, whether an
  untrusted contact must be proven first, and whether an unmatched identity may
  auto-register. The policy is per application environment, because one official
  account may be bound by several applications with different login rules. IAM
  reads it from the binding when the H5 runtime app starts a login and enforces
  the tenant policy as the outer gate.
- **Channel probes and one-click integration test** — the official-account
  drawer offers `检测公众号` (IAM `resourceAccounts.verifications.create` via the
  dual-token backend API) alongside the existing mini-program login probe
  (`resourceAccounts.miniProgramLoginChecks.create`). The drawer also offers
  `一键测试`: it first exchanges the application for a short-lived application
  access credential through the standard app-api endpoint
  `POST /app/v3/api/iam/app_access_tokens` (`iam.appAccessTokens.create`,
  `APP_ACCESS_TOKEN_SPEC.md` §8), which supports both admin-created and
  user-owned applications, then uses the returned `authToken` + `accessToken`
  pair through isolated generated-SDK clients to run: complete local binding
  validation (app kind, provider/AppID agreement, activation, authorization,
  domain, official-account login policy), official-account probe, mini-program
  probe, and a payment check (registered payment application identity, confirmed
  active merchant bindings, environment/product agreement and
  `providerAccounts.test` connectivity for every bound provider account). The
  payment drawer exposes the same payment-only test as `一键测试支付`. The
  report shows per-step pass/fail/skipped verdicts and never includes raw token
  values.
- **App-kind matrix** — `services/application-integration-requirements.ts` maps
  every Deploy `appKind` (H5, PC, WeChat/Douyin mini program, Flutter, iOS,
  Android, HarmonyOS, desktop, API, legacy web) to the channel and payment
  accounts it can use, the channel auto-login depends on, and whether it opens
  the cashier. The drawer renders that matrix as a readiness checklist
  (`channel`, `payment`, `auto-login`, `cashier`); validation turns gaps into
  warnings (missing required account) and contradictions into errors (a WeChat
  account on a Douyin app, payment on an API service, a non-WeChat pay provider
  on a WeChat mini program, a non-lifecycle environment).
- **Deploy backend SDK** — scaffold approval/rejection/disable/feature and
  scaffold-category CRUD. Confirmed surface (route manifest
  `sdks/_route-manifests/backend-api/sdkwork-routes-deploy-backend-api.route-manifest.json`):
  `scaffolds.list|retrieve|update|delete` on
  `/backend/v3/api/scaffolds` and
  `scaffolds.categories.list|create|retrieve|update|delete` on
  `/backend/v3/api/scaffold_categories`. Base URL:
  `VITE_SDKWORK_DEPLOYMENTS_BACKEND_API_BASE_URL` (falls back to the shared
  backend base URL rules; configure it explicitly in deployments).
- **App Store backend SDK** — categories, listings visibility, collections,
  publishers, featured slots, moderation.
- **Deploy downloads backend SDK** — operator-authored product download catalogs:
  `downloads.downloadCatalog.list|retrieve|update|publish`,
  `downloads.downloadCard.update|delete`,
  `downloads.downloadItem.update|delete`, and
  `downloads.downloadUpdate.update` on `/backend/v3/api/downloads/...`.
  One catalog is a product, one card is a product surface (desktop, mobile,
  container, image, mini program, generic), and one item is a platform/CPU
  architecture installer. Every item owns at most one update configuration
  (provider, channel, support floor, interval, rollout, prerelease/downgrade).
- **Deploy app SDK release history** — the version-history tab reads the linked
  application's immutable `release.list` ledger. The download catalog itself has
  no historical revision endpoint: it exposes the current revision plus the
  linked application's release history, so the console never invents a
  tenant-local snapshot that another operator could not see.
- **Release publication** — an authenticated release job uses the selected OEM
  domain's IAM access token and the Deploy app-api
  `POST /app/v3/api/download_publications/{catalogKey}` to upsert the catalog,
  card, installers and update configurations, then publish the snapshot. The
  catalog data lands in the same Deploy download tables this page reads; the
  publisher needs the `app_publisher` role with `deploy.downloads.read/write`.
  Each OEM domain uses its own IAM login and API origin, never another OEM's
  token.
- **Payment / IAM backend SDKs** — integration account catalogs and
  environment-scoped bindings.

All services live under `src/services/`; pages never construct SDK clients.
Generated SDK payloads are normalized at the service boundary into typed view
models, and failures are classified (`unauthorized`, `forbidden`, `not-found`,
`conflict`, `validation`, `unavailable`) so each surface can show the right
empty/error/permission state.

## Permissions

- Module gate: `cloudrouter.admin.access` on every route.
- Action seam: `src/permissions/application-center-actions.ts` maps each action
  to a permission code.
  - Scaffold actions require the Deploy codes the Deploy route manifests
    enforce: scaffold authoring and review → `deploy.scaffolds.write`,
    scaffold taxonomy maintenance → `deploy.scaffoldCategories.write`
    (reads → `deploy.scaffolds.read` / `deploy.scaffoldCategories.read`).
  - App Store actions (moderation decide, publisher verify, collection/featured/
    visibility writes, store-category writes, integration writes) still fall
    back to the module gate because the IAM catalog defines no finer code.
- `isApplicationCenterActionAllowed` accepts the action's own code **or** the
  module gate. The application's declared `backend.accessTokenPermissionScope`
  carries only `cloudrouter.*` / `iam.*` / `community.*`, so a deploy-only gate
  would hide scaffold controls from operators the Deploy backend still
  authorizes. Wildcard grants (`*`, `deploy.*`) resolve through the shared IAM
  matcher.
- UI gating is defense in depth; the backend remains the authority.

## Configuration & operational notes

- Auto-login readiness validates the account a surface depends on (official
  account for H5/PC, mini program for `wx.login`). The tenant-wide URL-login and
  scan-login switches remain in the IAM OAuth admin surface. The same official
  account binding now also owns the application-level `loginAuthorization`
  policy (entry switch, `base`/`userinfo`, phone/email association,
  auto-registration); it is stored on the Deploy binding, not on the IAM
  resource account, so two applications binding one account can differ.
- The list-row readiness chips sample the first configured environment; the
  drawer evaluates the environment currently selected.
- `VITE_SDKWORK_DEPLOYMENTS_BACKEND_API_BASE_URL` is required for scaffold
  review and scaffold-category writes. Missing configuration surfaces an
  explicit "service unavailable — verify the Deploy backend URL" message.
- Collections can be created and their item set replaced, but the backend has no
  collection-item read endpoint, so the editor starts empty and warns that saving
  replaces the stored set.
- Analytics is a snapshot of exact backend totals, not a time series.
- Update & download management supports every Deploy installer platform
  (`windows`, `macos`, `linux`, `android`, `ios`, `harmonyos`, `docker`, `helm`,
  `generic`) and architecture (`x64`, `arm64`, `universal`). A mini-program
  surface deliberately uses the `generic` transport platform; the surface kind
  is what the UI and the public catalog presentation label.
- Installers can point at an external URL or at a Drive node reference. The
  structured item editor can upload an installer directly through the shared
  `site-download-installer` Drive slot; the upload writes `drive.spaceId`,
  `drive.nodeId`, the read-only share token, the file name and the size.
- Publishing is guarded: a catalog needs at least one surface and one installer,
  and every enabled installer needs a download URL or Drive node. The backend
  increments the catalog revision on publish; a save alone does not.
- The App Store menu is split into Store operations (categories, listings,
  collections, featured) and Trust & safety (publishers, moderation, appeals).
- The package test suite is run with `--maxWorkers=1` on constrained Windows
  hosts to avoid the OS file-handle limit (`EMFILE`).

## Verification

```sh
pnpm --dir apps/sdkwork-cloudrouter-pc exec tsc --noEmit -p tsconfig.typecheck.json
pnpm --dir apps/sdkwork-cloudrouter-pc --filter @sdkwork/cloudrouter-pc-admin-application test
pnpm --dir apps/sdkwork-cloudrouter-pc build
node ../sdkwork-specs/tools/check-i18n-standard.mjs --root .
node ../sdkwork-specs/tools/check-application-layering.mjs --root .
```
