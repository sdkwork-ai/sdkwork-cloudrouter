import {
  publicApiReferenceMessages,
  publicDocsMessages,
  publicLegalMessages,
  publicSdkReferenceMessages,
} from '@sdkwork/documents-pc-i18n';
import { documentsAdminMessages } from '@sdkwork/documents-pc-admin-documents';
import { publicDocumentsMessages } from '@sdkwork/documents-pc-public-documents';
import { sdkworkSubscriptionCheckoutI18nBundle } from '@sdkwork/membership-pc-subscription/catalog';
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
import { partnerJoinMessages } from '@sdkwork/partner-pc-join/i18n';
import { cloudRouterIamAdminMessages } from '@sdkwork/cloudrouter-pc-admin-iam/i18n';
import { cloudRouterRtcAdminMessages } from '@sdkwork/cloudrouter-pc-admin-rtc/i18n';
import { rtcAdminMessages } from '@sdkwork/rtc-pc-admin-core/i18n';
import { adminOrdersMessages } from '@sdkwork/order-pc-admin-orders/i18n';
import { adminTradeMessages } from '@sdkwork/order-pc-admin-trade/i18n';
import { messagingNotifyAdminMessages } from '@sdkwork/messaging-pc-admin-notify/i18n';
import { hardwareAdminMessages } from '@sdkwork/cloudrouter-pc-admin-hardware/i18n';
import { productCenterAdminMessages } from '@sdkwork/cloudrouter-pc-admin-product/i18n';
import { hardwareMarketMessages } from '@sdkwork/cloudrouter-pc-hardware-market/i18n';
import { enterpriseAdminMessages } from '@sdkwork/company-pc-admin-enterprise/i18n';
import { hardwareConsoleMessages } from '@sdkwork/cloudrouter-pc-console-hardware/i18n';
import { vmInstancesConsoleMessages } from '@sdkwork/cloudrouter-pc-console-vm-instances/i18n';
import { logAdminI18n } from '@sdkwork/log-pc-admin-request-log/i18n';
import { mergeI18nBundles, withoutMessagePrefixes } from './merge';
import { adminAnalyticsRecordMessages } from './admin/analytics-record';
import { adminAuthSettingsMessages } from './admin/auth-settings';
import { cloudRouterInviteAdminMessages } from '@sdkwork/cloudrouter-pc-admin-invite/i18n';
import { adminBusinessManagementMessages } from './admin/business-management';
import { adminCacheMessages } from './admin/cache';
import { adminCollectionsMessages } from './admin/collections';
import { adminCorsPolicyMessages } from './admin/cors-policy';
import { adminCoreColumnsMessages } from './admin/core-columns';
import { adminCoreNavigationMessages } from './admin/core-navigation';
import { adminDataCenterMessages } from './admin/data-center';
import { adminDashboardMessages } from './admin/dashboard';
import { adminDomainCenterMessages } from './admin/domain-center';
import { adminDomainCenterCertificateMessages } from './admin/domain-center-certificates';
import { adminDomainCenterVerificationMessages } from './admin/domain-center-verification';
import { adminMarketingMessages } from './admin/marketing';
import { adminMarketingReferralsMessages } from './admin/marketing-referrals';
import { adminPartnerMessages as adminPartnerShellMessages } from './admin/partner';
import { adminMembershipsMessages } from './admin/memberships';
import { adminCommunityMessages } from './admin/community';
import { adminCourseMessages } from './admin/course';
import { adminMiscMessages } from './admin/misc';
import { adminModelMessages } from './admin/model';
import { adminMonitorMessages } from './admin/monitor';
import { adminPaymentsMessages } from './admin/payments';
import { adminPaymentsHelpMessages } from './admin/payments-help';
import { adminRateLimitMessages } from './admin/rate-limit';
import { adminRuntimeRegionMessages } from './admin/runtime-region';
import { adminServiceRegistryMessages } from './admin/service-registry';
import { adminServiceNodesMessages } from './admin/service-nodes';
import { adminSiteSettingsMessages } from './admin/site-settings';
import { adminStorageMessages } from './admin/storage';
import { consoleAccountMessages } from './console/account';
import { consoleApiKeysMessages } from './console/api-keys';
import { consoleBillingMessages } from './console/billing';
import { cloudRouterCashierMessages } from './console/cashier';
import { consoleCoreMessages } from './console/core';
import { consoleDashboardMessages } from './console/dashboard';
import { consoleGatewayMessages } from './console/gateway';
import { consoleMembershipsMessages } from './console/memberships';
import { consoleMessagesMessages } from './console/messages';
import { consoleOrderSubjectMessages } from './console/order-subjects';
import { consoleRechargeMessages } from './console/recharge';
import { consoleSettingsMessages } from './console/settings';
import { consoleSettlementsMessages } from './console/settlements';
import { consoleTokenPlanTeamMessages } from './console/token-plan-team';
import { consoleUsageMessages } from './console/usage';
import { backendErrorMessages } from './errors';
import { playgroundAssetsMessages } from './playground/assets';
import { playgroundChatMessages } from './playground/chat';
import { playgroundCoreMessages } from './playground/core';
import { playgroundFiltersMessages } from './playground/filters';
import { playgroundGenerationMessages } from './playground/generation';
import { playgroundInputMessages } from './playground/input';
import { playgroundModalitiesMessages } from './playground/modalities';
import { playgroundPreviewMessages } from './playground/preview';
import { publicModelsMessages } from './public/models';
import { publicRankingsMessages } from './public/rankings';
import { pricingMessages } from '@sdkwork/cloudrouter-pc-pricing/i18n';
import { sharedAccountMessages } from './shared/account';
import { sharedCommonMessages } from './shared/common';
import { sharedNavigationMessages } from './shared/navigation';
import { communityUiMessages } from '@sdkwork/cloudrouter-pc-community/i18n';

/**
 * Key prefixes the host catalog owns.
 *
 * The order capability ships the whole `orders.subject_*` / `orders.target_asset_*`
 * label set with each admin module, because each module resolves order copy
 * through its own provider. `console/order-subjects.ts` owns those keys in this
 * flat host catalog (the order modules keep rendering their own copy), so the
 * module copies are dropped here instead of redefining them — a second
 * declaration would abort the merge at boot.
 */
const HOST_OWNED_MESSAGE_PREFIXES = ['orders.'] as const;

export const resources = mergeI18nBundles([
  messagingNotifyAdminMessages,
  hardwareAdminMessages,
  productCenterAdminMessages,
  hardwareMarketMessages,
  enterpriseAdminMessages,
  hardwareConsoleMessages,
  vmInstancesConsoleMessages,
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
  partnerJoinMessages,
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
  backendErrorMessages,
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
  consoleAccountMessages,
  consoleApiKeysMessages,
  consoleBillingMessages,
  cloudRouterCashierMessages,
  consoleCoreMessages,
  consoleDashboardMessages,
  consoleGatewayMessages,
  consoleMembershipsMessages,
  consoleMessagesMessages,
  consoleOrderSubjectMessages,
  consoleRechargeMessages,
  consoleSettingsMessages,
  consoleSettlementsMessages,
  consoleTokenPlanTeamMessages,
  consoleUsageMessages,
  playgroundAssetsMessages,
  playgroundChatMessages,
  playgroundCoreMessages,
  playgroundFiltersMessages,
  playgroundGenerationMessages,
  playgroundInputMessages,
  playgroundModalitiesMessages,
  playgroundPreviewMessages,
  publicApiReferenceMessages,
  publicDocsMessages,
  publicLegalMessages,
  publicModelsMessages,
  publicRankingsMessages,
  pricingMessages,
  publicSdkReferenceMessages,
  documentsAdminMessages,
  publicDocumentsMessages,
  sharedAccountMessages,
  sharedCommonMessages,
  sharedNavigationMessages,
  communityUiMessages,
  sdkworkSubscriptionCheckoutI18nBundle,
]);
