import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { formatMinorUnits } from './minorUnits.js';

import {
  detectPaymentEnvironment,
  invokeWechatJsapiPayment,
  isMobileDevice,
  isWechatJsapiResultCancelled,
  isWechatJsapiResultOk,
  localizeOrderTitle,
  submitPaymentForm,
  type PaymentEnvironment,
} from '@sdkwork/order-mobile-react-orders';

import {
  createAnonymousCashierPayment,
  isCashierClosedStatus,
  isCashierExpiredStatus,
  isCashierLinkGoneError,
  isCashierPaidStatus,
  loadAnonymousCashier,
  loadAnonymousCashierStatus,
  resolveAnonymousMethodOptions,
  resolveCashierLaunch,
  resolveCashierPhaseFromView,
  type AnonymousCashierView,
  type AnonymousWireMethod,
} from './anonymousCashier.js';
import { resolveAutoLaunchMethod } from './cashierAutoLaunch.js';

/** Backend cashier TTL used when the order carries no explicit expiry. */
const CASHIER_TTL_SECONDS = 15 * 60;
/** Payment status poll cadence while the payer is on a provider page. */
const POLL_INTERVAL_MS = 2000;
/** Slower status poll while the QR/cashier is still ready for a payer. */
const READY_POLL_INTERVAL_MS = 5000;
/** Session marker preventing an automatic OAuth redirect loop. */
const AUTO_OAUTH_ATTEMPT_PREFIX = 'cloudrouter.cashier.auto-oauth.';

function autoOAuthAttempted(token: string): boolean {
  try {
    return window.sessionStorage.getItem(`${AUTO_OAUTH_ATTEMPT_PREFIX}${token}`) === '1';
  } catch {
    // Storage is unavailable (private mode): fail closed so the page cannot
    // enter an unbounded WeChat authorize redirect loop. The payer can still
    // start the authorization from the method button.
    return true;
  }
}

function markAutoOAuthAttempted(token: string): void {
  try {
    window.sessionStorage.setItem(`${AUTO_OAUTH_ATTEMPT_PREFIX}${token}`, '1');
  } catch {
    // Storage can be unavailable in private mode; the payer can still retry.
  }
}

function clearAutoOAuthAttempted(token: string): void {
  try {
    window.sessionStorage.removeItem(`${AUTO_OAUTH_ATTEMPT_PREFIX}${token}`);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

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

export interface AnonymousCashierPageProps {
  /** Capability token from the scanned deep link. */
  readonly token: string;
  /** Where "my orders" lives once the payer signs in. */
  readonly orderCenterPath?: string;
  /** Sign-in route the anonymous page offers after payment. */
  readonly signInPath?: string;
  /**
   * Requests the IAM anonymous-payment OAuth start and returns the WeChat
   * authorize URL. The host owns the API base and the response envelope; the
   * page must never navigate to the start endpoint itself (that would render
   * the raw API JSON response instead of handing off to WeChat).
   */
  readonly requestWechatAuthorizeUrl?: () => Promise<string>;
  /**
   * Server-rendered cashier view embedded in the HTML by the edge renderer.
   *
   * When present the page paints the amount/subject/method state immediately
   * and skips the initial client-side view request; the ready poll and all
   * payment actions still run against the live API.
   */
  readonly initialView?: AnonymousCashierView | null;
}

interface InitialCashierState {
  readonly phase: CashierPhase;
  readonly subject: string;
  readonly amount: string;
  readonly currencyCode: string;
  readonly allowedMethods: readonly string[];
  readonly remainingSeconds: number;
}

function resolveInitialCashierState(view: AnonymousCashierView): InitialCashierState {
  const expiry = view.capabilityExpiresAt
    ? Date.parse(view.capabilityExpiresAt)
    : view.expireTime
      ? Date.parse(view.expireTime)
      : Number.NaN;
  const deadline = Number.isFinite(expiry)
    ? expiry
    : Date.now() + CASHIER_TTL_SECONDS * 1000;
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

/**
 * No-login mobile cashier.
 *
 * The scanned link carries a capability token, not a session: this page renders
 * the payable order, launches the provider trade, and polls the anonymous status
 * endpoint. It never calls an authenticated order endpoint, and it never shows
 * order details beyond the cashier whitelist (subject/amount/status).
 */
/** Consecutive status-poll failures before the page admits it is retrying. */
const STATUS_POLL_DEGRADED_THRESHOLD = 3;

export function AnonymousCashierPage({
  token,
  orderCenterPath = '/me/orders',
  signInPath = '/sign-in',
  requestWechatAuthorizeUrl,
  initialView,
}: AnonymousCashierPageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const environment = useMemo<PaymentEnvironment>(() => detectPaymentEnvironment(), []);
  const isMobile = useMemo(() => isMobileDevice(), []);
  /**
   * Payer openid returned by the anonymous payment OAuth, bound to this token.
   *
   * Captured once at mount because the parameters are stripped from the address
   * bar immediately: the binding is single-use authorization material and must
   * not stay in browser history or a copied link.
   */
  const [{ openid, openidBinding }, setPayerAuthorization] = useState<{
    openid: string | null;
    openidBinding: string | null;
  }>(() => ({
    openid: searchParams.get('openid'),
    openidBinding: searchParams.get('openidBinding'),
  }));

  const [initialState] = useState<InitialCashierState | null>(() => (
    initialView ? resolveInitialCashierState(initialView) : null
  ));
  const [phase, setPhase] = useState<CashierPhase>(initialState?.phase ?? 'loading');
  const [subject, setSubject] = useState(initialState?.subject ?? '');
  const [amount, setAmount] = useState(initialState?.amount ?? '');
  const [currencyCode, setCurrencyCode] = useState(initialState?.currencyCode ?? 'CNY');
  const [allowedMethods, setAllowedMethods] = useState<readonly string[]>(
    initialState?.allowedMethods ?? [],
  );
  const [remainingSeconds, setRemainingSeconds] = useState(initialState?.remainingSeconds ?? 0);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  /** True after repeated status-poll failures, so the payer knows the page is retrying. */
  const [statusDegraded, setStatusDegraded] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<AnonymousWireMethod | null>(null);
  /** QR data URL for a desktop native trade (`wechat_pay` / `alipay`). */
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const phaseRef = useRef<CashierPhase>('loading');
  phaseRef.current = phase;
  const pollFailuresRef = useRef(0);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const createInFlightRef = useRef(false);
  /** One automatic provider launch per capability token / page load. */
  const autoLaunchedForTokenRef = useRef<string | null>(null);

  const strippedOAuthParamsRef = useRef(false);
  const clearTimers = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const stopAt = useCallback((next: CashierPhase) => {
    clearTimers();
    setPhase(next);
  }, [clearTimers]);

  const pollStatus = useCallback(async () => {
    try {
      const status = await loadAnonymousCashierStatus(token);
      pollFailuresRef.current = 0;
      setStatusDegraded(false);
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
      }
    } catch (error) {
      // A 404 means the capability itself is gone (expired/revoked), not a
      // transient network failure; retrying the poll cannot recover it.
      if (isCashierLinkGoneError(error)) {
        stopAt('link_invalid');
        return;
      }
      // Transient failures keep the payer pending; the countdown owns expiry. After
      // a few in a row the page says so — a silent catch makes a dying connection
      // look like a payment that is simply waiting.
      pollFailuresRef.current += 1;
      if (pollFailuresRef.current >= STATUS_POLL_DEGRADED_THRESHOLD) {
        setStatusDegraded(true);
      }
    }
  }, [stopAt, token]);

  const startCountdown = useCallback(() => {
    if (countdownTimerRef.current) {
      return;
    }
    countdownTimerRef.current = setInterval(() => {
      setRemainingSeconds((previous) => {
        const next = Math.max(previous - 1, 0);
        // The capability deadline applies before a payment exists too: the QR
        // on screen stops being payable at the same instant as the token.
        if (
          next === 0
          && previous > 0
          && (phaseRef.current === 'ready' || phaseRef.current === 'pending')
        ) {
          stopAt('expired');
        }
        return next;
      });
    }, 1000);
  }, [stopAt]);

  const startPolling = useCallback(() => {
    clearTimers();
    const schedule = () => {
      pollTimerRef.current = setTimeout(() => {
        void pollStatus().finally(() => {
          if (phaseRef.current === 'pending') schedule();
        });
      }, POLL_INTERVAL_MS);
    };
    schedule();
    startCountdown();
  }, [clearTimers, pollStatus, startCountdown]);

  useEffect(() => {
    if (initialState) {
      // The edge renderer already embedded the first view in the HTML; the
      // page is immediately interactive and the ready poll keeps it live.
      return () => {
        clearTimers();
      };
    }
    let cancelled = false;
    void (async () => {
      try {
        const view = await loadAnonymousCashier(token);
        if (cancelled) return;
        const viewState = resolveInitialCashierState(view);
        setSubject(viewState.subject);
        setAmount(viewState.amount);
        setCurrencyCode(viewState.currencyCode);
        setAllowedMethods(viewState.allowedMethods);
        setRemainingSeconds(viewState.remainingSeconds);
        // A pay-capable order whose capability deadline already passed is an
        // expired cashier, not a payable one. A settled/closed view keeps its
        // own terminal state even after the token deadline (re-opening a paid
        // QR must still say 支付成功, not 支付超时).
        setPhase(viewState.phase);
      } catch (error) {
        if (cancelled) return;
        setErrorText(errorMessage(error));
        setPhase(isCashierLinkGoneError(error) ? 'link_invalid' : 'failed');
      }
    })();
    return () => {
      cancelled = true;
      clearTimers();
    };
  }, [clearTimers, initialState, token]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  // The OAuth callback lands with `openid`/`openidBinding` in the query. Keep
  // the values for this page lifetime, then remove them so the single-use
  // payer authorization never lingers in history or a copied link.
  useEffect(() => {
    if (strippedOAuthParamsRef.current || (!openid && !openidBinding)) {
      return;
    }
    strippedOAuthParamsRef.current = true;
    const next = new URLSearchParams(searchParams);
    next.delete('openid');
    next.delete('openidBinding');
    setSearchParams(next, { replace: true });
  }, [openid, openidBinding, searchParams, setSearchParams]);

  // The capability deadline counts down already on the ready screen, not only
  // after the payer starts a payment: the QR/token stops being payable then.
  useEffect(() => {
    if (phase === 'ready') {
      startCountdown();
    }
  }, [phase, startCountdown]);

  // A second person (or the payer's phone after scanning the desktop QR) can
  // pay the same order at any time. Poll while ready so this page flips to the
  // paid state instead of continuing to offer a payable QR.
  useEffect(() => {
    if (phase !== 'ready') {
      return undefined;
    }
    const timer = setInterval(() => {
      void pollStatus();
    }, READY_POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [phase, pollStatus]);

  const options = useMemo(
    () => resolveAnonymousMethodOptions(environment, allowedMethods, isMobile),
    [allowedMethods, environment, isMobile],
  );

  // `subject` is the order's machine code (`membership`, `token_bank_recharge`,
  // …), never display copy: rendering it directly leaks a database identifier
  // into the payer's cashier ("membership"). Resolve it through the order-owned
  // display catalog (`sdkwork-order` `ACCOUNT_VALUE_ORDER_SPEC.md` §2.2), which
  // keeps free-form merchandising titles below and localizes every known code
  // into the host's `orders.subject_*` copy for the current locale.
  const localizedSubject = useMemo(() => localizeOrderTitle(subject, t), [subject, t]);

  const launch = useCallback(async (method: AnonymousWireMethod) => {
    if (createInFlightRef.current) return;
    // The JSAPI trade is only authorized when the callback returned BOTH the
    // payer openid and its token binding. A lone openid (lost cookie, expired
    // state, manually opened callback) must restart the authorization instead
    // of calling the payment endpoint without a binding and failing forever.
    const payerAuthorized = Boolean(openid && openidBinding);
    if (method === 'wechat_jsapi' && !payerAuthorized) {
      if (requestWechatAuthorizeUrl) {
        if (createInFlightRef.current) {
          return;
        }
        createInFlightRef.current = true;
        setPhase('creating');
        setNotice(null);
        setErrorText(null);
        try {
          const authorizeUrl = await requestWechatAuthorizeUrl();
          window.location.assign(authorizeUrl);
        } catch {
          setNotice(t('orders.cashier_wechat_authorize_failed', '微信支付授权失败，请重试'));
          setPhase('ready');
        } finally {
          createInFlightRef.current = false;
        }
        return;
      }
      setNotice(t('orders.cashier_wechat_authorize_unavailable', '微信支付授权暂不可用，请稍后重试'));
      return;
    }
    createInFlightRef.current = true;
    setSelectedMethod(method);
    setPhase('creating');
    setNotice(null);
    setErrorText(null);
    setQrDataUrl(null);
    try {
      const authorization =
        method === 'wechat_jsapi' && payerAuthorized && openid && openidBinding
          ? { openid, openidBinding }
          : undefined;
      const payment = await createAnonymousCashierPayment(token, method, authorization);
      const target = resolveCashierLaunch(payment);
      setPhase('pending');
      startPolling();
      if (target.kind === 'qr') {
        // Desktop native trade: the provider payload is what the phone scans.
        try {
          const { default: QRCode } = await import('qrcode');
          setQrDataUrl(await QRCode.toDataURL(target.payload, { width: 220, margin: 1 }));
        } catch {
          setNotice(t('orders.cashier_qr_failed', '二维码生成失败，请重试'));
        }
        return;
      }
      if (target.kind === 'jsapi') {
        const result = await invokeWechatJsapiPayment(target.payload);
        if (isWechatJsapiResultCancelled(result)) {
          setNotice(t('orders.cashier_jsapi_cancelled', '已取消支付，可重新唤起'));
        } else if (!isWechatJsapiResultOk(result)) {
          setNotice(t('orders.cashier_jsapi_failed', '唤起微信支付失败，请重试'));
        }
        return;
      }
      if (target.kind === 'form') {
        // Alipay WAP/PC: post the signed form. GETting its action URL would
        // drop every signed field and the gateway would reject the payment.
        if (!submitPaymentForm(target.html)) {
          setNotice(t('orders.cashier_pay_ready_tip', '支付尚未完成，请选择支付方式后重试'));
        }
        return;
      }
      if (target.kind === 'redirect') {
        window.location.assign(target.url);
        return;
      }
      setNotice(t('orders.cashier_pay_ready_tip', '支付尚未完成，请选择支付方式后重试'));
    } catch (error) {
      // A rejected payer authorization (stale openid, different AppID, expired
      // binding) is sticky unless it is dropped: clear it so the next tap starts
      // a fresh WeChat authorization instead of replaying the rejected values.
      if (openid && isPayerAuthorizationError(error)) {
        setPayerAuthorization({ openid: null, openidBinding: null });
        setNotice(t('orders.cashier_wechat_authorize_retry', '微信支付授权未完成，请点击下方微信支付重试'));
      }
      setErrorText(errorMessage(error));
      setPhase(isCashierLinkGoneError(error) ? 'link_invalid' : 'ready');
    } finally {
      createInFlightRef.current = false;
    }
  }, [openid, openidBinding, requestWechatAuthorizeUrl, setPayerAuthorization, startPolling, t, token]);

  // In WeChat/Alipay the host app is already running: wake its native payment
  // sheet immediately. In a plain browser there is nothing to wake, so the
  // method buttons stay manual. The buttons remain available in every case,
  // including after a cancelled JSAPI sheet, as a manual retry.
  useEffect(() => {
    if (phase !== 'ready') {
      return;
    }
    const method = resolveAutoLaunchMethod(environment, options);
    if (!method || autoLaunchedForTokenRef.current === token) {
      return;
    }
    autoLaunchedForTokenRef.current = token;
    if (method === 'wechat_jsapi') {
      if (!openid || !openidBinding) {
        // Prevent an auto-redirect loop when the OAuth callback came back
        // without a complete authorization. A manual tap can still retry it.
        if (autoOAuthAttempted(token)) {
          setNotice(t(
            'orders.cashier_wechat_authorize_retry',
            '微信支付授权未完成，请点击下方微信支付重试',
          ));
          return;
        }
        markAutoOAuthAttempted(token);
      } else {
        clearAutoOAuthAttempted(token);
      }
    }
    void launch(method);
  }, [environment, launch, openid, options, phase, t, token]);

  const formatCountdown = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  const formatAmount = (minor: string, currency: string) => {
    // Integer money must not round-trip through Number and must not be divided
    // by a literal 100 (API_SPEC §13.2.3/§13.6): a zero-decimal currency would
    // render 100x too small.
    const value = formatMinorUnits(minor, currency);
    if (value === null) return `${minor} ${currency}`;
    const symbol = currency === 'CNY' ? '¥' : currency === 'USD' ? '$' : '';
    return `${symbol}${value}`;
  };

  const goSignIn = () => navigate(signInPath, { state: { from: orderCenterPath } });

  if (phase === 'loading') {
    return <Layout title={t('orders.cashier_title', '收银台')}>
      <p className="text-text-sub text-sm">{t('orders.cashier_creating', '正在创建支付...')}</p>
    </Layout>;
  }

  if (phase === 'paid') {
    return <Layout title={t('orders.cashier_paid_title', '支付成功')}>
      <p className="text-text-sub text-sm">{t('orders.cashier_paid_desc', '支付已完成，订单将尽快为您处理。')}</p>
      <button onClick={goSignIn} className="mt-6 w-full bg-brand-fill text-on-brand font-medium text-[15px] py-3 rounded-xl">
        {t('orders.cashier_anonymous_login', '登录后查看订单')}
      </button>
    </Layout>;
  }

  if (phase === 'expired' || phase === 'cancelled' || phase === 'link_invalid' || phase === 'not_payable' || phase === 'failed') {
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
      // A 404 covers unknown, tampered and expired links alike. Do not surface
      // the raw provider/SDK error here: the payer can only act on "scan again".
      ? t('orders.cashier_link_invalid_desc', '请重新扫码，或向商家索取新的二维码。')
      : errorText
        ?? (phase === 'expired'
          ? t('orders.cashier_expired_desc', '支付已超时，订单已自动关闭。')
          : phase === 'cancelled'
            ? t('orders.cashier_cancelled_desc', '订单已取消，如有疑问请联系商家。')
            : phase === 'not_payable'
              ? t('orders.cashier_not_payable_desc', '该订单当前状态不支持支付。')
              : t('orders.cashier_failed_desc', '请重试或稍后再试。'));
    return <Layout title={title}>
      <p className="text-text-sub text-sm">{description}</p>
      <button onClick={goSignIn} className="mt-6 w-full border border-border-color text-text-main font-medium text-[15px] py-3 rounded-xl">
        {t('orders.cashier_anonymous_login', '登录后查看订单')}
      </button>
    </Layout>;
  }

  return (
    <Layout title={t('orders.cashier_title', '收银台')}>
      <div className="rounded-2xl bg-surface p-5 shadow-sm">
        <p className="text-xs text-text-sub">{t('orders.cashier_amount_label', '支付金额')}</p>
        <p className="mt-1 text-3xl font-bold text-text-main">{formatAmount(amount, currencyCode)}</p>
        {localizedSubject ? <p className="mt-2 text-sm text-text-sub">{localizedSubject}</p> : null}
        {remainingSeconds > 0 ? (
          <p className="mt-3 text-xs text-text-sub">
            {t('orders.cashier_auto_close', '剩余 {{countdown}} 自动关闭', {
              countdown: formatCountdown(remainingSeconds),
            })}
          </p>
        ) : null}
      </div>

      {qrDataUrl ? (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl bg-surface p-5 shadow-sm">
          <img
            src={qrDataUrl}
            alt={t('orders.cashier_qr_alt', '收银台二维码')}
            className="h-[220px] w-[220px]"
          />
          <p className="text-center text-xs text-text-sub">
            {t('orders.cashier_scan_pay', '请使用微信或支付宝扫一扫完成支付')}
          </p>
        </div>
      ) : null}

      <div className="mt-4 space-y-3">
        {options.length === 0 ? (
          <p className="text-sm text-text-sub">
            {t('orders.cashier_mobile_open_app', '请在微信或支付宝中打开本页面完成支付')}
          </p>
        ) : (
          options.map((option) => (
            <button
              key={option.method}
              disabled={phase === 'creating'}
              onClick={() => void launch(option.method)}
              className="flex w-full items-center gap-3 rounded-xl border border-border-color bg-surface px-4 py-4 text-left disabled:opacity-60"
            >
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-white text-sm ${option.badgeClass}`}>
                {option.badge}
              </span>
              <span className="text-[15px] font-medium text-text-main">
                {t(option.labelKey, option.labelDefault)}
              </span>
              {phase === 'creating' && selectedMethod === option.method ? (
                <span className="ml-auto text-xs text-text-sub">
                  {t('orders.cashier_creating', '正在创建支付...')}
                </span>
              ) : null}
            </button>
          ))
        )}
      </div>

      {phase === 'pending' ? (
        <p className="mt-4 text-xs text-text-sub">
          {t('orders.cashier_pay_ready_tip', '支付尚未完成，请选择支付方式后重试')}
        </p>
      ) : null}
      {notice ? <p className="mt-3 text-xs text-text-sub">{notice}</p> : null}
      {statusDegraded ? (
        <p className="mt-1 text-xs text-text-sub">
          {t('orders.cashier_status_degraded', '支付状态查询暂时失败，正在重试，请勿关闭页面')}
        </p>
      ) : null}
      {errorText ? <p className="mt-3 text-xs text-[var(--cr-danger,#d92d20)]">{errorText}</p> : null}
    </Layout>
  );
}

function Layout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas px-5 py-6">
      <h1 className="mb-4 text-center text-[17px] font-semibold text-text-main">{title}</h1>
      {children}
    </div>
  );
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return '支付请求失败，请稍后重试。';
}

/** True when a payment failure is a rejected payer authorization. */
function isPayerAuthorizationError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const record = error as { code?: unknown; status?: unknown; statusCode?: unknown };
  const code = Number(record.code ?? record.status ?? record.statusCode);
  return code === 400 || code === 401 || code === 403;
}
