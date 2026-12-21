# REVIEW-20261221: payment provider / payment-method capability gap matrix

- Status: gap analysis (no source change this round).
- Scope: provider adapters, payment products/methods, currencies, operations,
  merchant/service-provider (partner) onboarding.

## 1. Current adapter declarations (from code)

`PaymentProviderCapabilities` is the single source for what each provider
adapter can do (`sdkwork-payment-providers/src/adapter.rs`).

| provider | products | operations | currencies | refund mode |
| --- | --- | --- | --- | --- |
| stripe | `stripe_card`, `stripe_apple_pay`, `stripe_google_pay`, `stripe_alipay`, `stripe_wechat_pay` | create, query, cancel, createRefund, queryRefund, verifyWebhook, normalizeWebhook | AnyTwoDecimal | FullOrPartial |
| alipay | `alipay`, `alipay_qr`, `alipay_pc`, `alipay_wap`, `alipay_app`, `alipay_jsapi` | create, query, cancel, createRefund, queryRefund, verifyWebhook, normalizeWebhook | CNY only | FullOrPartial |
| wechat_pay | `wechat_pay`, `wechat_native`, `wechat_jsapi`, `wechat_h5`, `wechat_app` | create, query, cancel, createRefund, queryRefund, verifyWebhook, normalizeWebhook | CNY only | FullOrPartial |
| paypal | `paypal` | create, query, cancel, **capture**, createRefund, queryRefund, verifyWebhook, normalizeWebhook | AnyTwoDecimal | FullOrPartial |
| sandbox | `sandbox_test` | verifyWebhook, normalizeWebhook | AnyTwoDecimal | Unsupported |

Adapter operation vocabulary (`PaymentAdapterOperation`) is only:
`CreatePaymentIntent`, `QueryPaymentIntent`, `CancelPaymentIntent`,
`CapturePaymentIntent`, `CreateRefund`, `QueryRefund`, `VerifyWebhook`,
`NormalizeWebhook`.

`normalize_provider_code` maps `wechat-pay` → `wechat_pay`; declared codes:
`alipay`, `paypal`, `sandbox`, `stripe`, `wechat_pay`.

## 2. Provider inventory vs adapter reality (dev DB probe)

`commerce_payment_provider` rows: `alipay` (wallet, active), `apple_pay`
(wallet, inactive), `google_pay` (wallet, inactive), `paypal` (wallet,
inactive), `sandbox` (sandbox, active), `stripe` (card, active), `wechat_pay`
(wallet, active).

- **Apple Pay / Google Pay**: only available *through Stripe* products
  (`stripe_apple_pay` / `stripe_google_pay` → Stripe `card` payment_method_types
  with wallet tokenization). The inventory rows `apple_pay` / `google_pay`
  exist (wallet) but **there is no adapter, no capability declaration, no
  credential config and no method/channel** using those provider codes — a
  direct wallet (non-PSP) integration is not implemented.
- **PayPal**: adapter exists but the dev inventory row is `inactive`, so
  inventory enforcement blocks PayPal routing in the local dev DB until enabled.
- **Adyen / Huawei Pay / UnionPay / Braintree / Checkout.com / Worldpay /
  Square / Mollie / Klarna / Affirm / Amazon Pay / Samsung Pay / Razorpay /
  PayU / Midtrans / Xendit**: no adapter, no capability declaration, no
  inventory row, no credentials config, no seed methods/channels.

## 3. Merchant onboarding / service-provider (partner) mode

What exists:

- `commerce_payment_provider_account.account_mode` allows `direct | partner`
  (self-connection vs ISV/sub-merchant mode), validated by the admin API.
- `commerce_payment_sub_merchant` table with `external_sub_merchant_id`,
  `sub_appid`, `sub_mch_id`, `display_name`, `legal_name`, `status`,
  `capabilities`, `metadata`, `version`.
- Backend CRUD endpoints `/backend/v3/api/payments/sub_merchants` with
  read/create/update/delete permissions; `SubMerchantManager` admin UI.

What is missing (gap):

- **No adapter consumes the partner/sub-merchant binding.** Searching the
  provider crates for `sub_mch_id` / `sub_appid` / `account_mode` returns
  nothing: WeChat Pay requests never carry a partner `sub_mch_id`/`sub_appid`,
  Stripe never sets a `Stripe-Account` header / connected account, Adyen
  marketplace split data is absent. The CRUD is data-only; partner-mode
  payments do not actually route to sub-merchants.
- Dev DB: all 9 provider accounts are `direct`, 0 sub-merchants.
- No merchant onboarding / KYC flow (e.g. Stripe Connect onboarding, Adyen for
  Platforms account creation / verification / capability checks), no
  marketplace fee / split settlement, no per-sub-merchant capability/eligibility
  gating at checkout.

## 4. Capability gaps vs commercial payment platforms

Beyond missing brands, the adapter contract itself lacks common commercial
capabilities:

- Tokenization / card-on-file (vault, network tokens), saved payment methods.
- 3-D Secure / SCA / authentication challenge flow (required for EU cards).
- Recurring / subscription / mandates (e.g. `wechat_jsapi` contract pay, PayPal
  subscriptions, Adyen recurring processing).
- Partial capture, multiple captures per authorization, auth-only / capture-later.
- Payouts / payouts to sub-merchants / settlement reports.
- Disputes / chargebacks / evidence submission; chargeback webhook handling.
- Installments / BNPL products, currency presentment / multi-currency,
  dynamic conversion.
- Alipay / WeChat are CNY-only; Stripe/PayPal reject currencies whose minor
  unit is not 2 decimals (JPY/KRW/KWD etc. → `ensure_currency_supported`
  rejects; `CurrencyPolicy::AnyTwoDecimal`).
- Refund mode only `FullOrPartial` / `Unsupported`; no "refund to store
  credit", no "refund to balance".

## 5. Proposed phased roadmap (needs prioritisation + API contracts)

Phase 0 (already done): matrix/declaration consistency tests
(`declared_provider_capabilities` covers declared codes; every declared product
maps to a real provider API method).

Phase 1 — Adyen adapter (cards + Apple Pay / Google Pay via Adyen, iDEAL as a
first local method): capabilities, config/credentials, registry registration,
normalize/webhook HMAC verification, create/query/cancel/refund/queryRefund,
seed method/channel rows, admin/dictionary option, unit tests + webhook
signature fixtures. Requires Adyen API contract/version + test API key and
merchant account for live verification.

Phase 2 — direct wallet capability: Apple Pay (Apple Pay JS / PassKit merchant
session validation), Google Pay (PaymentDataRequest/ tokenization), Huawei Pay
(HUAWEI Pay SDK / HMS IAP) — each needs its own adapter contract, certificate/
merchant configuration and credential config; wallet inventory rows become
usable.

Phase 3 — partner/ISV mode: pass sub-merchant identifiers into adapter payloads
(WeChat `sub_mch_id`/`sub_appid`, Stripe connected account `Stripe-Account`,
Adyen marketplace account), eligibility gating, split settlement/fees, KYC
onboarding flows.

Phase 4 — additional well-known providers (Braintree, Checkout.com, Worldpay,
Square, Mollie, Klarna/Affirm, Amazon Pay, Samsung Pay, UnionPay, Razorpay,
PayU, …) driven by market priority.

Phase 5 — capability contract expansion: tokenization/saved methods, 3DS/SCA,
recurring/mandates, partial capture, payouts, disputes, multi-currency.

Each phase requires: provider API contract + sandbox credentials, new DB seed
methods/channels (migrations/seeds are separate reviewed changes), capability
declarations, webhook signature verification, and unit + fixture + integration
tests. Adding a brand touches public naming, seeds and deployment config, so a
human review of the contract is needed before implementation.

## Conclusion

The platform currently covers WeChat Pay, Alipay, Stripe (including Stripe
wallet products for Apple Pay / Google Pay), PayPal and a dev sandbox. It does
not yet meet the requested "all well-known providers + merchant/service-provider
onboarding + full commercial capability" target. The next concrete step is to
pick the first provider/wallet batch and obtain its API contract and sandbox
credentials; Adyen is the largest gap and the recommended first adapter.

## Phase 1 design notes (Adyen) — verified against Adyen docs 2026-12-21

The user confirmed "proceed with the whole roadmap". Before writing the Adyen
adapter these contract constraints were confirmed from the official docs
([Advanced flow](https://docs.adyen.com/online-payments/build-your-integration/advanced-flow.md),
[Verify HMAC signatures](https://docs.adyen.com/development-resources/webhooks/secure-webhooks/verify-hmac-signatures.md)):

- `POST {checkout-base}/v71/payments` with `x-API-Key`, body
  `{amount:{currency,value}, reference, merchantAccount, paymentMethod, returnUrl}`.
  `paymentMethod` for cards / Apple Pay / Google Pay is the **client-side
  payload produced by Adyen Web Drop-in / Components** (encrypted card data or
  wallet token), not something the server can synthesize. The current
  `PaymentCreateIntentRequest` / `PayOwnerOrderCommand` metadata carries only
  `appArchitecture`, `osFamily`, `client_ip`, `openid` — there is no generic
  client payment-method payload field. Adding Adyen card/wallet support needs a
  contract extension (e.g. `clientPaymentMethodPayload` through the payment
  App API metadata) before the adapter can be correct.
- Response: `resultCode` (`Authorised`, `Pending`, `Refused`, `Error`,
  `Cancelled`, `RedirectShopper`, `Received`…), `pspReference`, `action`
  (redirect: `action.type/url/method/data`), `refusalReason`,
  `additionalData`.
- Adyen **has no API to query a payment's status by `pspReference`** (support
  docs: rely on webhooks / reports); `/payments/details` only completes a
  redirect/3DS flow with the client `details` payload. So the generic
  `QueryPaymentIntent` operation cannot be implemented as a poll for Adyen —
  it needs to rely on webhook-driven state (or be declared unsupported for
  Adyen and excluded from reconciliation probes).
- Modifications: `POST /v71/payments/{paymentPspReference}/refunds` (amount,
  `merchantAccount`, `reference`), `/cancels` (amount, `merchantAccount`),
  `/captures`; responses return `pspReference` + `status: received`; final
  states arrive via `REFUND` / `CANCELLATION` / `CAPTURE` webhooks.
- Webhook HMAC: Standard webhooks carry `notificationItems[].NotificationRequestItem.additionalData.hmacSignature`
  (Base64 HMAC-SHA256). The signed string is the colon-joined
  `pspReference:originalReference:merchantAccountCode:merchantReference:amount.value:amount.currency:eventCode:success`
  (empty fields as empty string); the HMAC key is hex-decoded. Event types
  include `AUTHORISATION` (`success: "true" | "false"`), `CAPTURE`, `REFUND`,
  `CANCELLATION`, `CAPTURE_FAILED`, `REFUND_FAILED`, `CANCELLATION_FAILED`.

So Phase 1 (Adyen) is not only a new provider module: it needs
(a) a generic client payment-method payload field in the payment App API /
order metadata contract (for cards & wallets), (b) a decision on how
`QueryPaymentIntent` maps to Adyen's webhook-only model, (c) new seed
method/channel rows and inventory provider code `adyen`, plus credentials
config. These are contract/database changes that should be reviewed before
implementation.

### Additional contract gaps found while designing the Adyen adapter

- **Refund currency**: `PaymentCreateRefundRequest` has `amount_minor`,
  `reason`, `notify_url`, `metadata` but **no currency**. Adyen's
  `POST /payments/{pspReference}/refunds` requires
  `amount: { currency, value }`. `create_provider_refund(...)` also does not
  receive the refund/attempt currency (Stripe does not need it, Alipay/WeChat
  are CNY-only, PayPal derives it from the capture). Supporting Adyen refunds
  needs the currency threaded through `create_provider_refund` and the refund
  request (or a metadata field set by the caller).
- **Capability gating for webhook-only providers**: `query_provider_payment_intent`
  (operations.rs) and `query_provider_refund_facts` call
  `adapter.query_payment_intent` / `query_refund` unconditionally; they do not
  check `capabilities().operations`. Adyen (and similar webhook-driven
  providers) cannot implement these queries; calling them returns
  `ProviderError::UnsupportedCapability` → provider_unavailable, which the
  compensation/reconciliation paths would treat as a provider outage.
  They need explicit capability gating (skip/unsupported → not an outage, or
  reconciliation must rely on webhook-fed state).

**Recommended next actions before writing Adyen code**: approve the three
contract extensions (client payment-method payload, refund currency, query
capability semantics), then implement the Adyen adapter module + HMAC webhook
verification + registry/credentials/declared capabilities + seed
method/channel/inventory rows + unit tests. A real Adyen test API key and
merchant account are needed for live validation (unit tests can cover payload
building, HMAC verification, result/event mapping offline).
