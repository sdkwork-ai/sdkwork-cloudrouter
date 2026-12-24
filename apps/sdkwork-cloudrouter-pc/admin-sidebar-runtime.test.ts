import assert from "node:assert/strict";
import test from "node:test";

import {
  ADMIN_MODULES,
  getActiveModuleFromPath,
  getActiveSidebarItemPaths,
  getAdminModuleMenu,
  getFilteredAdminModuleMenu,
  hasActiveSidebarGroupItem,
  isSidebarItemActive,
} from "@sdkwork/cloudrouter-pc-admin-shell";
import { ADMIN_MODULE_CATALOG, ADMIN_MODULE_IDS } from "./packages/sdkwork-cloudroutes-pc-commons/src/admin-modules.ts";

test("application center is an app-factory header module with grouped views", () => {
  const appCenter = ADMIN_MODULES.find((module) => module.id === "appCenter");

  assert.ok(appCenter, "the application center must be a header module");
  assert.equal(appCenter.defaultPath, "/admin/applications");
  assert.deepEqual(appCenter.pathPrefixes, ["/admin/applications"]);
  assert.equal(getActiveModuleFromPath("/admin/applications"), "appCenter");
  assert.equal(getActiveModuleFromPath("/admin/applications/scaffolds"), "appCenter");
  assert.equal(getActiveModuleFromPath("/admin/applications/templates"), "appCenter");
  assert.equal(getActiveModuleFromPath("/admin/applications/categories"), "appCenter");

  const appCenterMenu = getAdminModuleMenu("appCenter");
  assert.deepEqual(
    appCenterMenu.items?.map((item) => item.path),
    ["/admin/applications"],
    "the overview is the module landing item; the management surfaces live in groups",
  );

  const groups = new Map(appCenterMenu.groups.map((group) => [group.groupKey, group]));
  assert.deepEqual(
    groups.get("admin.menu.appCenter.applicationsGroup")?.items.map((item) => item.path),
    ["/admin/applications/deploy"],
  );
  assert.deepEqual(
    groups.get("admin.menu.appCenter.storeGroup")?.items.map((item) => item.path),
    [
      "/admin/applications/app-store",
      "/admin/applications/categories",
      "/admin/applications/listings",
      "/admin/applications/releases",
      "/admin/applications/collections",
      "/admin/applications/featured",
    ],
  );
  assert.deepEqual(
    groups.get("admin.menu.appCenter.governanceGroup")?.items.map((item) => item.path),
    [
      "/admin/applications/publishers",
      "/admin/applications/moderation",
      "/admin/applications/appeals",
    ],
  );
  assert.deepEqual(
    groups.get("admin.menu.appCenter.scaffoldsGroup")?.items.map((item) => item.path),
    [
      "/admin/applications/templates",
      "/admin/applications/scaffold-reviews",
      "/admin/applications/scaffold-categories",
    ],
  );
  assert.deepEqual(
    groups.get("admin.menu.appCenter.analyticsGroup")?.items.map((item) => item.path),
    ["/admin/applications/analytics"],
  );
  assert.deepEqual(
    groups.get("admin.menu.appCenter.downloadsGroup")?.items.map((item) => item.path),
    ["/admin/applications/download-grants", "/admin/applications/downloads"],
  );

  assert.deepEqual(
    getActiveSidebarItemPaths("/admin/applications/categories", appCenterMenu),
    ["/admin/applications/categories"],
  );
  const storeGroupItems = groups.get("admin.menu.appCenter.storeGroup")?.items ?? [];
  const categoriesItem = storeGroupItems.find((item) => item.path === "/admin/applications/categories");
  const deployItem = groups.get("admin.menu.appCenter.applicationsGroup")?.items[0];
  assert.ok(categoriesItem, "category view entry must exist");
  assert.ok(deployItem, "deployment view entry must exist");
  assert.equal(isSidebarItemActive("/admin/applications/categories", categoriesItem, appCenterMenu), true);
  assert.equal(isSidebarItemActive("/admin/applications/categories", deployItem, appCenterMenu), false);
});

test("identity directory exposes the cloud account center beside the principals", () => {
  const iamMenu = getAdminModuleMenu("iam");
  const directoryGroup = iamMenu.groups.find((group) => group.groupKey === "admin.menu.iam.directory");

  assert.ok(directoryGroup, "the identity directory group must exist");
  assert.deepEqual(directoryGroup.items.map((item) => item.path), [
    "/admin/iam/users",
    "/admin/iam/organizations",
    "/admin/iam/tenants",
    "/admin/iam/personnel",
    "/admin/iam/cloud-accounts",
  ]);

  const cloudAccountsItem = directoryGroup.items.find(
    (item) => item.path === "/admin/iam/cloud-accounts",
  );
  assert.ok(cloudAccountsItem, "the cloud account entry must exist");
  assert.equal(
    cloudAccountsItem.labelKey,
    "admin.menu.iam.cloudAccounts",
    "the entry must resolve its label through i18n",
  );
  assert.equal(
    isSidebarItemActive("/admin/iam/cloud-accounts", cloudAccountsItem, iamMenu),
    true,
  );
  assert.equal(isSidebarItemActive("/admin/iam/users", cloudAccountsItem, iamMenu), false);

  // The entry is gated by the provider-account read code, not by the user
  // directory code: a principal admin without `iam.provider_accounts.read`
  // must not see a page it would be refused.
  const withoutProviderAccounts = getFilteredAdminModuleMenu("iam", ["iam.users.read"]);
  const hiddenDirectory = withoutProviderAccounts.groups.find(
    (group) => group.groupKey === "admin.menu.iam.directory",
  );
  assert.equal(
    hiddenDirectory?.items.some((item) => item.path === "/admin/iam/cloud-accounts"),
    false,
  );

  const withProviderAccounts = getFilteredAdminModuleMenu("iam", ["iam.provider_accounts.read"]);
  const visibleDirectory = withProviderAccounts.groups.find(
    (group) => group.groupKey === "admin.menu.iam.directory",
  );
  assert.deepEqual(
    visibleDirectory?.items.map((item) => item.path),
    ["/admin/iam/cloud-accounts"],
    "the provider-account read code is enough to show the cloud account entry",
  );
});

test("identity and access owns an independent authentication settings group", () => {
  const iamMenu = getAdminModuleMenu("iam");
  const authenticationGroup = iamMenu.groups.find(
    (group) => group.groupKey === "admin.menu.iam.authentication",
  );

  assert.ok(authenticationGroup, "the authentication and access group must exist");
  assert.deepEqual(
    authenticationGroup.items.map((item) => item.path),
    ["/admin/iam/auth-settings"],
  );
  assert.equal(
    authenticationGroup.items[0]?.labelKey,
    "admin.menu.iam.authSettings",
  );
  assert.equal(getActiveModuleFromPath("/admin/iam/auth-settings"), "iam");

  const withoutAdminAccess = getFilteredAdminModuleMenu("iam", ["iam.users.read"]);
  assert.equal(
    withoutAdminAccess.groups.some(
      (group) => group.groupKey === "admin.menu.iam.authentication",
    ),
    false,
  );
  const withAdminAccess = getFilteredAdminModuleMenu("iam", ["cloudrouter.admin.access"]);
  assert.deepEqual(
    withAdminAccess.groups.find(
      (group) => group.groupKey === "admin.menu.iam.authentication",
    )?.items.map((item) => item.path),
    ["/admin/iam/auth-settings"],
  );
});

test("operations owns an independent CORS policy group", () => {
  const operationsMenu = getAdminModuleMenu("operations");
  const corsGroup = operationsMenu.groups.find(
    (group) => group.groupKey === "admin.menu.ops.cors",
  );

  assert.ok(corsGroup, "the CORS group must exist under operations");
  assert.deepEqual(
    corsGroup.items.map((item) => item.path),
    ["/admin/cors"],
    "the CORS page must be reachable from its own menu group",
  );
  assert.equal(
    getActiveModuleFromPath("/admin/cors"),
    "operations",
    "the CORS page must resolve to the operations module",
  );

  const withoutAdminAccess = getFilteredAdminModuleMenu("operations", ["cloudrouter.system.read"]);
  assert.equal(
    withoutAdminAccess.groups.some((group) => group.groupKey === "admin.menu.ops.cors"),
    false,
    "a system-read-only operator must not see the CORS group",
  );
  // The CORS policy is owned by the settings application, whose backend API
  // requires the platform administrator grant, so the menu gates on that same
  // permission.
  const withAdminAccess = getFilteredAdminModuleMenu("operations", ["iam:system:admin"]);
  assert.deepEqual(
    withAdminAccess.groups
      .find((group) => group.groupKey === "admin.menu.ops.cors")
      ?.items.map((item) => item.path),
    ["/admin/cors"],
  );
});

test("admin module manager catalog mirrors the header registry order", () => {
  assert.deepEqual(
    ADMIN_MODULES.map((module) => module.id),
    [...ADMIN_MODULE_IDS],
    "the site-settings module manager and the header must list the same modules in the same default order",
  );
  assert.deepEqual(
    ADMIN_MODULE_CATALOG.map((entry) => entry.id),
    [...ADMIN_MODULE_IDS],
  );
});

test("admin sidebar exposes independent upstream supplier, account, and group entries", () => {
  const homeMenu = getAdminModuleMenu("home");
  const upstreamGroup = homeMenu.groups.find((group) => group.groupKey === "admin.menu.home.upstreamManagement");

  assert.ok(upstreamGroup, "upstream management group must exist");
  assert.deepEqual(upstreamGroup.items.map((item) => item.path), [
    "/admin/upstream/suppliers",
    "/admin/upstream/accounts",
    "/admin/upstream/account-groups",
  ]);

  const suppliersItem = upstreamGroup.items.find((item) => item.path === "/admin/upstream/suppliers");
  const accountsItem = upstreamGroup.items.find((item) => item.path === "/admin/upstream/accounts");
  const accountGroupsItem = upstreamGroup.items.find((item) => item.path === "/admin/upstream/account-groups");

  assert.ok(suppliersItem, "upstream suppliers menu item must exist");
  assert.ok(accountsItem, "upstream accounts menu item must exist");
  assert.ok(accountGroupsItem, "upstream account groups menu item must exist");

  assert.deepEqual(getActiveSidebarItemPaths("/admin/upstream/suppliers", homeMenu), ["/admin/upstream/suppliers"]);
  assert.equal(isSidebarItemActive("/admin/upstream/suppliers", suppliersItem, homeMenu), true);
  assert.equal(isSidebarItemActive("/admin/upstream/suppliers", accountsItem, homeMenu), false);

  assert.deepEqual(getActiveSidebarItemPaths("/admin/upstream/accounts", homeMenu), ["/admin/upstream/accounts"]);
  assert.equal(isSidebarItemActive("/admin/upstream/accounts", accountsItem, homeMenu), true);

  assert.deepEqual(getActiveSidebarItemPaths("/admin/upstream/account-groups", homeMenu), ["/admin/upstream/account-groups"]);
  assert.equal(isSidebarItemActive("/admin/upstream/account-groups", accountGroupsItem, homeMenu), true);

  assert.deepEqual(getActiveSidebarItemPaths("/admin/upstream/accounts/details", homeMenu), ["/admin/upstream/accounts"]);
  assert.equal(isSidebarItemActive("/admin/upstream/accounts/details", accountsItem, homeMenu), true);
});

test("selecting partner stats highlights only stats, not the partner workbench", () => {
  const partnerMenu = getAdminModuleMenu("partnerCenter");
  const manageGroup = partnerMenu.groups.find((group) => group.groupKey === "admin.menu.partner.manage");
  const financeGroup = partnerMenu.groups.find((group) => group.groupKey === "admin.menu.partner.finance");

  assert.ok(manageGroup, "partner manage group must exist");
  assert.ok(financeGroup, "partner finance group must exist");

  const workbenchItem = manageGroup.items.find((item) => item.path === "/admin/partner");
  const statsItem = financeGroup.items.find((item) => item.path === "/admin/partner/stats");

  assert.ok(workbenchItem, "partner workbench menu item must exist");
  assert.ok(statsItem, "partner stats menu item must exist");

  assert.equal(isSidebarItemActive("/admin/partner/stats", statsItem, partnerMenu), true);
  assert.equal(isSidebarItemActive("/admin/partner/stats", workbenchItem, partnerMenu), false);
  assert.deepEqual(getActiveSidebarItemPaths("/admin/partner/stats", partnerMenu), ["/admin/partner/stats"]);

  assert.equal(isSidebarItemActive("/admin/partner", workbenchItem, partnerMenu), true);
  assert.equal(isSidebarItemActive("/admin/partner", statsItem, partnerMenu), false);
  assert.deepEqual(getActiveSidebarItemPaths("/admin/partner", partnerMenu), ["/admin/partner"]);
});

test("admin sidebar exposes only product price settings", () => {
  const homeMenu = getAdminModuleMenu("home");
  const pricingGroup = homeMenu.groups.find((group) => group.groupKey === "admin.menu.home.pricingManagement");

  assert.ok(pricingGroup, "pricing management group must exist");
  assert.deepEqual(pricingGroup.items.map((item) => item.path), [
    "/admin/pricing/settings",
  ]);

  const settingsItem = pricingGroup.items.find((item) => item.path === "/admin/pricing/settings");

  assert.ok(settingsItem, "price settings menu item must exist");

  assert.deepEqual(getActiveSidebarItemPaths("/admin/pricing/settings", homeMenu), ["/admin/pricing/settings"]);
  assert.equal(isSidebarItemActive("/admin/pricing/settings", settingsItem, homeMenu), true);
});

test("admin sidebar nests skills, connectors, plugins, and agents under the AI foundation group", () => {
  const homeMenu = getAdminModuleMenu("home");

  const foundationGroup = homeMenu.groups.find((group) => group.groupKey === "admin.menu.home.aiFoundation");
  assert.ok(foundationGroup, "AI foundation management group must exist");
  assert.deepEqual(foundationGroup.items, []);
  const nestedGroups = foundationGroup.groups ?? [];
  assert.deepEqual(nestedGroups.map((group) => group.groupKey), [
    "admin.menu.home.skillManagement",
    "admin.menu.home.connectorManagement",
    "admin.menu.home.pluginManagement",
    "admin.menu.home.agentManagement",
    "admin.menu.home.collectionManagement",
  ]);

  const skillGroup = nestedGroups.find((group) => group.groupKey === "admin.menu.home.skillManagement");
  assert.ok(skillGroup, "skill management group must exist");
  assert.deepEqual(skillGroup.items.map((item) => item.path), [
    "/admin/skill/categories",
    "/admin/skill",
  ]);

  const connectorGroup = nestedGroups.find((group) => group.groupKey === "admin.menu.home.connectorManagement");
  assert.ok(connectorGroup, "connector management group must exist");
  assert.deepEqual(connectorGroup.items.map((item) => item.path), [
    "/admin/mcp/categories",
    "/admin/mcp",
  ]);

  const pluginGroup = nestedGroups.find((group) => group.groupKey === "admin.menu.home.pluginManagement");
  assert.ok(pluginGroup, "plugin management group must exist");
  assert.deepEqual(pluginGroup.items.map((item) => item.path), [
    "/admin/plugin/categories",
    "/admin/plugin",
  ]);

  const agentGroup = nestedGroups.find((group) => group.groupKey === "admin.menu.home.agentManagement");
  assert.ok(agentGroup, "agent management group must exist");
  assert.deepEqual(agentGroup.items.map((item) => item.path), [
    "/admin/agent/categories",
    "/admin/agent",
  ]);

  // Capability collections span every kind, so they get their own nested group
  // beside the four per-kind groups instead of being nested inside one.
  const collectionGroup = nestedGroups.find((group) => group.groupKey === "admin.menu.home.collectionManagement");
  assert.ok(collectionGroup, "collection management group must exist");
  assert.deepEqual(collectionGroup.items.map((item) => item.path), [
    "/admin/collection/categories",
    "/admin/collection",
  ]);
  assert.deepEqual(collectionGroup.items.map((item) => item.labelKey), [
    "admin.menu.collections.categories",
    "admin.menu.collections",
  ]);

  // Featured curation is a tab of each capability's management page, so it
  // must not reappear as a standalone sidebar destination in any capability
  // group: one canonical entry per surface avoids duplicate navigation.
  const featuredPaths = [
    ...nestedGroups.flatMap((group) => group.items.map((item) => item.path)),
    ...nestedGroups.flatMap((group) => (group.groups ?? []).flatMap((inner) => inner.items.map((item) => item.path))),
  ].filter((path) => /^\/(admin\/(skill|connector|plugin|agent))\/featured$/.test(path));
  assert.deepEqual(featuredPaths, [], "capability featured curation must not have a standalone menu entry");

  // Three navigation levels: foundation group -> capability group -> page.
  // The active page must highlight only its most specific leaf, while every
  // ancestor group still reports an active descendant.
  assert.deepEqual(getActiveSidebarItemPaths("/admin/agent/categories", homeMenu), ["/admin/agent/categories"]);
  const agentCategoriesItem = agentGroup.items.find((item) => item.path === "/admin/agent/categories");
  const agentsItem = agentGroup.items.find((item) => item.path === "/admin/agent");
  assert.ok(agentCategoriesItem, "agent categories menu item must exist");
  assert.ok(agentsItem, "agent management menu item must exist");
  assert.equal(isSidebarItemActive("/admin/agent/categories", agentCategoriesItem, homeMenu), true);
  assert.equal(isSidebarItemActive("/admin/agent/categories", agentsItem, homeMenu), false);
  assert.equal(hasActiveSidebarGroupItem("/admin/agent/categories", agentGroup, homeMenu), true);
  assert.equal(hasActiveSidebarGroupItem("/admin/agent/categories", foundationGroup, homeMenu), true);
  assert.equal(hasActiveSidebarGroupItem("/admin/agent/categories", skillGroup, homeMenu), false);

  // Permission filtering keeps the nested chain intact and drops the whole
  // parent group only when no descendant entry survives.
  const filtered = getFilteredAdminModuleMenu("home", ["cloudrouter.admin.access"]);
  const filteredFoundation = filtered.groups.find((group) => group.groupKey === "admin.menu.home.aiFoundation");
  assert.ok(filteredFoundation, "permitted AI foundation group must survive filtering");
  assert.deepEqual(filteredFoundation.groups?.map((group) => group.groupKey), [
    "admin.menu.home.skillManagement",
    "admin.menu.home.connectorManagement",
    "admin.menu.home.pluginManagement",
    "admin.menu.home.agentManagement",
    "admin.menu.home.collectionManagement",
  ]);
  const filteredOut = getFilteredAdminModuleMenu("home", []);
  assert.equal(
    filteredOut.groups.some((group) => group.groupKey === "admin.menu.home.aiFoundation"),
    false,
    "an unpermitted nested group must not leave an empty parent group behind",
  );

  // The home module must claim every new top-level path prefix so the header
  // module switcher keeps the four groups inside the same admin module.
  const homeModule = ADMIN_MODULES.find((module) => module.id === "home");
  assert.ok(homeModule, "home module must exist");
  for (const prefix of ["/admin/skill", "/admin/mcp", "/admin/plugin", "/admin/agent", "/admin/collection"]) {
    assert.ok(
      homeModule.pathPrefixes.includes(prefix),
      `home module must claim ${prefix}`,
    );
  }
});

test("payment center exposes 支付设置 → 域名设置 as a sidebar entry", () => {
  const paymentMenu = getAdminModuleMenu("paymentCenter");
  const settingsGroup = paymentMenu.groups.find(
    (group) => group.groupKey === "admin.menu.payments.settings",
  );

  assert.ok(settingsGroup, "payment settings group must exist");
  assert.deepEqual(
    settingsGroup.items.map((item) => item.path),
    ["/admin/payments/domainSettings", "/admin/payments/cashierToken"],
  );
  assert.equal(
    settingsGroup.items[0]?.labelKey,
    "admin.menu.payments.domainSettings",
    "the domain settings item must resolve its label through i18n",
  );
  assert.equal(
    settingsGroup.items[1]?.labelKey,
    "admin.menu.payments.cashierToken",
    "the cashier signing key item must resolve its label through i18n",
  );

  assert.deepEqual(
    getActiveSidebarItemPaths("/admin/payments/domainSettings", paymentMenu),
    ["/admin/payments/domainSettings"],
  );
  assert.deepEqual(
    getActiveSidebarItemPaths("/admin/payments/cashierToken", paymentMenu),
    ["/admin/payments/cashierToken"],
  );
});

test("data center is an additive header module that owns only /admin/data", () => {
  const dataCenter = ADMIN_MODULES.find((module) => module.id === "dataCenter");

  assert.ok(dataCenter, "the data center must be a header module");
  assert.equal(dataCenter.defaultPath, "/admin/data/overview");
  assert.deepEqual(dataCenter.pathPrefixes, ["/admin/data"]);
  assert.equal(getActiveModuleFromPath("/admin/data"), "dataCenter");
  assert.equal(getActiveModuleFromPath("/admin/data/sources"), "dataCenter");

  // Existing modules must keep their own prefixes: the data center is additive,
  // never a replacement for the home module's data-management entries.
  assert.equal(getActiveModuleFromPath("/admin/record"), "home");
  assert.equal(getActiveModuleFromPath("/admin/request-log"), "home");
  assert.equal(getActiveModuleFromPath("/admin/analytics"), "home");

  const dataCenterMenu = getAdminModuleMenu("dataCenter");
  assert.deepEqual(
    dataCenterMenu.items?.map((item) => item.path),
    ["/admin/data/overview"],
  );

  const groupPaths = dataCenterMenu.groups.flatMap((group) => group.items.map((item) => item.path));
  assert.deepEqual(groupPaths, [
    "/admin/data/sources",
    "/admin/data/tables",
    "/admin/data/exports",
    "/admin/data/audits",
  ]);

  const visiblePaths = getFilteredAdminModuleMenu("dataCenter", ["cloudrouter.admin.access"]);
  assert.equal(visiblePaths.groups.length, dataCenterMenu.groups.length);
});

test("storage center exposes the knowledge base group and Provider administration entries", () => {
  const storageMenu = getAdminModuleMenu("storageCenter");
  const knowledgeGroup = storageMenu.groups.find(
    (group) => group.groupKey === "admin.menu.storage.knowledge",
  );

  assert.ok(knowledgeGroup, "the knowledge base sidebar group must exist");
  assert.deepEqual(
    knowledgeGroup.items.map((item) => item.path),
    [
      "/admin/storage/knowledgeDefaultProvider",
      "/admin/storage/knowledgeProviders",
    ],
  );
  assert.deepEqual(
    knowledgeGroup.items.map((item) => item.labelKey),
    [
      "admin.menu.storage.knowledgeDefaultProvider",
      "admin.menu.storage.knowledgeProviders",
    ],
  );
  assert.deepEqual(
    getActiveSidebarItemPaths(
      "/admin/storage/knowledgeDefaultProvider",
      storageMenu,
    ),
    ["/admin/storage/knowledgeDefaultProvider"],
  );
});

test("rtc center organizes overview, live operations, provider setup, and delivery tools", () => {
  const rtcMenu = getAdminModuleMenu("rtc");

  assert.deepEqual(
    rtcMenu.groups.map((group) => group.groupKey),
    [
      "admin.menu.rtc.overview",
      "admin.menu.rtc.realtime",
      "admin.menu.rtc.media",
      "admin.menu.rtc.provider",
      "admin.menu.rtc.system",
    ],
  );

  const groupPaths = rtcMenu.groups.map((group) => group.items.map((item) => item.path));
  assert.deepEqual(groupPaths, [
    ["/admin/rtc/dashboard"],
    ["/admin/rtc/rooms", "/admin/rtc/media-sessions"],
    ["/admin/rtc/media-artifacts", "/admin/rtc/quality-samples"],
    ["/admin/rtc/providers"],
    ["/admin/rtc/webhook-events", "/admin/rtc/query-jobs"],
  ]);

  assert.deepEqual(
    getActiveSidebarItemPaths("/admin/rtc/rooms/room-1", rtcMenu),
    ["/admin/rtc/rooms"],
  );
  assert.deepEqual(
    getActiveSidebarItemPaths("/admin/rtc/media-sessions/media-1", rtcMenu),
    ["/admin/rtc/media-sessions"],
  );
  // Provider setup is one sidebar entry whose internal tabs keep it active.
  assert.deepEqual(groupPaths[3], ["/admin/rtc/providers"]);
  for (const providerTabPath of [
    "/admin/rtc/provider-accounts",
    "/admin/rtc/provider-applications",
    "/admin/rtc/provider-credentials",
    "/admin/rtc/provider-profiles",
    "/admin/rtc/provider-routes",
    "/admin/rtc/wizard",
  ]) {
    assert.deepEqual(
      getActiveSidebarItemPaths(providerTabPath, rtcMenu),
      ["/admin/rtc/providers"],
      `${providerTabPath} must highlight the consolidated provider entry`,
    );
  }
  assert.equal(getActiveModuleFromPath("/admin/rtc/dashboard"), "rtc");
});
