// 活动二维码链接契约：详情页路径固定为 /campaigns/{id}，域名取当前部署域名后拼接路径。
// 运行：pnpm --filter @sdkwork/cloudrouter-pc-admin-marketing test

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { PROMOTION_CAMPAIGN_ROUTE_PATH } from '@sdkwork/promotion-pc-coupon/campaign-path';

import { buildCampaignLandingUrl, campaignLandingPath } from './campaignQr';

describe('campaign QR landing URL', () => {
  it('builds the landing path from the campaign id', () => {
    // Same contract the PC and H5 renderers mount: the copied link and the
    // route must never drift apart.
    expect(PROMOTION_CAMPAIGN_ROUTE_PATH).toBe('/campaigns/:campaignId');
    expect(campaignLandingPath('campaign-1')).toBe('/campaigns/campaign-1');
    expect(campaignLandingPath('  campaign-2  ')).toBe('/campaigns/campaign-2');
    expect(campaignLandingPath('a/b')).toBe('/campaigns/a%2Fb');
  });

  it('concatenates the deployment domain with the campaign path', () => {
    expect(buildCampaignLandingUrl('campaign-1', 'https://router.sdkwork.com/console/admin')).toBe(
      'https://router.sdkwork.com/campaigns/campaign-1',
    );
    expect(buildCampaignLandingUrl('campaign-1', 'https://router-test.sdkwork.com/')).toBe(
      'https://router-test.sdkwork.com/campaigns/campaign-1',
    );
  });

  it('returns an empty URL when the campaign id is blank', () => {
    expect(buildCampaignLandingUrl('   ', 'https://router.sdkwork.com/')).toBe('');
  });

  it('is the same path the PC renderer mounts', () => {
    // The admin console, the printed QR code, and the portal route must agree on
    // one contract; reading the route declaration catches a local literal that
    // drifts away from `campaignLandingPath`.
    const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
    const appSource = readFileSync(path.join(appRoot, 'src/App.tsx'), 'utf8');
    expect(appSource).toContain(
      "from '@sdkwork/promotion-pc-coupon/campaign-path'",
    );
    expect(appSource).toContain('<Route path={PROMOTION_CAMPAIGN_ROUTE_PATH}');
    expect(appSource).not.toContain('path="/campaigns/');
  });
});
