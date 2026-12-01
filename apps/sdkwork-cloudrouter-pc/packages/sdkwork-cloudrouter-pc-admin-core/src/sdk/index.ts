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
  CreateUpstreamAccountGroupRequest,
  CreateUpstreamSupplierRechargeOrderRequest,
  CreateUpstreamAccountRequest,
  CreateUpstreamSupplierRequest,
  ExplainUpstreamAccountGroupRouteRequest,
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
  UpdateUpstreamAccountGroupRequest,
  UpdateUpstreamAccountRequest,
  UpdateUpstreamSupplierRequest,
  UpstreamAccountCredentialListResponse,
  UpstreamAccountGroupListResponse,
  UpstreamAccount,
  UpstreamAccountCredential,
  UpstreamAccountGroup,
  UpstreamAccountGroupMember,
  UpstreamAccountGroupMemberInput,
  UpstreamAccountGroupModelListEntry,
  UpstreamAccountGroupInitializationPreviewRequest,
  UpstreamAccountGroupInitializationPreviewResponse,
  UpstreamAccountGroupResourcePrice,
  UpstreamAccountGroupResourcePriceInput,
  UpstreamAccountGroupRouteExplanation,
  UpstreamAccountVerification,
  UpstreamAccountListResponse,
  UpstreamRechargeBalance,
  UpstreamRechargeOption,
  UpstreamRechargeOrder,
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

export type AdminAuthWechatOfficial = Record<string, unknown> & {
  key: string;
  appId: string;
  name: string;
  originalId?: string;
  secretRef: string;
  tokenRef: string;
  aesKeyRef?: string;
  url?: string;
  enabled: boolean;
  primary: boolean;
  scene?: string;
};

export type AdminAuthWechatMini = Record<string, unknown> & {
  key: string;
  appId: string;
  name: string;
  secretRef: string;
  url?: string;
  path: string;
  env: 'release' | 'trial' | 'develop';
  enabled: boolean;
  primary: boolean;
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
  wechat?: Record<string, unknown> & {
    mini: AdminAuthWechatMini[];
    official: AdminAuthWechatOfficial[];
  };
};
