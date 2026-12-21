# REVIEW-20261221 (continued): per-provider audit, WeChat refund `ABNORMAL` fix, provider unit-test expansion

- Status: one real defect fixed; provider unit tests expanded 113 → 128.
- Scope: `sdkwork-payment-providers` (WeChat Pay, Alipay, Stripe, PayPal, sandbox) and
  the payment repository's refund-status mapping.

## Defect fixed: WeChat refund `ABNORMAL` was mapped to `failed` on the webhook path

The provider query path (`sdkwork-payment-providers/src/operations.rs`,
`provider_refund_submission_state`) keeps WeChat refund `ABNORMAL` as **Processing**
with an explicit rationale: the money did not land, WeChat rejects a retry under the
same `out_refund_no`, and marking it failed hides the limbo state from operators and
invites a retry that cannot succeed.

The webhook path contradicted that:

- `sdkwork-payment-repository-sqlx/src/webhook_status.rs` mapped
  `"abnormal"` together with `"closed" | "failed" | "fail"` to `failed`;
- `postgres_refund_webhook_ingestion.rs` `map_provider_refund_status_raw` mapped the
  event-type suffix `REFUND.ABNORMAL` to `failed` as well.

`failed` refunds are retryable (`RefundTransition` allows failed → processing), so a
genuine WeChat `REFUND.ABNORMAL` notification could flip a refund to failed and make
the operator/compensation retry it with the same `out_refund_no`.

Fix:

- `webhook_status.rs`: `"processing" | "process" | "abnormal"` → `processing`;
  `"closed" | "failed" | "fail"` → `failed`. Test renamed to
  `maps_wechat_refund_closed_to_failed_and_abnormal_to_processing`.
- `postgres_refund_webhook_ingestion.rs`: `"REFUND.CLOSED" | "REFUND_FAILED"` →
  `failed`; `"REFUND.PROCESSING" | "REFUND.ABNORMAL"` → `processing`. Tests updated
  (`ABNORMAL` and `REFUND.ABNORMAL` now assert `processing`).

## Per-provider audit (logic checked, no other defect found)

| Provider | Checked | Tests |
| --- | --- | --- |
| WeChat Pay | amounts in fen + CNY-only; method key → V3 API path (`wechat_pay`/`wechat_native` → native, `jsapi`, `h5`, `app`, unknown fails closed); JSAPI/App invoke-params signatures; webhook RSA verify (timestamp freshness, serial binding, public-key vs platform-certificate modes); AES-GCM resource decryption; refund total/currency validation; empty-body 204 cancel handled (`Value::Null`); response id extraction for every response shape | 16 existing (all pass) |
| Alipay | amounts formatted as CNY yuan decimal; method → API mapping incl. `alipay` legacy alias → `precreate`; page/wap form extraction + `redirect_url`, app `orderStr`, qr `qr_code`; RSA2 notify verify with `app_id` binding and sign/empty-field canonicalization; refund total/currency validation; timeout_express bounds; HTML entity decoding | 17 existing + 1 new (`alipay_form_body_is_percent_decoded_and_canonicalized`) |
| Stripe | two-decimal currency guard (JPY/KWD rejected before request); HMAC webhook signature (`t.<body>`, 300 s tolerance, multiple `v1` during secret roll); refund lookup by `metadata.refund_no` with `has_more` fail-closed; method → `payment_method_types`; metadata flattening skips `idempotency_key`/`stripe_*`; refund/cancel reason mapping; resource-id path-injection guard | 4 existing + **7 new** |
| PayPal | amounts at currency scale (JPY/KWD); resource-id guard; order/capture/refund outcome ids; approve link; capture resolution from purchase_units; event-type → payment status (refund events → `None`); webhook verification requires `webhook_id` + transmission headers (remote verify API); currency normalization; trade-no safety | 9 existing + **5 new** (webhook normalization direct/nested `custom_id` + refund event, missing transmission headers → unverified, missing webhook_id → invalid request, refund outcome id, capture resource required) |
| Sandbox | anonymous webhook always fails verification; normalize defaults missing status to `succeeded` for dev payloads, invalid JSON rejected; capabilities declare only webhook ops, `sandbox_test`, refund unsupported | 1 existing + **2 new** |
| Shared | `major_decimal_to_minor` exact-once conversion, exponent table, minor formatting, currency support | 5 existing |

Also confirmed the order gateway routes refund events away from the payment
settlement path by event type (`is_refund_event_type`: event type contains
"refund"), so a Stripe `refund.updated` event's `object.status: succeeded` cannot
settle the payment attempt.

## Verification

| Command | Result |
| --- | --- |
| `cargo test -p sdkwork-payment-providers --lib` | **128 passed** (113 before + 15 new) |
| `cargo test -p sdkwork-payment-repository-sqlx --lib` | **126 passed** (incl. updated WeChat `ABNORMAL` mapping tests) |
| `cargo test -p sdkwork-payment-service --lib` | **12 passed** |
| `cargo test -p sdkwork-payment-service --test payment_standard` | **10 passed** (payment/refund wire state-machine transitions) |
| `cargo test -p sdkwork-routes-payment-backend-api --lib` | **50 passed** |
| `cargo test -p sdkwork-routes-payment-app-api --lib` | **25 passed** |

## Notes / not changed

- Stripe `map_provider_payment_status` accepts `payment_failed`, but a Stripe
  PaymentIntent that fails a card attempt reports `requires_payment_method`
  (retryable → pending) and the event type is `payment_intent.payment_failed`.
  The current behaviour keeps the intent retryable until it expires; left as-is.
- The PayPal refund query without a stored refund id falls back to the capture
  state, conservatively reporting `COMPLETED`/`PARTIALLY_REFUNDED` as processing.

## Additional hardening: registry lookup normalization

`PaymentProviderRegistry::resolve` and `default_notify_url` only lower-cased the
provider code, while `capabilities()` / `provider_codes()` used
`normalize_provider_code` (trim + `-` → `_`). A code such as `" Sandbox "` or
`"WeChat-Pay"` therefore resolved differently depending on which registry method
was called. Both lookups now use `normalize_provider_code`; new test
`registry_resolves_normalized_provider_codes`. Provider tests: **129 passed**.

## Further hardening: account binding + webhook peek normalization, credential tests

- `ProviderCredentialBundle::with_provider_account` now also uses
  `normalize_provider_code` (a `" Stripe "` / hyphenated provider code bound
  its account before only when already lowercase-normalized).
- `webhook_peek::peek_webhook_routing_fields` now normalizes the provider code
  the same way (previously lowercase-only, so a code carrying whitespace or a
  hyphen never reached its parser).
- Tests added: Stripe / PayPal / Alipay `with_provider_account` binding
  (primary secret vs metadata publishable key; PayPal webhook-id slot + sandbox
  flag; Alipay private key + public key requirement and missing-certificate
  no-registration), PayPal webhook peek (direct + nested `custom_id`), peek
  provider-code normalization + WeChat never guesses routing fields.

Provider tests: **134 passed** (113 baseline → +21 new tests overall).

## Second real defect: WeChat `trade_state = REFUND` mapped to Pending in payment query

`operations.rs` `provider_payment_query_state` mapped WeChat `SUCCESS` to
Succeeded but let `REFUND` fall through to the default **Pending**. A WeChat
`trade_state = REFUND` means the capture succeeded and a (full or partial)
refund exists; the webhook mapping already keeps `refund` from changing the
attempt (it stays succeeded, refunds are tracked on `commerce_refund` rows).

`query_provider_payment_intent` is the provider probe used by the reconciliation
executor (`ProviderPaymentReconciliationProbe`), so a refunded WeChat payment
was reported as "provider pending" against the local succeeded attempt — a
false mismatch.

Fix: `"success" | "refund" => Succeeded`. New test
`wechat_refunded_trade_state_is_still_a_successful_payment_query` (REFUND →
Succeeded with amount/currency facts; CLOSED → Canceled; USERPAYING → Pending).
Provider tests: **135 passed**.

## Additional coverage: credential bundle notify URLs and dev-credential gate

- Reviewed `dev_credentials::generate_development_credentials` and its caller
  `ensure_development_provider_credentials_postgres`: the host only fills
  development test credentials when the runtime environment is Dev/Test
  (production-like environments skip the fill fail-closed); verification
  material (Alipay public key, WeChat platform key/public key id, PayPal
  webhook id) is never fabricated. No defect found.
- Added test `bundle_notify_urls_follow_the_per_channel_refund_contract`:
  `provider_notify_urls`/`provider_notify_url` build canonical URLs from the
  webhook base (trailing slash trimmed); `provider_refund_notify_url` returns a
  URL only for dedicated-URL channels (wechat_pay/sandbox) and `None` for
  stripe/paypal/alipay; no base ⇒ `None`; `database:` secret refs never resolve
  from the environment.

Provider tests: **136 passed**.

## Third real defect: PayPal refund `DENIED` / `EXPIRED` stayed Processing

PayPal refund objects can end in `DENIED` or `EXPIRED` (terminal failures) in
addition to `FAILED` / `CANCELLED`. Neither refund-status path handled them:

- `operations.rs` `provider_refund_submission_state` (PayPal arm) only matched
  failed/declined/canceled/cancelled/voided → `Failed`; `DENIED`/`EXPIRED` fell
  through to `Processing`, so the compensation loop kept the refund reserved
  forever;
- `webhook_status.rs` `map_provider_refund_status` (PayPal arm) had no arm for
  them (→ `None`, no transition) and was also missing `voided`.

Fix: add `denied`/`expired` (and `voided` in the webhook mapping) to the
terminal-failure set in both paths. Tests:
`paypal_denied_or_expired_refunds_are_terminal_failures` (provider),
`maps_paypal_refund_terminal_failures` (repository), plus assertions in
`status_mapping_decodes_the_sandbox_and_paypal_refund_vocabularies`.
Provider tests: **137 passed**; repository tests: **127 passed**.

## Known observation (not changed): Alipay `TRADE_CLOSED` is ambiguous

Alipay's `trade_status = TRADE_CLOSED` can mean "unpaid trade timed out /
closed" **or** "fully refunded after a successful payment". Both
`provider_payment_query_state` and `map_provider_payment_status` map it to
canceled. The webhook path cannot downgrade a succeeded attempt (terminal
state), so it is safe there; the reconciliation probe could report a fully
refunded Alipay payment as provider "canceled" against the local succeeded
attempt. Distinguishing the two would require provider-specific evidence
(e.g. `send_pay_date` present in the query payload); left unchanged pending
Alipay API confirmation.

## Fourth real defect: Alipay `refund_status` aliases were not handled in parity

The Alipay refund-status vocabulary was split between the two paths:

- `webhook_status.rs` accepted `refund_failed` but the provider path
  `operations.rs::provider_refund_submission_state` (Alipay arm) only accepted
  `failed` / `failure` / `trade_closed` → `refund_failed` / `refund_fail`
  stayed **Processing** and the refund remained reserved forever;
- the webhook mapping had no arm for `refund_fail` / `refund_processing`
  (→ `None`, no transition).

Fix: accept `refund_failed` / `refund_fail` as terminal failures and
`refund_processing` as processing on both sides (`operations.rs` and
`webhook_status.rs`); tests extended in
`refund_submission_status_is_provider_specific_and_fails_safe`,
`maps_alipay_refund_statuses` and the ingestion mapping test.
Provider tests: **137 passed**; repository tests: **127 passed**.
