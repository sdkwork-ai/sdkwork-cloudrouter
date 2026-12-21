# REVIEW-20261221 (continued): Route-rule dimensions that channel selection ignores now fail closed

- Status: fixed and verified (payment backend admin + CloudRouter payment center UI).
- Scope: payment route-rule configuration (admin upsert) and the route-rule form.

## Finding

`UpsertRouteRuleBody` / `BackendRouteRulePayload` accept `purchaseType`, `countryCode`,
`userSegment` and `riskLevel`, and the admin UI (CloudRouter payment center → Route rules)
rendered inputs for all four. But `select_payment_channel_postgres` only matches
`currency_code`, `client_platform` (against the caller's `payment_scene`), the amount
range and the active window; its predicate requires

```
rr.purchase_type IS NULL AND rr.country_code IS NULL
AND rr.user_segment IS NULL AND rr.risk_level IS NULL
```

for a rule to be eligible. An operator could therefore save an "active" route rule with
any of those dimensions filled and it would **never** be selected — silent no-op
configuration with no warning. (`client_platform` is the one platform-ish dimension that
is evaluated, so it stays.)

## Change

### sdkwork-payment — backend admin

`crates/sdkwork-routes-payment-backend-api/src/backend_payment_admin_router.rs`:

- new `ensure_route_rule_dimensions_supported(purchase_type, country_code,
  user_segment, risk_level)` — rejects any non-blank value with
  `"<field> is not supported by payment channel routing yet; leave it empty"`;
- `upsert_route_rule_inner` calls it on both create and update before building the
  payload, so the operator gets a 400 validation response instead of a saved-but-dead
  rule;
- unit test `unsupported_route_rule_dimensions_fail_closed` (blank/whitespace/None
  accepted; each of the four fields rejected).

### sdkwork-cloudrouter — payment center UI

`apps/sdkwork-cloudrouter-pc/packages/sdkwork-cloudrouter-pc-admin-payments/src/forms/PaymentMaintenanceDialogs.tsx`:

- removed `purchaseType`, `countryCode`, `userSegment`, `riskLevel` from
  `RouteRuleFormValues`, `emptyRouteRuleFormValues`, `routeRuleFormValuesFromRecord`;
- removed the four inputs from `RouteRuleFormDialog`;
- `buildRouteRuleCreateCommand` / `buildRouteRuleUpdateCommand` no longer send the four
  fields (editing a legacy rule that had them clears them on save).
- List columns and search fields for the stored values are left as-is so legacy rows
  remain visible.

## Verification

- `node scripts/typecheck-owned-sources.mjs` (CloudRouter PC, from
  `apps/sdkwork-cloudrouter-pc`): owned sources passed; only pre-existing external
  sibling diagnostics reported (sdkwork-order=18).
- `cargo test -p sdkwork-routes-payment-backend-api --lib` (WSL): **50 passed**, including
  `unsupported_route_rule_dimensions_fail_closed`. The first attempt hit a corrupted
  `aws-lc-sys` build artifact from an interrupted compile (`ar: ... Input/output error`);
  `cargo clean -p aws-lc-sys` then rerun.

## Still open

- `payment_scene` on order routes is a product name while channel `scene_code` /
  route-rule `client_platform` expect `web` / `app` / `mini_program` / `api`; the
  selector's platform match still never fires for order-route checkouts.
- `balance` is accepted by order routes but has no payment method/channel or provider
  implementation.
- Local `sdkwork_ai_dev` migration/seed gap.
- The production/standard seed intentionally keeps the sandbox template active (asserted
  by `tests/static/placeholder.test.mjs`; the sandbox adapter is local-only and the
  unsigned sandbox webhook is disabled outside dev/test). Operators who consider the
  visible `sandbox_test` method in production unacceptable should remove it from the
  production seed profile.
