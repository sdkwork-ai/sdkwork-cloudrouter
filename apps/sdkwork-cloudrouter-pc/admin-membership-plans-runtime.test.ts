import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  clearStoredAppSessionToken,
  storeAppSessionFromResult,
} from './packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts';
import { resetCloudRouterSdkClients } from './packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts';
import {
  createMembershipAdminPlan,
  disableMembershipAdminPlan,
  fetchMembershipAdminProgram,
  fetchMembershipAdminPlans,
  fetchMembershipAdminPackages,
  updateMembershipAdminProgram,
  type MembershipsAdminPlanItem,
} from './packages/sdkwork-cloudrouter-pc-admin-memberships/src/membershipsService.ts';
import {
  classifyPurchaseModel,
  countPlansByQuadrant,
  filterPlans,
  groupPlansByAudience,
  MEMBERSHIP_PLAN_QUADRANTS,
  normalizeBillingCycles,
  planMatchesPurchaseModel,
  summarizePlans,
} from './packages/sdkwork-cloudrouter-pc-admin-memberships/src/planTaxonomy.ts';

const originalFetch = globalThis.fetch;
const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');

type CapturedRequest = {
  url: string;
  method: string;
  body: unknown;
};

async function withMembershipSdkResponder<T>(
  responder: (request: CapturedRequest) => unknown,
  run: (captured: CapturedRequest[]) => Promise<T>,
): Promise<T> {
  const captured: CapturedRequest[] = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    enumerable: true,
    value: { dispatchEvent: () => true },
  });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request: CapturedRequest = {
      url: typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url,
      method: init?.method ?? 'GET',
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    captured.push(request);
    return new Response(JSON.stringify({ code: 0, data: responder(request) }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  clearStoredAppSessionToken();
  storeAppSessionFromResult({
    code: 0,
    data: { accessToken: 'membership-taxonomy-access-token', authToken: 'membership-taxonomy-auth-token' },
  });
  resetCloudRouterSdkClients();
  try {
    return await run(captured);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
    globalThis.fetch = originalFetch;
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
    } else {
      delete (globalThis as { window?: Window }).window;
    }
  }
}

function readPortalFile(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

function planFixture(patch: Partial<MembershipsAdminPlanItem>): MembershipsAdminPlanItem {
  return {
    id: 'plan-1',
    category: 'token',
    audience: 'personal',
    planNo: 'basic',
    levelCode: 'basic',
    name: 'Basic',
    rank: 1,
    status: 'active',
    benefitCount: 0,
    benefits: [],
    qualifications: [],
    giftQuota: 0,
    packageCount: 0,
    billingCycles: [],
    updatedAt: '2026-11-01T00:00:00Z',
    ...patch,
  };
}

test('purchase model is derived from package coverage instead of being stored twice', () => {
  assert.equal(classifyPurchaseModel([]), 'unlisted');
  assert.equal(classifyPurchaseModel(['month']), 'subscription');
  assert.equal(classifyPurchaseModel(['month', 'quarter', 'year']), 'subscription');
  assert.equal(classifyPurchaseModel(['once']), 'one_time');
  assert.equal(classifyPurchaseModel(['day', 'week']), 'one_time');
  assert.equal(classifyPurchaseModel(['once', 'year']), 'mixed');
  // Unknown cycles must not silently downgrade a plan to a one-time product.
  assert.equal(classifyPurchaseModel(['fortnight']), 'subscription');
});

test('billing cycles are de-duplicated and ordered once -> day -> week -> month -> quarter -> year', () => {
  assert.deepEqual(
    normalizeBillingCycles(['year', 'MONTH', 'year', ' once ', '']),
    ['once', 'month', 'year'],
  );
});

test('purchase-model filter keeps mixed plans visible in both views', () => {
  const subscriptionOnly = planFixture({ billingCycles: ['month'] });
  const oneTimeOnly = planFixture({ id: 'plan-2', billingCycles: ['once'] });
  const mixed = planFixture({ id: 'plan-3', billingCycles: ['once', 'year'] });
  const unlisted = planFixture({ id: 'plan-4', billingCycles: [] });

  assert.equal(planMatchesPurchaseModel(subscriptionOnly, 'subscription'), true);
  assert.equal(planMatchesPurchaseModel(subscriptionOnly, 'one_time'), false);
  assert.equal(planMatchesPurchaseModel(oneTimeOnly, 'one_time'), true);
  assert.equal(planMatchesPurchaseModel(oneTimeOnly, 'subscription'), false);
  assert.equal(planMatchesPurchaseModel(mixed, 'subscription'), true);
  assert.equal(planMatchesPurchaseModel(mixed, 'one_time'), true);
  assert.equal(planMatchesPurchaseModel(unlisted, 'all'), true);
  assert.equal(planMatchesPurchaseModel(unlisted, 'subscription'), false);
});

test('audience and family filters compose with the purchase-model filter', () => {
  const plans = [
    planFixture({ id: 'p-basic-month', audience: 'personal', billingCycles: ['month'] }),
    planFixture({ id: 'p-basic-single', audience: 'personal', billingCycles: ['once'] }),
    planFixture({ id: 't-starter-month', audience: 'team', billingCycles: ['month'] }),
    planFixture({ id: 'c-basic-year', audience: 'personal', category: 'community', billingCycles: ['year'] }),
  ];

  assert.deepEqual(
    filterPlans(plans, { audience: 'all', purchaseModel: 'all' }).map((plan) => plan.id),
    ['p-basic-month', 'p-basic-single', 't-starter-month', 'c-basic-year'],
  );
  assert.deepEqual(
    filterPlans(plans, { audience: 'team', purchaseModel: 'subscription' }).map((plan) => plan.id),
    ['t-starter-month'],
  );
  assert.deepEqual(
    filterPlans(plans, { audience: 'personal', purchaseModel: 'all', category: 'community' }).map((plan) => plan.id),
    ['c-basic-year'],
  );
});

test('summary and audience grouping agree with the rows in view', () => {
  const plans = [
    planFixture({ id: 'p1', audience: 'personal', billingCycles: ['month'], rank: 2 }),
    planFixture({ id: 'p2', audience: 'personal', billingCycles: ['once'], rank: 1 }),
    planFixture({ id: 'p3', audience: 'team', billingCycles: ['once', 'year'], rank: 3 }),
    planFixture({ id: 'p4', audience: 'team', billingCycles: [], rank: 1 }),
  ];

  assert.deepEqual(summarizePlans(plans), {
    total: 4,
    personal: 2,
    team: 2,
    angel: 0,
    board: 0,
    subscription: 2,
    oneTime: 2,
    unlisted: 1,
  });

  const groups = groupPlansByAudience(plans);
  assert.deepEqual(groups.map((group) => group.audience), ['personal', 'team']);
  assert.deepEqual(groups[0]?.plans.map((plan) => plan.id), ['p2', 'p1']);
  assert.deepEqual(groups[1]?.plans.map((plan) => plan.id), ['p4', 'p3']);
});

test('the catalog quadrants cover every audience x purchase model exactly once', () => {
  const keys = MEMBERSHIP_PLAN_QUADRANTS.map(
    (quadrant) => `${quadrant.audience}:${quadrant.purchaseModel}`,
  );
  assert.deepEqual(keys, [
    'personal:subscription',
    'personal:one_time',
    'team:subscription',
    'team:one_time',
    'angel:subscription',
    'angel:one_time',
    'board:one_time',
  ]);
});

test('quadrant counts put a mixed plan in both purchase models and skip unlisted plans', () => {
  const counts = countPlansByQuadrant([
    planFixture({ id: 'p-sub', audience: 'personal', billingCycles: ['month'] }),
    planFixture({ id: 'p-once', audience: 'personal', billingCycles: ['once'] }),
    planFixture({ id: 'p-mixed', audience: 'personal', billingCycles: ['once', 'year'] }),
    planFixture({ id: 'p-unlisted', audience: 'personal', billingCycles: [] }),
    planFixture({ id: 't-mixed', audience: 'team', billingCycles: ['once', 'month'] }),
  ]);
  assert.deepEqual(counts, {
    'personal:subscription': 2,
    'personal:one_time': 2,
    'team:subscription': 1,
    'team:one_time': 1,
    'angel:subscription': 0,
    'angel:one_time': 0,
    'board:subscription': 0,
    'board:one_time': 0,
  });
});

test('angel plans are counted and grouped as their own audience', () => {
  const plans = [
    planFixture({ id: 'a-launch', audience: 'angel', category: 'investment', billingCycles: ['year'] }),
    planFixture({ id: 'a-once', audience: 'angel', category: 'investment', billingCycles: ['once'] }),
  ];
  assert.deepEqual(
    filterPlans(plans, { audience: 'angel', purchaseModel: 'all' }).map((plan) => plan.id),
    ['a-launch', 'a-once'],
  );
  assert.deepEqual(countPlansByQuadrant(plans), {
    'personal:subscription': 0,
    'personal:one_time': 0,
    'team:subscription': 0,
    'team:one_time': 0,
    'angel:subscription': 1,
    'angel:one_time': 1,
    'board:subscription': 0,
    'board:one_time': 0,
  });
  assert.deepEqual(summarizePlans(plans), {
    total: 2,
    personal: 0,
    team: 0,
    angel: 2,
    board: 0,
    subscription: 1,
    oneTime: 1,
    unlisted: 0,
  });
  assert.deepEqual(groupPlansByAudience(plans).map((group) => group.audience), ['angel']);
});

test('private board plans are grouped as their own audience', () => {
  const plans = [
    planFixture({ id: 'b-once', audience: 'board', category: 'community', billingCycles: ['once'] }),
  ];
  assert.deepEqual(
    groupPlansByAudience(plans).map((group) => group.audience),
    ['board'],
  );
  assert.equal(countPlansByQuadrant(plans)['board:one_time'], 1);
  assert.equal(summarizePlans(plans).board, 1);
});

test('plan list sends both classification filters through the generated membership SDK', async () => {
  await withMembershipSdkResponder(
    () => ({
      items: [{
        id: 'plan-team-starter',
        code: 'team-starter',
        name: 'Team Starter',
        rank: '1',
        status: 'active',
        category: 'token',
        audience: 'team',
        benefits: [],
        packageCount: '3',
        billingCycles: ['year', 'month'],
      }],
      pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: '1', totalPages: 1, hasMore: false },
    }),
    async (captured) => {
      const result = await fetchMembershipAdminPlans({
        page: 1,
        pageSize: 20,
        audience: 'team',
        purchaseModel: 'subscription',
      });

      assert.equal(captured.length, 1);
      const url = new URL(captured[0]!.url, 'http://sdkwork.test');
      assert.equal(url.pathname, '/backend/v3/api/memberships/plans');
      assert.equal(url.searchParams.get('audience'), 'team');
      // The purchase model is derived server-side from package coverage, so the
      // filter must be on the wire for pagination and totals to stay truthful.
      assert.equal(url.searchParams.get('purchase_model'), 'subscription');
      assert.equal(result.items[0]?.audience, 'team');
      assert.equal(result.items[0]?.packageCount, 3);
      // Canonical ordering is applied while normalizing.
      assert.deepEqual(result.items[0]?.billingCycles, ['month', 'year']);
    },
  );
});

test('package list requests the audience slice too', async () => {
  await withMembershipSdkResponder(
    () => ({
      items: [],
      pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: '0', totalPages: 0, hasMore: false },
    }),
    async (captured) => {
      await fetchMembershipAdminPackages({ page: 1, pageSize: 20, audience: 'team' });
      const url = new URL(captured[0]!.url, 'http://sdkwork.test');
      assert.equal(url.pathname, '/backend/v3/api/memberships/packages');
      assert.equal(url.searchParams.get('audience'), 'team');
    },
  );
});

test('membership program settings read and update through the generated membership SDK', async () => {
  await withMembershipSdkResponder(
    () => ({
      audience: 'angel',
      enabled: true,
      tiers: [
        { planId: 'plan-angel-observer', planCode: 'angel-standard', name: 'Angel Standard', rank: '10', maxMembers: '100', memberCount: '40' },
        { planId: 'plan-angel-lead', planCode: 'angel-gold', name: 'Angel Gold', rank: '11', maxMembers: '50', memberCount: '18' },
        { planId: 'plan-angel-partner', planCode: 'angel-diamond', name: 'Angel Diamond', rank: '12', maxMembers: '20', memberCount: '5' },
      ],
      contact: { wecomQrUrl: 'https://example.com/angel-qr.png', wecomId: 'sdkwork-angel' },
      updatedAt: '2026-12-08T00:00:00Z',
    }),
    async (captured) => {
      const loaded = await fetchMembershipAdminProgram('angel');
      assert.equal(loaded.enabled, true);
      assert.equal(loaded.audience, 'angel');
      assert.equal(loaded.contact.wecomId, 'sdkwork-angel');
      assert.deepEqual(
        loaded.tiers.map((tier) => [tier.planCode, tier.maxMembers, tier.memberCount]),
        [
          ['angel-standard', 100, 40],
          ['angel-gold', 50, 18],
          ['angel-diamond', 20, 5],
        ],
      );

      await updateMembershipAdminProgram('angel', {
        enabled: false,
        tiers: [
          { planId: 'plan-angel-observer', maxMembers: 100 },
          { planId: 'plan-angel-lead', maxMembers: 50 },
          { planId: 'plan-angel-partner', maxMembers: 20 },
        ],
        contact: { wecomId: 'sdkwork-angel' },
      });

      assert.equal(captured.length, 2);
      const readUrl = new URL(captured[0]!.url, 'http://sdkwork.test');
      assert.equal(readUrl.pathname, '/backend/v3/api/memberships/programs/angel');
      assert.equal(captured[0]!.method, 'GET');

      const updateUrl = new URL(captured[1]!.url, 'http://sdkwork.test');
      assert.equal(updateUrl.pathname, '/backend/v3/api/memberships/programs/angel');
      assert.equal(captured[1]!.method, 'PATCH');
      assert.deepEqual(captured[1]!.body, {
        enabled: false,
        tiers: [
          { planId: 'plan-angel-observer', maxMembers: '100' },
          { planId: 'plan-angel-lead', maxMembers: '50' },
          { planId: 'plan-angel-partner', maxMembers: '20' },
        ],
        contact: { wecomQrUrl: '', wecomId: 'sdkwork-angel', note: '' },
      });
    },
  );
});

test('private board program reads its own switch, cap, and enterprise WeChat contact', async () => {
  await withMembershipSdkResponder(
    () => ({
      audience: 'board',
      enabled: true,
      tiers: [
        { planId: 'plan-board', planCode: 'board-member', name: 'Private Board Member', rank: '20', maxMembers: '50', memberCount: '12' },
      ],
      contact: { wecomId: 'sdkwork-board' },
      updatedAt: '2026-12-09T00:00:00Z',
    }),
    async (captured) => {
      const loaded = await fetchMembershipAdminProgram('board');
      assert.equal(loaded.audience, 'board');
      assert.equal(loaded.tiers[0]?.maxMembers, 50);
      assert.equal(loaded.contact.wecomId, 'sdkwork-board');
      const readUrl = new URL(captured[0]!.url, 'http://sdkwork.test');
      assert.equal(readUrl.pathname, '/backend/v3/api/memberships/programs/board');
    },
  );
});

test('creating a plan always sends the audience classification', async () => {
  await withMembershipSdkResponder(
    () => ({
      id: 'plan-new',
      code: 'team-growth',
      name: 'Team Growth',
      rank: '2',
      status: 'active',
      category: 'token',
      audience: 'team',
      benefits: [],
      packageCount: '0',
      billingCycles: [],
    }),
    async (captured) => {
      await createMembershipAdminPlan({
        category: 'token',
        audience: 'team',
        code: 'team-growth',
        name: 'Team Growth',
        rank: 2,
        status: 'active',
        benefits: [],
      });

      assert.equal(captured.length, 1);
      assert.equal(captured[0]!.method, 'POST');
      assert.match(captured[0]!.url, /\/backend\/v3\/api\/memberships\/plans$/);
      assert.deepEqual(
        { ...(captured[0]!.body as Record<string, unknown>), benefits: [] },
        {
          category: 'token',
          audience: 'team',
          code: 'team-growth',
          name: 'Team Growth',
          rank: '2',
          status: 'active',
          benefits: [],
          qualifications: [],
          giftQuota: '0',
        },
      );
    },
  );
});

test('creating an angel plan sends its qualification and gifted quota', async () => {
  await withMembershipSdkResponder(
    () => ({
      id: 'plan-angel-launch',
      code: 'angel-launch',
      name: 'Angel Launch',
      rank: '10',
      status: 'active',
      category: 'investment',
      audience: 'angel',
      benefits: [],
      qualifications: [{
        code: 'angel_investor_qualification',
        name: 'Angel investor qualification',
        qualificationType: 'investor',
        status: 'active',
      }],
      giftQuota: '0',
      packageCount: '0',
      billingCycles: [],
    }),
    async (captured) => {
      await createMembershipAdminPlan({
        category: 'investment',
        audience: 'angel',
        code: 'angel-launch',
        name: 'Angel Launch',
        rank: 10,
        status: 'active',
        benefits: [],
        qualifications: [{
          code: 'angel_investor_qualification',
          name: 'Angel investor qualification',
          qualificationType: 'investor',
          status: 'active',
        }],
        giftQuota: 0,
      });

      assert.equal(captured.length, 1);
      assert.equal(captured[0]!.method, 'POST');
      const body = captured[0]!.body as Record<string, unknown>;
      assert.equal(body.category, 'investment');
      assert.equal(body.audience, 'angel');
      assert.equal(body.giftQuota, '0');
      assert.deepEqual(body.qualifications, [{
        code: 'angel_investor_qualification',
        name: 'Angel investor qualification',
        qualificationType: 'investor',
        status: 'active',
      }]);
    },
  );
});

test('stop-selling a plan uses the soft-delete management operation', async () => {
  await withMembershipSdkResponder(
    () => ({}),
    async (captured) => {
      await disableMembershipAdminPlan('plan-team-starter');
      assert.equal(captured.length, 1);
      assert.equal(captured[0]!.method, 'DELETE');
      assert.match(captured[0]!.url, /\/backend\/v3\/api\/memberships\/plans\/plan-team-starter$/);
    },
  );
});

test('the membership centre keeps one catalog per concept and retires the duplicate VIP price list', () => {
  const registrySource = readPortalFile(
    './packages/sdkwork-cloudrouter-pc-admin-shell/src/adminModuleRegistry.ts',
  );
  const membershipsSource = readPortalFile(
    './packages/sdkwork-cloudrouter-pc-admin-memberships/src/index.tsx',
  );

  // The catalog group lists exactly the three catalog concepts: plans, prices,
  // billing periods. `vipPackages` was a second identical price list and must
  // not come back as a menu entry.
  assert.doesNotMatch(registrySource, /\/admin\/memberships\/vipPackages/);
  assert.match(registrySource, /\/admin\/memberships\/plans/);
  assert.match(registrySource, /\/admin\/memberships\/packages/);
  assert.match(registrySource, /\/admin\/memberships\/packageGroups/);

  // The retired route still resolves, and resolves to the single price catalog.
  assert.match(membershipsSource, /'vipPackages'/);
  const vipBranch = membershipsSource.slice(
    membershipsSource.indexOf("activeSection === 'vipPackages'"),
    membershipsSource.indexOf("activeSection === 'packageGroups'"),
  );
  assert.match(vipBranch, /<MembershipPackagesPage \/>/);
  assert.doesNotMatch(membershipsSource, /MembershipVipPackagesPage/);
});

test('the plans page switches audiences through tabs and offers stop-selling', () => {
  const pageSource = readPortalFile(
    './packages/sdkwork-cloudrouter-pc-admin-memberships/src/pages/MembershipPlansPage.tsx',
  );
  const tabsSource = readPortalFile(
    './packages/sdkwork-cloudrouter-pc-admin-memberships/src/components/MembershipAudienceTabs.tsx',
  );
  const formSource = readPortalFile(
    './packages/sdkwork-cloudrouter-pc-admin-memberships/src/forms/MembershipPlanDrawerForm.tsx',
  );
  const serviceSource = readPortalFile(
    './packages/sdkwork-cloudrouter-pc-admin-memberships/src/membershipsService.ts',
  );

  assert.match(pageSource, /MembershipAudienceTabs/);
  assert.match(pageSource, /MembershipPurchaseModelBadge/);
  assert.match(pageSource, /disableMembershipAdminPlan/);
  assert.match(pageSource, /groupPlansByAudience/);
  // The audience tab is requested from the API as a server-side slice.
  assert.match(pageSource, /fetchMembershipAdminPlans\(\{ page, pageSize, audience \}\)/);

  assert.match(tabsSource, /role="tablist"/);
  assert.match(tabsSource, /role="tab"/);
  assert.match(tabsSource, /aria-selected=\{selected\}/);
  for (const audience of ['personal', 'team', 'angel', 'board']) {
    assert.match(tabsSource, new RegExp(`value: '${audience}'`));
  }

  assert.match(formSource, /audience/);
  assert.match(formSource, /MembershipAudienceBadge|membershipAudienceLabel/);
  assert.match(formSource, /coverageHint/);

  assert.doesNotMatch(serviceSource, /\baxios\b/);
  assert.doesNotMatch(serviceSource, /new XMLHttpRequest/);
  assert.doesNotMatch(serviceSource, /['"`]\/backend\/v3\/api/);
});
