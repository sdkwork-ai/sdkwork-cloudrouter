# REVIEW-20261221: Stablecoin payment capability — complete plan

- Status: design proposal (no code yet).
- Goal: add stablecoin payment methods and service providers to the payment
  center, aligned with the existing adapter / provider-account / channel /
  checkout architecture, to a commercially deliverable level.
- Scope: USDT / USDC (first), then EURC / PYUSD / FDUSD if market-validated;
  chains TRON, Ethereum, Polygon, Base, Arbitrum, Solana, BNB Chain; direct
  on-chain acceptance and hosted PSP / on-ramp / off-ramp providers; merchant
  and service-provider (partner/ISV) onboarding; refund, reconciliation,
  compliance and risk.

## 1. What "stablecoin payment" means for the payment center

Three integration models, all mapped to the existing `provider_code`
(`commerce_payment_provider`) and `payment_method` (`commerce_payment_method`)
+ channel + scene-policy model:

1. **Hosted / custodial PSP** (fastest commercial path, least operational
   burden): merchant redirects to or calls the PSP; PSP collects stablecoin,
   optionally settles fiat or stablecoin to the merchant, sends signed webhooks.
   Candidate providers to verify and contract: Stripe (crypto / USDC on
   supported chains, where available in the merchant's country), Coinbase
   Commerce / Coinbase Business, BitPay, Checkout.com (crypto), Circle
   (USDC / Circle Mint / Payments), Blockdaemon, Fireblocks Payments,
   Zero Hash, Bridge (stablecoin orchestration), MoonPay / Ramp / Transak
   (on-ramp/off-ramp), Coinbase Prime / Bitstamp (off-ramp via exchange).
   Each needs: API contract/version, supported chains & tokens, settlement
   currency, refund capability, webhook signature scheme, sandbox, licence
   coverage in target jurisdictions.
2. **Direct on-chain acceptance (self-custody / merchant-owned wallet)**: the
   platform allocates a deposit address (or memo/tag) per payment intent on a
   selected chain/token; a chain indexer/RPC watcher observes incoming
   transfers, waits for the required confirmations, and settles the payment
   attempt. Settlement is the stablecoin itself; fiat conversion is a separate
   off-ramp step (Phase 4). Requires custody/key management, sweep/treasury,
   reorg handling, chain-specific quirks (TRC-20 energy/bandwidth, ERC-20
   gas, Solana ATA/rent, memo/tag chains) and compliance screening.
3. **On-ramp / off-ramp**: user pays with fiat/card through a provider to get
   stablecoin (on-ramp), or merchant converts received stablecoin to fiat
   (off-ramp). These are provider-account capabilities (quote → order →
   status) and settlement/payout records rather than a checkout method per se.

Recommended launch: **Phase 2 hosted PSP (one or two providers) + Stripe crypto
products if available** → quickest live revenue; **Phase 3 direct on-chain
USDT-TRC20 / USDC-ERC20 / USDC-Polygon / USDC-Base / USDC-Solana** for
merchants who want self-custody or lower fees; **Phase 4 fiat settlement**
through Circle Mint / Bridge / exchange / on-ramp partners.

## 2. Payment methods / product naming (initial catalogue)

| method key | asset | chain | standard | notes |
| --- | --- | --- | --- | --- |
| `stablecoin_usdt_trc20` | USDT | TRON | TRC-20 | dominant in emerging markets; 6 decimals |
| `stablecoin_usdt_erc20` | USDT | Ethereum | ERC-20 | 6 decimals; high gas |
| `stablecoin_usdt_bep20` | USDT | BNB Chain | BEP-20 | 18 decimals — never assume 6 |
| `stablecoin_usdc_erc20` | USDC | Ethereum | ERC-20 | 6 decimals |
| `stablecoin_usdc_polygon` | USDC | Polygon | ERC-20 | 6 decimals |
| `stablecoin_usdc_base` | USDC | Base | ERC-20 | 6 decimals; low fee |
| `stablecoin_usdc_arbitrum` | USDC | Arbitrum | ERC-20 | 6 decimals |
| `stablecoin_usdc_solana` | USDC | Solana | SPL | 6 decimals; associated token account |
| `stablecoin_eurc_*` | EURC | supported chains | — | only where MiCA-compliant market |
| `stablecoin_pyusd_*` | PYUSD | supported chains | — | optional, later |

Provider codes (separate from methods): `stripe_crypto` (or Stripe's existing
`stripe` adapter with crypto products if the API allows), `coinbase_commerce`,
`bitpay`, `circle`, `onchain` (self-custody rail), `moonpay`/`transak`/`ramp`
(on/off-ramp, provider-account capability). Method rows and channel rows are
seeded per chain/token; scene policies select which provider serves which
channel/country/scene.

For product-level naming inside adapters follow the existing product-key
convention: e.g. `stripe_crypto_usdc`, `coinbase_usdc_base`,
`onchain_usdt_trc20`, ...; capability `products` lists them.

## 3. Contract and data-model extensions needed

The current adapter contract uses `amount_minor: i64` for fiat cents. On-chain
token amounts exceed i64 at 18 decimals and use token base units (USDT 6,
USDC 6, BEP-20 18). **Do not stuff token amounts into `amount_minor`.**

- Add a decimal-string money boundary (`amount_base_units: String` +
  `token_decimals: u8` / asset id) for stablecoin operations, following
  API_SPEC int64-string discipline (never Number).
- `PaymentProviderCapabilities`: add stablecoin flags/capability vocabulary:
  `quote`, `create_deposit`, `observe_chain`, `refund_onchain`, `payout`,
  `onramp`, `offramp`, `confirmations(chain)`, `supported_assets`.
- New adapter operations (or a sibling `StablecoinProviderAdapter` trait to keep
  fiat adapters stable): `CreateDeposit/ParsePaymentUri`, `Quote` (fiat→asset
  with rate + expiry), `QueryDepositStatus`, `RefundToAddress`, `Payout`,
  `OnRampSession`, `OffRampTransaction`, plus `VerifyWebhook`/`NormalizeWebhook`
  where the PSP pushes events; for direct on-chain the "webhook" is replaced by
  the indexer observation pipeline with the same ingestion/dedupe rules.
- Extend `PaymentCreateRefundRequest` with destination address where on-chain
  refunds need it (validate per chain), and `PaymentIntent` statuses:
  `awaiting_deposit` → `seen` (mempool/0-conf) → `confirming` (n/m) →
  `confirmed` → `settled`; exception statuses `underpaid`, `overpaid`,
  `late`, `expired`, `wrong_asset` (operator review). The existing terminal
  `succeeded` is mapped from `confirmed/settled` with a distinct settlement
  source for reconciliation.
- New tables (forward migrations, baseline end state + contract):
  - `commerce_payment_asset` — chain, token contract/issuer, symbol, decimals,
    stablecoin flag, enabled, default confirmations, explorer URL, network fee.
  - `commerce_payment_deposit_address` — provider_account, asset, address,
    memo/tag, derivation path/index, allocated attempt (or pool), status.
  - `commerce_payment_chain_intent` — attempt_id, asset, expected amount
    (base units string), fiat quote (amount/currency/rate/expires_at),
    tolerance (under/overpay %), expiry, deposit address.
  - `commerce_payment_chain_observation` — tx hash, chain, from/to, token
    amount, block, confirmations, status, seen_at, dedupe key (tx+log index).
  - `commerce_payment_chain_refund` / `payout` — destination, tx hash,
    provider reference, status, fee, reconciliation.
  - `commerce_payment_provider_account`: allow provider types `stablecoin`,
    `onchain`, `onramp`, `offramp`; store wallet/merchant ids, webhook keys.
- New seeds: inventory provider rows (`onchain`, `coinbase_commerce`, `bitpay`,
  `circle`, ...), method rows, channels (per provider/chain), scene policies.
- Admin UI: provider type filter/tabs, asset registry (chain, decimals,
  confirmations), quote/tolerance config, deposit address pool, exception
  review queue (underpaid/overpaid/wrong asset/late), refund approval with
  destination validation.
- Order integration: checkout returns QR/payment URI (EIP-681 / BIP-21 /
  Solana Pay / provider URL), expiry countdown, and a `cashier` / `qr_code` /
  `redirect` next action consistent with the existing cashier protocol.
- Merchant settlement config: hold stablecoin vs auto-off-ramp fiat, payout
  schedule, platform fee, network fee payer (merchant vs payer).

## 4. On-chain rail design (self-custody)

- **Address allocation**: HD wallet per tenant/merchant or per-intent derived
  addresses; memo/tag chains (XRP/XLM/TON) require unique tags; TRON/ETH/
  Solana/BEP-20 addresses validated per chain (EIP-55 checksum, base58, bech32).
  Address reuse policy: one intent = one address (or per-account address +
  amount matching); default one-time addresses to simplify reconciliation.
- **Watcher / indexer**: dedicated worker per chain (RPC provider with fallback:
  Alchemy/Infura/QuickNode/Ankr, TronGrid, Helius/QuickNode Solana, public
  BSC RPC) or a paid indexer; subscribe to blocks + logs; match (chain, token
  contract, to address, amount, memo/tag); store observations with
  `tx_hash + log_index` dedupe (`UNIQUE`), handle reorgs (mark reverted when
  block hash no longer canonical), confirmations threshold per chain from the
  asset registry; never trust a client-supplied tx hash alone — verify on-chain.
- **State machine**: intent `awaiting_deposit` (until expiry) → `seen` →
  `confirming` → `confirmed` (≥ confirmations) → `settled` (sweep/credit).
  Underpaid: accept within configurable tolerance (default e.g. 1%) with
  operator policy, else exception queue; overpaid: credit order amount, excess
  to exception/refund queue; late payment: exception queue, never auto-refund
  without review; wrong chain/token: manual recovery runbook; reorg below
  threshold: revert `confirming` → `awaiting_deposit`; after `settled`: freeze
  and incident.
- **Treasury/sweep**: per-chain sweep policy from deposit addresses to
  hot/cold wallet (gas/energy funding for TRON/ETH); withdrawal whitelist +
  multi-sig/HSM/MPC for cold storage; stablecoin issuer freeze risk (USDT/USDC
  blacklist) — monitor and keep runbooks; travel-rule data for transfers.
- **Fees**: network fee is borne by payer for incoming transfers; for refunds,
  merchant/platform bears gas — quote it; TRON energy/bandwidth, Solana rent.

## 5. PSP / hosted adapter design

- Each PSP gets an adapter module in `sdkwork-payment-providers` (e.g.
  `coinbase_commerce.rs`, `bitpay.rs`, `circle.rs`), registered in
  `PaymentProviderRegistry`, configured from env + provider-account binding like
  Stripe/PayPal/Adyen: api key / secret (encrypted at rest via existing
  credential cipher), webhook secret, sandbox flag, merchant id.
- `create_payment_intent` → PSP create charge/invoice (amount fiat or asset,
  currency, reference/out_trade_no, callback URL); outcome carries hosted
  checkout URL (`redirect_url` → nextAction redirect) or provider address +
  QR; `raw_status` normalised; `native_id` = PSP charge id.
- Webhooks: verify signature (HMAC-SHA256 / ECDSA per PSP), dedupe event id,
  normalize status vocabulary into `webhook_status` arms
  (`confirmed`/`settled` → succeeded, `expired` → canceled, `failed` →
  failed, refund events → refund_*), amount/currency integrity check through
  `webhook_amount` extraction (stablecoin asset amounts not fiat minor units —
  add stablecoin extraction path), tenant/account routing via `webhook_peek`.
- Refund: PSP-specific create refund (stablecoin or fiat per PSP); query
  refund where supported; otherwise webhook-driven (as Adyen). For on-chain
  refund to source address, validation + compliance screening + gas funding
  before broadcasting.
- On-ramp/off-ramp: separate provider-account capability flow (quote → session
  → KYC hand-off → status webhook → settlement/payout record), integrated with
  merchant onboarding settings.
- Reconciliation: provider statements + chain observations vs local ledger;
  unmatched/overpaid/late exception reports; daily settlement reports
  (asset, chain, amount, fees, fiat conversion).

## 6. Compliance, risk and licensing (must be resolved before go-live)

- Determine legal entity & jurisdictions; obtain legal counsel on money
  transmission / VASP / MSB registration, stablecoin regulations (EU MiCA:
  USDT restrictions for EU exchanges; USDC/EURC compliant), US state MTL, UK
  FCA, Singapore MAS, Hong Kong, etc.
- KYC/KYB and KYB-lite for merchants; sanctions/PEP screening for payers and
  transfer counterparties (OFAC/EU/UN lists); Travel Rule (FATF R.16) for
  transfers above threshold via PSP; record retention (e.g. 5–7 years).
- AML transaction monitoring: high-risk geographies, mixers, sanctioned
  addresses (chain analytics provider: Chainalysis/Elliptic/TRM); block
  prohibited categories; geo-restrictions in scene policies.
- Risk controls: quote rate lock/expiry, depeg monitoring + circuit breaker
  (pause new intents when USDT/USDC deviates > threshold), issuer freeze risk,
  chain congestion/fee spike, RPC/indexer outage failover, reorg handling,
  wrong-chain/wrong-token recovery runbook, chargeback/finality difference
  (stablecoin transfers are irreversible — merchant T&C must say so).
- Accounting/tax: revenue recognition in fiat at settlement rate, VAT/sales tax
  treatment, exchange gain/loss (crypto held vs fiat), invoices/receipts.
- Merchant agreement: refund policy, prohibited activities, liability for
  underpayment/overpayment, dispute process.

## 7. Merchant / service-provider onboarding

- Merchant (direct) onboarding: KYB → provider account (direct mode) → choose
  rails (hosted PSP / on-chain / off-ramp) → settlement config (hold stablecoin
  or fiat payout schedule) → fees → test mode → live.
- Partner/ISV: existing `account_mode = partner` + `sub_merchant` must be
  wired into stablecoin rails: per-sub-merchant deposit addresses or PSP
  sub-account id, per-sub-merchant asset/settlement config, fee split /
  marketplace split, eligibility gating, and payout routing. Extend
  `commerce_payment_sub_merchant` metadata/capabilities usage in adapters
  (currently data-only — a cross-cutting gap already noted in
  `REVIEW-20261221-payment-capability-gap-matrix.md`).
- API keys/webhooks per merchant; admin console: asset registry, address
  pools, exception queue, manual refund with dual approval, daily reports,
  audit logs.

## 8. Testing & QA

- Pure unit tests: asset/decimals conversions (6 vs 18 vs 6 — never assume),
  decimal-string money boundary, chain address validation, QR / payment URI
  building (EIP-681, BIP-21, Solana Pay), quote maths & rounding, under/over
  payment tolerance, confirmation state machine, reorg transitions, webhook
  signature verification & event normalization, refund destination validation.
- Deterministic fixtures: recorded PSP webhooks (signed), chain transaction
  JSONs (ERC-20 / TRC-20 / SPL) with confirmations and reorg cases; golden
  files for adapter request payloads.
- Integration: testnets — Ethereum Sepolia, Polygon Amoy, Base Sepolia,
  TRON Nile, Solana devnet; anonymized end-to-end intent → deposit → confirmation
  → settlement; PSP sandbox (Coinbase Commerce/BitPay/Circle/Stripe test keys
  as available).
- Failure injection: RPC timeout/failover, indexer lag, duplicate webhook,
  duplicate/forked tx, underpaid/overpaid/late/wrong asset, refund broadcast
  failure, webhook signature failure, provider outage.
- Regression: all existing suites stay green; provider tests count; PC/admin
  tests; typecheck.
- Security verification: address validation fuzzing, webhook replay tests,
  credential cipher, secrets redaction in logs/Debug, dependency audit.

## 9. Phased roadmap (target: commercial go-live)

| phase | duration | deliverables | exit criteria |
| --- | --- | --- | --- |
| 0 Discovery | 2–3 wks | provider shortlist + contracts, legal opinion, target countries/chains/assets, custody model decision, pricing | signed scope, licences/partners identified |
| 1 Foundation | 4–6 wks | asset registry + stablecoin money boundary (decimal string), new capability model & adapter trait, migrations (new tables), admin config for assets/confirmations/tolerance, seeds | migrations + unit tests green, admin can configure assets |
| 2 Hosted PSP | 4–6 wks | first PSP adapter(s) (e.g. Coinbase Commerce / BitPay / Stripe crypto), webhook verify/normalize, checkout redirect/QR, refund, reconciliation, sandbox e2e | sandbox end-to-end pass, live pilot merchant |
| 3 Direct on-chain | 6–8 wks | `onchain` rail: address allocation, chain watcher/indexer, confirmation state machine, reorg handling, sweep/treasury, on-chain refunds, exception queue | testnet + mainnet low-limit pilot, risk sign-off |
| 4 Fiat settlement | 4–6 wks | off-ramp (Circle Mint / exchange / Bridge), payout schedules, accounting/reporting, fee settlement | finance reconciliation pass |
| 5 Partner/ISV | 4–6 wks | per-sub-merchant addresses/accounts, split/fees, eligibility, onboarding flows (KYB) | partner sandbox certification |
| 6 Commercial readiness | 2–4 wks | pen test, compliance sign-off, monitoring/alerting/runbooks, DR, support/training docs, legal agreements, go-live checklist | go/no-go checklist signed |

## 10. Commercial go-live checklist

- [ ] legal/licensing opinion per target jurisdiction; AML/sanctions program live
- [ ] provider contracts + production credentials + webhook secrets stored encrypted
- [ ] asset registry enabled for the launch chains/tokens with confirmations
- [ ] under/overpay tolerance and exception handling approved by finance/risk
- [ ] refund policy + on-chain refund runbook + treasury keys in HSM/MPC/multi-sig
- [ ] reconciliation & daily settlement reports, accounting integration
- [ ] monitoring/alerting (RPC lag, unexplained deposits, depeg, failed sweeps, webhook failures, exception queue age)
- [ ] incident runbooks (issuer freeze, reorg, wrong chain, key compromise, provider outage)
- [ ] merchant agreement updated (irreversible transfers, refund policy, fees, prohibited businesses)
- [ ] test coverage thresholds, load test, security review/pen test, DR drill
- [ ] staged rollout: internal → pilot merchants with limits → general availability

## 11. Concrete repo integration map

- `sdkwork-payment-providers`: new `stablecoin.rs` (shared types: asset, decimals,
  base-unit decimal string, quote, deposit address), `onchain.rs` (direct rail
  adapter + observation normalizer), PSP adapter modules; extend `adapter.rs`
  capabilities/enum (or sibling trait); `webhook_status.rs`, `webhook_amount.rs`,
  `webhook_peek.rs`, `credentials.rs`, `registry.rs`, `dev_credentials.rs`.
- `sdkwork-payment-repository-sqlx`: forward migrations + baseline for new
  tables (`commerce_payment_asset`, chain intent/observation/address/refund,
  payout), ingestion pipeline for chain observations (tx+log dedupe, reorg),
  settlement/reconciliation queries.
- `sdkwork-payment-service`: quote/rate service, intent lifecycle for stablecoin
  (awaiting_deposit → …), settlement source tagging, refund orchestration.
- `sdkwork-payment-compensation-worker`: deposit expiry, confirmation polling,
  reorg handling, sweep/refund retries, reconciliation jobs.
- `sdkwork-routes-payment-*-api`: app-api contract for stablecoin payment create
  (asset, network) + response next action; admin API for assets/address pools/
  exception queue; OpenAPI authority YAML + generated SDKs.
- `sdkwork-order` + CloudRouter PC/H5 cashier: QR/URI display, countdown,
  "I have paid" status polling; admin UI provider type stablecoin/onchain,
  asset registry, tolerance, exception review.
- seeds: providers/methods/channels/scene policies; docs: runbooks, merchant
  guide, API guide, compliance guide.

## 12. Open decisions (need product/legal/finance input)

1. Launch jurisdictions and legal entity (determines licensing and allowed
   providers/assets).
2. Custody model: hosted PSP only at launch vs self-custody direct on-chain
   (keys, treasury, insurance).
3. Chains/assets launch set (recommend USDT-TRC20 + USDC-ERC20/Polygon/Base +
   USDC-Solana).
4. Fiat settlement approach (hold stablecoin vs auto-convert; Circle Mint /
   exchange / bridge partner) and payout cadence.
5. Fee model: platform fee, network fee payer, refund gas.
6. Rate source and quote policy (oracle/index, spread, lock duration, depeg
   circuit breaker thresholds).
7. Under/overpayment tolerance and refund policy (legal + finance sign-off).
8. Whether to accept third-party stablecoins (PYUSD/EURC/FDUSD) and on which
   chains based on demand.
