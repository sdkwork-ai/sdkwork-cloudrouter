#!/usr/bin/env bash
# Deploy Cloud Router cloud.production PC/H5 bundles + the platform page
# edge to the aidaxuesheng server (platform.aidaxuesheng.com serves the
# adaptive PC/H5 pages; api.aidaxuesheng.com is the platform gateway edge
# owned by sdkwork-api-cloud-gateway — this kit installs only its nginx
# edge file (HTTP->HTTPS redirect + HSTS); it never deploys/replaces the
# gateway container or its upstream on 127.0.0.1:3913).
#
# Geometry: NGINX_SPEC.md §7 (Adaptive Web), SDKWORK_DEPLOY_SPEC.md §8.1
# (named-location dispatch), CERTIFICATE_SPEC.md §3.4/§3.5 (customer-managed
# wildcard coverage key), OEM_DEPLOYMENT_SPEC.md §2.3 (customer-managed
# domain: deployment data, never a family registry entry). HTTP (:80, ACME
# webroot excepted) permanently redirects to HTTPS (:443) on both names;
# HTTPS carries HSTS.
#
# Prerequisite: the Let's Encrypt wildcard pair for *.aidaxuesheng.com at
# /etc/sdkwork/certs/aidaxuesheng.com/ (see README.md in this directory).
# The script refuses to reload nginx without a valid wildcard pair; it
# never falls back to a self-signed certificate.
set -euo pipefail

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "${KIT}/../../../.." && pwd)"
REMOTE="${REMOTE:-ubuntu@api.aidaxuesheng.com}"
PUBLIC_IP="${PUBLIC_IP:-43.142.122.230}"
STAMP="$(date +%Y%m%d-%H%M%S)"
RELEASE_DIR="$(mktemp -d "/tmp/opencode/cloudrouter-aidaxuesheng-${STAMP}.XXXXXX")"
PC_DIST="${REPO}/apps/sdkwork-cloudrouter-pc/dist/cloud/prod"
H5_DIST="${REPO}/apps/sdkwork-cloudrouter-h5/dist/cloud/prod"

echo "[1/6] verify local cloud production bundles (OEM aidaxuesheng binding baked in)"
for dist in "${PC_DIST}" "${H5_DIST}"; do
  [ -f "${dist}/index.html" ] || { echo "MISSING ${dist}/index.html (run pnpm build:pc:prod:cloud / build:h5:prod:cloud first)"; exit 1; }
  [ -f "${dist}/runtime-env.json" ] || { echo "MISSING ${dist}/runtime-env.json"; exit 1; }
  [ -d "${dist}/assets" ] || { echo "MISSING ${dist}/assets"; exit 1; }
done
node -e '
  const fs = require("node:fs");
  for (const [k, p] of [["pc", process.argv[1]], ["h5", process.argv[2]]]) {
    const e = JSON.parse(fs.readFileSync(p + "/runtime-env.json", "utf8"));
    if (e.environment !== "production" || e.deploymentProfile !== "cloud" || e.profileId !== "cloud.production")
      throw new Error(k + " wrong runtime-env profile: " + JSON.stringify(e));
    if (e.cloudApiBaseUrls?.[0] !== "https://api.aidaxuesheng.com")
      throw new Error(k + " customer API origin is not first (build with --oem-domain aidaxuesheng.com): " + e.cloudApiBaseUrls?.[0]);
  }
' "${PC_DIST}" "${H5_DIST}"

echo "[2/6] assemble release artifact"
mkdir -p "${RELEASE_DIR}/web/pc" "${RELEASE_DIR}/web/h5"
mkdir -p "${RELEASE_DIR}/nginx/conf.d" "${RELEASE_DIR}/nginx/snippets/sdkwork-cloudrouter"
cp -R "${PC_DIST}/." "${RELEASE_DIR}/web/pc/"
cp -R "${H5_DIST}/." "${RELEASE_DIR}/web/h5/"
cp "${KIT}/nginx/conf.d/00-sdkwork-cloudrouter-adaptive.conf" "${RELEASE_DIR}/nginx/conf.d/"
cp "${KIT}/nginx/conf.d/cloudrouter-platform-aidaxuesheng.conf" "${RELEASE_DIR}/nginx/conf.d/"
cp "${KIT}/nginx/conf.d/api-aidaxuesheng.conf" "${RELEASE_DIR}/nginx/conf.d/"
for f in edge-performance.conf adaptive-web.dispatch.conf adaptive-web.named-locations.conf; do
  cp "${KIT}/nginx/snippets/sdkwork-cloudrouter/${f}" "${RELEASE_DIR}/nginx/snippets/sdkwork-cloudrouter/${f}"
done
cp "${REPO}/deployments/webserver/retain-adaptive-web-assets.sh" "${RELEASE_DIR}/retain-adaptive-web-assets.sh"
( cd "${RELEASE_DIR}" && find web nginx retain-adaptive-web-assets.sh -type f -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS )
echo "artifact=${RELEASE_DIR}"
echo "files=$(wc -l < "${RELEASE_DIR}/SHA256SUMS")"

echo "[3/6] stage artifact on remote"
ssh -o BatchMode=yes "${REMOTE}" "mkdir -p ~/.deploy-staging/${STAMP}"
tar -C "${RELEASE_DIR}" -cf - web nginx retain-adaptive-web-assets.sh SHA256SUMS \
  | ssh -o BatchMode=yes "${REMOTE}" "tar -C ~/.deploy-staging/${STAMP} -xf -"

echo "[4/6] install web roots + platform nginx edge, verify wildcard cert + api edge, reload"
ssh -o BatchMode=yes "${REMOTE}" bash -s <<REMOTE_SCRIPT
set -euo pipefail
STAMP='${STAMP}'
STAGE="\${HOME}/.deploy-staging/\${STAMP}"
WEB_ROOT=/usr/share/sdkwork/router/web
ROLLBACK_ROOT=/opt/deploy/sdkwork-cloudrouter/rollback
CERT=/etc/sdkwork/certs/aidaxuesheng.com/fullchain.pem

# Wildcard gate (CERTIFICATE_SPEC §3.5): refuse without a valid pair whose
# SAN covers *.aidaxuesheng.com. Issue first (see README.md), then rerun.
if ! sudo openssl x509 -in "\${CERT}" -noout -checkend 2592000 >/dev/null 2>&1; then
  echo "CERT_MISSING_OR_EXPIRING \${CERT}" >&2
  exit 1
fi
SAN=\$(sudo openssl x509 -in "\${CERT}" -noout -ext subjectAltName 2>/dev/null || true)
case "\${SAN}" in
  *DNS:\*.aidaxuesheng.com*) ;;
  *) echo "CERT_NOT_WILDCARD \${CERT} SAN=\${SAN}" >&2; exit 1 ;;
esac

# The gateway container/upstream is verified, never deployed here; only its
# nginx edge file is installed below (backup first, rollback covers it).
grep -qs 'server_name api.aidaxuesheng.com' /etc/nginx/conf.d/api-aidaxuesheng.conf \
  || { echo "API_EDGE_MISSING /etc/nginx/conf.d/api-aidaxuesheng.conf" >&2; exit 1; }
curl -fs http://127.0.0.1:3913/healthz >/dev/null \
  || { echo "GATEWAY_UPSTREAM_NOT_HEALTHY http://127.0.0.1:3913/healthz" >&2; exit 1; }

sudo install -d -m 0755 /opt/deploy/logs /opt/deploy/archives \\
  "\${ROLLBACK_ROOT}" "\${WEB_ROOT}" \\
  /etc/nginx/snippets/sdkwork-cloudrouter /var/www/html

cd "\${STAGE}"
sha256sum -c SHA256SUMS >/dev/null

BACKUP="\${ROLLBACK_ROOT}/web-pre-\${STAMP}"
# Back up the outgoing api edge file so the HTTP->HTTPS redirect is reversible.
sudo install -d -m 0755 "\${BACKUP}/nginx"
sudo cp -a /etc/nginx/conf.d/api-aidaxuesheng.conf "\${BACKUP}/nginx/api-aidaxuesheng.conf" 2>/dev/null || true
sudo cp -a /etc/nginx/sites-enabled/cloudrouter-platform-aidaxuesheng.conf "\${BACKUP}/nginx/" 2>/dev/null || true
for surface in pc h5; do
  if [ -d "\${WEB_ROOT}/\${surface}" ]; then
    sudo install -d -m 0755 "\${BACKUP}/\${surface}"
    sudo cp -a "\${WEB_ROOT}/\${surface}/." "\${BACKUP}/\${surface}/"
  fi
done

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
sudo install -m 0644 "\${STAGE}/nginx/conf.d/cloudrouter-platform-aidaxuesheng.conf" \\
  /etc/nginx/sites-enabled/cloudrouter-platform-aidaxuesheng.conf
sudo install -m 0644 "\${STAGE}/nginx/conf.d/api-aidaxuesheng.conf" \\
  /etc/nginx/conf.d/api-aidaxuesheng.conf
for f in edge-performance.conf adaptive-web.dispatch.conf adaptive-web.named-locations.conf; do
  sudo install -m 0644 "\${STAGE}/nginx/snippets/sdkwork-cloudrouter/\${f}" \\
    "/etc/nginx/snippets/sdkwork-cloudrouter/\${f}"
done

sudo nginx -t
sudo systemctl reload nginx
printf '%s deploy=%s pc=%s h5=%s\n' "\$(date -Is)" "\${STAMP}" \\
  "\$(sudo find \${WEB_ROOT}/pc -type f | wc -l)" \\
  "\$(sudo find \${WEB_ROOT}/h5 -type f | wc -l)" \\
  | sudo tee -a /opt/deploy/logs/cloudrouter-deploy.log >/dev/null
echo "REMOTE_INSTALL_OK \${STAMP}"
REMOTE_SCRIPT

echo "[5/6] smoke test http->https redirect and https on both names (strict TLS, no -k)"
for host in platform.aidaxuesheng.com api.aidaxuesheng.com; do
  path="/"
  [ "${host}" = "api.aidaxuesheng.com" ] && path="/healthz"
  # Retry briefly: a graceful nginx reload can still be drained by an old
  # worker serving the previous (pre-redirect) configuration.
  out=""
  for attempt in 1 2 3 4 5; do
    out=$(curl -sS -o /dev/null -w '%{http_code} %{redirect_url}' --max-time 15 \
      --resolve "${host}:80:${PUBLIC_IP}" "http://${host}${path}")
    [ "${out}" = "301 https://${host}${path}" ] && break
    sleep 2
  done
  echo "http://${host}${path} -> ${out}"
  [ "${out}" = "301 https://${host}${path}" ] || { echo "HTTP_REDIRECT_FAIL ${host}"; exit 1; }
  code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 \
    --resolve "${host}:443:${PUBLIC_IP}" "https://${host}${path}")
  echo "https://${host}${path} -> ${code}"
  [ "${code}" = "200" ]
  curl -sS --max-time 15 --resolve "${host}:443:${PUBLIC_IP}" -D - -o /dev/null "https://${host}${path}" \
    | grep -qi '^strict-transport-security:' || { echo "HSTS_MISSING ${host}"; exit 1; }
done

echo "[6/6] adaptive PC/H5 dispatch + runtime-env checks"
probe() {
  local ua="$1" file="$2"
  curl -sS --max-time 15 --resolve "platform.aidaxuesheng.com:443:${PUBLIC_IP}" \
    -A "${ua}" "https://platform.aidaxuesheng.com/${file}" | tr -d '\n' | head -c 200000 || true
}
t=$(probe "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36" "" | grep -oiE '<title>[^<]*' | head -1 || true)
echo "desktop UA -> ${t}"
case "${t}" in *"AI Gateway Console"*) ;; *) echo "PC_DISPATCH_FAIL"; exit 1 ;; esac
t=$(probe "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1" "" | grep -oiE '<title>[^<]*' | head -1 || true)
echo "mobile UA  -> ${t}"
case "${t}" in *"CloudRouter"*) ;; *) echo "H5_DISPATCH_FAIL"; exit 1 ;; esac
for ua in "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36" \
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"; do
  env_json=$(probe "${ua}" "runtime-env.json")
  printf '%s' "${env_json}" | grep -q '"deploymentProfile": *"cloud"' \
    || { echo "RUNTIME_ENV_NOT_CLOUD: ${env_json:0:160}"; exit 1; }
  printf '%s' "${env_json}" | grep -q '"cloudApiBaseUrls": *\[\ *"https://api\.aidaxuesheng\.com"' \
    || { echo "RUNTIME_ENV_WRONG_API: ${env_json:0:160}"; exit 1; }
done
echo "runtime-env.json cloud + api.aidaxuesheng.com first OK"
echo "DEPLOY_AND_REGRESSION_OK ${STAMP}"
