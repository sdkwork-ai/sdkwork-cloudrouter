/**
 * Dedicated mobile cashier entry.
 *
 * Loads only the framework-free cashier controller + generated order SDK (no
 * React, no react-router, no i18next, no console/community/order-mobile UI).
 * The production edge serves this entry for mobile `/cashier/{token}` deep
 * links and injects the first server-rendered view into the document.
 */
import {
  initCloudRouterH5OrderAppSdkClient,
  loadRuntimeEnv,
  readCloudRouterSession,
  resolveCloudRouterAppApiBaseUrl,
} from '@sdkwork/cloudrouter-h5-core/cashier';
import { resolveConsoleLocale } from '@sdkwork/cloudrouter-h5-i18n/locale';
import {
  createStandaloneCashierTranslator,
  exchangeStandaloneLegacyCashierToken,
  mountStandaloneCashier,
  renderStandaloneCashierEntryError,
  renderStandaloneCashierStatus,
  resolveStandaloneOwnCashierOrderId,
} from '@sdkwork/cloudrouter-h5-orders/standalone';

import { planCashierEntry } from './commerce/cashierEntry.js';
import { readCashierBootstrap } from './commerce/cashierBootstrap.js';
import { initializeThemePreferences } from './themePreference.js';
import './cashier.css';

interface CashierLocation {
  readonly segment: string | undefined;
  readonly outTradeNo: string | null;
}

const MISSING_TRADE_NO_MESSAGE =
  '该收款链接缺少支付流水号，请重新扫码或向商家索取新的二维码。';
const INCOMPLETE_LINK_MESSAGE =
  '该收款链接不完整，请重新扫码或向商家索取新的二维码。';
const EXCHANGE_FAILED_MESSAGE =
  '暂时无法打开该笔支付，请稍后重试或重新扫码。';

function readCashierLocation(pathname: string, search: string): CashierLocation {
  const match = /^\/cashier\/([^/]+)\/?$/u.exec(pathname);
  let segment: string | undefined;
  if (match) {
    try {
      segment = decodeURIComponent(match[1]);
    } catch {
      segment = match[1];
    }
  }
  const outTradeNo = new URLSearchParams(search).get('outTradeNo');
  return { segment, outTradeNo };
}

function writeFailureState(container: HTMLElement, message: string): void {
  container.textContent = '';
  const shell = document.createElement('div');
  shell.className = 'cr-cashier-fallback';
  const title = document.createElement('h1');
  title.textContent = '收银台';
  const detail = document.createElement('p');
  detail.textContent = message;
  shell.append(title, detail);
  container.append(shell);
}

initializeThemePreferences();

const container = document.getElementById('root');
if (!container) {
  throw new Error('CloudRouter cashier requires a #root container.');
}
const bootstrap = readCashierBootstrap();
const locationPlan = readCashierLocation(window.location.pathname, window.location.search);

void (async () => {
  try {
    // The edge may already have rendered the first view; runtime-env is still
    // required before any SDK client is constructed (BROWSER_RUNTIME_ENV_SPEC).
    await loadRuntimeEnv();
    const client = initCloudRouterH5OrderAppSdkClient();
    const locale = resolveConsoleLocale();
    const t = createStandaloneCashierTranslator(locale);
    const authenticated = readCloudRouterSession().authenticated;
    const plan = planCashierEntry(locationPlan.segment, locationPlan.outTradeNo);

    if (plan.kind === 'invalid') {
      renderStandaloneCashierEntryError(
        container,
        t,
        plan.reason === 'missing-trade-no' ? MISSING_TRADE_NO_MESSAGE : INCOMPLETE_LINK_MESSAGE,
      );
      return;
    }

    let token = '';
    if (plan.kind === 'exchange') {
      if (!bootstrap) {
        renderStandaloneCashierStatus(container, t);
      }
      try {
        token = await exchangeStandaloneLegacyCashierToken(client, plan.orderId, plan.outTradeNo);
      } catch {
        renderStandaloneCashierEntryError(container, t, EXCHANGE_FAILED_MESSAGE);
        return;
      }
    } else {
      token = plan.token;
    }

    if (authenticated) {
      if (!bootstrap) {
        renderStandaloneCashierStatus(container, t);
      }
      const ownOrderId = await resolveStandaloneOwnCashierOrderId(client, token).catch(() => undefined);
      if (ownOrderId) {
        window.location.replace(`/me/orders/${encodeURIComponent(ownOrderId)}/cashier`);
        return;
      }
    }

    const oauthParams = new URLSearchParams({
      cashierToken: token,
      redirect: `/cashier/${token}`,
    });
    const wechatOAuthStartUrl =
      `${resolveCloudRouterAppApiBaseUrl()}/app/v3/api/oauth/wechat/payment/cashier/start?${oauthParams.toString()}`;
    const requestWechatAuthorizeUrl = async (): Promise<string> => {
      const response = await fetch(wechatOAuthStartUrl, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new Error(`WeChat payment authorization failed (${response.status})`);
      }
      const payload = (await response.json()) as {
        data?: { authorizeUrl?: string; item?: { authorizeUrl?: string } };
      };
      const authorizeUrl = (payload.data?.authorizeUrl ?? payload.data?.item?.authorizeUrl ?? '').trim();
      if (!/^https:\/\/open\.weixin\.qq\.com\/connect\/oauth2\/authorize\?/iu.test(authorizeUrl)) {
        throw new Error('WeChat payment authorization returned an unexpected URL');
      }
      return authorizeUrl;
    };

    mountStandaloneCashier({
      root: container,
      token,
      client,
      t,
      ...(bootstrap?.view ? { initialView: bootstrap.view } : {}),
      requestWechatAuthorizeUrl,
      signInPath: '/sign-in',
    });
  } catch (error) {
    console.error('[cloudrouter-cashier] bootstrap failed', error);
    if (!bootstrap) {
      writeFailureState(container, '收银台启动失败，请刷新页面重试。');
    }
  }
})();
