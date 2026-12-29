import { backendApiPath } from './paths';
import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { AdminAnalyticsOverview, AdminAppSettingsResponse, AdminAppSettingsUpdateRequest, AdminAuthSettingsResponse, AdminAuthSettingsUpdateRequest, AdminDashboardOverview, AdminFirewallRuleCreateRequest, AdminIpLimitCreateRequest, AdminModelLimitCreateRequest, AdminRecordPage, AdminRecordSummary, AdminRecordSummaryListResponse, AdminRegistryDiscoverResponse, AdminRegistryInstancePage, AdminRegistryRegisterRequest, AdminRegistryRegistration, AdminRegistryRenewRequest, AdminRegistryServicesResponse, AdminRuntimeRegionSettingsResponse, AdminRuntimeRegionSettingsUpdateRequest, AdminServiceNodeCreateRequest, AdminServiceNodeItem, AdminServiceNodePage, AdminServiceNodeStatusUpdateRequest, AdminServiceNodeUpdateRequest, AdminSiteSettingsResponse, AdminSiteSettingsUpdateRequest, AdminTokenLimitCreateRequest, CacheNamespaceKeyPage, CacheOperationOutcome, CacheOverview, ChainPolicyInput, FirewallRuleItem, FirewallRulePage, InstallationStatusResponse, IpLimitRuleItem, IpLimitRulePage, JsonValue, ModelLimitRuleItem, ModelLimitRulePage, MonitorAlertPage, MonitorNodePage, MonitorPerformancePage, TokenLimitRuleItem, TokenLimitRulePage } from '../types';


export class SystemSiteSettingsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List settings */
  async retrieve(requestOptions?: ApiRequestOptions): Promise<AdminSiteSettingsResponse> {
    return this.client.request<AdminSiteSettingsResponse>(backendApiPath(`/system/site/settings`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }

/** Update settings */
  async update(body: AdminSiteSettingsUpdateRequest, requestOptions?: ApiRequestOptions): Promise<AdminSiteSettingsResponse> {
    return this.client.request<AdminSiteSettingsResponse>(backendApiPath(`/system/site/settings`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'PATCH' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }
}

export class SystemSiteApi {
  public readonly settings: SystemSiteSettingsApi;

  constructor(client: HttpClient) {
    this.settings = new SystemSiteSettingsApi(client);
  }

}

export class SystemServiceRegistryDiscoverApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Discover service */
  async retrieve(serviceName: string, requestOptions?: ApiRequestOptions): Promise<AdminRegistryDiscoverResponse> {
    return this.client.request<AdminRegistryDiscoverResponse>(backendApiPath(`/system/service_registry/services/${serializePathParameter(serviceName, { name: 'serviceName', style: 'simple', explode: false })}/discover`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }
}

export class SystemServiceRegistryServicesApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List services */
  async retrieve(requestOptions?: ApiRequestOptions): Promise<AdminRegistryServicesResponse> {
    return this.client.request<AdminRegistryServicesResponse>(backendApiPath(`/system/service_registry/services`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }
}

export class SystemServiceRegistryInstancesRenewApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Renew instance */
  async update(serviceName: string, instanceId: string, body: AdminRegistryRenewRequest, requestOptions?: ApiRequestOptions): Promise<AdminRegistryRegistration> {
    return this.client.request<AdminRegistryRegistration>(backendApiPath(`/system/service_registry/instances/${serializePathParameter(serviceName, { name: 'serviceName', style: 'simple', explode: false })}/${serializePathParameter(instanceId, { name: 'instanceId', style: 'simple', explode: false })}/renew`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'PUT' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }
}

export class SystemServiceRegistryInstancesApi {
  private client: HttpClient;
  public readonly renew: SystemServiceRegistryInstancesRenewApi;

  constructor(client: HttpClient) {
    this.client = client;
    this.renew = new SystemServiceRegistryInstancesRenewApi(client);
  }


/** Register instance */
  async create(body: AdminRegistryRegisterRequest, requestOptions?: ApiRequestOptions): Promise<AdminRegistryRegistration> {
    return this.client.request<AdminRegistryRegistration>(backendApiPath(`/system/service_registry/instances`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }

/** Deregister instance */
  async delete(serviceName: string, instanceId: string, requestOptions?: ApiRequestOptions): Promise<void> {
    return this.client.request<void>(backendApiPath(`/system/service_registry/instances/${serializePathParameter(serviceName, { name: 'serviceName', style: 'simple', explode: false })}/${serializePathParameter(instanceId, { name: 'instanceId', style: 'simple', explode: false })}`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'DELETE' as any });
  }
}

export interface SystemServiceRegistryListParams {
  service?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export class SystemServiceRegistryApi {
  private client: HttpClient;
  public readonly instances: SystemServiceRegistryInstancesApi;
  public readonly services: SystemServiceRegistryServicesApi;
  public readonly discover: SystemServiceRegistryDiscoverApi;

  constructor(client: HttpClient) {
    this.client = client;
    this.instances = new SystemServiceRegistryInstancesApi(client);
    this.services = new SystemServiceRegistryServicesApi(client);
    this.discover = new SystemServiceRegistryDiscoverApi(client);
  }


/** List instances */
  async list(params?: SystemServiceRegistryListParams, requestOptions?: ApiRequestOptions): Promise<AdminRegistryInstancePage> {
    const query = buildQueryString([
      { name: 'service', value: params?.service, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
      { name: 'page', value: params?.page, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AdminRegistryInstancePage>(appendQueryString(backendApiPath(`/system/service_registry/instances`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }
}

export class SystemServiceNodesStatusApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Update node status */
  async update(nodeId: string, body: AdminServiceNodeStatusUpdateRequest, requestOptions?: ApiRequestOptions): Promise<AdminServiceNodeItem> {
    return this.client.request<AdminServiceNodeItem>(backendApiPath(`/system/service_nodes/${serializePathParameter(nodeId, { name: 'nodeId', style: 'simple', explode: false })}/status`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'PUT' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }
}

export interface SystemServiceNodesListParams {
  q?: string;
  status?: 'enabled' | 'disabled';
  page?: number;
  pageSize?: number;
}

export class SystemServiceNodesApi {
  private client: HttpClient;
  public readonly status: SystemServiceNodesStatusApi;

  constructor(client: HttpClient) {
    this.client = client;
    this.status = new SystemServiceNodesStatusApi(client);
  }


/** List nodes */
  async list(params?: SystemServiceNodesListParams, requestOptions?: ApiRequestOptions): Promise<AdminServiceNodePage> {
    const query = buildQueryString([
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
      { name: 'status', value: params?.status, style: 'form', explode: true, allowReserved: false },
      { name: 'page', value: params?.page, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AdminServiceNodePage>(appendQueryString(backendApiPath(`/system/service_nodes`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }

/** Create node */
  async create(body: AdminServiceNodeCreateRequest, requestOptions?: ApiRequestOptions): Promise<AdminServiceNodeItem> {
    return this.client.request<AdminServiceNodeItem>(backendApiPath(`/system/service_nodes`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }

/** Delete node */
  async delete(nodeId: string, requestOptions?: ApiRequestOptions): Promise<void> {
    return this.client.request<void>(backendApiPath(`/system/service_nodes/${serializePathParameter(nodeId, { name: 'nodeId', style: 'simple', explode: false })}`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'DELETE' as any });
  }

/** Update node */
  async update(nodeId: string, body: AdminServiceNodeUpdateRequest, requestOptions?: ApiRequestOptions): Promise<AdminServiceNodeItem> {
    return this.client.request<AdminServiceNodeItem>(backendApiPath(`/system/service_nodes/${serializePathParameter(nodeId, { name: 'nodeId', style: 'simple', explode: false })}`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'PUT' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }
}

export class SystemRuntimeRegionSettingsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List settings */
  async retrieve(requestOptions?: ApiRequestOptions): Promise<AdminRuntimeRegionSettingsResponse> {
    return this.client.request<AdminRuntimeRegionSettingsResponse>(backendApiPath(`/system/runtime_region/settings`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }

/** Update settings */
  async update(body: AdminRuntimeRegionSettingsUpdateRequest, requestOptions?: ApiRequestOptions): Promise<AdminRuntimeRegionSettingsResponse> {
    return this.client.request<AdminRuntimeRegionSettingsResponse>(backendApiPath(`/system/runtime_region/settings`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'PATCH' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }
}

export class SystemRuntimeRegionApi {
  public readonly settings: SystemRuntimeRegionSettingsApi;

  constructor(client: HttpClient) {
    this.settings = new SystemRuntimeRegionSettingsApi(client);
  }

}

export interface SystemRecordsSummaryRetrieveParams {
  user?: string;
  seatId?: string;
  enterpriseOrderId?: string;
  membershipSeatAssignmentId?: string;
  organizationMemberId?: string;
}

export class SystemRecordsSummaryApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List seat summary */
  async retrieve(params?: SystemRecordsSummaryRetrieveParams, requestOptions?: ApiRequestOptions): Promise<AdminRecordSummary> {
    const query = buildQueryString([
      { name: 'user', value: params?.user, style: 'form', explode: true, allowReserved: false },
      { name: 'seat_id', value: params?.seatId, style: 'form', explode: true, allowReserved: false },
      { name: 'enterprise_order_id', value: params?.enterpriseOrderId, style: 'form', explode: true, allowReserved: false },
      { name: 'membership_seat_assignment_id', value: params?.membershipSeatAssignmentId, style: 'form', explode: true, allowReserved: false },
      { name: 'organization_member_id', value: params?.organizationMemberId, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AdminRecordSummary>(appendQueryString(backendApiPath(`/system/records/summary`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }
}

export interface SystemRecordsSeatSummariesListParams {
  membershipSeatAssignmentIds: string[];
  enterpriseOrderId?: string;
}

export class SystemRecordsSeatSummariesApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List seat summaries */
  async list(params: SystemRecordsSeatSummariesListParams, requestOptions?: ApiRequestOptions): Promise<AdminRecordSummaryListResponse> {
    const query = buildQueryString([
      { name: 'membership_seat_assignment_ids', value: params.membershipSeatAssignmentIds, style: 'form', explode: false, allowReserved: false },
      { name: 'enterprise_order_id', value: params.enterpriseOrderId, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AdminRecordSummaryListResponse>(appendQueryString(backendApiPath(`/system/records/summaries`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }
}

export interface SystemRecordsListParams {
  cursor?: string;
  pageSize?: number;
  user?: string;
  token?: string;
  model?: string;
  seatId?: string;
  enterpriseOrderId?: string;
  membershipSeatAssignmentId?: string;
  organizationMemberId?: string;
}

export class SystemRecordsApi {
  private client: HttpClient;
  public readonly seatSummaries: SystemRecordsSeatSummariesApi;
  public readonly summary: SystemRecordsSummaryApi;

  constructor(client: HttpClient) {
    this.client = client;
    this.seatSummaries = new SystemRecordsSeatSummariesApi(client);
    this.summary = new SystemRecordsSummaryApi(client);
  }


/** List logs */
  async list(params?: SystemRecordsListParams, requestOptions?: ApiRequestOptions): Promise<AdminRecordPage> {
    const query = buildQueryString([
      { name: 'cursor', value: params?.cursor, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'user', value: params?.user, style: 'form', explode: true, allowReserved: false },
      { name: 'token', value: params?.token, style: 'form', explode: true, allowReserved: false },
      { name: 'model', value: params?.model, style: 'form', explode: true, allowReserved: false },
      { name: 'seat_id', value: params?.seatId, style: 'form', explode: true, allowReserved: false },
      { name: 'enterprise_order_id', value: params?.enterpriseOrderId, style: 'form', explode: true, allowReserved: false },
      { name: 'membership_seat_assignment_id', value: params?.membershipSeatAssignmentId, style: 'form', explode: true, allowReserved: false },
      { name: 'organization_member_id', value: params?.organizationMemberId, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AdminRecordPage>(appendQueryString(backendApiPath(`/system/records`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }
}

export interface SystemRateLimitsModelsListParams {
  page?: number;
  pageSize?: number;
  q?: string;
}

export class SystemRateLimitsModelsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List model limits */
  async list(params?: SystemRateLimitsModelsListParams, requestOptions?: ApiRequestOptions): Promise<ModelLimitRulePage> {
    const query = buildQueryString([
      { name: 'page', value: params?.page, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<ModelLimitRulePage>(appendQueryString(backendApiPath(`/system/rate_limits/models`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }

/** Create model limit */
  async create(body: AdminModelLimitCreateRequest, requestOptions?: ApiRequestOptions): Promise<ModelLimitRuleItem> {
    return this.client.request<ModelLimitRuleItem>(backendApiPath(`/system/rate_limits/models`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }
}

export interface SystemRateLimitsIpListParams {
  page?: number;
  pageSize?: number;
  q?: string;
}

export class SystemRateLimitsIpApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List IP limits */
  async list(params?: SystemRateLimitsIpListParams, requestOptions?: ApiRequestOptions): Promise<IpLimitRulePage> {
    const query = buildQueryString([
      { name: 'page', value: params?.page, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<IpLimitRulePage>(appendQueryString(backendApiPath(`/system/rate_limits/ip`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }

/** Create IP limit */
  async create(body: AdminIpLimitCreateRequest, requestOptions?: ApiRequestOptions): Promise<IpLimitRuleItem> {
    return this.client.request<IpLimitRuleItem>(backendApiPath(`/system/rate_limits/ip`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }
}

export interface SystemRateLimitsApiKeysListParams {
  page?: number;
  pageSize?: number;
  q?: string;
}

export class SystemRateLimitsApiKeysApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List token limits */
  async list(params?: SystemRateLimitsApiKeysListParams, requestOptions?: ApiRequestOptions): Promise<TokenLimitRulePage> {
    const query = buildQueryString([
      { name: 'page', value: params?.page, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<TokenLimitRulePage>(appendQueryString(backendApiPath(`/system/rate_limits/api_keys`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }

/** Create token limit */
  async create(body: AdminTokenLimitCreateRequest, requestOptions?: ApiRequestOptions): Promise<TokenLimitRuleItem> {
    return this.client.request<TokenLimitRuleItem>(backendApiPath(`/system/rate_limits/api_keys`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }
}

export class SystemRateLimitsApi {
  public readonly apiKeys: SystemRateLimitsApiKeysApi;
  public readonly ip: SystemRateLimitsIpApi;
  public readonly models: SystemRateLimitsModelsApi;

  constructor(client: HttpClient) {
    this.apiKeys = new SystemRateLimitsApiKeysApi(client);
    this.ip = new SystemRateLimitsIpApi(client);
    this.models = new SystemRateLimitsModelsApi(client);
  }

}

export interface SystemMonitorPerformanceListParams {
  page?: number;
  pageSize?: number;
  q?: string;
}

export class SystemMonitorPerformanceApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List performance data */
  async list(params?: SystemMonitorPerformanceListParams, requestOptions?: ApiRequestOptions): Promise<MonitorPerformancePage> {
    const query = buildQueryString([
      { name: 'page', value: params?.page, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<MonitorPerformancePage>(appendQueryString(backendApiPath(`/system/monitor/performance`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }
}

export interface SystemMonitorNodesListParams {
  page?: number;
  pageSize?: number;
  q?: string;
}

export class SystemMonitorNodesApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List nodes */
  async list(params?: SystemMonitorNodesListParams, requestOptions?: ApiRequestOptions): Promise<MonitorNodePage> {
    const query = buildQueryString([
      { name: 'page', value: params?.page, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<MonitorNodePage>(appendQueryString(backendApiPath(`/system/monitor/nodes`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }
}

export interface SystemMonitorAlertsListParams {
  page?: number;
  pageSize?: number;
  q?: string;
}

export class SystemMonitorAlertsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List alerts */
  async list(params?: SystemMonitorAlertsListParams, requestOptions?: ApiRequestOptions): Promise<MonitorAlertPage> {
    const query = buildQueryString([
      { name: 'page', value: params?.page, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<MonitorAlertPage>(appendQueryString(backendApiPath(`/system/monitor/alerts`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }
}

export class SystemMonitorApi {
  public readonly alerts: SystemMonitorAlertsApi;
  public readonly nodes: SystemMonitorNodesApi;
  public readonly performance: SystemMonitorPerformanceApi;

  constructor(client: HttpClient) {
    this.alerts = new SystemMonitorAlertsApi(client);
    this.nodes = new SystemMonitorNodesApi(client);
    this.performance = new SystemMonitorPerformanceApi(client);
  }

}

export class SystemInstallationStatusApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List installation status */
  async retrieve(requestOptions?: ApiRequestOptions): Promise<InstallationStatusResponse> {
    return this.client.request<InstallationStatusResponse>(backendApiPath(`/system/installation/status`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }
}

export class SystemInstallationApi {
  public readonly status: SystemInstallationStatusApi;

  constructor(client: HttpClient) {
    this.status = new SystemInstallationStatusApi(client);
  }

}

export interface SystemFirewallsRulesListParams {
  page?: number;
  pageSize?: number;
  q?: string;
}

export class SystemFirewallsRulesApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List firewalls */
  async list(params?: SystemFirewallsRulesListParams, requestOptions?: ApiRequestOptions): Promise<FirewallRulePage> {
    const query = buildQueryString([
      { name: 'page', value: params?.page, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<FirewallRulePage>(appendQueryString(backendApiPath(`/system/firewalls/rules`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }

/** Create firewall */
  async create(body: AdminFirewallRuleCreateRequest, requestOptions?: ApiRequestOptions): Promise<FirewallRuleItem> {
    return this.client.request<FirewallRuleItem>(backendApiPath(`/system/firewalls/rules`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }

/** Delete firewall */
  async delete(ruleId: string, requestOptions?: ApiRequestOptions): Promise<void> {
    return this.client.request<void>(backendApiPath(`/system/firewalls/rules/${serializePathParameter(ruleId, { name: 'ruleId', style: 'simple', explode: false })}`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'DELETE' as any });
  }
}

export class SystemFirewallsApi {
  public readonly rules: SystemFirewallsRulesApi;

  constructor(client: HttpClient) {
    this.rules = new SystemFirewallsRulesApi(client);
  }

}

export class SystemDashboardAdminOverviewApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List dashboard data */
  async retrieve(requestOptions?: ApiRequestOptions): Promise<AdminDashboardOverview> {
    return this.client.request<AdminDashboardOverview>(backendApiPath(`/system/dashboard/admin/overview`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }
}

export class SystemDashboardAdminApi {
  public readonly overview: SystemDashboardAdminOverviewApi;

  constructor(client: HttpClient) {
    this.overview = new SystemDashboardAdminOverviewApi(client);
  }

}

export class SystemDashboardApi {
  public readonly admin: SystemDashboardAdminApi;

  constructor(client: HttpClient) {
    this.admin = new SystemDashboardAdminApi(client);
  }

}

export class SystemChainsPolicyApiKeyApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List API key chain policy */
  async retrieve(apiKeyId: string, requestOptions?: ApiRequestOptions): Promise<{ id: string; payload: Record<string, JsonValue>; policyName: string; scopeId: string; scopeType: number; updatedAt: string; }> {
    return this.client.request<{ id: string; payload: Record<string, JsonValue>; policyName: string; scopeId: string; scopeType: number; updatedAt: string; }>(backendApiPath(`/system/chains/policy/keys/${serializePathParameter(apiKeyId, { name: 'apiKeyId', style: 'simple', explode: false })}`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'item' });
  }
}

export class SystemChainsPolicyApi {
  private client: HttpClient;
  public readonly apiKey: SystemChainsPolicyApiKeyApi;

  constructor(client: HttpClient) {
    this.client = client;
    this.apiKey = new SystemChainsPolicyApiKeyApi(client);
  }


/** List chain policy */
  async retrieve(requestOptions?: ApiRequestOptions): Promise<{ id: string; payload: Record<string, JsonValue>; policyName: string; scopeId: string; scopeType: number; updatedAt: string; }> {
    return this.client.request<{ id: string; payload: Record<string, JsonValue>; policyName: string; scopeId: string; scopeType: number; updatedAt: string; }>(backendApiPath(`/system/chains/policy`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'item' });
  }

/** Update chain policy */
  async update(body: ChainPolicyInput, requestOptions?: ApiRequestOptions): Promise<{ id: string; payload: Record<string, JsonValue>; policyName: string; scopeId: string; scopeType: number; updatedAt: string; }> {
    return this.client.request<{ id: string; payload: Record<string, JsonValue>; policyName: string; scopeId: string; scopeType: number; updatedAt: string; }>(backendApiPath(`/system/chains/policy`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'PATCH' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'item' });
  }
}

export class SystemChainsApi {
  public readonly policy: SystemChainsPolicyApi;

  constructor(client: HttpClient) {
    this.policy = new SystemChainsPolicyApi(client);
  }

}

export class SystemCacheOverviewApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List overview */
  async retrieve(requestOptions?: ApiRequestOptions): Promise<CacheOverview> {
    return this.client.request<CacheOverview>(backendApiPath(`/system/cache/overview`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }
}

export interface SystemCacheNamespacesKeysListParams {
  pageSize?: number;
  cursor?: string;
}

export class SystemCacheNamespacesKeysApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List keys */
  async list(namespace_: string, params?: SystemCacheNamespacesKeysListParams, requestOptions?: ApiRequestOptions): Promise<CacheNamespaceKeyPage> {
    const query = buildQueryString([
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'cursor', value: params?.cursor, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<CacheNamespaceKeyPage>(appendQueryString(backendApiPath(`/system/cache/namespaces/${serializePathParameter(namespace_, { name: 'namespace', style: 'simple', explode: false })}/keys`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }

/** Delete key */
  async delete(namespace_: string, key: string, requestOptions?: ApiRequestOptions): Promise<void> {
    return this.client.request<void>(backendApiPath(`/system/cache/namespaces/${serializePathParameter(namespace_, { name: 'namespace', style: 'simple', explode: false })}/keys/${serializePathParameter(key, { name: 'key', style: 'simple', explode: false })}`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'DELETE' as any });
  }
}

export class SystemCacheNamespacesApi {
  private client: HttpClient;
  public readonly keys: SystemCacheNamespacesKeysApi;

  constructor(client: HttpClient) {
    this.client = client;
    this.keys = new SystemCacheNamespacesKeysApi(client);
  }


/** Delete namespace */
  async delete(namespace_: string, requestOptions?: ApiRequestOptions): Promise<void> {
    return this.client.request<void>(backendApiPath(`/system/cache/namespaces/${serializePathParameter(namespace_, { name: 'namespace', style: 'simple', explode: false })}`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'DELETE' as any });
  }

/** Refresh namespace */
  async refresh(namespace_: string, requestOptions?: ApiRequestOptions): Promise<CacheOperationOutcome> {
    return this.client.request<CacheOperationOutcome>(backendApiPath(`/system/cache/namespaces/${serializePathParameter(namespace_, { name: 'namespace', style: 'simple', explode: false })}/refresh`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, sdkworkUnwrapKind: 'data' });
  }
}

export class SystemCacheInstancesApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Delete instance */
  async delete(instanceName: string, requestOptions?: ApiRequestOptions): Promise<void> {
    return this.client.request<void>(backendApiPath(`/system/cache/instances/${serializePathParameter(instanceName, { name: 'instanceName', style: 'simple', explode: false })}`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'DELETE' as any });
  }

/** Refresh instance */
  async refresh(instanceName: string, requestOptions?: ApiRequestOptions): Promise<CacheOperationOutcome> {
    return this.client.request<CacheOperationOutcome>(backendApiPath(`/system/cache/instances/${serializePathParameter(instanceName, { name: 'instanceName', style: 'simple', explode: false })}/refresh`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, sdkworkUnwrapKind: 'data' });
  }
}

export class SystemCacheApi {
  private client: HttpClient;
  public readonly instances: SystemCacheInstancesApi;
  public readonly namespaces: SystemCacheNamespacesApi;
  public readonly overview: SystemCacheOverviewApi;

  constructor(client: HttpClient) {
    this.client = client;
    this.instances = new SystemCacheInstancesApi(client);
    this.namespaces = new SystemCacheNamespacesApi(client);
    this.overview = new SystemCacheOverviewApi(client);
  }


/** Refresh all */
  async refresh(requestOptions?: ApiRequestOptions): Promise<CacheOperationOutcome> {
    return this.client.request<CacheOperationOutcome>(backendApiPath(`/system/cache/refresh`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, sdkworkUnwrapKind: 'data' });
  }
}

export class SystemAuthSettingsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List cloud router auth settings */
  async retrieve(requestOptions?: ApiRequestOptions): Promise<AdminAuthSettingsResponse> {
    return this.client.request<AdminAuthSettingsResponse>(backendApiPath(`/system/auth/settings`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }

/** Update cloud router auth settings */
  async update(body: AdminAuthSettingsUpdateRequest, requestOptions?: ApiRequestOptions): Promise<AdminAuthSettingsResponse> {
    return this.client.request<AdminAuthSettingsResponse>(backendApiPath(`/system/auth/settings`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'PATCH' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }
}

export class SystemAuthApi {
  public readonly settings: SystemAuthSettingsApi;

  constructor(client: HttpClient) {
    this.settings = new SystemAuthSettingsApi(client);
  }

}

export interface SystemAppSettingsRetrieveParams {
  appId: string;
}

export interface SystemAppSettingsUpdateParams {
  appId: string;
}

export class SystemAppSettingsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Retrieve app settings */
  async retrieve(params: SystemAppSettingsRetrieveParams, requestOptions?: ApiRequestOptions): Promise<AdminAppSettingsResponse> {
    const query = buildQueryString([
      { name: 'app_id', value: params.appId, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AdminAppSettingsResponse>(appendQueryString(backendApiPath(`/system/app/settings`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }

/** Update app settings */
  async update(body: AdminAppSettingsUpdateRequest, params: SystemAppSettingsUpdateParams, requestOptions?: ApiRequestOptions): Promise<AdminAppSettingsResponse> {
    const query = buildQueryString([
      { name: 'app_id', value: params.appId, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AdminAppSettingsResponse>(appendQueryString(backendApiPath(`/system/app/settings`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'PATCH' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'data' });
  }
}

export class SystemAppApi {
  public readonly settings: SystemAppSettingsApi;

  constructor(client: HttpClient) {
    this.settings = new SystemAppSettingsApi(client);
  }

}

export interface SystemAnalyticsAdminOverviewRetrieveParams {
  timeRange?: 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  startTime?: string;
  endTime?: string;
  rankingSize?: number;
}

export class SystemAnalyticsAdminOverviewApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List overview */
  async retrieve(params?: SystemAnalyticsAdminOverviewRetrieveParams, requestOptions?: ApiRequestOptions): Promise<AdminAnalyticsOverview> {
    const query = buildQueryString([
      { name: 'time_range', value: params?.timeRange, style: 'form', explode: true, allowReserved: false },
      { name: 'start_time', value: params?.startTime, style: 'form', explode: true, allowReserved: false },
      { name: 'end_time', value: params?.endTime, style: 'form', explode: true, allowReserved: false },
      { name: 'ranking_size', value: params?.rankingSize, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AdminAnalyticsOverview>(appendQueryString(backendApiPath(`/system/analytics/admin/overview`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }
}

export class SystemAnalyticsAdminApi {
  public readonly overview: SystemAnalyticsAdminOverviewApi;

  constructor(client: HttpClient) {
    this.overview = new SystemAnalyticsAdminOverviewApi(client);
  }

}

export class SystemAnalyticsApi {
  public readonly admin: SystemAnalyticsAdminApi;

  constructor(client: HttpClient) {
    this.admin = new SystemAnalyticsAdminApi(client);
  }

}

export class SystemApi {
  public readonly analytics: SystemAnalyticsApi;
  public readonly app: SystemAppApi;
  public readonly auth: SystemAuthApi;
  public readonly cache: SystemCacheApi;
  public readonly chains: SystemChainsApi;
  public readonly dashboard: SystemDashboardApi;
  public readonly firewalls: SystemFirewallsApi;
  public readonly installation: SystemInstallationApi;
  public readonly monitor: SystemMonitorApi;
  public readonly rateLimits: SystemRateLimitsApi;
  public readonly records: SystemRecordsApi;
  public readonly runtimeRegion: SystemRuntimeRegionApi;
  public readonly serviceNodes: SystemServiceNodesApi;
  public readonly serviceRegistry: SystemServiceRegistryApi;
  public readonly site: SystemSiteApi;

  constructor(client: HttpClient) {
    this.analytics = new SystemAnalyticsApi(client);
    this.app = new SystemAppApi(client);
    this.auth = new SystemAuthApi(client);
    this.cache = new SystemCacheApi(client);
    this.chains = new SystemChainsApi(client);
    this.dashboard = new SystemDashboardApi(client);
    this.firewalls = new SystemFirewallsApi(client);
    this.installation = new SystemInstallationApi(client);
    this.monitor = new SystemMonitorApi(client);
    this.rateLimits = new SystemRateLimitsApi(client);
    this.records = new SystemRecordsApi(client);
    this.runtimeRegion = new SystemRuntimeRegionApi(client);
    this.serviceNodes = new SystemServiceNodesApi(client);
    this.serviceRegistry = new SystemServiceRegistryApi(client);
    this.site = new SystemSiteApi(client);
  }

}

export function createSystemApi(client: HttpClient): SystemApi {
  return new SystemApi(client);
}

function appendQueryString(path: string, rawQueryString: string): string {
  const query = rawQueryString.replace(/^\?+/, '');
  if (!query) {
    return path;
  }
  return path.includes('?') ? `${path}&${query}` : `${path}?${query}`;
}

interface PathParameterSpec {
  name: string;
  style: string;
  explode: boolean;
}

function serializePathParameter(value: unknown, spec: PathParameterSpec): string {
  if (value === undefined || value === null) {
    return '';
  }

  const style = spec.style || 'simple';
  if (Array.isArray(value)) {
    return serializePathArray(spec.name, value, style, spec.explode);
  }
  if (typeof value === 'object') {
    return serializePathObject(spec.name, value as Record<string, unknown>, style, spec.explode);
  }
  return pathPrefix(spec.name, style, false) + encodePathValue(serializePathPrimitive(value));
}

function serializePathArray(name: string, values: unknown[], style: string, explode: boolean): string {
  const serialized = values
    .filter((item) => item !== undefined && item !== null)
    .map((item) => encodePathValue(serializePathPrimitive(item)));
  if (serialized.length === 0) {
    return pathPrefix(name, style, false);
  }
  if (style === 'matrix') {
    return explode
      ? serialized.map((item) => `;${name}=${item}`).join('')
      : `;${name}=${serialized.join(',')}`;
  }
  return pathPrefix(name, style, false) + serialized.join(explode ? '.' : ',');
}

function serializePathObject(name: string, value: Record<string, unknown>, style: string, explode: boolean): string {
  const entries = Object.entries(value).filter(([, entryValue]) => entryValue !== undefined && entryValue !== null);
  if (entries.length === 0) {
    return pathPrefix(name, style, true);
  }
  if (style === 'matrix') {
    return explode
      ? entries.map(([key, entryValue]) => `;${encodePathValue(key)}=${encodePathValue(serializePathPrimitive(entryValue))}`).join('')
      : `;${name}=${entries.flatMap(([key, entryValue]) => [encodePathValue(key), encodePathValue(serializePathPrimitive(entryValue))]).join(',')}`;
  }
  const serialized = explode
    ? entries.map(([key, entryValue]) => `${encodePathValue(key)}=${encodePathValue(serializePathPrimitive(entryValue))}`).join(style === 'label' ? '.' : ',')
    : entries.flatMap(([key, entryValue]) => [encodePathValue(key), encodePathValue(serializePathPrimitive(entryValue))]).join(',');
  return pathPrefix(name, style, true) + serialized;
}

function pathPrefix(name: string, style: string, _objectValue: boolean): string {
  if (style === 'label') return '.';
  if (style === 'matrix') return `;${name}`;
  return '';
}

function encodePathValue(value: string): string {
  return encodeURIComponent(value);
}

function serializePathPrimitive(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}
interface QueryParameterSpec {
  name: string;
  value: unknown;
  style: string;
  explode: boolean;
  allowReserved: boolean;
  contentType?: string;
}

function buildQueryString(parameters: QueryParameterSpec[]): string {
  const pairs: string[] = [];
  for (const parameter of parameters) {
    appendSerializedParameter(pairs, parameter);
  }
  return pairs.join('&');
}

function appendSerializedParameter(pairs: string[], parameter: QueryParameterSpec): void {
  if (parameter.value === undefined || parameter.value === null) {
    return;
  }

  if (parameter.contentType) {
    pairs.push(`${encodeQueryComponent(parameter.name)}=${encodeQueryValue(JSON.stringify(parameter.value), parameter.allowReserved)}`);
    return;
  }

  const style = parameter.style || 'form';
  if (style === 'deepObject') {
    appendDeepObjectParameter(pairs, parameter.name, parameter.value, parameter.allowReserved);
    return;
  }

  if (Array.isArray(parameter.value)) {
    appendArrayParameter(pairs, parameter.name, parameter.value, style, parameter.explode, parameter.allowReserved);
    return;
  }

  if (typeof parameter.value === 'object') {
    appendObjectParameter(pairs, parameter.name, parameter.value as Record<string, unknown>, style, parameter.explode, parameter.allowReserved);
    return;
  }

  pairs.push(`${encodeQueryComponent(parameter.name)}=${encodeQueryValue(serializePrimitive(parameter.value), parameter.allowReserved)}`);
}

function appendArrayParameter(
  pairs: string[],
  name: string,
  value: unknown[],
  style: string,
  explode: boolean,
  allowReserved: boolean,
): void {
  const values = value
    .filter((item) => item !== undefined && item !== null)
    .map((item) => serializePrimitive(item));
  if (values.length === 0) {
    return;
  }

  if (style === 'form' && explode) {
    for (const item of values) {
      pairs.push(`${encodeQueryComponent(name)}=${encodeQueryValue(item, allowReserved)}`);
    }
    return;
  }

  pairs.push(`${encodeQueryComponent(name)}=${encodeQueryValue(values.join(','), allowReserved)}`);
}

function appendObjectParameter(
  pairs: string[],
  name: string,
  value: Record<string, unknown>,
  style: string,
  explode: boolean,
  allowReserved: boolean,
): void {
  const entries = Object.entries(value).filter(([, entryValue]) => entryValue !== undefined && entryValue !== null);
  if (entries.length === 0) {
    return;
  }

  if (style === 'form' && explode) {
    for (const [key, entryValue] of entries) {
      pairs.push(`${encodeQueryComponent(key)}=${encodeQueryValue(serializePrimitive(entryValue), allowReserved)}`);
    }
    return;
  }

  const serialized = entries.flatMap(([key, entryValue]) => [key, serializePrimitive(entryValue)]).join(',');
  pairs.push(`${encodeQueryComponent(name)}=${encodeQueryValue(serialized, allowReserved)}`);
}

function appendDeepObjectParameter(
  pairs: string[],
  name: string,
  value: unknown,
  allowReserved: boolean,
): void {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    pairs.push(`${encodeQueryComponent(name)}=${encodeQueryValue(serializePrimitive(value), allowReserved)}`);
    return;
  }

  for (const [key, entryValue] of Object.entries(value as Record<string, unknown>)) {
    if (entryValue === undefined || entryValue === null) {
      continue;
    }
    pairs.push(`${encodeQueryComponent(`${name}[${key}]`)}=${encodeQueryValue(serializePrimitive(entryValue), allowReserved)}`);
  }
}

function serializePrimitive(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

function encodeQueryComponent(value: string): string {
  return encodeURIComponent(value);
}

function encodeQueryValue(value: string, allowReserved: boolean): string {
  const encoded = encodeURIComponent(value);
  if (!allowReserved) {
    return encoded;
  }
  return encoded.replace(/%3A/gi, ':')
    .replace(/%2F/gi, '/')
    .replace(/%3F/gi, '?')
    .replace(/%23/gi, '#')
    .replace(/%5B/gi, '[')
    .replace(/%5D/gi, ']')
    .replace(/%40/gi, '@')
    .replace(/%21/gi, '!')
    .replace(/%24/gi, '$')
    .replace(/%26/gi, '&')
    .replace(/%27/gi, "'")
    .replace(/%28/gi, '(')
    .replace(/%29/gi, ')')
    .replace(/%2A/gi, '*')
    .replace(/%2B/gi, '+')
    .replace(/%2C/gi, ',')
    .replace(/%3B/gi, ';')
    .replace(/%3D/gi, '=');
}
