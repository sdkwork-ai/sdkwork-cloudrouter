/**
 * Cashier performance architecture regressions.
 *
 * - the standalone cashier entry stays framework-free and out of the console
 *   graph (no React/react-router/i18next/order-mobile UI barrel);
 * - the H5 shell lazy-loads auth/order/membership/community runtimes;
 * - HTML boot shaping (deferred bootstrap token, runtime-env preload, SSR
 *   markers) and the edge SSR service/nginx/deploy wiring remain present.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ROOT, '../..');

function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
}

function readRepo(relativePath) {
  return fs.readFileSync(path.join(REPO, relativePath), 'utf8');
}

test('the standalone cashier entry does not import the console/framework graph', () => {
  const entry = read('src/cashier-main.ts');
  assert.doesNotMatch(entry, /from ['"]react['"]/u);
  assert.doesNotMatch(entry, /from ['"]react-dom/u);
  assert.doesNotMatch(entry, /from ['"]react-router/u);
  assert.doesNotMatch(entry, /from ['"]react-i18next/u);
  assert.doesNotMatch(entry, /order-mobile-react-orders/u);
  assert.match(entry, /@sdkwork\/cloudrouter-h5-orders\/standalone/u);
  assert.match(entry, /initCloudRouterH5OrderAppSdkClient/u);

  const controller = read('packages/sdkwork-cloudrouter-h5-orders/src/standalone/mountStandaloneCashier.ts');
  assert.doesNotMatch(controller, /from ['"]react['"]/u);
  assert.doesNotMatch(controller, /from ['"]react-router/u);
  assert.doesNotMatch(controller, /order-mobile-react-orders/u);
  assert.match(controller, /mountStandaloneCashier|resolveCashierPhaseFromView/u);
  assert.match(controller, /loadStandaloneCashierStatus/u);
});

test('the cashier shell carries SSR outlet markers and critical loading styles', () => {
  const html = read('cashier.html');
  assert.match(html, /SDKWORK_CASHIER_SSR_START/u);
  assert.match(html, /SDKWORK_CASHIER_SSR_END/u);
  assert.match(html, /rel="preload"[^>]+runtime-env\.json/u);
  assert.match(html, /cr-cashier-fallback/u);
  assert.match(html, /\/src\/cashier-main\.ts/u);
});

test('the cashier stylesheet only scans the cashier sources', () => {
  const css = read('src/cashier.css');
  assert.match(css, /@import "tailwindcss" source\(none\);/u);
  assert.match(css, /AnonymousCashierPage\.tsx/u);
  assert.match(css, /CashierEntryErrorPage\.tsx/u);
  assert.doesNotMatch(css, /sdkwork-community-mobile-react-community/u);
  assert.doesNotMatch(css, /sdkwork-iam-h5-auth/u);
});

test('Vite builds the main and cashier entries and precompresses assets', () => {
  const config = read('vite.config.ts');
  assert.match(config, /cashier: path\.resolve\(__dirname, 'cashier\.html'\)/u);
  assert.match(config, /cloudrouterH5PerformanceHtmlPlugin/u);
  assert.match(config, /cloudrouterH5PrecompressPlugin/u);
  assert.match(config, /gzipSync/u);
  assert.match(config, /brotliCompressSync/u);
});

test('H5 boot lazily loads auth, order, membership, messages, playground and community runtimes', () => {
  const providers = read('src/providers/AppProviders.tsx');
  assert.match(providers, /import\('\.\.\/bootstrap\/iamAuth\.js'\)/u);
  assert.match(providers, /routeNeedsIamAuth/u);
  const sdkClients = read('src/bootstrap/sdkClients.ts');
  assert.match(sdkClients, /ensureCloudRouterH5OrderRuntime/u);
  assert.match(sdkClients, /ensureCloudRouterH5MembershipRuntime/u);
  assert.match(sdkClients, /ensureCloudRouterH5MessagesRuntime/u);
  assert.match(sdkClients, /ensureCloudRouterH5PlaygroundRuntime/u);
  const runtime = read('src/bootstrap/runtime.ts');
  assert.match(runtime, /ensureCloudRouterH5CommunityRuntime/u);
  const app = read('src/App.tsx');
  assert.match(app, /lazyNamed/u);
  assert.match(app, /ensureCloudRouterH5MembershipRuntime/u);
  assert.match(app, /ensureCloudRouterH5CommunityRuntime/u);
  assert.match(app, /ensureCloudRouterH5OrderRuntime/u);
});

test('the cashier bootstrap parser accepts only whitelisted view fields', async () => {
  const module = await import('../src/commerce/cashierBootstrap.ts');
  const parsed = module.parseCashierBootstrap(JSON.stringify({
    view: {
      orderId: 'ord-1',
      subject: 'membership',
      amount: '100',
      currencyCode: 'CNY',
      status: 'pending_payment',
      payable: true,
      allowedMethods: ['wechat_h5'],
      ownerUserId: 'must-not-leak',
      phone: '13800000000',
    },
  }));
  assert.ok(parsed);
  assert.equal(parsed.view.amount, '100');
  assert.equal(parsed.view.ownerUserId, undefined);
  assert.equal(parsed.view.phone, undefined);
  assert.deepEqual(parsed.view.allowedMethods, ['wechat_h5']);
  assert.equal(module.parseCashierBootstrap('not-json'), null);
  assert.equal(module.parseCashierBootstrap('{"view":{"payable":"yes","status":"x"}}'), null);
});

test('standalone browser helpers keep the provider environment/title contract', async () => {
  const browser = await import(
    '../packages/sdkwork-cloudrouter-h5-orders/src/standalone/browser.ts'
  );
  assert.equal(browser.detectPaymentEnvironment('MicroMessenger/8.0 Mobile'), 'wechat');
  assert.equal(browser.detectPaymentEnvironment('AlipayClient/10'), 'alipay');
  assert.equal(browser.detectPaymentEnvironment('Mozilla/5.0'), 'browser');
  assert.equal(browser.isMobileDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)'), true);
  assert.equal(browser.isMobileDevice('Mozilla/5.0 (Windows NT 10.0)'), false);
  assert.equal(
    browser.localizeOrderTitle('membership', (key, fallback) => (
      key === 'orders.subject_membership' ? '会员订阅' : fallback
    )),
    '会员订阅',
  );
  assert.equal(browser.localizeOrderTitle('黄金会员月卡', () => 'ignored'), '黄金会员月卡');
});

test('the edge cashier SSR service and nginx/deploy wiring stay present', () => {
  const ssr = readRepo('deployments/webserver/customer-managed/birdcoder/cashier-ssr.py');
  assert.match(ssr, /SDKWORK_CASHIER_SSR_START/u);
  assert.match(ssr, /Cache-Control", "no-store"/u);
  assert.match(ssr, /fetch_cashier_view/u);
  assert.match(ssr, /filter_view/u);
  assert.match(ssr, /resolve_api_host/u);

  const named = readRepo(
    'deployments/webserver/customer-managed/birdcoder/nginx/snippets/sdkwork-cloudrouter/adaptive-web.named-locations.conf',
  );
  assert.match(named, /location ~ \^\/cashier\/\[\^\/\]\+\/\?\$/u);
  assert.match(named, /proxy_pass http:\/\/127\.0\.0\.1:4790/u);
  assert.match(named, /@h5_cashier_static/u);

  const perf = readRepo(
    'deployments/webserver/customer-managed/birdcoder/nginx/snippets/sdkwork-cloudrouter/edge-performance.conf',
  );
  assert.match(perf, /gzip_static on/u);
  assert.match(perf, /rel=preconnect/u);

  const deploy = readRepo('deployments/webserver/customer-managed/birdcoder/deploy-cloudrouter-cloud.sh');
  assert.match(deploy, /cashier\.html/u);
  assert.match(deploy, /cashier-ssr\.py/u);
  assert.match(deploy, /sdkwork-cloudrouter-cashier-ssr\.service/u);
  assert.match(deploy, /audit-bundle-budget\.mjs/u);

  const inject = readRepo('deployments/edge/inject-bootstrap-tag.py');
  assert.match(inject, /<script defer src="\/__sdkwork\/credential-entry-bootstrap\.js"><\/script>/u);
  assert.match(inject, /h5\/cashier\.html/u);
});
