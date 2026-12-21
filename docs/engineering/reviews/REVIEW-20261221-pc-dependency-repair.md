# REVIEW-20261221 (continued): PC regression restored after WSL-symlink corruption in appbase node_modules

- Status: environment repaired; PC regression green again. No source change.
- Scope: `sdkwork-appbase` / `sdkwork-payment` SDK `node_modules` (untracked
  install artifacts only).

## Symptoms

After concurrent work, the CloudRouter PC checks failed at module-load/typecheck
time:

- `cashier-checkout-driver.test.ts` and admin-payments tests:
  `ERR_MODULE_NOT_FOUND: Cannot find package '@sdkwork/utils'` imported from
  `sdkwork-appbase/sdks/sdkwork-base-data-backend-sdk/.../generated/...` and
  `sdkwork-payment/sdks/sdkwork-payment-app-sdk/.../generated/...`;
- then `Cannot find package 'lucide-react'` from
  `sdkwork-appbase/packages/pc-react/notification/sdkwork-notification-pc-react/src/NotificationBell.tsx`;
- `typecheck-owned-sources.mjs` reported 415 owned diagnostics such as
  `Property 'variant' does not exist on type ... ButtonProps` /
  `DrawerContent children` — UI type resolution cascades.

## Root cause

The affected `node_modules` entries were 0-byte files / nested empty directories
named like the package (e.g. `node_modules/lucide-react/lucide-react`,
`node_modules/@sdkwork/utils/utils`), not valid junctions. That is what a Linux
symlink created by pnpm running **inside WSL on `/mnt/d`** looks like to Windows
Node: Windows sees a 0-byte file instead of a directory link. The appbase root
`node_modules` had also been removed.

## Repair (no source changes)

1. `sdkwork-appbase`: Windows PowerShell `pnpm install --frozen-lockfile --ignore-scripts`
   (native Windows junctions) — restored `react`, `react-dom`, `lucide-react`
   and the rest of the workspace links.
2. Replaced the 0-byte `@sdkwork/utils` entries with Windows junctions to the
   real package `D:\sdkwork-space\sdkwork-utils\packages\sdkwork-utils-typescript`
   in:
   - `sdkwork-appbase/sdks/sdkwork-base-data-backend-sdk/sdkwork-base-data-backend-sdk-typescript/node_modules/@sdkwork/utils`
   - `sdkwork-payment/sdks/sdkwork-payment-app-sdk/sdkwork-payment-app-sdk-typescript/node_modules/@sdkwork/utils`
   - `sdkwork-payment/sdks/sdkwork-payment-backend-sdk/sdkwork-payment-backend-sdk-typescript/node_modules/@sdkwork/utils`
3. The corrupted notification-package `node_modules` was moved aside (out of
   the repo, to `D:\sdkwork-space\_backup_appbase_notification_node_modules_corrupt`)
   and recreated by the Windows install.
4. A `pnpm install` run in WSL was attempted first but only recreated Linux
   symlinks; the Windows run is the one that fixed it.

## Verification after repair

| Check | Result |
| --- | --- |
| PC `node --import tsx --test tests/cashier-checkout-driver.test.ts` | **12 passed** |
| PC admin-payments 4 test files | **21 passed** |
| CloudRouter PC `node scripts/typecheck-owned-sources.mjs` | **owned sources passed** (28 external sibling diagnostics reported separately) |
| `cargo test -p sdkwork-payment-providers --lib` | 136 passed |
| `cargo test -p sdkwork-payment-repository-sqlx --lib` | 126 passed |
| `cargo test -p sdkwork-payment-service --lib` | 12 passed |
| `cargo test -p sdkwork-payment-service --test payment_standard` | 10 passed |
| `cargo test -p sdkwork-routes-payment-backend-api --lib` | 50 passed |
| `cargo test -p sdkwork-routes-payment-app-api --lib` | 25 passed |

All repositories' tracked files are unchanged by this repair (`sdkwork-appbase`
and `sdkwork-payment` working trees clean).
