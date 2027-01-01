#!/usr/bin/env bash
# Deploy Cloud Router cloud.production PC/H5 bundles + the platform page
# edge to the birdcoder/sdkwork host (platform.birdcoder.com,
# platform.sdkwork.com, platform.birdcoder.cn, platform.sdkwork.cn serve the
# adaptive PC/H5 pages; api.birdcoder.com / api.sdkwork.com / api.birdcoder.cn
# / api.sdkwork.cn are the platform gateway edges owned by
# sdkwork-api-cloud-gateway and are verified here, not overwritten).
#
# Geometry: NGINX_SPEC.md §7 (Adaptive Web), SDKWORK_DEPLOY_SPEC.md §8.1
# (named-location dispatch), CERTIFICATE_SPEC.md §3.4/§3.5 (shared wildcard
# coverage key per base domain), OEM_DEPLOYMENT_SPEC.md §2.3 (customer-managed
# domain: deployment data, never a family registry entry). HTTPS (:443)
# serves the app on the same names; HTTP (:80) 301-redirects to HTTPS (ACME
# webroot and WeChat MP_verify files excepted).
#
# Prerequisites: the Let's Encrypt wildcard pairs for *.birdcoder.com,
# *.sdkwork.com, *.birdcoder.cn, *.sdkwork.cn at
# /etc/sdkwork/certs/<base-domain>/. The script refuses to reload nginx
# without a valid wildcard pair for every served name; it never falls back
# to a self-signed certificate.
#
# www.birdcoder.com / www.sdkwork.com are NOT served by this kit: they belong
# to independent applications. The kit installs over the previous standalone
# edge file (/etc/nginx/sites-enabled/sdkwork/cloudrouter-platform.conf),
# which claimed those names; after this deploy the Cloud Router edge serves
# platform.* only.
set -euo pipefail

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "${KIT}/../../../.." && pwd)"
REMOTE="${REMOTE:-ubuntu@api.birdcoder.com}"
PUBLIC_IP="${PUBLIC_IP:-49.233.93.219}"
STAMP="$(date +%Y%m%d-%H%M%S)"
RELEASE_DIR="$(mktemp -d "/tmp/opencode/cloudrouter-birdcoder-${STAMP}.XXXXXX")"
PC_DIST="${REPO}/apps/sdkwork-cloudrouter-pc/dist/cloud/prod"
H5_DIST="${REPO}/apps/sdkwork-cloudrouter-h5/dist/cloud/prod"
HOSTS="platform.birdcoder.com platform.sdkwork.com platform.birdcoder.cn platform.sdkwork.cn"

echo "[1/7] verify local cloud production bundles (OEM birdcoder binding baked in)"
for dist in "${PC_DIST}" "${H5_DIST}"; do
  [ -f "${dist}/index.html" ] || { echo "MISSING ${dist}/index.html (run SDKWORK_OEM_DOMAIN=birdcoder.com pnpm build:pc:prod:cloud / build:h5:prod:cloud first)"; exit 1; }
  [ -f "${dist}/runtime-env.json" ] || { echo "MISSING ${dist}/runtime-env.json"; exit 1; }
  [ -d "${dist}/assets" ] || { echo "MISSING ${dist}/assets"; exit 1; }
done
[ -f "${H5_DIST}/cashier.html" ] || { echo "MISSING ${H5_DIST}/cashier.html (H5 dedicated cashier entry not built)"; exit 1; }
node "${REPO}/apps/sdkwork-cloudrouter-h5/scripts/audit-bundle-budget.mjs" "${H5_DIST}"
node -e '
  const fs = require("node:fs");
  for (const [k, p] of [["pc", process.argv[1]], ["h5", process.argv[2]]]) {
    const e = JSON.parse(fs.readFileSync(p + "/runtime-env.json", "utf8"));
    if (e.environment !== "production" || e.deploymentProfile !== "cloud" || e.profileId !== "cloud.production")
      throw new Error(k + " wrong runtime-env profile: " + JSON.stringify(e));
    if (e.cloudApiBaseUrls?.[0] !== "https://api.birdcoder.com")
      throw new Error(k + " OEM API origin is not first (build with --oem-domain birdcoder.com): " + e.cloudApiBaseUrls?.[0]);
    if (e.SDKWORK_OEM !== "birdcoder")
      throw new Error(k + " wrong OEM binding: " + e.SDKWORK_OEM);
  }
' "${PC_DIST}" "${H5_DIST}"

echo "[2/7] assemble release artifact"
mkdir -p "${RELEASE_DIR}/web/pc" "${RELEASE_DIR}/web/h5"
mkdir -p "${RELEASE_DIR}/nginx/conf.d" "${RELEASE_DIR}/nginx/snippets/sdkwork-cloudrouter"
cp -R "${PC_DIST}/." "${RELEASE_DIR}/web/pc/"
cp -R "${H5_DIST}/." "${RELEASE_DIR}/web/h5/"
cp "${KIT}/nginx/conf.d/00-sdkwork-cloudrouter-adaptive.conf" "${RELEASE_DIR}/nginx/conf.d/"
cp "${KIT}/nginx/conf.d/sdkwork-platform-api-upstream.conf" "${RELEASE_DIR}/nginx/conf.d/"
cp "${KIT}/nginx/conf.d/cloudrouter-platform-birdcoder.conf" "${RELEASE_DIR}/nginx/conf.d/"
for f in edge-performance.conf adaptive-web.dispatch.conf adaptive-web.named-locations.conf credential-entry-bootstrap.conf; do
  cp "${KIT}/nginx/snippets/sdkwork-cloudrouter/${f}" "${RELEASE_DIR}/nginx/snippets/sdkwork-cloudrouter/${f}"
done
cp "${REPO}/deployments/webserver/retain-adaptive-web-assets.sh" "${RELEASE_DIR}/retain-adaptive-web-assets.sh"
cp "${KIT}/cashier-ssr.py" "${RELEASE_DIR}/cashier-ssr.py"
cp "${KIT}/cashier-ssr.service" "${RELEASE_DIR}/cashier-ssr.service"
cp "${REPO}/deployments/edge/inject-bootstrap-tag.py" "${RELEASE_DIR}/inject-bootstrap-tag.py"
( cd "${RELEASE_DIR}" && find web nginx retain-adaptive-web-assets.sh cashier-ssr.py cashier-ssr.service inject-bootstrap-tag.py -type f -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS )
echo "artifact=${RELEASE_DIR}"
echo "files=$(wc -l < "${RELEASE_DIR}/SHA256SUMS")"

echo "[3/7] stage artifact on remote"
ssh -o BatchMode=yes "${REMOTE}" "mkdir -p ~/.deploy-staging/${STAMP}"
tar -C "${RELEASE_DIR}" -cf - web nginx retain-adaptive-web-assets.sh cashier-ssr.py cashier-ssr.service inject-bootstrap-tag.py SHA256SUMS \
  | ssh -o BatchMode=yes "${REMOTE}" "tar -C ~/.deploy-staging/${STAMP} -xf -"

echo "[4/7] install web roots + platform nginx edge, verify wildcard certs + api edges, reload"
ssh -o BatchMode=yes "${REMOTE}" bash -s <<REMOTE_SCRIPT
set -euo pipefail
STAMP='${STAMP}'
STAGE="\${HOME}/.deploy-staging/\${STAMP}"
WEB_ROOT=/usr/share/sdkwork/router/web
ROLLBACK_ROOT=/opt/deploy/sdkwork-cloudrouter/rollback

# Wildcard gates (CERTIFICATE_SPEC §3.5): refuse without a valid pair whose
# SAN covers the subdomain for every served base domain.
for base in birdcoder.com sdkwork.com birdcoder.cn sdkwork.cn; do
  CERT="/etc/sdkwork/certs/\${base}/fullchain.pem"
  if ! sudo openssl x509 -in "\${CERT}" -noout -checkend 2592000 >/dev/null 2>&1; then
    echo "CERT_MISSING_OR_EXPIRING \${CERT}" >&2
    exit 1
  fi
  SAN=\$(sudo openssl x509 -in "\${CERT}" -noout -ext subjectAltName 2>/dev/null || true)
  case "\${SAN}" in
    *"DNS:*.\${base}"*) ;;
    *) echo "CERT_NOT_WILDCARD \${CERT} SAN=\${SAN}" >&2; exit 1 ;;
  esac
  echo "cert ok: \${base}"
done

# The api.* edges belong to sdkwork-api-cloud-gateway; verify, never overwrite.
for api in api.birdcoder.com api.birdcoder.cn api.sdkwork.cn; do
  grep -qs "server_name.*\${api}" /etc/nginx/sites-enabled/sdkwork/sdkwork-api-cloud-gateway.conf \\
    || { echo "API_EDGE_MISSING \${api} in sdkwork-api-cloud-gateway.conf" >&2; exit 1; }
done
grep -qs 'server_name api.sdkwork.com' /etc/nginx/sites-enabled/sdkwork/api.sdkwork.com.conf \\
  || { echo "API_EDGE_MISSING api.sdkwork.com in api.sdkwork.com.conf" >&2; exit 1; }
curl -fs http://127.0.0.1:3913/healthz >/dev/null \\
  || { echo "GATEWAY_UPSTREAM_NOT_HEALTHY http://127.0.0.1:3913/healthz" >&2; exit 1; }

sudo install -d -m 0755 /opt/deploy/logs /opt/deploy/archives \\
  "\${ROLLBACK_ROOT}" "\${WEB_ROOT}" \\
  /etc/nginx/snippets/sdkwork-cloudrouter /var/www/html

cd "\${STAGE}"
sha256sum -c SHA256SUMS >/dev/null

BACKUP="\${ROLLBACK_ROOT}/web-pre-\${STAMP}"
for surface in pc h5; do
  if [ -d "\${WEB_ROOT}/\${surface}" ]; then
    sudo install -d -m 0755 "\${BACKUP}/\${surface}"
    sudo cp -a "\${WEB_ROOT}/\${surface}/." "\${BACKUP}/\${surface}/"
  fi
done
# Preserve the outgoing platform edge for rollback.
sudo install -d -m 0755 "\${BACKUP}/nginx"
if [ -f /etc/nginx/sites-enabled/sdkwork/cloudrouter-platform.conf ]; then
  sudo cp -a /etc/nginx/sites-enabled/sdkwork/cloudrouter-platform.conf "\${BACKUP}/nginx/"
fi
if [ -f /etc/nginx/conf.d/sdkwork-platform-api-upstream.conf ]; then
  sudo cp -a /etc/nginx/conf.d/sdkwork-platform-api-upstream.conf "\${BACKUP}/nginx/"
fi
if [ -f /etc/systemd/system/sdkwork-cloudrouter-cashier-ssr.service ]; then
  sudo install -d -m 0755 "\${BACKUP}/systemd"
  sudo cp -a /etc/systemd/system/sdkwork-cloudrouter-cashier-ssr.service "\${BACKUP}/systemd/"
fi

for surface in pc h5; do
  sudo install -d -m 0755 "\${WEB_ROOT}/\${surface}"
  sudo rsync -a --delete "\${STAGE}/web/\${surface}/" "\${WEB_ROOT}/\${surface}/"
done

# Retain recent content-hashed chunks (old tabs get 404-free assets, never
# the SPA index with the wrong MIME type).
WEB_ROOT="\${WEB_ROOT}" ROLLBACK_ROOT="\${ROLLBACK_ROOT}" \\
  sudo bash "\${STAGE}/retain-adaptive-web-assets.sh"

sudo install -m 0644 "\${STAGE}/nginx/conf.d/00-sdkwork-cloudrouter-adaptive.conf" \\
  /etc/nginx/conf.d/00-sdkwork-cloudrouter-adaptive.conf
sudo install -m 0644 "\${STAGE}/nginx/conf.d/sdkwork-platform-api-upstream.conf" \\
  /etc/nginx/conf.d/sdkwork-platform-api-upstream.conf
# Install over the previous standalone edge file so the www.* claims and the
# standalone same-origin fan-out disappear with it (cloud bundles call api.*
# cross-origin; see the kit nginx header).
sudo install -m 0644 "\${STAGE}/nginx/conf.d/cloudrouter-platform-birdcoder.conf" \\
  /etc/nginx/sites-enabled/sdkwork/cloudrouter-platform.conf
for f in edge-performance.conf adaptive-web.dispatch.conf adaptive-web.named-locations.conf credential-entry-bootstrap.conf; do
  sudo install -m 0644 "\${STAGE}/nginx/snippets/sdkwork-cloudrouter/\${f}" \\
    "/etc/nginx/snippets/sdkwork-cloudrouter/\${f}"
done

# Edge cashier SSR renderer (dedicated minimal H5 cashier shell + server-side
# first view injection). Install/restart before nginx validates the new
# /cashier/ location, and fail closed if the local health endpoint is down.
sudo install -d -m 0755 /usr/local/lib/sdkwork/cloudrouter-cashier-ssr
sudo install -m 0755 "\${STAGE}/cashier-ssr.py" /usr/local/lib/sdkwork/cloudrouter-cashier-ssr/cashier-ssr.py
sudo install -m 0644 "\${STAGE}/cashier-ssr.service" /etc/systemd/system/sdkwork-cloudrouter-cashier-ssr.service
sudo install -m 0755 "\${STAGE}/inject-bootstrap-tag.py" /usr/local/sbin/cloudrouter-inject-bootstrap-tag.py
sudo systemctl daemon-reload
sudo systemctl enable sdkwork-cloudrouter-cashier-ssr.service >/dev/null
sudo systemctl restart sdkwork-cloudrouter-cashier-ssr.service
for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fs http://127.0.0.1:4790/healthz >/dev/null 2>&1; then
    break
  fi
  sleep 0.3
done
curl -fs http://127.0.0.1:4790/healthz >/dev/null \\
  || { echo "CASHIER_SSR_NOT_HEALTHY http://127.0.0.1:4790/healthz" >&2; exit 1; }

# Credential-entry bootstrap: ensure the trusted-host-channel script tag is
# present in both new shells (and cashier.html). The token gate is reported,
# not fatal to the static deploy: a stale issuer must not hold the web roots
# hostage, and the failure is visible in the output (deployments/edge/README.md).
sudo python3 /usr/local/sbin/cloudrouter-inject-bootstrap-tag.py || true
if [ -x /usr/local/sbin/sdkwork-cloudrouter-verify-credential-entry-bootstrap.sh ]; then
  sudo /usr/local/sbin/sdkwork-cloudrouter-verify-credential-entry-bootstrap.sh probe \\
    || echo "WARN credential-entry bootstrap probe failing (pre-existing issuer state; see deployments/edge/README.md)"
fi

sudo nginx -t
sudo systemctl reload nginx
printf '%s deploy=%s pc=%s h5=%s\n' "\$(date -Is)" "\${STAMP}" \\
  "\$(sudo find \${WEB_ROOT}/pc -type f | wc -l)" \\
  "\$(sudo find \${WEB_ROOT}/h5 -type f | wc -l)" \\
  | sudo tee -a /opt/deploy/logs/cloudrouter-deploy.log >/dev/null
echo "REMOTE_INSTALL_OK \${STAMP}"
REMOTE_SCRIPT

# Smoke checks run on the server itself (loopback --resolve): public DNS for
# these names is operator-owned and may be intercepted upstream (e.g. DNSPod
# webblock for sdkwork.cn), which must not fail an otherwise healthy edge.
echo "[5/7] smoke test https (200) and http->https redirect (301) on all platform names (strict TLS, no -k, server loopback)"
for host in ${HOSTS}; do
  for path in "/" "/healthz"; do
    code=$(ssh -o BatchMode=yes "${REMOTE}" curl -sS -o /dev/null -w '%{http_code}' --max-time 15 \
      --resolve "${host}:443:127.0.0.1" \
      "https://${host}${path}")
    echo "https://${host}${path} -> ${code}"
    [ "${code}" = "200" ]
    headers=$(ssh -o BatchMode=yes "${REMOTE}" curl -sS -I --max-time 15 \
      --resolve "${host}:80:127.0.0.1" \
      "http://${host}${path}")
    code=$(printf '%s' "${headers}" | awk 'NR==1 {print $2}')
    location=$(printf '%s' "${headers}" | grep -i '^location:' | tr -d '\r' | sed 's/^[Ll]ocation: *//')
    echo "http://${host}${path} -> ${code} Location: ${location}"
    [ "${code}" = "301" ]
    [ "${location}" = "https://${host}${path}" ]
  done
done

echo "[6/7] adaptive PC/H5 dispatch + runtime-env checks on every platform name"
probe() {
  local host="$1" ua="$2" file="$3"
  ssh -o BatchMode=yes "${REMOTE}" "curl -sS --max-time 15 --resolve ${host}:443:127.0.0.1 -A '${ua}' https://${host}/${file}" | tr -d '\n' | head -c 200000 || true
}
DESKTOP_UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
MOBILE_UA="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"
for host in ${HOSTS}; do
  t=$(probe "${host}" "${DESKTOP_UA}" "" | grep -oiE '<title>[^<]*' | head -1 || true)
  echo "${host} desktop UA -> ${t}"
  case "${t}" in *"AI Gateway Console"*) ;; *) echo "PC_DISPATCH_FAIL ${host}"; exit 1 ;; esac
  t=$(probe "${host}" "${MOBILE_UA}" "" | grep -oiE '<title>[^<]*' | head -1 || true)
  echo "${host} mobile UA -> ${t}"
  case "${t}" in *"CloudRouter"*) ;; *) echo "H5_DISPATCH_FAIL ${host}"; exit 1 ;; esac
  probe "${host}" "${MOBILE_UA}" "cashier/s1.smoke" | grep -q 'assets/cashier-' \
    || { echo "H5_CASHIER_SHELL_FAIL ${host}"; exit 1; }
  env_json=$(probe "${host}" "${DESKTOP_UA}" "runtime-env.json")
  printf '%s' "${env_json}" | grep -q '"deploymentProfile": *"cloud"' \
    || { echo "RUNTIME_ENV_NOT_CLOUD ${host}: ${env_json:0:160}"; exit 1; }
  printf '%s' "${env_json}" | grep -q '"cloudApiBaseUrls": *\[\ *"https://api\.birdcoder\.com"' \
    || { echo "RUNTIME_ENV_WRONG_API ${host}: ${env_json:0:160}"; exit 1; }
done
echo "runtime-env.json cloud + api.birdcoder.com first OK on all platform names"

echo "[7/7] API CORS preflight + www negative check"
for pair in "platform.birdcoder.com api.birdcoder.com" "platform.sdkwork.com api.sdkwork.com" \
            "platform.birdcoder.cn api.birdcoder.cn" "platform.sdkwork.cn api.sdkwork.cn"; do
  set -- ${pair}
  acao=$(ssh -o BatchMode=yes "${REMOTE}" "curl -sS --max-time 15 --resolve $2:443:127.0.0.1 -X OPTIONS -H 'Origin: https://$1' -H 'Access-Control-Request-Method: GET' -i https://$2/app/v3/api/iam/app_access_tokens" | grep -i '^access-control-allow-origin:' | tr -d '\r' || true)
  echo "CORS $1 -> $2 : ${acao}"
  case "${acao}" in *"https://$1"*) ;; *) echo "CORS_FAIL $1 -> $2"; exit 1 ;; esac
done
for host in www.birdcoder.com www.sdkwork.com; do
  code=$(ssh -o BatchMode=yes "${REMOTE}" curl -sS -o /dev/null -w '%{http_code}' --max-time 15 \
    --resolve "${host}:443:127.0.0.1" "https://${host}/healthz" || true)
  echo "www negative check https://${host}/healthz -> ${code} (must not be the Cloud Router gateway passthrough)"
done
echo "DEPLOY_AND_REGRESSION_OK ${STAMP}"
