# REVIEW-20261221: Stablecoin Phase 1 — asset catalogue and base-unit money boundary

- Status: implemented foundation module (offline, no DB/API yet).
- Scope: `sdkwork-payment-providers/src/stablecoin.rs`, exported from the
  providers crate.

## What was added

- `StablecoinAsset` + `stablecoin_asset_catalog()` launch catalogue (8 assets):
  - USDT: `usdt_trc20` (TRON, 6 decimals, 19 confirmations),
    `usdt_erc20` (Ethereum, 6), `usdt_bep20` (BNB Chain, **18**);
  - USDC: `usdc_erc20` (Ethereum, 6), `usdc_polygon` (Polygon, 6),
    `usdc_base` (Base, 6), `usdc_arbitrum` (Arbitrum, 6), `usdc_solana`
    (Solana SPL, 6).
  Each carries `asset_id`, `symbol`, `chain`, `network`, token `contract`/mint,
  `decimals`, default `confirmations`, and adapter `product_key`
  (`onchain_<asset_id>`). The runtime asset registry
  (`commerce_payment_asset`, Phase 1 next step) is the authority for enabled
  assets and configured confirmations; this catalogue seeds it and drives tests.
- `stablecoin_asset(asset_id)` (case-insensitive lookup) and
  `stablecoin_assets_for_chain(chain)`.
- `parse_stablecoin_base_units(decimal_amount, decimals) -> Result<String, String>`
  and `format_stablecoin_base_units(base_units, decimals) -> Result<String, String>`:
  string-only conversion between a decimal token amount and a base-unit decimal
  string. No float, no i64: 18-decimal tokens exceed `i64` (1000 tokens on a
  18-decimal token = `1000000000000000000000` base units). Excess precision,
  signs, exponents, separators, multiple dots, empty parts and malformed
  strings are rejected — never silently rounded.
- `lib.rs` re-exports the module's public items.

## Tests (5 new; provider suite 147 → 152 passed)

- catalogue uniqueness / sane decimals / lookup by asset id and chain;
- 6-decimal parse/format round trips (`12.5` ↔ `12500000`, `0.000001` ↔ `1`,
  leading zeros, zero);
- 18-decimal amounts beyond `i64::MAX` stay exact decimal strings;
- excess precision and malformed amount rejection (both directions);
- round trip for every catalogue asset at `1234.567890`.

## Next (Phase 1 remaining)

- `commerce_payment_asset` table + forward migration/baseline and admin
  configuration (enable/confirmations per chain/token).
- Stablecoin amount fields on the adapter/API boundary (`amount_base_units`
  string + asset id) and capability/adapter vocabulary.
- Chain intent / deposit address / observation / refund tables and the on-chain
  watcher; PSP adapters (hosted stablecoin checkout) and on/off-ramp flows.
- Seed provider/method/channel/scene-policy rows for the launch assets.

## Follow-up: checkout method-key mapping (`596796b`)

- `StablecoinAsset::payment_method_key()` → `stablecoin_<asset_id>` (e.g.
  `stablecoin_usdt_trc20`), the key future `commerce_payment_method` seeds and
  the cashier route on.
- `stablecoin_asset_for_payment_method(method_key)` resolves a checkout method
  key (`stablecoin_...`), an adapter product key (`onchain_...`) or a bare
  `asset_id` to the catalogue asset (case-insensitive, whitespace tolerated).
- New test `payment_method_keys_map_to_catalogue_assets` round-trips every
  catalogue asset through all three key forms; provider suite **153 passed**.

## Follow-up: chain+symbol lookup and asset-aware amount parsing (`5043912`)

- `stablecoin_asset_for_chain_symbol(chain, symbol)` — e.g.
  `("tron", "usdt") → usdt_trc20`, `("ethereum", "usdc") → usdc_erc20`
  (case-insensitive; unknown chain/symbol → `None`).
- `parse_stablecoin_asset_amount(asset_id, decimal_amount)` — parses a decimal
  amount with the catalogue asset's own decimals (`usdt_bep20` 18 → 18-digit
  base units; `usdt_trc20` 6 → 6-digit); unknown asset or excess precision is
  an error so decimals are never guessed.
- Test `chain_symbol_lookup_and_asset_amount_parsing_use_the_asset_decimals`;
  provider suite **154 passed**.

## Follow-up: chain families (`7dd3cd2`)

- `StablecoinChainFamily { Evm, Tron, Solana }` and
  `StablecoinAsset::chain_family()`: TRON → `Tron`, Solana → `Solana`, all
  other catalogue chains → `Evm`. Prepares address validation/derivation
  (EIP-55 checksum, Base58Check, ed25519 base58 / associated token accounts).
- Test `chain_families_follow_the_chain`; provider suite **155 passed**.

## Follow-up: contract lookup for deposit matching (`7bb375f`)

- `stablecoin_asset_for_contract(chain, contract)`: resolves the catalogue
  asset for an on-chain token contract (EVM/TRON) or mint address (Solana)
  observed on `chain`; comparison is case-insensitive but the chain must match
  (the same EVM address on another chain never resolves). Empty/unknown
  contracts return `None`.
- This is the lookup the future chain watcher uses to turn a token-transfer
  log into a known asset before matching `commerce_payment_asset` and the
  deposit address.
- Test `contract_lookup_matches_chain_and_token_contract` (USDC-ERC20,
  USDT-TRC20, USDC-Solana, wrong-chain rejection, every catalogue asset);
  provider suite **156 passed**.

## Follow-up: deposit amount comparison and classification (`4bfb1bb`)

- `compare_stablecoin_base_units(left, right) -> Result<Ordering, String>`:
  numeric comparison of base-unit decimal strings by normalized length then
  lexically — no integer conversion, works for 18-decimal amounts beyond
  i64/u128. Leading zeros ignored; empty/signed/non-digit input rejected.
- `classify_stablecoin_deposit(expected, observed) -> Result<StablecoinDepositMatch, String>`
  with `StablecoinDepositMatch { Exact, Underpaid, Overpaid }`:
  expected < observed → Overpaid, expected > observed → Underpaid (tolerance
  policy is the caller's job).
- Test `base_unit_comparison_and_deposit_classification_handle_large_amounts`
  (equal/leading zeros/under/over/zero/18-decimal values/invalid input);
  provider suite **157 passed**.

## Follow-up: symbol grouping (`71df609`)

- `stablecoin_assets_for_symbol(symbol)` — all catalogue chains for one token
  symbol (case-insensitive): `USDT` → `usdt_trc20`, `usdt_erc20`, `usdt_bep20`;
  `USDC` → `usdc_erc20`, `usdc_polygon`, `usdc_base`, `usdc_arbitrum`,
  `usdc_solana`; unknown symbol → empty. Used by the future cashier/admin to
  offer the chains of a stablecoin.
- Test `symbol_grouping_lists_every_chain_for_the_stablecoin`;
  provider suite **158 passed**.

## Follow-up: payment-method key helper (`a3d3925`)

- `stablecoin_payment_method_key(asset_id)` → `Option<String>` (`stablecoin_<asset_id>`,
  unknown → `None`), convenience for seed/cashier callers; assertions added to
  `payment_method_keys_map_to_catalogue_assets`; provider suite **158 passed**.

### Asset registry migration (`e29ea48`, applied to dev DB)

- `0018_payment_stablecoin_asset.up.sql/.down.sql`: table `commerce_payment_asset`
  (tenant_id/organization_id scope, asset_id, symbol, chain, network, contract,
  decimals 0–36, confirmations ≥0, enabled, underpay_tolerance_bps 0–10000,
  metadata, version, timestamps, soft delete) with unique indexes
  `(tenant_id, organization_id, asset_id)` and
  `(tenant_id, organization_id, chain, lower(contract))` (partial, deleted_at IS NULL)
  plus `(tenant_id, organization_id, symbol, chain)`.
- Baseline `0001_payment_baseline.sql` updated to the same end state;
  `pnpm db:materialize:contract` → 24 tables; `pnpm db:validate` passed.
- Applied to dev DB (`sdkwork_ai_dev`): `applied 1 migration(s)`; table exists
  with 17 columns and 4 indexes (pkey, 2 unique, 1 lookup).

### Stablecoin fields on the adapter request (`56296d2`)

- `PaymentCreateIntentRequest` gained `stablecoin_asset_id: Option<String>`
  and `stablecoin_amount_base_units: Option<String>` (token base units as a
  decimal string — never `amount_minor`).
- `checkout.rs` fills both from `metadata.stablecoin_asset_id` /
  `metadata.stablecoin_amount_base_units` (trimmed, empty → None) alongside
  the existing `payment_scene`/`metadata` fields. Groundwork for the on-chain
  rail adapter; provider suite **158 passed**.

### Phase 1 status

Done in `sdkwork-payment-providers::stablecoin`: asset catalogue (8 assets,
contracts/mints, decimals, confirmations, product/method keys), chain
families, chain+symbol and chain+contract lookups, decimal↔base-unit
conversion (string-only, overflow-safe, no silent rounding), asset-aware amount
parsing, base-unit comparison, deposit classification (Exact/Underpaid/
Overpaid), symbol grouping. Remaining: `commerce_payment_asset` table +
migration/baseline/contract, admin config, adapter/API stablecoin amount
fields, chain intent/address/observation/refund tables + watcher, hosted
stablecoin PSP adapters, on/off-ramp, seeds, and compliance/risk sign-off.
