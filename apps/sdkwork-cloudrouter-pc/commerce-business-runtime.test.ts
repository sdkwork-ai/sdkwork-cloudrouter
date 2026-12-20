import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";

import {
  clearStoredAppSessionToken,
  storeAppSessionFromResult,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts";
import { resetCloudRouterSdkClients } from "./packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts";
import { consoleTokenPlanTeamMessages } from "./packages/sdkwork-cloudrouter-pc-i18n/src/resources/console/token-plan-team.ts";
import { backendPromotionOffersList } from "./packages/sdkwork-cloudrouter-pc-admin-marketing/src/marketingService.ts";
import {
  fetchMembershipAdminPackageGroups,
  fetchMembershipAdminPackages,
  fetchMembershipAdminPlans,
} from "./packages/sdkwork-cloudrouter-pc-admin-memberships/src/membershipsService.ts";
import {
  filterTokenPlanTeamPackageGroups,
  filterTokenPlanTeamPackages,
} from "./src/token-plan/team/tokenPlanTeamCatalogFilter.ts";

const originalFetch = globalThis.fetch;
const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, "window");

type CapturedCommerceRequest = {
  url: string;
  method: string;
};

async function withCommerceSdkResponder<T>(
  responder: (request: CapturedCommerceRequest) => unknown,
  run: (captured: CapturedCommerceRequest[]) => Promise<T>,
): Promise<T> {
  const captured: CapturedCommerceRequest[] = [];
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    enumerable: true,
    value: { dispatchEvent: () => true },
  });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = {
      url: typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
      method: init?.method ?? "GET",
    };
    captured.push(request);
    return new Response(JSON.stringify({ code: "2000", data: responder(request) }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  clearStoredAppSessionToken();
  storeAppSessionFromResult({
    code: "2000",
    data: { accessToken: "commerce-test-access-token", authToken: "commerce-test-auth-token" },
  });
  resetCloudRouterSdkClients();

  try {
    return await run(captured);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
    globalThis.fetch = originalFetch;
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, "window", originalWindowDescriptor);
    } else {
      delete (globalThis as { window?: Window }).window;
    }
  }
}

function assertCanonicalPageQuery(
  request: CapturedCommerceRequest,
  expectedPath: string,
  page: string,
  pageSize: string,
): URLSearchParams {
  const url = new URL(request.url, "http://sdkwork.test");
  assert.equal(request.method, "GET");
  assert.equal(url.pathname, expectedPath);
  assert.equal(url.searchParams.get("page"), page);
  assert.equal(url.searchParams.get("page_size"), pageSize);
  for (const forbiddenName of ["pageSize", "limit", "page_no", "pageNo", "per_page", "size"]) {
    assert.equal(url.searchParams.has(forbiddenName), false, `${forbiddenName} must not be sent on the wire`);
  }
  return url.searchParams;
}

function readPortalFile(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

function portalFileExists(relativePath: string): boolean {
  return existsSync(new URL(relativePath, import.meta.url));
}

test("marketing service sends canonical pagination through the generated promotion SDK and preserves pageInfo", async () => {
  const serverPageInfo = {
    mode: "offset",
    page: 3,
    pageSize: 50,
    totalItems: "121",
    totalPages: 3,
    hasMore: false,
  };

  await withCommerceSdkResponder(
    () => ({ items: [{ id: "offer-1" }], pageInfo: serverPageInfo }),
    async (captured) => {
      const result = await backendPromotionOffersList({ page: 3, pageSize: 50, status: "active" });

      assert.equal(captured.length, 1);
      const query = assertCanonicalPageQuery(
        captured[0],
        "/backend/v3/api/promotions/offers",
        "3",
        "50",
      );
      assert.equal(query.get("status"), "active");
      assert.deepEqual(result.pageInfo, serverPageInfo);
      assert.deepEqual(result.items, [{ id: "offer-1" }]);
    },
  );
});

test("membership package services request one generated SDK page and preserve server pageInfo", async () => {
  const pageInfoByPath = new Map<string, Record<string, unknown>>();
  const responseByPath = new Map<string, unknown[]>([
    ["/backend/v3/api/memberships/package_groups", [{
      id: "group-1",
      code: "monthly",
      name: "Monthly",
      billingCycle: "month",
      durationDays: "30",
      sortWeight: "10",
      status: "active",
      packageCount: "4",
    }]],
    ["/backend/v3/api/memberships/packages", [{
      id: "package-1",
      code: "monthly-pro",
      packageGroupId: "group-1",
      planId: "plan-1",
      name: "Monthly Pro",
      priceAmount: "69.90",
      currencyCode: "CNY",
      durationDays: "30",
      externalId: "1001",
      status: "active",
    }]],
    ["/backend/v3/api/memberships/plans", [{
      id: "plan-1",
      code: "pro",
      name: "Pro",
      rank: "1",
      status: "active",
      benefits: [],
      updatedAt: "2026-07-31T00:00:00Z",
    }]],
  ]);

  await withCommerceSdkResponder(
    ({ url }) => {
      const path = new URL(url, "http://sdkwork.test").pathname;
      const pageInfo = {
        mode: "offset",
        page: 2,
        pageSize: 20,
        totalItems: path.endsWith("package_groups") ? "24" : "21",
        totalPages: 2,
        hasMore: false,
      };
      pageInfoByPath.set(path, pageInfo);
      return { items: responseByPath.get(path) ?? [], pageInfo };
    },
    async (captured) => {
      const [groups, packages, plans] = await Promise.all([
        fetchMembershipAdminPackageGroups({ page: 2, pageSize: 20, status: "active" }),
        fetchMembershipAdminPackages({
          page: 2,
          pageSize: 20,
          packageGroupId: "group-1",
          planId: "plan-1",
          status: "active",
        }),
        fetchMembershipAdminPlans({ page: 2, pageSize: 20, status: "active" }),
      ]);

      assert.equal(captured.length, 3);
      const requestsByPath = new Map(captured.map((request) => [
        new URL(request.url, "http://sdkwork.test").pathname,
        request,
      ]));
      const groupRequest = requestsByPath.get("/backend/v3/api/memberships/package_groups");
      const packageRequest = requestsByPath.get("/backend/v3/api/memberships/packages");
      const planRequest = requestsByPath.get("/backend/v3/api/memberships/plans");
      assert.ok(groupRequest);
      assert.ok(packageRequest);
      assert.ok(planRequest);
      const groupQuery = assertCanonicalPageQuery(
        groupRequest,
        "/backend/v3/api/memberships/package_groups",
        "2",
        "20",
      );
      const packageQuery = assertCanonicalPageQuery(
        packageRequest,
        "/backend/v3/api/memberships/packages",
        "2",
        "20",
      );
      const planQuery = assertCanonicalPageQuery(
        planRequest,
        "/backend/v3/api/memberships/plans",
        "2",
        "20",
      );
      assert.equal(groupQuery.get("status"), "active");
      assert.equal(packageQuery.get("package_group_id"), "group-1");
      assert.equal(packageQuery.get("plan_id"), "plan-1");
      assert.equal(packageQuery.get("status"), "active");
      assert.equal(planQuery.get("status"), "active");
      assert.deepEqual(groups.pageInfo, pageInfoByPath.get("/backend/v3/api/memberships/package_groups"));
      assert.deepEqual(packages.pageInfo, pageInfoByPath.get("/backend/v3/api/memberships/packages"));
      assert.deepEqual(plans.pageInfo, pageInfoByPath.get("/backend/v3/api/memberships/plans"));
      assert.equal(groups.items[0]?.packageCount, 4);
      assert.equal(packages.items[0]?.groupId, "group-1");
      assert.equal(plans.items[0]?.benefitCount, 0);
    },
  );
});

test("console business host mounts T1 domain wallet, membership, coupon, checkout, and payment routes", () => {
  const appSource = readPortalFile("./src/App.tsx");
  const mountSource = readPortalFile("./src/console-business/consoleBusinessHostMount.tsx");
  const navbarSource = readPortalFile("./src/console-business/consoleBusinessNavbar.tsx");
  const membershipPageSource = readPortalFile("./src/console-business/CloudRouterMembershipPage.tsx");
  const tokenPlanPageSource = readPortalFile("./src/token-plan/CloudRouterTokenPlanPage.tsx");
  const tokenPlanSurfaceSource = readPortalFile("./src/token-plan/CloudRouterTokenPlanSurface.tsx");
  const shellSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-shell/src/AppShellLayout.tsx");
  const publicMenuSource = readPortalFile("./packages/sdkwork-cloudroutes-pc-commons/src/homepage-menu.ts");
  const packageJson = JSON.parse(readPortalFile("./package.json")) as { dependencies: Record<string, string> };

  assert.match(appSource, /CloudRouterConsoleBusinessHostRoutes/);
  assert.match(appSource, /createCloudRouterConsoleBusinessAccountMenuSlot/);
  assert.match(appSource, /navbarAuthenticatedMenuSlot=\{navbarAuthenticatedMenuSlot\}/);
  assert.match(appSource, /CloudRouterTokenPlanPage/);
  assert.match(tokenPlanPageSource, /CloudRouterTokenPlanSurface/);
  assert.match(tokenPlanSurfaceSource, /@sdkwork\/membership-pc-subscription\/catalog/);
  assert.match(tokenPlanSurfaceSource, /SdkworkSubscriptionCatalogPage/);
  assert.match(tokenPlanSurfaceSource, /sdkworkSubscriptionCatalogHostComponents/);
  assert.match(tokenPlanSurfaceSource, /\.\.\.sdkworkSubscriptionCatalogHostComponents/);
  assert.match(tokenPlanSurfaceSource, /CloudRouterTokenPlanCheckoutModal/);
  assert.match(tokenPlanSurfaceSource, /checkoutModal:\s*CloudRouterTokenPlanCheckoutModal/);
  assert.match(tokenPlanSurfaceSource, /checkoutPort=\{getCloudRouterMembershipCheckoutService\(\)\}/);
  assert.match(tokenPlanSurfaceSource, /useTokenPlanMemberSummary/);
  assert.match(tokenPlanSurfaceSource, /export function CloudRouterTokenPlanSurface/);
  assert.match(tokenPlanSurfaceSource, /data-token-plan-surface/);
  assert.match(membershipPageSource, /CloudRouterTokenPlanSurface/);
  assert.match(membershipPageSource, /data-membership-token-plan/);
  assert.match(membershipPageSource, /data-membership-monochrome-overview/);
  assert.doesNotMatch(membershipPageSource, /createSdkworkMembership(?:Backdrop|Glass|Hero|Panel|Tone)Style/);
  assert.doesNotMatch(membershipPageSource, /Membership(?:Benefits|Levels|Plans)Section/);
  // The Token Plan route and the Playground rail's membership (`Go Pro`) exit
  // both resolve through the one shell constant, so the path cannot be declared
  // twice.
  assert.match(shellSource, /path=\{TOKEN_PLAN_PATH\}/);
  assert.match(shellSource, /TOKEN_PLAN_PATH/);
  assert.match(publicMenuSource, /\/token-plan/);
  assert.match(publicMenuSource, /nav\.tokenPlan/);
  // The Token Bank balance is an account fact, so it renders inside the
  // account dropdown instead of a standalone navbar chip that competed with
  // the notification bell, language switcher, and theme toggle.
  assert.match(navbarSource, /CloudRouterNavbarWalletEntry/);
  assert.match(navbarSource, /createCloudRouterConsoleBusinessAccountMenuSlot/);
  assert.match(navbarSource, /navbarAuthenticatedActionsStart/);
  assert.doesNotMatch(appSource, /navbarAuthenticatedActionsStart=/);
  assert.doesNotMatch(navbarSource, /console\.navbar\.coupons/);
  assert.doesNotMatch(navbarSource, /TicketPercent/);
  assert.doesNotMatch(navbarSource, /CloudRouterNavbarTokenPlanEntry/);
  assert.doesNotMatch(navbarSource, /SdkworkTokenPlanHeaderEntry/);
  assert.match(readPortalFile("./src/console-business/CloudRouterWalletPage.tsx"), /@sdkwork\/account-pc-wallet/);
  assert.match(membershipPageSource, /@sdkwork\/membership-pc-membership/);
  assert.match(mountSource, /@sdkwork\/promotion-pc-coupon/);
  assert.match(mountSource, /@sdkwork\/payment-pc-payment/);
  assert.doesNotMatch(appSource, /from '@sdkwork\/commerce-pc-host'/);
  assert.doesNotMatch(appSource, /CloudRouterConsoleCommerceHostRoutes/);
  assert.equal(packageJson.dependencies["@sdkwork/account-pc-wallet"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/payment-pc-payment"], "workspace:*");
});

test("console coupons route is reachable from sidebar navigation", () => {
  const consoleLayoutSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-console-shell/src/ConsoleLayout.tsx");

  assert.match(consoleLayoutSource, /path:\s*'\/console\/coupons'/);
  assert.match(consoleLayoutSource, /console\.menu\.coupons/);
  assert.doesNotMatch(consoleLayoutSource, /path:\s*'\/console\/checkout'/);
  assert.doesNotMatch(consoleLayoutSource, /path:\s*'\/console\/payment'/);
});

test("token plan purchases use order-owned checkout services and dialogs", () => {
  const modalSource = readPortalFile("./src/token-plan/CloudRouterTokenPlanCommerceModal.tsx");
  const providerSource = readPortalFile(
    "./packages/sdkwork-cloudroutes-pc-commons/src/domain-service-providers.ts",
  );
  const i18nResourcesSource = readPortalFile(
    "./packages/sdkwork-cloudrouter-pc-i18n/src/resources/index.ts",
  );
  const summarySource = readPortalFile("./src/token-plan/tokenPlanMemberSummary.ts");
  const packageJson = JSON.parse(readPortalFile("./package.json")) as {
    dependencies: Record<string, string>;
  };

  assert.equal(packageJson.dependencies["@sdkwork/order-pc-recharge"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/order-pc-checkout"], "workspace:*");
  assert.match(modalSource, /@sdkwork\/order-pc-checkout/);
  assert.match(modalSource, /SdkworkOrderCheckoutDialog/);
  assert.match(modalSource, /SDKWORK_SUBSCRIPTION_I18N_KEYS/);
  assert.match(modalSource, /SDKWORK_SUBSCRIPTION_I18N_KEYS\.checkout\.selectedPlan/);
  assert.match(modalSource, /SDKWORK_SUBSCRIPTION_I18N_KEYS\.checkout\.paymentUnavailableDescription/);
  assert.match(modalSource, /SDKWORK_SUBSCRIPTION_I18N_KEYS\.checkout\.title, "购买套餐"/);
  assert.match(modalSource, /SDKWORK_SUBSCRIPTION_I18N_KEYS\.checkout\.expiresIn/);
  assert.doesNotMatch(modalSource, /membership_checkout\./);
  assert.match(i18nResourcesSource, /sdkworkSubscriptionCheckoutI18nBundle/);
  assert.match(modalSource, /@sdkwork\/order-pc-recharge/);
  assert.match(modalSource, /SdkworkPointsRechargeDialog/);
  assert.match(modalSource, /getCloudRouterTokenBankRechargeService/);
  assert.match(modalSource, /service=\{getCloudRouterTokenBankRechargeService\(\)\}/);
  assert.doesNotMatch(modalSource, /getCloudRouterPointsRechargeService/);
  assert.match(modalSource, /SdkworkCouponRedemptionDialog/);
  assert.match(modalSource, /service=\{getCloudRouterCouponRechargeService\(\)\}/);
  assert.doesNotMatch(modalSource, /getCloudRouterCouponRechargeService\(\)\.redeem/);
  assert.match(modalSource, /coupon_recharge\.code_label/);
  assert.match(modalSource, /Token Bank/);
  assert.doesNotMatch(modalSource, /createTokenPlanCommerceModal\("redeem"\)/);
  assert.doesNotMatch(modalSource, /createTokenPlanCommerceModal\("points-purchase"\)/);
  assert.doesNotMatch(modalSource, /登录后将跳转到控制台钱包完成操作/);
  assert.match(providerSource, /recharges:\s*orderClient\.recharges/);
  assert.match(
    providerSource,
    /const orderAppService = createSdkworkOrderAppService\(\{\s*appClient:\s*orderClient,\s*\}\);/,
  );
  assert.doesNotMatch(providerSource, /function buildOrderCommercePort/);
  assert.match(providerSource, /configureSdkworkOrderAppServiceProvider\(\(\) => orderAppService\)/);
  assert.match(providerSource, /createSdkworkMembershipCheckoutService/);
  assert.match(providerSource, /createSdkworkCouponRechargeService/);
  assert.match(providerSource, /getCloudRouterCouponRechargeService/);
  assert.match(providerSource, /getCloudRouterMembershipCheckoutService/);
  assert.doesNotMatch(providerSource, /configureSdkworkMembershipOrderAppServiceProvider/);
  assert.doesNotMatch(providerSource, /MembershipOrderAppTransportClient/);
  assert.match(providerSource, /appService: orderAppService/);
  assert.doesNotMatch(providerSource, /bootstrapMembershipOrderAppService/);
  assert.match(summarySource, /pointBalance:\s*walletState\.overview\.account\.tokenBankAvailable/);
});

test("Compute Credits balances and activity use the Token Bank account", () => {
  const providerSource = readPortalFile(
    "./packages/sdkwork-cloudroutes-pc-commons/src/domain-service-providers.ts",
  );
  const dashboardSource = readPortalFile(
    "./packages/sdkwork-cloudrouter-pc-console-dashboard/src/dashboardService.ts",
  );
  const dashboardViewSource = readPortalFile(
    "./packages/sdkwork-cloudrouter-pc-console-dashboard/src/DashboardView.tsx",
  );
  const tokenBankSources = [
    readPortalFile("./src/console-business/CloudRouterNavbarWalletEntry.tsx"),
    readPortalFile("./src/console-business/CloudRouterNavbarWalletQuickPanel.tsx"),
    readPortalFile("./src/console-business/CloudRouterTokenBankBalancePanel.tsx"),
    readPortalFile("./src/console-business/CloudRouterTokenBankTransactionList.tsx"),
    readPortalFile("./src/console-business/ConsoleAccountView.tsx"),
    readPortalFile("./src/token-plan/tokenPlanMemberSummary.ts"),
  ];

  assert.match(providerSource, /getCloudRouterAccountAppService/);
  assert.match(providerSource, /return getSdkworkAccountService\(\)/);
  assert.match(providerSource, /billing:\s*accountClient\.billing/);
  assert.match(providerSource, /tokenBank:\s*accountClient\.tokenBank/);
  assert.match(dashboardSource, /getCloudRouterAccountAppService\(\)\.tokenBank\.account\.retrieve\(\)/);
  assert.match(dashboardSource, /tokenBankAvailable\s*=\s*readTokenBankAvailableAmount\(tokenBankResult\.value\)/);
  // The Token Bank wire field `availableAmount` carries integer micro-points;
  // the dashboard must convert it with the shared helper, otherwise it renders
  // the raw micro value and inflates the balance by 1e6 relative to the navbar.
  assert.match(
    dashboardSource,
    /toSdkworkAccountPointsFromMicro\(value\.availableAmount\)/,
  );
  assert.doesNotMatch(
    dashboardSource,
    /readRequiredNonNegativeNumber\(\s*value,\s*'availableAmount'/,
  );
  assert.match(dashboardSource, /Promise\.allSettled/);
  assert.doesNotMatch(dashboardSource, /DASHBOARD_(?:DATA_UNAVAILABLE|PARTIAL_DATA)_WARNING/);
  assert.doesNotMatch(dashboardSource, /warnings\.push/);
  assert.doesNotMatch(dashboardSource, /\['availableCredits', 'balance', 'credits'\]/);
  assert.match(dashboardViewSource, /snapshot\.summary\.tokenBankAvailable/);
  assert.doesNotMatch(dashboardViewSource, /snapshot\.summary\.availableCredits/);
  assert.doesNotMatch(dashboardViewSource, /showFull(?:Loading|Error)/);

  const combinedSource = tokenBankSources.join("\n");
  assert.match(combinedSource, /tokenBankAvailable/);
  assert.match(combinedSource, /tokenBankDelta/);
  assert.doesNotMatch(combinedSource, /account\.availablePoints/);
  assert.doesNotMatch(combinedSource, /\.pointsDelta/);
  assert.doesNotMatch(combinedSource, /formatPoints\s*\(/);
  assert.doesNotMatch(combinedSource, /formatWalletDelta\s*\(/);
});

test("the wallet recharge sells the asset each surface displays", () => {
  const walletSource = readPortalFile("./src/console-business/CloudRouterWalletPage.tsx");
  // The Token Bank (Compute Credits) tab is the destination behind the
  // "Buy Compute Credits" panel action, so it must read and credit Token Bank.
  assert.match(walletSource, /activeTab === 'tokenBank'/);
  assert.match(walletSource, /onOpenRecharge=\{\(\) => setActiveTab\('tokenBank'\)\}/);
  assert.match(walletSource, /currentPoints=\{state\.overview\.account\.tokenBankAvailable\}/);
  assert.match(walletSource, /service=\{tokenBankRechargeService\}/);
  assert.match(walletSource, /getCloudRouterTokenBankRechargeService/);
  assert.match(walletSource, /token_bank_recharge\.my_points/);
  // The membership-points purchase stays available on its own explicit tab and
  // keeps reading the points account.
  assert.match(walletSource, /activeTab === 'points'/);
  assert.match(walletSource, /currentPoints=\{state\.overview\.account\.availablePoints\}/);
  assert.match(walletSource, /points_recharge\.my_points/);
  // No recharge branch may fall back to the retired single "recharge" tab.
  assert.doesNotMatch(walletSource, /activeTab === 'recharge'/);
  assert.doesNotMatch(walletSource, /setActiveTab\('recharge'\)/);
});

test("a completed Compute Credits purchase refreshes the Token Bank balance", () => {
  const walletSource = readPortalFile("./src/console-business/CloudRouterWalletPage.tsx");
  const tokenPlanSource = readPortalFile("./src/token-plan/CloudRouterTokenPlanCommerceModal.tsx");
  // Both Token Bank purchase surfaces must re-read the wallet after payment,
  // otherwise the buyer keeps seeing the pre-payment balance.
  for (const source of [walletSource, tokenPlanSource]) {
    assert.match(source, /onCompleted=\{async \(\) => \{/);
    assert.match(source, /walletController\.refresh\(\)|controller\.refresh\(\)/);
  }
  assert.match(tokenPlanSource, /useSdkworkWalletController\(\)/);
});

test("Token Bank uses Compute Credits and the points account uses Membership Points", () => {
  const resourcesRoot = new URL(
    "./packages/sdkwork-cloudrouter-pc-i18n/src/resources/",
    import.meta.url,
  );
  const resourcePaths = readdirSync(resourcesRoot, { recursive: true, encoding: "utf8" })
    .filter((path) => path.endsWith(".ts"));

  for (const relativePath of resourcePaths) {
    const source = readFileSync(
      new URL(relativePath.replaceAll("\\", "/"), resourcesRoot),
      "utf8",
    );
    // 会员积分 belongs to the points account; the bare retired term must not
    // reappear as a synonym for Token Bank Compute Credits.
    const displaySource = source.replaceAll("会员积分", "");
    assert.doesNotMatch(
      displaySource,
      /积分/,
      `${relativePath} must use 会员积分 for the points account or 算力额度 for Token Bank, not the bare retired term`,
    );

    for (const line of source.split(/\r?\n/)) {
      const match = line.match(/^\s*"[^"]+":\s*"((?:[^"\\]|\\.)*)",?\s*$/);
      if (!match) {
        continue;
      }
      const displayValue = match[1]
        .replaceAll("Compute Credits", "")
        // Membership Points is the points account's explicit unit; every other
        // point/credit spelling stays ambiguous and is rejected.
        .replaceAll(/membership points?/gi, "")
        .replaceAll(/\{\{[^}]+\}\}/g, "")
        .replaceAll(/credit card/gi, "")
        .replaceAll("Unified Social Credit Code", "")
        .replaceAll("Credit Limit", "")
        .replaceAll(/data points/gi, "")
        .replaceAll(/entry points/gi, "");
      assert.doesNotMatch(
        displayValue,
        /\b(?:point|points|credit|credits)\b/i,
        `${relativePath} contains an ambiguous English display term: ${match[1]}`,
      );
    }
  }

  const adminAnalyticsSource = readPortalFile(
    "./packages/sdkwork-cloudrouter-pc-admin-analytics/src/index.tsx",
  );
  assert.doesNotMatch(adminAnalyticsSource, /t\([^\n]+,\s*['"]Points?['"]\)/);
});

test("Playground delegates Token Plan UI to Agents and injects only host services", () => {
  const playgroundSource = readPortalFile(
    "./packages/sdkwork-cloudrouter-pc-playground/src/pages/Playground.tsx",
  );

  // 主机消费的是 agents 属主对外声明的 Playground 入口。`@sdkwork/agents-pc-playground`
  // 内部再 re-export `@sdkwork/agents-pc/workbench`（见该包 src/index.ts 的头注释：
  // 「Hosts embed AgentsPlayground ... new capabilities land in the workbench system and
  // surface through this package」）——所以主机直连 workbench 才是越界：owner 换 workbench
  // 实现时，直连的主机会被一起打断。
  assert.match(playgroundSource, /@sdkwork\/agents-pc-playground/);
  assert.doesNotMatch(playgroundSource, /@sdkwork\/agents-pc\/workbench/);
  assert.match(playgroundSource, /tokenPlan:\s*\{/);
  assert.match(playgroundSource, /checkoutService:\s*getCloudRouterMembershipCheckoutService\(\)/);
  assert.match(playgroundSource, /couponRechargeService:\s*getCloudRouterCouponRechargeService\(\)/);
  assert.match(playgroundSource, /pointsRechargeService:\s*getCloudRouterTokenBankRechargeService\(\)/);
  assert.doesNotMatch(playgroundSource, /SdkworkSubscriptionCatalogPage/);
  assert.doesNotMatch(playgroundSource, /\bfetch\s*\(|axios|Authorization|Access-Token/);
});

test("console checkout and payment routes stay hidden from sidebar navigation", () => {
  const consoleLayoutSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-console-shell/src/ConsoleLayout.tsx");

  assert.doesNotMatch(consoleLayoutSource, /path:\s*'\/console\/checkout'/);
  assert.doesNotMatch(consoleLayoutSource, /path:\s*'\/console\/payment'/);
});

test("console account and settlements views compose T1 domain packages", () => {
  const accountSource = readPortalFile("./src/console-business/ConsoleAccountView.tsx");
  const settlementsSource = readPortalFile("./src/console-business/ConsoleSettlementsView.tsx");

  assert.match(accountSource, /@sdkwork\/account-pc-wallet/);
  assert.match(settlementsSource, /@sdkwork\/order-pc-order/);
});

test("T1 wallet package owns recharge checkout navigation", () => {
  const walletPagePath = "../../../sdkwork-account/apps/sdkwork-account-pc/packages/sdkwork-account-pc-wallet/src/pages/WalletPage.tsx";
  if (!portalFileExists(walletPagePath)) {
    return;
  }
  const walletSource = readPortalFile(walletPagePath);
  assert.match(walletSource, /navigateWalletRechargeCheckout|checkoutBasePath/);
});

test("console wallet embeds the order-owned recharge flows", () => {
  const walletSource = readPortalFile("./src/console-business/CloudRouterWalletPage.tsx");
  const ownershipSource = readPortalFile("./src/console-business/consoleBusinessDomains.ts");

  assert.match(walletSource, /SdkworkPointsRechargeInline/);
  assert.match(walletSource, /@sdkwork\/order-pc-recharge/);
  // Both asset purchases are order-owned: Compute Credits (Token Bank) and
  // membership points each go through their own order recharge service.
  assert.match(walletSource, /getCloudRouterTokenBankRechargeService/);
  assert.match(walletSource, /service=\{tokenBankRechargeService\}/);
  assert.match(walletSource, /getCloudRouterPointsRechargeService/);
  assert.match(walletSource, /service=\{pointsRechargeService\}/);
  assert.doesNotMatch(walletSource, /controller\.rechargePoints/);
  assert.doesNotMatch(walletSource, /function RechargePanel/);
  assert.match(ownershipSource, /rechargePackageName:\s*'@sdkwork\/order-pc-recharge'/);
});

test("recharge hosts provide server-expiration checkout copy", () => {
  const tokenPlanSource = readPortalFile("./src/token-plan/CloudRouterTokenPlanCommerceModal.tsx");
  const walletSource = readPortalFile("./src/console-business/CloudRouterWalletPage.tsx");
  const rechargeCatalogSource = readPortalFile(
    "./packages/sdkwork-cloudrouter-pc-i18n/src/resources/console/recharge.ts",
  );

  // Every Compute Credits purchase (token plan and console wallet) is a Token
  // Bank recharge; the wallet's membership-points tab keeps its own copy family.
  // Each surface must use the matching family so a Token Bank order is never
  // described as points and vice versa.
  for (const copyKey of ["expires_in", "expired_description", "retry_payment"]) {
    assert.match(tokenPlanSource, new RegExp(`token_bank_recharge\\.${copyKey}`));
    assert.match(walletSource, new RegExp(`token_bank_recharge\\.${copyKey}`));
    assert.match(walletSource, new RegExp(`points_recharge\\.${copyKey}`));
    assert.match(rechargeCatalogSource, new RegExp(`"points_recharge\\.${copyKey}"`));
    assert.match(rechargeCatalogSource, new RegExp(`"token_bank_recharge\\.${copyKey}"`));
  }
});

test("token plan and console wallet delegate coupon redemption to the order-owned flow", () => {
  const tokenPlanSource = readPortalFile("./src/token-plan/CloudRouterTokenPlanCommerceModal.tsx");
  const walletSource = readPortalFile("./src/console-business/CloudRouterWalletPage.tsx");

  assert.match(tokenPlanSource, /SdkworkCouponRedemptionDialog/);
  assert.match(walletSource, /SdkworkCouponRedemptionInline/);
  assert.match(walletSource, /service=\{couponRedemptionService\}/);
  assert.match(walletSource, /result\.benefitKind === 'subscription'/);
  assert.match(walletSource, /membershipController\.refresh\(\)/);
  assert.match(walletSource, /controller\.refresh\(\)/);
  assert.doesNotMatch(walletSource, /getSdkworkPromotionService/);
  assert.doesNotMatch(walletSource, /promotions\.codes\.redemptions\.create/);
  assert.doesNotMatch(walletSource, /function RedeemPanel/);
});

test("console wallet derives authentication from the shared IAM session", () => {
  const walletSource = readPortalFile("./src/console-business/CloudRouterWalletPage.tsx");
  const withdrawSource = readPortalFile("./src/console-business/CloudRouterWithdrawDialog.tsx");
  const quickPanelSource = readPortalFile("./src/console-business/CloudRouterNavbarWalletQuickPanel.tsx");
  const sessionHookSource = readPortalFile("./src/auth/usePortalIamSession.ts");
  const guardSource = readPortalFile("./src/auth/protectedPortalRoutes.ts");
  const tokenPlanSummarySource = readPortalFile("./src/token-plan/tokenPlanMemberSummary.ts");
  const accountSource = readPortalFile("./src/console-business/ConsoleAccountView.tsx");
  const walletEntrySource = readPortalFile("./src/console-business/CloudRouterNavbarWalletEntry.tsx");

  assert.match(sessionHookSource, /hasPortalIamSession/);
  assert.match(sessionHookSource, /subscribePortalSessionChange/);
  assert.match(sessionHookSource, /useSyncExternalStore/);
  assert.match(walletSource, /usePortalIamSession/);
  assert.match(withdrawSource, /usePortalIamSession/);
  assert.match(quickPanelSource, /usePortalIamSession/);
  assert.match(guardSource, /usePortalIamSession/);
  assert.match(tokenPlanSummarySource, /usePortalIamSession/);
  assert.match(accountSource, /usePortalIamSession/);
  assert.doesNotMatch(walletSource, /const isAuthenticated = state\.overview\.isAuthenticated/);
  assert.doesNotMatch(walletSource, /effectivePoints <= 0 \|\| !state\.overview\.isAuthenticated/);
  assert.doesNotMatch(withdrawSource, /state\.overview\.isAuthenticated/);
  assert.doesNotMatch(quickPanelSource, /overview\.isAuthenticated/);
  assert.doesNotMatch(guardSource, /hasPortalIamSession\(\)/);
  assert.doesNotMatch(tokenPlanSummarySource, /hasPortalIamSession\(\)/);
  assert.doesNotMatch(accountSource, /SdkworkWalletRechargeDialog|SdkworkWalletWithdrawDialog/);
  assert.doesNotMatch(walletEntrySource, /SdkworkWalletHeaderEntry/);
  assert.match(accountSource, /overview=\{\{ \.\.\.state\.overview, isAuthenticated \}\}/);
  // The navbar balance renders in the account dropdown next to the identity,
  // so it is already session-gated by `PortalAccountMenu` and no longer needs
  // its own IAM-session probe.
  assert.doesNotMatch(walletEntrySource, /usePortalIamSession/);
  assert.match(walletEntrySource, /onNavigate\(walletPath\)/);
});

test("console commerce pages guard bootstrap against failure loops", () => {
  const guardedSources = [
    ["../../../sdkwork-account/apps/sdkwork-account-pc/packages/sdkwork-account-pc-wallet/src/pages/WalletPage.tsx", "wallet page"],
    ["../../../sdkwork-membership/apps/sdkwork-membership-pc/packages/sdkwork-membership-pc-membership/src/pages/MembershipPage.tsx", "membership page"],
    ["../../../sdkwork-order/apps/sdkwork-order-pc/packages/sdkwork-order-pc-order/src/pages/OrderPage.tsx", "order page"],
    ["../../../sdkwork-promotion/apps/sdkwork-promotion-pc/packages/sdkwork-promotion-pc-coupon/src/pages/CouponPage.tsx", "coupon page"],
    ["../../../sdkwork-payment/apps/sdkwork-payment-pc/packages/sdkwork-payment-pc-payment/src/pages/PaymentPage.tsx", "payment page"],
    ["./src/console-business/ConsoleAccountView.tsx", "console account view"],
  ] as const;

  for (const [relativePath, label] of guardedSources) {
    if (!portalFileExists(relativePath)) {
      continue;
    }

    const source = readPortalFile(relativePath);
    assert.match(source, /!state\.lastError/, `${label} must stop retrying bootstrap after failure`);
    assert.match(source, /bootstrap\(\)\.catch/, `${label} must swallow bootstrap rejection to avoid effect noise`);
  }
});

test("membership page renders all sections with sticky anchor navigation", () => {
  const membershipPagePath = "../../../sdkwork-membership/apps/sdkwork-membership-pc/packages/sdkwork-membership-pc-membership/src/pages/MembershipPage.tsx";
  if (!portalFileExists(membershipPagePath)) {
    return;
  }

  const source = readPortalFile(membershipPagePath);
  assert.match(source, /scrollToMembershipSection/);
  assert.match(source, /membership-section-plans/);
  assert.match(source, /membership-section-benefits/);
  assert.match(source, /membership-section-levels/);
});

test("console payment host avoids duplicate bootstrap and waits for controller readiness", () => {
  const mountSource = readPortalFile("./src/console-business/consoleBusinessHostMount.tsx");

  assert.match(mountSource, /useSdkworkPaymentControllerState/);
  assert.match(mountSource, /state\.isBootstrapped/);
  assert.doesNotMatch(mountSource, /controller\.bootstrap\(\)\.then/);
});

test("console coupons page passes resolved locale", () => {
  const mountSource = readPortalFile("./src/console-business/consoleBusinessHostMount.tsx");
  const localeSource = readPortalFile("./src/console-business/consoleCommerceLocale.ts");
  const styleSource = readPortalFile("./src/index.css");

  assert.match(mountSource, /resolveConsoleCouponLocale/);
  assert.match(mountSource, /createSdkworkCouponController/);
  assert.match(mountSource, /getCloudRouterCouponRechargeService/);
  assert.match(mountSource, /<SdkworkCouponPage controller=\{controller\} locale=\{locale\} \/>/);
  assert.doesNotMatch(mountSource, /promotions\.codes\.redemptions/);
  assert.match(mountSource, /<ConsoleBusinessPageFrame surface="coupons">/);
  assert.match(localeSource, /normalizeSdkworkCouponLocale/);
  assert.match(
    styleSource,
    /data-console-business-page='coupons'\] \[class~='max-w-5xl'\]/,
  );
  assert.match(styleSource, /max-width:\s*none/);
});

test("app bootstrap wires T1 domain service providers from independent owner SDKs", () => {
  const mainSource = readPortalFile("./src/main.tsx");
  const providersSource = readPortalFile("./packages/sdkwork-cloudroutes-pc-commons/src/domain-service-providers.ts");

  assert.match(mainSource, /configureCloudRouterDomainServiceProviders\(\)/);
  assert.doesNotMatch(mainSource, /getCloudRouterAppSdkClient/);
  assert.doesNotMatch(mainSource, /configureSdkworkCommerceServiceProvider/);
  assert.match(providersSource, /createSdkworkOrderAppService/);
  assert.match(
    providersSource,
    /createSdkworkOrderAppService\(\{\s*appClient:\s*orderClient,\s*\}\)/,
  );
  assert.doesNotMatch(providersSource, /buildOrderCommercePort/);
  assert.match(providersSource, /getSdkworkOrderAppSdkClient\(\)/);
  assert.match(providersSource, /getSdkworkPaymentAppSdkClient\(\)/);
  assert.match(providersSource, /configureSdkworkOrderSessionTokenProvider\(readSessionTokens\)/);
  assert.doesNotMatch(providersSource, /createTokenManager|Authorization|Access-Token/);
});

test("federated commerce runtime mounts the complete Order gateway assembly", () => {
  const runtimeSource = readPortalFile("../../crates/sdkwork-routes-cloudrouter-app-api/src/commerce_runtime.rs");

  assert.match(runtimeSource, /sdkwork_api_order_assembly::OrderAssemblyContract::database_module/);
  assert.match(runtimeSource, /sdkwork_api_order_assembly::assemble_app_api_contribution_with_pool/);
  assert.match(runtimeSource, /\.merge\(order_assembly\.router\)/);
  assert.doesNotMatch(runtimeSource, /sdkwork_routes_order_app_api::/);
});

test("order cashier routes keep the unified deep link and the sdkwork-im path shape", () => {
  const appSource = readPortalFile("./src/App.tsx");
  const packageJson = JSON.parse(readPortalFile("./package.json")) as {
    dependencies: Record<string, string>;
  };
  const cashierSource = readPortalFile(
    "./packages/sdkwork-cloudrouter-pc-cashier/src/CloudRouterCashierPage.tsx",
  );
  const serviceSource = readPortalFile(
    "./packages/sdkwork-cloudrouter-pc-cashier/src/cashierService.ts",
  );

  assert.equal(packageJson.dependencies["@sdkwork/cloudrouter-pc-cashier"], "workspace:*");
  // The order/payment backend emits `{h5BaseUrl}/cashier/{orderId}`, and the
  // authenticated order flow reaches `/me/orders/{orderId}/cashier`; both are
  // mounted outside the console shell and match sdkwork-im exactly.
  assert.match(appSource, /path="\/cashier\/:orderId"/);
  assert.match(appSource, /path="\/me\/orders\/:orderId\/cashier"/);
  assert.match(cashierSource, /SdkworkOrderCheckoutDialog/);
  assert.match(cashierSource, /createCloudRouterCashierCheckoutDriver/);
  assert.match(serviceSource, /getSdkworkOrderAppSdkClient/);
  assert.match(serviceSource, /orders\.payments\.create/);
  assert.match(serviceSource, /orders\.paymentSuccess\.retrieve/);
});

test("token plan page mounts the shared audience switch and team seat surface", () => {
  const pageSource = readPortalFile("./src/token-plan/CloudRouterTokenPlanPage.tsx");
  const surfaceSource = readPortalFile("./src/token-plan/CloudRouterTokenPlanSurface.tsx");
  const portSource = readPortalFile("./src/token-plan/team/cloudRouterTeamSubscriptionPort.ts");

  // The shared membership subscription package owns the audience switch and the
  // team seat surface; Cloud Router only supplies the team port and page chrome.
  assert.match(pageSource, /CloudRouterTokenPlanSurface/);
  assert.match(pageSource, /cloudRouterTeamSubscriptionPort/);
  assert.match(pageSource, /data-token-plan-page/);
  assert.match(pageSource, /team=\{team\}/);
  assert.match(pageSource, /nav\.tokenPlan/);
  assert.match(surfaceSource, /SdkworkSubscriptionCatalogPage/);
  assert.match(surfaceSource, /type SdkworkSubscriptionCatalogTeamProps/);
  assert.match(surfaceSource, /team=\{team\}/);
  assert.doesNotMatch(pageSource, /CloudRouterTokenPlanAudienceTabs|data-token-plan-audience-tabs/);
  assert.doesNotMatch(surfaceSource, /CloudRouterTeamPlanPage|TeamPlanCards|TeamSeatDirectory/);

  // The app-local team UI is deleted: one shared team surface, no per-app copy.
  for (const relativePath of [
    "./src/token-plan/CloudRouterTokenPlanAudienceTabs.tsx",
    "./src/token-plan/team/CloudRouterTeamCheckoutDialog.tsx",
    "./src/token-plan/team/CloudRouterTeamPlanPage.tsx",
    "./src/token-plan/team/TeamPlanCards.tsx",
    "./src/token-plan/team/TeamSeatDirectory.tsx",
    "./src/token-plan/team/TeamSeatPolicy.tsx",
    "./src/token-plan/team/TeamSubscriptionSummary.tsx",
    "./src/token-plan/team/teamPlanErrorCopy.ts",
    "./src/token-plan/team/teamPlanPricing.ts",
    "./src/token-plan/team/teamRosterComposition.ts",
    "./src/token-plan/team/teamSubscriptionService.ts",
  ]) {
    assert.equal(portalFileExists(relativePath), false, `${relativePath} must not exist`);
  }

  // One port composes membership-owned facts, IAM roster/role facts, and the
  // order-owned checkout; no custom organization header is involved.
  assert.match(portSource, /SdkworkTeamSubscriptionPort/);
  assert.match(portSource, /getSdkworkMembershipAppSdkClient\(\)\.memberships/);
  assert.match(portSource, /teamSubscription\.retrieve\(\)/);
  assert.match(portSource, /teamSeats\.list\(/);
  assert.match(portSource, /teamSeats\.create\(/);
  assert.match(portSource, /teamSeats\.delete\(/);
  assert.match(portSource, /teamSeats\.policy\.update\(/);
  assert.match(portSource, /teamSeats\.reconcile\(\)/);
  assert.match(portSource, /packages\.list\(/);
  // The WorkBuddy Enterprise family is capability reference data, not a Token
  // Plan product: drop it from both the saleable package list and cycle tabs.
  assert.match(portSource, /filterTokenPlanTeamPackages\(packages\)/);
  assert.match(portSource, /filterTokenPlanTeamPackageGroups\(groups\)/);
  // The four team billing options (annual / monthly / quarterly / single month)
  // come from membership package groups, so the shared cycle tabs render the
  // catalog's own group names and discounts.
  assert.match(portSource, /packageGroups\.list\(/);
  assert.match(portSource, /listPackageGroups\(\)/);
  assert.match(portSource, /audience: 'team'/);
  assert.match(portSource, /getSdkworkAppbaseAppSdkClient\(\)\.iam/);
  assert.match(portSource, /organizations\.members\.list\(/);
  assert.match(portSource, /organizationMemberships\.list\(/);
  assert.doesNotMatch(portSource, /x-sdkwork-organization-id|x-organization-id/i);
  assert.match(portSource, /getCloudRouterMembershipCheckoutService\(\)\.createCheckout/);
  assert.match(portSource, /quantity: input\.seats/);
  assert.match(portSource, /paymentProduct: 'mobile_cashier_h5'/);
  assert.match(portSource, /readSdkworkTeamPackageNumericId/);
  assert.match(portSource, /normalizeSdkworkTeamError/);

  // Switching the team organization: IAM app SDK selection + IAM session
  // refresh, with the platform's sign-in-only selection reported explicitly.
  assert.match(portSource, /async switchOrganization\(organizationId: string\): Promise<void>/);
  assert.match(portSource, /auth\.sessions\.organizationSelection\.create\(\{/);
  assert.match(portSource, /hydrateTokenManager\(\)/);
  assert.match(portSource, /resetCloudRouterSdkClients\(\)/);
  assert.match(portSource, /organization_sign_in_required/);
});

test("the team port forwards the checkout action and seat quantity unchanged", () => {
  const portSource = readPortalFile("./src/token-plan/team/cloudRouterTeamSubscriptionPort.ts");

  // `add_seats` vs `purchase` is decided by the shared team surface; the port
  // only forwards the action and sends the seat count as the order `quantity`.
  assert.match(portSource, /action: input\.action/);
  assert.match(portSource, /quantity: input\.seats/);
  assert.doesNotMatch(portSource, /action: input\.action === 'purchase' \? 'renew'/);
  // The int64 catalog id is validated before it becomes the numeric order id.
  assert.match(portSource, /packageId: readSdkworkTeamPackageNumericId\(input\.packageId\)/);
});

test("the Token Plan team catalog drops the WorkBuddy family from packages and billing groups", () => {
  const cloudRouterPackage = {
    id: "611",
    packageGroupId: "601",
    name: "团队基础版 - 按月按坐席",
    planId: "plan-team-starter",
    planName: "团队基础版",
    planRank: "11",
    recurrenceCycle: "month",
    price: "99",
    seatMin: "3",
    seatMax: "200",
    seatPointsAmount: "990",
    recommended: false,
    sortWeight: "11",
  };
  const workbuddyMonthly = {
    id: "911",
    packageGroupId: "901",
    name: "WorkBuddy Enterprise Flagship - monthly",
    planId: "plan-workbuddy-enterprise-flagship",
    planName: "WorkBuddy Enterprise Flagship",
    planRank: "21",
    recurrenceCycle: "month",
    price: "198",
    seatMin: "1",
    seatMax: "10000",
    seatPointsAmount: "0",
    recommended: false,
    sortWeight: "21",
  };
  const workbuddyAnnual = {
    id: "912",
    packageGroupId: "902",
    name: "WorkBuddy Enterprise Flagship - annual",
    planId: "plan-workbuddy-enterprise-flagship",
    planName: "WorkBuddy Enterprise Flagship",
    planRank: "21",
    recurrenceCycle: "year",
    price: "2376",
    seatMin: "1",
    seatMax: "10000",
    seatPointsAmount: "0",
    recommended: false,
    sortWeight: "21",
  };

  const packages = filterTokenPlanTeamPackages([
    cloudRouterPackage,
    workbuddyMonthly,
    workbuddyAnnual,
  ]);
  assert.deepEqual(packages.map((pkg) => pkg.id), ["611"]);

  const groups = filterTokenPlanTeamPackageGroups([
    {
      id: "601",
      name: "连续包月 9.9折",
      billingCycle: "month",
      durationDays: "30",
      packages: [cloudRouterPackage, workbuddyMonthly],
    },
    {
      id: "901",
      name: "WorkBuddy Enterprise monthly",
      billingCycle: "month",
      durationDays: "30",
      packages: [workbuddyMonthly],
    },
    {
      id: "902",
      name: "WorkBuddy Enterprise annual",
      billingCycle: "year",
      durationDays: "365",
      packages: [workbuddyAnnual],
    },
    {
      id: "603",
      name: "单次购买",
      billingCycle: "once",
      durationDays: "30",
      packages: [],
    },
  ]);
  assert.deepEqual(groups.map((group) => group.id), ["601", "603"]);
  assert.deepEqual(groups[0]?.packages.map((pkg) => pkg.id), ["611"]);
  assert.equal(groups[0]?.name, "连续包月 9.9折");

  // The family is identified by its stable plan id, trimmed and case-insensitively.
  assert.deepEqual(
    filterTokenPlanTeamPackages([
      { ...workbuddyAnnual, planId: "  PLAN-WORKBUDDY-ENTERPRISE-DEDICATED " },
    ]),
    [],
  );
});

test("token plan audience and team seat copy exist in both locales", () => {
  const en = consoleTokenPlanTeamMessages.en as Record<string, string>;
  const zh = consoleTokenPlanTeamMessages.zh as Record<string, string>;
  const requiredKeys = [
    "token_plan.audience.personal",
    "token_plan.audience.team",
    "token_plan.team.title",
    "token_plan.team.buy_seats",
    "token_plan.team.checkout_success",
    "token_plan.team.policy_saved",
    "token_plan.team.reconcile_seats",
    "token_plan.team.reconcile_saving",
    "token_plan.team.reconcile_success",
    "token_plan.team.reconcile_none",
    "token_plan.team.organization_selector_title",
    "token_plan.team.organization_selector_hint",
    "token_plan.team.organization_switching",
    "token_plan.team.organization_current",
    "token_plan.team.organization_switch",
    "token_plan.team.organization_only_membership",
    "token_plan.team.organization_none",
    "token_plan.team.organization_switched",
    "token_plan.team.organization_sign_in_required",
  ];

  for (const key of requiredKeys) {
    assert.ok(en[key], `en is missing ${key}`);
    assert.ok(zh[key], `zh is missing ${key}`);
  }
  assert.equal(en["token_plan.audience.team"], "Team");
  assert.equal(zh["token_plan.audience.team"], "团队订阅");
  assert.match(en["token_plan.team.buy_seats"] ?? "", /\{\{seats\}\}/);
  assert.match(zh["token_plan.team.buy_seats"] ?? "", /\{\{seats\}\}/);
  // The reconciliation toast carries the revoked count in both locales.
  assert.match(en["token_plan.team.reconcile_success"] ?? "", /\{\{revoked\}\}/);
  assert.match(zh["token_plan.team.reconcile_success"] ?? "", /\{\{revoked\}\}/);

  // `I18nMessageBundle` requires en+zh to stay key-identical.
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort());
  assert.match(
    readPortalFile("./packages/sdkwork-cloudrouter-pc-i18n/src/resources/index.ts"),
    /consoleTokenPlanTeamMessages/,
  );
});
