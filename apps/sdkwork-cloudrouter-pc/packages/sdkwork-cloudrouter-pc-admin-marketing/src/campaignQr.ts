import { buildPortalShareUrl } from '@sdkwork/cloudroutes-pc-commons';
import { campaignLandingPath } from '@sdkwork/promotion-pc-coupon/campaign-path';

// Re-exported so the admin console (and its tests) keep one link builder while
// the path itself stays owned by the promotion campaign route contract.
export { campaignLandingPath };

/**
 * Absolute campaign landing URL encoded into the campaign QR code and shown
 * under it.
 *
 * The origin is the deployment domain the admin console itself is served from:
 * `buildPortalShareUrl` reads `window.location` when no base is supplied, so a
 * QR code generated in test/staging/production always points at that same
 * deployment and never at a hard-coded host. The route path is concatenated onto
 * that domain and is owned by `@sdkwork/promotion-pc-coupon/campaign-path`, the
 * same contract the PC and H5 renderers mount.
 *
 * @param campaignId - campaign id taken from the campaigns list row.
 * @param baseHref - optional base (`window.location.href` by default); tests pass
 * a deployment origin to pin the concatenation.
 * @returns the absolute landing URL, or `''` when the id is blank.
 */
export function buildCampaignLandingUrl(campaignId: string, baseHref?: string): string {
  const path = campaignLandingPath(campaignId);
  if (!path) {
    return '';
  }
  return buildPortalShareUrl(path, baseHref);
}
