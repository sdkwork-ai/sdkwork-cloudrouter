/**
 * Regression tests for the payment console wiring that is easy to break and
 * expensive to miss: list paging forwarding, the callback-domain PATCH body,
 * the one-cent test-payment command, and machine-readable CSV formatting.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { NotifyDomain } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { toPaymentListPaging, toPaymentListQuery } from './src/paymentsService';
import { buildNotifyDomainUpdateRequest } from './src/services/paymentDomainPatch';
import {
  ONE_CENT_MINOR_UNITS,
  buildCreateTestPaymentCommand,
} from './src/services/testPaymentCommand';
import { formatPaymentAmountDecimal } from './src/paymentMoney';
import { formatPaymentDateTimeRfc3339 } from './src/paymentFormat';

test('list wrappers forward paging and the committed server search term', () => {
  assert.deepEqual(toPaymentListPaging({ page: 2, pageSize: 50 }), { page: 2, pageSize: 50 });
  assert.deepEqual(toPaymentListPaging(undefined), {});
  assert.deepEqual(
    toPaymentListQuery({ page: 3, pageSize: 20, search: '  PI-1001  ' }),
    { page: 3, pageSize: 20, q: 'PI-1001' },
  );
  assert.deepEqual(toPaymentListQuery({ search: '   ' }), {});
});

test('callback-domain PATCH always carries the whole current row', () => {
  const domain: NotifyDomain = {
    id: 'domain-1',
    protocol: 'https',
    hostname: 'api.example.com',
    port: 8443,
    isDefault: false,
    status: 'active',
    sortOrder: 7,
    paymentNotifyUrl: 'https://api.example.com/payment',
    refundNotifyUrl: 'https://api.example.com/refund',
  };

  assert.deepEqual(buildNotifyDomainUpdateRequest(domain, { isDefault: true }), {
    protocol: 'https',
    hostname: 'api.example.com',
    port: 8443,
    isDefault: true,
    status: 'active',
    sortOrder: 7,
  });
  // A status change must not drop the hostname or silently reset sort order.
  assert.deepEqual(
    buildNotifyDomainUpdateRequest({ ...domain, port: null }, { status: 'inactive' }),
    {
      protocol: 'https',
      hostname: 'api.example.com',
      port: null,
      isDefault: false,
      status: 'inactive',
      sortOrder: 7,
    },
  );
});

test('one-cent test payment uses an integer minor-unit amount', () => {
  assert.match(ONE_CENT_MINOR_UNITS, /^[0-9]+$/u);
  assert.equal(ONE_CENT_MINOR_UNITS, '1');

  const command = buildCreateTestPaymentCommand({ methodKey: 'wechat_native', currencyCode: 'CNY' });
  assert.equal(command.methodKey, 'wechat_native');
  assert.equal(command.amount, '1');
  assert.equal(command.currencyCode, 'CNY');
  assert.equal(command.payerIdentity, undefined);

  const withPayer = buildCreateTestPaymentCommand({
    methodKey: 'wechat_jsapi',
    currencyCode: 'CNY',
    payerIdentity: { openid: ' o-1 ', client_ip: ' 1.2.3.4 ', buyer_id: '   ' },
  });
  assert.equal(withPayer.payerIdentity?.openid, 'o-1');
  assert.equal(withPayer.payerIdentity?.clientIp, '1.2.3.4');
  assert.equal(withPayer.payerIdentity?.buyerId, undefined);
});

test('CSV amounts and timestamps stay machine-readable', () => {
  assert.equal(formatPaymentAmountDecimal('1250', 'CNY'), '12.50');
  assert.equal(formatPaymentAmountDecimal('1250', 'JPY'), '1250');
  assert.equal(formatPaymentAmountDecimal('12500', 'KWD'), '12.500');
  assert.equal(formatPaymentAmountDecimal('12.50', 'CNY'), '12.50');
  assert.equal(formatPaymentAmountDecimal('', 'CNY'), '');
  assert.equal(
    formatPaymentDateTimeRfc3339('2026-03-01T08:00:00+08:00'),
    '2026-03-01T00:00:00.000Z',
  );
  assert.equal(formatPaymentDateTimeRfc3339('not-a-date'), 'not-a-date');
  assert.equal(formatPaymentDateTimeRfc3339(null), '');
});
