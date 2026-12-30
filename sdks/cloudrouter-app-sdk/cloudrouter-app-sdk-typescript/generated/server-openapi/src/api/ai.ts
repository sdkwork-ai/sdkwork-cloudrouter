import { appApiPath } from './paths';
import type { ApiRequestOptions, HttpClient } from '../http/client';

import type { AppModelProviderConfig, AppRoutingAccountGroupListResponse, AppRoutingApiKeyListResponse, AppRoutingModelGroupCatalog, AppRoutingModelGroupDefaultRequest, AppRoutingModelGroupDefaults, AppRoutingModelGroupDefaultSetResponse, AppRoutingModelGroups, AppRoutingRequestTraceListResponse, AppRoutingUsageSnapshot, DashboardOverviewResponse, GatewayTracesPage, OfficialPricingCatalogResponse, SettlementsDashboardSnapshot, UsageLogsResponse } from '../types';


export interface AiUsageLogsListParams {
  cursor?: string;
  pageSize?: number;
  q?: string;
  status?: 'success' | 'error';
  startTime?: string;
  endTime?: string;
  membershipSeatAssignmentId?: string;
  organizationMemberId?: string;
}

export class AiUsageLogsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List logs */
  async list(params?: AiUsageLogsListParams, requestOptions?: ApiRequestOptions): Promise<UsageLogsResponse> {
    const query = buildQueryString([
      { name: 'cursor', value: params?.cursor, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
      { name: 'status', value: params?.status, style: 'form', explode: true, allowReserved: false },
      { name: 'start_time', value: params?.startTime, style: 'form', explode: true, allowReserved: false },
      { name: 'end_time', value: params?.endTime, style: 'form', explode: true, allowReserved: false },
      { name: 'membership_seat_assignment_id', value: params?.membershipSeatAssignmentId, style: 'form', explode: true, allowReserved: false },
      { name: 'organization_member_id', value: params?.organizationMemberId, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<UsageLogsResponse>(appendQueryString(appApiPath(`/ai/usage/logs`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }
}

export class AiUsageApi {
  public readonly logs: AiUsageLogsApi;

  constructor(client: HttpClient) {
    this.logs = new AiUsageLogsApi(client);
  }

}

export interface AiSettlementsDashboardRetrieveParams {
  year?: string;
}

export class AiSettlementsDashboardApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List settlements dashboard */
  async retrieve(params?: AiSettlementsDashboardRetrieveParams, requestOptions?: ApiRequestOptions): Promise<SettlementsDashboardSnapshot> {
    const query = buildQueryString([
      { name: 'year', value: params?.year, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<SettlementsDashboardSnapshot>(appendQueryString(appApiPath(`/ai/settlements/dashboard`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }
}

export class AiSettlementsApi {
  public readonly dashboard: AiSettlementsDashboardApi;

  constructor(client: HttpClient) {
    this.dashboard = new AiSettlementsDashboardApi(client);
  }

}

export class AiRoutingUsageApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List routing usage */
  async retrieve(requestOptions?: ApiRequestOptions): Promise<AppRoutingUsageSnapshot> {
    return this.client.request<AppRoutingUsageSnapshot>(appApiPath(`/ai/routing/usage`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }
}

export interface AiRoutingRequestTracesListParams {
  cursor?: string;
  pageSize?: number;
  q?: string;
}

export class AiRoutingRequestTracesApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List routing request traces */
  async list(params?: AiRoutingRequestTracesListParams, requestOptions?: ApiRequestOptions): Promise<AppRoutingRequestTraceListResponse> {
    const query = buildQueryString([
      { name: 'cursor', value: params?.cursor, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AppRoutingRequestTraceListResponse>(appendQueryString(appApiPath(`/ai/routing/request_traces`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }
}

export interface AiRoutingModelGroupsRetrieveParams {
  model: string;
}

export class AiRoutingModelGroupsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List model groups */
  async retrieve(params: AiRoutingModelGroupsRetrieveParams, requestOptions?: ApiRequestOptions): Promise<AppRoutingModelGroups> {
    const query = buildQueryString([
      { name: 'model', value: params.model, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AppRoutingModelGroups>(appendQueryString(appApiPath(`/ai/routing/model_groups`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'item' });
  }
}

export class AiRoutingModelGroupDefaultsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List model group defaults */
  async retrieve(requestOptions?: ApiRequestOptions): Promise<AppRoutingModelGroupDefaults> {
    return this.client.request<AppRoutingModelGroupDefaults>(appApiPath(`/ai/routing/model_group_defaults`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'item' });
  }

/** Set model group default */
  async update(body: AppRoutingModelGroupDefaultRequest, requestOptions?: ApiRequestOptions): Promise<AppRoutingModelGroupDefaultSetResponse> {
    return this.client.request<AppRoutingModelGroupDefaultSetResponse>(appApiPath(`/ai/routing/model_group_defaults`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'PUT' as any, body, contentType: 'application/json', sdkworkUnwrapKind: 'command' });
  }
}

export interface AiRoutingModelGroupCatalogRetrieveParams {
  modality?: 'text' | 'image' | 'video' | 'audio' | 'music';
  vendorCode?: string;
}

export class AiRoutingModelGroupCatalogApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List model group catalog */
  async retrieve(params?: AiRoutingModelGroupCatalogRetrieveParams, requestOptions?: ApiRequestOptions): Promise<AppRoutingModelGroupCatalog> {
    const query = buildQueryString([
      { name: 'modality', value: params?.modality, style: 'form', explode: true, allowReserved: false },
      { name: 'vendor_code', value: params?.vendorCode, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AppRoutingModelGroupCatalog>(appendQueryString(appApiPath(`/ai/routing/model_group_catalog`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'item' });
  }
}

export interface AiRoutingApiKeysListParams {
  page?: number;
  pageSize?: number;
  q?: string;
}

export class AiRoutingApiKeysApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List routing API keys */
  async list(params?: AiRoutingApiKeysListParams, requestOptions?: ApiRequestOptions): Promise<AppRoutingApiKeyListResponse> {
    const query = buildQueryString([
      { name: 'page', value: params?.page, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AppRoutingApiKeyListResponse>(appendQueryString(appApiPath(`/ai/routing/api_keys`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }
}

export interface AiRoutingAccountGroupsListParams {
  page?: number;
  pageSize?: number;
  q?: string;
}

export class AiRoutingAccountGroupsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List routing account groups */
  async list(params?: AiRoutingAccountGroupsListParams, requestOptions?: ApiRequestOptions): Promise<AppRoutingAccountGroupListResponse> {
    const query = buildQueryString([
      { name: 'page', value: params?.page, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AppRoutingAccountGroupListResponse>(appendQueryString(appApiPath(`/ai/routing/account_groups`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }
}

export class AiRoutingApi {
  public readonly accountGroups: AiRoutingAccountGroupsApi;
  public readonly apiKeys: AiRoutingApiKeysApi;
  public readonly modelGroupCatalog: AiRoutingModelGroupCatalogApi;
  public readonly modelGroupDefaults: AiRoutingModelGroupDefaultsApi;
  public readonly modelGroups: AiRoutingModelGroupsApi;
  public readonly requestTraces: AiRoutingRequestTracesApi;
  public readonly usage: AiRoutingUsageApi;

  constructor(client: HttpClient) {
    this.accountGroups = new AiRoutingAccountGroupsApi(client);
    this.apiKeys = new AiRoutingApiKeysApi(client);
    this.modelGroupCatalog = new AiRoutingModelGroupCatalogApi(client);
    this.modelGroupDefaults = new AiRoutingModelGroupDefaultsApi(client);
    this.modelGroups = new AiRoutingModelGroupsApi(client);
    this.requestTraces = new AiRoutingRequestTracesApi(client);
    this.usage = new AiRoutingUsageApi(client);
  }

}

export interface AiPricingRatesListParams {
  category?: 'all' | 'llm' | 'image' | 'video' | 'audio' | 'music' | 'embedding' | 'sound' | 'api' | 'other';
  q?: string;
  vendorCode?: string;
  regionCode?: string;
  meterCode?: string;
  currencyCode?: string;
  page?: number;
  pageSize?: number;
}

export class AiPricingRatesApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List official pricing rates */
  async list(params?: AiPricingRatesListParams, requestOptions?: ApiRequestOptions): Promise<OfficialPricingCatalogResponse> {
    const query = buildQueryString([
      { name: 'category', value: params?.category, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
      { name: 'vendor_code', value: params?.vendorCode, style: 'form', explode: true, allowReserved: false },
      { name: 'region_code', value: params?.regionCode, style: 'form', explode: true, allowReserved: false },
      { name: 'meter_code', value: params?.meterCode, style: 'form', explode: true, allowReserved: false },
      { name: 'currency_code', value: params?.currencyCode, style: 'form', explode: true, allowReserved: false },
      { name: 'page', value: params?.page, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<OfficialPricingCatalogResponse>(appendQueryString(appApiPath(`/ai/pricing/rates`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }
}

export class AiPricingApi {
  public readonly rates: AiPricingRatesApi;

  constructor(client: HttpClient) {
    this.rates = new AiPricingRatesApi(client);
  }

}

export interface AiModelProviderConfigRetrieveParams {
  modality?: 'text' | 'image' | 'video' | 'audio' | 'music';
}

export class AiModelProviderConfigApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List model provider config */
  async retrieve(params?: AiModelProviderConfigRetrieveParams, requestOptions?: ApiRequestOptions): Promise<AppModelProviderConfig> {
    const query = buildQueryString([
      { name: 'modality', value: params?.modality, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<AppModelProviderConfig>(appendQueryString(appApiPath(`/ai/model_provider_config`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }
}

export interface AiGatewayTracesListParams {
  cursor?: string;
  pageSize?: number;
  q?: string;
}

export class AiGatewayTracesApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List traces */
  async list(params?: AiGatewayTracesListParams, requestOptions?: ApiRequestOptions): Promise<GatewayTracesPage> {
    const query = buildQueryString([
      { name: 'cursor', value: params?.cursor, style: 'form', explode: true, allowReserved: false },
      { name: 'page_size', value: params?.pageSize, style: 'form', explode: true, allowReserved: false },
      { name: 'q', value: params?.q, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<GatewayTracesPage>(appendQueryString(appApiPath(`/ai/gateway/traces`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'page' });
  }
}

export class AiGatewayApi {
  public readonly traces: AiGatewayTracesApi;

  constructor(client: HttpClient) {
    this.traces = new AiGatewayTracesApi(client);
  }

}

export interface AiDashboardOverviewRetrieveParams {
  timeRange?: 'hourly' | 'daily' | 'monthly' | 'yearly';
  startTime?: string;
  endTime?: string;
}

export class AiDashboardOverviewApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List dashboard overview */
  async retrieve(params?: AiDashboardOverviewRetrieveParams, requestOptions?: ApiRequestOptions): Promise<DashboardOverviewResponse> {
    const query = buildQueryString([
      { name: 'time_range', value: params?.timeRange, style: 'form', explode: true, allowReserved: false },
      { name: 'start_time', value: params?.startTime, style: 'form', explode: true, allowReserved: false },
      { name: 'end_time', value: params?.endTime, style: 'form', explode: true, allowReserved: false },
    ]);
    return this.client.request<DashboardOverviewResponse>(appendQueryString(appApiPath(`/ai/dashboard/overview`), query), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any, sdkworkUnwrapKind: 'data' });
  }
}

export class AiDashboardApi {
  public readonly overview: AiDashboardOverviewApi;

  constructor(client: HttpClient) {
    this.overview = new AiDashboardOverviewApi(client);
  }

}

export class AiApi {
  public readonly dashboard: AiDashboardApi;
  public readonly gateway: AiGatewayApi;
  public readonly modelProviderConfig: AiModelProviderConfigApi;
  public readonly pricing: AiPricingApi;
  public readonly routing: AiRoutingApi;
  public readonly settlements: AiSettlementsApi;
  public readonly usage: AiUsageApi;

  constructor(client: HttpClient) {
    this.dashboard = new AiDashboardApi(client);
    this.gateway = new AiGatewayApi(client);
    this.modelProviderConfig = new AiModelProviderConfigApi(client);
    this.pricing = new AiPricingApi(client);
    this.routing = new AiRoutingApi(client);
    this.settlements = new AiSettlementsApi(client);
    this.usage = new AiUsageApi(client);
  }

}

export function createAiApi(client: HttpClient): AiApi {
  return new AiApi(client);
}

function appendQueryString(path: string, rawQueryString: string): string {
  const query = rawQueryString.replace(/^\?+/, '');
  if (!query) {
    return path;
  }
  return path.includes('?') ? `${path}&${query}` : `${path}?${query}`;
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
