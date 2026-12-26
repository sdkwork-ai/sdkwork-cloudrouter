/**
 * Framework-free standalone cashier controller.
 *
 * Implements the same state machine as `AnonymousCashierPage` without React,
 * react-router-dom, i18next, or the order-mobile UI barrel. The dedicated
 * entry can therefore hydrate the edge-rendered cashier markup with a single
 * small script while the full console keeps its React surface.
 */
import type { SdkworkAppClient } from '@sdkwork/order-app-sdk';

import { formatMinorUnits } from '../minorUnits.js';
import { resolveAutoLaunchMethod } from '../cashierAutoLaunch.js';
import {
  isCashierLinkGoneError,
  resolveAnonymousMethodOptions,
  resolveCashierLaunch,
  resolveCashierPhaseFromView,
  type AnonymousMethodOption,
  type AnonymousWireMethod,
} from '../anonymousPaymentLaunch.js';
import {
  detectPaymentEnvironment,
  invokeWechatJsapiPayment,
  isMobileDevice,
  isWechatJsapiResultCancelled,
  isWechatJsapiResultOk,
  localizeOrderTitle,
  submitPaymentForm,
} from './browser.js';
import type { StandaloneCashierTranslate } from './messages.js';
import {
  createStandaloneCashierPayment,
  loadStandaloneCashier,
  loadStandaloneCashierStatus,
  type StandaloneCashierView,
} from './service.js';

type CashierPhase =
  | 'loading'
  | 'ready'
  | 'creating'
  | 'pending'
  | 'paid'
  | 'expired'
  | 'cancelled'
  | 'link_invalid'
  | 'not_payable'
  | 'failed';

const CASHIER_TTL_SECONDS = 15 * 60;
const POLL_INTERVAL_MS = 2000;
const READY_POLL_INTERVAL_MS = 5000;
const STATUS_POLL_DEGRADED_THRESHOLD = 3;
const AUTO_OAUTH_ATTEMPT_PREFIX = 'cloudrouter.cashier.auto-oauth.';

export interface MountStandaloneCashierOptions {
  readonly root: HTMLElement;
  readonly token: string;
  readonly client: SdkworkAppClient;
  readonly t: StandaloneCashierTranslate;
  readonly initialView?: StandaloneCashierView | null;
  readonly requestWechatAuthorizeUrl?: () => Promise<string>;
  readonly signInPath?: string;
}

export interface StandaloneCashierHandle {
  destroy(): void;
}

function statusSet(status: string | undefined, values: readonly string[]): boolean {
  return values.includes((status ?? '').trim().toLowerCase());
}

function isCashierPaidStatus(status: string | undefined): boolean {
  return statusSet(status, ['paid', 'fulfilled', 'completed', 'refunding', 'refunded']);
}

function isCashierExpiredStatus(status: string | undefined): boolean {
  return statusSet(status, ['expired', 'timeout', 'timed_out', 'timed-out']);
}

function isCashierClosedStatus(status: string | undefined): boolean {
  return statusSet(status, ['cancelled', 'canceled', 'closed', 'expired', 'timeout', 'refund']);
}

function autoOAuthAttempted(token: string): boolean {
  try {
    return window.sessionStorage.getItem(`${AUTO_OAUTH_ATTEMPT_PREFIX}${token}`) === '1';
  } catch {
    return true;
  }
}

function markAutoOAuthAttempted(token: string): void {
  try {
    window.sessionStorage.setItem(`${AUTO_OAUTH_ATTEMPT_PREFIX}${token}`, '1');
  } catch {
    // Private mode: the manual button still retries authorization.
  }
}

function clearAutoOAuthAttempted(token: string): void {
  try {
    window.sessionStorage.removeItem(`${AUTO_OAUTH_ATTEMPT_PREFIX}${token}`);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

function resolveInitialState(view: StandaloneCashierView): {
  readonly phase: CashierPhase;
  readonly subject: string;
  readonly amount: string;
  readonly currencyCode: string;
  readonly allowedMethods: readonly string[];
  readonly remainingSeconds: number;
} {
  const expiry = view.capabilityExpiresAt
    ? Date.parse(view.capabilityExpiresAt)
    : view.expireTime
      ? Date.parse(view.expireTime)
      : Number.NaN;
  const deadline = Number.isFinite(expiry) ? expiry : Date.now() + CASHIER_TTL_SECONDS * 1000;
  const remainingSeconds = Math.max(Math.floor((deadline - Date.now()) / 1000), 0);
  const resolvedPhase = resolveCashierPhaseFromView(view);
  return {
    phase: resolvedPhase === 'ready' && remainingSeconds <= 0 ? 'expired' : resolvedPhase,
    subject: view.subject ?? '',
    amount: view.amount ?? '',
    currencyCode: view.currencyCode ?? 'CNY',
    allowedMethods: view.allowedMethods ?? [],
    remainingSeconds,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : '支付请求失败，请稍后重试。';
}

function isPayerAuthorizationError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: unknown; status?: unknown; statusCode?: unknown };
  const code = Number(record.code ?? record.status ?? record.statusCode);
  return code === 400 || code === 401 || code === 403;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function layout(title: string): { readonly root: HTMLElement; readonly body: HTMLElement } {
  const container = element('div', 'min-h-screen bg-canvas px-5 py-6');
  container.append(element('h1', 'mb-4 text-center text-[17px] font-semibold text-text-main', title));
  const body = element('div');
  container.append(body);
  return { root: container, body };
}

export function renderStandaloneCashierStatus(
  root: HTMLElement,
  t: StandaloneCashierTranslate,
  message = t('orders.loading', '加载中...'),
): void {
  const page = layout(t('orders.cashier_title', '收银台'));
  page.body.append(element('p', 'text-center text-sm text-text-sub', message));
  root.replaceChildren(page.root);
}

export function renderStandaloneCashierEntryError(
  root: HTMLElement,
  t: StandaloneCashierTranslate,
  message?: string,
): void {
  const detail =
    message?.trim() ||
    t('orders.cashier_entry_error_desc', '支付链接已失效或暂时不可用，请重新扫码或联系商家。');
  const page = layout(t('orders.cashier_title', '收银台'));
  const card = element('div', 'rounded-2xl bg-surface p-5 shadow-sm');
  card.append(
    element('p', 'text-[15px] font-medium text-text-main', t('orders.cashier_entry_error_title', '暂时无法打开收银台')),
    element('p', 'mt-2 text-xs leading-relaxed text-text-sub', detail),
  );
  const retry = element(
    'button',
    'mt-5 w-full rounded-xl bg-brand-fill py-3 text-[15px] font-medium text-on-brand active:opacity-80',
    t('orders.cashier_entry_error_retry', '重新加载'),
  );
  retry.type = 'button';
  retry.addEventListener('click', () => window.location.reload());
  card.append(retry);
  page.body.append(card);
  root.replaceChildren(page.root);
}

export function mountStandaloneCashier(options: MountStandaloneCashierOptions): StandaloneCashierHandle {
  const { root, token, client, t, initialView, requestWechatAuthorizeUrl } = options;
  const signInPath = options.signInPath ?? '/sign-in';
  const environment = detectPaymentEnvironment();
  const isMobile = isMobileDevice();

  const search = new URLSearchParams(window.location.search);
  let openid = search.get('openid');
  let openidBinding = search.get('openidBinding');
  if (openid || openidBinding) {
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.delete('openid');
    nextUrl.searchParams.delete('openidBinding');
    window.history.replaceState(
      window.history.state,
      '',
      `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`,
    );
  }

  const initialState = initialView ? resolveInitialState(initialView) : null;
  let phase: CashierPhase = initialState?.phase ?? 'loading';
  let subject = initialState?.subject ?? '';
  let amount = initialState?.amount ?? '';
  let currencyCode = initialState?.currencyCode ?? 'CNY';
  let allowedMethods: readonly string[] = initialState?.allowedMethods ?? [];
  let remainingSeconds = initialState?.remainingSeconds ?? 0;
  let notice: string | null = null;
  let errorText: string | null = null;
  let statusDegraded = false;
  let selectedMethod: AnonymousWireMethod | null = null;
  let qrDataUrl: string | null = null;
  let pollFailures = 0;
  let createInFlight = false;
  let autoLaunchedForToken: string | null = null;
  let destroyed = false;

  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  let countdownTimer: ReturnType<typeof setInterval> | null = null;
  let readyPollTimer: ReturnType<typeof setInterval> | null = null;

  function clearTimers(): void {
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    if (readyPollTimer) {
      clearInterval(readyPollTimer);
      readyPollTimer = null;
    }
  }

  function stopAt(next: CashierPhase): void {
    clearTimers();
    phase = next;
    render();
  }

  function optionsForEnvironment(): readonly AnonymousMethodOption[] {
    return resolveAnonymousMethodOptions(environment, allowedMethods, isMobile);
  }

  async function pollStatus(): Promise<void> {
    try {
      const status = await loadStandaloneCashierStatus(client, token);
      pollFailures = 0;
      statusDegraded = false;
      if (status.paid || isCashierPaidStatus(status.status)) {
        stopAt('paid');
        return;
      }
      if (isCashierExpiredStatus(status.status)) {
        stopAt('expired');
        return;
      }
      if (isCashierClosedStatus(status.status)) {
        stopAt('cancelled');
        return;
      }
      render();
    } catch (error) {
      if (isCashierLinkGoneError(error)) {
        stopAt('link_invalid');
        return;
      }
      pollFailures += 1;
      if (pollFailures >= STATUS_POLL_DEGRADED_THRESHOLD) {
        statusDegraded = true;
        render();
      }
    }
  }

  function startCountdown(): void {
    if (countdownTimer) return;
    countdownTimer = setInterval(() => {
      const previous = remainingSeconds;
      remainingSeconds = Math.max(previous - 1, 0);
      if (
        remainingSeconds === 0
        && previous > 0
        && (phase === 'ready' || phase === 'pending')
      ) {
        stopAt('expired');
        return;
      }
      render();
    }, 1000);
  }

  function startPendingPolling(): void {
    clearTimers();
    const schedule = () => {
      pollTimer = setTimeout(() => {
        void pollStatus().finally(() => {
          if (phase === 'pending' && !destroyed) schedule();
        });
      }, POLL_INTERVAL_MS);
    };
    schedule();
    startCountdown();
  }

  function launch(method: AnonymousWireMethod): Promise<void> {
    if (createInFlight) return Promise.resolve();
    const payerAuthorized = Boolean(openid && openidBinding);
    if (method === 'wechat_jsapi' && !payerAuthorized) {
      if (requestWechatAuthorizeUrl) {
        createInFlight = true;
        phase = 'creating';
        selectedMethod = method;
        notice = null;
        errorText = null;
        render();
        return requestWechatAuthorizeUrl()
          .then((authorizeUrl) => {
            window.location.assign(authorizeUrl);
          })
          .catch(() => {
            notice = t('orders.cashier_wechat_authorize_failed', '微信支付授权失败，请重试');
            phase = 'ready';
            render();
          })
          .finally(() => {
            createInFlight = false;
          });
      }
      notice = t('orders.cashier_wechat_authorize_unavailable', '微信支付授权暂不可用，请稍后重试');
      render();
      return Promise.resolve();
    }

    createInFlight = true;
    selectedMethod = method;
    phase = 'creating';
    notice = null;
    errorText = null;
    qrDataUrl = null;
    render();
    return (async () => {
      try {
        const authorization = method === 'wechat_jsapi' && payerAuthorized && openid && openidBinding
          ? { openid, openidBinding }
          : undefined;
        const payment = await createStandaloneCashierPayment(client, token, method, authorization);
        const target = resolveCashierLaunch(payment);
        phase = 'pending';
        startPendingPolling();
        render();
        if (target.kind === 'qr') {
          try {
            const module = await import('qrcode');
            qrDataUrl = await module.default.toDataURL(target.payload, { width: 220, margin: 1 });
          } catch {
            notice = t('orders.cashier_qr_failed', '二维码生成失败，请重试');
          }
          render();
          return;
        }
        if (target.kind === 'jsapi') {
          const result = await invokeWechatJsapiPayment(target.payload);
          if (isWechatJsapiResultCancelled(result)) {
            notice = t('orders.cashier_jsapi_cancelled', '已取消支付，可重新唤起');
          } else if (!isWechatJsapiResultOk(result)) {
            notice = t('orders.cashier_jsapi_failed', '唤起微信支付失败，请重试');
          }
          render();
          return;
        }
        if (target.kind === 'form') {
          if (!submitPaymentForm(target.html)) {
            notice = t('orders.cashier_pay_ready_tip', '支付尚未完成，请选择支付方式后重试');
          }
          render();
          return;
        }
        if (target.kind === 'redirect') {
          window.location.assign(target.url);
          return;
        }
        notice = t('orders.cashier_pay_ready_tip', '支付尚未完成，请选择支付方式后重试');
        render();
      } catch (error) {
        if (openid && isPayerAuthorizationError(error)) {
          openid = null;
          openidBinding = null;
          notice = t('orders.cashier_wechat_authorize_retry', '微信支付授权未完成，请点击下方微信支付重试');
        }
        errorText = errorMessage(error);
        phase = isCashierLinkGoneError(error) ? 'link_invalid' : 'ready';
        render();
      } finally {
        createInFlight = false;
      }
    })();
  }

  function maybeAutoLaunch(): void {
    if (phase !== 'ready') return;
    const method = resolveAutoLaunchMethod(environment, optionsForEnvironment());
    if (!method || autoLaunchedForToken === token) return;
    autoLaunchedForToken = token;
    if (method === 'wechat_jsapi') {
      if (!openid || !openidBinding) {
        if (autoOAuthAttempted(token)) {
          notice = t('orders.cashier_wechat_authorize_retry', '微信支付授权未完成，请点击下方微信支付重试');
          return;
        }
        markAutoOAuthAttempted(token);
      } else {
        clearAutoOAuthAttempted(token);
      }
    }
    void launch(method);
  }

  function startReadyEffects(): void {
    startCountdown();
    if (!readyPollTimer) {
      readyPollTimer = setInterval(() => {
        if (phase === 'ready') void pollStatus();
      }, READY_POLL_INTERVAL_MS);
    }
    maybeAutoLaunch();
  }

  function formatCountdown(totalSeconds: number): string {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function formatAmount(minor: string, currency: string): string {
    const value = formatMinorUnits(minor, currency);
    if (value === null) return `${minor} ${currency}`;
    const symbol = currency === 'CNY' ? '¥' : currency === 'USD' ? '$' : '';
    return `${symbol}${value}`;
  }

  function signIn(): void {
    window.location.assign(signInPath);
  }

  function signInButton(className: string, label: string): HTMLElement {
    const button = element('button', className, label);
    button.type = 'button';
    button.addEventListener('click', signIn);
    return button;
  }

  function render(): void {
    if (destroyed) return;
    const page = layout(t('orders.cashier_title', '收银台'));

    if (phase === 'loading') {
      page.body.append(element('p', 'text-sm text-text-sub', t('orders.cashier_creating', '正在创建支付...')));
      root.replaceChildren(page.root);
      return;
    }

    if (phase === 'paid') {
      page.body.append(
        element('p', 'text-sm text-text-sub', t('orders.cashier_paid_desc', '支付已完成，订单将尽快为您处理。')),
        signInButton(
          'mt-6 w-full bg-brand-fill text-on-brand font-medium text-[15px] py-3 rounded-xl',
          t('orders.cashier_anonymous_login', '登录后查看订单'),
        ),
      );
      root.replaceChildren(page.root);
      return;
    }

    if (
      phase === 'expired'
      || phase === 'cancelled'
      || phase === 'link_invalid'
      || phase === 'not_payable'
      || phase === 'failed'
    ) {
      const title = phase === 'expired'
        ? t('orders.cashier_expired_title', '支付超时')
        : phase === 'cancelled'
          ? t('orders.cashier_cancelled_title', '订单已取消')
          : phase === 'link_invalid'
            ? t('orders.cashier_link_invalid_title', '支付链接已失效')
            : phase === 'not_payable'
              ? t('orders.cashier_not_payable_title', '订单不可支付')
              : t('orders.cashier_failed_title', '支付创建失败');
      const description = phase === 'link_invalid'
        ? t('orders.cashier_link_invalid_desc', '请重新扫码，或向商家索取新的二维码。')
        : errorText
          ?? (phase === 'expired'
            ? t('orders.cashier_expired_desc', '支付已超时，订单已自动关闭。')
            : phase === 'cancelled'
              ? t('orders.cashier_cancelled_desc', '订单已取消，如有疑问请联系商家。')
              : phase === 'not_payable'
                ? t('orders.cashier_not_payable_desc', '该订单当前状态不支持支付。')
                : t('orders.cashier_failed_desc', '请重试或稍后再试。'));
      page.body.append(
        element('p', 'text-sm text-text-sub', description),
        signInButton(
          'mt-6 w-full border border-border-color text-text-main font-medium text-[15px] py-3 rounded-xl',
          t('orders.cashier_anonymous_login', '登录后查看订单'),
        ),
      );
      root.replaceChildren(page.root);
      return;
    }

    const card = element('div', 'rounded-2xl bg-surface p-5 shadow-sm');
    card.append(
      element('p', 'text-xs text-text-sub', t('orders.cashier_amount_label', '支付金额')),
      element('p', 'mt-1 text-3xl font-bold text-text-main', formatAmount(amount, currencyCode)),
    );
    const localizedSubject = localizeOrderTitle(subject, (key, defaultValue) => t(key, defaultValue));
    if (localizedSubject) {
      card.append(element('p', 'mt-2 text-sm text-text-sub', localizedSubject));
    }
    if (remainingSeconds > 0) {
      card.append(element(
        'p',
        'mt-3 text-xs text-text-sub',
        t('orders.cashier_auto_close', '剩余 {{countdown}} 自动关闭', {
          countdown: formatCountdown(remainingSeconds),
        }),
      ));
    }
    page.body.append(card);

    if (qrDataUrl) {
      const qrCard = element('div', 'mt-4 flex flex-col items-center gap-2 rounded-2xl bg-surface p-5 shadow-sm');
      const image = element('img', 'h-[220px] w-[220px]');
      image.src = qrDataUrl;
      image.alt = t('orders.cashier_qr_alt', '收银台二维码');
      qrCard.append(
        image,
        element('p', 'text-center text-xs text-text-sub', t('orders.cashier_scan_pay', '请使用微信或支付宝扫一扫完成支付')),
      );
      page.body.append(qrCard);
    }

    const list = element('div', 'mt-4 space-y-3');
    const options = optionsForEnvironment();
    if (options.length === 0) {
      list.append(element('p', 'text-sm text-text-sub', t('orders.cashier_mobile_open_app', '请在微信或支付宝中打开本页面完成支付')));
    } else {
      for (const option of options) {
        const button = element(
          'button',
          'flex w-full items-center gap-3 rounded-xl border border-border-color bg-surface px-4 py-4 text-left disabled:opacity-60',
        );
        button.type = 'button';
        button.disabled = phase === 'creating';
        button.append(
          element('span', `flex h-8 w-8 items-center justify-center rounded-full text-white text-sm ${option.badgeClass}`, option.badge),
          element('span', 'text-[15px] font-medium text-text-main', t(option.labelKey, option.labelDefault)),
        );
        if (phase === 'creating' && selectedMethod === option.method) {
          button.append(element('span', 'ml-auto text-xs text-text-sub', t('orders.cashier_creating', '正在创建支付...')));
        }
        button.addEventListener('click', () => {
          void launch(option.method);
        });
        list.append(button);
      }
    }
    page.body.append(list);

    if (phase === 'pending') {
      page.body.append(element('p', 'mt-4 text-xs text-text-sub', t('orders.cashier_pay_ready_tip', '支付尚未完成，请选择支付方式后重试')));
    }
    if (notice) {
      page.body.append(element('p', 'mt-3 text-xs text-text-sub', notice));
    }
    if (statusDegraded) {
      page.body.append(element('p', 'mt-1 text-xs text-text-sub', t('orders.cashier_status_degraded', '支付状态查询暂时失败，正在重试，请勿关闭页面')));
    }
    if (errorText) {
      page.body.append(element('p', 'mt-3 text-xs text-[var(--cr-danger,#d92d20)]', errorText));
    }
    root.replaceChildren(page.root);
  }

  async function loadInitialView(): Promise<void> {
    if (initialState) {
      render();
      if (phase === 'ready') startReadyEffects();
      return;
    }
    try {
      const view = await loadStandaloneCashier(client, token);
      if (destroyed) return;
      const next = resolveInitialState(view);
      phase = next.phase;
      subject = next.subject;
      amount = next.amount;
      currencyCode = next.currencyCode;
      allowedMethods = next.allowedMethods;
      remainingSeconds = next.remainingSeconds;
      render();
      if (phase === 'ready') startReadyEffects();
    } catch (error) {
      if (destroyed) return;
      errorText = errorMessage(error);
      phase = isCashierLinkGoneError(error) ? 'link_invalid' : 'failed';
      render();
    }
  }

  render();
  void loadInitialView();

  return {
    destroy() {
      destroyed = true;
      clearTimers();
    },
  };
}
