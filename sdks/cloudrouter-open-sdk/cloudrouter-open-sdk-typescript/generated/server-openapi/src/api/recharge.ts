import { aiApiPath } from './paths';
import type { ApiRequestOptions, HttpClient } from '../http/client';
import type { OpenAiRechargeCouponRedeemRequest, OpenAiRechargeOrderCreateRequest, OpenAiRechargeSubscriptionOrderCreateRequest, OpenAiRechargeBalance, OpenAiRechargeCouponRedemption, OpenAiRechargeOptions, OpenAiRechargeOrder, OpenAiRechargeSubscriptionOrder, OpenAiRechargeSubscriptionPlanList } from '../types';
export class RechargeSubscriptionsPlansApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** List relay subscription plans */
  async list(requestOptions?: ApiRequestOptions): Promise<OpenAiRechargeSubscriptionPlanList> {
    return this.client.request<OpenAiRechargeSubscriptionPlanList>(aiApiPath(`/recharge/subscriptions/plans`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any });
  }
}

export class RechargeSubscriptionsOrdersApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Create a relay subscription order */
  async create(body: OpenAiRechargeSubscriptionOrderCreateRequest, requestOptions?: ApiRequestOptions): Promise<OpenAiRechargeSubscriptionOrder> {
    return this.client.request<OpenAiRechargeSubscriptionOrder>(aiApiPath(`/recharge/subscriptions/orders`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }

/** Retrieve a relay subscription order */
  async retrieve(orderId: string, requestOptions?: ApiRequestOptions): Promise<OpenAiRechargeSubscriptionOrder> {
    return this.client.request<OpenAiRechargeSubscriptionOrder>(aiApiPath(`/recharge/subscriptions/orders/${serializePathParameter(orderId, { name: 'order_id', style: 'simple', explode: false })}`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any });
  }
}

export class RechargeSubscriptionsApi {
  public readonly orders: RechargeSubscriptionsOrdersApi;
  public readonly plans: RechargeSubscriptionsPlansApi;

  constructor(client: HttpClient) {
    this.orders = new RechargeSubscriptionsOrdersApi(client);
    this.plans = new RechargeSubscriptionsPlansApi(client);
  }

}

export class RechargeOrdersApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Create a relay recharge order */
  async create(body: OpenAiRechargeOrderCreateRequest, requestOptions?: ApiRequestOptions): Promise<OpenAiRechargeOrder> {
    return this.client.request<OpenAiRechargeOrder>(aiApiPath(`/recharge/orders`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }

/** Retrieve a relay recharge order */
  async retrieve(orderId: string, requestOptions?: ApiRequestOptions): Promise<OpenAiRechargeOrder> {
    return this.client.request<OpenAiRechargeOrder>(aiApiPath(`/recharge/orders/${serializePathParameter(orderId, { name: 'order_id', style: 'simple', explode: false })}`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any });
  }
}

export class RechargeOptionsApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Relay recharge options */
  async list(requestOptions?: ApiRequestOptions): Promise<OpenAiRechargeOptions> {
    return this.client.request<OpenAiRechargeOptions>(aiApiPath(`/recharge/options`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any });
  }
}

export class RechargeCouponsRedeemApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Redeem a relay coupon code */
  async create(body: OpenAiRechargeCouponRedeemRequest, requestOptions?: ApiRequestOptions): Promise<OpenAiRechargeCouponRedemption> {
    return this.client.request<OpenAiRechargeCouponRedemption>(aiApiPath(`/recharge/coupons/redeem`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'POST' as any, body, contentType: 'application/json' });
  }
}

export class RechargeCouponsApi {
  public readonly redeem: RechargeCouponsRedeemApi;

  constructor(client: HttpClient) {
    this.redeem = new RechargeCouponsRedeemApi(client);
  }

}

export class RechargeBalanceApi {
  private client: HttpClient;

  constructor(client: HttpClient) {
    this.client = client;
  }


/** Relay recharge balance */
  async list(requestOptions?: ApiRequestOptions): Promise<OpenAiRechargeBalance> {
    return this.client.request<OpenAiRechargeBalance>(aiApiPath(`/recharge/balance`), { ...(requestOptions?.signal !== undefined ? { signal: requestOptions.signal } : {}), ...(requestOptions?.timeout !== undefined ? { timeout: requestOptions.timeout } : {}), method: 'GET' as any });
  }
}

export class RechargeApi {
  public readonly balance: RechargeBalanceApi;
  public readonly coupons: RechargeCouponsApi;
  public readonly options: RechargeOptionsApi;
  public readonly orders: RechargeOrdersApi;
  public readonly subscriptions: RechargeSubscriptionsApi;

  constructor(client: HttpClient) {
    this.balance = new RechargeBalanceApi(client);
    this.coupons = new RechargeCouponsApi(client);
    this.options = new RechargeOptionsApi(client);
    this.orders = new RechargeOrdersApi(client);
    this.subscriptions = new RechargeSubscriptionsApi(client);
  }

}

export function createRechargeApi(client: HttpClient): RechargeApi {
  return new RechargeApi(client);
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
