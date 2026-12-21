# REVIEW-20261221 (continued): local dev database payment schema/seed sync

- Status: environment repaired (no source change).
- Scope: local PostgreSQL `sdkwork_ai_dev` / schema `sdkwork_ai_dev` used for
  manual verification of the payment center.

## Finding

`ops_schema_migration_history` showed the `payment` module at migration **0003**
while the repository ships up to **0017**. As a result the local dev database
was missing:

- `commerce_payment_checkout_scene_policy` (migration 0011) and
  `commerce_payment_domain_setting` (0004), `commerce_payment_admin_audit_log`
  (0010), `commerce_payment_cashier_token_setting` / `_secret` (0005/0006);
- the scene-policy seed rows, the `alipay` display method and the
  `recharge-alipay` / `recharge-wechat-pay` channels (development seeds);
- `commerce_payment_notify_domain` existed only from the old baseline, with no
  rows (notify domains and domain settings are admin-created, no seed).

This is environment drift, not a code defect: fresh installs use the committed
baseline (which already contains the same end state) and existing deployments
converge through the ordered migrations.

## Repair (canonical CLI, WSL)

```
cd /mnt/d/sdkwork-space/sdkwork-payment
SDKWORK_DATABASE_URL='postgres://sdkwork_ai_dev:<pwd>@127.0.0.1:5432/sdkwork_ai_dev' \
SDKWORK_DATABASE_SCHEMA='sdkwork_ai_dev' \
pnpm db:migrate      # -> applied 14 migration(s)
SDKWORK_DATABASE_URL=... SDKWORK_DATABASE_SCHEMA='sdkwork_ai_dev' \
pnpm db:seed:dev     # -> applied 8 seed script(s)
```

Migrations 0004–0017 are additive/constraint replacements (no data deletion;
only `DROP INDEX IF EXISTS` / `DROP TRIGGER|CONSTRAINT IF EXISTS` before the new
definition).

## Verification (read-only queries after repair)

| Fact | Before | After |
| --- | --- | --- |
| `payment` migrations applied | 3 (latest 0003) | 17 (latest 0017) |
| `commerce_payment_checkout_scene_policy` table | absent | present |
| `commerce_payment_domain_setting` table | absent | present |
| `commerce_payment_admin_audit_log` / cashier token setting tables | absent | present |
| scene policy rows | 0 | 27 (`checkout` 14, `membership` 7, `points_recharge` 6) |
| `alipay` display method | absent | active |
| channels for `wechat_pay` / `alipay` | only `recharge-wechat-pay` | `recharge-wechat-pay` (scene `api`) + `recharge-alipay` (scene `web`) |
| channel rows | 17 | 18 |
| `commerce_payment_notify_domain` rows | 0 | 0 (expected: admin-created, no seed) |

No source files were changed for this environment repair.
