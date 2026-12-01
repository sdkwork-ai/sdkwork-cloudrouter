import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import {
  ADMIN_MODULES,
  ADMIN_ROUTE_PERMISSION_HINTS,
  getActiveModuleFromPath,
  getAdminModuleMenu,
  getFilteredAdminModuleMenu,
  isAdminRouteAllowed,
  resolveAdminRoutePermissionHint,
} from "@sdkwork/cloudrouter-pc-admin-shell";
import {
  ACCOUNTS_ADMIN_ROUTE_RECORDS,
  type SdkworkAccountsAdminRouteRecord,
} from "@sdkwork/account-pc-admin-accounts/contribution";
import { accountsAdminMessages } from "@sdkwork/account-pc-admin-accounts";
import { ADMIN_MODULE_CATALOG, ADMIN_MODULE_IDS } from "./packages/sdkwork-cloudroutes-pc-commons/src/admin-modules.ts";

const portalRoot = path.dirname(fileURLToPath(import.meta.url));

function readPortalFile(relativePath: string): string {
  return readFileSync(path.join(portalRoot, relativePath), "utf8");
}

/**
 * Every screen the account package publishes, keyed by the screen id its
 * contribution record uses. Kept explicit so removing a screen from the host (or
 * renaming one) fails here instead of silently dropping navigation.
 */
const EXPECTED_ACCOUNT_SCREENS = [
  "overview",
  "directory",
  "ledger",
  "allowances",
  "reservations",
  "adjustments",
  "policy",
  "simulate",
  "operations",
] as const;

test("the admin header exposes the account centre as its own module", () => {
  const accountModule = ADMIN_MODULES.find((module) => module.id === "accountCenter");

  assert.ok(accountModule, "accountCenter must be a header module");
  assert.equal(accountModule.nameKey, "admin.header.accountCenter");
  assert.equal(accountModule.defaultPath, "/admin/accounts/overview");
  assert.deepEqual(accountModule.pathPrefixes, ["/admin/accounts"]);
  assert.equal(getActiveModuleFromPath("/admin/accounts/overview"), "accountCenter");
  assert.equal(getActiveModuleFromPath("/admin/accounts"), "accountCenter");
  assert.equal(getActiveModuleFromPath("/admin/accounts/ledger"), "accountCenter");
  assert.equal(getActiveModuleFromPath("/admin/accounts/reservations"), "accountCenter");

  // Money is attributed to IAM subjects, so the module sits beside identity rather
  // than inside the commerce centers whose prices it funds.
  const ids = ADMIN_MODULES.map((module) => module.id);
  assert.equal(ids.indexOf("accountCenter"), ids.indexOf("rtc") + 1);
  assert.deepEqual(ADMIN_MODULE_IDS, ids, "the site-settings manager lists the same modules");
});

test("the account centre menu groups follow the money path through the ledger", () => {
  const menu = getAdminModuleMenu("accountCenter");

  assert.deepEqual(menu.items?.map((item) => item.path), ["/admin/accounts/overview"]);

  const groups = new Map(menu.groups.map((group) => [group.groupKey, group]));
  assert.deepEqual([...groups.keys()], [
    "admin.menu.accounts.ledgerGroup",
    "admin.menu.accounts.operationsGroup",
    "admin.menu.accounts.policyGroup",
    "admin.menu.accounts.healthGroup",
  ]);
  assert.deepEqual(
    groups.get("admin.menu.accounts.ledgerGroup")?.items.map((item) => item.path),
    ["/admin/accounts/directory", "/admin/accounts/ledger", "/admin/accounts/allowances"],
  );
  assert.deepEqual(
    groups.get("admin.menu.accounts.operationsGroup")?.items.map((item) => item.path),
    ["/admin/accounts/reservations", "/admin/accounts/adjustments"],
  );
  assert.deepEqual(
    groups.get("admin.menu.accounts.policyGroup")?.items.map((item) => item.path),
    ["/admin/accounts/policy", "/admin/accounts/simulate"],
  );
  assert.deepEqual(
    groups.get("admin.menu.accounts.healthGroup")?.items.map((item) => item.path),
    ["/admin/accounts/operations"],
  );
});

test("every account-centre sidebar entry maps to a mounted route", () => {
  const mountedPaths = new Set(ACCOUNTS_ADMIN_ROUTE_RECORDS.map((record) => record.path));
  const menu = getAdminModuleMenu("accountCenter");
  const menuPaths = [
    ...(menu.items ?? []).map((item) => item.path),
    ...menu.groups.flatMap((group) => [
      ...group.items.map((item) => item.path),
      ...(group.groups ?? []).flatMap((nested) => nested.items.map((item) => item.path)),
    ]),
  ];

  assert.ok(menuPaths.length > 0);
  for (const menuPath of menuPaths) {
    assert.ok(mountedPaths.has(menuPath), `${menuPath} has a sidebar entry but no mounted route record`);
  }
});

test("the account package publishes exactly the screens the host mounts", () => {
  const screens = ACCOUNTS_ADMIN_ROUTE_RECORDS.map((record) => record.screen).sort();
  assert.deepEqual(screens, [...EXPECTED_ACCOUNT_SCREENS].sort());
  for (const record of ACCOUNTS_ADMIN_ROUTE_RECORDS) {
    assert.ok(record.path.startsWith("/admin/accounts/"), record.path);
    assert.equal(record.backendSdkFamily, "sdkwork-account-backend-sdk");
  }
});

test("the host maps every account route record to a rendered element", () => {
  const hostSource = readPortalFile("./src/admin/accountAdminHostElement.tsx");

  for (const record of ACCOUNTS_ADMIN_ROUTE_RECORDS) {
    assert.match(
      hostSource,
      new RegExp(`^  ${record.screen}: <`, "mu"),
      `accountAdminHostElement must render the ${record.screen} screen`,
    );
  }
  // The element map is keyed by the package's screen ids, so a renamed screen
  // cannot fall through to `undefined` at runtime.
  assert.doesNotMatch(hostSource, /ACCOUNT_ADMIN_ROUTE_ELEMENTS\[[^\]]+\]!/u);
  const hostMount = readPortalFile("./src/admin/cloudRouterAdminHostMount.tsx");
  assert.match(hostMount, /ACCOUNTS_ADMIN_ROUTE_RECORDS\.map/u);
  assert.match(hostMount, /ACCOUNT_ADMIN_ROUTE_ELEMENTS\[record\.screen as keyof typeof ACCOUNT_ADMIN_ROUTE_ELEMENTS\]!/u);
});

test("each account screen keeps its own permission, so lookup never implies a write", () => {
  for (const record of ACCOUNTS_ADMIN_ROUTE_RECORDS) {
    assert.equal(
      resolveAdminRoutePermissionHint(record.path),
      record.requiredPermission,
      `${record.path} must resolve to its owning package permission`,
    );
    assert.ok(
      ADMIN_ROUTE_PERMISSION_HINTS.some((hint) => hint.pathPrefix === record.path),
      `${record.path} must be visible in the shell hint table`,
    );
  }

  const readPermission = ACCOUNTS_ADMIN_ROUTE_RECORDS.find((record) => record.screen === "overview")!.requiredPermission;
  const adjustPermission = ACCOUNTS_ADMIN_ROUTE_RECORDS.find((record) => record.screen === "adjustments")!.requiredPermission;
  assert.notEqual(readPermission, adjustPermission);

  // An operator granted only the lookup keeps the read menus and loses every write.
  const filtered = getFilteredAdminModuleMenu("accountCenter", [readPermission]);
  const filteredPaths = [
    ...(filtered.items ?? []).map((item) => item.path),
    ...filtered.groups.flatMap((group) => group.items.map((item) => item.path)),
  ];
  assert.ok(filteredPaths.includes("/admin/accounts/ledger"));
  assert.equal(filteredPaths.includes("/admin/accounts/adjustments"), false);
  assert.equal(filteredPaths.includes("/admin/accounts/policy"), false);
  assert.equal(isAdminRouteAllowed("/admin/accounts/ledger", [readPermission]), true);
  assert.equal(isAdminRouteAllowed("/admin/accounts/reservations", [readPermission]), false);
});

test("the account centre header and menu copy exist in both locales", () => {
  const bundleSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-i18n/src/resources/admin/business-management.ts");
  const registrySource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-shell/src/adminModuleRegistry.ts");

  // The account module owns its copy in `business-management.ts`; the other header
  // modules contribute their own resource files, so only this module's keys are
  // asserted here.
  assert.ok(registrySource.includes("nameKey: 'admin.header.accountCenter'"));

  const keys = new Set<string>();
  const accountMenu = registrySource.slice(registrySource.indexOf("moduleId: 'accountCenter'"));
  const accountMenuEnd = accountMenu.indexOf("PRODUCT_CENTER_ADMIN_MENU");
  const accountBlock = accountMenu.slice(0, accountMenuEnd === -1 ? undefined : accountMenuEnd);
  for (const match of accountBlock.matchAll(/groupBlock\('([^']+)'/gu)) {
    keys.add(match[1]);
  }
  for (const match of accountBlock.matchAll(/labelKey:\s*'([^']+)'/gu)) {
    keys.add(match[1]);
  }
  keys.add("admin.header.accountCenter");

  assert.ok(keys.size >= EXPECTED_ACCOUNT_SCREENS.length, "the account module menu must be non-trivial");

  const enBlock = bundleSource.slice(bundleSource.indexOf("  en: {"), bundleSource.indexOf("  zh: {"));
  const zhBlock = bundleSource.slice(bundleSource.indexOf("  zh: {"));
  for (const key of keys) {
    assert.ok(enBlock.includes(`'${key}'`), `en-US is missing ${key}`);
    assert.ok(zhBlock.includes(`'${key}'`), `zh-CN is missing ${key}`);
  }
});

test("each account screen ships operator copy in both supported locales", () => {
  const screens: ReadonlyArray<readonly [SdkworkAccountsAdminRouteRecord["screen"], string]> = [
    ["overview", "admin.header.accountCenter"],
    ...ACCOUNTS_ADMIN_ROUTE_RECORDS.map((record) => [record.screen, record.path] as const),
  ];
  assert.ok(screens.length >= EXPECTED_ACCOUNT_SCREENS.length);

  for (const locale of ["zh-CN", "en-US"] as const) {
    const messages = accountsAdminMessages(locale);
    for (const screen of EXPECTED_ACCOUNT_SCREENS) {
      const bundle = messages[screen];
      assert.equal(typeof bundle.title, "string", `${locale}.${screen}.title`);
      assert.ok(bundle.title.trim().length > 0, `${locale}.${screen}.title must not be empty`);
      assert.equal(typeof messages.routes[screen].title, "string", `${locale}.routes.${screen}.title`);
    }
  }
  // An unsupported locale must fall back to English copy rather than raw keys.
  assert.equal(accountsAdminMessages("ru-RU").overview.title, accountsAdminMessages("en-US").overview.title);
  assert.equal(accountsAdminMessages("zh-Hans-CN").overview.title, accountsAdminMessages("zh-CN").overview.title);
});

test("the account centre appears in the site-settings module manager", () => {
  const catalogIds = ADMIN_MODULE_CATALOG.map((entry) => entry.id);
  assert.ok(catalogIds.includes("accountCenter"));
  const settingsSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-i18n/src/resources/admin/site-settings.ts");
  for (const suffix of ["label", "description"]) {
    const key = `admin.siteSettings.adminModules.items.accountCenter.${suffix}`;
    const occurrences = settingsSource.split(`"${key}"`).length - 1;
    assert.equal(occurrences, 2, `${key} must exist once per locale`);
  }
});
