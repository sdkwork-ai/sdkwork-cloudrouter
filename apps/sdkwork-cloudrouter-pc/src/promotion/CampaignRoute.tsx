import { useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import {
  createPromotionCampaignService,
  PromotionCampaignDetailPage,
} from '@sdkwork/promotion-pc-coupon/campaign';

import { buildProtectedPortalLoginRedirect } from '../auth/protectedPortalRoutes';
import { createCloudRouterPromotionCampaignPort } from './campaignPort';

/**
 * Public campaign landing page mounted at `/campaigns/:campaignId`.
 *
 * A printed campaign QR code opens this route: the promotion coupon package owns
 * the page and its coupon rules, while this host supplies the promotion app SDK
 * port and the portal's sign-in hand-off. The route renders outside the console
 * and admin shells because the landing page owns its full-viewport layout.
 */
export function CloudRouterPromotionCampaignPage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { i18n } = useTranslation();
  const service = useMemo(
    () => createPromotionCampaignService(createCloudRouterPromotionCampaignPort()),
    [],
  );

  if (!campaignId) {
    return null;
  }

  return (
    <PromotionCampaignDetailPage
      campaignId={campaignId}
      service={service}
      locale={i18n.language}
      variant="pc"
      onBack={() => navigate(-1)}
      onSignIn={() => navigate(buildProtectedPortalLoginRedirect(location), { replace: true })}
    />
  );
}
