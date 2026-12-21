# REVIEW-20261221: payment capability goal — progress & handoff

Goal `goal-cfc7fc30-856e-4e8f-98d7-f1b380896950` (revision 3) is **not
complete**. Status after 10 goal rounds: planning, audits and the first
stablecoin foundation module are in place; the commercial-delivery work
remains.

## Done (verified)

- Provider audit & fixes (pushed): WeChat refund `ABNORMAL` → processing;
  WeChat `REFUND` trade state → Succeeded in queries; PayPal refund
  `DENIED`/`EXPIRED` terminal failures; Alipay refund alias parity;
  provider-code normalization (registry, credentials, webhook peek);
  refund currency guard; route-rule dimension rejection; `balance` removed;
  `payment_scene` normalization; membership fulfillment; PC cashier scene.
- PC regression environment repaired (appbase `node_modules` had WSL-created
  symlinks → Windows junctions; `@sdkwork/utils` links). PC cashier 12 passed,
  admin-payments 21 passed, owned-source typecheck passed.
- Capability gap matrix: `REVIEW-20261221-payment-capability-gap-matrix.md`
  (only 5 adapters: Stripe/Alipay/WeChat/PayPal/Sandbox; Apple Pay/Google Pay
  only via Stripe; Adyen/Huawei Pay/UnionPay/etc. absent; partner/sub-merchant
  data-only).
- Adyen Phase 1: `adyen.rs` adapter (HMAC webhook verification, normalize,
  create/cancel/refund, no query ops), registry/credentials/declared codes,
  refund `currency` field threaded through 4 callers, query capability gating
  (`unsupported_capability`), App API `clientPaymentMethodPayload` +
  OpenAPI/SDK regeneration. Provider tests 137→147; repo 127→129; app-api
  compile + SDK check passed. See `REVIEW-20261221-adyen-adapter-phase1.md`.
- Stablecoin plan: `REVIEW-20261221-stablecoin-payment-capability-plan.md`.
- Stablecoin Phase 1 foundation (`sdkwork-payment-providers/src/stablecoin.rs`):
  8-asset catalogue (USDT TRC-20/ERC-20/BEP-20; USDC ERC-20/Polygon/Base/
  Arbitrum/Solana) with contracts/mints, decimals, confirmations, product keys;
  chain families; chain+symbol, chain+contract, symbol grouping, payment-method
  key lookups; decimal↔base-unit string conversion (overflow-safe, rejects
  excess precision); asset-aware parsing; base-unit comparison; deposit
  classification (Exact/Underpaid/Overpaid). Provider tests **158 passed**.
  See `REVIEW-20261221-stablecoin-phase1-asset-money.md`.

## Remaining (not started or incomplete)

1. `commerce_payment_asset` table + forward migration/baseline/contract sync +
   admin config (enable, confirmations, tolerance).
2. Adapter/API stablecoin amount fields (`amount_base_units` string + asset id)
   and capability vocabulary; chain intent / deposit address / observation /
   refund tables; chain watcher (RPC/indexer, confirmations, reorg, dedupe);
   sweep/treasury; on-chain refunds.
3. Hosted stablecoin PSP adapters (Coinbase Commerce / BitPay / Circle /
   Stripe crypto …), on/off-ramp providers, webhook verification/normalization,
   reconciliation.
4. Seeds for stablecoin providers/methods/channels/scene policies; Adyen
   inventory/method/channel/scene seeds + admin provider option +
   `dev_credentials` template.
5. Partner/ISV mode wiring (sub-merchant ids into adapters, eligibility, split
   settlement), merchant onboarding/KYB flows.
6. Remaining providers: direct Apple Pay / Google Pay, Huawei Pay, UnionPay,
   Braintree, Checkout.com, Worldpay, Square, Mollie, Klarna/Affirm, etc.;
   capability expansion (tokenization, 3DS/SCA, recurring, partial capture,
   payouts, disputes).
7. Compliance/licensing/risk sign-off and real sandbox validation with provider
   credentials.

## Verification baseline at handoff

`cargo test -p sdkwork-payment-providers --lib` 158 passed;
repository-sqlx 129 passed; service lib 12 + payment_standard 10; backend routes
50; app routes 25; PC cashier 12; admin-payments 21; owned typecheck passed.
