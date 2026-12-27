/**
 * Contract for the admin organization seat service layer.
 *
 * These are the functions the seat console calls, exercised against a mocked
 * membership backend. They encode the commercial model at the wire boundary:
 * every seat call names its organization, the capacity board never reports a
 * negative available count, and an over-assigned subscription keeps its real
 * numbers instead of being clamped into looking healthy.
 *
 * @vitest-environment jsdom
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const {
  clearStoredAppSessionToken,
  storeAppSessionFromResult,
} = await import('./packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts')
const { resetCloudRouterSdkClients } = await import(
  './packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts'
)
const {
  assignMembershipsAdminTeamSeat,
  fetchMembershipsAdminTeamSeats,
  fetchMembershipsAdminTeamSubscription,
  fetchMembershipsAdminTeamSubscriptions,
  reconcileMembershipsAdminTeamSeats,
  releaseMembershipsAdminTeamSeat,
} = await import(
  './packages/sdkwork-cloudrouter-pc-admin-memberships/src/membershipsService.ts'
)

const originalFetch = globalThis.fetch

const ORGANIZATION_ID = 'iamorg-seat-service'

function subscriptionRow(overrides: Record<string, unknown> = {}) {
  return {
    subscriptionId: 'sub-1',
    organizationId: ORGANIZATION_ID,
    planId: 'plan-team',
    planName: 'Team Plan',
    status: 'active',
    startsAt: '2026-01-01T00:00:00Z',
    expiresAt: '2027-01-01T00:00:00Z',
    seatsPurchased: '10',
    seatsUsed: '4',
    seatsAvailable: '6',
    seatPolicy: 'strict',
    autoAssignSeat: true,
    ownerUserId: '1',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

function installBackendMock(options: {
  subscription?: Record<string, unknown>
  seats?: Record<string, unknown>[]
  reconcile?: Record<string, unknown>
} = {}): string[] {
  const requested: string[] = []
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const parsed = new URL(url, 'http://sdkwork.test')
    const path = parsed.pathname
    requested.push(`${init?.method ?? 'GET'} ${path}${parsed.search}`)

    const json = (data: unknown, status = 200) =>
      new Response(JSON.stringify({ code: 0, data, traceId: 'test-trace' }), {
        status,
        headers: { 'content-type': 'application/json' },
      })

    if (path.includes('/auth/sessions') || path.includes('/app/v3/api/auth')) {
      return raw({
        code: 0,
        data: { accessToken: 'service-test-access', authToken: 'service-test-auth' },
      })
    }
    if (path.endsWith('/memberships/team_subscriptions')) {
      const items = options.subscription === undefined ? [subscriptionRow()] : [options.subscription]
      return json({
        items,
        pageInfo: { mode: 'offset', page: 1, pageSize: 200, totalItems: String(items.length), totalPages: 1, hasMore: false },
      })
    }
    if (path.endsWith('/memberships/team_seats/reconcile')) {
      return json(options.reconcile ?? { revokedCount: '2', seatsUsed: '2', seatsPurchased: '10' })
    }
    if (path.endsWith('/memberships/team_seats')) {
      if (init?.method === 'POST') {
        return json({ item: { userId: '14', seatNo: '5', assignedAt: '2026-02-02T00:00:00Z' } }, 201)
      }
      const items = options.seats ?? []
      return json({
        items,
        pageInfo: { mode: 'offset', page: 1, pageSize: 50, totalItems: String(items.length), totalPages: 1, hasMore: false },
      })
    }
    if (path.includes('/memberships/team_seats/')) {
      return new Response(null, { status: 204 })
    }
    return json({ items: [], pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: '0', totalPages: 0, hasMore: false } })
  }) as typeof fetch
  return requested
}

function raw(payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

describe('admin team seat service', () => {
  beforeEach(() => {
    clearStoredAppSessionToken()
    storeAppSessionFromResult({
      code: 0,
      data: { accessToken: 'service-test-access', authToken: 'service-test-auth' },
    })
    resetCloudRouterSdkClients()
  })

  afterEach(() => {
    clearStoredAppSessionToken()
    resetCloudRouterSdkClients()
    globalThis.fetch = originalFetch
  })

  it('normalizes the capacity board for a partially used seat pool', async () => {
    installBackendMock()
    const [subscription] = await fetchMembershipsAdminTeamSubscriptions()

    // 10 purchased, 4 assigned: this is the normal "many members, few seats" shape.
    expect(subscription.seatsPurchased).toBe(10)
    expect(subscription.seatsUsed).toBe(4)
    expect(subscription.seatsAvailable).toBe(6)
    expect(subscription.seatPolicy).toBe('strict')
  })

  it('never reports a negative available count when over-assigned', async () => {
    installBackendMock({
      subscription: subscriptionRow({
        seatsPurchased: '2',
        seatsUsed: '5',
        seatsAvailable: '0',
        seatPolicy: 'flex_overflow',
      }),
    })
    const [subscription] = await fetchMembershipsAdminTeamSubscriptions()
    // The overflow stays visible through used > purchased; available floors at 0
    // so no caller renders "-3 seats left".
    expect(subscription.seatsUsed).toBe(5)
    expect(subscription.seatsPurchased).toBe(2)
    expect(subscription.seatsAvailable).toBe(0)
    expect(subscription.seatPolicy).toBe('flex_overflow')
  })

  it('loads one organization subscription by its organization id', async () => {
    const requested = installBackendMock()
    const subscription = await fetchMembershipsAdminTeamSubscription(ORGANIZATION_ID)
    expect(subscription?.organizationId).toBe(ORGANIZATION_ID)
    expect(requested.some((entry) => entry.includes('/memberships/team_subscriptions'))).toBe(true)
  })

  it('lists seats with camelCase paging and an int64-safe total', async () => {
    const requested = installBackendMock({
      seats: [
        { userId: '11', membershipId: 'm-11', seatNo: '1', assignedAt: '2026-02-01T00:00:00Z', memberDisplayName: 'Ada', state: 'active', supportingSources: ['direct'], primarySource: 'direct' },
        { userId: '12', seatNo: '2', assignedAt: '2026-02-01T00:00:00Z', state: 'suspended' },
      ],
    })
    const page = await fetchMembershipsAdminTeamSeats(ORGANIZATION_ID, { pageSize: 50 })

    expect(page.items).toHaveLength(2)
    expect(page.items[0]?.seatNo).toBe('1')
    expect(page.items[1]?.seatNo).toBe('2')
    expect(page.items[0]?.state).toBe('active')
    expect(page.items[0]?.primarySource).toBe('direct')
    expect(page.items[0]?.supportingSources).toEqual(['direct'])
    expect(page.items[1]?.state).toBe('suspended')
    expect(page.total).toBe(2)
    // The organization travels as a query parameter, never a header.
    expect(requested.some((entry) => entry.includes('/memberships/team_seats?'))).toBe(true)
    expect(requested.some((entry) => entry.includes('organization_id=iamorg-seat-service'))).toBe(true)
  })

  it('forwards search, state and source seat filters to the backend list', async () => {
    const requested = installBackendMock({ seats: [] })
    await fetchMembershipsAdminTeamSeats(ORGANIZATION_ID, {
      page: 2,
      pageSize: 20,
      q: 'ada',
      state: 'suspended',
      source: 'direct',
    })
    const seatRequest = requested.find((entry) => entry.includes('/memberships/team_seats?'))
    expect(seatRequest).toBeDefined()
    expect(seatRequest).toContain('page=2')
    expect(seatRequest).toContain('page_size=20')
    expect(seatRequest).toContain('q=ada')
    expect(seatRequest).toContain('state=suspended')
    expect(seatRequest).toContain('source=direct')
  })

  it('assigns a seat to an active member', async () => {
    installBackendMock()
    const seat = await assignMembershipsAdminTeamSeat(ORGANIZATION_ID, '14')
    expect(seat.userId).toBe('14')
    expect(seat.seatNo).toBe('5')
  })

  it('releases a seat without expecting a response body', async () => {
    const requested = installBackendMock()
    await expect(releaseMembershipsAdminTeamSeat(ORGANIZATION_ID, '11')).resolves.toBeUndefined()
    expect(requested.some((entry) => entry.startsWith('DELETE'))).toBe(true)
  })

  it('returns the reconciliation counters that drive the operator notice', async () => {
    installBackendMock({ reconcile: { revokedCount: '2', seatsUsed: '2', seatsPurchased: '10' } })
    const outcome = await reconcileMembershipsAdminTeamSeats(ORGANIZATION_ID)
    expect(outcome.revokedCount).toBe(2)
    expect(outcome.seatsUsed).toBe(2)
    expect(outcome.seatsPurchased).toBe(10)
  })
})
