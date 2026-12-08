/**
 * Generated-SDK adapter for the public campaign landing page (H5).
 *
 * The promotion coupon package owns the campaign/coupon rules and only asks for
 * a transport port (`PromotionCampaignApiPort`); this adapter binds that port to
 * the generated `@sdkwork/promotion-app-sdk` client, configured with the one H5
 * TokenManager and the canonically resolved app API origin. The route therefore
 * never assembles raw HTTP or an auth header
 * (`APP_SDK_INTEGRATION_SPEC.md` §4, `FRONTEND_SPEC.md` §6).
 */
import { createClient } from '@sdkwork/promotion-app-sdk';
import {
  configureSdkworkPromotionAppServiceProvider,
  createSdkworkPromotionAppService,
  getSdkworkPromotionService,
} from '@sdkwork/promotion-service';
import {
  getCloudRouterTokenManager,
  resolveCloudRouterAppApiBaseUrl,
} from '@sdkwork/cloudrouter-h5-core';
import type { PromotionCampaignApiPort } from '@sdkwork/promotion-pc-coupon/campaign';

type PromotionAppServiceInput = Parameters<typeof createSdkworkPromotionAppService>[0];

let configured = false;

/**
 * Binds the promotion app service to the generated SDK client.
 *
 * The H5 composition root owns the single TokenManager; the generated client is
 * rebuilt with it once per page load, so a cookie/session change that updates the
 * manager is reflected without rebuilding the page.
 */
function ensurePromotionAppServiceConfigured(): void {
  if (configured) {
    return;
  }
  const client = createClient({
    baseUrl: resolveCloudRouterAppApiBaseUrl(),
    platform: 'H5',
    tokenManager: getCloudRouterTokenManager(),
  });
  configureSdkworkPromotionAppServiceProvider(() =>
    createSdkworkPromotionAppService({
      appClient: {
        commerce: { promotions: client.promotions },
      } as unknown as PromotionAppServiceInput['appClient'],
    }),
  );
  configured = true;
}

/** Creates the campaign landing-page transport port over the promotion app SDK. */
export function createCloudRouterPromotionCampaignPort(): PromotionCampaignApiPort {
  ensurePromotionAppServiceConfigured();
  return {
    retrieveCampaign: (campaignId, options) =>
      getSdkworkPromotionService().promotions.campaigns.retrieve(campaignId, options),
    claimCoupon: (offerId, options) =>
      getSdkworkPromotionService().promotions.userCoupons.claims.create(
        {
          offerId,
          ...(options?.requestNo ? { requestNo: options.requestNo } : {}),
        },
        { signal: options?.signal },
      ),
  };
}
