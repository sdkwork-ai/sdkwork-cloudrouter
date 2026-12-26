// WORKSPACE-PATH:allow-fixture: fixtures name a foreign checkout root, drive, or home directory to exercise path handling, so the literal is the value under assertion rather than a binding this build resolves
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";

import {
  CLOUD_ROUTER_OAUTH_CLIENT_ID_STORAGE_KEY,
  appendCloudRouterOAuthTargetQuery,
  isCloudRouterOAuthLocation,
  mergeCloudRouterAuthLoginEntry,
  mergeCloudRouterAuthRuntimeConfig,
  resolveCloudRouterAuthClientId,
  resolveCloudRouterAuthClientIdForLocation,
  DEFAULT_CLOUD_ROUTER_AUTH_RUNTIME_CONFIG,
} from "./src/auth/cloudRouterAuthConfig.ts";
import {
  PROTECTED_PORTAL_ROUTE_PREFIXES,
  buildProtectedPortalLoginRedirect,
  isProtectedPortalPath,
  resolveProtectedPortalAccess,
} from "./src/auth/protectedPortalRoutes.ts";
import {
  resolvePortalAuthenticatedAuthRouteRedirect,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/portal-auth.ts";
import {
  clearStoredAppSessionToken,
  loadStoredAppSessionToken,
  storeAppSessionFromResult,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts";
import {
  createCloudRouterMessagingVerificationService,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/messaging-verification-service.ts";

type AuthSettingsPageModule = typeof import("./packages/sdkwork-cloudrouter-pc-admin-site/src/CloudRouterAuthSettingsPage.tsx");

let authSettingsPageModulePromise: Promise<AuthSettingsPageModule> | undefined;

async function loadAuthSettingsPageModule(): Promise<AuthSettingsPageModule> {
  authSettingsPageModulePromise ??= import("./packages/sdkwork-cloudrouter-pc-admin-site/src/CloudRouterAuthSettingsPage.tsx");
  return authSettingsPageModulePromise;
}

type SdkClientsModule = typeof import("./packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts");
type AuthIamRuntimeModule = typeof import("../../../sdkwork-iam/apps/sdkwork-iam-pc/packages/sdkwork-auth-pc-react/src/auth-iam-runtime.ts");
type PortalSessionModule = typeof import("./packages/sdkwork-cloudroutes-pc-commons/src/portal-session.ts");

let sdkClientsModulePromise: Promise<SdkClientsModule> | undefined;
let authIamRuntimeModulePromise: Promise<AuthIamRuntimeModule> | undefined;
let portalSessionModulePromise: Promise<PortalSessionModule> | undefined;

async function loadSdkClientsModule(): Promise<SdkClientsModule> {
  sdkClientsModulePromise ??= import("./packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts");
  return sdkClientsModulePromise;
}

async function loadAuthIamRuntimeModule(): Promise<AuthIamRuntimeModule> {
  authIamRuntimeModulePromise ??= import("../../../sdkwork-iam/apps/sdkwork-iam-pc/packages/sdkwork-auth-pc-react/src/auth-iam-runtime.ts");
  return authIamRuntimeModulePromise;
}

async function loadPortalSessionModule(): Promise<PortalSessionModule> {
  portalSessionModulePromise ??= import("./packages/sdkwork-cloudroutes-pc-commons/src/portal-session.ts");
  return portalSessionModulePromise;
}

async function loadSdkSessionAuthRuntime() {
  const {
    createCloudRouterAppSdkClient,
    getCloudRouterAppSdkClient,
    handleCloudRouterSdkSessionAuthError,
    isCloudRouterSdkSessionAuthError,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkClientsModule();
  return {
    createCloudRouterAppSdkClient,
    getCloudRouterAppSdkClient,
    handleCloudRouterSdkSessionAuthError,
    isCloudRouterSdkSessionAuthError,
    resetCloudRouterSdkSessionAuthRedirectState,
  };
}

function normalizeNewlines(value: string): string {
  return value.replace(/\r\n/g, "\n");
}

function readPortalFile(relativePath: string): string {
  return normalizeNewlines(readFileSync(new URL(relativePath, import.meta.url), "utf8"));
}

function readRepoFile(relativePath: string): string {
  return normalizeNewlines(
    readFileSync(new URL(relativePath, new URL("../../", import.meta.url)), "utf8"),
  );
}

function readPortalSourceFiles(relativeDirectory: string): Array<{ relativePath: string; source: string }> {
  const root = new URL(relativeDirectory, import.meta.url);
  const files: Array<{ relativePath: string; source: string }> = [];

  function walk(directory: URL, prefix: string): void {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.name === "dist" || entry.name === "node_modules" || entry.name === ".turbo") {
        continue;
      }

      const relativePath = `${prefix}${entry.name}`;
      const entryUrl = new URL(entry.isDirectory() ? `${entry.name}/` : entry.name, directory);

      if (entry.isDirectory()) {
        walk(entryUrl, `${relativePath}/`);
        continue;
      }

      if (/\.(?:js|jsx|mjs|ts|tsx)$/.test(entry.name)) {
        files.push({
          relativePath: `${relativeDirectory}${relativePath}`,
          source: normalizeNewlines(readFileSync(entryUrl, "utf8")),
        });
      }
    }
  }

  walk(root, "");
  return files;
}

/**
 * The auth settings page is split across the shell and the `auth-settings/`
 * feature directory; structural assertions inspect the whole feature instead
 * of one file.
 */
function readAuthSettingsPageSource(): string {
  return [
    readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-site/src/CloudRouterAuthSettingsPage.tsx"),
    ...readPortalSourceFiles("./packages/sdkwork-cloudrouter-pc-admin-site/src/auth-settings/")
      .map((file) => file.source),
  ].join("\n");
}

function readI18nResourceFiles(): Array<{ relativePath: string; source: string }> {
  const resourcesRoot = new URL("./packages/sdkwork-cloudrouter-pc-i18n/src/resources/", import.meta.url);
  if (!existsSync(resourcesRoot)) {
    return [];
  }

  return readPortalSourceFiles("./packages/sdkwork-cloudrouter-pc-i18n/src/resources/");
}

function includeI18nLocaleContext(file: { relativePath: string; source: string }): string {
  if (file.relativePath.includes("/en-US/")) {
    return `en: {\n${file.source}\n}`;
  }
  if (file.relativePath.includes("/zh-CN/")) {
    return `zh: {\n${file.source}\n}`;
  }
  return file.source;
}

function readI18nResourceSource(): string {
  return [
    readPortalFile("./packages/sdkwork-cloudrouter-pc-i18n/src/index.ts"),
    ...readI18nResourceFiles().map(includeI18nLocaleContext),
    ...readPortalSourceFiles("./packages/sdkwork-cloudrouter-pc-admin-upstream/src/i18n/")
      .map(includeI18nLocaleContext),
    ...readPortalSourceFiles("./packages/sdkwork-cloudrouter-pc-admin-iam/src/i18n/")
      .map(includeI18nLocaleContext),
    // Pricing and RTC admin modules own their translation bundles in-package.
    ...readPortalSourceFiles("./packages/sdkwork-cloudrouter-pc-admin-pricing/src/i18n/")
      .map(includeI18nLocaleContext),
    ...readPortalSourceFiles("./packages/sdkwork-cloudrouter-pc-admin-rtc/src/i18n/")
      .map(includeI18nLocaleContext),
    // The Smart Hardware Center owns its translation bundle in-package.
    ...readPortalSourceFiles("./packages/sdkwork-cloudrouter-pc-admin-hardware/src/i18n/")
      .map(includeI18nLocaleContext),
    // The invite program owns its translation bundle in-package.
    ...readPortalSourceFiles("./packages/sdkwork-cloudrouter-pc-admin-invite/src/i18n/")
      .map(includeI18nLocaleContext),
    ...readPortalSourceFiles("./node_modules/@sdkwork/log-pc-admin-request-log/src/i18n/")
      .map(includeI18nLocaleContext),
  ].join("\n");
}

function findOrderedMatches(source: string, pattern: RegExp): string[] {
  return [...source.matchAll(pattern)].map((match) => match[1]);
}

function findObjectBlockAt(source: string, start: number): string {
  assert.notEqual(start, -1, "object block must be present");

  const openBrace = source.indexOf("{", start);
  assert.notEqual(openBrace, -1, "object block must open with a brace");

  let depth = 0;
  let quote: string | undefined;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;

  for (let index = openBrace; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];

    if (lineComment) {
      // i18n resources carry // comments whose prose may contain quotes or
      // braces; comment text must not drive the quote/brace scanner.
      if (char === "\n") {
        lineComment = false;
      }
      continue;
    }

    if (blockComment) {
      if (char === "*" && next === "/") {
        blockComment = false;
        index += 1;
      }
      continue;
    }

    if (!quote && char === "/" && next === "/") {
      lineComment = true;
      index += 1;
      continue;
    }

    if (!quote && char === "/" && next === "*") {
      blockComment = true;
      index += 1;
      continue;
    }

    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === quote) {
        quote = undefined;
      }
      continue;
    }

    if (char === "\"" || char === "'" || char === "`") {
      quote = char;
      continue;
    }

    if (char === "{") {
      depth += 1;
      continue;
    }

    if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(openBrace, index + 1);
      }
    }
  }

  assert.fail("object block must close");
}

function findObjectBlock(source: string, marker: string): string {
  const markerIndex = source.indexOf(marker);
  assert.notEqual(markerIndex, -1, `${marker} must be present`);
  return findObjectBlockAt(source, markerIndex);
}

function findI18nLocaleKeys(source: string, locale: string): Set<string> {
  const keys = new Set<string>();
  const localePattern = new RegExp(`\\b${locale}:\\s*\\{`, "g");

  for (const match of source.matchAll(localePattern)) {
    const localeSource = findObjectBlockAt(source, match.index ?? 0);
    for (const key of findOrderedMatches(localeSource, /["']([^"']+)["']\s*:/g)) {
      if (key.includes(".")) {
        keys.add(key);
      }
    }
  }

  return keys;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readAdminRegistrySource(): string {
  return readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-shell/src/adminModuleRegistry.ts");
}

function readAdminLayoutSource(): string {
  return readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-shell/src/AdminLayout.tsx");
}

function findAdminModuleDefinitionSource(source: string, moduleId: string): string {
  const match = source.match(
    new RegExp(`moduleBlock\\(\\{\\s*id:\\s*'${escapeRegExp(moduleId)}'[\\s\\S]*?\\n\\s*\\}\\),`),
  );
  assert.ok(match, `${moduleId} admin module definition must remain present`);
  return match[0];
}

function findAdminModuleMenuSource(source: string, moduleId: string): string {
  const match = source.match(
    new RegExp(`\\{\\s*moduleId:\\s*'${escapeRegExp(moduleId)}'[\\s\\S]*?\\n\\s*\\},(?=\\n\\s*\\{\\s*moduleId:|\\n\\s*\\];)`),
  );
  assert.ok(match, `${moduleId} admin menu module must remain present`);
  return match[0];
}

function findAdminMenuGroupSource(source: string, groupKey: string): string {
  const match = source.match(
    new RegExp(`groupBlock\\('${escapeRegExp(groupKey)}',\\s*\\[[\\s\\S]*?\\n\\s*\\]\\),`),
  );
  assert.ok(match, `${groupKey} admin menu group must remain present`);
  return match[0];
}

function authRuntimeSettingsFixture(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    accountScopePolicy: {
      personalLoginEnabled: true,
      enterpriseLoginEnabled: true,
      personalRegistrationEnabled: true,
      enterpriseRegistrationEnabled: false,
    },
    leftRailMode: "auto",
    loginMethods: ["password", "emailCode"],
    oauthLoginEnabled: true,
    oauthProviders: ["github"],
    oauthRegion: "overseas",
    qrLoginEnabled: true,
    qrLoginType: "official",
    wechat: {
      webLoginOrigin: "",
      officialAccount: {
        accountId: "1000000000000000001",
        displayName: "Service OA",
        appId: "wx-official",
        originalId: "gh_123",
      },
      miniProgram: {
        accountId: "1000000000000000002",
        displayName: "Service Mini",
        appId: "wx-mini",
        path: "pages/login/index",
        env: "release",
      },
    },
    sessionTtlDays: 30,
    sessionTtlDaysMax: 30,
    recoveryMethods: ["email"],
    registerMethods: ["email", "phone"],
    verificationPolicy: {
      emailCodeLoginEnabled: true,
      emailRegistrationVerificationRequired: false,
      phoneCodeLoginEnabled: false,
      phoneRegistrationVerificationRequired: true,
    },
    ...overrides,
  };
}

function installPortalAuthRedirectWindow({
  hash,
  hostname,
  pathname,
  replace,
  runtimeEnv,
  search,
  sessionAuthEvents,
}: {
  hash: string;
  hostname?: string;
  pathname: string;
  replace: (to: string) => void;
  runtimeEnv?: Record<string, string>;
  search: string;
  sessionAuthEvents?: Array<Record<string, unknown>>;
}): () => void {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      __CLOUDROUTER_ENV__: runtimeEnv,
      addEventListener: () => {},
      dispatchEvent: (event: Event) => {
        if (
          sessionAuthEvents
          && event instanceof CustomEvent
          && event.type === "sdkwork:session-auth-unauthorized"
        ) {
          sessionAuthEvents.push(event.detail as Record<string, unknown>);
        }
        return true;
      },
      // §6.3 base-url resolution reads the page protocol/port alongside the
      // hostname, so the stub location carries the full browser location shape.
      location: {
        hash,
        hostname,
        pathname,
        port: "",
        protocol: "https:",
        replace,
        search,
      },
      removeEventListener: () => {},
    },
  });
  return () => {
    if (descriptor) {
      Object.defineProperty(globalThis, "window", descriptor);
      return;
    }
    delete (globalThis as { window?: unknown }).window;
  };
}

function createPortalSessionStorageHarness(): { openNewTab: () => void; restore: () => void } {
  const localStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const sessionStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  const localStore = new Map<string, string>();
  const createStorage = (store: Map<string, string>) => ({
    getItem: (key: string) => store.get(key) ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  });
  const installSessionStorage = (store: Map<string, string>) => {
    Object.defineProperty(globalThis, "sessionStorage", {
      configurable: true,
      value: createStorage(store),
    });
  };

  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: createStorage(localStore),
  });
  installSessionStorage(new Map<string, string>());

  return {
    openNewTab: () => {
      installSessionStorage(new Map<string, string>());
    },
    restore: () => {
      if (localStorageDescriptor) {
        Object.defineProperty(globalThis, "localStorage", localStorageDescriptor);
      } else {
        delete (globalThis as { localStorage?: unknown }).localStorage;
      }
      if (sessionStorageDescriptor) {
        Object.defineProperty(globalThis, "sessionStorage", sessionStorageDescriptor);
      } else {
        delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
      }
    },
  };
}

let freshAppSessionTokenModuleImportIndex = 0;

async function importFreshAppSessionTokenModule(): Promise<typeof import("./packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts")> {
  freshAppSessionTokenModuleImportIndex += 1;
  return import(`./packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts?fresh=${freshAppSessionTokenModuleImportIndex}`);
}

test("portal exposes appbase auth routes as standalone React routes", () => {
  const appSource = readPortalFile("./src/App.tsx");
  const shellSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-shell/src/AppShellLayout.tsx");
  const authRouteSource = readPortalFile("./src/auth/CloudRouterAuthRoutes.tsx");
  const authShellSource = readPortalFile("./src/auth/CloudRouterAuthShell.tsx");
  const authAppearanceSource = readPortalFile("./src/auth/cloudRouterAuthAppearance.ts");
  const indexCssSource = readPortalFile("./src/index.css") + readPortalFile("./src/styles/feature.css");

  assert.match(appSource, /lazyRoute\(\(\) => import\('\.\/auth\/CloudRouterAuthRoutes'\), 'CloudRouterAuthRoutes'\)/);
  assert.match(appSource, /<Route path="\/auth\/\*" element=\{<PortalAuthenticatedAuthRouteGuard><CloudRouterAuthRoutes \/><\/PortalAuthenticatedAuthRouteGuard>\} \/>/);
  assert.match(appSource, /PortalAuthenticatedAuthRouteGuard/);
  assert.match(shellSource, /pathname\.startsWith\('\/auth'\)/);
  assert.match(shellSource, /sdkwork-auth-route-fallback sdkwork-cloudrouter-auth-route-fallback fixed inset-0 z-\[60\] h-\[100dvh\] min-h-\[100dvh\]/);
  assert.doesNotMatch(appSource, /CloudRouterAuthOAuthCallbackRoute/);
  assert.doesNotMatch(appSource, /<Route path="\/auth\/login"/);
  assert.doesNotMatch(appSource, /<Route path="\/auth\/register"/);
  assert.doesNotMatch(appSource, /<Route path="\/auth\/forgot-password"/);
  assert.doesNotMatch(appSource, /<Route path="\/auth\/oauth\/callback\/:provider"/);
  assert.match(authRouteSource, /from '@sdkwork\/auth-pc-react'/);
  assert.match(authRouteSource, /SdkworkIamAuthRoutes/);
  assert.match(authRouteSource, /CloudRouterAuthShell/);
  assert.match(authRouteSource, /resolveCloudRouterAuthAppearance/);
  assert.match(authRouteSource, /appearance=\{resolveCloudRouterAuthAppearance\(\)\}/);
  assert.match(authRouteSource, /viewportMode="flow"/);
  // Auth pages carry the operator's `/admin/site` brand instead of the shared
  // IAM identity the auth package ships with.
  assert.match(authRouteSource, /useSiteBranding/);
  assert.match(authRouteSource, /brand=\{brand\}/);
  assert.match(authRouteSource, /CloudRouterAuthShell brand=\{brand\}/);
  assert.match(authShellSource, /sdkwork-cloudrouter-auth-header-logo/);
  assert.match(authShellSource, /brandLogoUrl/);
  assert.match(authShellSource, /sdkwork-cloudrouter-auth-active/);
  assert.match(indexCssSource, /html\.sdkwork-cloudrouter-auth-active/);
  assert.match(indexCssSource, /position: fixed;/);
  assert.match(authRouteSource, /className="!bg-transparent"/);
  assert.match(authShellSource, /sdkwork-cloudrouter-auth-shell/);
  assert.match(authAppearanceSource, /sdkwork-cloudrouter-auth-aside-panel/);
  assert.match(authAppearanceSource, /var\(--sdkwork-cloudrouter-auth-content-text\)/);
  assert.match(indexCssSource, /\.sdkwork-cloudrouter-auth-shell \{/);
  assert.match(indexCssSource, /@source "\.\.\/\.\.\/\.\.\/\.\.\/sdkwork-iam\/apps\/sdkwork-iam-pc\/packages\/sdkwork-auth-pc-react\/src"/);
  assert.match(authRouteSource, /from 'react-i18next'/);
  assert.match(authRouteSource, /const \{ i18n \} = useTranslation\(\)/);
  assert.doesNotMatch(authRouteSource, /SDKWORK_AUTH_I18N_CATALOG/);
  assert.doesNotMatch(authRouteSource, /SdkworkI18nProvider/);
  assert.doesNotMatch(authRouteSource, /SdkworkAuthPage/);
  assert.doesNotMatch(authRouteSource, /SdkworkAuthOAuthCallbackPage/);
  assert.doesNotMatch(authRouteSource, /cloudRouterAuthController/);
  assert.match(authRouteSource, /from '\.\/cloudRouterAuthRuntime'/);
  assert.doesNotMatch(authRouteSource, /CloudRouterAuthOAuthCallbackRoute/);
  // The account surface is mounted at the portal auth base path. The component
  // passes the published constant rather than a literal, so the mount and the
  // published path can never drift apart.
  assert.match(authRouteSource, /basePath=\{CLOUD_ROUTER_AUTH_BASE_PATH\}/);
  assert.match(authRouteSource, /locale=\{i18n\.language\}/);
  assert.match(authRouteSource, /getRuntime=\{getCloudRouterAuthRuntime\}/);
  assert.match(authRouteSource, /homePath="\/"/);
  assert.match(authRouteSource, /AUTH_METHOD_UNAVAILABLE_MESSAGE/);
  assert.match(authRouteSource, /methodUnavailableMessage=\{AUTH_METHOD_UNAVAILABLE_MESSAGE\}/);
});

test("authenticated auth routes default to the portal home while preserving an explicit redirect", () => {
  assert.equal(
    resolvePortalAuthenticatedAuthRouteRedirect({
      location: { pathname: "/auth/login" },
    }),
    "/",
  );
  assert.equal(
    resolvePortalAuthenticatedAuthRouteRedirect({
      location: { pathname: "/auth/login", search: "?redirect=%2Fconsole%2Fdashboard" },
    }),
    "/console/dashboard",
  );
  // Nested `redirect=/auth/login?redirect=...` values are rejected regardless
  // of encoding depth instead of bouncing back through the login surface.
  assert.equal(
    resolvePortalAuthenticatedAuthRouteRedirect({
      location: {
        pathname: "/auth/login",
        search: "?redirect=%2Fauth%2Flogin%3Fredirect%3D%252Fconsole%252Fdashboard",
      },
    }),
    "/",
  );
  assert.equal(
    resolvePortalAuthenticatedAuthRouteRedirect({
      location: {
        pathname: "/auth/login",
        search: "?redirect=%25252Fauth%25252Flogin%25253Fredirect%25253D%25252Fconsole",
      },
    }),
    "/",
  );
});

test("cloud router auth controller reuses appbase runtime while preserving app SDK boundary", () => {
  const controllerSource = readPortalFile("./src/auth/cloudRouterAuthController.ts");
  const runtimeAdapterSource = readPortalFile("./src/auth/cloudRouterAuthRuntime.ts");
  const routeSource = readPortalFile("./src/auth/CloudRouterAuthRoutes.tsx");
  const configSource = readPortalFile("./src/auth/cloudRouterAuthConfig.ts");
  const settingsServiceSource = readPortalFile("./src/auth/cloudRouterAuthSettingsService.ts");
  const adminSettingsServiceSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-site/src/AuthSettingsService.ts");
  const iamRuntimeSource = readPortalFile("./packages/sdkwork-cloudroutes-pc-commons/src/iam-runtime.ts");
  const sdkClientsSource = readPortalFile("./packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts");

  assert.match(controllerSource, /createSdkworkIamRuntimeAuthController/);
  assert.match(controllerSource, /getCloudRouterAuthRuntime/);
  assert.doesNotMatch(controllerSource, /getCloudRouterIamRuntime/);
  assert.match(runtimeAdapterSource, /getCloudRouterIamRuntime/);
  assert.match(runtimeAdapterSource, /SdkworkIamRuntimeAuthRuntimeLike/);
  assert.match(runtimeAdapterSource, /getCloudRouterMessagingVerificationService/);
  assert.match(runtimeAdapterSource, /messaging:\s*getCloudRouterMessagingVerificationService\(\)/);
  assert.match(runtimeAdapterSource, /toIamRegistrationInput/);
  assert.match(runtimeAdapterSource, /toIamRefreshSessionInput/);
  assert.doesNotMatch(runtimeAdapterSource, /as unknown as/);
  assert.match(iamRuntimeSource, /createSdkworkAppbasePcAuthRuntime/);
  assert.match(iamRuntimeSource, /createAppbaseAppClient:\s*getSdkworkAppbaseAppSdkClient/);
  assert.match(iamRuntimeSource, /credentialEntry:\s*\{[\s\S]*prepareTokens:\s*prepareCloudRouterCredentialEntryTokens/u);
  assert.doesNotMatch(iamRuntimeSource, /wrapCredentialEntryClient|skipWrap/u);
  assert.match(iamRuntimeSource, /prepareTokens:\s*prepareCloudRouterCredentialEntryTokens/);
  assert.match(iamRuntimeSource, /bindCloudRouterIamSessionProjection/);
  assert.match(iamRuntimeSource, /patchCloudRouterIamContextStore/);
  assert.match(iamRuntimeSource, /readSession:\s*\(\)\s*=>\s*toPortalIamBridgeSession\(loadStoredAppSessionToken\(\)\)/);
  assert.match(iamRuntimeSource, /sdkClients:\s*\[/);
  assert.match(iamRuntimeSource, /getCloudRouterAppSdkClient\(\)/);
  assert.match(iamRuntimeSource, /getSdkworkDriveAppSdkClient\(\)/);
  assert.match(iamRuntimeSource, /getSdkworkGenerationsAppSdkClient\(\)/);
  assert.match(iamRuntimeSource, /getSdkworkMessagingAppSdkClient\(\)/);
  for (const capability of ['Account', 'Catalog', 'Membership', 'Order', 'Payment', 'Promotion']) {
    assert.match(iamRuntimeSource, new RegExp(`getSdkwork${capability}AppSdkClient\\(\\)`));
  }
  assert.match(sdkClientsSource, /from '@sdkwork\/iam-credential-entry'/);
  assert.match(sdkClientsSource, /prepareCredentialEntryTokens/);
  assert.match(sdkClientsSource, /from '@sdkwork\/drive-app-sdk'/);
  assert.match(sdkClientsSource, /createDriveAppClient/);
  assert.match(sdkClientsSource, /VITE_SDKWORK_DRIVE_APP_API_BASE_URL/);
  assert.match(sdkClientsSource, /VITE_SDKWORK_MESSAGING_APP_API_BASE_URL/);
  assert.match(iamRuntimeSource, /tokenManager,/);
  assert.equal((sdkClientsSource.match(/createTokenManager\(\)/g) ?? []).length, 1);
  assert.match(sdkClientsSource, /function buildAppConfig\(options: CloudRouterAppSdkClientOptions\): SdkworkAppConfig \{\s*return \{[\s\S]*?tokenManager:\s*resolveCloudRouterSdkTokenManager\(options\.tokenManager\)/);
  assert.match(sdkClientsSource, /function buildBackendConfig\(options: CloudRouterBackendSdkClientOptions\): SdkworkBackendConfig \{\s*return \{[\s\S]*?tokenManager:\s*resolveCloudRouterSdkTokenManager\(options\.tokenManager\)/);
  assert.match(sdkClientsSource, /function buildAppbaseAppConfig\(options: SdkworkAppbaseAppSdkClientOptions\): SdkworkAppbaseAppConfig \{\s*return \{[\s\S]*?tokenManager:\s*resolveCloudRouterSdkTokenManager\(options\.tokenManager\)/);
  assert.match(sdkClientsSource, /function buildMessagingAppConfig\(options: SdkworkMessagingAppSdkClientOptions\): MessagingAppConfig \{\s*return \{[\s\S]*?tokenManager:\s*resolveCloudRouterSdkTokenManager\(options\.tokenManager\)/);
  assert.doesNotMatch(sdkClientsSource, /Messaging App SDK requires/);
  assert.match(sdkClientsSource, /function resolveRequiredMessagingAppBaseUrl\([\s\S]*?\?\? APP_API_PREFIX/u);
  assert.match(sdkClientsSource, /function buildGenerationsAppConfig\(options: SdkworkGenerationsAppSdkClientOptions\): SdkworkGenerationsAppConfig \{\s*return \{[\s\S]*?tokenManager:\s*resolveCloudRouterSdkTokenManager\(options\.tokenManager\)/);
  // buildDriveAppConfig delegates to the shared buildDependencyAppConfig, which
  // owns the tokenManager: resolveCloudRouterSdkTokenManager(options.tokenManager) wiring.
  assert.match(sdkClientsSource, /function buildDriveAppConfig\(options: SdkworkDriveAppSdkClientOptions\): SdkworkDriveAppConfig \{\s*return buildDependencyAppConfig\(options, 'VITE_SDKWORK_DRIVE_APP_API_BASE_URL'\) as SdkworkDriveAppConfig;/);
  assert.match(sdkClientsSource, /function buildDependencyAppConfig\([\s\S]*?tokenManager:\s*resolveCloudRouterSdkTokenManager\(options\.tokenManager\)/);
  assert.doesNotMatch(sdkClientsSource, /DomainTransport|BackendDomainDependencyOverlay|facade\.catalog\.spus/);
  assert.doesNotMatch(sdkClientsSource, /authToken:\s*options\.authToken/);
  assert.doesNotMatch(sdkClientsSource, /accessToken:\s*options\.accessToken/);
  assert.doesNotMatch(sdkClientsSource, /getStoredAppSessionAuthToken\(\)/);
  assert.doesNotMatch(sdkClientsSource, /getStoredAppSessionAccessToken\(\)/);
  assert.doesNotMatch(sdkClientsSource, /interface CloudRouterAiSdkClientOptions \{[\s\S]*?(?:authToken|accessToken)\?: string/);
  assert.doesNotMatch(iamRuntimeSource, /getCloudRouterAiSdkClient\(\)/);
  assert.doesNotMatch(iamRuntimeSource, /getCloudRouterBackendSdkClient\(\)/);
  assert.doesNotMatch(iamRuntimeSource, /getSdkworkAppbaseBackendSdkClient\(\)/);
  assert.doesNotMatch(iamRuntimeSource, /createIamAppSdkAdapter/);
  assert.doesNotMatch(iamRuntimeSource, /createIamBackendSdkAdapter/);
  assert.doesNotMatch(iamRuntimeSource, /from '@sdkwork\/iam-sdk-adapter'/);
  assert.doesNotMatch(iamRuntimeSource, /app:\s*createIamAppSdkAdapter/);
  assert.doesNotMatch(iamRuntimeSource, /app:\s*getCloudRouterAppSdkClient\(\)/);
  assert.doesNotMatch(controllerSource, /createSdkworkAuthController/);
  assert.doesNotMatch(controllerSource, /createSdkworkLocalAuthService/);
  assert.doesNotMatch(controllerSource, /\.service\.auth\.sessions\.create/);
  assert.doesNotMatch(controllerSource, /\.service\.auth\.sessions\.current\.retrieve/);
  assert.doesNotMatch(controllerSource, /\.service\.auth\.sessions\.current\.delete/);
  assert.doesNotMatch(controllerSource, /\.service\.auth\.passwordResetRequests\.create/);
  assert.doesNotMatch(controllerSource, /\.service\.auth\.passwordResets\.create/);
  assert.doesNotMatch(controllerSource, /\.service\.auth\.verificationCodes\.create/);
  assert.doesNotMatch(controllerSource, /\.service\.auth\.verificationCodes\.verify/);
  assert.doesNotMatch(controllerSource, /\.service\.iam\.users\.current\.retrieve/);
  assert.doesNotMatch(controllerSource, /export async function login\(input: SdkworkAuthLoginInput\): Promise<SdkworkAuthSession>/);
  assert.doesNotMatch(controllerSource, /signIn: login/);
  assert.doesNotMatch(controllerSource, /loadStoredAppSessionToken/);
  assert.doesNotMatch(controllerSource, /storeAppSessionFromResult/);
  assert.doesNotMatch(controllerSource, /resetCloudRouterSdkClients/);
  assert.doesNotMatch(controllerSource, /clearAppSession/);
  assert.doesNotMatch(controllerSource, /function normalizeOptionalAuthScalar\(value: unknown\): string \| undefined/);
  assert.doesNotMatch(controllerSource, /function normalizeRequiredString\(fieldName: string, value: unknown\): string/);
  assert.doesNotMatch(controllerSource, /AUTH_CONTRACT_GAP_ERROR_MESSAGE/);
  assert.doesNotMatch(controllerSource, /throwAuthContractGap/);
  assert.doesNotMatch(controllerSource, /Cloud Router app API contract does not expose password login/);
  assert.doesNotMatch(controllerSource, /getCloudRouterAppSdkClient\(\)\.auth\.login/);
  assert.doesNotMatch(controllerSource, /auth\.createAppSession/);
  assert.doesNotMatch(controllerSource, /getCloudRouterAppSdkClient\(\)\.user\.fetchUserProfile/);
  assert.doesNotMatch(controllerSource, /\bfetch\s*\(/);
  assert.doesNotMatch(controllerSource, /\baxios\b/);
  assert.doesNotMatch(controllerSource, /\/app\/v3\/api/);
  assert.doesNotMatch(
    runtimeAdapterSource,
    /\bfetch\s*\(|\baxios\b|['"]Authorization['"]|\bAuthorization\s*:|['"]Access-Token['"]/,
  );
  assert.equal(existsSync(new URL("./src/auth/corePcReactCompat.ts", import.meta.url)), false);
  assert.match(routeSource, /SdkworkIamAuthRoutes/);
  assert.match(routeSource, /getCloudRouterAuthRuntime/);
  assert.match(routeSource, /from '\.\/cloudRouterAuthRuntime'/);
  assert.doesNotMatch(routeSource, /cloudRouterAuthController/);
  assert.match(routeSource, /useCloudRouterAuthRuntimeConfig/);
  assert.match(routeSource, /runtimeConfig=\{runtimeConfig\}/);
  assert.doesNotMatch(routeSource, /const cloudRouterAuthRuntimeConfig/);
  assert.match(routeSource, /appearance=\{resolveCloudRouterAuthAppearance\(\)\}/);
  assert.match(routeSource, /CloudRouterAuthShell/);
  assert.match(configSource, /DEFAULT_CLOUD_ROUTER_AUTH_RUNTIME_CONFIG/);
  assert.match(configSource, /leftRailMode:\s*'highlights-only'/);
  assert.match(configSource, /loginMethods:\s*\['password'\]/);
  assert.match(configSource, /oauthLoginEnabled:\s*false/);
  assert.match(configSource, /oauthProviders:\s*\[\]/);
  assert.doesNotMatch(configSource, /oauthProviders:\s*\[[^\]]*'tiktok'/);
  assert.doesNotMatch(configSource, /oauthProviders:\s*\[[^\]]*'google'/);
  assert.doesNotMatch(configSource, /oauthProviders:\s*\[[^\]]*'github'/);
  assert.match(configSource, /qrLoginEnabled:\s*true/);
  // A configuration read that fails must not silently remove registration:
  // the fallback advertises the platform's default channels, and the IAM
  // registration endpoint still enforces the saved policy on submit.
  assert.match(configSource, /registerMethods:\s*\['username', 'email', 'phone'\]/);
  // Both account types may register by default; the saved policy overrides
  // this as soon as it loads.
  assert.match(configSource, /enterpriseRegistrationEnabled:\s*true/);
  assert.match(configSource, /recoveryMethods:\s*\['email', 'phone'\]/);
  assert.match(configSource, /fetchCloudRouterAuthRuntimeSettings/);
  assert.doesNotMatch(configSource, /fetchCloudRouterAuthSettings/);
  assert.match(settingsServiceSource, /getCloudRouterAppSdkClient/);
  assert.match(settingsServiceSource, /\.iam\.auth\.runtime\.retrieve\(\)/);
  // The IAM runtime endpoint supplies the server-resolved login entry
  // (SSO/local) and the per-application account-scope policy; the legacy
  // login-method switches still come from the CloudRouter auth runtime
  // document above. Native-application authorization resolves the relying
  // party's deployed application through the client_id query parameter.
  assert.match(settingsServiceSource, /\.system\.iam\.runtime\.retrieve\(\)/);
  assert.match(settingsServiceSource, /system\/iam\/runtime\?client_id=/);
  assert.match(routeSource, /resolveCloudRouterAuthClientIdForLocation/);
  assert.match(routeSource, /sessionStorage\.setItem\(CLOUD_ROUTER_OAUTH_CLIENT_ID_STORAGE_KEY/);
  assert.match(runtimeAdapterSource, /appendCloudRouterOAuthTargetQuery/);
  assert.match(settingsServiceSource, /\.system\.iam\.verificationPolicy\.retrieve\(\)/);
  assert.doesNotMatch(settingsServiceSource, /\.auth\.runtimeSettings/);
  assert.doesNotMatch(settingsServiceSource, /\.auth\.verificationPolicy/);
  assert.match(adminSettingsServiceSource, /getCloudRouterBackendSdkClient/);
  assert.match(adminSettingsServiceSource, /\.system\.auth\.settings\.retrieve\(\)/);
  assert.match(adminSettingsServiceSource, /\.system\.auth\.settings\.update\(input/);
  assert.match(configSource, /emailRegistrationVerificationRequired:\s*false/);
  assert.match(configSource, /phoneRegistrationVerificationRequired:\s*false/);
  assert.doesNotMatch(configSource, /\bfetch\s*\(/);
  assert.doesNotMatch(configSource, /\baxios\b/);
  assert.doesNotMatch(configSource, /\/backend\/v3\/api\/system\/auth\/settings/);
  assert.doesNotMatch(settingsServiceSource, /\bfetch\s*\(/);
  assert.doesNotMatch(settingsServiceSource, /\baxios\b/);
  assert.doesNotMatch(settingsServiceSource, /\/backend\/v3\/api\/system\/auth\/settings/);
  assert.doesNotMatch(adminSettingsServiceSource, /\bfetch\s*\(/);
  assert.doesNotMatch(adminSettingsServiceSource, /\baxios\b/);
  assert.doesNotMatch(adminSettingsServiceSource, /\/backend\/v3\/api\/system\/auth\/settings/);
  assert.match(routeSource, /AUTH_METHOD_UNAVAILABLE_MESSAGE/);
  assert.match(routeSource, /methodUnavailableMessage=\{AUTH_METHOD_UNAVAILABLE_MESSAGE\}/);
  assert.doesNotMatch(routeSource, /surfaceAppearance/);
  assert.doesNotMatch(configSource, /leftRailMode:\s*'qr-only'/);
});

test("messaging verification adapter maps IAM inputs to generated SDK requests", async () => {
  const now = Date.parse("2026-08-02T10:00:00.000Z");
  const createCalls: Array<{
    body: any;
    params: { idempotencyKey: string };
  }> = [];
  const verifyCalls: Array<{
    body: any;
    params: { idempotencyKey: string };
  }> = [];
  const client = {
    create: async (body: any, params: { idempotencyKey: string }) => {
      createCalls.push({ body, params });
      return {
        codeId: "challenge-1",
        expiresAt: "2026-08-02T10:05:00.000Z",
        requestId: "request-create-1",
        status: "pending" as const,
      };
    },
    verify: async (body: any, params: { idempotencyKey: string }) => {
      verifyCalls.push({ body, params });
      return {
        requestId: "request-verify-1",
        status: "verified" as const,
        verified: true,
      };
    },
  };
  const service = createCloudRouterMessagingVerificationService({
    getClient: () => client,
    now: () => now,
  });

  await service.verificationCodes.create({
    scene: "RESET_PASSWORD",
    target: "  ADA@EXAMPLE.TEST  ",
    verifyType: "EMAIL",
  });
  const verification = await service.verificationCodes.verify({
    code: " 123456 ",
    scene: "RESET_PASSWORD",
    target: "ada@example.test",
    verifyType: "EMAIL",
  });

  assert.deepEqual(createCalls[0]?.body, {
    channel: "email",
    sceneCode: "RESET_PASSWORD",
    target: "ada@example.test",
  });
  assert.match(
    createCalls[0]?.params.idempotencyKey ?? "",
    /^messaging-verification-code-create-[0-9a-f-]{36}$/u,
  );
  assert.deepEqual(verifyCalls[0]?.body, {
    code: "123456",
    codeId: "challenge-1",
  });
  assert.match(
    verifyCalls[0]?.params.idempotencyKey ?? "",
    /^messaging-verification-code-verify-[0-9a-f-]{36}$/u,
  );
  assert.equal(verification.verified, true);
});

test("messaging verification adapter replaces an older challenge for the same IAM target", async () => {
  let createCount = 0;
  const verifiedCodeIds: string[] = [];
  const service = createCloudRouterMessagingVerificationService({
    getClient: () => ({
      create: async (..._args: unknown[]) => {
        createCount += 1;
        return {
          codeId: `challenge-${createCount}`,
          expiresAt: "2026-08-02T10:05:00.000Z",
          requestId: `request-create-${createCount}`,
          status: "pending" as const,
        };
      },
      verify: async (body: any, ..._args: unknown[]) => {
        verifiedCodeIds.push(String(body.codeId));
        return {
          requestId: "request-verify",
          status: "verified" as const,
          verified: true,
        };
      },
    }),
    now: () => Date.parse("2026-08-02T10:00:00.000Z"),
  });
  const target = {
    scene: "REGISTER",
    target: "+15555550123",
    verifyType: "PHONE",
  };

  await service.verificationCodes.create(target);
  await service.verificationCodes.create(target);
  await service.verificationCodes.verify({ ...target, code: "123456" });

  assert.deepEqual(verifiedCodeIds, ["challenge-2"]);
});

test("messaging verification adapter rejects a superseded concurrent create response", async () => {
  type ChallengeResponse = {
    codeId: string;
    expiresAt: string;
    requestId: string;
    status: "pending";
  };
  let createCount = 0;
  let resolveFirstCreate: ((response: ChallengeResponse) => void) | undefined;
  const firstCreateResult = new Promise<ChallengeResponse>((resolve) => {
    resolveFirstCreate = resolve;
  });
  const verifiedCodeIds: string[] = [];
  const service = createCloudRouterMessagingVerificationService({
    getClient: () => ({
      create: async (..._args: unknown[]) => {
        createCount += 1;
        if (createCount === 1) {
          return firstCreateResult;
        }
        return {
          codeId: "concurrent-2",
          expiresAt: "2026-08-02T10:05:00.000Z",
          requestId: "request-create-2",
          status: "pending" as const,
        };
      },
      verify: async (body: any, ..._args: unknown[]) => {
        verifiedCodeIds.push(String(body.codeId));
        return {
          requestId: "request-verify",
          status: "verified" as const,
          verified: true,
        };
      },
    }),
    now: () => Date.parse("2026-08-02T10:00:00.000Z"),
  });
  const target = {
    scene: "REGISTER",
    target: "concurrent@example.test",
    verifyType: "EMAIL",
  };

  const firstCreate = service.verificationCodes.create(target);
  await service.verificationCodes.create(target);
  resolveFirstCreate?.({
    codeId: "concurrent-1",
    expiresAt: "2026-08-02T10:05:00.000Z",
    requestId: "request-create-1",
    status: "pending",
  });

  await assert.rejects(firstCreate, /superseded by a newer request/u);
  await service.verificationCodes.verify({ ...target, code: "123456" });
  assert.deepEqual(verifiedCodeIds, ["concurrent-2"]);
});

test("messaging verification adapter rejects expired challenges without calling the SDK", async () => {
  let now = Date.parse("2026-08-02T10:00:00.000Z");
  let verifyCalls = 0;
  const service = createCloudRouterMessagingVerificationService({
    getClient: () => ({
      create: async (..._args: unknown[]) => ({
        codeId: "expiring-challenge",
        expiresAt: "2026-08-02T10:00:01.000Z",
        requestId: "request-create",
        status: "pending" as const,
      }),
      verify: async (body: any, ..._args: unknown[]) => {
        verifyCalls += 1;
        return {
          requestId: "request-verify",
          status: "verified" as const,
          verified: true,
        };
      },
    }),
    now: () => now,
  });
  const target = {
    scene: "LOGIN",
    target: "ada@example.test",
    verifyType: "EMAIL",
  };

  await service.verificationCodes.create(target);
  now += 2_000;

  await assert.rejects(
    service.verificationCodes.verify({ ...target, code: "123456" }),
    /No active messaging verification challenge/u,
  );
  assert.equal(verifyCalls, 0);
});

test("messaging verification adapter bounds retained challenge memory", async () => {
  let createCount = 0;
  const verifiedCodeIds: string[] = [];
  const service = createCloudRouterMessagingVerificationService({
    getClient: () => ({
      create: async (..._args: unknown[]) => {
        createCount += 1;
        return {
          codeId: `bounded-${createCount}`,
          expiresAt: "2026-08-02T10:05:00.000Z",
          requestId: `request-create-${createCount}`,
          status: "pending" as const,
        };
      },
      verify: async (body: any, ..._args: unknown[]) => {
        verifiedCodeIds.push(String(body.codeId));
        return {
          requestId: `request-verify-${verifiedCodeIds.length}`,
          status: "verified" as const,
          verified: true,
        };
      },
    }),
    maxChallenges: 2,
    now: () => Date.parse("2026-08-02T10:00:00.000Z"),
  });
  const input = (target: string) => ({
    scene: "LOGIN",
    target,
    verifyType: "EMAIL",
  });

  await service.verificationCodes.create(input("first@example.test"));
  await service.verificationCodes.create(input("second@example.test"));
  await service.verificationCodes.create(input("third@example.test"));

  await assert.rejects(
    service.verificationCodes.verify({ ...input("first@example.test"), code: "123456" }),
    /No active messaging verification challenge/u,
  );
  await service.verificationCodes.verify({ ...input("second@example.test"), code: "123456" });
  await service.verificationCodes.verify({ ...input("third@example.test"), code: "123456" });
  assert.deepEqual(verifiedCodeIds, ["bounded-2", "bounded-3"]);
});

test("auth runtime config applies backend IAM settings without tenant or organization being required", () => {
  const config = mergeCloudRouterAuthRuntimeConfig(authRuntimeSettingsFixture());

  assert.equal(config.leftRailMode, "auto");
  assert.deepEqual(config.loginMethods, ["password", "emailCode"]);
  assert.equal(config.oauthLoginEnabled, true);
  assert.deepEqual(config.oauthProviders, ["github"]);
  assert.equal(config.oauthProviderRegion, "overseas");
  assert.equal(config.qrLoginEnabled, true);
  assert.equal("qrLoginType" in config, false);
  assert.deepEqual(config.recoveryMethods, ["email"]);
  assert.deepEqual(config.registerMethods, ["email", "phone"]);
  assert.deepEqual(config.verificationPolicy, {
    emailCodeLoginEnabled: true,
    emailRegistrationVerificationRequired: false,
    phoneCodeLoginEnabled: false,
    phoneRegistrationVerificationRequired: true,
  });
  assert.equal(DEFAULT_CLOUD_ROUTER_AUTH_RUNTIME_CONFIG.qrLoginEnabled, true);
  assert.equal(DEFAULT_CLOUD_ROUTER_AUTH_RUNTIME_CONFIG.verificationPolicy?.emailRegistrationVerificationRequired, false);
});

test("auth runtime config carries IAM SSO state alongside the legacy login switches", () => {
  const base = mergeCloudRouterAuthRuntimeConfig(authRuntimeSettingsFixture());
  const resolved = mergeCloudRouterAuthLoginEntry(base, {
    auth: {
      loginEntry: {
        state: "SSO",
        policyRevision: "3",
        ssoAuthorityId: "authority-1",
        ssoAuthorityRevision: "7",
        ssoLoginOrigin: "https://sso.example.com",
      },
    },
  });

  assert.deepEqual(resolved.loginEntry, {
    state: "SSO",
    policyRevision: "3",
    ssoAuthorityId: "authority-1",
    ssoAuthorityRevision: "7",
    ssoLoginOrigin: "https://sso.example.com",
  });
  assert.deepEqual(resolved.loginMethods, base.loginMethods);
  assert.equal(resolved.oauthLoginEnabled, base.oauthLoginEnabled);
});

test("auth runtime config keeps legacy local login when IAM omits or cannot supply loginEntry", () => {
  const base = mergeCloudRouterAuthRuntimeConfig(authRuntimeSettingsFixture());
  assert.equal(mergeCloudRouterAuthLoginEntry(base, undefined).loginEntry, undefined);
  assert.equal(mergeCloudRouterAuthLoginEntry(base, { auth: {} }).loginEntry, undefined);
  assert.equal(
    mergeCloudRouterAuthLoginEntry(base, { auth: { loginEntry: { state: "UNKNOWN" } } }).loginEntry,
    undefined,
  );
  assert.deepEqual(
    mergeCloudRouterAuthLoginEntry(base, {
      data: { auth: { loginEntry: { state: "LOCAL", policyRevision: "0" } } },
    }).loginEntry,
    { state: "LOCAL", policyRevision: "0" },
  );
});

test("auth runtime config carries the personal and enterprise account switches", () => {
  const config = mergeCloudRouterAuthRuntimeConfig(authRuntimeSettingsFixture({
    accountScopePolicy: {
      personalLoginEnabled: false,
      enterpriseLoginEnabled: true,
      personalRegistrationEnabled: false,
      enterpriseRegistrationEnabled: true,
    },
  }));

  assert.deepEqual(config.accountScopePolicy, {
    personalLoginEnabled: false,
    enterpriseLoginEnabled: true,
    personalRegistrationEnabled: false,
    enterpriseRegistrationEnabled: true,
  });
});

test("auth runtime config lets IAM's per-application account policy override the legacy deployment switches", () => {
  const base = mergeCloudRouterAuthRuntimeConfig(authRuntimeSettingsFixture({
    accountScopePolicy: {
      personalLoginEnabled: true,
      enterpriseLoginEnabled: true,
      personalRegistrationEnabled: true,
      enterpriseRegistrationEnabled: true,
    },
  }));
  const resolved = mergeCloudRouterAuthLoginEntry(base, {
    data: {
      accountScopePolicy: {
        personalLoginEnabled: false,
        enterpriseLoginEnabled: true,
        personalRegistrationEnabled: false,
        enterpriseRegistrationEnabled: true,
      },
      auth: {
        loginEntry: { state: "LOCAL", policyRevision: "2" },
      },
    },
  });

  assert.deepEqual(resolved.accountScopePolicy, {
    personalLoginEnabled: false,
    enterpriseLoginEnabled: true,
    personalRegistrationEnabled: false,
    enterpriseRegistrationEnabled: true,
  });
  assert.deepEqual(resolved.loginEntry, { state: "LOCAL", policyRevision: "2" });
  assert.deepEqual(resolved.loginMethods, base.loginMethods);
});

test("auth runtime config keeps the legacy account policy when IAM's policy is malformed", () => {
  const base = mergeCloudRouterAuthRuntimeConfig(authRuntimeSettingsFixture());
  const resolved = mergeCloudRouterAuthLoginEntry(base, {
    auth: {
      accountScopePolicy: { personalLoginEnabled: "yes" },
    },
  });

  assert.deepEqual(resolved.accountScopePolicy, base.accountScopePolicy);
});

test("auth runtime config resolves the OAuth relying party client id from the authorize query", () => {
  assert.equal(resolveCloudRouterAuthClientId("?client_id=birdcoder&state=s"), "birdcoder");
  assert.equal(resolveCloudRouterAuthClientId("client_id=birdcoder"), "birdcoder");
  assert.equal(resolveCloudRouterAuthClientId("?client_id=%20%20"), undefined);
  assert.equal(resolveCloudRouterAuthClientId("?oauthAuthorizationStateId=state-1"), undefined);
});

test("auth runtime config keeps the OAuth client id across third-party callbacks", () => {
  assert.equal(isCloudRouterOAuthLocation("/oauth/callback/github"), true);
  assert.equal(isCloudRouterOAuthLocation("/iam/v3/oauth/authorize"), true);
  assert.equal(isCloudRouterOAuthLocation("/auth/login"), false);
  assert.equal(resolveCloudRouterAuthClientIdForLocation({
    pathname: "/oauth/callback/github",
    search: "?oauthAuthorizationStateId=state-1",
    storedClientId: "birdcoder",
  }), "birdcoder");
  assert.equal(resolveCloudRouterAuthClientIdForLocation({
    pathname: "/iam/oauth/authorize",
    search: "?client_id=other-app",
    storedClientId: "birdcoder",
  }), "other-app");
  assert.equal(resolveCloudRouterAuthClientIdForLocation({
    pathname: "/auth/login",
    search: "",
    storedClientId: "birdcoder",
  }), undefined);
});

test("hosted OAuth credential requests carry the relying party selector", () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      location: {
        pathname: "/oauth/callback/github",
        search: "?oauthAuthorizationStateId=state-1",
      },
      sessionStorage: {
        getItem: (key: string) =>
          key === CLOUD_ROUTER_OAUTH_CLIENT_ID_STORAGE_KEY ? "birdcoder" : null,
        setItem: () => {},
      },
    },
  });
  try {
    assert.equal(
      appendCloudRouterOAuthTargetQuery("/app/v3/api/auth/sessions"),
      "/app/v3/api/auth/sessions?oauth_client_id=birdcoder",
    );
    assert.equal(
      appendCloudRouterOAuthTargetQuery("/app/v3/api/auth/sessions?x=1"),
      "/app/v3/api/auth/sessions?x=1&oauth_client_id=birdcoder",
    );
    assert.equal(
      appendCloudRouterOAuthTargetQuery("/app/v3/api/system/iam/verification_policy"),
      "/app/v3/api/system/iam/verification_policy?oauth_client_id=birdcoder",
    );
    assert.equal(
      appendCloudRouterOAuthTargetQuery("/app/v3/api/iam/users"),
      "/app/v3/api/iam/users",
    );
    assert.equal(
      appendCloudRouterOAuthTargetQuery("/app/v3/api/auth/sessions?oauth_client_id=existing"),
      "/app/v3/api/auth/sessions?oauth_client_id=existing",
    );
  } finally {
    if (descriptor) {
      Object.defineProperty(globalThis, "window", descriptor);
    } else {
      delete (globalThis as { window?: unknown }).window;
    }
  }
});

test("auth runtime config accepts username registration and explicit flow disablement", () => {
  const config = mergeCloudRouterAuthRuntimeConfig(authRuntimeSettingsFixture({
    recoveryMethods: [],
    registerMethods: ["username"],
  }));

  assert.deepEqual(config.registerMethods, ["username"]);
  assert.deepEqual(config.recoveryMethods, []);
});

test("auth runtime config fails closed when backend omits required IAM runtime fields", () => {
  for (const [field, message] of [
    ["accountScopePolicy", /Auth accountScopePolicy is required/],
    ["leftRailMode", /Auth leftRailMode is required/],
    ["loginMethods", /Auth loginMethods are required/],
    ["oauthLoginEnabled", /Auth oauthLoginEnabled flag is required/],
    ["oauthProviders", /Auth oauthProviders are required/],
    ["qrLoginEnabled", /Auth qrLoginEnabled flag is required/],
    ["qrLoginType", /Auth qrLoginType is required/],
    ["recoveryMethods", /Auth recoveryMethods are required/],
    ["registerMethods", /Auth registerMethods are required/],
    ["verificationPolicy", /Auth verificationPolicy is required/],
  ] as const) {
    const settings = authRuntimeSettingsFixture();
    delete settings[field];
    assert.throws(
      () => mergeCloudRouterAuthRuntimeConfig(settings),
      message,
    );
  }
});

test("auth runtime config fails closed when backend returns unsupported IAM runtime options", () => {
  for (const [patch, message] of [
    [{ accountScopePolicy: { personalLoginEnabled: "yes" } }, /Auth personalLoginEnabled flag is required/],
    [{ leftRailMode: "banner-only" }, /Unsupported auth leftRailMode: banner-only/],
    [{ loginMethods: ["password", "magicLink"] }, /Unsupported auth loginMethods: magicLink/],
    [{ oauthRegion: "antarctica" }, /Unsupported auth oauthRegion: antarctica/],
    [{ qrLoginType: "wechat-work" }, /Unsupported auth qrLoginType: wechat-work/],
    [{ recoveryMethods: ["email", "totp"] }, /Unsupported auth recoveryMethods: totp/],
    [{ registerMethods: ["email", "totp"] }, /Unsupported auth registerMethods: totp/],
    [{ loginMethods: [] }, /Auth loginMethods are required/],
  ] as const) {
    assert.throws(
      () => mergeCloudRouterAuthRuntimeConfig(authRuntimeSettingsFixture(patch)),
      message,
    );
  }
});

test("auth runtime config validates backend QR login types without exposing a retired client field", () => {
  for (const qrLoginType of ["web", "official", "mini"] as const) {
    const config = mergeCloudRouterAuthRuntimeConfig(authRuntimeSettingsFixture({ qrLoginType }));
    assert.equal("qrLoginType" in config, false);
  }
  assert.equal("qrLoginType" in DEFAULT_CLOUD_ROUTER_AUTH_RUNTIME_CONFIG, false);
});

test("auth runtime config fails closed when backend omits verification policy flags", () => {
  for (const [field, message] of [
    ["emailCodeLoginEnabled", /Auth emailCodeLoginEnabled flag is required/],
    ["emailRegistrationVerificationRequired", /Auth emailRegistrationVerificationRequired flag is required/],
    ["phoneCodeLoginEnabled", /Auth phoneCodeLoginEnabled flag is required/],
    ["phoneRegistrationVerificationRequired", /Auth phoneRegistrationVerificationRequired flag is required/],
  ] as const) {
    const verificationPolicy = {
      emailCodeLoginEnabled: true,
      emailRegistrationVerificationRequired: false,
      phoneCodeLoginEnabled: false,
      phoneRegistrationVerificationRequired: true,
    } as Record<string, unknown>;
    delete verificationPolicy[field];

    assert.throws(
      () => mergeCloudRouterAuthRuntimeConfig(authRuntimeSettingsFixture({ verificationPolicy })),
      message,
    );
  }
});

test("cloud router app auth composes the appbase IAM OAuth dependency SDK without regenerating dependency transport", () => {
  const contractSource = readPortalFile("../../docs/schema-registry/frontend-field-contracts.yaml");
  const appOpenApiSource = readPortalFile("../../generated/openapi/cloudrouter-app-openapi.json");
  const backendOpenApiSource = readPortalFile("../../generated/openapi/cloudrouter-backend-openapi.json");
  const appSdkInputSource = readPortalFile("../../sdks/cloudrouter-app-sdk/openapi/cloudrouter-app-sdk.sdkgen.json");
  const appbaseAppOpenApiSource = readPortalFile("../../../sdkwork-iam/sdks/sdkwork-iam-app-sdk/openapi/sdkwork-iam-app-api.openapi.yaml");
  const appSdkAssemblySource = readPortalFile("../../sdks/cloudrouter-app-sdk/sdk-manifest.json");
  const appSdkComponentSource = readPortalFile("../../sdks/cloudrouter-app-sdk/specs/component.spec.json");
  const appSdkSource = readPortalFile("../../sdks/cloudrouter-app-sdk/cloudrouter-app-sdk-typescript/generated/server-openapi/src/sdk.ts");
  const backendSdkSystemSource = readPortalFile("../../sdks/cloudrouter-backend-sdk/cloudrouter-backend-sdk-typescript/generated/server-openapi/src/api/system.ts");
  const backendSdkIndexSource = readPortalFile("../../sdks/cloudrouter-backend-sdk/cloudrouter-backend-sdk-typescript/generated/server-openapi/src/sdk.ts");
  const backendSdkAuthSettingsUpdateSource = readPortalFile("../../sdks/cloudrouter-backend-sdk/cloudrouter-backend-sdk-typescript/generated/server-openapi/src/types/admin-auth-settings-update-request.ts");
  const adminCoreSdkSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-core/src/sdk/index.ts");
  const appSdkTypesSource = readPortalFile("../../sdks/cloudrouter-app-sdk/cloudrouter-app-sdk-typescript/generated/server-openapi/src/types/index.ts");
  const backendSdkTypesSource = readPortalFile("../../sdks/cloudrouter-backend-sdk/cloudrouter-backend-sdk-typescript/generated/server-openapi/src/types/index.ts");
  const appbaseAuthServiceSource = readPortalFile("../../../sdkwork-iam/apps/sdkwork-iam-pc/packages/sdkwork-auth-pc-react/src/auth-service.ts");
  const appbaseIamRuntimeSource = readPortalFile("../../../sdkwork-iam/apps/sdkwork-iam-pc/packages/sdkwork-auth-pc-react/src/auth-iam-runtime.ts");
  const appbaseIamSdkPortsSource = readPortalFile("../../../sdkwork-iam/apps/sdkwork-iam-common/packages/sdkwork-iam-sdk-ports/src/index.ts");
  const retiredProviderPlatformSnake = "open" + "_platform";
  const retiredProviderPlatformCamel = "open" + "Platform";
  const retiredQrNamespace = "qr" + "Auth";

  const iamAppbaseOperationIds = [
    "authorizationUrls.create",
    "sessions.create",
    "sessions.create",
    "sessions.current.retrieve",
    "sessions.current.update",
    "sessions.current.delete",
    "sessions.refresh",
    "passwordResetRequests.create",
    "passwordResets.create",
    "registrations.create",
    "iam.runtime.retrieve",
    "iam.verificationPolicy.retrieve",
    "users.current.retrieve",
  ] as const;

  for (const operationId of iamAppbaseOperationIds) {
    assert.match(appbaseAppOpenApiSource, new RegExp(`"operationId":\\s*"${operationId.replaceAll(".", "\\.")}"`));
  }
  assert.match(appbaseAppOpenApiSource, /"\/app\/v3\/api\/oauth\/authorization_urls"/);
  assert.match(appbaseAppOpenApiSource, /"\/app\/v3\/api\/oauth\/sessions"/);
  assert.doesNotMatch(contractSource, new RegExp(`/app/v3/api/${retiredProviderPlatformSnake}`));
  assert.doesNotMatch(contractSource, /api_path:\s*\/app\/v3\/api\/auth\/oauth_authorization_urls/);
  assert.doesNotMatch(contractSource, /api_path:\s*\/app\/v3\/api\/auth\/oauth_sessions/);
  assert.doesNotMatch(contractSource, /api_path:\s*\/app\/v3\/api\/auth\/qr_login_codes/);
  assert.match(appbaseAppOpenApiSource, /"\/app\/v3\/api\/auth\/sessions"/);
  assert.match(appbaseAppOpenApiSource, /"\/app\/v3\/api\/auth\/registrations"/);
  assert.match(contractSource, /operation_id:\s*auth\.settings\.retrieve/);
  assert.match(contractSource, /operation_id:\s*auth\.settings\.update/);
  assert.match(contractSource, /api_path:\s*\/backend\/v3\/api\/system\/auth\/settings/);
  assert.match(appbaseAppOpenApiSource, /"operationId":\s*"iam\.runtime\.retrieve"/);
  assert.match(appbaseAppOpenApiSource, /"\/app\/v3\/api\/system\/iam\/runtime"/);
  assert.match(appbaseAppOpenApiSource, /"operationId":\s*"iam\.verificationPolicy\.retrieve"/);
  assert.match(appbaseAppOpenApiSource, /"\/app\/v3\/api\/system\/iam\/verification_policy"/);
  assert.doesNotMatch(contractSource, /api_path:\s*\/app\/v3\/api\/auth\/runtime_settings/);
  assert.doesNotMatch(contractSource, /api_path:\s*\/app\/v3\/api\/auth\/verification_policy/);
  assert.match(adminCoreSdkSource, /emailRegistrationVerificationRequired:\s*boolean/);
  assert.match(adminCoreSdkSource, /phoneRegistrationVerificationRequired:\s*boolean/);
  assert.match(backendSdkAuthSettingsUpdateSource, /qrLoginType/);
  assert.match(backendSdkAuthSettingsUpdateSource, /wechat\?:/);
  assert.match(adminCoreSdkSource, /AdminAuthWechatOfficialAccount/);
  assert.match(adminCoreSdkSource, /AdminAuthWechatMiniProgram/);
  assert.match(appbaseAppOpenApiSource, /"\/app\/v3\/api\/auth\/password_reset_requests"/);
  assert.match(appbaseAppOpenApiSource, /"\/app\/v3\/api\/iam\/users\/current"/);
  assert.doesNotMatch(contractSource, /api_path:\s*\/app\/v3\/api\/auth\/login/);
  assert.doesNotMatch(contractSource, /api_path:\s*\/app\/v3\/api\/auth\/session\b/);

  const appOpenApi = JSON.parse(appOpenApiSource) as {
    paths?: Record<string, Record<string, { operationId?: string }>>;
    components?: { schemas?: Record<string, { properties?: Record<string, { enum?: string[]; minItems?: number }>; required?: string[] }>; securitySchemes?: Record<string, unknown> };
  };
  const appbaseAppOpenApi = JSON.parse(appbaseAppOpenApiSource) as {
    paths?: Record<string, Record<string, { operationId?: string }>>;
    components?: { schemas?: Record<string, { properties?: Record<string, { enum?: string[]; minItems?: number }>; required?: string[] }>; securitySchemes?: Record<string, unknown> };
  };
  const backendOpenApi = JSON.parse(backendOpenApiSource) as {
    paths?: Record<string, Record<string, { operationId?: string }>>;
    components?: { schemas?: Record<string, { properties?: Record<string, unknown>; required?: string[] }> };
  };
  const appSdkInput = JSON.parse(appSdkInputSource) as {
    paths?: Record<string, Record<string, { operationId?: string }>>;
  };
  const appSdkAssembly = JSON.parse(appSdkAssemblySource) as {
    sdkDependencies?: Array<{
      workspace?: string;
      generatedTransportImportPolicy?: string;
      packageByLanguage?: Record<string, string>;
    }>;
  };
  const appSdkComponent = JSON.parse(appSdkComponentSource) as {
    contracts?: {
      sdkDependencies?: Array<{
        workspace?: string;
        generatedTransportImportPolicy?: string;
        packageByLanguage?: Record<string, string>;
      }>;
    };
  };
  const appbaseOwnedAppRoutes = [
    ["/app/v3/api/oauth/authorization_urls", "post", "authorizationUrls.create"],
    ["/app/v3/api/oauth/sessions", "post", "sessions.create"],
    ["/app/v3/api/oauth/device_authorizations", "post", "deviceAuthorizations.create"],
    ["/app/v3/api/oauth/device_authorizations/{deviceAuthorizationId}", "get", "deviceAuthorizations.retrieve"],
    ["/app/v3/api/oauth/device_authorizations/{deviceAuthorizationId}/scans", "post", "deviceAuthorizations.scans.create"],
    ["/app/v3/api/oauth/device_authorizations/{deviceAuthorizationId}/password_completions", "post", "deviceAuthorizations.passwordCompletions.create"],
    ["/app/v3/api/auth/password_reset_requests", "post", "passwordResetRequests.create"],
    ["/app/v3/api/auth/password_resets", "post", "passwordResets.create"],
    ["/app/v3/api/auth/registrations", "post", "registrations.create"],
    ["/app/v3/api/auth/sessions", "post", "sessions.create"],
    ["/app/v3/api/auth/sessions/current", "delete", "sessions.current.delete"],
    ["/app/v3/api/auth/sessions/current", "get", "sessions.current.retrieve"],
    ["/app/v3/api/auth/sessions/current", "patch", "sessions.current.update"],
    ["/app/v3/api/auth/sessions/refresh", "post", "sessions.refresh"],
    ["/app/v3/api/iam/users/current", "get", "users.current.retrieve"],
    ["/app/v3/api/system/iam/runtime", "get", "iam.runtime.retrieve"],
    ["/app/v3/api/system/iam/verification_policy", "get", "iam.verificationPolicy.retrieve"],
  ] as const;

  for (const [path, method, operationId] of appbaseOwnedAppRoutes) {
    assert.equal(appbaseAppOpenApi.paths?.[path]?.[method]?.operationId, operationId);
    assert.equal(appSdkInput.paths?.[path], undefined, `cloudrouter app SDK input must not regenerate ${method.toUpperCase()} ${path}`);
  }
  assert.doesNotMatch(appOpenApiSource, new RegExp(`/app/v3/api/${retiredProviderPlatformSnake}`));
  assert.doesNotMatch(appSdkInputSource, new RegExp(`/app/v3/api/${retiredProviderPlatformSnake}`));
  assert.doesNotMatch(appSdkInputSource, /\/app\/v3\/api\/oauth\/authorization_urls/);
  assert.doesNotMatch(appSdkInputSource, /\/app\/v3\/api\/oauth\/sessions/);

  for (const dependency of [appSdkAssembly.sdkDependencies?.[0], appSdkComponent.contracts?.sdkDependencies?.[0]]) {
    assert.equal(dependency?.workspace, "sdkwork-iam-app-sdk");
    assert.equal(dependency?.generatedTransportImportPolicy, "forbidden");
    assert.equal(dependency?.packageByLanguage?.typescript, "@sdkwork/iam-app-sdk");
  }

  assert.equal(existsSync(new URL("../../sdks/cloudrouter-app-sdk/cloudrouter-app-sdk-typescript/src/api/auth.ts", import.meta.url)), false);
  assert.doesNotMatch(appSdkSource, /public readonly auth: AuthApi/);
  assert.doesNotMatch(appSdkSource, new RegExp(`public readonly ${retiredProviderPlatformCamel}:`));
  assert.doesNotMatch(appSdkSource, /@sdkwork\/appbase-app-sdk/);
  // CloudRouter owns the anonymous app auth-runtime policy endpoint; the IAM
  // app SDK still owns the session/registration transport types.
  assert.match(appSdkTypesSource, /app-auth-runtime-settings-response/);
  assert.doesNotMatch(appSdkTypesSource, /iam-session-create-request/);
  assert.doesNotMatch(appSdkTypesSource, /iam-registration-create-request/);
  assert.doesNotMatch(appSdkTypesSource, /iam-verification-code/);
  assert.doesNotMatch(appSdkTypesSource, new RegExp(`${retiredProviderPlatformSnake.replace("_", "-")}`));

  for (const portContractFragment of [
    "oauth?:",
    "authorizationUrls?:",
    "sessions?:",
    "passwordResetRequests?:",
    "passwordResets?:",
    "registrations?:",
    "users?:",
    "current?:",
  ]) {
    assert.match(appbaseIamSdkPortsSource, new RegExp(portContractFragment.replaceAll("?", "\\?")));
  }
  assert.match(appbaseAuthServiceSource, /client\.oauth\?\.authorizationUrls\?\.create/);
  assert.match(appbaseAuthServiceSource, /client\.oauth\?\.sessions\?\.create/);
  assert.match(appbaseIamRuntimeSource, /runtime\.service\.oauth\?\.authorizationUrls\?\.create/);
  assert.match(appbaseIamRuntimeSource, /runtime\.service\.oauth\?\.sessions\?\.create/);
  assert.doesNotMatch(appbaseAuthServiceSource, /loginQrCodes\?\.callback/);
  assert.doesNotMatch(appbaseIamRuntimeSource, /runtime\.service\.auth\.loginQrCodeCallbacks/);
  for (const [path, method] of appbaseOwnedAppRoutes) {
    assert.equal((appbaseAppOpenApi.paths?.[path]?.[method] as Record<string, unknown> | undefined)?.["x-sdkwork-owner"], "sdkwork-iam");
  }
  assert.doesNotMatch(appOpenApiSource, /\/app\/v3\/api\/auth\//);
  assert.doesNotMatch(appOpenApiSource, /\/app\/v3\/api\/oauth\//);
  // CloudRouter owns the anonymous app auth-runtime policy endpoint; the IAM
  // app SDK still owns the session/registration transport types.
  assert.match(appSdkTypesSource, /app-auth-runtime-settings-response/);
  assert.doesNotMatch(appSdkTypesSource, /auth-verification-policy/);
  assert.doesNotMatch(appSdkTypesSource, /iam-registration-create-request/);
  assert.doesNotMatch(appSdkTypesSource, /iam-session-create-request/);
  assert.doesNotMatch(appbaseAppOpenApiSource, /\/app\/v3\/api\/auth\/login/);
  assert.doesNotMatch(appbaseAppOpenApiSource, /\/app\/v3\/api\/auth\/session"/);
  assert.doesNotMatch(appbaseAppOpenApiSource, new RegExp(`"${retiredQrNamespace}\\.sessions\\.`));
  assert.doesNotMatch(backendOpenApiSource, /\/backend\/v3\/api\/auth\//);
  assert.ok(!Object.keys(backendOpenApi.paths ?? {}).some((path) => path.startsWith("/backend/v3/api/auth/")));
  assert.equal(backendOpenApi.paths?.["/backend/v3/api/system/auth/settings"]?.get?.operationId, "auth.settings.retrieve");
  assert.equal(backendOpenApi.paths?.["/backend/v3/api/system/auth/settings"]?.patch?.operationId, "auth.settings.update");
  assert.ok(backendOpenApi.components?.schemas?.AdminAuthSettingsResponse?.properties?.verificationPolicy);
  assert.ok(backendOpenApi.components?.schemas?.AdminAuthSettingsResponse?.properties?.wechat);
  assert.ok(backendOpenApi.components?.schemas?.AdminAuthSettingsResponse?.required?.includes("qrLoginType"));
  assert.ok(backendOpenApi.components?.schemas?.AdminAuthSettingsResponse?.required?.includes("wechat"));
  assert.ok(backendOpenApi.components?.schemas?.AdminAuthSettingsUpdateRequest?.properties?.verificationPolicy);
  assert.ok(backendOpenApi.components?.schemas?.AdminAuthSettingsUpdateRequest?.properties?.wechat);
  assert.equal(
    (backendOpenApi.components?.schemas?.AdminAuthSettingsResponse?.properties?.sessionTtlDays as { default?: number } | undefined)?.default,
    30,
  );
  assert.ok(backendOpenApi.components?.schemas?.AdminAuthSettingsUpdateRequest?.properties?.sessionTtlDays);
  assert.ok(backendOpenApi.components?.schemas?.AdminAuthSettingsResponse?.properties?.sessionTtlDaysMax);
  assert.equal((backendOpenApi.components?.schemas?.AdminAuthSettingsUpdateRequest?.properties?.loginMethods as { minItems?: number } | undefined)?.minItems, 1);
  assert.equal((backendOpenApi.components?.schemas?.AdminAuthSettingsUpdateRequest?.properties?.registerMethods as { minItems?: number } | undefined)?.minItems, undefined);
  assert.equal((backendOpenApi.components?.schemas?.AdminAuthSettingsUpdateRequest?.properties?.recoveryMethods as { minItems?: number } | undefined)?.minItems, undefined);
  assert.doesNotMatch(backendSdkIndexSource, /public readonly auth:/);
  assert.match(backendSdkSystemSource, /public readonly auth: SystemAuthApi/);
  assert.match(backendSdkSystemSource, /public readonly settings: SystemAuthSettingsApi/);
  assert.match(
    backendSdkSystemSource,
    /async retrieve\(requestOptions\?: ApiRequestOptions\): Promise<AdminAuthSettingsResponse>/,
  );
  assert.match(backendSdkSystemSource, /async update\(body: AdminAuthSettingsUpdateRequest/);
  assert.match(backendSdkAuthSettingsUpdateSource, /qrLoginType\?: 'web' \| 'official' \| 'mini'/);
  assert.match(backendSdkAuthSettingsUpdateSource, /wechat\?: Record<string, JsonValue>/);
  assert.match(adminCoreSdkSource, /AdminAuthVerificationPolicy/);
  assert.match(adminCoreSdkSource, /officialAccount: AdminAuthWechatOfficialAccount \| null/);
  assert.match(adminCoreSdkSource, /miniProgram: AdminAuthWechatMiniProgram \| null/);
  assert.doesNotMatch(appSdkTypesSource, /admin-auth-settings-response/);
  assert.doesNotMatch(appSdkTypesSource, /admin-auth-verification-policy/);
  assert.match(backendSdkTypesSource, /from '\.\/admin-auth-settings-response'/);
  assert.match(backendSdkTypesSource, /from '\.\/admin-auth-settings-update-request'/);
  assert.doesNotMatch(backendSdkTypesSource, /admin-auth-wechat-(settings|official|mini)/);
});

test("appbase OAuth runtime uses canonical OAuth app resources", () => {
  const authServiceSource = readPortalFile("../../../sdkwork-iam/apps/sdkwork-iam-pc/packages/sdkwork-auth-pc-react/src/auth-service.ts");
  const iamRuntimeSource = readPortalFile("../../../sdkwork-iam/apps/sdkwork-iam-pc/packages/sdkwork-auth-pc-react/src/auth-iam-runtime.ts");

  assert.match(authServiceSource, /client\.oauth\?\.authorizationUrls\?\.create/);
  assert.match(authServiceSource, /client\.oauth\?\.sessions\?\.create/);
  assert.match(iamRuntimeSource, /runtime\.service\.oauth\?\.authorizationUrls\?\.create/);
  assert.match(iamRuntimeSource, /runtime\.service\.oauth\?\.sessions\?\.create/);
  assert.doesNotMatch(authServiceSource, /client\.auth\.oauthAuthorizationUrls/);
  assert.doesNotMatch(authServiceSource, /client\.auth\.oauthSessions/);
  assert.doesNotMatch(authServiceSource, /client\.auth\.loginQrCodeCallbacks/);
  assert.doesNotMatch(authServiceSource, /loginQrCodes\?\.callback/);
  assert.doesNotMatch(iamRuntimeSource, /runtime\.service\.auth\.loginQrCodeCallbacks/);
  assert.doesNotMatch(iamRuntimeSource, /runtime\.service\.auth\.loginQrCodes\.callback/);
  assert.doesNotMatch(iamRuntimeSource, /callback\?: \(qrKey: string, payload\?: Record<string, unknown>\)/);
});

test("portal exposes backend-backed admin auth settings configuration", () => {
  const adminHostSource = readPortalFile("./src/admin/cloudRouterAdminHostMount.tsx");
  const adminRegistrySource = readAdminRegistrySource();
  const iamContributionSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-iam/src/iamAdminContribution.ts");
  const settingsPageSource = readAuthSettingsPageSource();
  const settingsServiceSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-site/src/AuthSettingsService.ts");
  const routeClassificationSource = readPortalFile("../../docs/schema-registry/frontend-route-classification.yaml");

  assert.match(adminHostSource, /lazyAdminRoute\(\(\) => import\('@sdkwork\/cloudrouter-pc-admin-site'\), 'CloudRouterAuthSettingsPage'\)/);
  assert.match(adminHostSource, /route\('iam\/auth-settings', 'sdkwork-cloudrouter', '@sdkwork\/cloudrouter-pc-admin-site', \['cloudrouter-backend-sdk', 'sdkwork-iam-backend-sdk'\]/);
  assert.match(adminHostSource, /route\('settings', 'sdkwork-cloudrouter', '@sdkwork\/cloudrouter-pc-admin-site', \['cloudrouter-backend-sdk'\], 'cloudrouter\.admin\.access', <Navigate to="\/admin\/iam\/auth-settings" replace \/>\)/);
  assert.match(iamContributionSource, /groupKey:\s*'admin\.menu\.iam\.authentication'/);
  assert.match(iamContributionSource, /path:\s*'\/admin\/iam\/auth-settings',\s*labelKey:\s*'admin\.menu\.iam\.authSettings'/);
  assert.doesNotMatch(adminRegistrySource, /path:\s*'\/admin\/settings'/);
  assert.match(settingsPageSource, /fetchCloudRouterAuthSettings/);
  assert.match(settingsPageSource, /updateCloudRouterAuthSettings/);
  assert.match(settingsPageSource, /emailRegistrationVerificationRequired/);
  assert.match(settingsPageSource, /phoneRegistrationVerificationRequired/);
  assert.match(settingsPageSource, /qrLoginEnabled/);
  assert.match(settingsPageSource, /qrLoginType/);
  assert.match(settingsPageSource, /sessionTtlDays/);
  assert.match(settingsPageSource, /QrChannelSelector/);
  assert.match(settingsPageSource, /OfficialAccountAssociation/);
  assert.match(settingsPageSource, /MiniProgramAssociation/);
  assert.match(settingsPageSource, /loadCloudRouterAuthQrAccounts/);
  assert.match(settingsPageSource, /officialAccount/);
  assert.match(settingsPageSource, /miniProgram/);
  assert.match(settingsPageSource, /admin\.authSettings\.fields\.oauthProviderCodes/);
  assert.match(settingsPageSource, /parseOAuthProviderText/);
  assert.match(settingsServiceSource, /getCloudRouterBackendSdkClient\(\)\.system\.auth\.settings\.retrieve\(\)/);
  assert.match(settingsServiceSource, /getCloudRouterBackendSdkClient\(\)\.system\.auth\.settings\.update\(input/);
  assert.match(settingsServiceSource, /loadOauthQrResourceAccountCatalog/);
  assert.doesNotMatch(settingsServiceSource, /secretRef|tokenRef|aesKeyRef/);
  assert.doesNotMatch(settingsServiceSource, /\bfetch\s*\(/);
  assert.doesNotMatch(settingsServiceSource, /\baxios\b/);
  assert.doesNotMatch(settingsServiceSource, /\/backend\/v3\/api\/system\/auth\/settings/);
  assert.match(routeClassificationSource, /route:\s*\/admin\/iam\/auth-settings/);
  assert.match(routeClassificationSource, /api_surface:\s*backend/);
  assert.match(routeClassificationSource, /apps\/sdkwork-cloudrouter-pc\/packages\/sdkwork-cloudrouter-pc-admin-site\/src\/AuthSettingsService\.ts/);
});

test("admin auth settings page localizes visible copy and uses the available content width", () => {
  const settingsPageSource = readAuthSettingsPageSource();
  const i18nSource = readI18nResourceSource();

  for (const key of [
    "admin.authSettings.title",
    "admin.authSettings.sections.runtime",
    "admin.authSettings.sections.qrLogin",
    "admin.authSettings.sections.oauthLogin",
    "admin.authSettings.sections.verificationPolicy",
    "admin.authSettings.fields.loginMethods",
    "admin.authSettings.fields.registrationMethods",
    "admin.authSettings.fields.recoveryMethods",
    "admin.authSettings.fields.sessionTtlDays",
    "admin.authSettings.hints.sessionTtlDays",
    "admin.authSettings.fields.qrLoginType",
    "admin.authSettings.fields.qrWebLoginOrigin",
    "admin.authSettings.fields.qrWebLoginProtocol",
    "admin.authSettings.fields.qrWebLoginDomain",
    "admin.authSettings.fields.qrWebLoginPreview",
    "admin.authSettings.fields.qrAccountSelect",
    "admin.authSettings.fields.wechatOfficial",
    "admin.authSettings.fields.wechatMini",
    "admin.authSettings.fields.wechatAppId",
    "admin.authSettings.fields.wechatOriginalId",
    "admin.authSettings.fields.wechatScene",
    "admin.authSettings.fields.wechatPath",
    "admin.authSettings.fields.wechatEnv",
    "admin.authSettings.hints.qrWebLoginOrigin",
    "admin.authSettings.hints.qrWebLoginDefaultOrigin",
    "admin.authSettings.hints.officialAssociation",
    "admin.authSettings.hints.miniAssociation",
    "admin.authSettings.hints.associationRequired",
    "admin.authSettings.hints.miniLaunch",
    "admin.authSettings.descriptions.qrLoginType.web",
    "admin.authSettings.descriptions.qrLoginType.official",
    "admin.authSettings.descriptions.qrLoginType.mini",
    "admin.authSettings.actions.manageOfficial",
    "admin.authSettings.actions.manageMini",
    "admin.authSettings.actions.reloadAccounts",
    "admin.authSettings.actions.copyUrl",
    "admin.authSettings.qrAccounts.loading",
    "admin.authSettings.qrAccounts.empty.official",
    "admin.authSettings.qrAccounts.empty.mini",
    "admin.authSettings.qrAccounts.status.enabled",
    "admin.authSettings.qrAccounts.status.disabled",
    "admin.authSettings.qrAccounts.status.verified",
    "admin.authSettings.qrAccounts.status.unverified",
    "admin.authSettings.qrAccounts.status.webhookReady",
    "admin.authSettings.qrAccounts.status.webhookMissing",
    "admin.authSettings.qrAccounts.status.missing",
    "admin.authSettings.qrAccounts.warnings.missing",
    "admin.authSettings.qrAccounts.warnings.disabled",
    "admin.authSettings.placeholders.officialAccountSelect",
    "admin.authSettings.placeholders.miniProgramSelect",
    "admin.authSettings.fields.oauthProviderCodes",
    "admin.authSettings.placeholders.oauthProviderCodes",
    "admin.authSettings.messages.saved",
    "admin.authSettings.messages.copied",
    "admin.authSettings.errors.loadFallback",
    "admin.authSettings.errors.saveFallback",
    "admin.authSettings.errors.sessionTtlRange",
    "admin.authSettings.errors.qrAccountsFallback",
    "admin.authSettings.errors.qrOfficialAccountRequired",
    "admin.authSettings.errors.qrMiniProgramRequired",
    "admin.authSettings.errors.qrWebLoginOriginInvalid",
  ]) {
    assert.match(settingsPageSource, new RegExp(key.replaceAll(".", "\\.")), `${key} must be consumed by the settings page`);
    assert.match(i18nSource, new RegExp(`"${key.replaceAll(".", "\\.")}"`), `${key} must be present in i18n resources`);
  }

  assert.doesNotMatch(settingsPageSource, /admin\.authSettings\.description['"]/);

  for (const hardcodedText of [
    "Auth settings",
    "Runtime options",
    "OAuth and QR",
    "Verification policy",
    "Login methods",
    "Registration methods",
    "Recovery methods",
    "Official account",
    "Mini program",
    "Mini path",
    "OAuth provider codes",
    "Auth settings saved.",
    "Failed to load auth settings.",
    "Failed to save auth settings.",
  ]) {
    assert.doesNotMatch(settingsPageSource, new RegExp(`['"\`]${hardcodedText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}['"\`]`));
  }

  assert.doesNotMatch(settingsPageSource, /max-w-6xl/);
  for (const expected of [
    "h-[calc(100vh-112px)]",
    "max-h-[calc(100vh-112px)]",
    "md:h-[calc(100vh-128px)]",
    "md:max-h-[calc(100vh-128px)]",
    "data-admin-auth-settings-body",
    "data-admin-auth-settings-tabs",
    "data-admin-auth-settings-panel",
    "data-admin-auth-settings-invite",
    "custom-scrollbar",
  ]) {
    assert.ok(settingsPageSource.includes(expected), `missing adaptive admin auth settings marker: ${expected}`);
  }

  // Top tabs are the navigation model: the strip must expose the tablist/tab
  // contract and the active panel must be addressable for assistive technology.
  for (const expected of [
    'role="tablist"',
    'role="tab"',
    'role="tabpanel"',
    "aria-selected",
    "aria-controls",
    "aria-labelledby",
  ]) {
    assert.ok(settingsPageSource.includes(expected), `missing auth settings tab contract marker: ${expected}`);
  }
});

test("admin auth settings QR tab embeds the IAM scan-login configuration editor", () => {
  const qrSectionSource = readPortalFile(
    "./packages/sdkwork-cloudrouter-pc-admin-site/src/auth-settings/sections/QrLoginSection.tsx",
  );
  const wrapperSource = readPortalFile(
    "./packages/sdkwork-cloudrouter-pc-admin-iam/src/scanLogin/CloudRouterIamScanLoginSettings.tsx",
  );
  const wrapperPackage = readPortalFile(
    "./packages/sdkwork-cloudrouter-pc-admin-iam/package.json",
  );
  assert.match(qrSectionSource, /@sdkwork\/cloudrouter-pc-admin-iam\/scan-login-settings/);
  assert.match(qrSectionSource, /<CloudRouterIamScanLoginSettings\s*\/>/);
  assert.match(wrapperSource, /SdkworkIamOauthScanLoginSettingsPage/);
  assert.match(wrapperSource, /createSdkworkIamOauthAdminController/);
  assert.match(wrapperPackage, /"\.\/scan-login-settings"/);
});

test("admin auth settings associates OAuth-managed WeChat accounts with the QR channel", async () => {
  const { toAuthSettingsForm, toAuthSettingsRequest } = await loadAuthSettingsPageModule();
  const form = toAuthSettingsForm(authRuntimeSettingsFixture({
    qrLoginType: "mini",
    wechat: {
      webLoginOrigin: " https://cloudrouter.example.com/ ",
      officialAccount: {
        accountId: " 1000000000000000001 ",
        displayName: " Service OA ",
        appId: " wx-official ",
        originalId: " gh_123 ",
        scene: " login ",
      },
      miniProgram: {
        accountId: "1000000000000000002",
        displayName: "Service Mini",
        appId: "wx-mini",
        path: "pages/login/index",
        env: "trial",
      },
    },
  }));

  assert.equal(form.qrLoginType, "mini");
  assert.equal(form.wechat.webLoginOrigin, "https://cloudrouter.example.com/");
  assert.equal(form.wechat.officialAccount?.accountId, "1000000000000000001");
  assert.equal(form.wechat.officialAccount?.originalId, "gh_123");
  assert.equal(form.wechat.officialAccount?.scene, "login");
  assert.equal(form.wechat.miniProgram?.path, "pages/login/index");
  assert.equal(form.wechat.miniProgram?.env, "trial");

  const request = toAuthSettingsRequest(form);
  assert.equal(request.qrLoginType, "mini");
  assert.deepEqual(request.wechat?.officialAccount, {
    accountId: "1000000000000000001",
    displayName: "Service OA",
    appId: "wx-official",
    originalId: "gh_123",
    scene: "login",
  });
  assert.equal(request.wechat?.miniProgram?.accountId, "1000000000000000002");
  assert.equal(request.wechat?.miniProgram?.appId, "wx-mini");
  assert.equal(request.wechat?.miniProgram?.env, "trial");
  assert.equal(request.wechat?.webLoginOrigin, "https://cloudrouter.example.com");
  // The standalone credential model is retired: only the account reference and
  // its display snapshot travel on the wire.
  assert.equal(Object.hasOwn(request.wechat?.officialAccount ?? {}, "secretRef"), false);
  assert.equal(Object.hasOwn(request.wechat?.officialAccount ?? {}, "tokenRef"), false);

  assert.throws(
    () => toAuthSettingsRequest({
      ...form,
      qrLoginType: "official",
      wechat: { ...form.wechat, officialAccount: null },
    }),
    /wechat.officialAccount is required when official QR login is enabled/,
  );
  assert.throws(
    () => toAuthSettingsRequest({
      ...form,
      qrLoginType: "mini",
      wechat: { ...form.wechat, miniProgram: null },
    }),
    /wechat.miniProgram is required when mini QR login is enabled/,
  );
  assert.throws(
    () => toAuthSettingsRequest({
      ...form,
      wechat: { ...form.wechat, webLoginOrigin: "https://cloudrouter.example.com/auth/login" },
    }),
    /wechat.webLoginOrigin must be an http\(s\) origin without a path, query, or fragment/,
  );
  assert.throws(
    () => toAuthSettingsRequest({
      ...form,
      wechat: {
        ...form.wechat,
        miniProgram: { ...form.wechat.miniProgram!, path: "/pages/login/index" },
      },
    }),
    /mini program path must not start with slash or contain query or fragment/,
  );
});

test("admin auth settings clears a WeChat association and falls back to the URL channel", async () => {
  const { toAuthSettingsForm, toAuthSettingsRequest } = await loadAuthSettingsPageModule();
  const form = toAuthSettingsForm(authRuntimeSettingsFixture({
    qrLoginEnabled: false,
    qrLoginType: "official",
    wechat: { officialAccount: null, miniProgram: null, webLoginOrigin: "" },
  }));

  const request = toAuthSettingsRequest(form);
  assert.equal(request.qrLoginEnabled, false);
  assert.equal(request.wechat?.officialAccount, null);
  assert.equal(request.wechat?.miniProgram, null);
});

test("admin auth settings saves only the edited tabs through the PATCH contract", async () => {
  const {
    findAuthSettingsSectionIssue,
    toAuthSettingsForm,
    toAuthSettingsRequest,
    toAuthSettingsSectionRequest,
  } = await loadAuthSettingsPageModule();
  const form = toAuthSettingsForm(authRuntimeSettingsFixture());

  // A tab-scoped save carries that tab's fields only; untouched sections stay
  // with the stored snapshot the backend merges into.
  assert.deepEqual(toAuthSettingsSectionRequest(form, ["oauthLogin"]), {
    oauthLoginEnabled: true,
    oauthProviders: ["github"],
    oauthRegion: "overseas",
  });
  assert.deepEqual(toAuthSettingsSectionRequest(form, ["invite"]), {
    inviteCodePolicy: { registerRequired: false, loginRequired: false },
  });
  const loginPatch = toAuthSettingsSectionRequest(form, ["login"]);
  assert.deepEqual(loginPatch.loginMethods, ["password", "emailCode"]);
  assert.equal("wechat" in loginPatch, false);
  assert.equal("accountScopePolicy" in loginPatch, false);
  assert.equal("oauthProviders" in loginPatch, false);

  // The QR-only left rail is coupled to the QR surface: even if the stored
  // snapshot had it disabled, saving the login tab persists the enablement.
  const qrOnlyPatch = toAuthSettingsSectionRequest(
    { ...form, qrLoginEnabled: false, leftRailMode: "qr-only" },
    ["login"],
  );
  assert.equal(qrOnlyPatch.leftRailMode, "qr-only");
  assert.equal(qrOnlyPatch.qrLoginEnabled, true);

  // The full payload remains available and still validates every section.
  const full = toAuthSettingsRequest(form);
  assert.ok("wechat" in full);
  assert.ok("accountScopePolicy" in full);
  assert.ok("oauthProviders" in full);

  // Pre-save guards only inspect the sections being saved, so an invalid edit
  // parked on another tab cannot block this save.
  assert.equal(findAuthSettingsSectionIssue(form, ["login"]), null);
  assert.deepEqual(
    findAuthSettingsSectionIssue({ ...form, sessionTtlDays: 0 }, ["login"]),
    { key: "admin.authSettings.errors.sessionTtlRange", options: { max: 30 } },
  );
  assert.equal(findAuthSettingsSectionIssue({ ...form, sessionTtlDays: 0 }, ["invite"]), null);
  assert.equal(
    findAuthSettingsSectionIssue(
      {
        ...form,
        accountScopePolicy: {
          personalLoginEnabled: false,
          enterpriseLoginEnabled: false,
          personalRegistrationEnabled: true,
          enterpriseRegistrationEnabled: false,
        },
      },
      ["accountTypes"],
    )?.key,
    "admin.authSettings.errors.accountTypesLoginRequired",
  );
  assert.equal(
    findAuthSettingsSectionIssue(
      { ...form, qrLoginType: "official", wechat: { ...form.wechat, officialAccount: null } },
      ["qrLogin"],
    )?.key,
    "admin.authSettings.errors.qrOfficialAccountRequired",
  );
  // The pre-save guard follows the same effective value as the request.
  assert.equal(
    findAuthSettingsSectionIssue(
      {
        ...form,
        qrLoginEnabled: false,
        leftRailMode: "qr-only",
        qrLoginType: "official",
        wechat: { ...form.wechat, officialAccount: null },
      },
      ["qrLogin"],
    )?.key,
    "admin.authSettings.errors.qrOfficialAccountRequired",
  );
});

test("scan-login URL is composed by the system from the configured domain", async () => {
  const { buildPortalScanLoginUrl, PORTAL_SCAN_LOGIN_SUFFIX } = await import(
    "./packages/sdkwork-cloudroutes-pc-commons/src/portal-auth.ts"
  );

  assert.equal(
    PORTAL_SCAN_LOGIN_SUFFIX,
    "/auth/login?session_key=...&purpose=login&scan_source=qr",
  );
  assert.equal(
    buildPortalScanLoginUrl("https://router.sdkwork.com"),
    "https://router.sdkwork.com/auth/login?session_key=...&purpose=login&scan_source=qr",
  );
  // A trailing slash never doubles up, and an empty origin stays site-relative
  // so a single-domain deployment configures nothing at all.
  assert.equal(
    buildPortalScanLoginUrl(" https://router.sdkwork.com/ "),
    "https://router.sdkwork.com/auth/login?session_key=...&purpose=login&scan_source=qr",
  );
  assert.equal(buildPortalScanLoginUrl(""), PORTAL_SCAN_LOGIN_SUFFIX);
});

test("scan-login defaults to the platform portal rather than the console host", async () => {
  const { resolvePlatformPortalOrigin } = await import(
    "./packages/sdkwork-cloudroutes-pc-commons/src/portal-auth.ts"
  );

  // The console host is not the login host: every console prefix maps onto the
  // platform portal of the same base domain.
  for (const [consoleOrigin, expected] of [
    ["https://router-admin.birdcoder.com", "https://platform.birdcoder.com"],
    ["https://router.birdcoder.com", "https://platform.birdcoder.com"],
    // Environment-suffixed hosts keep their environment on the portal side.
    ["https://router-admin-test.birdcoder.com", "https://platform-test.birdcoder.com"],
    ["https://router-staging.birdcoder.com", "https://platform-staging.birdcoder.com"],
    ["https://router-dev.sdkwork.com", "https://platform-dev.sdkwork.com"],
    ["https://cloudrouter.sdkwork.com", "https://platform.sdkwork.com"],
    ["https://console.sdkwork.com", "https://platform.sdkwork.com"],
    // The portal itself and a local stack keep their own origin.
    ["https://platform.birdcoder.com", "https://platform.birdcoder.com"],
    ["https://platform-dev.birdcoder.com", "https://platform-dev.birdcoder.com"],
    ["http://127.0.0.1:4734", "http://127.0.0.1:4734"],
    ["http://localhost:4736", "http://localhost:4736"],
  ] as const) {
    assert.equal(resolvePlatformPortalOrigin(consoleOrigin), expected);
  }
});

test("admin auth settings form preserves flexible OAuth providers and validates provider codes", async () => {
  const {
    formatOAuthProviders,
    parseOAuthProviderText,
    toAuthSettingsForm,
    toAuthSettingsRequest,
  } = await loadAuthSettingsPageModule();
  const form = toAuthSettingsForm(authRuntimeSettingsFixture({
    oauthProviders: [" github ", "custom-provider", "github", "enterprise_iam"],
  }));

  assert.deepEqual(form.oauthProviders, ["github", "custom-provider", "enterprise_iam"]);
  assert.equal(formatOAuthProviders(form.oauthProviders), "github, custom-provider, enterprise_iam");
  assert.deepEqual(parseOAuthProviderText("github, custom-provider enterprise_iam\ngithub"), [
    "github",
    "custom-provider",
    "enterprise_iam",
  ]);

  assert.deepEqual(
    toAuthSettingsRequest({
      ...form,
      oauthProviders: ["github", " custom-provider ", "github", " "],
    }).oauthProviders,
    ["github", "custom-provider"],
  );
  assert.throws(
    () => toAuthSettingsRequest({ ...form, oauthProviders: ["github", "bad.provider"] }),
    /oauthProviders items must be 64 characters or fewer and use letters, digits, underscore, or hyphen/,
  );
  assert.throws(
    () => toAuthSettingsRequest({ ...form, oauthRegion: "antarctica" as never }),
    /oauthRegion must be one of mainland, overseas/,
  );
});

test("admin auth settings exposes the login credential lifetime with a 30-day default", async () => {
  const { toAuthSettingsForm, toAuthSettingsRequest } = await loadAuthSettingsPageModule();

  const configured = toAuthSettingsForm(authRuntimeSettingsFixture({ sessionTtlDays: 7 }));
  assert.equal(configured.sessionTtlDays, 7);
  assert.equal(toAuthSettingsRequest(configured).sessionTtlDays, 7);
  assert.equal(configured.sessionTtlDaysMax, 30);

  const fallback = toAuthSettingsForm(
    authRuntimeSettingsFixture({ sessionTtlDays: "not-a-number" }),
  );
  assert.equal(fallback.sessionTtlDays, 30);

  const defaulted = toAuthSettingsForm(authRuntimeSettingsFixture({ sessionTtlDays: undefined }));
  assert.equal(defaulted.sessionTtlDays, 30);

  for (const invalid of [0, 31, 1.5]) {
    assert.throws(
      () => toAuthSettingsRequest({ ...configured, sessionTtlDays: invalid }),
      /sessionTtlDays must be between 1 and 30/,
    );
  }

  const reducedMax = toAuthSettingsForm(
    authRuntimeSettingsFixture({ sessionTtlDays: 7, sessionTtlDaysMax: 7 }),
  );
  assert.equal(reducedMax.sessionTtlDaysMax, 7);
  assert.equal(toAuthSettingsRequest(reducedMax).sessionTtlDays, 7);
  assert.throws(
    () => toAuthSettingsRequest({ ...reducedMax, sessionTtlDays: 8 }),
    /sessionTtlDays must be between 1 and 7/,
  );
});

test("generated appbase app SDK surface satisfies the IAM SDK port contract", async () => {
  const productSdkSource = readPortalFile("../../sdks/cloudrouter-app-sdk/cloudrouter-app-sdk-typescript/generated/server-openapi/src/sdk.ts");
  const iamSdkPortsSource = readPortalFile("../../../sdkwork-iam/apps/sdkwork-iam-common/packages/sdkwork-iam-sdk-ports/src/index.ts");
  const authServiceSource = readPortalFile("../../../sdkwork-iam/apps/sdkwork-iam-pc/packages/sdkwork-auth-pc-react/src/auth-service.ts");
  const iamRuntimeSource = readPortalFile("../../../sdkwork-iam/apps/sdkwork-iam-pc/packages/sdkwork-auth-pc-react/src/auth-iam-runtime.ts");
  const retiredProviderPlatformCamel = "open" + "Platform";
  const { createClient } = await import("@sdkwork/iam-app-sdk");
  const client = createClient({ baseUrl: "http://localhost:18082" });

  for (const portContractFragment of [
    "oauth?:",
    "authorizationUrls?:",
    "sessions?:",
    "passwordResetRequests?:",
    "passwordResets?:",
    "registrations?:",
    "users?:",
    "current?:",
  ]) {
    assert.match(iamSdkPortsSource, new RegExp(portContractFragment.replaceAll("?", "\\?")));
  }
  assert.match(authServiceSource, /messaging\?: \{/);
  assert.match(authServiceSource, /verificationCodes\?: \{/);
  assert.match(authServiceSource, /client\.messaging\?\.verificationCodes\?\.create/);
  assert.match(authServiceSource, /client\.messaging\?\.verificationCodes\?\.verify/);
  assert.match(authServiceSource, /client\.oauth\?\.authorizationUrls\?\.create/);
  assert.match(authServiceSource, /client\.oauth\?\.sessions\?\.create/);
  assert.match(iamRuntimeSource, /runtime\.service\.oauth\?\.authorizationUrls\?\.create/);
  assert.match(iamRuntimeSource, /runtime\.service\.oauth\?\.sessions\?\.create/);

  assert.equal(typeof client.oauth.authorizationUrls.create, "function");
  assert.equal(typeof client.oauth.sessions.create, "function");
  assert.equal(typeof client.auth.passwordResetRequests.create, "function");
  assert.equal(typeof client.auth.passwordResets.create, "function");
  assert.equal(typeof client.auth.registrations.create, "function");
  assert.equal(typeof client.auth.sessions.create, "function");
  assert.equal(typeof client.auth.sessions.current.retrieve, "function");
  assert.equal(typeof client.auth.sessions.current.update, "function");
  assert.equal(typeof client.auth.sessions.current.delete, "function");
  assert.equal(typeof client.auth.sessions.refresh, "function");
  assert.equal(typeof client.iam.users.current.retrieve, "function");
  assert.equal(typeof client.system.iam.runtime.retrieve, "function");
  assert.equal(typeof client.system.iam.verificationPolicy.retrieve, "function");
  assert.doesNotMatch(productSdkSource, /public readonly auth: AuthApi/);
  assert.doesNotMatch(productSdkSource, new RegExp(`public readonly ${retiredProviderPlatformCamel}:`));

  assert.match(authServiceSource, /verificationCode\?: string/);
  assert.doesNotMatch(authServiceSource, /appClient\.auth\?\.loginQrCodeCallbacks/);
  assert.doesNotMatch(authServiceSource, /assertRegistrationInput/);
  assert.doesNotMatch(authServiceSource, /SDKWork IAM registration requires verificationCode/);
});

test("navbar routes sign in through the auth module instead of bootstrapping sessions directly", () => {
  const navbarSource = readPortalFile("./packages/sdkwork-cloudroutes-pc-commons/src/components/Navbar.tsx");
  const portalAuthSource = readPortalFile("./packages/sdkwork-cloudroutes-pc-commons/src/portal-auth.ts");
  const sessionTokenSource = readPortalFile("./packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts");

  assert.doesNotMatch(navbarSource, /createAppSession/);
  assert.match(navbarSource, /buildPortalAuthLoginRedirect/);
  assert.match(navbarSource, /navigate\(buildPortalAuthLoginRedirect\(location\)\)/);
  assert.match(navbarSource, /hasStoredPortalSession/);
  assert.match(navbarSource, /isPortalSessionStored/);
  assert.match(navbarSource, /setIsPortalSessionStored\(hasStoredPortalSession\(\)\)/);
  assert.match(navbarSource, /subscribePortalSessionChange/);
  assert.match(navbarSource, /const isConsolePath = location\.pathname\.startsWith\('\/console'\)/);
  assert.match(navbarSource, /const shouldShowAuthenticatedActions = isPortalSessionStored \|\| isConsolePath/);
  assert.match(navbarSource, /!shouldShowAuthenticatedActions \?/);
  assert.doesNotMatch(navbarSource, /!\s*location\.pathname\.startsWith\('\/console'\)\s*\?/);
  assert.match(portalAuthSource, /subscribePortalSessionChange/);
  assert.match(portalAuthSource, /window\.addEventListener\(PORTAL_SESSION_CHANGE_EVENT/);
  assert.match(sessionTokenSource, /dispatchPortalSessionChange/);
  assert.match(sessionTokenSource, /storeAppSessionFromResult/);
  assert.match(sessionTokenSource, /clearStoredAppSessionToken/);
  assert.doesNotMatch(navbarSource, /redirect=\/console/);
  assert.doesNotMatch(navbarSource, /sessionBootstrapLoading/);
  assert.doesNotMatch(navbarSource, /SESSION_BOOTSTRAP_ERROR_MESSAGE/);
});

test("portal auth guard classifies every console, admin, playground, and conversation path as login protected", () => {
  // partner-join apply/status surfaces are authenticated applicant flows.
  assert.deepEqual(PROTECTED_PORTAL_ROUTE_PREFIXES, [
    "/console",
    "/admin",
    "/playground",
    "/c",
    "/partner-join/apply",
    "/partner-join/status",
  ]);

  for (const path of [
    "/console",
    "/console/dashboard",
    "/console/api-keys",
    "/console/checkout",
    "/admin",
    "/admin/dashboard",
    "/admin/user",
    "/admin/ratelimit",
    "/playground",
    "/playground/chat",
    "/c/conversation-123",
    "/partner-join/apply",
    "/partner-join/status",
  ]) {
    assert.equal(isProtectedPortalPath(path), true, `${path} must require login`);
  }

  for (const path of [
    "/",
    "/models",
    "/models/openai/gpt-4o",
    "/product-docs",
    "/docs",
    "/docs/privacy-policy",
    "/dev-docs",
    "/dev-docs/api-reference",
    "/api-reference",
    "/sdk-reference",
    "/privacy",
    "/terms",
    "/cookies",
    "/token-plan",
    "/auth/login",
    "/console-public",
    "/administrator",
  ]) {
    assert.equal(isProtectedPortalPath(path), false, `${path} must remain public`);
  }
});

test("portal auth guard redirects anonymous protected routes to login with a safe full return path", () => {
  assert.equal(
    buildProtectedPortalLoginRedirect({
      hash: "#roles",
      pathname: "/admin/user",
      search: "?tab=members&page=2",
    }),
    "/auth/login?redirect=%2Fadmin%2Fuser%3Ftab%3Dmembers%26page%3D2%23roles",
  );

  assert.deepEqual(
    resolveProtectedPortalAccess({
      hasSession: false,
      location: {
        hash: "#keys",
        pathname: "/console/api-keys",
        search: "?project=cloud",
      },
    }),
    {
      allowed: false,
      redirectTo: "/auth/login?redirect=%2Fconsole%2Fapi-keys%3Fproject%3Dcloud%23keys",
      reason: "login-required",
    },
  );

  assert.deepEqual(
    resolveProtectedPortalAccess({
      hasSession: true,
      location: { hash: "", pathname: "/admin/dashboard", search: "" },
    }),
    { allowed: true },
  );

  assert.deepEqual(
    resolveProtectedPortalAccess({
      hasSession: false,
      location: { hash: "", pathname: "/models", search: "?q=gpt" },
    }),
    { allowed: true },
  );
});

test("appbase IAM runtime auth service persists sessions before portal redirects to protected pages", async () => {
  const { createSdkworkIamRuntimeAuthService } = await loadAuthIamRuntimeModule();
  let storedSession: { accessToken?: string; authToken?: string; refreshToken?: string } = {};
  const persistedSessions: Array<{ accessToken?: string; authToken?: string; refreshToken?: string }> = [];
  const runtime = {
    service: {
      auth: {
        passwordResetRequests: {
          create: async (..._args: unknown[]) => ({}),
        },
        passwordResets: {
          create: async (..._args: unknown[]) => ({}),
        },
        registrations: {
          create: async (..._args: unknown[]) => ({
            accessToken: "register-access",
            authToken: "register-auth",
            refreshToken: "register-refresh",
          }),
        },
        sessions: {
          create: async (body: any) => ({
            accessToken: `${String(body.grantType)}-access`,
            authToken: `${String(body.grantType)}-auth`,
            refreshToken: `${String(body.grantType)}-refresh`,
          }),
          current: {
            delete: async () => undefined,
            retrieve: async () => ({
              accessToken: "current-access",
              authToken: "current-auth",
            }),
            update: async () => ({
              accessToken: "updated-access",
              authToken: "updated-auth",
              refreshToken: "updated-refresh",
            }),
          },
          refresh: async () => ({
            accessToken: "refreshed-access",
            authToken: "refreshed-auth",
            refreshToken: "refreshed-refresh",
          }),
        },
      },
      oauth: {
        authorizationUrls: {
          create: async (..._args: unknown[]) => ({ url: "https://auth.example.test/oauth" }),
        },
        sessions: {
          create: async (..._args: unknown[]) => ({
            accessToken: "oauth-access",
            authToken: "oauth-auth",
            refreshToken: "oauth-refresh",
          }),
        },
      },
      messaging: {
        verificationCodes: {
          create: async (..._args: unknown[]) => ({}),
          verify: async () => ({ verified: true }),
        },
      },
      iam: {
        users: {
          current: {
            retrieve: async () => ({ userId: "1", username: "Ada" }),
          },
        },
      },
    },
    tokenStore: {
      get: () => storedSession,
      set: (session: { accessToken?: string; authToken?: string; refreshToken?: string }) => {
        storedSession = { ...session };
        persistedSessions.push({ ...session });
      },
    },
  };
  const service = createSdkworkIamRuntimeAuthService({
    getRuntime: () => runtime,
  });

  for (const [name, run] of [
    ["password login", () => service.signIn({ username: "ada@example.test", password: "secret" })],
    ["email code login", () => service.signInWithEmailCode({ email: "ada@example.test", code: "123456" })],
    ["phone code login", () => service.signInWithPhoneCode({ phone: "+15555550123", code: "123456" })],
    ["session bridge login", () => service.signInWithSessionBridge({
      bridgeToken: "session-bridge-token",
      email: "ada@example.test",
      name: "Ada",
    })],
    ["registration", () => service.register({ username: "ada", email: "ada@example.test", password: "secret" })],
    ["OAuth login", () => service.signInWithOAuth({ code: "oauth-code", deviceType: "desktop", provider: "github" })],
    ["refresh", () => service.refreshSession()],
    ["current session update", () => service.updateCurrentSession()],
  ] as const) {
    const beforeCount = persistedSessions.length;
    const session = await run();
    assert.equal(
      persistedSessions.length,
      beforeCount + 1,
      `${name} must persist returned tokens before redirect`,
    );
    assert.deepEqual(
      persistedSessions[persistedSessions.length - 1],
      {
        accessToken: session.accessToken,
        authToken: session.authToken,
        refreshToken: session.refreshToken,
      },
      `${name} persisted token store payload must match returned session`,
    );
  }
});

test("cloud router app session persists across module reload in the same browser tab", async () => {
  const storageHarness = createPortalSessionStorageHarness();
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;

  try {
    const firstTab = await importFreshAppSessionTokenModule();
    firstTab.storeAppSessionFromResult({
      code: "200",
      data: {
        accessToken: "shared-access-token",
        authToken: "shared-auth-token",
        expiresAt,
        refreshToken: "shared-refresh-token",
        sessionId: "shared-session-id",
      },
    });

    const reloadedTab = await importFreshAppSessionTokenModule();
    const restored = reloadedTab.loadStoredAppSessionToken();

    assert.ok(restored);
    assert.deepEqual(
      {
        accessToken: restored.accessToken,
        authToken: restored.authToken,
        expiresAt: restored.expiresAt,
        refreshToken: restored.refreshToken,
        sessionId: restored.sessionId,
      },
      {
        accessToken: "shared-access-token",
        authToken: "shared-auth-token",
        expiresAt,
        refreshToken: "shared-refresh-token",
        sessionId: "shared-session-id",
      },
    );
    assert.equal(Number.isFinite(restored.storedAt), true);
    assert.equal(reloadedTab.getStoredAppSessionAuthToken(), "shared-auth-token");
    assert.equal(reloadedTab.getStoredAppSessionAccessToken(), "shared-access-token");
  } finally {
    clearStoredAppSessionToken();
    storageHarness.restore();
  }
});

test("cloud router app session persists across browser tabs via shared localStorage", async () => {
  const storageHarness = createPortalSessionStorageHarness();
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;

  try {
    const firstTab = await importFreshAppSessionTokenModule();
    firstTab.storeAppSessionFromResult({
      code: "200",
      data: {
        accessToken: "shared-access-token",
        authToken: "shared-auth-token",
        expiresAt,
        refreshToken: "shared-refresh-token",
        sessionId: "shared-session-id",
      },
    });

    storageHarness.openNewTab();
    const newTab = await importFreshAppSessionTokenModule();
    const restored = newTab.loadStoredAppSessionToken();
    assert.ok(restored);
    assert.equal(restored.accessToken, "shared-access-token");
    assert.equal(restored.authToken, "shared-auth-token");
    assert.equal(restored.refreshToken, "shared-refresh-token");
    assert.equal(restored.sessionId, "shared-session-id");
    assert.equal(newTab.getStoredAppSessionAuthToken(), "shared-auth-token");
    assert.equal(newTab.getStoredAppSessionAccessToken(), "shared-access-token");
  } finally {
    clearStoredAppSessionToken();
    storageHarness.restore();
  }
});

test("current portal session clears stale local tokens when IAM returns an unusable session payload", async () => {
  const portalSession = await loadPortalSessionModule();
  const host = globalThis as typeof globalThis & {
    __SDKWORK_APPBASE_APP_SDK_CLIENT__?: unknown;
  };
  const previousAppbaseAppClient = host.__SDKWORK_APPBASE_APP_SDK_CLIENT__;

  try {
    storeAppSessionFromResult({
      code: 0,
      data: {
        accessToken: "stale-access-token",
        authToken: "stale-auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
        refreshToken: "stale-refresh-token",
        sessionId: "stale-session-id",
      },
    });
    host.__SDKWORK_APPBASE_APP_SDK_CLIENT__ = {
      auth: {
        sessions: {
          current: {
            retrieve: async () => ({
              code: 0,
              data: {
                item: {
                  sessionId: "current-session-without-tokens",
                },
              },
            }),
          },
        },
      },
    };

    await assert.doesNotReject(() => portalSession.fetchCurrentPortalSession());
    assert.equal(loadStoredAppSessionToken(), null);
  } finally {
    if (previousAppbaseAppClient === undefined) {
      delete host.__SDKWORK_APPBASE_APP_SDK_CLIENT__;
    } else {
      host.__SDKWORK_APPBASE_APP_SDK_CLIENT__ = previousAppbaseAppClient;
    }
    clearStoredAppSessionToken();
  }
});

test("admin layout enforces route permission guard for protected admin pages", async () => {
  const adminLayoutSource = readAdminLayoutSource();
  const guardSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-shell/src/AdminRoutePermissionGuard.tsx");
  const permissionsSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-shell/src/admin-menu-permissions.ts");
  const { isAdminRouteAllowed } = await import("./packages/sdkwork-cloudrouter-pc-admin-shell/src/admin-menu-permissions.ts");

  assert.match(adminLayoutSource, /<AdminRoutePermissionGuard>/);
  assert.match(guardSource, /isAdminRouteAllowed/);
  assert.match(guardSource, /shared\.auth\.adminAccess\.forbiddenTitle/);
  assert.match(permissionsSource, /resolveAdminRoutePermissionHint/);
  assert.equal(isAdminRouteAllowed("/admin/upstream", ["iam.users.read"]), false);
  assert.equal(isAdminRouteAllowed("/admin/upstream", ["cloudrouter.admin.access"]), true);
  assert.equal(isAdminRouteAllowed("/admin/dashboard", ["cloudrouter.admin.access"]), true);
  assert.equal(isAdminRouteAllowed("/admin/dashboard", ["cloudrouter.*"]), true);
  assert.equal(isAdminRouteAllowed("/admin/upstream", ["*"]), true);
});

test("portal i18n keeps document language aligned with active locale", () => {
  const i18nSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-i18n/src/index.ts");
  const mainSource = readPortalFile("./src/main.tsx");
  assert.match(mainSource, /SdkworkI18nProvider/);
  assert.match(mainSource, /syncDocumentLanguage/);
  assert.doesNotMatch(i18nSource, /initReactI18next|\.use\(/);
});

test("generated SDK auth errors clear the app session and redirect protected pages to login", async () => {
  const {
    handleCloudRouterSdkSessionAuthError,
    isCloudRouterSdkSessionAuthError,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkSessionAuthRuntime();
  const redirects: string[] = [];
  const restoreWindow = installPortalAuthRedirectWindow({
    hash: "#risk",
    pathname: "/admin/upstream",
    replace: (to) => redirects.push(to),
    search: "?provider_id=2",
  });

  try {
    resetCloudRouterSdkSessionAuthRedirectState();
    storeAppSessionFromResult({
      code: "200",
      data: {
        accessToken: "access-token",
        authToken: "auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    });

    assert.equal(isCloudRouterSdkSessionAuthError({
      code: "4010",
      msg: "app session token has expired",
    }), true);
    assert.equal(handleCloudRouterSdkSessionAuthError({
      code: "4010",
      msg: "app session token has expired",
    }), true);

    assert.equal(loadStoredAppSessionToken(), null);
    assert.deepEqual(redirects, [
      "/auth/login?redirect=%2Fadmin%2Fupstream%3Fprovider_id%3D2%23risk",
    ]);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkSessionAuthRedirectState();
    restoreWindow();
  }
});

test("generated SDK ProblemDetail invalid-session errors clear the app session", async () => {
  const {
    handleCloudRouterSdkSessionAuthError,
    isCloudRouterSdkSessionAuthError,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkSessionAuthRuntime();
  const redirects: string[] = [];
  const restoreWindow = installPortalAuthRedirectWindow({
    hash: "",
    pathname: "/console/dashboard",
    replace: (to) => redirects.push(to),
    search: "",
  });
  const invalidSessionProblem = {
    code: 40103,
    detail: "invalid or expired IAM session",
    i18nKey: "errors.result.40103",
    instance: "GET /app/v3/api/ai/dashboard/overview",
    operationId: "dashboard.overview.retrieve",
    status: 401,
    title: "Invalid token",
    traceId: "eb9cbae506d84c7a868ffbf53a43a553",
    type: "https://docs.sdkwork.com/problems/40103",
  };

  try {
    resetCloudRouterSdkSessionAuthRedirectState();
    storeAppSessionFromResult({
      code: "200",
      data: {
        accessToken: "stale-access-token",
        authToken: "stale-auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    });

    assert.equal(isCloudRouterSdkSessionAuthError(invalidSessionProblem), true);
    assert.equal(handleCloudRouterSdkSessionAuthError(invalidSessionProblem), true);

    assert.equal(loadStoredAppSessionToken(), null);
    assert.deepEqual(redirects, ["/auth/login?redirect=%2Fconsole%2Fdashboard"]);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkSessionAuthRedirectState();
    restoreWindow();
  }
});

test("invalid IAM sessions clear local auth state even when unauthorized mode is debug", async () => {
  const {
    handleCloudRouterSdkSessionAuthError,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkSessionAuthRuntime();
  const redirects: string[] = [];
  const sessionAuthEvents: Array<Record<string, unknown>> = [];
  const restoreWindow = installPortalAuthRedirectWindow({
    hash: "",
    hostname: "127.0.0.1",
    pathname: "/console/membership",
    replace: (to) => redirects.push(to),
    runtimeEnv: {
      VITE_SDKWORK_SESSION_AUTH_UNAUTHORIZED_MODE: "debug",
    },
    search: "",
    sessionAuthEvents,
  });

  try {
    resetCloudRouterSdkSessionAuthRedirectState();
    storeAppSessionFromResult({
      code: 0,
      data: {
        accessToken: "stale-access-token",
        authToken: "stale-auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    });

    assert.equal(handleCloudRouterSdkSessionAuthError({
      code: 40103,
      detail: "invalid or expired IAM session",
      instance: "GET /app/v3/api/memberships/current",
      operationId: "memberships.current.retrieve",
      status: 401,
      title: "Invalid token",
    }), true);

    assert.equal(loadStoredAppSessionToken(), null);
    assert.deepEqual(redirects, []);
    assert.deepEqual(sessionAuthEvents, []);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkSessionAuthRedirectState();
    restoreWindow();
  }
});

test("injected app SDK clients retain the invalid-session cleanup boundary", async () => {
  const {
    getCloudRouterAppSdkClient,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkSessionAuthRuntime();
  const host = globalThis as typeof globalThis & {
    __SDKWORK_CLOUDROUTER_ROUTER_APP_SDK_CLIENT__?: unknown;
  };
  const injectedDescriptor = Object.getOwnPropertyDescriptor(
    host,
    "__SDKWORK_CLOUDROUTER_ROUTER_APP_SDK_CLIENT__",
  );
  const restoreWindow = installPortalAuthRedirectWindow({
    hash: "",
    hostname: "127.0.0.1",
    pathname: "/console/membership",
    replace: () => {},
    search: "",
  });
  const invalidSessionProblem = {
    code: 40103,
    detail: "invalid or expired IAM session",
    status: 401,
    title: "Invalid token",
  };

  try {
    resetCloudRouterSdkSessionAuthRedirectState();
    storeAppSessionFromResult({
      code: 0,
      data: {
        accessToken: "stale-access-token",
        authToken: "stale-auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    });
    Object.defineProperty(host, "__SDKWORK_CLOUDROUTER_ROUTER_APP_SDK_CLIENT__", {
      configurable: true,
      value: {
        http: {
          request: async () => Promise.reject(invalidSessionProblem),
        },
      },
    });

    const client = getCloudRouterAppSdkClient();
    await assert.rejects(
      () => client.http.request("/memberships/current"),
      (error) => error === invalidSessionProblem,
    );
    assert.equal(loadStoredAppSessionToken(), null);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkSessionAuthRedirectState();
    if (injectedDescriptor) {
      Object.defineProperty(host, "__SDKWORK_CLOUDROUTER_ROUTER_APP_SDK_CLIENT__", injectedDescriptor);
    } else {
      delete host.__SDKWORK_CLOUDROUTER_ROUTER_APP_SDK_CLIENT__;
    }
    restoreWindow();
  }
});

test("generated SDK auth errors clear stale sessions on public pages without forcing login", async () => {
  const {
    handleCloudRouterSdkSessionAuthError,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkSessionAuthRuntime();
  const redirects: string[] = [];
  const restoreWindow = installPortalAuthRedirectWindow({
    hash: "",
    pathname: "/",
    replace: (to) => redirects.push(to),
    search: "",
  });

  try {
    resetCloudRouterSdkSessionAuthRedirectState();
    storeAppSessionFromResult({
      code: "200",
      data: {
        accessToken: "access-token",
        authToken: "auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    });

    assert.equal(handleCloudRouterSdkSessionAuthError({
      code: "4010",
      msg: "app session token has expired",
    }), true);

    assert.equal(loadStoredAppSessionToken(), null);
    assert.deepEqual(redirects, []);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkSessionAuthRedirectState();
    restoreWindow();
  }
});

test("generated SDK auth errors stay on local protected pages when dev redirect bypass is enabled", async () => {
  const {
    handleCloudRouterSdkSessionAuthError,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkSessionAuthRuntime();
  const redirects: string[] = [];
  const restoreWindow = installPortalAuthRedirectWindow({
    hash: "",
    hostname: "127.0.0.1",
    pathname: "/console/dashboard",
    replace: (to) => redirects.push(to),
    runtimeEnv: {
      VITE_SDKWORK_CLOUDROUTER_DEV_SESSION_AUTH_REDIRECT_BYPASS: "true",
    },
    search: "",
  });

  try {
    resetCloudRouterSdkSessionAuthRedirectState();
    storeAppSessionFromResult({
      code: "200",
      data: {
        accessToken: "access-token",
        authToken: "auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    });

    assert.equal(handleCloudRouterSdkSessionAuthError({
      code: "4010",
      msg: "app session token has expired",
    }), true);

    assert.equal(loadStoredAppSessionToken(), null);
    assert.deepEqual(redirects, []);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkSessionAuthRedirectState();
    restoreWindow();
  }
});

test("generated SDK auth errors open modal details on local protected pages by default", async () => {
  const {
    handleCloudRouterSdkSessionAuthError,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkSessionAuthRuntime();
  const redirects: string[] = [];
  const sessionAuthEvents: Array<Record<string, unknown>> = [];
  const restoreWindow = installPortalAuthRedirectWindow({
    hash: "",
    hostname: "127.0.0.1",
    pathname: "/console/dashboard",
    replace: (to) => redirects.push(to),
    sessionAuthEvents,
    search: "",
  });

  try {
    resetCloudRouterSdkSessionAuthRedirectState();
    storeAppSessionFromResult({
      code: "200",
      data: {
        accessToken: "access-token",
        authToken: "auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    });

    assert.equal(handleCloudRouterSdkSessionAuthError({
      code: "4010",
      msg: "app session token has expired",
    }), true);

    assert.equal(loadStoredAppSessionToken(), null);
    assert.deepEqual(redirects, []);
    assert.equal(sessionAuthEvents.length, 1);
    assert.equal(sessionAuthEvents[0]?.code, "4010");
    assert.equal(sessionAuthEvents[0]?.message, "app session token has expired");
    assert.equal(sessionAuthEvents[0]?.path, "/console/dashboard");
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkSessionAuthRedirectState();
    restoreWindow();
  }
});

test("generated SDK auth errors redirect from local protected pages when redirect mode is configured", async () => {
  const {
    handleCloudRouterSdkSessionAuthError,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkSessionAuthRuntime();
  const redirects: string[] = [];
  const restoreWindow = installPortalAuthRedirectWindow({
    hash: "",
    hostname: "127.0.0.1",
    pathname: "/console/dashboard",
    replace: (to) => redirects.push(to),
    runtimeEnv: {
      VITE_SDKWORK_SESSION_AUTH_UNAUTHORIZED_MODE: "redirect",
    },
    search: "",
  });

  try {
    resetCloudRouterSdkSessionAuthRedirectState();
    storeAppSessionFromResult({
      code: "200",
      data: {
        accessToken: "access-token",
        authToken: "auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    });

    assert.equal(handleCloudRouterSdkSessionAuthError({
      code: "4010",
      msg: "app session token has expired",
    }), true);

    assert.equal(loadStoredAppSessionToken(), null);
    assert.deepEqual(redirects, [
      "/auth/login?redirect=%2Fconsole%2Fdashboard",
    ]);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkSessionAuthRedirectState();
    restoreWindow();
  }
});

test("dependency backend failures on an admin page never end the operator session", async () => {
  // Regression: /admin/applications/analytics fans one page out across the
  // deployments and appstore backends. A 404 (route not deployed), a 403
  // (permission missing) or a 5xx (dependency offline) — even one whose detail
  // merely looked auth-shaped — used to be classified as an expired session,
  // which cleared the stored session and redirected to the login page.
  const {
    handleCloudRouterSdkSessionAuthError,
    isCloudRouterSdkSessionAuthError,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkSessionAuthRuntime();
  const redirects: string[] = [];
  const restoreWindow = installPortalAuthRedirectWindow({
    hash: "",
    hostname: "portal.example.com",
    pathname: "/admin/applications/analytics",
    replace: (to) => redirects.push(to),
    search: "",
  });

  try {
    resetCloudRouterSdkSessionAuthRedirectState();
    storeAppSessionFromResult({
      code: "200",
      data: {
        accessToken: "access-token",
        authToken: "auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    });

    const dependencyFailures = [
      { code: "NOT_FOUND", detail: "no matching route", httpStatus: 404, message: "no matching route" },
      { code: "FORBIDDEN", httpStatus: 403, message: "permission denied" },
      { code: "BAD_GATEWAY", httpStatus: 502, message: "HTTP Error 502" },
      // Auth-shaped prose on a non-401 status is the exact defect.
      { code: "NOT_FOUND", httpStatus: 404, message: "invalid token" },
      { code: "FORBIDDEN", httpStatus: 403, message: "not logged in" },
      { detail: "invalid or expired iam session", status: 500 },
    ];

    for (const failure of dependencyFailures) {
      assert.equal(isCloudRouterSdkSessionAuthError(failure), false, JSON.stringify(failure));
      assert.equal(handleCloudRouterSdkSessionAuthError(failure), false, JSON.stringify(failure));
    }

    assert.deepEqual(redirects, []);
    // The operator stays signed in: no dependency failure may clear the session.
    assert.notEqual(loadStoredAppSessionToken(), null);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkSessionAuthRedirectState();
    restoreWindow();
  }
});

test("generated SDK unauthorized errors redirect once and skip auth pages", async () => {
  const {
    handleCloudRouterSdkSessionAuthError,
    isCloudRouterSdkSessionAuthError,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkSessionAuthRuntime();
  const redirects: string[] = [];
  const restoreWindow = installPortalAuthRedirectWindow({
    hash: "",
    pathname: "/console/wallet",
    replace: (to) => redirects.push(to),
    search: "",
  });

  try {
    resetCloudRouterSdkSessionAuthRedirectState();

    assert.equal(isCloudRouterSdkSessionAuthError({
      code: "UNAUTHORIZED",
      httpStatus: 401,
      message: "Authentication failed",
    }), true);
    assert.equal(handleCloudRouterSdkSessionAuthError({
      code: "UNAUTHORIZED",
      httpStatus: 401,
      message: "Authentication failed",
    }), true);
    assert.equal(handleCloudRouterSdkSessionAuthError({
      code: "UNAUTHORIZED",
      httpStatus: 401,
      message: "Authentication failed",
    }), true);
    assert.deepEqual(redirects, ["/auth/login?redirect=%2Fconsole%2Fwallet"]);

    restoreWindow();
    const restoreAuthWindow = installPortalAuthRedirectWindow({
      hash: "",
      pathname: "/auth/login",
      replace: (to) => redirects.push(to),
      search: "?redirect=%2Fconsole%2Fwallet",
    });
    assert.equal(handleCloudRouterSdkSessionAuthError({
      code: "401",
      msg: "not logged in",
    }), true);
    assert.deepEqual(redirects, ["/auth/login?redirect=%2Fconsole%2Fwallet"]);
    restoreAuthWindow();
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkSessionAuthRedirectState();
    restoreWindow();
  }
});

test("generated SDK request boundary redirects when API responses report an expired app session", async () => {
  const {
    createCloudRouterAppSdkClient,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkSessionAuthRuntime();
  const redirects: string[] = [];
  // Client construction resolves base URLs against the page host
  // (ENVIRONMENT_SPEC §6.3), and the unauthorized handler redirects only on a
  // non-local host (local hosts default to modal mode), so the stub page host
  // mirrors the deployed (non-localhost) portal.
  const restoreWindow = installPortalAuthRedirectWindow({
    hash: "",
    hostname: "portal.example.com",
    pathname: "/console/api-keys",
    replace: (to) => redirects.push(to),
    search: "?tab=usage",
  });
  const previousFetch = globalThis.fetch;

  try {
    resetCloudRouterSdkSessionAuthRedirectState();
    storeAppSessionFromResult({
      code: "200",
      data: {
        accessToken: "access-token",
        authToken: "auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    });
    globalThis.fetch = async () => new Response(
      JSON.stringify({
        code: "4010",
        data: null,
        msg: "app session token has expired",
      }),
      {
        headers: { "content-type": "application/json" },
        status: 200,
      },
    );

    const client = createCloudRouterAppSdkClient({
      appBaseUrl: "https://example.test/app/v3/api",
    });

    await assert.rejects(
      () => client.http.get("/auth-required"),
      /app session token has expired/,
    );
    assert.equal(loadStoredAppSessionToken(), null);
    assert.deepEqual(redirects, ["/auth/login?redirect=%2Fconsole%2Fapi-keys%3Ftab%3Dusage"]);
  } finally {
    globalThis.fetch = previousFetch;
    clearStoredAppSessionToken();
    resetCloudRouterSdkSessionAuthRedirectState();
    restoreWindow();
  }
});

test("generated SDK request boundary clears sessions for invalid IAM session ProblemDetails", async () => {
  const {
    createCloudRouterAppSdkClient,
    resetCloudRouterSdkSessionAuthRedirectState,
  } = await loadSdkSessionAuthRuntime();
  const redirects: string[] = [];
  // Client construction resolves base URLs against the page host
  // (ENVIRONMENT_SPEC §6.3), and the unauthorized handler redirects only on a
  // non-local host (local hosts default to modal mode), so the stub page host
  // mirrors the deployed (non-localhost) portal.
  const restoreWindow = installPortalAuthRedirectWindow({
    hash: "",
    hostname: "portal.example.com",
    pathname: "/console/dashboard",
    replace: (to) => redirects.push(to),
    search: "",
  });
  const previousFetch = globalThis.fetch;

  try {
    resetCloudRouterSdkSessionAuthRedirectState();
    storeAppSessionFromResult({
      code: "200",
      data: {
        accessToken: "stale-access-token",
        authToken: "stale-auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    });
    globalThis.fetch = async () => new Response(
      JSON.stringify({
        code: 40103,
        detail: "invalid or expired IAM session",
        i18nKey: "errors.result.40103",
        instance: "GET /app/v3/api/ai/dashboard/overview",
        operationId: "dashboard.overview.retrieve",
        status: 401,
        title: "Invalid token",
        traceId: "eb9cbae506d84c7a868ffbf53a43a553",
        type: "https://docs.sdkwork.com/problems/40103",
      }),
      {
        headers: { "content-type": "application/problem+json" },
        status: 401,
      },
    );

    const client = createCloudRouterAppSdkClient({
      appBaseUrl: "https://example.test/app/v3/api",
    });

    await assert.rejects(
      () => client.http.get("/ai/dashboard/overview"),
      /invalid or expired IAM session/,
    );
    assert.equal(loadStoredAppSessionToken(), null);
    assert.deepEqual(redirects, ["/auth/login?redirect=%2Fconsole%2Fdashboard"]);
  } finally {
    globalThis.fetch = previousFetch;
    clearStoredAppSessionToken();
    resetCloudRouterSdkSessionAuthRedirectState();
    restoreWindow();
  }
});

test("dashboard SDK requests send the IAM dual-token headers", async () => {
  const { createCloudRouterAppSdkClient } = await loadSdkSessionAuthRuntime();
  const previousFetch = globalThis.fetch;
  let requestHeaders: Headers | undefined;

  try {
    storeAppSessionFromResult({
      code: 0,
      data: {
        accessToken: "dashboard-access-token",
        authToken: "dashboard-auth-token",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    });
    globalThis.fetch = async (_input, init) => {
      requestHeaders = new Headers(init?.headers);
      return new Response(JSON.stringify({ code: 0, data: {} }), {
        headers: { "content-type": "application/json" },
        status: 200,
      });
    };

    const client = createCloudRouterAppSdkClient({
      appBaseUrl: "https://example.test/app/v3/api",
    });
    await client.ai.dashboard.overview.retrieve({});

    assert.equal(requestHeaders?.get("Access-Token"), "dashboard-access-token");
    assert.equal(requestHeaders?.get("Authorization"), "Bearer dashboard-auth-token");
  } finally {
    globalThis.fetch = previousFetch;
    clearStoredAppSessionToken();
  }
});

test("portal wires console and admin routes through the protected session guard", () => {
  const appSource = readPortalFile("./src/App.tsx");
  const guardSource = readPortalFile("./src/auth/protectedPortalRoutes.ts");
  const sharedAuthSource = readPortalFile("./packages/sdkwork-cloudroutes-pc-commons/src/portal-auth.ts");

  assert.match(appSource, /RequirePortalSession/);
  assert.match(appSource, /SdkworkSessionAuthBrowserRoot|SdkworkSessionAuthUnauthorizedProvider/);
  assert.match(appSource, /<Route path="\/console" element=\{<PortalErrorBoundary><RequirePortalSession><ConsoleLayout/);
  assert.match(appSource, /RequireAdminSession/);
  assert.match(appSource, /<Route path="\/admin" element=\{<PortalErrorBoundary><RequireAdminSession><AdminLayout/);
  assert.match(appSource, /<Route path="\*" element=\{<Navigate to="\/console\/dashboard" replace \/>} \/>/);
  assert.match(appSource, /<Route path="\*" element=\{<Navigate to="\/admin\/dashboard" replace \/>} \/>/);
  assert.match(guardSource, /usePortalIamSession/);
  assert.match(guardSource, /PortalAuthenticatedAuthRouteGuard/);
  assert.match(guardSource, /resolvePortalAuthenticatedAuthRouteRedirect/);
  assert.match(sharedAuthSource, /sanitizePortalAuthRedirect/);
  assert.match(guardSource, /buildPortalAuthLoginRedirect/);
  assert.match(guardSource, /verifyCurrentPortalAdminAccess/);
  assert.match(guardSource, /RequireAdminSession/);
  assert.match(guardSource, /adminAccessState === 'forbidden'/);
  assert.match(guardSource, /shared\.auth\.adminAccess\.forbiddenTitle/);
  assert.doesNotMatch(guardSource, /adminAccessState === 'forbidden'[\s\S]*to: '\/console\/dashboard'/);
  assert.match(guardSource, /@sdkwork\/cloudroutes-pc-commons\/runtime/);
  assert.doesNotMatch(guardSource, /sdkwork-cloudroutes-pc-commons\/runtime/);
  assert.match(sharedAuthSource, /hasPortalIamSession/);
  assert.match(sharedAuthSource, /loadStoredAppSessionToken/);
  assert.match(sharedAuthSource, /isSdkworkIamSessionAuthenticated/);
  assert.doesNotMatch(guardSource, /\bfetch\s*\(/);
  assert.doesNotMatch(guardSource, /\baxios\b/);
  assert.doesNotMatch(guardSource, /Authorization/);
  assert.doesNotMatch(guardSource, /Access-Token/);
  assert.doesNotMatch(sharedAuthSource, /\bfetch\s*\(/);
  assert.doesNotMatch(sharedAuthSource, /\baxios\b/);
  assert.doesNotMatch(sharedAuthSource, /Authorization/);
  assert.doesNotMatch(sharedAuthSource, /Access-Token/);
});

test("console and admin logout revoke the current IAM session through the app SDK", () => {
  const consoleLayoutSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-console-shell/src/ConsoleLayout.tsx");
  const adminLayoutSource = readAdminLayoutSource();
  const sessionServiceSource = readPortalFile("./packages/sdkwork-cloudroutes-pc-commons/src/sessionService.ts");

  assert.match(consoleLayoutSource, /revokeAppSession/);
  assert.doesNotMatch(consoleLayoutSource, /clearAppSession/);
  assert.match(adminLayoutSource, /revokeAppSession/);
  const awaitedLogoutNavigationPattern =
    /await revokeAppSession\(\);\s*\} finally \{\s*navigate\('\/', \{ replace: true \}\);/;
  assert.match(consoleLayoutSource, awaitedLogoutNavigationPattern);
  assert.match(adminLayoutSource, awaitedLogoutNavigationPattern);
  assert.match(consoleLayoutSource, /disabled=\{isLoggingOut\}/);
  assert.match(adminLayoutSource, /disabled=\{isLoggingOut\}/);
  assert.match(sessionServiceSource, /auth\.sessions\.current\.delete\(\)/);
  assert.match(sessionServiceSource, /finally \{\s*clearAppSession\(\);\s*\}/);
  assert.doesNotMatch(sessionServiceSource, /\bfetch\s*\(/);
  assert.doesNotMatch(sessionServiceSource, /\baxios\b/);
});

test("admin sidebar labels are resolved through i18n keys", () => {
  const adminLayoutSource = readAdminLayoutSource();
  const adminRegistrySource = readAdminRegistrySource();
  const iamContributionSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-iam/src/iamAdminContribution.ts");
  const i18nSource = readI18nResourceSource();

  assert.match(adminLayoutSource, /useTranslation/);
  assert.match(adminRegistrySource, /groupBlock\('admin\.menu\.home\.modelManagement'/);
  assert.match(adminRegistrySource, /groupBlock\('admin\.menu\.home\.upstreamManagement'/);
  assert.match(adminRegistrySource, /groupBlock\('admin\.menu\.home\.dataManagement'/);
  assert.match(adminRegistrySource, /labelKey:\s*'admin\.menu\.analytics'/);
  assert.match(iamContributionSource, /labelKey:\s*'admin\.menu\.iam\.authSettings'/);
  assert.match(adminLayoutSource, /t\(group\.groupKey\)/);
  assert.match(adminLayoutSource, /t\(item\.labelKey\)/);
  assert.match(adminLayoutSource, /t\('admin\.menu\.logout'\)/);

  for (const hardcodedText of ["App Store", "Agent Skills", "Auth Settings", "Admin Backend"]) {
    assert.doesNotMatch(adminLayoutSource, new RegExp(`label:\\s*['"\`]${hardcodedText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}['"\`]`));
    assert.doesNotMatch(adminLayoutSource, new RegExp(`>\\s*${hardcodedText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*<`));
    assert.doesNotMatch(adminRegistrySource, new RegExp(`label:\\s*['"\`]${hardcodedText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}['"\`]`));
  }

  for (const key of [
    "admin.menu.home.modelManagement",
    "admin.menu.home.upstreamManagement",
    "admin.menu.home.dataManagement",
    "admin.menu.analytics",
    "admin.menu.iam.authSettings",
    "admin.menu.logout",
  ]) {
    assert.match(i18nSource, new RegExp(`"${key.replaceAll(".", "\\.")}"`), `${key} must be present in i18n resources`);
  }
});

test("cloud router i18n resources are split by business domain", () => {
  const indexSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-i18n/src/index.ts");
  const resourceFiles = readI18nResourceFiles()
    .filter((file) => !file.relativePath.endsWith("/types.ts") && !file.relativePath.endsWith("/merge.ts"));
  const resourceIndex = resourceFiles.find((file) => file.relativePath === "./packages/sdkwork-cloudrouter-pc-i18n/src/resources/index.ts");
  const businessResourceFiles = resourceFiles.filter((file) => file.relativePath !== "./packages/sdkwork-cloudrouter-pc-i18n/src/resources/index.ts");

  assert.ok(resourceIndex, "i18n package must expose a resources/index.ts aggregator");
  assert.match(indexSource, /from '\.\/resources'/);
  assert.doesNotMatch(indexSource, /const resources\s*=\s*\{/);
  assert.ok(indexSource.split(/\r?\n/).length <= 100, "i18n entrypoint must stay below 100 lines");
  assert.ok((resourceIndex?.source ?? "").split(/\r?\n/).length <= 220, "i18n resources aggregator must stay below 220 lines");
  assert.ok(businessResourceFiles.length >= 30, "i18n resources must be split into focused business files");

  for (const file of businessResourceFiles) {
    const lineCount = file.source.split(/\r?\n/).length;
    // Large admin catalogs (domain center, marketing, payments) carry both
    // locales in one file; the budget keeps them from growing into
    // unbounded monoliths while allowing the current catalog size.
    assert.ok(lineCount <= 1400, `${file.relativePath} must stay below 1400 lines, got ${lineCount}`);
    assert.match(file.source, /\ben:\s*\{/, `${file.relativePath} must define English messages`);
    assert.match(file.source, /\bzh:\s*\{/, `${file.relativePath} must define Chinese messages`);
  }
});

test("admin module registry labels have English and Chinese translations", () => {
  const adminRegistrySource = readAdminRegistrySource();
  const i18nSource = readI18nResourceSource();
  const enKeys = findI18nLocaleKeys(i18nSource, "en");
  const zhKeys = findI18nLocaleKeys(i18nSource, "zh");
  const registryKeys = new Set([
    ...findOrderedMatches(adminRegistrySource, /nameKey:\s*'([^']+)'/g),
    ...findOrderedMatches(adminRegistrySource, /groupBlock\('([^']+)'/g),
    ...findOrderedMatches(adminRegistrySource, /labelKey:\s*'([^']+)'/g),
  ]);

  assert.ok(registryKeys.has("admin.header.home"), "home module must be covered");
  assert.ok(registryKeys.has("admin.header.operations"), "operations module must be covered");

  for (const key of [...registryKeys].sort()) {
    assert.ok(enKeys.has(key), `${key} must be present in English i18n resources`);
    assert.ok(zhKeys.has(key), `${key} must be present in Chinese i18n resources`);
  }
});

test("direct admin translation lookups without fallbacks have English and Chinese translations", () => {
  const i18nSource = readI18nResourceSource();
  const enKeys = findI18nLocaleKeys(i18nSource, "en");
  const zhKeys = findI18nLocaleKeys(i18nSource, "zh");
  const sourceFiles = [
    ...readPortalSourceFiles("./src/"),
    ...readPortalSourceFiles("./packages/"),
  ].filter((file) => file.relativePath !== "./packages/sdkwork-cloudrouter-pc-i18n/src/index.ts");
  const missingLookups: string[] = [];

  for (const file of sourceFiles) {
    for (const key of findOrderedMatches(file.source, /\bt\(\s*['"](admin\.[A-Za-z0-9_.-]+)['"]\s*\)/g)) {
      if (!enKeys.has(key) || !zhKeys.has(key)) {
        missingLookups.push(`${key} in ${file.relativePath}`);
      }
    }
  }

  assert.deepEqual(missingLookups.sort(), []);
});

test("admin site settings stay in operations while auth settings move to IAM", () => {
  const adminRegistrySource = readAdminRegistrySource();
  const iamContributionSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-iam/src/iamAdminContribution.ts");
  const i18nSource = readI18nResourceSource();
  const homeLayoutModule = findAdminModuleMenuSource(adminRegistrySource, "home");
  const operationsLayoutModule = findAdminModuleMenuSource(adminRegistrySource, "operations");
  const homeHeaderModule = findAdminModuleDefinitionSource(adminRegistrySource, "home");
  const operationsHeaderModule = findAdminModuleDefinitionSource(adminRegistrySource, "operations");

  assert.doesNotMatch(homeLayoutModule, /path:\s*'\/admin\/(settings|site|iam\/auth-settings)'/);
  assert.doesNotMatch(iamContributionSource, /path:\s*'\/admin\/settings'/);

  assert.match(operationsLayoutModule, /groupBlock\('admin\.menu\.ops\.system'/);
  assert.match(operationsLayoutModule, /path:\s*'\/admin\/site',\s*labelKey:\s*'admin\.menu\.siteSettings'/);
  assert.match(iamContributionSource, /groupKey:\s*'admin\.menu\.iam\.authentication'/);
  assert.match(iamContributionSource, /path:\s*'\/admin\/iam\/auth-settings',\s*labelKey:\s*'admin\.menu\.iam\.authSettings'/);

  assert.doesNotMatch(homeHeaderModule, /'\/admin\/(settings|site|iam\/auth-settings)'/);
  assert.match(operationsHeaderModule, /'\/admin\/site'/);
  assert.doesNotMatch(operationsHeaderModule, /'\/admin\/settings'/);
  assert.match(i18nSource, /"admin\.menu\.ops\.system":\s*"System Settings"/);
});

test("admin dashboard is a top-level sidebar item", () => {
  const adminLayoutSource = readAdminLayoutSource();
  const adminRegistrySource = readAdminRegistrySource();

  assert.match(
    adminRegistrySource,
    /moduleId:\s*'home',\s*items:\s*\[\s*itemBlock\(\{\s*path:\s*'\/admin\/dashboard',\s*labelKey:\s*'admin\.menu\.dashboard'/s,
  );
  assert.match(adminLayoutSource, /currentModuleMenu\.items\?\.map\(\(item\) => \(/);
  assert.doesNotMatch(adminRegistrySource, /groupBlock\('admin\.menu\.home\.overview'/);
});

test("admin model vendor item is grouped under model management", () => {
  const adminRegistrySource = readAdminRegistrySource();
  const i18nSource = readI18nResourceSource();

  assert.match(
    adminRegistrySource,
    /groupBlock\('admin\.menu\.home\.modelManagement',\s*\[\s*itemBlock\(\{\s*path:\s*'\/admin\/model',\s*labelKey:\s*'admin\.menu\.models'/s,
  );

  const modelManagementGroup = findAdminMenuGroupSource(adminRegistrySource, "admin.menu.home.modelManagement");
  assert.match(modelManagementGroup, /path:\s*'\/admin\/model'/);
  assert.match(i18nSource, /"admin\.menu\.home\.modelManagement":\s*"Model Management"/);
  assert.match(i18nSource, /"admin\.menu\.home\.modelManagement":\s*"\u6a21\u578b\u7ba1\u7406"/);
  assert.match(i18nSource, /"admin\.layout\.links\.models":\s*"Model Vendors"/);
  assert.match(i18nSource, /"admin\.menu\.models":\s*"Model Vendors"/);
  assert.match(i18nSource, /"admin\.layout\.links\.models":\s*"\u6a21\u578b\u5382\u5546\u7ba1\u7406"/);
  assert.match(i18nSource, /"admin\.menu\.models":\s*"\u6a21\u578b\u5382\u5546\u7ba1\u7406"/);
  assert.doesNotMatch(i18nSource, /\u6a21\u578b\u5e73\u53f0\u7ba1\u7406/);
});

test("upstream administration exposes independent supplier, account, and group navigation entries", () => {
  const adminRegistrySource = readAdminRegistrySource();
  const i18nSource = readI18nResourceSource();

  assert.match(
    adminRegistrySource,
    /groupBlock\('admin\.menu\.home\.modelManagement'[\s\S]*groupBlock\('admin\.menu\.home\.upstreamManagement'/,
  );
  assert.match(
    adminRegistrySource,
    /groupBlock\('admin\.menu\.home\.upstreamManagement',\s*\[\s*itemBlock\(\{\s*path:\s*'\/admin\/upstream\/suppliers',\s*labelKey:\s*'admin\.menu\.upstream\.suppliers'/s,
  );
  assert.match(adminRegistrySource, /itemBlock\(\{\s*path:\s*'\/admin\/upstream\/accounts',\s*labelKey:\s*'admin\.menu\.upstream\.accounts'/);
  assert.match(adminRegistrySource, /itemBlock\(\{\s*path:\s*'\/admin\/upstream\/account-groups',\s*labelKey:\s*'admin\.menu\.upstream\.accountGroups'/);

  assert.doesNotMatch(adminRegistrySource, /groupBlock\('admin\.menu\.home\.userManagement'/);
  assert.doesNotMatch(adminRegistrySource, /groupBlock\('admin\.menu\.home\.agentSkills'/);
  assert.match(i18nSource, /"admin\.menu\.home\.upstreamManagement":\s*"Supplier Management"/);
  assert.match(i18nSource, /"admin\.menu\.home\.upstreamManagement":\s*"\u4f9b\u5e94\u5546\u7ba1\u7406"/);
  assert.match(i18nSource, /"admin\.menu\.upstream\.suppliers":\s*"Suppliers"/);
  assert.match(i18nSource, /"admin\.menu\.upstream\.suppliers":\s*"\u4f9b\u5e94\u5546"/);
  assert.match(i18nSource, /"admin\.menu\.upstream\.accounts":\s*"Supplier Accounts"/);
  assert.match(i18nSource, /"admin\.menu\.upstream\.accounts":\s*"\u4f9b\u5e94\u5546\u8d26\u53f7"/);
  assert.match(i18nSource, /"admin\.menu\.upstream\.accountGroups":\s*"Supplier Account Groups"/);
  assert.match(i18nSource, /"admin\.menu\.upstream\.accountGroups":\s*"\u4f9b\u5e94\u5546\u8d26\u53f7\u5206\u7ec4"/);
});

test("upstream credentials never expose plaintext after submission", () => {
  const accountSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-upstream/src/accountsPage.tsx");
  const serviceSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-upstream/src/upstreamService.ts");

  assert.doesNotMatch(accountSource, /rawSecret|credential\.secret|oneTimeSecret/);
  // The secret input stays password-masked by default (showSecret starts false)
  // and only reveals through the explicit eye toggle; autocomplete stays off.
  assert.match(accountSource, /name="secret" type=\{showSecret \? 'text' : 'password'\} autoComplete="new-password"/);
  assert.match(serviceSource, /createCredential/);
  assert.doesNotMatch(serviceSource, /rawSecret/);
  assert.doesNotMatch(serviceSource, /fetch\(|axios|authorization/i);
});

test("upstream copy-to-group uses the copy dialog so the new account receives an API key", () => {
  const accountSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-upstream/src/accountsPage.tsx");
  // Copy-to must open the full copy dialog (required API key, resources, group
  // selection) instead of creating an account directly without a credential.
  assert.match(accountSource, /onCopyTo=\{\(\) => setEditor\(\{ mode: 'copy', account \}\)\}/);
  assert.match(accountSource, /function AccountMoveModal\(/);
  assert.doesNotMatch(accountSource, /function AccountTransferModal\(/);
  const moveStart = accountSource.indexOf("function AccountMoveModal(");
  const credentialsStart = accountSource.indexOf("function AccountCredentials(");
  assert.ok(moveStart >= 0 && credentialsStart > moveStart);
  const moveSource = accountSource.slice(moveStart, credentialsStart);
  // Moving reuses the same account record (credentials stay attached) and never
  // creates a new account record.
  assert.doesNotMatch(moveSource, /upstreamService\.accounts\.create\(/);
  assert.match(moveSource, /syncAccountGroupMembership\(account\.id, group, shouldBeMember\)/);
});

test("upstream edit dialog can reveal the stored API key plaintext on demand", () => {
  const accountSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-upstream/src/accountsPage.tsx");
  const serviceSource = readPortalFile("./packages/sdkwork-cloudrouter-pc-admin-upstream/src/upstreamService.ts");

  assert.match(accountSource, /upstreamService\.accounts\.revealCredentialSecret\(/);
  assert.match(accountSource, /setApiKeyInput\(revealed\.secret\)/);
  assert.match(accountSource, /setApiKeyOriginal\(revealed\.secret\)/);
  assert.match(serviceSource, /credentials\.secrets\.retrieve\(/);
});

test("admin module registry exposes the owned commercial management centers", () => {
  const adminRegistrySource = readAdminRegistrySource();
  const packageJson = JSON.parse(readPortalFile("./package.json")) as { dependencies: Record<string, string> };
  const appSource = readPortalFile("./src/App.tsx");
  const adminHostSource = readPortalFile("./src/admin/cloudRouterAdminHostMount.tsx");
  const operationsMenu = findAdminModuleMenuSource(adminRegistrySource, "operations");

  // The Account Centre module inserts after the identity modules (money is
  // attributed to IAM subjects) and before the commerce centers.
  assert.deepEqual(findOrderedMatches(adminRegistrySource, /id:\s*'([^']+)'/g), ["home", "dataCenter", "appCenter", "accountCenter", "membershipCenter", "communityCenter", "courseCenter", "rechargeCenter", "marketingCenter", "partnerCenter", "paymentCenter", "storageCenter", "domainCenter", "documentCenter", "operations"]);
  assert.deepEqual(findOrderedMatches(adminRegistrySource, /moduleId:\s*'([^']+)'/g), ["home", "dataCenter", "appCenter", "accountCenter", "membershipCenter", "communityCenter", "courseCenter", "rechargeCenter", "partnerCenter", "marketingCenter", "paymentCenter", "storageCenter", "domainCenter", "documentCenter", "operations"]);
  assert.doesNotMatch(operationsMenu, /\/admin\/oauth/);
  // `mcp` is a live capability module (`/admin/mcp`, `/admin/mcp/categories`), so the
  // legacy-path guard must not treat it as a retired admin surface. Every other
  // entry in the list is still forbidden.
  assert.doesNotMatch(adminRegistrySource, /path:\s*'\/admin\/(catalog|orders|finance|wallet|oauth|service-providers|agents|prompts|announcement|user|organization)'/);
  assert.doesNotMatch(
    adminRegistrySource,
    /path:\s*'\/admin\/mcp\/(?!categories'|:serverKey')/,
    "only the MCP catalog and its per-server detail routes may live under /admin/mcp",
  );
  // The Account Centre owns `/admin/accounts`; the retired `/admin/wallet` alias
  // must never come back as a second money surface.
  assert.doesNotMatch(adminRegistrySource, /path:\s*'\/admin\/(wallet|billing|ledger)/);
  assert.match(adminRegistrySource, /path:\s*'\/admin\/accounts\/overview'/);

  for (const pkg of [
    "@sdkwork/cloudrouter-pc-admin-catalog",
    "@sdkwork/cloudrouter-pc-admin-orders",
    "@sdkwork/cloudrouter-pc-admin-finance",
    "@sdkwork/cloudrouter-pc-admin-wallet",
    "@sdkwork/cloudrouter-pc-admin-messaging",
    "@sdkwork/cloudrouter-pc-admin-agents",
    "@sdkwork/cloudrouter-pc-admin-prompts",
    "@sdkwork/cloudrouter-pc-admin-mcp",
    "@sdkwork/cloudrouter-pc-admin-announcement",
    "@sdkwork/cloudrouter-pc-admin-user",
    "@sdkwork/cloudrouter-pc-admin-organization",
    "@sdkwork/cloudrouter-pc-admin-oauth",
    "@sdkwork/cloudrouter-pc-admin-service-provider",
  ]) {
    assert.equal(packageJson.dependencies[pkg], undefined, `package.json must not depend on ${pkg}`);
  }

  assert.doesNotMatch(`${appSource}\n${adminHostSource}`, /\b(CatalogAdmin|OrdersAdmin|FinanceAdmin|WalletAdmin|OauthAdmin|ServiceProviderAdmin|SkillAdmin|PromptsAdmin|McpAdmin|AnnouncementAdmin|UserAdmin|OrganizationAdmin|MessagingAdmin)\b/);
  assert.match(adminHostSource, /ModelAdmin|UpstreamAdmin|RecordAdmin|AnalyticsAdmin|MonitorAdmin|RateLimitAdmin/);
});

test("admin relay home menu excludes retired platform and commerce groups", () => {
  const adminRegistrySource = readAdminRegistrySource();

  assert.doesNotMatch(adminRegistrySource, /groupBlock\('admin\.menu\.home\.agentSkills'/);
  assert.doesNotMatch(adminRegistrySource, /groupBlock\('admin\.menu\.home\.userManagement'/);
  assert.doesNotMatch(adminRegistrySource, /groupBlock\('admin\.menu\.home\.productPlatform'/);
  assert.doesNotMatch(adminRegistrySource, /path:\s*'\/admin\/agents'/);
  // The skills surface is an active AI-foundation capability now; only the
  // retired relay menu group is gone.
  assert.match(adminRegistrySource, /groupBlock\('admin\.menu\.home\.aiFoundation'/);
  assert.match(
    adminRegistrySource,
    /path:\s*'\/admin\/skill',\s*labelKey:\s*'admin\.menu\.skills'/,
  );
});

test("admin usage records and analytics are grouped under home data management", () => {
  const adminRegistrySource = readAdminRegistrySource();
  const i18nSource = readI18nResourceSource();
  const homeMenu = findAdminModuleMenuSource(adminRegistrySource, "home");
  const operationsMenu = findAdminModuleMenuSource(adminRegistrySource, "operations");
  const homeHeaderModule = findAdminModuleDefinitionSource(adminRegistrySource, "home");
  const operationsHeaderModule = findAdminModuleDefinitionSource(adminRegistrySource, "operations");

  assert.match(
    homeMenu,
    /groupBlock\('admin\.menu\.home\.dataManagement',\s*\[\s*itemBlock\(\{\s*path:\s*'\/admin\/record',\s*labelKey:\s*'admin\.menu\.records'[\s\S]*itemBlock\(\{\s*path:\s*'\/admin\/analytics',\s*labelKey:\s*'admin\.menu\.analytics'/,
  );

  assert.doesNotMatch(operationsMenu, /path:\s*'\/admin\/record'/);
  assert.doesNotMatch(operationsMenu, /path:\s*'\/admin\/analytics'/);
  assert.match(homeHeaderModule, /'\/admin\/record'/);
  assert.match(homeHeaderModule, /'\/admin\/analytics'/);
  assert.doesNotMatch(operationsHeaderModule, /'\/admin\/record'/);
  assert.doesNotMatch(operationsHeaderModule, /'\/admin\/analytics'/);
  assert.match(i18nSource, /"admin\.menu\.home\.dataManagement":\s*"Data Management"/);
  assert.match(i18nSource, /"admin\.menu\.home\.dataManagement":\s*"\u6570\u636e\u7ba1\u7406"/);
});

test("admin sidebar menu groups are expanded by default", () => {
  const adminLayoutSource = readAdminLayoutSource();

  assert.match(adminLayoutSource, /const ADMIN_SIDEBAR_GROUPS_DEFAULT_OPEN = true/);
  assert.match(adminLayoutSource, /defaultOpen=\{ADMIN_SIDEBAR_GROUPS_DEFAULT_OPEN\}/);
  assert.doesNotMatch(adminLayoutSource, /defaultOpen=\{group\.items\.some/);
});

test("portal composes appbase auth and Tauri host packages through workspace installs", () => {
  const packageJson = JSON.parse(readPortalFile("./package.json")) as { dependencies: Record<string, string> };
  const viteConfigSource = readPortalFile("./vite.config.ts");
  const workspaceSource = readRepoFile("pnpm-workspace.yaml");
  const tauriBridgeSource = readPortalFile("./src/auth/cloudRouterTauriAuthHost.ts");
  const legacyAppbasePackageFamilyPattern = new RegExp(`packages/${["pc-react", "identity"].join("/")}`);

  assert.equal(packageJson.dependencies["@sdkwork/auth-pc-react"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/auth-runtime-pc-react"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/iam-contracts"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/iam-core-pc-react"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/iam-react"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/iam-runtime"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/iam-sdk-adapter"], undefined);
  assert.equal(packageJson.dependencies["@sdkwork/iam-sdk-ports"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/iam-service"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/runtime-bootstrap"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/appbase-pc-react"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/core-pc-react"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/host-pc-react"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/host-tauri-pc-react"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/i18n-pc-react"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/ui-pc-react"], "workspace:*");
  // qrcode stays pinned to ^1.5.4 via the root pnpm-workspace.yaml catalog
  // (`qrcode: ^1.5.4` in the catalog block); the app consumes it with the
  // workspace `catalog:` protocol per the pnpm workspace dependency standard.
  assert.equal(packageJson.dependencies.qrcode, "catalog:");
  assert.match(workspaceSource, /^\s+qrcode:\s\^1\.5\.4$/m);
  // react-hook-form is likewise catalog-managed (root catalog: ^7.85.0).
  assert.equal(packageJson.dependencies["react-hook-form"], "catalog:");
  assert.match(workspaceSource, /^\s+react-hook-form:\s\^7\.85\.0$/m);

  assert.match(viteConfigSource, /cloudrouter-portal-pnpm-workspace-resolver/);
  assert.doesNotMatch(viteConfigSource, /find: '@sdkwork\//);
  assert.match(workspaceSource, /packages\/pc-react\/foundation\/(?:\*|sdkwork-i18n-pc-react)/);
  assert.match(workspaceSource, /sdkwork-core\/sdkwork-core-pc-react/);
  assert.match(workspaceSource, /sdkwork-iam\/apps\/sdkwork-iam-pc\/packages\/(?:\*|sdkwork-auth-pc-react)/);
  assert.match(workspaceSource, /packages\/common\/foundation\/(?:\*|sdkwork-runtime-bootstrap)/);
  assert.match(workspaceSource, /sdkwork-iam\/apps\/sdkwork-iam-common\/packages\/(?:\*|sdkwork-iam-runtime)/);
  assert.doesNotMatch(viteConfigSource, legacyAppbasePackageFamilyPattern);
  assert.doesNotMatch(workspaceSource, legacyAppbasePackageFamilyPattern);

  assert.match(tauriBridgeSource, /from '@sdkwork\/host-tauri-pc-react'/);
  assert.match(tauriBridgeSource, /createTauriHostBridge/);
  assert.match(tauriBridgeSource, /evaluateTauriHostBridgeReadiness/);
});

test("portal imports auth runtime session helpers through exported workspace subpaths", () => {
  const sdkClientsSource = readPortalFile("./packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts");
  const iamRuntimeSource = readPortalFile("./packages/sdkwork-cloudroutes-pc-commons/src/iam-runtime.ts");
  const iamSessionProjectionSource = readPortalFile(
    "./packages/sdkwork-cloudroutes-pc-commons/src/iam-runtime-session-projection.ts",
  );
  const authRuntimePackageJson = JSON.parse(readRepoFile(
    "../sdkwork-iam/apps/sdkwork-iam-pc/packages/sdkwork-auth-runtime-pc-react/package.json",
  )) as {
    exports: Record<string, {
      default?: string;
      import?: string;
      types?: string;
    }>;
  };

  assert.match(
    sdkClientsSource,
    /from '@sdkwork\/auth-runtime-pc-react\/attachSdkworkSdkSessionAuthBoundary'/,
  );
  assert.doesNotMatch(
    sdkClientsSource,
    /from '@sdkwork\/auth-runtime-pc-react';/,
  );
  assert.match(
    iamRuntimeSource,
    /from '@sdkwork\/auth-runtime-pc-react\/appbasePcAuthRuntime'/,
  );
  assert.match(
    iamSessionProjectionSource,
    /from '@sdkwork\/auth-runtime-pc-react\/appbasePcAuthSessionBridge'/,
  );

  const expectedExports = {
    "./appbasePcAuthRuntime": "./src/appbasePcAuthRuntime.ts",
    "./appbasePcAuthSessionBridge": "./src/appbasePcAuthSessionBridge.ts",
    "./attachSdkworkSdkSessionAuthBoundary": "./src/attachSdkworkSdkSessionAuthBoundary.ts",
    "./handleSdkworkSessionAuthUnauthorizedError": "./src/handleSdkworkSessionAuthUnauthorizedError.ts",
    "./sdkSessionAuthError": "./src/sdkSessionAuthError.ts",
  };

  for (const [subpath, entry] of Object.entries(expectedExports)) {
    assert.equal(authRuntimePackageJson.exports[subpath]?.types, entry);
    assert.equal(authRuntimePackageJson.exports[subpath]?.import, entry);
    assert.equal(authRuntimePackageJson.exports[subpath]?.default, entry);
  }
});

test("portal resolves sdkwork UI through workspace package exports", () => {
  const viteConfigSource = readPortalFile("./vite.config.ts");

  assert.match(viteConfigSource, /cloudrouter-portal-pnpm-workspace-resolver/);
  assert.match(viteConfigSource, /resolvePortalPackageModule/);
  assert.match(viteConfigSource, /readPackageImportEntry/);
  assert.doesNotMatch(viteConfigSource, /find: '@sdkwork\/ui-pc-react'/);
});

test("portal resolves T1 domain console packages through workspace installs", () => {
  const packageJson = JSON.parse(readPortalFile("./package.json")) as { dependencies: Record<string, string> };
  const viteConfigSource = readPortalFile("./vite.config.ts");
  const workspaceSource = readRepoFile("pnpm-workspace.yaml");

  assert.equal(packageJson.dependencies["@sdkwork/commerce-pc-admin-product"], undefined);
  assert.equal(packageJson.dependencies["@sdkwork/account-pc-wallet"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/membership-pc-membership"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/membership-pc-subscription"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/payment-pc-payment"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/order-pc-order"], "workspace:*");
  assert.equal(packageJson.dependencies["@sdkwork/commerce-service"], undefined);
  assert.equal(packageJson.dependencies['@sdkwork/cloudrouter-pc-admin-inventory'], undefined);
  assert.equal(packageJson.dependencies['@sdkwork/cloudrouter-pc-admin-file-platform'], undefined);
  assert.doesNotMatch(viteConfigSource, /find: '@sdkwork\/commerce-pc-admin-product'/);
  assert.doesNotMatch(viteConfigSource, /find: '@sdkwork\/account-pc-wallet'/);
  assert.doesNotMatch(viteConfigSource, /find: '@sdkwork\/membership-pc-membership'/);
  assert.doesNotMatch(viteConfigSource, /find: '@sdkwork\/payment-pc-payment'/);
  assert.doesNotMatch(viteConfigSource, /find: '@sdkwork\/commerce-service'/);
  assert.doesNotMatch(viteConfigSource, /find: '@sdkwork\/commerce-sdk-ports'/);
  assert.doesNotMatch(viteConfigSource, /find: '@sdkwork\/commerce-contracts'/);
  assert.doesNotMatch(viteConfigSource, /sdkworkCommerceRoot/);
  assert.match(viteConfigSource, /cloudrouter-portal-pnpm-workspace-resolver/);
  assert.doesNotMatch(workspaceSource, /^\s*- 'packages\/pc-react\//m);
  assert.match(workspaceSource, /sdkwork-account\/apps\/sdkwork-account-pc\/packages\/(?:\*|sdkwork-account-pc-wallet)/);
  assert.match(workspaceSource, /sdkwork-membership\/apps\/sdkwork-membership-pc\/packages\/(?:\*|sdkwork-membership-pc-membership)/);
  assert.match(workspaceSource, /sdkwork-payment\/apps\/sdkwork-payment-pc\/packages\/(?:\*|sdkwork-payment-pc-payment)/);
  assert.doesNotMatch(workspaceSource, /packages\/common\/commerce\/\*/);
  assert.equal(packageJson.dependencies["@sdkwork/commerce-pc-host"], undefined);
  assert.doesNotMatch(viteConfigSource, /find: 'react-i18next'/);
  assert.doesNotMatch(viteConfigSource, /find: 'react-router-dom'/);
  assert.doesNotMatch(viteConfigSource, /find: 'lucide-react'/);
});

test("portal serves the React external-store shim through an ESM compat module in Vite dev", () => {
  const compatSource = readPortalFile("./src/auth/useSyncExternalStoreShimCompat.ts");
  const withSelectorCompatSource = readPortalFile("./src/auth/useSyncExternalStoreWithSelectorCompat.ts");
  const viteConfigSource = readPortalFile("./vite.config.ts");

  // Anchored RegExps, never string prefixes: a string `find` is a Vite prefix
  // rule that keeps the residual subpath, so `use-sync-external-store/shim`
  // rewrote the explicit `shim/index.js` specifier emitted by @tiptap/react
  // into `<compat>.ts/index.js` and failed resolution.
  assert.ok(
    viteConfigSource.includes("/^use-sync-external-store\\/shim(?:\\/index\\.js)?$/"),
    "the React external-store shim alias must match the shim entrypoints exactly",
  );
  assert.match(viteConfigSource, /replacement: path\.resolve\(configDir, 'src\/auth\/useSyncExternalStoreShimCompat\.ts'\)/);
  assert.ok(
    viteConfigSource.includes("/^use-sync-external-store\\/shim\\/with-selector(?:\\.js)?$/"),
    "the with-selector shim alias must match the with-selector entrypoints exactly",
  );
  assert.match(viteConfigSource, /replacement: path\.resolve\(configDir, 'src\/auth\/useSyncExternalStoreWithSelectorCompat\.ts'\)/);
  assert.doesNotMatch(viteConfigSource, /source\.startsWith\('@radix-ui\/'\)/);
  assert.match(compatSource, /from 'react'/);
  assert.match(compatSource, /export \{ useSyncExternalStore \}/);
  assert.match(compatSource, /export default useSyncExternalStoreShim/);
  assert.match(withSelectorCompatSource, /useSyncExternalStoreWithSelector/);
  assert.match(withSelectorCompatSource, /export default useSyncExternalStoreWithSelectorShim/);
});

test("portal typecheck remains scoped to cloud router packages after appbase workspace reuse", () => {
  const packageJson = JSON.parse(readPortalFile("./package.json")) as { scripts: Record<string, string> };
  const typecheckSource = readPortalFile("./scripts/typecheck-owned-sources.mjs");

  assert.equal(packageJson.scripts.typecheck, "node scripts/typecheck-owned-sources.mjs");
  assert.equal(packageJson.scripts.lint, "node scripts/typecheck-owned-sources.mjs");
  assert.match(typecheckSource, /ts\.createProgram/);
  assert.match(typecheckSource, /ts\.getPreEmitDiagnostics/);
  assert.match(typecheckSource, /isOwnedSourcePath/);
  assert.doesNotMatch(typecheckSource, /noUnusedLocals.*false/);
  assert.doesNotMatch(typecheckSource, /noUnusedParameters.*false/);
});
