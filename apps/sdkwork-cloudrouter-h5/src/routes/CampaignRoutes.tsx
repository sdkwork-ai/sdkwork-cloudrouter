import { useMemo } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import {
  createPromotionCampaignService,
  PromotionCampaignDetailPage,
} from '@sdkwork/promotion-pc-coupon/campaign';

import { useConsoleRuntime } from '../providers/AppProviders.js';
import { createCloudRouterPromotionCampaignPort } from '../promotion/campaignPort.js';

/**
 * Public campaign landing page for the H5 renderer (`/campaigns/:campaignId`).
 *
 * A printed campaign QR code scans into this route on a phone. The promotion
 * coupon package owns the page and the campaign's coupon rules; this host
 * supplies the mobile layout, the console locale, and the sign-in hand-off. The
 * route renders outside the tab shell because the landing page owns its own
 * full-height layout and bottom action bar.
 */
export function CampaignDetailRoute() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { locale } = useConsoleRuntime();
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
      locale={locale}
      variant="mobile"
      onBack={() => navigate('/')}
      onSignIn={() => navigate('/sign-in', { state: { from: location.pathname } })}
    />
  );
}
