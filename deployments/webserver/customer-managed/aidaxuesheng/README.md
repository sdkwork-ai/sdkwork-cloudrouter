# Cloud Router — aidaxuesheng customer-managed edge (cloud.production)

Deployment kit for serving the Cloud Router PC/H5 **cloud** production
bundles for the OEM binding `aidaxuesheng` on `aidaxuesheng.com`
(OEM_DEPLOYMENT_SPEC.md §2.1/§3/§4: `aidaxuesheng.com` is a
framework-registered brand base, declared first in
`etc/brand-domains.json` `bases`/`primary` and bound by
`etc/oem/aidaxuesheng/oem.json` — the catalog default). Builds still select a
binding only by domain: pass `--oem-domain aidaxuesheng.com` (or set
`SDKWORK_OEM_DOMAIN=aidaxuesheng.com`); the catalog default is never a release
selection.

| Name | Role | Served by |
| --- | --- | --- |
| `https://platform.aidaxuesheng.com` | Page edge (maps the `router.*` role) | This kit: nginx adaptive PC/H5 static edge; HTTP 301-redirects to HTTPS (ACME webroot excepted), HTTPS carries HSTS |
| `https://api.aidaxuesheng.com` | Platform API gateway (maps the `api.*` role) | `sdkwork-api-cloud-gateway` production container (host port 3913, verified only — never deployed by this kit); its nginx edge (`/etc/nginx/conf.d/api-aidaxuesheng.conf`) is installed by this kit for the HTTP->HTTPS redirect/HSTS and backed up before replacement |
| `aidaxuesheng.com`, `www.aidaxuesheng.com` | Existing education site | Untouched by this kit (covered by the same wildcard certificate) |

Device class on `platform.*` decides the surface (SDKWORK_DEPLOY_SPEC.md
§8.1 / NGINX_SPEC.md §7): desktop UA → PC bundle
(`apps/sdkwork-cloudrouter-pc/dist/cloud/prod`), mobile UA /
`Sec-CH-UA-Mobile: ?1` → H5 bundle (`apps/sdkwork-cloudrouter-h5/dist/cloud/prod`).
There is no per-surface hostname.

## Build (enhanced: typecheck included)

The OEM env configuration is the committed binding
(`etc/oem/aidaxuesheng/oem.json`) plus the materialized profiles it
produces. After any binding change, re-materialize (highest-precedence
OEM layer — topology first, then client env, per
OEM_DEPLOYMENT_SPEC.md §2.5.3 step 4 / §5):

```bash
cd sdkwork-cloudrouter
SDKWORK_OEM_DOMAIN=aidaxuesheng.com node ../sdkwork-specs/tools/materialize-topology-env.mjs --root .
SDKWORK_OEM_DOMAIN=aidaxuesheng.com node ../sdkwork-specs/tools/materialize-client-env.mjs --root .
node ../sdkwork-specs/tools/check-oem-binding-standard.mjs --root . --all --require-materialized
node ../sdkwork-specs/tools/check-brand-domains.mjs --root .
```

Build both surfaces with the binding selected. The build bakes the
OEM identity into the runtime-env documents (`SDKWORK_OEM`,
`SDKWORK_OEM_BINDING_SHA256`, `SDKWORK_BRAND_NAME`) and replaces every
`*ApiBaseUrl` origin with the binding's single production origin
`https://api.aidaxuesheng.com` (OEM_DEPLOYMENT_SPEC.md §5) — no
post-build rebind step exists or is needed
(`rebind-runtime-env.mjs` remains only as a legacy fallback for
non-OEM canonical bundles):

```bash
NODE_OPTIONS="--require /opt/source/sdkwork-space/.deploy-aidaxuesheng/tools/fs-copy-fallback.cjs" \
  node ../sdkwork-specs/tools/build-browser-client.mjs --root . --architecture pc --environment prod --deployment-profile cloud --oem-domain aidaxuesheng.com
NODE_OPTIONS="--require /opt/source/sdkwork-space/.deploy-aidaxuesheng/tools/fs-copy-fallback.cjs" \
  node ../sdkwork-specs/tools/build-browser-client.mjs --root . --architecture h5 --environment prod --deployment-profile cloud --oem-domain aidaxuesheng.com
```

(With `aidaxuesheng` as the catalog default, the canonical
`pnpm build:pc:prod:cloud -- --oem-domain aidaxuesheng.com` /
`pnpm build:h5:prod:cloud -- --oem-domain aidaxuesheng.com` scripts select
the same binding; a cloud build requires the explicit domain.)

## Deploy + regression (one command)

```bash
bash deployments/webserver/customer-managed/aidaxuesheng/deploy-cloudrouter-cloud.sh
```

The script verifies the bundles and the wildcard certificate gate, stages
a checksummed artifact on `ubuntu@api.aidaxuesheng.com`, backs up the
outgoing web roots to `/opt/deploy/sdkwork-cloudrouter/rollback/web-pre-<stamp>/`,
swaps `/usr/share/sdkwork/router/web/{pc,h5}` wholesale, retains recent
hashed chunks (`retain-adaptive-web-assets.sh`), installs the nginx files
below, runs `nginx -t`, reloads, and smokes HTTP+HTTPS, PC/H5 dispatch and
`runtime-env.json`. Rollback = restore the `web-pre-<stamp>` web roots and
reload nginx.

nginx install map (additive; no other site on the edge is touched):

| Kit file | Server path |
| --- | --- |
| `nginx/conf.d/00-sdkwork-cloudrouter-adaptive.conf` | `/etc/nginx/conf.d/00-sdkwork-cloudrouter-adaptive.conf` |
| `nginx/conf.d/cloudrouter-platform-aidaxuesheng.conf` | `/etc/nginx/sites-enabled/cloudrouter-platform-aidaxuesheng.conf` |
| `nginx/snippets/sdkwork-cloudrouter/*.conf` | `/etc/nginx/snippets/sdkwork-cloudrouter/` |
| `nginx/conf.d/api-aidaxuesheng.conf` | `/etc/nginx/conf.d/api-aidaxuesheng.conf` (previous file backed up under the rollback `web-pre-<stamp>/nginx/`; the gateway container/upstream is untouched) |

## Manual configuration (operator-owned)

### 1. DNS

```text
api.aidaxuesheng.com       A  43.142.122.230
platform.aidaxuesheng.com  A  43.142.122.230   (or CNAME to api.aidaxuesheng.com)
```

(DNS was out of scope for the 2026-12-14 deployment; verify locally with
`curl --resolve <name>:443:43.142.122.230` until the records propagate.)

### 2. Wildcard certificate (Let's Encrypt, DNS-01)

One wildcard per suffix (CERTIFICATE_SPEC.md §3.5), coverage key
`aidaxuesheng.com`, published at
`/etc/sdkwork/certs/aidaxuesheng.com/{fullchain,privkey,chain}.pem`.
Re-issue/renew on the server with the canonical tool
(`../sdkwork-specs/bin/cert-generate.sh --domain '*.aidaxuesheng.com' --ca acme --dns-provider manual --email <ops-email>`),
publishing both `_acme-challenge` TXT values lego prints (wildcard +
apex). The currently installed pair (issued 2026-12-14 via DNS-01,
`DNS:*.aidaxuesheng.com, DNS:aidaxuesheng.com`, valid to 2027-03-14) is
renewed by the host renewal hook; after any renewal run
`sudo systemctl reload nginx` and re-check the SAN. HTTP-01 single-name
certificates are the fallback only (the kit nginx configs already carry
the `/.well-known/acme-challenge/` webroot).

### 3. Gateway CORS for the page origin (**not** done by this kit)

Browser calls from `platform.*` to `api.*` are cross-origin. The gateway
deployment must allow the page origin, e.g. in the
`sdkwork-api-cloud-gateway` production bundle environment:

```text
SDKWORK_CORS_ALLOWED_ORIGINS=...,https://platform.aidaxuesheng.com
```

(HTTP now 301-redirects to HTTPS on both names, so the browser origin is
always HTTPS; alternative: add `aidaxuesheng.com` to
`SDKWORK_CORS_SUBDOMAIN_BASE_DOMAINS` per CORS_SPEC.md §5.2.) Apply through
the gateway's own `bin/` config/deploy entrypoints and verify with a
preflight (`OPTIONS` with `Origin: https://platform.aidaxuesheng.com`
must return `access-control-allow-origin`).

## Regression checks

```bash
IP=43.142.122.230
for h in platform.aidaxuesheng.com api.aidaxuesheng.com; do
  curl -s -o /dev/null -w "http://$h/healthz -> %{http_code} %{redirect_url}\n" --resolve "$h:80:$IP" "http://$h/healthz"   # expect 301 https://$h/healthz
  curl -s -o /dev/null -w "https://$h/healthz -> %{http_code}\n" --resolve "$h:443:$IP" "https://$h/healthz"           # expect 200
done
curl -s --resolve platform.aidaxuesheng.com:443:$IP \
  -A 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120' \
  https://platform.aidaxuesheng.com/ | grep -oi '<title>[^<]*'   # AI Gateway Console (PC)
curl -s --resolve platform.aidaxuesheng.com:443:$IP \
  -A 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1' \
  https://platform.aidaxuesheng.com/ | grep -oi '<title>[^<]*'   # CloudRouter (H5)
curl -s --resolve platform.aidaxuesheng.com:443:$IP https://platform.aidaxuesheng.com/runtime-env.json | head -c 400
echo | openssl s_client -connect $IP:443 -servername platform.aidaxuesheng.com 2>/dev/null \
  | openssl x509 -noout -subject -dates -ext subjectAltName
```
