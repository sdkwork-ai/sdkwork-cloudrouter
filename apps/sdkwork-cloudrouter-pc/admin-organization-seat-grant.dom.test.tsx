/**
 * DOM regression for the operator seat-subscription dialog.
 *
 * It renders the real dialog against a mocked membership backend, submits the
 * plan card, and asserts the grant payload names the package's int64 external
 * id and seats with the package's own term (no duration override), then shows
 * the subscription summary.
 *
 * @vitest-environment jsdom
 */

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const translationMock = vi.hoisted(() => ({
  t: (key: string, second?: unknown, third?: Record<string, unknown>) => {
      const template = typeof second === 'string' ? second : key
      const options = (typeof second === 'object' ? second : third) as
        | Record<string, unknown>
        | undefined
      if (!options) {
        return template
      }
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
const { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } = await import('@sdkwork/ui-pc-react')

const { GrantTeamSubscriptionDialog } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-memberships/src/components/GrantTeamSubscriptionDialog.tsx'
)
const { OrganizationSeatSubscriptionAction } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-memberships/src/components/OrganizationSeatSubscriptionAction.tsx'
)
const {
  clearStoredAppSessionToken,
  storeAppSessionFromResult,
} = await import('./packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts')
const { resetCloudRouterSdkClients } = await import(
  './packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts'
)

const originalFetch = globalThis.fetch

interface Capture {
  grantBody?: Record<string, unknown>
}

interface MockOptions {
  currentSubscription?: Record<string, unknown>
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ code: 0, data, traceId: 'test-trace' }), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function installDialogMock(capture: Capture, options: MockOptions = {}): void {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const path = new URL(url, 'http://sdkwork.test').pathname
    if (path.includes('/auth/sessions') || path.includes('/app/v3/api/auth')) {
      return json({ accessToken: 'dialog-test-access', authToken: 'dialog-test-auth' })
    }
    if (path.endsWith('/memberships/package_groups')) {
      return json({
        items: [
          {
            id: 'group-team-month',
            code: 'group-team-month',
            name: 'Monthly auto-renew',
            description: '9.9折',
            category: 'token',
            audience: 'team',
            billingCycle: 'month',
            durationDays: '30',
            sortWeight: 1,
            status: 'active',
            packageCount: 1,
          },
        ],
        pageInfo: {
          mode: 'offset',
          page: 1,
          pageSize: 200,
          totalItems: '1',
          totalPages: 1,
          hasMore: false,
        },
      })
    }
    if (path.endsWith('/memberships/plans')) {
      return json({
        items: [
          {
            id: 'plan-team',
            code: 'plan-team',
            name: 'Team Plan',
            rank: 1,
            category: 'token',
            audience: 'team',
            status: 'active',
            billingCycles: ['month'],
          },
        ],
        pageInfo: {
          mode: 'offset',
          page: 1,
          pageSize: 200,
          totalItems: '1',
          totalPages: 1,
          hasMore: false,
        },
      })
    }
    if (path.endsWith('/memberships/packages')) {
      return json({
        items: [
          {
            id: 'pkg-storage-1',
            externalId: '9007199254740993',
            code: 'team-monthly',
            packageGroupId: 'group-team-month',
            planId: 'plan-team',
            name: 'Team Monthly',
            priceAmount: '99.00',
            currencyCode: 'CNY',
            durationDays: '30',
            seatMin: '5',
            seatMax: '20',
            seatPointsAmount: '1000',
            category: 'token',
            audience: 'team',
            billingCycle: 'month',
            discount: 100,
            status: 'active',
          },
        ],
        pageInfo: {
          mode: 'offset',
          page: 1,
          pageSize: 200,
          totalItems: '1',
          totalPages: 1,
          hasMore: false,
        },
      })
    }
    if (path.endsWith('/memberships/team_subscriptions')) {
      return json({
        items: options.currentSubscription ? [options.currentSubscription] : [],
        pageInfo: {
          mode: 'offset',
          page: 1,
          pageSize: 1,
          totalItems: '0',
          totalPages: 0,
          hasMore: false,
        },
      })
    }
    if (path.endsWith('/memberships/team_subscriptions/grant')) {
      capture.grantBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
      return json(
        {
          item: {
            subscriptionId: '9007199254740995',
            organizationId: '1001',
            planId: 'plan-team',
            planName: 'Team Plan',
            status: 'active',
            startsAt: '2026-12-14 00:00:00',
            expiresAt: '2027-01-14 00:00:00',
            seatsPurchased: '5',
            seatsUsed: '0',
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

describe('operator seat subscription dialog', () => {
  beforeEach(() => {
    clearStoredAppSessionToken()
    storeAppSessionFromResult({
      code: 0,
      data: { accessToken: 'dialog-test-access', authToken: 'dialog-test-auth' },
    })
    resetCloudRouterSdkClients()
  })

  afterEach(() => {
    cleanup()
    clearStoredAppSessionToken()
    resetCloudRouterSdkClients()
    globalThis.fetch = originalFetch
  })

  it('submits the package external id and seat count with the package term, then reports the subscription', async () => {
    const capture: Capture = {}
    installDialogMock(capture)
    render(
      <GrantTeamSubscriptionDialog
        organizationId="1001"
        organizationName="Acme Trials"
        onClose={() => undefined}
      />,
    )

    expect(await screen.findByText('Monthly auto-renew')).toBeTruthy()
    expect(await screen.findByText('Team Plan')).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Open 5 seats' }))

    await waitFor(() => {
      expect(screen.getByText('Seat subscription opened')).toBeTruthy()
    })
    expect(capture.grantBody).toMatchObject({
      organizationId: '1001',
      packageId: '9007199254740993',
      seats: '5',
      extendExisting: false,
    })
    expect(capture.grantBody?.durationUnit).toBeUndefined()
    expect(capture.grantBody?.durationValue).toBeUndefined()
  })

  it('extends a running subscription from its current expiry instead of opening a new term', async () => {
    const capture: Capture = {}
    installDialogMock(capture, {
      currentSubscription: {
        subscriptionId: '9007199254740997',
        organizationId: '1001',
        planId: 'plan-team',
        planName: 'Team Plan',
        status: 'active',
        startsAt: '2026-01-01 00:00:00',
        expiresAt: '2099-01-01 00:00:00+00',
        seatsPurchased: '8',
        seatsUsed: '2',
        seatsAvailable: '6',
        seatPolicy: 'strict',
        autoAssignSeat: true,
        ownerUserId: '42',
        organizationBindingStatus: 'bound',
        createdAt: '2026-01-01 00:00:00',
        updatedAt: '2026-01-01 00:00:00',
      },
    })
    render(
      <GrantTeamSubscriptionDialog
        organizationId="1001"
        organizationName="Acme Trials"
        onClose={() => undefined}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText('Extend seat subscription')).toBeTruthy()
    })
    expect(screen.getByText(/Current subscription/)).toBeTruthy()
    const seatsInput = screen.getByDisplayValue('8') as HTMLInputElement
    expect(seatsInput).toBeTruthy()
    expect(seatsInput.disabled).toBe(true)
    expect(screen.getByText(/Renewal keeps the current seat count/)).toBeTruthy()

    fireEvent.click(await screen.findByRole('button', { name: /Extend .* 8 seats/ }))

    await waitFor(() => {
      expect(screen.getByText('Seat subscription extended')).toBeTruthy()
    })
    expect(capture.grantBody).toMatchObject({
      organizationId: '1001',
      packageId: '9007199254740993',
      seats: '8',
      extendExisting: true,
    })
  })

  it('switches a running subscription to the dedicated expansion dialog', async () => {
    const capture: Capture = {}
    installDialogMock(capture, {
      currentSubscription: {
        subscriptionId: '9007199254740997',
        organizationId: '1001',
        planId: 'plan-team',
        planName: 'Team Plan',
        status: 'active',
        startsAt: '2026-01-01 00:00:00+00',
        expiresAt: '2099-01-01 00:00:00+00',
        seatsPurchased: '8',
        seatsUsed: '2',
        seatsAvailable: '6',
        seatPolicy: 'strict',
        autoAssignSeat: true,
        ownerUserId: '42',
        organizationBindingStatus: 'bound',
        createdAt: '2026-01-01 00:00:00+00',
        updatedAt: '2026-01-01 00:00:00+00',
      },
    })
    const onExpandSeats = vi.fn()
    render(
      <GrantTeamSubscriptionDialog
        organizationId="1001"
        organizationName="Acme Trials"
        onExpandSeats={onExpandSeats}
        onClose={() => undefined}
      />,
    )

    expect(await screen.findByText('Extend seat subscription')).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Expand seats' }))
    expect(onExpandSeats).toHaveBeenCalledTimes(1)
    expect(capture.grantBody).toBeUndefined()
  })

  it('does not offer seat expansion while the subscription is only in grace', async () => {
    const capture: Capture = {}
    installDialogMock(capture, {
      currentSubscription: {
        subscriptionId: '9007199254740998',
        organizationId: '1001',
        planId: 'plan-team',
        planName: 'Team Plan',
        status: 'grace_period',
        startsAt: '2025-01-01 00:00:00+00',
        expiresAt: '2099-01-01 00:00:00+00',
        seatsPurchased: '8',
        seatsUsed: '0',
        seatsAvailable: '8',
        seatPolicy: 'strict',
        autoAssignSeat: true,
        ownerUserId: '42',
        organizationBindingStatus: 'bound',
        createdAt: '2025-01-01 00:00:00+00',
        updatedAt: '2026-01-01 00:00:00+00',
      },
    })
    render(
      <GrantTeamSubscriptionDialog
        organizationId="1001"
        organizationName="Acme Trials"
        onClose={() => undefined}
      />,
    )

    expect(await screen.findByText('Extend seat subscription')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Expand seats' })).toBeNull()
  })

  it('blocks another grant while an existing subscription is pending activation', async () => {
    const capture: Capture = {}
    installDialogMock(capture, {
      currentSubscription: {
        subscriptionId: '9007199254740999',
        organizationId: '1001',
        planId: 'plan-team',
        planName: 'Team Plan',
        status: 'pending_activation',
        startsAt: '2025-01-01 00:00:00+00',
        expiresAt: '2099-01-01 00:00:00+00',
        seatsPurchased: '8',
        seatsUsed: '0',
        seatsAvailable: '8',
        seatPolicy: 'strict',
        autoAssignSeat: true,
        ownerUserId: '42',
        organizationBindingStatus: 'bound',
        createdAt: '2025-01-01 00:00:00+00',
        updatedAt: '2026-01-01 00:00:00+00',
      },
    })
    render(
      <GrantTeamSubscriptionDialog
        organizationId="1001"
        organizationName="Acme Trials"
        onClose={() => undefined}
      />,
    )

    expect(await screen.findByText('Subscription pending activation')).toBeTruthy()
    const open = await screen.findByRole('button', { name: 'Open 5 seats' })
    expect(open.disabled).toBe(true)
    expect(screen.queryByRole('button', { name: 'Expand seats' })).toBeNull()
  })

  it('opens a fresh term for an expired subscription instead of extending it', async () => {
    const capture: Capture = {}
    installDialogMock(capture, {
      currentSubscription: {
        subscriptionId: '9007199254740997',
        organizationId: '1001',
        planId: 'plan-team',
        planName: 'Team Plan',
        status: 'expired',
        startsAt: '2025-01-01 00:00:00+00',
        expiresAt: '2026-01-01 00:00:00+00',
        seatsPurchased: '8',
        seatsUsed: '0',
        seatsAvailable: '8',
        seatPolicy: 'strict',
        autoAssignSeat: true,
        ownerUserId: '42',
        organizationBindingStatus: 'bound',
        createdAt: '2025-01-01 00:00:00+00',
        updatedAt: '2026-01-01 00:00:00+00',
      },
    })
    render(
      <GrantTeamSubscriptionDialog
        organizationId="1001"
        organizationName="Acme Trials"
        onClose={() => undefined}
      />,
    )

    expect(await screen.findByText('Open seat subscription')).toBeTruthy()
    expect(screen.queryByText(/Current subscription/)).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Open 5 seats' }))
    await waitFor(() => {
      expect(screen.getByText('Seat subscription opened')).toBeTruthy()
    })
    expect(capture.grantBody).toMatchObject({
      organizationId: '1001',
      seats: '5',
      extendExisting: false,
    })
  })

  it('opens the dialog from the organization row action', async () => {
    installDialogMock({})
    const onOpen = vi.fn()
    render(
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild><button type="button">More actions</button></DropdownMenuTrigger>
        <DropdownMenuContent>
          <OrganizationSeatSubscriptionAction
            onOpen={onOpen}
          />
        </DropdownMenuContent>
      </DropdownMenu>,
    )

    fireEvent.keyDown(screen.getByRole('button', { name: 'More actions' }), { key: 'Enter' })
    const menu = await screen.findByRole('menu')
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Open / renew seat subscription' }))
    await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  })
})
