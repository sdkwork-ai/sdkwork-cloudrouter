# REVIEW-20261218: Admin organization subscription aligned with the team plan catalog

- Status: implemented (local frontend verification passed; Rust compile/tests not run in this
  environment because no cargo toolchain is installed; PostgreSQL grant suite is `#[ignore]`
  and was not run).
- Scope: `sdkwork-cloudrouter` `/admin/iam/organizations` operator subscription grant, the
  owning `sdkwork-membership` grant API/implementation/SDK, and the shared Token Plan team
  plan-card layout.

## Problem

The operator "开通订阅套餐" dialog on `/admin/iam/organizations` loaded a flat sellable team
package list and asked for a separate operator-chosen calendar term (`day/month/year` +
length). That did not match the Token Plan team subscription design used by Cloud Router's
public team page and enterprise-admin: package groups (billing-cycle tabs), plan tiers,
per-seat price/points and a seat stepper. The backend also created a term that differed from
the package's own term, and gave the grant a different lifecycle (no grace) from a paid
purchase.

## Decision

1. **One package design and data source.** The admin dialog now loads the same membership
   catalog as the team page — `package_groups.list`, `packages.list`, `plans.list`
   (`audience=team`, `category=token`, active packages/groups) — and reuses the shared
   membership plan-pricing helpers (`buildTeamCycleOptions`, `groupTeamPlanPackages`,
   `selectTeamPlanPackage`, `resolveTeamSeatBounds`, `computeTeamSeatTotal`,
   `formatTeamCnyAmount`) from `@sdkwork/membership-pc-subscription/team`. It renders the same
   billing-cycle tabs (continuous monthly/quarterly/annual, single month), plan cards with
   per-seat price, original price/discount, per-seat membership points, seat stepper and
   total. Only the purchase action differs: there is no order or payment; each card calls the
   operator grant command.
2. **Backend grant uses the package term and lifecycle.** `teamSubscriptions.grant` no longer
   accepts `durationUnit` / `durationValue`; the owning membership service resolves the term
   from the selected package (the same fixed-day term and grace lifecycle as a paid team
   purchase) and grants an immediately active subscription with no order row. Extension
   (`extendExisting`) still continues the same subscription and same plan from its current
   expiry.
3. **OpenAPI, generated SDK and handler aligned.** The authored backend OpenAPI
   `AdminTeamSubscriptionGrantRequest` dropped the two term fields; the derived SDK OpenAPI
   files and `@sdkwork/membership-backend-sdk` were regenerated; the route handler and
   repository command/validation no longer carry a calendar term. The grant change log now
   records the package's `durationDays`, `recurrenceCycle` and `packageId` instead of the
   operator term.
4. **Dialog survives the row menu.** The organization row action now only requests the dialog;
   the IAM organizations page owns the dialog state at page level. This avoids losing the
   dialog state when the dropdown closes/unmounts its content, and the menu now closes
   normally.
5. **Layout consistency.** The shared `SdkworkTeamPlanCards` grid is four columns per row
   (`md:grid-cols-4`, `data-team-plan-grid`) so all plans show in one row even when there are
   fewer than four; the billing-cycle tabs and audience-tabs rows use `flex-nowrap` with
   horizontal overflow instead of wrapping. The same grid is used by the admin grant dialog,
   the Cloud Router public team page and enterprise-admin's subscription page.

## Regression check across the subscription flows

| System / flow | Owner and data source | Subscription action |
| --- | --- | --- |
| Cloud Router public Token Plan team page | `sdkwork-membership` team app API (`teamSubscription`, `teamSeats`, `packages`, `packageGroups`) + shared `@sdkwork/membership-pc-subscription` surface | order-owned membership checkout (`memberships.orders.create` + payment status) |
| enterprise-admin `订阅管理` / `席位管理` | same shared team surface + membership app API through `TeamSubscriptionPort`; organization fixed by the verified session | same order-owned checkout; seat operations through `teamSeats.*` |
| Cloud Router admin `/admin/iam/organizations` 开通订阅套餐 | membership admin catalog APIs: package groups + packages + plans (same catalog rows) | `teamSubscriptions.grant` — no payment, package term/lifecycle, idempotent operator grant |
| Membership backend | `iam_application_enterprise_order` is the separate IAM application-authorization model; the Token Plan subscription lives in `membership_subscription` and `membership_package*` tables | grant and paid purchase share `reserve_membership_purchase` + activation; only the order/payment rows differ |

The old IAM application-order `enterpriseOrders.subscribe`/`enterpriseApplications` wire remains
in the IAM module and in unrouted `admin-iam` components from the earlier console structure;
it is not used by any subscription/seats route, the admin grant dialog, or the shared team
surface. It is a follow-up cleanup in the owning IAM module, not part of this subscription
flow.

## Verification

| Command | Result |
| --- | --- |
| `node --import tsx --import ./scripts/css-stub-loader.mjs --test admin-organization-seat-grant.runtime.test.ts` | 4 pass |
| `vitest run admin-organization-seat-grant.dom.test.tsx --config vite.config.ts --configLoader native --pool vmThreads --mode standalone.test` | 3 pass |
| `node scripts/typecheck-owned-sources.mjs` | 18 diagnostics, all pre-existing outside this change (one in `admin-memberships/membershipsService.ts` plan pageInfo nullability, others in admin-product/site/upstream); no diagnostics in the new dialog, action, i18n or IAM wiring |
| `node scripts/materialize-membership-sdk-openapi.mjs --surface backend` | materialized 27 backend operations |
| `node sdks/sdkwork-membership-backend-sdk/bin/generate-sdk.mjs` | regenerated backend SDK |
| `node ../sdkwork-specs/tools/check-api-response-envelope.mjs --workspace .` (membership) | passed |
| `node ../sdkwork-specs/tools/check-api-operation-patterns.mjs --workspace .` (membership) | only pre-existing `visibleOnStorefront` query-name violations on plans/package_groups/packages; no grant findings |
| cargo test / cargo check | not run — no cargo/rustc in this environment |
| enterprise-admin subscription tests (service/i18n + UI) after shared grid change | 11 + 10 pass; PC cloud.development build PASS |

## Residual risks

- The membership grant PostgreSQL suite (`#[ignore]`) and Rust compile were not executed here;
  the implementation change is a straight removal of the operator term and reuses the paid
  term/lifecycle fields, but should be run in CI with a Rust toolchain and database.
- The admin dialog's catalog reads use the admin list APIs and may include packages not
  visible on the public storefront; the package's `status=active`, audience/category filters
  are applied on the admin API side.
