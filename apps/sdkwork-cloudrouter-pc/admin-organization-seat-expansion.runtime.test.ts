/**
 * Contract for the operator "expand team subscription seats" flow.
 *
 * The service is exercised against a mocked membership backend so the wire
 * shape is the generated SDK's real shape, not a hand-built object. It keeps
 * the added seat count as an int64 decimal string and sends the operator's
 * idempotency key.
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
const { expandMembershipsAdminTeamSubscriptionSeats } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-memberships/src/membershipsService.ts'
)

const originalFetch = globalThis.fetch

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ code: 0, data, traceId: 'test-trace' }), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function installExpansionMock(capture: { body?: Record<string, unknown>; path?: string }): void {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const path = new URL(url, 'http://sdkwork.test').pathname
    capture.path = path
    if (path.includes('/auth/sessions') || path.includes('/app/v3/api/auth')) {
      return json({ accessToken: 'expand-test-access', authToken: 'expand-test-auth' })
    }
    if (path.endsWith('/memberships/team_subscriptions/expand_seats')) {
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
            seatsPurchased: '8',
            seatsUsed: '3',
            seatsAvailable: '5',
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

describe('seat expansion service', () => {
  it('sends the added seat count as a decimal string with the idempotency key', async () => {
    clearStoredAppSessionToken()
    storeAppSessionFromResult({
      code: 0,
      data: { accessToken: 'expand-test-access', authToken: 'expand-test-auth' },
    })
    resetCloudRouterSdkClients()
    const capture: { body?: Record<string, unknown>; path?: string } = {}
    installExpansionMock(capture)
    try {
      const expanded = await expandMembershipsAdminTeamSubscriptionSeats({
        organizationId: '1001',
        seats: 3,
        reason: 'quota rescue',
        requestId: '018f5f0e-4d8e-7c1a-9f0e-2d1a3c4b5d6e',
      })

      assert.equal(capture.path, '/backend/v3/api/memberships/team_subscriptions/expand_seats')
      assert.partialDeepStrictEqual(capture.body, {
        organizationId: '1001',
        seats: '3',
        reason: 'quota rescue',
        idempotencyKey: '018f5f0e-4d8e-7c1a-9f0e-2d1a3c4b5d6e',
      })
      assert.equal(expanded.seatsPurchased, 8)
      assert.equal(expanded.seatsAvailable, 5)
      assert.equal(expanded.status, 'active')
    } finally {
      clearStoredAppSessionToken()
      resetCloudRouterSdkClients()
      globalThis.fetch = originalFetch
    }
  });

  it('rejects an invalid seat count or request id before dispatch', async () => {
    const capture: { body?: Record<string, unknown>; path?: string } = {}
    installExpansionMock(capture)
    try {
      await assert.rejects(
        expandMembershipsAdminTeamSubscriptionSeats({
          organizationId: '1001',
          seats: 0,
          requestId: 'req-1',
        }),
        /seats/,
      )
      await assert.rejects(
        expandMembershipsAdminTeamSubscriptionSeats({
          organizationId: '1001',
          seats: 10_001,
          requestId: 'req-1',
        }),
        /seats/,
      )
      await assert.rejects(
        expandMembershipsAdminTeamSubscriptionSeats({
          organizationId: '1001',
          seats: 1,
          requestId: '   ',
        }),
        /requestId/i,
      )
      assert.equal(capture.body, undefined, 'nothing may be dispatched for invalid input')
    } finally {
      globalThis.fetch = originalFetch
    }
  });
});
