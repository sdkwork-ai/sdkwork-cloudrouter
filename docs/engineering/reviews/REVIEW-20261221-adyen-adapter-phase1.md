# REVIEW-20261221: Phase 1 — Adyen adapter + payment contract extensions

- Status: implemented (code + offline unit tests); seeds / admin UI / App API
  contract field still to follow.
- Scope: `sdkwork-payment` providers, repository, compensation worker, payment
  app/backend routes.

## 1. Approved contract extensions

1. **Refund currency** — `PaymentCreateRefundRequest` gained `currency:
   Option<String>`; `create_provider_refund(...)` gained a `currency:
   Option<&str>` parameter right after `total_amount`. The four callers pass
   the refund's own currency:
   - `sdkwork-payment-compensation-worker` (`refund.currency_code`),
   - `sdkwork-routes-payment-app-api` refund router (`refund.currency_code`),
   - `sdkwork-routes-payment-backend-api` integration router
     (`refund.currency_code`),
   - `sdkwork-routes-payment-backend-api` refund router
     (`RefundSubmission::currency_code()`, implemented for `RefundView` and
     `BackendRefundView`).
   The currency is uppercased and carried to adapters; channels that derive
   currency from the original payment ignore it.
2. **Query capability gating** — `query_provider_payment_intent` and
   `query_provider_refund_facts` now check
   `adapter.capabilities().operations` for `QueryPaymentIntent` / `QueryRefund`
   and return `CommerceServiceError::unsupported_capability(...)` instead of
   calling an unimplemented adapter operation (which surfaced as
   `provider_unavailable`, i.e. a fake provider outage).
3. **Client payment-method payload** — the Adyen adapter reads the client
   Drop-in/Components `paymentMethod` object from
   `metadata.payment_method_payload` (`metadata_string`-style access). The
   Payment App API body field + OpenAPI/SDK regeneration that lets a client
   supply this metadata was added as `clientPaymentMethodPayload` (see section 5).

## 2. Adyen adapter (`sdkwork-payment-providers/src/adyen.rs`)

- Provider code `adyen`; declared products: `adyen_card`, `adyen_apple_pay`,
  `adyen_google_pay`, `adyen_ideal`; currencies `AnyTwoDecimal`; refund mode
  `FullOrPartial`.
- Declared operations: `CreatePaymentIntent`, `CancelPaymentIntent`,
  `CreateRefund`, `VerifyWebhook`, `NormalizeWebhook`. **No**
  `QueryPaymentIntent` / `QueryRefund` — Adyen has no status-query API.
- Config: `api_key` (`x-API-Key`), `merchant_account`, optional
  `hmac_webhook_secret` (hex), optional `return_url`, `sandbox` →
  `https://checkout-test.adyen.com/v71` / `https://checkout-live.adyen.com/v71`.
- Env: `ADYEN_API_KEY`, `ADYEN_MERCHANT_ACCOUNT`, `ADYEN_HMAC_WEBHOOK_SECRET`,
  `ADYEN_RETURN_URL`, `ADYEN_SANDBOX`.
- Account binding (`with_provider_account` → `merge_adyen_account`):
  `merchant_id` (or `metadata.merchantAccount`) → merchant account,
  `primary_secret`/`secret_ref` → API key, `webhook_secret` → HMAC key,
  `metadata.returnUrl` → return URL, `environment == sandbox` → test base.
- Create: `POST /payments` body `amount{currency,value}`, `reference`,
  `merchantAccount`, `paymentMethod`, `returnUrl`, optional
  `shopperReference`/`shopperIP`/`channel`; `Idempotency-Key` from
  `metadata.idempotency_key`. `paymentMethod` for cards/wallets comes from
  `metadata.payment_method_payload`; `adyen_ideal` is built as
  `{"type":"ideal"}`. A redirect `action.url` is surfaced as payload
  `redirect_url` so the cashier's `nextAction=redirect` works; `pspReference`
  is the native id and `resultCode` the raw status.
- Cancel: `POST /payments/{pspReference}/cancels` (url-safe psp reference).
- Refund: `POST /payments/{pspReference}/refunds` with
  `amount{currency,value}`, `merchantAccount`, `reference` (= refund_no).
- Webhook HMAC: `NotificationRequestItem.additionalData.hmacSignature`
  (Base64 HMAC-SHA256) verified over
  `pspReference:originalReference:merchantAccountCode:merchantReference:amount.value:amount.currency:eventCode:success`
  with `\` and `:` escaped; hex-decoded HMAC key; missing key/signature or any
  tampered item → `verified=false`.
- Normalize: first `notificationItems[].NotificationRequestItem`; event type =
  `eventCode`; event id = `eventCode:pspReference`; out_trade_no =
  `merchantReference`; status mapping:
  `AUTHORISATION`→`authorised`/`refused`, `CAPTURE`→`captured`/`capture_failed`,
  `CAPTURE_FAILED`, `CANCELLATION`→`cancelled`/`cancellation_failed`,
  `CANCELLATION_FAILED`, `REFUND`→`refund_succeeded`/`refund_failed`,
  `REFUND_FAILED`. `REFUND*` payloads also get flat
  `refund_no`/`refund_status`/`refund_amount`/`currency` aliases for the generic
  refund-notify parser.
- Wiring: `lib.rs` export, `adapter.rs` declared capabilities/codes (6
  providers now), `registry.rs` registration + `AdyenRegistryConfig`,
  `credentials.rs` bundle/env/account merge, `webhook_peek.rs` peek
  (`merchantReference` / `merchantAccountCode`), `webhook_amount.rs` extraction
  (minor units + ISO currency), `webhook_status.rs` payment + refund arms,
  `operations.rs` refund-submission arm.

## 3. Tests (offline, no Adyen credentials needed)

Provider tests **147 passed** (137 → 147): 9 new Adyen tests in `adyen.rs`
(capability declaration, paymentMethod building, redirect outcome, HMAC
verify/tamper/wrong-key/non-hex, event status mapping, config redaction, event
id, async normalize AUTHORISATION, async refund aliases) + 1 `webhook_peek`
Adyen test.
Repository tests **129 passed** (127 → 129): Adyen payment/refund status mapping
test + Adyen notified-amount extraction test.
`cargo check -p sdkwork-payment-compensation-worker -p sdkwork-routes-payment-app-api -p sdkwork-routes-payment-backend-api` passed (only pre-existing warnings).

## 4. Remaining for a usable Adyen channel

- Seed rows: provider inventory `adyen`, methods (`adyen_card`,
  `adyen_apple_pay`, `adyen_google_pay`, `adyen_ideal`), channels, scene
  policies; admin dictionary/UI provider option; `dev_credentials` template for
  `adyen` if dev bootstrap accounts are seeded active.
- Real sandbox validation with an Adyen test API key, merchant account and
  webhook HMAC key (offline tests cover payload building, HMAC verification and
  result/event mapping only).

## 5. App API `clientPaymentMethodPayload` (contract extension follow-up)

- Authoritative contract: `apis/app-api/payment/sdkwork-payment-app-api.openapi.yaml`
  `CreatePaymentCommand` gained a `clientPaymentMethodPayload` property
  (`type: object`, additional properties allowed, for example the Adyen
  Drop-in/Components `paymentMethod` object for cards, Apple Pay or Google Pay).
  The sdkgen snapshot + `openapi.json` are derived and were regenerated, not
  hand-edited.
- `sdkwork-routes-payment-app-api` `CreatePaymentRequest` accepts
  `clientPaymentMethodPayload` (alias `client_payment_method_payload`); a
  non-object value is rejected with validation; an accepted object is placed
  in `payment_metadata["payment_method_payload"]`, which reaches the provider
  adapter as `metadata.payment_method_payload`.
- Generated TypeScript type:
  `CreatePaymentCommand.clientPaymentMethodPayload?: Record<string, unknown>`.
- Verification: `node tools/payment_app_sdk_generate.mjs --check` passed
  (17 operations); `cargo check -p sdkwork-routes-payment-app-api` passed.
- Commit: `sdkwork-payment` `3202016`.
