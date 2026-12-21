import {
  getCloudRouterBackendSdkClient,
  getSdkworkBaseDataBackendSdkClient,
  getSdkworkPaymentBackendSdkClient,
} from '@sdkwork/cloudroutes-pc-commons/sdk-clients';
import { createIdempotencyParams } from '@sdkwork/cloudroutes-pc-commons/idempotency';
import type { UpdatePaymentProviderRequest } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import type {
  CashierTokenSecretReveal,
  CashierTokenSetting,
  CheckAttemptStatusCommand,
  CheckAttemptStatusResult,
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
  TestPaymentSettleCommand,
  UpdatePaymentChannelCommand,
  UpdatePaymentDomainSettingRequest,
  UpdatePaymentMethodCommand,
  TestPaymentNotificationCommand,
  TestPaymentNotificationResult,
  TestPaymentProducts,
  TestPaymentRefundCommand,
  TestPaymentRefundResult,
  UpdateRouteRuleCommand,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';

type BackendPaymentsService = ReturnType<typeof getSdkworkPaymentBackendSdkClient>['payments'];
type CloudBackendPaymentsService = ReturnType<typeof getCloudRouterBackendSdkClient>['payments'];
type BackendBaseDataService = ReturnType<typeof getSdkworkBaseDataBackendSdkClient>['baseData'];

/** List-query shape accepted by the payment intent (payment record) list API. */
export type PaymentIntentListQuery = Parameters<BackendPaymentsService['intents']['list']>[0];
/** List-query shape accepted by the refund list API. */
export type RefundListQuery = Parameters<BackendPaymentsService['refunds']['list']>[0];
/** List-query shape accepted by the payment attempt list API. */
export type PaymentAttemptListQuery = Parameters<BackendPaymentsService['attempts']['list']>[0];
/** List-query shape accepted by the webhook event list API. */
export type WebhookEventListQuery = Parameters<BackendPaymentsService['webhookEvents']['list']>[0];
/** List-query shape accepted by the reconciliation run list API. */
export type ReconciliationRunListQuery = Parameters<BackendPaymentsService['reconciliationRuns']['list']>[0];

/**
 * Load params the shared admin resource center passes to a section `load`.
 *
 * Filtering wrappers must forward the paging and search terms as well as the
 * select filters; dropping them silently pins every list to the server default
 * first page while the footer shows the operator on page N.
 */
export type PaymentListLoadParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  filters?: Record<string, string>;
};

/** Paging fields forwarded to a list API (exported for regression tests). */
export function toPaymentListPaging(params?: PaymentListLoadParams) {
  return {
    ...(params?.page ? { page: params.page } : {}),
    ...(params?.pageSize ? { pageSize: params.pageSize } : {}),
  };
}

/** Paging + committed server search forwarded to a list API. */
export function toPaymentListQuery(params?: PaymentListLoadParams) {
  const q = params?.search?.trim();
  return {
    ...toPaymentListPaging(params),
    ...(q ? { q } : {}),
  };
}

/** Wire shape of one aggregation bucket (counts stay int64-safe strings). */
export type PaymentSummaryAmountBucket = {
  currencyCode: string;
  amount: string;
  count: string;
};

export type PaymentSummaryStatusBucket = {
  status: string;
  count: string;
};

export type PaymentSummaryReasonBucket = {
  reasonCode: string;
  count: string;
};

/** Aggregated view of the filtered payment record set. */
export type PaymentRecordsSummaryData = {
  totalCount: string;
  totalAmounts: PaymentSummaryAmountBucket[];
  statusCounts: PaymentSummaryStatusBucket[];
};

/** Aggregated view of the filtered refund set. */
export type RefundRecordsSummaryData = PaymentRecordsSummaryData & {
  reasonCounts: PaymentSummaryReasonBucket[];
};

export type { CreatePaymentChannelCommand as PaymentChannelCreateInput } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
export type { CreatePaymentMethodCommand as PaymentMethodCreateInput } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
export type { UpdatePaymentMethodCommand as PaymentMethodUpdateInput } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
export type { CreateReconciliationRunCommand as ReconciliationRunCreateInput } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
export type { CreateRefundCommand as RefundCreateInput } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
export type { RetryRefundCommand as RefundRetryInput } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
export type { CreateRouteRuleCommand as RouteRuleCreateInput } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
export type { UpdateRouteRuleCommand as RouteRuleUpdateInput } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
export type { UpdatePaymentProviderRequest as PaymentProviderUpdateInput } from '@sdkwork/cloudrouter-pc-admin-core/sdk';

export async function backendPaymentsProvidersList(params?: Parameters<CloudBackendPaymentsService['providers']['list']>[0]) {
  return getCloudRouterBackendSdkClient().payments.providers.list(params);
}

/**
 * Provider inventory with select-filter support (status). Providers are
 * operator-managed inventory, so the status filter is the difference between
 * scrolling a long catalogue and answering "what is switched off?" — the
 * backend supports it natively, so the list is filtered server-side rather than
 * slicing an already-paged window.
 */
export async function backendPaymentsProvidersListFiltered(params?: PaymentListLoadParams) {
  const status = params?.filters?.status;
  return getCloudRouterBackendSdkClient().payments.providers.list({
    ...toPaymentListPaging(params),
    status: status ? (status as 'active' | 'inactive' | 'disabled') : undefined,
  });
}

export async function backendPaymentProvidersUpdate(providerId: string, body: UpdatePaymentProviderRequest) {
  return getCloudRouterBackendSdkClient().payments.providers.update(providerId, body);
}

export async function backendPaymentsMethodsList(params?: Parameters<BackendPaymentsService['methods']['list']>[0]) {
  return getSdkworkPaymentBackendSdkClient().payments.methods.list(params);
}

export async function backendPaymentMethodsCreate(body: CreatePaymentMethodCommand) {
  return getSdkworkPaymentBackendSdkClient().payments.methods.create(body, createIdempotencyParams('payment-method-create'));
}

export async function backendPaymentMethodsUpdate(methodKey: string, body: UpdatePaymentMethodCommand) {
  return getSdkworkPaymentBackendSdkClient().payments.methods.update(methodKey, body, createIdempotencyParams('payment-method-update'));
}

export async function backendPaymentsChannelsList(params?: Parameters<BackendPaymentsService['channels']['list']>[0]) {
  return getSdkworkPaymentBackendSdkClient().payments.channels.list(params);
}

/** Channels list with select-filter support (provider/method/scene/status). */
export async function backendPaymentsChannelsListFiltered(params?: PaymentListLoadParams) {
  const filters = params?.filters;
  const active = (key: string) => {
    const value = filters?.[key];
    return value ? String(value) : undefined;
  };
  return getSdkworkPaymentBackendSdkClient().payments.channels.list({
    ...toPaymentListQuery(params),
    providerCode: active('providerCode'),
    methodId: active('methodId'),
    sceneCode: active('sceneCode') as 'app' | 'web' | 'mini_program' | 'api' | undefined,
    status: active('status') as 'active' | 'inactive' | 'deprecated' | undefined,
  });
}

export async function backendPaymentChannelsCreate(body: CreatePaymentChannelCommand) {
  return getSdkworkPaymentBackendSdkClient().payments.channels.create(body, createIdempotencyParams('payment-channel-create'));
}

export async function backendPaymentChannelsUpdate(channelId: string, body: UpdatePaymentChannelCommand) {
  return getSdkworkPaymentBackendSdkClient().payments.channels.update(channelId, body, createIdempotencyParams('payment-channel-update'));
}

export async function backendPaymentChannelsDelete(channelId: string) {
  return getSdkworkPaymentBackendSdkClient().payments.channels.delete(channelId);
}

export async function backendPaymentsRouteRulesList(params?: Parameters<BackendPaymentsService['routeRules']['list']>[0]) {
  return getSdkworkPaymentBackendSdkClient().payments.routeRules.list(params);
}

export async function backendPaymentRouteRulesCreate(body: CreateRouteRuleCommand) {
  return getSdkworkPaymentBackendSdkClient().payments.routeRules.create(body, createIdempotencyParams('payment-route-rule-create'));
}

export async function backendPaymentRouteRulesUpdate(routeRuleId: string, body: UpdateRouteRuleCommand) {
  return getSdkworkPaymentBackendSdkClient().payments.routeRules.update(routeRuleId, body, createIdempotencyParams('payment-route-rule-update'));
}

export async function backendPaymentRouteRulesDelete(routeRuleId: string) {
  return getSdkworkPaymentBackendSdkClient().payments.routeRules.delete(routeRuleId);
}

/** Checkout scene policies (which provider product serves a platform/OS). */
export async function backendPaymentsCheckoutScenePoliciesList(params?: { page?: number; pageSize?: number }) {
  return getSdkworkPaymentBackendSdkClient().payments.checkoutScenePolicies.list(params);
}

/**
 * Create or replace one checkout scene rule. The policy id is chosen by the
 * operator (the API is an idempotent PUT upsert); the backend validates the
 * values and audits the change.
 */
export async function backendPaymentCheckoutScenePolicyUpsert(
  policyId: string,
  body: CheckoutScenePolicyUpsertRequest,
) {
  return getSdkworkPaymentBackendSdkClient().payments.checkoutScenePolicies.update(
    policyId,
    body,
    createIdempotencyParams('payment-checkout-scene-policy-upsert'),
  );
}

export async function backendPaymentsIntentsList(params?: Parameters<BackendPaymentsService['intents']['list']>[0]) {
  return getSdkworkPaymentBackendSdkClient().payments.intents.list(params);
}

/**
 * Aggregated totals for the filtered payment record set. The console summary
 * must describe every matching record, not the visible page, so it is a
 * server-side aggregation over the same filters as the list.
 */
export async function backendPaymentRecordsSummary(
  params?: Parameters<BackendPaymentsService['intents']['summary']['retrieve']>[0],
): Promise<PaymentRecordsSummaryData> {
  return getSdkworkPaymentBackendSdkClient().payments.intents.summary.retrieve(params);
}

export async function backendPaymentIntentsRetrieve(paymentIntentId: string): Promise<PaymentIntent> {
  return getSdkworkPaymentBackendSdkClient().payments.intents.retrieve(paymentIntentId);
}

export async function backendPaymentsAttemptsList(params?: Parameters<BackendPaymentsService['attempts']['list']>[0]) {
  return getSdkworkPaymentBackendSdkClient().payments.attempts.list(params);
}

/**
 * Attempts list with the server-side filters the backend exposes (status,
 * provider, intent). Passing them as query parameters is what makes the list
 * answer "which attempts failed on Stripe for this payment", instead of only
 * narrowing the already-loaded page in the browser.
 */
export async function backendPaymentsAttemptsListFiltered(params?: PaymentListLoadParams) {
  const filters = params?.filters;
  const value = (key: string) => {
    const current = filters?.[key]?.trim();
    return current ? current : undefined;
  };
  return getSdkworkPaymentBackendSdkClient().payments.attempts.list({
    ...toPaymentListQuery(params),
    status: value('status') as NonNullable<PaymentAttemptListQuery>['status'],
    providerCode: value('providerCode'),
    paymentIntentId: value('paymentIntentId'),
  });
}

export async function backendPaymentsWebhookEventsList(params?: Parameters<BackendPaymentsService['webhookEvents']['list']>[0]) {
  return getSdkworkPaymentBackendSdkClient().payments.webhookEvents.list(params);
}

/** Webhook events list with server-side status/provider/event-type filters. */
export async function backendPaymentsWebhookEventsListFiltered(params?: PaymentListLoadParams) {
  const filters = params?.filters;
  const value = (key: string) => {
    const current = filters?.[key]?.trim();
    return current ? current : undefined;
  };
  return getSdkworkPaymentBackendSdkClient().payments.webhookEvents.list({
    ...toPaymentListQuery(params),
    status: value('status') as NonNullable<WebhookEventListQuery>['status'],
    providerCode: value('providerCode'),
    eventType: value('eventType'),
  });
}

export async function backendPaymentWebhookEventsReplay(eventId: string) {
  return getSdkworkPaymentBackendSdkClient().payments.webhookEvents.replay(eventId);
}

export async function backendPaymentsReconciliationRunsList(
  params?: Parameters<BackendPaymentsService['reconciliationRuns']['list']>[0],
) {
  return getSdkworkPaymentBackendSdkClient().payments.reconciliationRuns.list(params);
}

/** Reconciliation runs list with server-side status/provider/account filters. */
export async function backendPaymentsReconciliationRunsListFiltered(params?: PaymentListLoadParams) {
  const filters = params?.filters;
  const value = (key: string) => {
    const current = filters?.[key]?.trim();
    return current ? current : undefined;
  };
  return getSdkworkPaymentBackendSdkClient().payments.reconciliationRuns.list({
    ...toPaymentListQuery(params),
    status: value('status') as NonNullable<ReconciliationRunListQuery>['status'],
    providerCode: value('providerCode'),
    providerAccountId: value('providerAccountId'),
  });
}

export async function backendPaymentReconciliationRunsCreate(body: CreateReconciliationRunCommand) {
  return getSdkworkPaymentBackendSdkClient().payments.reconciliationRuns.create(body, createIdempotencyParams('reconciliation-run-create'));
}

export async function backendPaymentDevSandboxTrigger(body: SandboxTriggerCommand) {
  return getSdkworkPaymentBackendSdkClient().payments.dev.sandboxTrigger(body, createIdempotencyParams('dev-sandbox-trigger'));
}

export async function backendPaymentDevTestPayment(body: CreateTestPaymentCommand): Promise<TestPayment> {
  return getSdkworkPaymentBackendSdkClient().payments.dev.testPayments(
    body,
    createIdempotencyParams('test-payment'),
  );
}

export async function backendPaymentDevCheckAttemptStatus(body: CheckAttemptStatusCommand): Promise<CheckAttemptStatusResult> {
  return getSdkworkPaymentBackendSdkClient().payments.dev.checkAttemptStatus(
    body,
    createIdempotencyParams('check-attempt-status'),
  );
}

/**
 * Settles a one-cent test payment whose product cannot be completed from an
 * admin browser (the local sandbox and wallet payload products). The backend
 * ingests the event through the PSP webhook pipeline, so the attempt status,
 * webhook event record, and refund eligibility match a real callback.
 */
export async function backendPaymentDevSettleTestPayment(
  body: TestPaymentSettleCommand,
): Promise<TestPaymentActionResult> {
  return getSdkworkPaymentBackendSdkClient().payments.dev.settleTestPayment(
    body,
    createIdempotencyParams('settle-test-payment'),
  );
}

/**
 * Remaining payer inputs a product needs, derived from the product coverage
 * contract: the backend declares `openid` / `client_ip` / `buyer_id` per
 * product, and a missing input is a configuration finding the console must
 * collect before creating the checkout.
 */
export type TestPaymentPayerFieldName = 'openid' | 'client_ip' | 'buyer_id';

/** Products whose layout takes the payer identity proactively. */
export function testPaymentPayerFieldLabel(field: TestPaymentPayerFieldName): string {
  switch (field) {
    case 'openid':
      return 'Payer openid (the WeChat user paying)';
    case 'client_ip':
      return 'Payer client IP (the browser paying)';
    case 'buyer_id':
      return 'Alipay buyer user id (the Alipay user paying)';
    default:
      return field;
  }
}

/**
 * Closes a one-cent test payment's provider trade and closes the local attempt,
 * so an abandoned QR code, an unapproved hosted checkout, or a launcher that
 * cannot complete leaves nothing open on either side.
 */
export async function backendPaymentDevCancelTestPayment(
  body: TestPaymentCancelCommand,
): Promise<TestPaymentActionResult> {
  return getSdkworkPaymentBackendSdkClient().payments.dev.cancelTestPayment(
    body,
    createIdempotencyParams('cancel-test-payment'),
  );
}

/**
 * Service-provider × product coverage matrix: every product the shipped
 * adapters declare, plus the configuration still missing before a one-cent
 * test can run against it.
 */
export async function backendPaymentDevTestPaymentProducts(): Promise<TestPaymentProducts> {
  return getSdkworkPaymentBackendSdkClient().payments.dev.testPaymentProducts.list();
}

/**
 * Refunds a settled one-cent test payment through the production refund path
 * (domain rules, captured-total cap, provider submission, status machine), so
 * the console can prove the refund link of the chain too.
 */
export async function backendPaymentDevRefundTestPayment(
  body: TestPaymentRefundCommand,
): Promise<TestPaymentRefundResult> {
  return getSdkworkPaymentBackendSdkClient().payments.dev.refundTestPayment(
    body,
    createIdempotencyParams('refund-test-payment'),
  );
}

/**
 * Delivers a notification the deployment signed with the provider account's own
 * stored credential through the real verification and ingest pipeline, so
 * notification handling is testable without a public callback URL.
 */
export async function backendPaymentDevNotificationTest(
  body: TestPaymentNotificationCommand,
): Promise<TestPaymentNotificationResult> {
  return getSdkworkPaymentBackendSdkClient().payments.dev.notificationTest(
    body,
    createIdempotencyParams('notification-test'),
  );
}

// ---------------------------------------------------------------------------
// Payment domain settings (支付设置 → 域名设置)
// ---------------------------------------------------------------------------

/** Reads the tenant/organization H5 payment domain settings (never null). */
export async function backendPaymentDomainSettingRetrieve(): Promise<PaymentDomainSetting> {
  return getSdkworkPaymentBackendSdkClient().payments.domainSettings.retrieve();
}

/**
 * Reads the tenant anonymous-cashier key metadata (epoch, rotation, enabled,
 * provider). Key material never leaves the payment service.
 */
export async function backendPaymentCashierTokenSettingRetrieve(): Promise<CashierTokenSetting> {
  return getSdkworkPaymentBackendSdkClient().payments.cashierTokenSettings.retrieve();
}

/**
 * Enables or disables the anonymous cashier for the tenant.
 *
 * Disabling stops new short links immediately and makes existing short
 * links/tokens stop resolving (resolution checks the enabled flag). Enabling
 * again restores links that have not expired yet.
 */
export async function backendPaymentCashierTokenSettingUpdate(
  enabled: boolean,
): Promise<CashierTokenSetting> {
  return getSdkworkPaymentBackendSdkClient().payments.cashierTokenSettings.update({ enabled });
}

/**
 * Rotates the tenant anonymous-cashier signing key.
 *
 * `expectedEpoch` is the epoch the operator saw. A stale value is rejected with
 * a conflict instead of rotating twice (double-click / retried request) and
 * overwriting the rotation grace secret.
 */
export async function backendPaymentCashierTokenSettingRotate(
  expectedEpoch?: string,
): Promise<CashierTokenSetting> {
  return getSdkworkPaymentBackendSdkClient().payments.cashierTokenSettings.rotate(
    expectedEpoch === undefined ? undefined : { expectedEpoch },
  );
}

/**
 * Reveals the tenant's stored anonymous-cashier signing key.
 *
 * The response is the only place key material is returned; treat it as a secret
 * (never log it, never persist it in client state beyond the dialog lifetime).
 * `key` is `null` when no signing key is stored for the tenant yet; the
 * deployment key-encryption key is not a signing-key fallback.
 */
export async function backendPaymentCashierTokenSettingRevealKey(): Promise<CashierTokenSecretReveal> {
  return getSdkworkPaymentBackendSdkClient().payments.cashierTokenSettings.key.retrieve();
}

/**
 * Stores an operator-supplied anonymous-cashier signing key.
 *
 * Behaves like a rotation: the epoch advances and the replaced key keeps
 * verifying for the grace window.
 */
export async function backendPaymentCashierTokenSettingSetKey(
  key: string,
  expectedEpoch?: string,
): Promise<CashierTokenSetting> {
  return getSdkworkPaymentBackendSdkClient().payments.cashierTokenSettings.key.update(
    expectedEpoch === undefined ? { key } : { key, expectedEpoch },
  );
}

/** Saves the H5 payment domain settings. */
export async function backendPaymentDomainSettingUpdate(
  body: UpdatePaymentDomainSettingRequest,
): Promise<PaymentDomainSetting> {
  return getSdkworkPaymentBackendSdkClient().payments.domainSettings.update(
    body,
    createIdempotencyParams('payment-domain-setting-update'),
  );
}

/** Lists the callback (notify) domains configured for the tenant scope. */
export async function backendPaymentNotifyDomainsList(params?: Parameters<BackendPaymentsService['notifyDomains']['list']>[0]) {
  return getSdkworkPaymentBackendSdkClient().payments.notifyDomains.list(params ?? { page: 1, pageSize: 200 });
}

/** Creates a callback (notify) domain. */
export async function backendPaymentNotifyDomainCreate(body: NotifyDomainCreateRequest): Promise<NotifyDomain> {
  return getSdkworkPaymentBackendSdkClient().payments.notifyDomains.create(
    body,
    createIdempotencyParams('payment-notify-domain-create'),
  );
}

/** Updates a callback (notify) domain (set default, enable/disable, rename). */
export async function backendPaymentNotifyDomainUpdate(
  domainId: string,
  body: NotifyDomainUpdateRequest,
): Promise<NotifyDomain> {
  return getSdkworkPaymentBackendSdkClient().payments.notifyDomains.update(
    domainId,
    body,
    createIdempotencyParams('payment-notify-domain-update'),
  );
}

/** Deletes a callback (notify) domain. */
export async function backendPaymentNotifyDomainDelete(domainId: string): Promise<void> {
  return getSdkworkPaymentBackendSdkClient().payments.notifyDomains.delete(domainId);
}

// ---------------------------------------------------------------------------
// Refund management (payment capability backend surface)
// ---------------------------------------------------------------------------

export async function backendPaymentsRefundsList(
  params?: Parameters<BackendPaymentsService['refunds']['list']>[0],
) {
  return getSdkworkPaymentBackendSdkClient().payments.refunds.list(params);
}

/** Aggregated totals for the filtered refund set (same filters as the list). */
export async function backendRefundRecordsSummary(
  params?: Parameters<BackendPaymentsService['refunds']['summary']['retrieve']>[0],
): Promise<RefundRecordsSummaryData> {
  return getSdkworkPaymentBackendSdkClient().payments.refunds.summary.retrieve(params);
}

export async function backendPaymentRefundsRetrieve(refundId: string): Promise<Refund> {
  return getSdkworkPaymentBackendSdkClient().payments.refunds.retrieve(refundId);
}

export async function backendPaymentRefundsCreate(body: CreateRefundCommand, idempotencyKey: string): Promise<Refund> {
  return getSdkworkPaymentBackendSdkClient().payments.refunds.create(body, { idempotencyKey });
}

export async function backendPaymentRefundsRetry(refundId: string, body: RetryRefundCommand, idempotencyKey: string) {
  return getSdkworkPaymentBackendSdkClient().payments.refunds.retry(refundId, body, { idempotencyKey });
}

// ---------------------------------------------------------------------------
// Base-data reads (currencies/countries/dictionary served by the
// sdkwork-appbase base-data capability)
// ---------------------------------------------------------------------------

export async function backendBaseDataCurrenciesList(params?: Parameters<BackendBaseDataService['currencies']['list']>[0]) {
  return getSdkworkBaseDataBackendSdkClient().baseData.currencies.list(params);
}

export async function backendBaseDataCountriesList(params?: Parameters<BackendBaseDataService['countries']['list']>[0]) {
  return getSdkworkBaseDataBackendSdkClient().baseData.countries.list(params);
}

export async function backendBaseDataDictionariesList(params: Parameters<BackendBaseDataService['dictionaries']['list']>[0]) {
  return getSdkworkBaseDataBackendSdkClient().baseData.dictionaries.list(params);
}
