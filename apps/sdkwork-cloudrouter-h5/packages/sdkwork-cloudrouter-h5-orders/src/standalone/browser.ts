/**
 * Framework-free browser primitives for the dedicated cashier entry.
 *
 * The React order surface consumes `@sdkwork/order-mobile-react-orders`; the
 * standalone cashier bundle must not pull that UI barrel (icons/animation/order
 * pages) into the first paint. These helpers mirror the same provider
 * environment, WeChat JSAPI, form-post and order-title rules for the vanilla
 * controller while the shared payment-method/launch/phase matrix stays in
 * `anonymousPaymentLaunch.ts`.
 */
export type PaymentEnvironment = 'alipay' | 'wechat' | 'browser';

const ALIPAY_UA_PATTERN = /AlipayClient/i;
const WECHAT_UA_PATTERN = /MicroMessenger/i;
const MOBILE_UA_PATTERN =
  /Android|iPhone|iPad|iPod|Mobile|Windows Phone|webOS|BlackBerry|IEMobile|Opera Mini/i;

export function detectPaymentEnvironment(userAgent?: string): PaymentEnvironment {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  if (ALIPAY_UA_PATTERN.test(ua)) return 'alipay';
  if (WECHAT_UA_PATTERN.test(ua)) return 'wechat';
  return 'browser';
}

export function isMobileDevice(userAgent?: string): boolean {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return MOBILE_UA_PATTERN.test(ua);
}

interface WeixinJSBridgeLike {
  invoke(
    action: string,
    payload: Record<string, unknown>,
    callback: (result: Record<string, unknown>) => void,
  ): void;
}

interface WeixinWindow extends Window {
  WeixinJSBridge?: WeixinJSBridgeLike;
}

export interface WechatJsapiInvokeResult {
  readonly errMsg?: string;
  readonly [key: string]: unknown;
}

const WECHAT_JSAPI_UNAVAILABLE_ERROR = 'WECHAT_JSAPI_UNAVAILABLE';

function getWeixinJSBridge(): WeixinJSBridgeLike | undefined {
  return (window as WeixinWindow).WeixinJSBridge;
}

function waitForWeixinJSBridge(timeoutMs = 4000): Promise<WeixinJSBridgeLike | null> {
  const existing = getWeixinJSBridge();
  if (existing) return Promise.resolve(existing);
  return new Promise((resolve) => {
    let settled = false;
    let timer = 0;
    const finish = (bridge: WeixinJSBridgeLike | null) => {
      if (settled) return;
      settled = true;
      document.removeEventListener('WeixinJSBridgeReady', handleReady);
      document.removeEventListener('onWeixinJSBridgeReady', handleReady);
      window.clearTimeout(timer);
      resolve(bridge);
    };
    const handleReady = () => finish(getWeixinJSBridge() ?? null);
    timer = window.setTimeout(() => finish(getWeixinJSBridge() ?? null), timeoutMs);
    document.addEventListener('WeixinJSBridgeReady', handleReady, false);
    document.addEventListener('onWeixinJSBridgeReady', handleReady, false);
  });
}

export async function invokeWechatJsapiPayment(
  payload: Record<string, unknown>,
): Promise<WechatJsapiInvokeResult> {
  const bridge = await waitForWeixinJSBridge();
  if (!bridge) {
    throw new Error(WECHAT_JSAPI_UNAVAILABLE_ERROR);
  }
  return new Promise((resolve) => {
    bridge.invoke('getBrandWCPayRequest', payload, (result) => {
      resolve((result ?? {}) as WechatJsapiInvokeResult);
    });
  });
}

export function isWechatJsapiResultOk(result: WechatJsapiInvokeResult): boolean {
  const errMsg = String(result.errMsg ?? '').toLowerCase();
  return !errMsg || errMsg.includes('ok');
}

export function isWechatJsapiResultCancelled(result: WechatJsapiInvokeResult): boolean {
  return String(result.errMsg ?? '').toLowerCase().includes('cancel');
}

const FORM_TAG_PATTERN = /<form\b([^>]*)>([\s\S]*?)<\/form>/iu;
const INPUT_TAG_PATTERN = /<input\b([^>]*?)\/?>/giu;
const ATTRIBUTE_PATTERN =
  /([A-Za-z_:][-A-Za-z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gu;

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&quot;/giu, '"')
    .replace(/&#0*39;|&apos;/giu, "'")
    .replace(/&lt;/giu, '<')
    .replace(/&gt;/giu, '>')
    .replace(/&#0*38;|&amp;/giu, '&');
}

function readAttributes(source: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const match of source.matchAll(ATTRIBUTE_PATTERN)) {
    const name = match[1]?.trim().toLowerCase();
    if (!name) continue;
    attributes[name] = decodeHtmlEntities(match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attributes;
}

export function submitPaymentForm(html: string): boolean {
  if (typeof document === 'undefined') return false;
  const formMatch = FORM_TAG_PATTERN.exec(html);
  if (!formMatch) return false;
  const attributes = readAttributes(formMatch[1] ?? '');
  const action = (attributes.action ?? '').trim();
  if (!action) return false;
  const method = (attributes.method ?? 'post').trim().toLowerCase() === 'get' ? 'get' : 'post';
  const form = document.createElement('form');
  form.method = method;
  form.action = action;
  form.style.display = 'none';
  for (const match of (formMatch[2] ?? '').matchAll(INPUT_TAG_PATTERN)) {
    const inputAttributes = readAttributes(match[1] ?? '');
    const name = (inputAttributes.name ?? '').trim();
    if (!name || (inputAttributes.type ?? '').trim().toLowerCase() === 'submit') continue;
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = inputAttributes.value ?? '';
    form.appendChild(input);
  }
  document.body.appendChild(form);
  try {
    HTMLFormElement.prototype.submit.call(form);
  } finally {
    form.remove();
  }
  return true;
}

const KNOWN_SUBJECT_KEYS: Readonly<Record<string, string>> = {
  membership: 'orders.subject_membership',
  'membership subscription': 'orders.subject_membership',
  vip: 'orders.subject_membership',
  'vip membership': 'orders.subject_membership',
  points_recharge: 'orders.subject_points_recharge',
  'points recharge': 'orders.subject_points_recharge',
  token_bank_recharge: 'orders.subject_token_bank_recharge',
  'token bank recharge': 'orders.subject_token_bank_recharge',
  token_bank_plan_purchase: 'orders.subject_token_bank_plan_purchase',
  'token bank plan purchase': 'orders.subject_token_bank_plan_purchase',
  token_bank_plan_renewal: 'orders.subject_token_bank_plan_renewal',
  'token bank plan renewal': 'orders.subject_token_bank_plan_renewal',
  account_recharge_package: 'orders.subject_account_recharge_package',
  'account recharge package': 'orders.subject_account_recharge_package',
  coupon_recharge: 'orders.subject_coupon_recharge',
  'coupon recharge': 'orders.subject_coupon_recharge',
  refund_request: 'orders.subject_refund_request',
  'refund request': 'orders.subject_refund_request',
  cash_withdrawal: 'orders.subject_cash_withdrawal',
  'cash withdrawal': 'orders.subject_cash_withdrawal',
  product: 'orders.subject_product',
  virtual_goods: 'orders.subject_virtual_goods',
  'virtual goods': 'orders.subject_virtual_goods',
};

export function localizeOrderTitle(
  label: string,
  t: (key: string, defaultValue?: string) => string,
): string {
  if (!label) return label;
  const normalized = label.trim().toLowerCase().replace(/_/g, ' ').replace(/\s+/g, ' ');
  const key = KNOWN_SUBJECT_KEYS[normalized];
  return key ? t(key, label) : label;
}
