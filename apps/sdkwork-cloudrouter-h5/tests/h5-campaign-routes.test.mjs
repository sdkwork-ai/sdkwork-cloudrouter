/**
 * Campaign landing URL-path contract for the Cloud Router H5 renderer.
 *
 * The marketing admin console prints a QR code for
 * `{deployment domain}/campaigns/{campaignId}`. The phone that scans it lands on
 * the H5 renderer, so the H5 app MUST mount exactly the PC renderer's route from
 * the same shared contract (`@sdkwork/promotion-pc-coupon/campaign-path`), never
 * a local copy of the path.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const H5_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return readFileSync(path.join(H5_ROOT, relativePath), 'utf8');
}

test('the H5 app mounts the shared campaign route outside the console shell', () => {
  const appSource = read('src/App.tsx');
  assert.ok(
    appSource.includes("from '@sdkwork/promotion-pc-coupon/campaign-path'"),
    'the campaign path must come from the shared contract package',
  );
  assert.ok(
    appSource.includes('<Route path={PROMOTION_CAMPAIGN_ROUTE_PATH} element={<CampaignDetailRoute />} />'),
    'the H5 renderer must mount the shared campaign route pattern',
  );
  // The route must not be reintroduced as a local literal that could drift from
  // the PC renderer and the QR-code link.
  assert.ok(
    !appSource.includes('path="/campaigns/'),
    'the campaign route must not be a local path literal',
  );
});

test('the campaign package exports the shared path contract', () => {
  const packageJson = JSON.parse(
    read('node_modules/@sdkwork/promotion-pc-coupon/package.json'),
  );
  assert.equal(
    packageJson.exports['./campaign-path'].import,
    './src/campaign/campaign-path.ts',
  );
});

test('the campaign route page shares one implementation for PC and H5', () => {
  const routeSource = read('src/routes/CampaignRoutes.tsx');
  assert.ok(
    routeSource.includes("from '@sdkwork/promotion-pc-coupon/campaign'"),
    'the H5 route must render the shared promotion campaign page',
  );
  assert.ok(
    routeSource.includes('variant="mobile"'),
    'the H5 route must request the mobile layout',
  );
  assert.ok(
    !routeSource.includes('<Route'),
    'the H5 route file must not declare its own route path',
  );
});
