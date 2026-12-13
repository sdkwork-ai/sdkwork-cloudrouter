/**
 * Contract for the operator "open a seat subscription" flow.
 *
 * These assertions cover the two places a trial can silently go wrong: the
 * calendar term preview must match the backend's month arithmetic, and the
 * grant request must keep int64 ids as decimal strings with an idempotency
 * key. The service is exercised against a mocked membership backend so the
 * wire shape is the SDK's real shape, not a hand-built object.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const {
  clearStoredAppSessionToken,
  storeAppSessionFromResult,
} = await import('./packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts')
const { resetCloudRouterSdkClients } = await import(
  './packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts'
)
const {
  MEMBERSHIPS_ADMIN_TEAM_TERM_LIMITS,
  grantMembershipsAdminTeamSubscription,
} = await import(
  './packages/sdkwork-cloudrouter-pc-admin-memberships/src/membershipsService.ts'
)
const { addCalendarTerm, defaultTermForPackage, parseBackendTimestamp } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-memberships/src/seatGrantTerm.ts'
)

const originalFetch = globalThis.fetch

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ code: 0, data, traceId: 'test-trace' }), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function installGrantMock(capture: { body?: Record<string, unknown>; path?: string }): void {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const path = new URL(url, 'http://sdkwork.test').pathname
    capture.path = path
    if (path.includes('/auth/sessions') || path.includes('/app/v3/api/auth')) {
      return json({ accessToken: 'grant-test-access', authToken: 'grant-test-auth' })
    }
    if (path.endsWith('/memberships/team_subscriptions/grant')) {
      capture.body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
      return json(
        {
          item: {
            subscriptionId: '9007199254740993',
            organizationId: '1001',
            planId: 'plan-team',
            planName: 'Team Plan',
            status: 'active',
            startsAt: '2026-12-14 00:00:00',
            expiresAt: '2027-01-14 00:00:00',
            seatsPurchased: '10',
            seatsUsed: '0',
            seatsAvailable: '10',
            seatPolicy: 'strict',
            autoAssignSeat: true,
            ownerUserId: '42',
            organizationBindingStatus: 'bound',
            createdAt: '2026-12-14 00:00:00',
            updatedAt: '2026-12-14 00:00:00',
          },
        },
        201,
      )
    }
    return json({
      items: [],
      pageInfo: {
        mode: 'offset',
        page: 1,
        pageSize: 20,
        totalItems: '0',
        totalPages: 0,
        hasMore: false,
      },
    })
  }) as typeof fetch
}

describe('seat grant calendar term', () => {
  it('derives a calendar unit from the package day count', () => {
    assert.deepEqual(defaultTermForPackage(365), { unit: 'year', value: 1 });
    assert.deepEqual(defaultTermForPackage(730), { unit: 'year', value: 2 });
    assert.deepEqual(defaultTermForPackage(90), { unit: 'month', value: 3 });
    assert.deepEqual(defaultTermForPackage(30), { unit: 'month', value: 1 });
    assert.deepEqual(defaultTermForPackage(7), { unit: 'day', value: 7 });
  });

  it('clamps month-end additions like the backend chrono arithmetic', () => {
    const jan31 = new Date('2026-01-31T00:00:00Z');
    assert.equal(addCalendarTerm(jan31, 'month', 1).toISOString(), '2026-02-28T00:00:00.000Z');
    assert.equal(addCalendarTerm(jan31, 'month', 13).toISOString(), '2027-02-28T00:00:00.000Z');
    const leapDay = new Date('2024-02-29T00:00:00Z');
    assert.equal(addCalendarTerm(leapDay, 'year', 1).toISOString(), '2025-02-28T00:00:00.000Z');
    assert.equal(addCalendarTerm(jan31, 'day', 1).toISOString(), '2026-02-01T00:00:00.000Z');
  });

  it('parses backend timestamps without a zone suffix as UTC', () => {
    assert.equal(
      parseBackendTimestamp('2026-01-01 00:00:00')?.toISOString(),
      '2026-01-01T00:00:00.000Z',
    );
    assert.equal(
      parseBackendTimestamp('2026-01-01T00:00:00Z')?.toISOString(),
      '2026-01-01T00:00:00.000Z',
    );
    assert.equal(parseBackendTimestamp(undefined), undefined);
    assert.equal(parseBackendTimestamp('not-a-date'), undefined);
  });
});

describe('seat grant service', () => {
  it('sends the idempotency key and keeps int64 ids as decimal strings', async () => {
    clearStoredAppSessionToken()
    storeAppSessionFromResult({
      code: 0,
      data: { accessToken: 'grant-test-access', authToken: 'grant-test-auth' },
    })
    resetCloudRouterSdkClients()
    const capture: { body?: Record<string, unknown>; path?: string } = {}
    installGrantMock(capture)
    try {
      const granted = await grantMembershipsAdminTeamSubscription({
        organizationId: '1001',
        packageId: '9007199254740993',
        seats: 10,
        durationUnit: 'month',
        durationValue: 1,
        extendExisting: false,
        reason: 'marketing trial',
        requestId: '018f5f0e-4d8e-7c1a-9f0e-2d1a3c4b5d6e',
      })

      assert.equal(capture.path, '/backend/v3/api/memberships/team_subscriptions/grant')
      assert.partialDeepStrictEqual(capture.body, {
        organizationId: '1001',
        // The exact 16-digit id survives; converting through Number would round it.
        packageId: '9007199254740993',
        seats: '10',
        durationUnit: 'month',
        durationValue: '1',
        extendExisting: false,
        reason: 'marketing trial',
        idempotencyKey: '018f5f0e-4d8e-7c1a-9f0e-2d1a3c4b5d6e',
      })
      assert.equal(granted.organizationId, '1001')
      assert.equal(granted.status, 'active')
      assert.equal(granted.seatsPurchased, 10)
      assert.equal(granted.seatsAvailable, 10)
      assert.equal(granted.expiresAt, '2027-01-14 00:00:00')
    } finally {
      clearStoredAppSessionToken()
      resetCloudRouterSdkClients()
      globalThis.fetch = originalFetch
    }
  });

  it('rejects an invalid package id, seat count, or term before dispatch', async () => {
    installGrantMock({})
    try {
      await assert.rejects(
        grantMembershipsAdminTeamSubscription({
          organizationId: '1001',
          packageId: 'not-an-id',
          seats: 1,
          durationUnit: 'day',
          durationValue: 7,
          extendExisting: false,
          requestId: 'req-1',
        }),
        /packageId/,
      )
      await assert.rejects(
        grantMembershipsAdminTeamSubscription({
          organizationId: '1001',
          packageId: '12',
          seats: 0,
          durationUnit: 'day',
          durationValue: 7,
          extendExisting: false,
          requestId: 'req-1',
        }),
        /seats/,
      )
      await assert.rejects(
        grantMembershipsAdminTeamSubscription({
          organizationId: '1001',
          packageId: '12',
          seats: 1,
          durationUnit: 'year',
          durationValue: MEMBERSHIPS_ADMIN_TEAM_TERM_LIMITS.year + 1,
          extendExisting: false,
          requestId: 'req-1',
        }),
        /term/i,
      )
    } finally {
      globalThis.fetch = originalFetch
    }
  });
});
