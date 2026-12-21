# REVIEW-20261221 (continued): payment configuration consistency probe + seed README correction

- Status: verified configuration data; documentation corrected.
- Scope: read-only consistency checks on the local dev database
  (`sdkwork_ai_dev`, after the migration/seed sync) and the payment seed README.

## Consistency probe (read-only, after migration/seed sync)

| Check | Result |
| --- | --- |
| payment methods without any channel | 0 |
| active channels whose method/account is inactive or missing | 0 |
| active channels whose `provider_code` differs from the bound account's `provider_code` | 0 |
| route rules carrying unsupported dimensions (`purchase_type` / `country_code` / `user_segment` / `risk_level`) | 0 |
| active route rules pointing at an inactive/missing channel | 0 |
| route rule rows | 0 (no seed ships route rules; operator-created) |
| scene policy rows | 27: `checkout` (alipay 5, stripe 4, wechat 5), `membership` (alipay 2, stripe 1, wechat 4), `points_recharge` (alipay 2, stripe 1, wechat 3) |
| scene policy `product_code` values not matching an existing `commerce_payment_method.method_key` | 0 |
| provider accounts | 9 active bootstrap accounts across `development` / `production` / `sandbox` environments |

Note: the scene-policy `payment_method` vocabulary is the provider family
(`wechat` / `alipay` / `stripe`) — the policy lookup strips the `_pay` suffix
from the provider code — so the 12 `wechat` rows are correct, not dangling
references.

## Documentation correction (`sdkwork-payment`)

`database/seeds/common/README.md` claimed that for the `production` / `standard`
profiles "Provider accounts remain inactive" and described activation as a
manual second step. The actual seed design is the opposite and is asserted by
`tests/static/placeholder.test.mjs`:

- `002_production_templates.sql` inserts the bootstrap provider accounts with
  `status = 'active'`;
- `006_upgrade_bootstrap_templates.sql` explicitly repairs bootstrap-marked
  provider accounts, methods and channels back to `active` ("the bootstrap
  provider accounts are active too, so the whole checkout path runs end to end
  with whatever credentials are configured").

The README now states the real behaviour: bootstrap methods, channels and
provider accounts are seeded active; they carry realistic production
identifiers but no usable credentials, so provider calls fail until the operator
replaces the database-backed credentials and validates with the dry-run account
test. To hide a method before credentials are ready, set its provider account
(or the provider inventory) to `inactive`. The activation paragraph now
describes deactivate → dry-run → activate as a status-only workflow.

No source/seed code was changed for this round (documentation only).
