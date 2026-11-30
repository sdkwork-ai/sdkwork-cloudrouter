# App Factory Commercial Blockers

This file records the work that cannot be completed inside the Deploy module
alone, the contract each item needs, and the verification that will close it.
It is the hand-off surface for the remaining commercial gaps; the readiness
matrix is [TECH-app-factory-readiness.md](./TECH-app-factory-readiness.md).

## 1. Paid template installation (read-only order verification)

**Implemented.** `apps.marketplaceTemplates.install` requires the settled
`orderId` for a `PAID` listing and verifies it read-only against
`commerce_order` / `commerce_order_item`:

- same tenant and buyer (`owner_user_id`);
- `payment_status` paid/success/succeeded;
- `subject = app_template`;
- order item's template UUID equals the listing.

The order id is also the app-create idempotency key, so one purchase creates one
application. The order fulfillment remains the only writer of the paid install
count.

**Remaining:** a refund/chargeback stops **app-token issuance** (`PgDeployApplicationLookup`
checks the recorded order and returns no application when payment is
refunded/reversed). `cloudrouterctl revoke-refunded-apps` archives manually, and
`sdkwork-deploy-refund-revocation-worker` performs the same sweep on an
interval. The worker is wired into the compose stack and the Kubernetes
manifest; only a real deployment execution remains unverified.

## 2. Version-pinned Git template source

**State.** Version creation now captures the source app's Git declaration
(provider, url, effective ref, sub path, clone mode, credential reference) into
the version's `metadata.git`; install prefers that snapshot and falls back to
the current source for versions created before the capture.

**Remaining contract.** Backfill `metadata.git` for versions created before
the capture if any of them must be reproducible.

**Verification:** publish a template, change the source app's Git ref, install
the published version, and assert the installed app uses the published ref.

## 3. IAM runtime consumption of Deploy resource links

**State — payment-scoped OAuth implemented (2026-11-30).** The signed-in WeChat
cashier used to resolve the tenant/application's first active
`iam_oauth_integration`, never the account the App Center bound. A tenant with
more than one official account could therefore issue the payer an `openid`
belonging to a different AppID than the bound account, and WeChat Pay JSAPI
rejected the prepay request.

Implemented in `sdkwork-iam`:

- `load_oauth_integration_exchange_context_for_runtime_app` reads
  `deploy_application_resource_link` for the runtime anchor (`deploy_app.id`) and
  the session environment (`prod → production`, `test`, `dev → development`),
  then loads that resource account's **own** OAuth client, so two official
  accounts sharing one integration cannot be mixed up.
- The payment OAuth start pins both the runtime app and the Deploy environment in
  HttpOnly cookies, and the unauthenticated callback restores both before
  exchanging the code.
- A binding that exists but cannot be used fails closed
  (`iam_wechat_payment_oauth_lookup_failed`) instead of silently using another
  account. When the Deploy schema is not reachable from the IAM database, or the
  app has no binding, the IAM-owned integration remains the documented fallback.
- The App Center promotes `wechat-app-id-mismatch` to an **error** on H5 and mini
  program surfaces, so a WeChat Pay account whose `metadata.appId` differs from
  the bound channel AppID cannot be saved.

**State (2026-11-30).** Full WeChat OAuth **login** also resolves the Deploy
binding through `..._for_runtime_app` (it carries the session environment), so
the openid used for login matches the app's bound official account. A signed-in
browser authorizing an openid linked to another IAM user now receives
`409 iam_oauth_account_link_conflict` instead of being switched; an unlinked
openid authorized by a signed-in user is bound to that user.

**Remaining contract.** The anonymous cashier capability token carries no deploy
application id. Its OAuth now uses the tenant's single active WeChat Pay
account's `metadata.appId` (pinned in `WECHAT_APP_COOKIE`) so the openid matches
the merchant AppID even with several official accounts; with two or more active
WeChat Pay accounts it still falls back to the tenant-wide binding until the
token or payment-account routing is app/environment-scoped.

**Verification:** `cargo test -p sdkwork-iam-web-adapter --lib`,
`cargo test -p sdkwork-routes-iam-app-api --lib`, and the App Center suite
(`pnpm --dir apps/sdkwork-cloudrouter-pc/packages/sdkwork-cloudrouter-pc-admin-application test`).
A real WeChat H5 cashier run on an app whose official-account resource link is
Deploy-owned still requires a reachable WeChat deployment account.

## 4. Real end-to-end publish/deploy

**State.** Unit/contract suites are green, but no target environment has run
create → source → release → deployment for H5, Flutter and Android end to end.

**Required input.** A reachable target environment (or an isolated compose
stack) with Drive, build runner, artifact storage and a DNS/TLS target.

**Verification:** create an app per kind, publish, deploy, probe the health
endpoint, and record the image/release ids.

## 5. Legacy dual-anchor cleanup

**State.** The installer resolves the decimal anchor first and relinks a legacy
uuid only when it is the single installation. Databases that already contain
both a decimal and a uuid installation for the same app are not cleaned.

**Read-only audit available.** `cloudrouterctl audit-identities` prints
`legacyLinks` (uuid anchor, no decimal duplicate yet), `duplicateLinks` (both
anchors exist) and `orphanLinks` (uuid **or** decimal anchor resolves to no
deploy app).

**Safe reconciliation available.** `cloudrouterctl reconcile-identities`
defaults to a dry-run of the unambiguous `legacyLinks`; `--apply` calls the
same guarded IAM relink as `ensure_iam_installation`.

**Duplicate cleanup available.** `cloudrouterctl cleanup-identity-duplicates`
defaults to a dry-run of `duplicateLinks`; `--apply` sets the **legacy uuid
installation** to `status = 'disabled'` and leaves the canonical decimal
installation enabled. It never deletes a row, so the OAuth client and audit
history remain available for review. Both the relink and the duplicate
cleanup were exercised against the local canonical IAM database: relink moved
the legacy anchor to the decimal id, and cleanup left the canonical row
`enabled` while the duplicate became `disabled`.

**Required contract.** An operator-run audit that enumerates the duplicate
pairs and a reviewed cleanup (disable/remove the uuid orphan) with an audit
trail. This needs a database review and a maintenance window policy.

## 6. Multi-language build runners, mobile signing and store delivery

**State.** The app model supports every kind/OS/language, but real builds for
Flutter/iOS/Android/HarmonyOS and store delivery need runner images,
signing identities and store credentials.

**Required input.** CI runner images per toolchain, signing key custody, and
store credentials. Those are deployment secrets, not source code.

## Human-review gate

Items 1 and 5 change database schema or delete identity rows; repository
policy requires human review before those migrations/deletions. Items 3 and 6
cross repository and deployment-security boundaries. Until reviewed, the
code deliberately refuses the affected paths instead of guessing.
