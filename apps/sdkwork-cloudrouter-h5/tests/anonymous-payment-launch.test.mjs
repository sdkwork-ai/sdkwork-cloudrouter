/**
 * No-login cashier device matrix.
 *
 * The cashier must offer the method the *device* can actually complete: JSAPI in
 * WeChat, Alipay WAP in the Alipay webview, H5 trades in a plain mobile browser,
 * and native QR trades on desktop. These tests pin that contract and the launch
 * projection (jsapi / qr / redirect), because a wrong projection silently turns
 * a payable link into a dead end.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

const {
  resolveAnonymousMethodOptions,
  resolveCashierLaunch,
} = await import(
  '../packages/sdkwork-cloudrouter-h5-orders/src/anonymousPaymentLaunch.ts'
);

const ALL = ['wechat_pay', 'wechat_h5', 'wechat_jsapi', 'alipay', 'alipay_wap'];

test('WeChat webview launches JSAPI and falls back to WeChat H5', () => {
  assert.deepEqual(
    resolveAnonymousMethodOptions('wechat', ALL, true).map((option) => option.method),
    ['wechat_jsapi'],
  );
  assert.deepEqual(
    resolveAnonymousMethodOptions('wechat', ['wechat_h5'], true).map((option) => option.method),
    ['wechat_h5'],
  );
  assert.deepEqual(resolveAnonymousMethodOptions('wechat', ['alipay_wap'], true), []);
});

test('WeChat desktop has no payment bridge and gets the scannable trade', () => {
  assert.deepEqual(
    resolveAnonymousMethodOptions('wechat', ALL, false).map((option) => option.method),
    ['wechat_pay'],
  );
  assert.deepEqual(resolveAnonymousMethodOptions('wechat', ['wechat_jsapi'], false), []);
});

test('Alipay webview launches the in-app WAP cashier only', () => {
  assert.deepEqual(
    resolveAnonymousMethodOptions('alipay', ALL, true).map((option) => option.method),
    ['alipay_wap'],
  );
});

test('a plain mobile browser launches provider H5 trades', () => {
  assert.deepEqual(
    resolveAnonymousMethodOptions('browser', ALL, true).map((option) => option.method),
    ['wechat_h5', 'alipay_wap'],
  );
});

test('a desktop browser gets native QR trades, never a mobile H5 redirect', () => {
  assert.deepEqual(
    resolveAnonymousMethodOptions('browser', ALL, false).map((option) => option.method),
    ['wechat_pay', 'alipay'],
  );
  assert.deepEqual(resolveAnonymousMethodOptions('browser', ['wechat_h5', 'alipay_wap'], false), []);
});

test('launch projection keeps JSAPI, native QR and WAP redirects distinct', () => {
  assert.deepEqual(
    resolveCashierLaunch({
      paymentMethod: 'wechat_jsapi',
      paymentParams: { jsapiPayload: '{"appId":"wx","paySign":"s"}' },
    }),
    { kind: 'jsapi', payload: { appId: 'wx', paySign: 's' } },
  );
  assert.deepEqual(
    resolveCashierLaunch({
      paymentMethod: 'wechat_pay',
      paymentParams: { qrCodePayload: 'weixin://wxpay/bizpayurl?pr=abc' },
    }),
    { kind: 'qr', payload: 'weixin://wxpay/bizpayurl?pr=abc' },
  );
  assert.deepEqual(
    resolveCashierLaunch({
      paymentMethod: 'alipay',
      paymentParams: { qrCodeUrl: 'https://qr.alipay.com/abc' },
    }),
    { kind: 'qr', payload: 'https://qr.alipay.com/abc' },
  );
  assert.deepEqual(
    resolveCashierLaunch({
      paymentMethod: 'alipay_wap',
      paymentParams: { payUrl: 'https://openapi.alipay.com/gateway.do?...' },
    }),
    { kind: 'redirect', url: 'https://openapi.alipay.com/gateway.do?...' },
  );
  // A bare cashier link is not QR content; only the explicit qrCodePayload the
  // backend builds (which may itself be the configured cashier deep link for
  // "another person scans and pays") is rendered.
  assert.deepEqual(
    resolveCashierLaunch({
      paymentMethod: 'wechat_pay',
      paymentParams: { cashierUrl: 'https://h5.example.com/cashier/v1.token' },
    }),
    { kind: 'unavailable' },
  );
  assert.deepEqual(
    resolveCashierLaunch({
      paymentMethod: 'wechat_pay',
      paymentParams: { qrCodePayload: 'https://h5.example.com/cashier/s1.token' },
    }),
    { kind: 'qr', payload: 'https://h5.example.com/cashier/s1.token' },
  );
});

test('an Alipay signed form is posted, not opened as a GET link', () => {
  const html = '<form action="https://mclient.alipay.com/cashier/wapPay.htm?biz=1" method="post">'
    + '<input type="hidden" name="biz_content" value="{}"/></form>';
  assert.deepEqual(
    resolveCashierLaunch({
      paymentMethod: 'alipay_wap',
      paymentParams: {
        payForm: html,
        payUrl: 'https://mclient.alipay.com/cashier/wapPay.htm?biz=1',
      },
    }),
    { kind: 'form', html },
  );
});
