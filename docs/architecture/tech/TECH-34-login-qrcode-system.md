# Login QR Code System (IAM Device Authorization)

> Migrated from `docs/34-login-qrcode-system.md` on 2026-06-24.
> Owner: SDKWork maintainers
> Updated for the IAM device-authorization flow (multi-scenario scan login).

QR login and registration are owned by **sdkwork-iam**. Cloud Router hosts the
shared auth UI and the admin entry; it does not keep a second QR session
implementation.

## Canonical Model

- The QR session resource is IAM's OAuth **device authorization**:
  - `POST /app/v3/api/oauth/device_authorizations`
  - `GET /app/v3/api/oauth/device_authorizations/{deviceAuthorizationId}`
  - `POST /app/v3/api/oauth/device_authorizations/{deviceAuthorizationId}/scans`
  - `POST /app/v3/api/oauth/device_authorizations/{deviceAuthorizationId}/password_completions`
  - `POST /app/v3/api/oauth/device_authorizations/{deviceAuthorizationId}/session_completions`
  - `POST /app/v3/api/oauth/device_authorizations/{deviceAuthorizationId}/session_exchanges`
- The public identifier is `sessionKey` (URL parameter `session_key`). It is at
  most 32 characters so it can also serve as a WeChat mini-program `scene`.
- Two credentials exist:
  - `pollSecret`: returned only to the desktop creator; required for
    `session_exchanges` and never embedded in QR content, H5 URLs or OAuth state.
  - `scanToken`: short token embedded in the QR content; accepted for scan and
    completion, never for session exchange.
- A QR session lives for 300 seconds. It is not extended by scanning/polling.
- `purpose` is `login` or `register`. For `register`, `password_completions`
  delegates to the same IAM registration policy as
  `/app/v3/api/auth/registrations`; browsers may alternatively register
  normally and then call `session_completions` with the authenticated scanner
  session.

## Scan Login Modes

The tenant registry is `iam_oauth_scan_login_config.modes_json`, exposed by
`GET /app/v3/api/oauth/scan_login_modes` and edited through IAM
`iam.oauth.scanLoginSettings`.

| mode | QR content | completion path |
| --- | --- | --- |
| `url` | H5 login page URL on the configured H5 origin | H5 login/register/OAuth then `session_completions` |
| `app` | `scheme://auth/qr?session_key=...&scan_token=...&purpose=...` | app scanner calls scan + its own IAM login, then `session_completions` |
| `deeplink` | HTTPS `/auth/qr/<sessionKey>?...`; universal link may launch the app, otherwise H5 | same as app/H5 |
| `official_account` | WeChat parameterized temp QR (subscribe or SCAN event) | webhook writes `follow_confirmed`; next poll resolves the user |
| `official_account_oauth` | H5 login URL with `mode=official_account_oauth` | WeChat in-app OAuth with the selected official account |
| `provider:<code>` | provider OAuth authorization URL | H5 OAuth callback then `session_completions` |
| `mini_program_code` | WeChat `wxa/getwxacodeunlimit` image | `scene` = `<L\|R><sessionKey>` (≤32 chars, no query allowed on `page`); the session key is the scanner credential; mini program reads `scene` and completes after login/registration |
| `mini_program_url` | WeChat `wxa/generate_urllink` URL | page `query` carries `session_key`/`scan_token`/`purpose`; mini program completes after login/registration |

Mode entries carry: `mode`, `qrMode`, `enabled`, `sortOrder`, optional
`displayName`, `providerCode`, `accountId`, `pagePath`, `envVersion`,
`oauthScope`, `appScheme`. Explicitly selected resource accounts are used for
QR generation and OAuth code exchange.

The CloudRouter Flutter app registers the `sdkwork-auth` URL scheme and handles
incoming `/qr` routes; the IAM Flutter auth package parses the QR content
(`IamFlutterMobileQrScanPayload`) and exposes `completeQrLoginFromContent`.
The signed-in CloudRouter Flutter console also exposes an in-app camera scanner
(`CloudRouterQrScanLoginPage`, backed by `mobile_scanner`) that accepts any of
the same QR content shapes and completes the desktop session with the app's
current IAM session.
HTTPS `deeplink` mode still requires the deployment domain to publish its
Android App Links / iOS Universal Links association when app launch from other
scanners is desired; without it the same URL falls back to the H5 login page.

## Creation And Polling

1. The desktop calls `deviceAuthorizations.create({ purpose, qrMode })`.
   `qrMode` is resolved against the tenant registry (explicit value, pinned
   `defaultQrMode`, or first enabled mode).
2. The server generates `sessionKey`, `pollSecret`, `scanToken`, resolves the
   mode content, stores the ephemeral QR session, and returns `pollSecret` in
   the creation response only.
3. The desktop renders `qrCode` when the server produced an image (official
   account / mini program code) or encodes `qrContent.content` locally.
4. The desktop polls `retrieve`. Poll payloads never contain session tokens.
   `sessionReady=true` while a completed session is waiting for exchange.
5. On `completed`, the desktop calls `session_exchanges` with `pollSecret`
   (idempotent when the first response was lost), commits the returned session,
   and redirects.

## Completion Rules

- `scans.create` validates `pollSecret` or `scanToken`; it only moves `pending`
  to `scanned`.
- `password_completions` requires a scanned session and a valid credential,
  runs password login for `login` sessions and the registration policy for
  `register` sessions, and is idempotent after completion.
- `session_completions` requires a logged-in scanner IAM session and a valid
  credential. The QR session stores the resulting completion session. It never
  revokes the scanner's own session: QR completion sessions use a per-QR device
  slot.
- The official-account webhook handles both `subscribe`
  (`EventKey=qrscene_<scene>`) and already-followed `SCAN` (`EventKey=<scene>`)
  events and updates the matching QR session to `follow_confirmed`.
- Provider/OAuth flow stores the server-side OAuth state; the H5 callback
  completes the QR session via `session_completions`. Provider scan login also
  puts only the `scanToken` (never the desktop `pollSecret`) in that state.
  The H5 WeChat OAuth state (`scan:<sessionKey>:<scanToken>`) likewise carries
  the short scanner token, so the callback can complete the QR session even
  when `sessionStorage` is unavailable; legacy `scan:<sessionKey>` states fall
  back to the stored scan context.
- Mini program code launch passes `scene` (`L`/`R` prefix + session key; URL
  Link instead passes `session_key`, `scan_token`, `purpose` as page query).
  The IAM mini program login page decodes either form into the same scan
  context; `R` (or `purpose=register`) opens the register page. After
  password/WeChat registration or login it calls `session_completions`. The
  admin preview also sends a bare `page` path and a valid `scene`.
- `purpose=register` never selects the follow-only `official_account` mode:
  an explicit request is rejected (`iam_oauth_scan_login_mode_unavailable`),
  and automatic selection skips it in favour of a mode that can run the
  registration policy. The webhook resolution path also refuses a register
  session defensively instead of silently logging the scanned WeChat account
  into the desktop.
- Multi-organization login may return a continuation challenge; selecting the
  organization completes the QR session through the normal login-context
  continuation endpoint.

## Admin Configuration

The complete QR login configuration is the IAM `scanLoginSettings` resource.
Cloud Router's `/admin/iam/auth-settings` QR tab embeds that IAM editor:

- master switch;
- all mode entries above with enable/disable and multi-mode registry;
- default mode selection;
- OAuth account modal picker for official-account OAuth and mini-program modes;
- mini program page path/version, OAuth scope, app scheme;
- preview QR generation for every mode.

Cloud Router's historical `qrLoginType` / `wechat` fields remain only as
compatibility data and are no longer editable in the QR tab; its local
`qrLoginEnabled` surface switch still gates whether this deployment renders a
QR rail. The authoritative mode registry is IAM.

## Security

- `pollSecret` never enters QR content; `scanToken` can only scan/complete and
  cannot exchange a completed session.
- Completion requires `scanned` (password path) or a logged-in scanner session.
- Repeated completion is idempotent; exchanging uses a per-QR device slot.
- Expired sessions return `iam_oauth_device_authorization_not_found`; the
  frontend recognizes both the error code and the legacy free-text phrase.
- OAuth resource-account exchange uses the exact selected resource account
  client; provider mismatch is rejected.
