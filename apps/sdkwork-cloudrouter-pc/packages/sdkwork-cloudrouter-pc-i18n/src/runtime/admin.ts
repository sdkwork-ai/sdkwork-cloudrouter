import {
  upstreamAccountGroupMessages,
  upstreamAccountMessages,
  upstreamSharedMessages,
  upstreamSupplierMessages,
} from '@sdkwork/cloudrouter-pc-admin-upstream/i18n';
import { pricingAdminMessages } from '@sdkwork/cloudrouter-pc-admin-pricing/i18n';
import { adminPartnerMessages } from '@sdkwork/partner-pc-admin-partner/i18n';
import { adminCommissionMessages } from '@sdkwork/partner-pc-admin-commission/i18n';
import { adminWithdrawalMessages } from '@sdkwork/partner-pc-admin-withdrawal/i18n';
import { adminStatsMessages } from '@sdkwork/partner-pc-admin-stats/i18n';
import { cloudRouterIamAdminMessages } from '@sdkwork/cloudrouter-pc-admin-iam/i18n';
import { cloudRouterRtcAdminMessages } from '@sdkwork/cloudrouter-pc-admin-rtc/i18n';
import { rtcAdminMessages } from '@sdkwork/rtc-pc-admin-core/i18n';
import { adminOrdersMessages } from '@sdkwork/order-pc-admin-orders/i18n';
import { adminTradeMessages } from '@sdkwork/order-pc-admin-trade/i18n';
import { messagingNotifyAdminMessages } from '@sdkwork/messaging-pc-admin-notify/i18n';
import { hardwareAdminMessages } from '@sdkwork/cloudrouter-pc-admin-hardware/i18n';
import { productCenterAdminMessages } from '@sdkwork/cloudrouter-pc-admin-product/i18n';
import { enterpriseAdminMessages } from '@sdkwork/company-pc-admin-enterprise/i18n';
import { logAdminI18n } from '@sdkwork/log-pc-admin-request-log/i18n';
import { cloudRouterInviteAdminMessages } from '@sdkwork/cloudrouter-pc-admin-invite/i18n';
import { withoutMessagePrefixes } from '../resources/merge.ts';
import { adminAnalyticsRecordMessages } from '../resources/admin/analytics-record.ts';
import { adminAuthSettingsMessages } from '../resources/admin/auth-settings.ts';
import { adminBusinessManagementMessages } from '../resources/admin/business-management.ts';
import { adminCacheMessages } from '../resources/admin/cache.ts';
import { adminCollectionsMessages } from '../resources/admin/collections.ts';
import { adminCorsPolicyMessages } from '../resources/admin/cors-policy.ts';
import { adminCoreColumnsMessages } from '../resources/admin/core-columns.ts';
import { adminCoreNavigationMessages } from '../resources/admin/core-navigation.ts';
import { adminDataCenterMessages } from '../resources/admin/data-center.ts';
import { adminDashboardMessages } from '../resources/admin/dashboard.ts';
import { adminDomainCenterMessages } from '../resources/admin/domain-center.ts';
import { adminDomainCenterCertificateMessages } from '../resources/admin/domain-center-certificates.ts';
import { adminDomainCenterVerificationMessages } from '../resources/admin/domain-center-verification.ts';
import { adminMarketingMessages } from '../resources/admin/marketing.ts';
import { adminMarketingReferralsMessages } from '../resources/admin/marketing-referrals.ts';
import { adminPartnerMessages as adminPartnerShellMessages } from '../resources/admin/partner.ts';
import { adminMembershipsMessages } from '../resources/admin/memberships.ts';
import { adminCommunityMessages } from '../resources/admin/community.ts';
import { adminCourseMessages } from '../resources/admin/course.ts';
import { adminMiscMessages } from '../resources/admin/misc.ts';
import { adminModelMessages } from '../resources/admin/model.ts';
import { adminMonitorMessages } from '../resources/admin/monitor.ts';
import { adminPaymentsMessages } from '../resources/admin/payments.ts';
import { adminPaymentsHelpMessages } from '../resources/admin/payments-help.ts';
import { adminRateLimitMessages } from '../resources/admin/rate-limit.ts';
import { adminRuntimeRegionMessages } from '../resources/admin/runtime-region.ts';
import { adminServiceRegistryMessages } from '../resources/admin/service-registry.ts';
import { adminServiceNodesMessages } from '../resources/admin/service-nodes.ts';
import { adminSiteSettingsMessages } from '../resources/admin/site-settings.ts';
import { adminStorageMessages } from '../resources/admin/storage.ts';

const HOST_OWNED_MESSAGE_PREFIXES = ['orders.'] as const;

/** Admin shell and admin-module copy; loaded only when `/admin/*` opens. */
export const adminI18nBundles = [
  messagingNotifyAdminMessages,
  hardwareAdminMessages,
  productCenterAdminMessages,
  enterpriseAdminMessages,
  adminAnalyticsRecordMessages,
  adminAuthSettingsMessages,
  cloudRouterInviteAdminMessages,
  adminBusinessManagementMessages,
  adminCacheMessages,
  adminCollectionsMessages,
  adminCorsPolicyMessages,
  adminCoreColumnsMessages,
  adminCoreNavigationMessages,
  adminDataCenterMessages,
  adminDashboardMessages,
  adminDomainCenterMessages,
  adminDomainCenterCertificateMessages,
  adminDomainCenterVerificationMessages,
  adminMarketingMessages,
  adminMarketingReferralsMessages,
  adminPartnerShellMessages,
  adminPartnerMessages,
  adminCommissionMessages,
  adminWithdrawalMessages,
  adminStatsMessages,
  adminMembershipsMessages,
  adminCommunityMessages,
  adminCourseMessages,
  adminMiscMessages,
  adminModelMessages,
  adminMonitorMessages,
  adminPaymentsMessages,
  adminPaymentsHelpMessages,
  adminRateLimitMessages,
  adminRuntimeRegionMessages,
  adminServiceRegistryMessages,
  adminServiceNodesMessages,
  adminSiteSettingsMessages,
  adminStorageMessages,
  upstreamSharedMessages,
  upstreamSupplierMessages,
  upstreamAccountMessages,
  upstreamAccountGroupMessages,
  pricingAdminMessages,
  cloudRouterIamAdminMessages,
  cloudRouterRtcAdminMessages,
  rtcAdminMessages,
  withoutMessagePrefixes(adminOrdersMessages, HOST_OWNED_MESSAGE_PREFIXES),
  withoutMessagePrefixes(adminTradeMessages, HOST_OWNED_MESSAGE_PREFIXES),
  logAdminI18n,
] as const;
