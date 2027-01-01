# Cloud Router — birdcoder/sdkwork customer-managed edge (cloud.production)

Deployment kit for serving the Cloud Router PC/H5 **cloud** production
bundles on the `api.birdcoder.com` host (OEM binding `birdcoder`,
`etc/oem/birdcoder/oem.json`, `OEM_DEPLOYMENT_SPEC.md`).

| Name | Role | Served by |
| --- | --- | --- |
| `platform.birdcoder.com`, `platform.sdkwork.com`, `platform.birdcoder.cn`, `platform.sdkwork.cn` | Page edge (maps the `router.*` role) | This kit: nginx adaptive PC/H5 static edge on HTTPS; HTTP 301-redirects to HTTPS (ACME/MP_verify excepted) |
| `api.birdcoder.com`, `api.sdkwork.com`, `api.birdcoder.cn`, `api.sdkwork.cn` | Platform API gateway (maps the `api.*` role) | `sdkwork-api-cloud-gateway` production container (host port 3913); its nginx edges are gateway-owned and only verified by this kit |
| `www.birdcoder.com`, `www.sdkwork.com` | Independent applications (birdcoder2-portal / sdkwork.com site) | **Not** this kit — the Cloud Router edge never claims `www.*` |

Device class on `platform.*` decides the surface (SDKWORK_DEPLOY_SPEC.md
§8.1 / NGINX_SPEC.md §7): desktop UA → PC bundle
(`apps/sdkwork-cloudrouter-pc/dist/cloud/prod`), mobile UA /
`Sec-CH-UA-Mobile: ?1` → H5 bundle (`apps/sdkwork-cloudrouter-h5/dist/cloud/prod`).
There is no per-surface hostname.

## Build

Build both surfaces with the birdcoder OEM domain selected. The build bakes
the OEM identity into the runtime-env documents (`SDKWORK_OEM=birdcoder`,
`SDKWORK_OEM_BINDING_SHA256`, `SDKWORK_BRAND_NAME=BirdCoder`) and sets every
`*ApiBaseUrl` origin to the binding's single production origin
`https://api.birdcoder.com` (OEM_DEPLOYMENT_SPEC.md §5). Browsers on
`platform.sdkwork.*` / `platform.*.cn` derive the same-base API host
(`api.sdkwork.com`, `api.birdcoder.cn`, …) via `@sdkwork/sdk-common`
(`resolveBaseUrl` Pass 5, derived-from-host), so one pair of bundles serves
all four platform names against their same-base `api.*` edges.

```bash
SDKWORK_OEM_DOMAIN=birdcoder.com pnpm build:pc:prod:cloud
SDKWORK_OEM_DOMAIN=birdcoder.com pnpm build:h5:prod:cloud
```

As of 2026-12-18 the workspace PC typecheck has pre-existing cross-repository
type drift (sibling SDK surfaces moved ahead of the PC packages), so the
bundles for this deployment were produced with the build tool's
`--skip-typecheck` escape hatch:

```bash
SDKWORK_OEM_DOMAIN=birdcoder.com \
  node ../sdkwork-specs/tools/build-browser-client.mjs --root . \
  --architecture pc --environment prod --deployment-profile cloud \
  --oem-domain birdcoder.com --skip-typecheck
# (same with --architecture h5)
```

Note: `--oem-domain` materializes the birdcoder binding into the canonical
carriers (`etc/topology/*.env`, `apps/*/.env.*`, …) for the duration of the
build. Restore those generated files to the catalog-default (aidaxuesheng)
state afterwards (`git restore --worktree -- <exact paths>` from
`git status --porcelain`); do not commit an OEM-switched carrier set.

## Deploy + regression (one command)

```bash
bash deployments/webserver/customer-managed/birdcoder/deploy-cloudrouter-cloud.sh
```

The script verifies the bundles and all four wildcard certificates, stages a
checksummed artifact on `ubuntu@api.birdcoder.com`, backs up the outgoing web
roots and nginx files to `/opt/deploy/sdkwork-cloudrouter/rollback/`, swaps
`/usr/share/sdkwork/router/web/{pc,h5}` wholesale, retains recent hashed
chunks (`retain-adaptive-web-assets.sh`), installs the nginx files below,
ensures the credential-entry bootstrap script tag in both shells, runs
`nginx -t`, reloads, and smokes HTTP+HTTPS on all four platform names, PC/H5
dispatch, `runtime-env.json`, API CORS preflights, and a `www.*` negative
check. Rollback = restore the `web-pre-<stamp>` web roots + nginx files and
reload nginx.

nginx install map (additive; no other site on the edge is touched):

| Kit file | Server path |
| --- | --- |
| `nginx/conf.d/00-sdkwork-cloudrouter-adaptive.conf` | `/etc/nginx/conf.d/00-sdkwork-cloudrouter-adaptive.conf` |
| `nginx/conf.d/sdkwork-platform-api-upstream.conf` | `/etc/nginx/conf.d/sdkwork-platform-api-upstream.conf` |
| `nginx/conf.d/cloudrouter-platform-birdcoder.conf` | `/etc/nginx/sites-enabled/sdkwork/cloudrouter-platform.conf` (replaces the previous standalone edge file; drops its `www.*` claims and standalone same-origin fan-out) |
| `nginx/snippets/sdkwork-cloudrouter/*.conf` | `/etc/nginx/snippets/sdkwork-cloudrouter/` |
| `cashier-ssr.py` | `/usr/local/lib/sdkwork/cloudrouter-cashier-ssr/cashier-ssr.py` |
| `cashier-ssr.service` | `/etc/systemd/system/sdkwork-cloudrouter-cashier-ssr.service` |
| `deployments/edge/inject-bootstrap-tag.py` | `/usr/local/sbin/cloudrouter-inject-bootstrap-tag.py` |

### Mobile cashier fast path

The H5 build now emits a dedicated minimal `cashier.html` entry in addition to
`index.html`. Mobile `/cashier/{token}` links are proxied by nginx to the
loopback-only `sdkwork-cloudrouter-cashier-ssr.service` (127.0.0.1:4790), which
reads `/usr/share/sdkwork/router/web/h5/cashier.html` and, when the anonymous
view is available, injects the whitelisted first view (amount, subject, methods,
deadline) and its JSON bootstrap into the HTML. Responses are `no-store`; the
service never forwards cookies or credentials and only reads the public
anonymous cashier view. If the service is down nginx falls back to the static
`cashier.html` shell. Desktop `/cashier/...` requests keep the existing PC
surface.

The deployment script verifies `cashier.html`, runs
`apps/sdkwork-cloudrouter-h5/scripts/audit-bundle-budget.mjs` (cashier first
paint budget), installs/restarts the SSR unit, waits for its `/healthz`, and
then reloads nginx. Static JS/CSS assets carry precompressed `.gz`/`.br`
sidecars and the edge enables `gzip_static` plus an API preconnect hint.

## Manual configuration (operator-owned)

### 1. DNS

```text
platform.birdcoder.com  A  <server-ip>
platform.sdkwork.com    A  <server-ip>
platform.birdcoder.cn   A  <server-ip>
platform.sdkwork.cn     A  <server-ip>
```

(DNS is operator-owned; verify locally with
`curl --resolve <name>:443:<server-ip>` until the records propagate. The
`api.*` names are already served by the gateway edge on this host.)

### 2. Wildcard certificates (Let's Encrypt, DNS-01)

One wildcard per base domain (CERTIFICATE_SPEC.md §3.5), published at
`/etc/sdkwork/certs/<base-domain>/{fullchain,privkey}.pem`. Renewal is by
the host worker; after any renewal run `sudo systemctl reload nginx` and
re-check the SANs (`*.birdcoder.com`, `*.sdkwork.com`, `*.birdcoder.cn`,
`*.sdkwork.cn`).

### 3. Gateway CORS for the page origins

Browser calls from `platform.*` to `api.*` are cross-origin. The deployed
gateway allows the four platform origins (http + https) via its dynamic
subdomain policy (`SDKWORK_CORS_SUBDOMAIN_BASE_DOMAINS` includes
`birdcoder.com`, `sdkwork.com`, `birdcoder.cn`, `sdkwork.cn`); verify with a
preflight per origin (the deploy script does this).

### 4. Credential-entry bootstrap issuer (**known broken, 2026-12-18**)

Pre-session login calls carry an IAM-signed bootstrap `Access-Token` served
from `/__sdkwork/credential-entry-bootstrap.js` (deployments/edge/). On this
host the issuer chain is currently down (pre-existing, unrelated to the web
bundles): the served token is stale/wrong-anchor, the token timer fails, and
`cloudrouterctl` cannot start (GLIBC_2.39 requirement vs the host libc) and
lacks `SDKWORK_DEPLOY_BACKEND_*` settings. Repair: rebuild `cloudrouterctl`
statically (musl target) or on a matching glibc, provision the deploy-backend
settings in `/etc/sdkwork/cloudrouter/credential-entry-bootstrap/issuer.env`,
then run `cloudrouter-publish-bootstrap.sh`. Until then the deploy script
injects the bootstrap tag and reports the failing probe without holding the
static deploy hostage.

## Regression checks

```bash
IP=<server-ip>
for h in platform.birdcoder.com platform.sdkwork.com platform.birdcoder.cn platform.sdkwork.cn; do
  curl -s -o /dev/null -w "https://$h/healthz -> %{http_code}\n" --resolve "$h:443:$IP" "https://$h/healthz"
  curl -sI --resolve "$h:80:$IP" "http://$h/healthz" | head -3   # expect: 301 + Location: https://$h/healthz
done
curl -s --resolve platform.birdcoder.com:443:$IP \
  -A 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120' \
  https://platform.birdcoder.com/ | grep -oi '<title>[^<]*'   # AI Gateway Console (PC)
curl -s --resolve platform.birdcoder.com:443:$IP \
  -A 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1' \
  https://platform.birdcoder.com/ | grep -oi '<title>[^<]*'   # CloudRouter (H5)
curl -s --resolve platform.birdcoder.com:443:$IP \
  -A 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1' \
  https://platform.birdcoder.com/cashier/s1.smoke | grep -o 'assets/cashier-[^"]*' | head -1
```

Local checks for the cashier edge without deploying:

```bash
python deployments/webserver/customer-managed/birdcoder/cashier-ssr.py --check
python -B -m unittest tests.test_cashier_ssr -v
node apps/sdkwork-cloudrouter-h5/scripts/audit-bundle-budget.mjs \
  apps/sdkwork-cloudrouter-h5/dist/cloud/prod
```
