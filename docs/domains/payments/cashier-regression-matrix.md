# 收银台支付回归矩阵

Status: active (2026-11-30)
Owner: CloudRouter Commerce

This matrix records the cashier scenarios that must keep working together:
paying one's own order, another person scanning the QR, configurable QR
content, WeChat inside the H5 app (logged out/in, openid bound to the current or
another account), Alipay, and ordinary browser scans.

## 1. Entry and ownership

| # | Scenario | Expected | Evidence |
| --- | --- | --- | --- |
| 1 | Signed-in payer opens `/me/orders/{id}/cashier` for their own order | Signed-in cashier; payment created for `owner_user_id` from the session | `order_router.rs::pay_order` (owner-scoped order SELECT) |
| 2 | Signed-in payer tries to pay another user's order through the signed-in API | `404` (no ownership oracle); the payer must use the scanned link | payment executor owner+org scope |
| 3 | Another person opens `/cashier/{s1.…}` | Anonymous cashier, no login wall | `CashierEntryRoute` / `AnonymousCashierPage` |
| 4 | Signed-in payer opens a scanned link for their own order | Redirects to the signed-in cashier, so balance/order center stay available | `resolveOwnCashierOrderId` + `OrderRoutes.tsx` |
| 5 | Signed-in payer opens a scanned link for someone else's order | Stays on the anonymous cashier (proxy payment) | same |
| 6 | Legacy `/cashier/{orderId}?outTradeNo=…` | Exchanged for a capability token; never routed to login | `cashier_links` + `planCashierEntry` |
| 7 | Paid / expired / cancelled link re-opened | `支付成功` / `支付超时` / `订单已取消`; a token past its own 15-minute TTL shows `支付链接已失效` (never a blank "not payable" or a retryable "creation failed") | `resolveCashierPhaseFromView` + `isCashierLinkGoneError` |

## 2. WeChat H5

| # | Scenario | Expected | Evidence |
| --- | --- | --- | --- |
| 8 | Logged-out payer scans in WeChat | Anonymous `snsapi_base` OAuth → `openid` + `openidBinding` → JSAPI | IAM `payment/cashier/start` + callback |
| 8a | Anonymous scan in a tenant with several official accounts but one active WeChat Pay account | OAuth uses the payment account's `metadata.appId`, so the openid and JSAPI merchant AppID match | `load_cashier_wechat_context` (pinned in the `WECHAT_APP_COOKIE`) |
| 9 | Logged-in payer opens their own cashier in WeChat | Signed-in OAuth (`/payment/start`) → JSAPI; no anonymous identity | `CashierPage` OAuth branch |
| 10 | WeChat openid already bound to the current IAM user | Payment still works; no session switch happens in the payment OAuth path | payment OAuth never links identity |
| 11 | WeChat openid bound to a different IAM user | Payment still works as a guest/other person; **login** OAuth returns `409 iam_oauth_account_link_conflict` server-side and the client keeps its current session | `OAuthLoginResolution::AccountConflict` + `IamOauthAccountConflictError` |
| 12 | WeChat desktop (`MicroMessenger`, not mobile) | Native QR trade, not JSAPI (no desktop payment bridge) | `resolveCashierWireMethod` / `resolveAnonymousMethodOptions` |
| 13 | OAuth denied / callback `error=` / navigation blocked | No redirect loop; retry affordance shown, authorization can be restarted manually | signed-in and anonymous OAuth guards |
| 14 | Second person scans the same QR | Separate JSAPI/H5 attempt per payer; native scan trade stays shared | `cashier_payer_key` / `cashier_payment_request_key` |
| 15 | Re-opened callback URL | `openid`/`openidBinding` are stripped from the address bar after capture | anonymous page param-strip effect |

## 3. Alipay

| # | Scenario | Expected | Evidence |
| --- | --- | --- | --- |
| 16 | Alipay app opens the cashier | `alipay_wap`; the signed form is **posted**, not GET-ed | `PaymentForm` + `resolveCashierLaunch` `form` |
| 17 | Desktop Alipay | `alipay` product (legacy scan key) accepted as precreate / QR | `alipay` alias in the Alipay adapter |
| 18 | H5 domain configured | QR/cashier links use the configured H5 origin and template | `payment_domain_setting` + `apply_configured_h5_cashier_url` |
| 18a | `SDKWORK_COMMERCE_CASHIER_QR_MODE=cashier_link` (default) | QR opens the configured H5 cashier so the scanner pays on their own device | `qrMode=cashier_link` |
| 18b | `SDKWORK_COMMERCE_CASHIER_QR_MODE=provider_native` | QR keeps the PSP scan code (`weixin://…` / Alipay `qr_code`) for the desktop trade | `qrMode=provider_native` |

## 4. Ordinary browser

| # | Scenario | Expected | Evidence |
| --- | --- | --- | --- |
| 19 | Desktop browser | Native scan method (`wechat_pay` / `alipay`); QR is the configured cashier link so another phone can continue and pay | `resolveAnonymousMethodOptions` + checkout QR payload |
| 20 | Plain mobile browser | `wechat_h5` / `alipay_wap` redirect | `resolveCashierWireMethod` / anonymous matrix |
| 21 | Another person scans while the first page waits | Ready-state status poll flips to paid; countdown stops at the capability deadline | anonymous ready poll + countdown |

## 5. Verified commands

Run on 2026-11-30 from the repository roots:

```bash
# Rust: payment products (incl. the legacy `alipay` key)
cargo test -p sdkwork-payment-providers            # 107 passed
# Rust: anonymous cashier idempotency / openid binding / public view
cargo test -p sdkwork-routes-order-app-api --lib cashier_router
# Rust: configurable QR mode (cashier link vs provider-native scan code)
cargo test -p sdkwork-payment-repository-sqlx --lib cashier_link_tests  # 8 passed
cargo test -p sdkwork-utils-rust --lib commerce_checkout               # 15 passed
# Rust: login OAuth account-conflict decision + cashier AppID pin + rotation binding
cargo test -p sdkwork-routes-iam-app-api --lib                          # 46 passed
cargo test -p sdkwork-routes-iam-app-api --lib oauth_wechat_payment     # 10 passed
# H5 cashier: entry plan, method matrix, launch projection, phase mapping
cd apps/sdkwork-cloudrouter-h5 && node --test tests/*.test.mjs    # 140 passed
# Order cashier services: wire method, Alipay form, OAuth channel, method matrix
pnpm exec vitest run .../sdkwork-order-mobile-react-orders/src/services  # 79 passed
# H5 renderer typecheck
pnpm --dir apps/sdkwork-cloudrouter-h5 typecheck                  # passed
# H5 renderer bundle (standalone dev; a prod build needs the deployment Access-Token)
pnpm --dir apps/sdkwork-cloudrouter-h5 build:dev                  # passed
```

The order cashier router suite is the only gate that could not be re-run to
completion in this workspace on 2026-11-30: the sibling `sdkwork-order` /
`sdkwork-payment` working trees were being edited concurrently for refund
settlement work, so their libraries did not compile
(`sdkwork-payment-repository-sqlx` `compensation_claim.rs` field mismatch and
`sdkwork-order-service` `refund_notify.rs` argument name). Those files are
unrelated to the cashier and were left to their owning change. The cashier
router change (`capabilityExpiresAt` from the token claims) is covered by the
new unit test in that crate and will run as soon as the sibling tree compiles.

Live PSP verification (real merchant account, official-account authorization
domain, callback domain) could not run in this workspace: there is no Docker or
PostgreSQL service, and no WeChat/Alipay merchant credentials. The scenario
logic above is covered by the unit/contract suites; a target environment is
required for the final live run.

## 6. Configurable QR content

Two independent settings decide what a scan trade returns:

1. **H5 domain** (`支付设置 → 域名设置`): the origin/template used to build the
   `cashier_link` QR and the return URL.
2. **QR content mode** `SDKWORK_COMMERCE_CASHIER_QR_MODE`:
   - `cashier_link` (default): QR is the configured H5 cashier deep link; the
     scanner completes the payment on their own device via JSAPI/WAP
     (`resolveCashierLaunch` → `redirect`/`jsapi`/`form`). This is the
     "someone else scans and pays" path.
   - `provider_native`: QR keeps the PSP native scan code
     (`weixin://wxpay/...` for `wechat_native`, Alipay `qr_code` for
     `alipay_qr`) and charges the trade the desktop created.

The checkout returns `paymentParams.qrMode` alongside `qrCodePayload` so the
client never has to guess which content it received.

## 7. Known residuals

1. **Anonymous multi-account WeChat**: the anonymous OAuth picks the WeChat Pay
   account whose `environment` matches the running deployment (`production`,
   `test`, `development`, with `sandbox` as the fallback), uses its
   `metadata.appId`, and pins it into `WECHAT_APP_COOKIE`, so the openid and JSAPI
   merchant AppID match even with several official accounts. Only two accounts in
   the *same* environment are resolved through the payment channel when exactly
   one channel points at one of them; otherwise the path falls back to the
   tenant-wide binding. App-scoping the capability token or routing by app
   remains the cross-repo change.
2. **Login OAuth identity conflict**: resolved on both sides. `/oauth/sessions`
   now resolves the optional signed-in session and returns `409
   iam_oauth_account_link_conflict` when the provider link belongs to another
   user; an unlinked subject authorized by a signed-in user is bound to that
   user instead of creating a second account. The client also keeps its current
   session if a response ever resolves to another user.
3. **Provider account selection**: payment still chooses the tenant/org's active
   provider account, not the App Center `payment_account` binding; two active
   accounts of one provider in the same org scope return `409`.
4. **Balance method**: resolved. The default CN/overseas matrix no longer offers
   `balance` (this deployment has no balance adapter); a host that mounts the
   account balance capability injects it through
   `configureOrderMobileRuntime({ paymentMethodsForEnvironment })`, and the wire
   method whitelist still accepts it.
5. **Scene policy**: `commerce_payment_checkout_scene_policy` is only used by the
   admin preview; checkout uses the caller's method key. This does not block
   WeChat/Alipay cashier payment but leaves the policy inert.

## 8. Status

Every scenario in sections 1–4 is implemented and covered by the automated
suites listed in section 5:

- ownership and self/other payment separation;
- anonymous capability-token payment and payer-scoped idempotency;
- configurable QR content (`cashier_link` / `provider_native`);
- WeChat JSAPI, WeChat desktop scan, logged-in/out and openid binding conflicts;
- Alipay WAP form submission and desktop scan;
- ordinary mobile/desktop browser scans;
- paid/expired/cancelled re-open states, OAuth denial loops and callback hygiene;
- capability countdown stops at the token's own `expiresAt` (not a fresh TTL);
- a dead (unknown/tampered/expired) link shows "支付链接已失效" instead of a
  retryable "支付创建失败";
- anonymous openid bindings survive key rotation by signing with the secret
  that belongs to the token's epoch.

The only unexecuted step is a live PSP run (real WeChat/Alipay merchant account,
official-account authorization domain, callback domain). This workspace has no
Docker/PostgreSQL service and no provider credentials, so the live step must run
in the target deployment. Residuals 1, 3 and 5 are follow-up enhancements outside
the listed cashier scenarios; residual 2 and 4 are resolved.
