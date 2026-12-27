export {
  getCloudRouterBackendSdkClient,
  getModelsBackendSdkClient,
  getSkillsBackendSdkClient,
  getMcpBackendSdkClient,
  getSdkworkAgentBackendSdkClient,
  getPluginsBackendSdkClient,
  getSdkworkAiotBackendSdkClient,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
export {
  aiotAdminBackendClient,
  configureAiotAdminBackendClient,
  isAiotAdminBackendClientConfigured,
  resetAiotAdminBackendClient,
  type AiotCapabilityModelCreateRequest,
  type AiotCapabilityModelUpdateRequest,
  type AiotCredentialCreateRequest,
  type AiotDeviceCreateRequest,
  type AiotDeviceSettingDefinition,
  type AiotDeviceSettingMap,
  type AiotDeviceSettingsBulkUpdateRequest,
  type AiotDeviceUpdateRequest,
  type AiotFirmwareArtifactCreateRequest,
  type AiotFirmwareArtifactUpdateRequest,
  type AiotFirmwareRolloutCreateRequest,
  type AiotFirmwareRolloutUpdateRequest,
  type AiotHardwareProfileCreateRequest,
  type AiotHardwareProfileUpdateRequest,
  type AiotProductCreateRequest,
  type AiotProductUpdateRequest,
  type AiotProtocolProfileCreateRequest,
  type AiotProtocolProfileUpdateRequest,
  type AiotMediaResource,
  type CapabilityDefinition,
  type JsonValue,
  type SdkworkAiotBackendClient,
} from './aiot.ts';
export {
  getCloudRouterPaymentBackendService,
} from '@sdkwork/cloudroutes-pc-commons/domain-service-providers';
import type { CloudRouterMediaResource } from '@sdkwork/cloudroutes-pc-commons/runtime';
import type {
  AdminAuthSettingsUpdateRequest as GeneratedAdminAuthSettingsUpdateRequest,
} from '@sdkwork/cloudrouter-backend-sdk';
export type {
  AdminFirewallRuleCreateRequest,
  AdminIpLimitCreateRequest,
  AdminModelLimitCreateRequest,
  AdminPricingPlan,
  AdminPricingPlanListResponse,
  AdminPricingRule,
  AdminPricingRuleListResponse,
  AdminRateCard,
  AdminRateCardListResponse,
  AdminRuntimeRegionSettingsResponse,
  AdminRuntimeRegionSettingsUpdateRequest,
  AdminServiceNodeCreateRequest,
  AdminServiceNodeUpdateRequest,
  AdminSiteSettingsResponse,
  AdminSiteSettingsUpdateRequest,
  AdminTokenLimitCreateRequest,
  AiUpstreamAccountGroupsListParams,
  AiUpstreamAccountsCredentialsListParams,
  AiUpstreamAccountsListParams,
  AiUpstreamSuppliersListParams,
  ChainPolicyInput,
  CreateUpstreamAccountCredentialRequest,
  ReactivateUpstreamAccountCredentialRequest,
  CreateUpstreamAccountGroupRequest,
  CreateUpstreamSupplierRechargeOrderRequest,
  CreateUpstreamSupplierRechargeSubscriptionOrderRequest,
  CreateUpstreamAccountRequest,
  CreateUpstreamSupplierRequest,
  DiscoverUpstreamAccountModelsRequest,
  DiscoverUpstreamAccountModelsResponse,
  ExplainUpstreamAccountGroupRouteRequest,
  InitializeDefaultUpstreamAccountsRequest,
  InitializeOfficialUpstreamAccountGroupsRequest,
  LlmProtocolConfig,
  PricingPlanCreateRequest,
  PricingPlanUpdateRequest,
  PricingPlansListParams,
  PricingRateCardsListParams,
  PricingRuleCreateRequest,
  PricingRuleUpdateRequest,
  PricingRulesListParams,
  RateCardCreateRequest,
  RateCardUpdateRequest,
  ReplaceUpstreamAccountGroupMembersRequest,
  ReplaceUpstreamAccountGroupResourcePricesRequest,
  ReplaceUpstreamAccountGroupResourcesRequest,
  ReplaceUpstreamAccountResourcesRequest,
  ReplaceUpstreamSupplierAuthMethodsRequest,
  ReplaceUpstreamSupplierEndpointsRequest,
  ReplaceUpstreamSupplierResourcesRequest,
  RedeemUpstreamSupplierRechargeCouponRequest,
  UpdateUpstreamAccountGroupRequest,
  UpdateUpstreamAccountRequest,
  UpdateUpstreamSupplierRequest,
  UpstreamAccountCredentialListResponse,
  UpstreamAccountGroupListResponse,
  UpstreamAccount,
  UpstreamAccountCredential,
  UpstreamAccountGroup,
  UpstreamAccountGroupBillingPeakWindow,
  UpstreamAccountGroupBillingSchedule,
  UpstreamAccountGroupMember,
  UpstreamAccountGroupMemberInput,
  UpstreamAccountGroupModelListEntry,
  UpstreamAccountGroupInitializationPreviewRequest,
  UpstreamAccountGroupInitializationPreviewResponse,
  UpstreamAccountGroupTagsCreateResult,
  UpstreamAccountGroupTagsUpdateResult,
  CreateUpstreamAccountGroupTagRequest,
  UpdateUpstreamAccountGroupTagRequest,
  UpstreamAccountGroupResourcePrice,
  UpstreamAccountGroupResourcePriceInput,
  UpstreamAccountGroupRouteExplanation,
  UpstreamAccountVerification,
  UpstreamAccountListResponse,
  UpstreamRechargeBalance,
  UpstreamRechargeCouponBenefit,
  UpstreamRechargeCouponRedemption,
  UpstreamRechargeOption,
  UpstreamRechargeOrder,
  UpstreamRechargeSubscriptionOrder,
  UpstreamRechargeSubscriptionPlan,
  UpstreamRechargeSubscriptionPlans,
  UpstreamResourceCatalogItem,
  UpstreamResourceCatalogResponse,
  UpstreamResourceEntitlement,
  UpstreamResourceEntitlementInput,
  UpstreamResourceGroupCatalogItem,
  UpstreamSupplier,
  UpstreamSupplierAuthMethod,
  UpstreamSupplierAuthMethodInput,
  UpstreamSupplierEndpoint,
  UpstreamSupplierEndpointInput,
  UpstreamSupplierListResponse,
  UpstreamSupplierModelListEntry,
  UpstreamSupplierRechargeOverview,
  UpdatePaymentProviderRequest,
  VerifyUpstreamAccountRequest,
} from '@sdkwork/cloudrouter-backend-sdk';
export type {
  CashierTokenKeySetCommand,
  CashierTokenSecretReveal,
  CashierTokenSetting,
  CheckAttemptStatusCommand,
  CheckAttemptStatusResult,
  CheckoutScenePolicyItem,
  CheckoutScenePolicyUpsertRequest,
  CreatePaymentChannelCommand,
  CreatePaymentMethodCommand,
  CreateReconciliationRunCommand,
  CreateRefundCommand,
  CreateRouteRuleCommand,
  CreateTestPaymentCommand,
  NotifyDomain,
  NotifyDomainCreateRequest,
  NotifyDomainUpdateRequest,
  PaymentDomainSetting,
  PaymentIntent,
  Refund,
  RetryRefundCommand,
  SandboxTriggerCommand,
  TestPayment,
  TestPaymentActionResult,
  TestPaymentCancelCommand,
  TestPaymentNotificationCommand,
  TestPaymentNotificationResult,
  TestPaymentProducts,
  TestPaymentRefundCommand,
  TestPaymentRefundResult,
  TestPaymentSettleCommand,
  UpdatePaymentChannelCommand,
  UpdatePaymentDomainSettingRequest,
  UpdatePaymentMethodCommand,
  UpdateRouteRuleCommand,
} from '@sdkwork/payment-backend-sdk';
export type {
  AdminAiResourceCreateRequest,
  AdminAiResourceMemberInput,
  AdminAiResourceUpdateRequest,
  AdminModelMappingCreateRequest,
  AdminModelMappingRuleBindingInput,
  AdminModelMappingRuleItemInput,
  AdminModelMappingUpdateRequest,
  AiModelMappingsListParams,
} from '@sdkwork/models-backend-sdk';

export type MediaResource = CloudRouterMediaResource;

/**
 * Scan-login association with one OAuth-managed WeChat official account.
 *
 * `accountId` references `iam_oauth_resource_account.id`; the label and AppID
 * are display snapshots captured when the operator picked the account, so the
 * console still renders a meaningful row if the catalog is not loaded.
 */
export type AdminAuthWechatOfficialAccount = Record<string, unknown> & {
  accountId: string;
  displayName: string;
  appId: string;
  originalId?: string;
  scene?: string;
};

/** Scan-login association with one OAuth-managed WeChat mini program. */
export type AdminAuthWechatMiniProgram = Record<string, unknown> & {
  accountId: string;
  displayName: string;
  appId: string;
  path: string;
  env: 'release' | 'trial' | 'develop';
};

/**
 * Per-deployment QR login channel configuration.
 *
 * Each WeChat channel holds at most one association; `qrLoginType` on the
 * settings selects which one is live. `webLoginOrigin` is the deployment origin
 * the auth service composes the QR login URL from when the URL channel is
 * active; the login path and its query are system-owned.
 */
export type AdminAuthWechatSettings = Record<string, unknown> & {
  webLoginOrigin: string;
  officialAccount: AdminAuthWechatOfficialAccount | null;
  miniProgram: AdminAuthWechatMiniProgram | null;
};

export type AdminAuthVerificationPolicy = Record<string, unknown> & {
  emailCodeLoginEnabled: boolean;
  emailRegistrationVerificationRequired: boolean;
  phoneCodeLoginEnabled: boolean;
  phoneRegistrationVerificationRequired: boolean;
};

export type AdminAuthSettingsUpdateRequest = Omit<
  GeneratedAdminAuthSettingsUpdateRequest,
  'verificationPolicy' | 'wechat'
> & {
  verificationPolicy?: AdminAuthVerificationPolicy;
  wechat?: AdminAuthWechatSettings;
};
