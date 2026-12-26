/**
 * DOM regression for the admin plans console.
 *
 * The catalog switches membership audiences through a tablist (personal,
 * enterprise, angel, private board) and keeps the classified plan table in the
 * active tab panel.
 *
 * @vitest-environment jsdom
 */

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('react-i18next', () => {
  const dictionary: Record<string, string> = {
    'admin.commerce.memberships.audience.all': 'All audiences',
    'admin.commerce.memberships.audience.personal': 'Personal',
    'admin.commerce.memberships.audience.team': 'Enterprise',
    'admin.commerce.memberships.audience.angel': 'Angel',
    'admin.commerce.memberships.audience.board': 'Private board membership',
    'admin.commerce.memberships.purchaseModel.subscription': 'Subscription',
    'admin.commerce.memberships.purchaseModel.oneTime': 'One-time',
    'admin.commerce.memberships.purchaseModel.mixed': 'Subscription + One-time',
    'admin.commerce.memberships.purchaseModel.unlisted': 'Not on sale',
    'admin.commerce.memberships.category.token': 'Token Plan',
    'admin.commerce.memberships.category.community': 'Community',
    'admin.commerce.memberships.category.investment': 'Investment',
    'admin.commerce.memberships.status.active': 'Active',
    'admin.commerce.memberships.status.disabled': 'Disabled',
    'admin.commerce.memberships.plans.visibility.edit': 'Edit plan · {{name}}',
    'admin.commerce.memberships.plans.form.giftQuota': 'Gift quota',
    'admin.commerce.memberships.plans.form.giftQuotaHint': '0 means no gift.',
    'admin.commerce.memberships.plans.form.qualifications': 'Qualifications',
    'admin.commerce.memberships.plans.form.addQualification': 'Add',
    'admin.commerce.memberships.plans.form.noQualifications': 'No qualifications',
    'admin.commerce.memberships.plans.form.removeQualification': 'Remove qualification',
    'admin.commerce.memberships.plans.form.qualificationsHint': 'Status or capability grants.',
    'admin.commerce.memberships.plans.form.qualificationCode': 'Qualification code',
    'admin.commerce.memberships.plans.form.qualificationName': 'Name',
    'admin.commerce.memberships.plans.form.qualificationType': 'Type',
    'admin.commerce.memberships.plans.form.qualificationType.investor': 'Investor',
    'admin.commerce.memberships.plans.form.qualificationType.enterprise': 'Enterprise',
    'admin.commerce.memberships.plans.form.qualificationType.membership': 'Membership',
    'admin.commerce.memberships.plans.form.qualificationType.service': 'Service',
    'admin.commerce.memberships.plans.form.qualificationStatus': 'Status',
  }
  return {
    useTranslation: () => ({
      t: (key: string, second?: unknown, third?: Record<string, unknown>) => {
        const options = (typeof second === 'object' ? second : third) as Record<string, unknown> | undefined
        const fallback = typeof options?.defaultValue === 'string' ? options.defaultValue : key
        const template = typeof second === 'string' ? second : (dictionary[key] ?? fallback)
        if (!options) {
          return template
        }
        return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(options[name] ?? ''))
      },
      i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
    }),
  }
})

const { MembershipPlansPage } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-memberships/src/pages/MembershipPlansPage.tsx'
)
const {
  clearStoredAppSessionToken,
  storeAppSessionFromResult,
} = await import('./packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts')
const { resetCloudRouterSdkClients } = await import(
  './packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts'
)

const originalFetch = globalThis.fetch

const planRows = [
  {
    id: 'plan-basic',
    code: 'basic',
    name: 'Basic',
    rank: '1',
    status: 'active',
    category: 'token',
    audience: 'personal',
    visibleOnStorefront: true,
    benefits: [],
    qualifications: [],
    giftQuota: '0',
    benefitCount: '2',
    packageCount: '3',
    billingCycles: ['month', 'year'],
    updatedAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 'plan-team-starter',
    code: 'team-starter',
    name: 'Team Starter',
    rank: '1',
    status: 'active',
    category: 'token',
    audience: 'team',
    visibleOnStorefront: true,
    benefits: [],
    qualifications: [],
    giftQuota: '0',
    benefitCount: '2',
    packageCount: '2',
    billingCycles: ['once'],
    updatedAt: '2026-11-02T00:00:00Z',
  },
  {
    id: 'plan-angel-observer',
    code: 'angel-observer',
    name: 'Angel Observer',
    rank: '10',
    status: 'active',
    category: 'investment',
    audience: 'angel',
    visibleOnStorefront: true,
    benefits: [],
    qualifications: [{
      code: 'angel_investor_qualification',
      name: 'Angel investor qualification',
      qualificationType: 'investor',
      status: 'active',
    }],
    giftQuota: '0',
    benefitCount: '0',
    packageCount: '2',
    billingCycles: ['once', 'year'],
    updatedAt: '2026-11-03T00:00:00Z',
  },
]

function installBackendMock(): void {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const path = new URL(url, 'http://sdkwork.test').pathname
    if (path.endsWith('/memberships/plans')) {
      return new Response(JSON.stringify({
        code: 0,
        data: {
          items: planRows,
          pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: '3', totalPages: 1, hasMore: false },
        },
        traceId: 'test-trace',
      }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    if (path.includes('/auth/sessions') || path.includes('/app/v3/api/auth')) {
      return new Response(JSON.stringify({
        code: 0,
        data: { accessToken: 'dom-test-access-token', authToken: 'dom-test-auth-token' },
      }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    return new Response(JSON.stringify({ code: 0, data: { items: [], pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: '0', totalPages: 0, hasMore: false } } }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }) as typeof fetch
}

describe('admin membership plans console', () => {
  beforeEach(() => {
    installBackendMock()
    clearStoredAppSessionToken()
    storeAppSessionFromResult({
      code: 0,
      data: { accessToken: 'dom-test-access-token', authToken: 'dom-test-auth-token' },
    })
    resetCloudRouterSdkClients()
  })

  afterEach(() => {
    cleanup()
    clearStoredAppSessionToken()
    resetCloudRouterSdkClients()
    globalThis.fetch = originalFetch
  })

  it('renders the membership audience tabs and the grouped plan tables', async () => {
    render(<MembershipPlansPage />)

    await waitFor(() => {
      expect(screen.getByText('Basic')).toBeTruthy()
    })

    expect(screen.getByRole('tab', { name: 'All audiences' }).getAttribute('aria-selected')).toBe('true')
    for (const label of ['Personal', 'Enterprise', 'Angel', 'Private board membership']) {
      expect(screen.getByRole('tab', { name: label }).getAttribute('aria-selected')).toBe('false')
    }
    expect(screen.getByRole('tabpanel')).toBeTruthy()

    // Three audience groups, each with its own table and rows.
    expect(screen.getAllByRole('table')).toHaveLength(3)
    expect(screen.getByText('Basic')).toBeTruthy()
    expect(screen.getByText('Team Starter')).toBeTruthy()
    expect(screen.getByText('Angel Observer')).toBeTruthy()
    expect(screen.getAllByText('Personal').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('Enterprise').length).toBeGreaterThanOrEqual(2)
  })

  it('switches audience tabs with a server slice request and supports arrow keys', async () => {
    const requestedUrls: string[] = []
    const mockFetch = globalThis.fetch
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      requestedUrls.push(url)
      return mockFetch(input as RequestInfo, init)
    }) as typeof fetch

    render(<MembershipPlansPage />)
    await waitFor(() => {
      expect(screen.getByText('Basic')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('tab', { name: 'Enterprise' }))

    await waitFor(() => {
      expect(requestedUrls.some((url) => url.includes('audience=team'))).toBe(true)
    })
    await waitFor(() => {
      expect(screen.queryByText('Basic')).toBeNull()
    })
    expect(screen.getByText('Team Starter')).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Enterprise' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: 'All audiences' }).getAttribute('aria-selected')).toBe('false')
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe('membership-audience-tab-team')

    const enterpriseTab = screen.getByRole('tab', { name: 'Enterprise' })
    enterpriseTab.focus()
    fireEvent.keyDown(enterpriseTab, { key: 'ArrowLeft' })
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Personal' }).getAttribute('aria-selected')).toBe('true')
    })
    await waitFor(() => {
      expect(requestedUrls.some((url) => url.includes('audience=personal'))).toBe(true)
    })
  })

  it('locks the audience control while the plan still has sellable packages', async () => {
    render(<MembershipPlansPage />)
    await waitFor(() => {
      expect(screen.getByText('Basic')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Edit plan · Basic' }))

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeTruthy()
    })
    const dialog = within(screen.getByRole('dialog'))
    const personalAudience = dialog.getByRole('button', { name: /Personal/ })
    expect(personalAudience).toHaveProperty('disabled', true)
    expect(dialog.getByText(/audience is locked/i)).toBeTruthy()
  })

  it('shows the angel qualification and gifted quota in the plan drawer', async () => {
    render(<MembershipPlansPage />)
    await waitFor(() => {
      expect(screen.getByText('Angel Observer')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Edit plan · Angel Observer' }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByText('Qualifications')).toBeTruthy()
    expect(dialog.getByDisplayValue('angel_investor_qualification')).toBeTruthy()
    expect(dialog.getByText('Gift quota')).toBeTruthy()
    expect(dialog.getByText(/0 means no gift/i)).toBeTruthy()
  })
})
