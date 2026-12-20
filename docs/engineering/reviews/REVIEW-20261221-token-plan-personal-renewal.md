# REVIEW-20261221: Token Plan personal renewal and grace-period status

- Status: implemented; membership PC tests, typechecks and H5 alignment tests passed.
- Scope: personal token-plan lifecycle after the first purchase — renew (same plan
  rank), upgrade (higher rank), and the 7-day `grace_period` window the membership
  lifecycle sweep opens after `expires_at`.

## Findings

### 1. `grace_period` was collapsed to `free`, making renewal invalid server-side

`membership_status_label` mapped only `active` / `pending_activation` / `expired`;
every other stored row status became `"free"`. The lifecycle sweep stores
`grace_period`, so `map_membership(...).status` was `"free"` for a grace row.

- The purchase validation in `reserve_membership_purchase` checks
  `item.status == "grace_period" || !membership_expired(...)` — with the label
  collapsed to `free`, the first branch was unreachable and the second is false
  past `expires_at`, so `membership_active` was false and a `renew` during the
  grace window was rejected with "membership renew requires an active membership".
- `load_info` then overwrote any past-expiry status with `"expired"`, and
  `load_status.active` required `!membership_expired`, so both clients reported
  no active membership and the checkout flow inferred `purchase` (a new
  subscription) instead of `renew`.

### 2. The personal catalog disabled the current tier, so renewal was unreachable

Both the shared PC plan grid and the H5 plan grid disabled the card whose tier
matched the member's tier (`current_plan` / "当前计划") and the shared catalog page
also returned early when `memberSummary.membershipTierKey === membershipTierKey`.
`subscription-catalog-service.purchasePackage` does infer `renew` when the target
rank equals the current rank, but no UI path could select that rank:

- an active member could not renew their current plan at all;
- a rank-2 member could not upgrade to rank 3 either, because ranks 2 and 3 both
  map to the display tier key `peak`, so the rank-3 card was marked "current"
  and disabled;
- lower-ranked cards stayed clickable → inferred `renew` → the backend rejected
  "membership renew requires the same plan rank" (there is no downgrade path).

### 3. An expired membership kept its old rank as "current"

`fetchMemberSummary` and the H5 `MembershipScreen` built the member summary from
`planRank` without checking `active`, so an expired subscription still marked its
old rank as the current plan. Once the current card became selectable that would
have sent `renew` for an expired membership (which the backend rejects).

## Change

### `sdkwork-membership` (commit `8df448e`)

- `postgres.rs`:
  - `membership_status_label("grace_period") -> "grace_period"` (no longer `free`);
  - `load_info` keeps `grace_period` instead of masking it as `expired`;
  - `load_status.active` includes the grace renewal window
    (`item.status == "grace_period" || (... && !membership_expired)`).
  - unit test `grace_period_is_preserved_and_reports_active_for_renewal`.
- `subscription-catalog-mapper.ts`:
  - `mapPackagesToPlanCards` / `mapPackagesToTierColumns` now resolve the current
    plan by `memberSummary.planRank` when present: same rank → selectable "续费"
    (renew); higher rank → selectable (upgrade); lower rank → disabled
    "暂不支持降级"; the old tier-key comparison remains only as a fallback for a
    summary with no rank.
- `subscription-catalog-service.ts` `fetchMemberSummary`: only sets `planRank`
  when `status.active` is true (grace included; expired → no current plan).
- `subscription-catalog-host.ts`: `SdkworkSubscriptionMemberSummary` accepts
  optional `planRank` so hosts can keep ranks 2 and 3 distinct.
- `SubscriptionCatalogPage.tsx`: removed the tier-key early return that blocked
  the current plan card; the grid's own `disabled` (rank-aware) decides.
- new `tests/subscription.plan-rank-action.test.ts` (4 cases: current-rank
  renewal, rank 2 vs 3, downgrade disabled, expired summary).

### `sdkwork-cloudrouter` (commit `9f8895be7`)

- PC `useTokenPlanMemberSummary`: adds `planRank` (`summary.currentLevelValue`
  when `isMember`, else `null`).
- PC i18n `console/subscription-catalog.ts`: `renew_plan` / `downgrade_unavailable`
  (en-US + zh-CN).
- H5 `membershipDefinition.ts`: `MembershipPlanCard` / `MembershipTierColumn`
  gain `isDowngrade`; both mappers compute it from `memberSummary.planRank`.
- H5 `MembershipPlans.tsx` and `TierCompareTable.tsx`: the current plan button is
  enabled and labelled "续费"; lower ranks are disabled ("暂不支持降级"); only
  unavailable packages stay disabled.
- H5 `MembershipScreen.tsx`: the member summary only takes `profile.planRank`
  when `profile.active` (grace → active; expired → no current plan).
- H5 membership i18n: `cta.renew`, `cta.downgradeUnavailable` (en-US + zh-CN).

The checks still run in the order-first checkout: the plan cards only decide the
lifecycle action; the backend re-reads the live subscription and re-validates the
rank lock and seat quantity, and the existing Idempotency-Key / purchase-intent
mechanisms are unchanged.

## Verification

| Command | Result |
| --- | --- |
| `cargo test -p sdkwork-membership-repository-sqlx --lib grace_period_is_preserved_and_reports_active_for_renewal` | passed |
| `cargo check -p sdkwork-membership-repository-sqlx` | passed |
| `pnpm exec vitest run … tests/subscription.plan-rank-action.test.ts` (in sdkwork-membership) | 4 passed |
| `pnpm exec vitest run … apps/sdkwork-membership-pc/packages/sdkwork-membership-pc-subscription/tests` | 100 passed / 1 failed |
| `pnpm typecheck` (membership-pc-subscription) | passed |
| `node --test apps/sdkwork-cloudrouter-h5/tests/h5-membership-token-plan-alignment.test.mjs` | 17 passed |
| `node scripts/typecheck-owned-sources.mjs` (CloudRouter PC) | owned sources passed; 22 pre-existing external sibling diagnostics unchanged |
| `pnpm exec tsc --noEmit -p tsconfig.app.json` filtered to `cloudrouter-h5-membership` / `cloudrouter-h5-i18n` | no diagnostics in the edited packages |

The single failing membership test is pre-existing and unrelated:
`subscription.points-purchase-modal.test.tsx` renders the catalog page with an
`emptyCatalog` (`plans: []`), while the hero (and its "购买算力积分" button) is only
rendered when `catalog.plans.length > 0`. It was not caused by this change and
was left as-is.

## Remaining observations

- `auto-renew` is advertised in catalog copy ("连续包年，到期自动续费") but there is no
  automatic renewal scheduler/authorization; renewal is a manual, paid action.
- `membership-service.ts`'s `rechargeQuota` flow (subscription-period quota
  top-up) is exported but not referenced by any app surface; its synthetic
  `membership-quota-recharge` package id would not resolve in the order catalog
  and the page-level `SdkworkMembershipQuotaRechargePanel` is not mounted
  anywhere. This needs a separate product decision (the order side prices
  recharge from a real `ai_quota` catalog package and rejects client amounts).
