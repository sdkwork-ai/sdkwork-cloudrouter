/**
 * DOM regression for the organization team seat console.
 *
 * Exercises the real page against a mocked membership/cloudrouter backend:
 * organization seats render their attributed usage points, and the policy and
 * blacklist tabs expose the owning membership admin contracts.
 *
 * @vitest-environment jsdom
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const translationMock = vi.hoisted(() => ({
  t: (key: string, second?: unknown, third?: Record<string, unknown>) => {
    const template = typeof second === 'string' ? second : key
    const options = (typeof second === 'object' ? second : third) as
      | Record<string, unknown>
      | undefined
    if (!options) return template
    return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) =>
      String(options[name] ?? ''),
    )
  },
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: translationMock.t,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}))

const { MembershipTeamSeatsPage } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-memberships/src/pages/MembershipTeamSeatsPage.tsx'
)
const {
  clearStoredAppSessionToken,
  storeAppSessionFromResult,
} = await import('./packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts')
const { resetCloudRouterSdkClients } = await import(
  './packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts'
)

const originalFetch = globalThis.fetch
const ORGANIZATION_ID = 'iamorg-seat-page'

function json(data: unknown): Response {
  return new Response(JSON.stringify({ code: 0, data, traceId: 'test-trace' }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

function pageInfo(total: number) {
  return {
    mode: 'offset',
    page: 1,
    pageSize: 50,
    totalItems: String(total),
    totalPages: total > 0 ? 1 : 0,
    hasMore: false,
  }
}

function installPageMock(): void {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const parsed = new URL(url, 'http://sdkwork.test')
    const path = parsed.pathname
    if (path.includes('/auth/sessions') || path.includes('/app/v3/api/auth')) {
      return json({ accessToken: 'page-test-access', authToken: 'page-test-auth' })
    }
    if (path.endsWith('/memberships/team_subscriptions')) {
      return json({
        items: [
          {
            subscriptionId: 'sub-1',
            organizationId: ORGANIZATION_ID,
            planId: 'plan-team',
            planName: 'Team Plan',
            status: 'active',
            startsAt: '2026-01-01T00:00:00Z',
            expiresAt: '2027-01-01T00:00:00Z',
            seatsPurchased: '10',
            seatsUsed: '1',
            seatsAvailable: '9',
            seatPolicy: 'strict',
            autoAssignSeat: true,
            ownerUserId: '1',
          },
        ],
        pageInfo: pageInfo(1),
      })
    }
    if (path.endsWith('/memberships/team_seats/overview')) {
      return json({
        organizationId: ORGANIZATION_ID,
        hasSubscription: true,
        managementScope: 'organization',
        inScopeSeatsUsed: '1',
        organizationSeatsAvailable: '9',
        hasOrganizationPolicy: true,
        canManagePolicies: true,
        canExport: true,
        seatsPurchased: '10',
        seatsUsed: '1',
        utilization: 0.1,
        dataUpdatedAt: '2026-02-01T00:00:00Z',
        subscriptionVersion: '3',
        subscriptionStatus: 'active',
        subscriptionExpiresAt: '2027-01-01T00:00:00Z',
        serviceAvailability: 'available',
        serviceUnavailableReason: null,
        allocationBlocked: false,
        anomalyCode: null,
      })
    }
    if (path.endsWith('/memberships/team_seats') && path.includes('/memberships/')) {
      return json({
        items: [
          {
            assignmentId: 'assignment-11',
            userId: '11',
            seatNo: '1',
            assignedAt: '2026-02-01T00:00:00Z',
            state: 'active',
            memberDisplayName: 'Ada',
            supportingSources: ['direct'],
            primarySource: 'direct',
          },
        ],
        pageInfo: pageInfo(1),
      })
    }
    if (path.endsWith('/system/records/summaries')) {
      const ids = (parsed.searchParams.get('membership_seat_assignment_ids') ?? '')
        .split(',')
        .map((value) => value.trim())
        .filter((value) => value.length > 0)
      return json({
        items: ids.map((assignmentId) => ({
          seatId: assignmentId,
          requestCount: '3',
          inputTokens: '100',
          cacheReadTokens: '20',
          outputTokens: '30',
          totalTokens: '150',
          points: '12.500000',
          costs: [],
          resolvedSeatRequestCount: '3',
          unresolvedSeatRequestCount: '0',
        })),
        pageInfo: pageInfo(ids.length),
      })
    }
    if (path.endsWith('/memberships/team_seat_policies')) {
      return json({
        items: [
          {
            policyId: 'policy-1',
            departmentId: 'dept-1',
            allocationType: 'auto',
            state: 'active',
            createdByUserId: '1',
            createdAt: '2026-02-01T00:00:00Z',
            updatedAt: '2026-02-01T00:00:00Z',
            allocatedCount: '1',
            unmetCount: '2',
          },
        ],
        pageInfo: pageInfo(1),
      })
    }
    if (path.endsWith('/memberships/team_seat_policies/unmet')) {
      return json({
        items: [
          {
            policyId: 'policy-1',
            departmentId: 'dept-1',
            allocationType: 'auto',
            userId: '31',
            memberDepartmentId: 'dept-1',
            reason: 'capacity_exhausted',
          },
        ],
        pageInfo: pageInfo(1),
      })
    }
    if (path.endsWith('/memberships/team_seat_blacklist')) {
      return json({
        items: [
          {
            userId: '21',
            reason: 'abuse',
            state: 'active',
            addedByUserId: '1',
            addedAt: '2026-02-01T00:00:00Z',
          },
        ],
        pageInfo: pageInfo(1),
      })
    }
    if (path.endsWith('/memberships/team_seats/audit')) {
      return json({ items: [], pageInfo: pageInfo(0) })
    }
    return json({ items: [], pageInfo: pageInfo(0) })
  }) as typeof fetch
}

describe('MembershipTeamSeatsPage', () => {
  beforeEach(() => {
    clearStoredAppSessionToken()
    storeAppSessionFromResult({
      code: 0,
      data: { accessToken: 'page-test-access', authToken: 'page-test-auth' },
    })
    resetCloudRouterSdkClients()
    installPageMock()
  })

  afterEach(() => {
    clearStoredAppSessionToken()
    resetCloudRouterSdkClients()
    globalThis.fetch = originalFetch
    cleanup()
  })

  it('renders seat usage points and the department policy and blacklist tabs', async () => {
    render(<MembershipTeamSeatsPage />)

    expect(await screen.findByText('12.500000')).toBeTruthy()
    expect(screen.getByText('3 request(s)')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'policies' }))
    expect((await screen.findAllByText('dept-1')).length).toBeGreaterThan(0)
    expect(screen.getByText('Unmet seat candidates')).toBeTruthy()
    expect(await screen.findByText('capacity_exhausted')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'blacklist' }))
    expect(await screen.findByText('abuse')).toBeTruthy()
  })
})
