/**
 * DOM regression for the operator seat-expansion dialog.
 *
 * It renders the real dialog against a mocked membership backend, loads the
 * organization's running team subscription, submits an added seat count, and
 * asserts the payload keeps the added seats as an int64 decimal string with an
 * idempotency key and reports the expanded pool.
 *
 * @vitest-environment jsdom
 */

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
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
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}))
const { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } = await import('@sdkwork/ui-pc-react')

const { ExpandTeamSubscriptionSeatsDialog } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-memberships/src/components/ExpandTeamSubscriptionSeatsDialog.tsx'
)
const { OrganizationSeatExpansionAction } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-memberships/src/components/OrganizationSeatExpansionAction.tsx'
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
  expandBody?: Record<string, unknown>
}

interface MockOptions {
  currentSubscription?: Record<string, unknown> | null
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ code: 0, data, traceId: 'test-trace' }), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function activeSubscription(): Record<string, unknown> {
  return {
    subscriptionId: '9007199254740997',
    organizationId: '1001',
    planId: 'plan-team',
    planName: 'Team Plan',
    status: 'active',
    startsAt: '2026-01-01 00:00:00',
    expiresAt: '2099-01-01 00:00:00+00',
    seatsPurchased: '5',
    seatsUsed: '3',
    seatsAvailable: '2',
    seatPolicy: 'strict',
    autoAssignSeat: true,
    ownerUserId: '42',
    organizationBindingStatus: 'bound',
    createdAt: '2026-01-01 00:00:00',
    updatedAt: '2026-01-01 00:00:00',
  }
}

function installDialogMock(capture: Capture, options: MockOptions = {}): void {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const path = new URL(url, 'http://sdkwork.test').pathname
    if (path.includes('/auth/sessions') || path.includes('/app/v3/api/auth')) {
      return json({ accessToken: 'expand-dialog-access', authToken: 'expand-dialog-auth' })
    }
    if (path.endsWith('/memberships/team_subscriptions/expand_seats')) {
      capture.expandBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
      const current = options.currentSubscription ?? activeSubscription()
      return json(
        {
          item: {
            ...current,
            seatsPurchased: '8',
            seatsAvailable: '5',
          },
        },
        201,
      )
    }
    if (path.endsWith('/memberships/team_subscriptions')) {
      return json({
        items: options.currentSubscription === undefined
          ? [activeSubscription()]
          : options.currentSubscription
            ? [options.currentSubscription]
            : [],
        pageInfo: {
          mode: 'offset',
          page: 1,
          pageSize: 1,
          totalItems: '1',
          totalPages: 1,
          hasMore: false,
        },
      })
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

describe('operator seat expansion dialog', () => {
  beforeEach(() => {
    clearStoredAppSessionToken()
    storeAppSessionFromResult({
      code: 0,
      data: { accessToken: 'expand-dialog-access', authToken: 'expand-dialog-auth' },
    })
    resetCloudRouterSdkClients()
  })

  afterEach(() => {
    cleanup()
    clearStoredAppSessionToken()
    resetCloudRouterSdkClients()
    globalThis.fetch = originalFetch
  })

  it('loads the running subscription, submits added seats, and reports the expanded pool', async () => {
    const capture: Capture = {}
    installDialogMock(capture)
    render(
      <ExpandTeamSubscriptionSeatsDialog
        organizationId="1001"
        organizationName="Acme Trials"
        onClose={() => undefined}
      />,
    )

    expect(await screen.findByText('Acme Trials')).toBeTruthy()
    expect(screen.getByText(/5 seats purchased/)).toBeTruthy()

    fireEvent.change(screen.getByPlaceholderText('1'), { target: { value: '3' } })
    fireEvent.change(screen.getByPlaceholderText('Why are these seats being added?'), {
      target: { value: 'quota rescue' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Expand seats' }))

    await waitFor(() => {
      expect(screen.getByText('Acme Trials now has 8 licensed seats.')).toBeTruthy()
    })
    expect(capture.expandBody).toMatchObject({
      organizationId: '1001',
      seats: '3',
      reason: 'quota rescue',
    })
    expect(typeof capture.expandBody?.idempotencyKey).toBe('string')
    expect(String(capture.expandBody?.idempotencyKey ?? '').length).toBeGreaterThan(0)
  })

  it('rejects a non-positive seat count before dispatch', async () => {
    const capture: Capture = {}
    installDialogMock(capture)
    render(
      <ExpandTeamSubscriptionSeatsDialog
        organizationId="1001"
        organizationName="Acme Trials"
        onClose={() => undefined}
      />,
    )

    expect(await screen.findByText('Acme Trials')).toBeTruthy()
    fireEvent.change(screen.getByPlaceholderText('1'), { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: 'Expand seats' }))

    expect(await screen.findByText('Enter a whole number of seats between 1 and 10000.')).toBeTruthy()
    expect(capture.expandBody).toBeUndefined()
  })

  it('recognizes an offset-qualified backend expiry before allowing expansion', async () => {
    installDialogMock({}, {
      currentSubscription: {
        ...activeSubscription(),
        expiresAt: '2020-01-01 00:00:00+00',
      },
    })
    render(
      <ExpandTeamSubscriptionSeatsDialog
        organizationId="1001"
        organizationName="Acme Trials"
        onClose={() => undefined}
      />,
    )

    expect(
      await screen.findByText('Only an active, bound team subscription can be expanded. Open or renew it first.'),
    ).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Expand seats' }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })

  it('explains the missing subscription and prevents submission when the organization has none', async () => {
    installDialogMock({}, { currentSubscription: null })
    render(
      <ExpandTeamSubscriptionSeatsDialog
        organizationId="1001"
        organizationName="Acme Trials"
        onClose={() => undefined}
      />,
    )

    expect(
      await screen.findByText('This organization has no team subscription yet. Open one before expanding seats.'),
    ).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Expand seats' }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })

  it('opens the dialog from the organization row action', async () => {
    installDialogMock({})
    const onOpen = vi.fn()
    render(
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild><button type="button">More actions</button></DropdownMenuTrigger>
        <DropdownMenuContent>
          <OrganizationSeatExpansionAction onOpen={onOpen} />
        </DropdownMenuContent>
      </DropdownMenu>,
    )

    fireEvent.keyDown(screen.getByRole('button', { name: 'More actions' }), { key: 'Enter' })
    const menu = await screen.findByRole('menu')
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Expand seats' }))
    await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  })
})
