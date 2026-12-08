/**
 * Generated-SDK adapter for the public campaign landing page.
 *
 * The promotion coupon package owns the campaign/coupon rules and only asks for
 * a transport port (`PromotionCampaignApiPort`); this adapter binds that port to
 * the Cloud Router promotion app SDK client, which already carries the global
 * portal token manager and the canonically resolved app API base URL. The route
 * therefore never assembles raw HTTP or an auth header
 * (`APP_SDK_INTEGRATION_SPEC.md` §4, `FRONTEND_SPEC.md` §6).
 */
import { getSdkworkPromotionAppSdkClient } from '@sdkwork/cloudroutes-pc-commons/sdk-clients';
import type { PromotionCampaignApiPort } from '@sdkwork/promotion-pc-coupon/campaign';

/** Creates the campaign landing-page transport port over the promotion app SDK. */
export function createCloudRouterPromotionCampaignPort(): PromotionCampaignApiPort {
  return {
    retrieveCampaign: (campaignId, options) =>
      getSdkworkPromotionAppSdkClient().promotions.campaigns.retrieve(campaignId, options),
    claimCoupon: (offerId, options) =>
      getSdkworkPromotionAppSdkClient().promotions.userCoupons.claims.create(
        {
          offerId,
          ...(options?.requestNo ? { requestNo: options.requestNo } : {}),
        },
        { signal: options?.signal },
      ),
  };
}
