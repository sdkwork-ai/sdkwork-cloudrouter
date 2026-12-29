import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildSeatRecordSummaryBatchParams,
  buildSeatRecordSummaryParams,
  normalizeSeatRecordSummary,
} from './recordService';

const summary = {
  seatId: 'seat-1',
  enterpriseOrderId: 'enterprise-order-1',
  requestCount: '2',
  inputTokens: '1000',
  cacheReadTokens: '200',
  outputTokens: '300',
  totalTokens: '1500',
  points: '12.3400',
  costs: [{ currency: 'USD', amount: '0.024600' }, { currency: 'CNY', amount: '0.180000' }],
  firstRequestAt: '2026-11-30T01:00:00Z',
  lastRequestAt: '2026-11-30T02:00:00Z',
  resolvedSeatRequestCount: '2',
  unresolvedSeatRequestCount: '0',
};

test('seat summary builds exact attribution filters', () => {
  assert.deepEqual(buildSeatRecordSummaryParams({ seatId: ' seat-1 ', enterpriseOrderId: ' enterprise-order-1 ', user: ' owner@example.com ' }), {
    seatId: 'seat-1', enterpriseOrderId: 'enterprise-order-1', user: 'owner@example.com',
  });
  assert.deepEqual(buildSeatRecordSummaryParams({ membershipSeatAssignmentId: ' membership-seat-1 ' }), {
    membershipSeatAssignmentId: 'membership-seat-1',
  });
  assert.deepEqual(buildSeatRecordSummaryParams({
    membershipSeatAssignmentId: ' membership-seat-1 ',
    organizationMemberId: ' org-member-1 ',
  }), {
    membershipSeatAssignmentId: 'membership-seat-1',
    organizationMemberId: 'org-member-1',
  });
});

test('seat summary batch deduplicates ids, preserves order and validates bounds', () => {
  assert.deepEqual(buildSeatRecordSummaryBatchParams({
    membershipSeatAssignmentIds: [' assignment-1 ', 'assignment-2', 'assignment-1'],
    enterpriseOrderId: ' enterprise-order-1 ',
  }), {
    membershipSeatAssignmentIds: ['assignment-1', 'assignment-2'],
    enterpriseOrderId: 'enterprise-order-1',
  });
  assert.throws(() => buildSeatRecordSummaryBatchParams({ membershipSeatAssignmentIds: [] }), /membershipSeatAssignmentIds is required/);
  assert.throws(() => buildSeatRecordSummaryBatchParams({ membershipSeatAssignmentIds: ['   '] }), /non-empty seat assignment ids/);
  assert.throws(() => buildSeatRecordSummaryBatchParams({ membershipSeatAssignmentIds: ['bad id'] }), /visible ASCII/);
  assert.throws(
    () => buildSeatRecordSummaryBatchParams({
      membershipSeatAssignmentIds: Array.from({ length: 101 }, (_, index) => `assignment-${index}`),
    }),
    /at most 100 ids/,
  );
});

test('seat summary requires a seat id and rejects malformed filters', () => {
  assert.throws(() => buildSeatRecordSummaryParams({}), /seatId or membershipSeatAssignmentId is required/);
  assert.throws(() => buildSeatRecordSummaryParams({ seatId: 'seat-1', enterpriseOrderId: 'order\n1' }), /visible ASCII/);
  assert.throws(() => buildSeatRecordSummaryParams({ seatId: 'seat-1', user: 'x'.repeat(129) }), /at most 128/);
});

test('seat summary preserves exact decimal strings and per-currency costs', () => {
  assert.deepEqual(normalizeSeatRecordSummary(summary), summary);
});

test('seat summary rejects inconsistent token and request attribution totals', () => {
  assert.throws(() => normalizeSeatRecordSummary({ ...summary, totalTokens: '1499' }), /token totals are inconsistent/);
  assert.throws(() => normalizeSeatRecordSummary({ ...summary, resolvedSeatRequestCount: '1' }), /attribution totals are inconsistent/);
});

test('seat summary rejects malformed costs and numeric counters', () => {
  assert.throws(() => normalizeSeatRecordSummary({ ...summary, costs: [{ currency: 'USD', amount: 0.02 }] }), /cost amount is required/);
  assert.throws(() => normalizeSeatRecordSummary({ ...summary, requestCount: 2 }));
  assert.throws(() => normalizeSeatRecordSummary({ ...summary, requestCount: '9223372036854775808' }));
});
