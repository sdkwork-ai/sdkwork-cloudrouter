# REVIEW-20261221 (continued): Payment center provider switch was not enforced

- Status: fixed and verified (payment repository); read-only PostgreSQL probe
  against `sdkwork_ai_dev` after the fix.
- Finding: the payment center's **Payment Providers** tab edits
  `commerce_payment_provider` (display name, sort order, status), and its copy
  says "Disabled providers stop receiving new payments". The DDL comment for the
  table says it is "read by the admin payment center and by payment routing".
  In practice the payment repository never read that table:
  `select_payment_channel_postgres` filtered only on method / channel /
  provider-account rows, and `list_payment_methods` did the same. So disabling a
  provider (`status` `inactive`/`disabled`) had **no effect** on checkout:
  channels of that provider stayed eligible and its methods stayed listed.

## Change (sdkwork-payment)

- `crates/sdkwork-payment-repository-sqlx/src/payment_channel.rs`
  `select_payment_channel_postgres`: a channel is eligible only when the
  effective provider-inventory row (organization scope first, then the platform
  `'0'` row, same precedence as the rest of the catalog) has `status = 'active'`.
  No inventory row at all keeps the previous behaviour (custom/older deployments
  are not broken).
- `crates/sdkwork-payment-repository-sqlx/src/payment_method.rs`
  `PROVIDER_ELIGIBILITY_FILTER_POSTGRES`: the method listing applies the same
  effective-inventory check, so the cashier no longer offers methods of a
  disabled provider (it would otherwise show a method that cannot be routed).
- two unit tests assert the SQL keeps the provider-inventory predicate.

## Verification

- `cargo check -p sdkwork-payment-repository-sqlx` — passed.
- `cargo test -p sdkwork-payment-repository-sqlx --lib` — 122 passed
  (120 before + 2 new).
- Read-only SQL probe against `sdkwork_ai_dev`: all 17 existing active channels
  resolve to `inventory_allowed = 1` except `paypal-web`, whose
  `commerce_payment_provider` row is `inactive` in that database (the committed
  seed marks PayPal `active`, so this is local state — but it demonstrates the
  switch is now effective: a provider marked inactive now blocks its channel).
  No data was modified.

## Note

The CloudRouter `payment_provider_route_resolver.rs` (its own route resolver)
also joins route-rule / channel / method / provider-account without joining
`commerce_payment_provider`; if that resolver serves payment routing as well,
the same status predicate should be applied there. It was not changed here
because its callers are outside the order-payment flow audited in this round.
