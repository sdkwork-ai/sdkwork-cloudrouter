import React, { useEffect, useState, useLayoutEffect, useMemo, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShellLayout, RouteFallback, ScrollToTop } from '@sdkwork/cloudrouter-pc-shell';
import { ConsoleLayout } from './route-shells/ConsoleLayoutRoute';
import { AdminLayout } from './route-shells/AdminLayoutRoute';
import { ensureCloudRouterDomainServiceProviders } from './bootstrap/domainServiceProviders.ts';
import {
  ensureCloudRouterAgentsWorkbenchI18n,
  ensureCloudRouterI18nFeature,
} from './i18n/featureLoader.ts';
import { ensureCloudRouterDocumentsAppSdkClient } from '@sdkwork/cloudroutes-pc-commons/documents-reference-runtime-adapter';
import {
  applyThemeColorPreference,
  applyThemePreference,
  persistThemePreference,
  persistThemeColorPreference,
  resolveEffectiveThemePreference,
  resolveInitialThemeColorPreference,
  resolveInitialThemePreference,
  type ResolvedThemePreference,
  type ThemeColorPreference,
  type ThemePreference,
} from './themePreference';
import { RequireAdminSession, RequirePortalSession, PortalAuthenticatedAuthRouteGuard } from './auth/protectedPortalRoutes';
import { SdkworkSessionAuthBrowserRoot } from './auth/CloudRouterSessionAuthRoot.tsx';
import { PortalErrorBoundary } from '@sdkwork/cloudroutes-pc-commons';
import { createCloudRouterPublicDocumentsClient } from '@sdkwork/cloudroutes-pc-commons';
import { PublicDocumentsRuntimeProvider } from '@sdkwork/documents-pc-public-documents/runtime';
import { createCloudRouterConsoleBusinessAccountMenuSlot } from './console-business/consoleBusinessNavbar';
import { applySdkCommerceThemeVariables } from './console-business/consoleCommerceTheme';
import { CommunityPortalRoutes } from '@sdkwork/cloudrouter-pc-community';
import { LEGAL_DOCUMENT_PATHS } from '@sdkwork/documents-pc-legal/paths';
import { PROMOTION_CAMPAIGN_ROUTE_PATH } from '@sdkwork/promotion-pc-coupon/campaign-path';

async function ensureConsoleServiceClients(): Promise<void> {
  const [
    { getCloudRouterAppSdkClient, getModelsAppSdkClient },
    { configureApiKeyServiceClients },
  ] = await Promise.all([
    import('@sdkwork/cloudrouter-pc-console-core/sdk'),
    import('@sdkwork/cloudrouter-pc-console-api-keys'),
  ]);
  configureApiKeyServiceClients({
    appClient: () => getCloudRouterAppSdkClient(),
    modelsClient: () => getModelsAppSdkClient(),
  });
}

const CloudRouterConsoleIamOauthMenuRoute = lazyRoute(
  async () => {
    await ensureCloudRouterI18nFeature('console');
    return import('./console-business/consoleIamOauthMenuHost');
  },
  'CloudRouterConsoleIamOauthMenuRoute',
);
const CloudRouterConsoleIamOfficialAccountsRoute = lazyRoute(
  async () => {
    await ensureCloudRouterI18nFeature('console');
    return import('./console-business/consoleIamOfficialAccountsHost');
  },
  'CloudRouterConsoleIamOfficialAccountsRoute',
);

const Home = lazyRoute(() => import('@sdkwork/cloudrouter-pc-home'), 'Home');
// Smart Hardware Market: the public storefront of the Product Center. It reads
// the buyer-facing catalog (categories, products, SKUs) and hands checkout to
// the shared order cashier, so the package stays a lazy route like every other
// portal page.
const HardwareMarketPage = lazyRoute(
  async () => {
    await Promise.all([
      ensureCloudRouterI18nFeature('public'),
      ensureCloudRouterDomainServiceProviders(),
    ]);
    return import('@sdkwork/cloudrouter-pc-hardware-market');
  },
  'HardwareMarketPage',
);
const HardwareMarketProductPage = lazyRoute(
  async () => {
    await Promise.all([
      ensureCloudRouterI18nFeature('public'),
      ensureCloudRouterDomainServiceProviders(),
    ]);
    return import('@sdkwork/cloudrouter-pc-hardware-market');
  },
  'HardwareMarketProductPage',
);
const Models = lazyRoute(
  async () => {
    await ensureCloudRouterI18nFeature('public');
    return import('@sdkwork/cloudrouter-pc-models/models');
  },
  'Models',
);
const ModelDetails = lazyRoute(
  async () => {
    await ensureCloudRouterI18nFeature('public');
    return import('@sdkwork/cloudrouter-pc-models/details');
  },
  'ModelDetails',
);
const Rankings = lazyRoute(
  async () => {
    await ensureCloudRouterI18nFeature('public');
    return import('@sdkwork/cloudrouter-pc-rankings');
  },
  'Rankings',
);
const Pricing = lazyRoute(
  async () => {
    await ensureCloudRouterI18nFeature('public');
    return import('@sdkwork/cloudrouter-pc-pricing');
  },
  'PricingPage',
);
const Docs = lazyRoute(
  async () => {
    await Promise.all([
      ensureCloudRouterI18nFeature('public'),
      ensureCloudRouterDocumentsAppSdkClient(),
    ]);
    return import('@sdkwork/documents-pc-api-reference');
  },
  'Docs',
);
const ApiReference = lazyRoute(
  async () => {
    await Promise.all([
      ensureCloudRouterI18nFeature('public'),
      ensureCloudRouterDocumentsAppSdkClient(),
    ]);
    return import('@sdkwork/documents-pc-api-reference');
  },
  'ApiReference',
);
const ProductDocs = lazyRoute(
  async () => {
    await Promise.all([
      ensureCloudRouterI18nFeature('public'),
      ensureCloudRouterDocumentsAppSdkClient(),
    ]);
    return import('@sdkwork/documents-pc-api-reference');
  },
  'ProductDocs',
);
const SdkReference = lazyRoute(
  async () => {
    await Promise.all([
      ensureCloudRouterI18nFeature('public'),
      ensureCloudRouterDocumentsAppSdkClient(),
    ]);
    return import('@sdkwork/documents-pc-sdk-reference');
  },
  'SdkReference',
);
// Public document center: /docs resolves published documents by slug or id and
// is served by the shared sdkwork-documents reader.
const PublicDocumentIndex = lazyRoute(
  async () => {
    await Promise.all([
      ensureCloudRouterI18nFeature('public'),
      ensureCloudRouterI18nFeature('publicDocuments'),
      ensureCloudRouterDocumentsAppSdkClient(),
    ]);
    return import('@sdkwork/documents-pc-public-documents');
  },
  'PublicDocumentIndexPage',
);
const PublicDocumentReader = lazyRoute(
  async () => {
    await Promise.all([
      ensureCloudRouterI18nFeature('public'),
      ensureCloudRouterI18nFeature('publicDocuments'),
      ensureCloudRouterDocumentsAppSdkClient(),
    ]);
    return import('@sdkwork/documents-pc-public-documents');
  },
  'PublicDocumentPage',
);
// Legal policy pages are owned by sdkwork-documents: the document bodies and
// their renderer ship in `@sdkwork/documents-pc-legal`, so the portal mounts
// the shared pages instead of duplicating legal copy per application.
const PrivacyPolicy = lazyRoute(
  async () => {
    await ensureCloudRouterI18nFeature('public');
    return import('@sdkwork/documents-pc-legal');
  },
  'PrivacyPolicyPage',
);
const TermsOfService = lazyRoute(
  async () => {
    await ensureCloudRouterI18nFeature('public');
    return import('@sdkwork/documents-pc-legal');
  },
  'TermsOfServicePage',
);
const CookiePolicy = lazyRoute(
  async () => {
    await ensureCloudRouterI18nFeature('public');
    return import('@sdkwork/documents-pc-legal');
  },
  'CookiePolicyPage',
);
const Playground = lazyRoute(
  async () => {
    await Promise.all([
      import('./styles/feature.css'),
      ensureCloudRouterI18nFeature('playground'),
      ensureCloudRouterDomainServiceProviders(),
    ]);
    return import('@sdkwork/cloudrouter-pc-playground');
  },
  'Playground',
);
const CloudRouterTokenPlanPage = lazyRoute(
  async () => {
    await Promise.all([
      import('./styles/feature.css'),
      ensureCloudRouterI18nFeature('console'),
      ensureCloudRouterDomainServiceProviders(),
    ]);
    return import('./token-plan/CloudRouterTokenPlanPage');
  },
  'CloudRouterTokenPlanPage',
);
// Order cashier: the payment backend emits `/cashier/{orderId}` and the order
// flow reaches `/me/orders/{orderId}/cashier` (same paths as sdkwork-im). The
// order-owned checkout dialog renders the cashier; this package only loads the
// order and drives the payment command.
const CloudRouterCashierPage = lazyRoute(
  async () => {
    await Promise.all([
      import('./styles/feature.css'),
      ensureCloudRouterI18nFeature('console'),
      ensureCloudRouterDomainServiceProviders(),
    ]);
    return import('@sdkwork/cloudrouter-pc-cashier');
  },
  'CloudRouterCashierPage',
);
const CloudRouterAuthRoutes = lazyRoute(() => import('./auth/CloudRouterAuthRoutes'), 'CloudRouterAuthRoutes');
// Hosted app sign-in entry: native applications open the platform's
// `/iam/v3/oauth/authorize` in the system browser and return through the
// registered deep link. It is a public redirect surface, declared outside the
// `/auth/*` guard so it never needs (or waits for) a portal session. Its
// `/oauth` alias and the `/oauth/desktop/launch` hand-off page follow the same
// rule: every route that exists only for a native application's browser login
// lives under `/oauth`, never inside the portal's `/auth` account surface.
const CloudRouterAppAuthorizeEntry = lazyRoute(
  () => import('./oauth/CloudRouterAppAuthorizeEntry'),
  'CloudRouterAppAuthorizeEntry',
);
const PartnerJoinLanding = lazyRoute(
  async () => {
    await ensureCloudRouterI18nFeature('public');
    return import('@sdkwork/cloudrouter-pc-partner-join');
  },
  'PartnerJoinLanding',
);
const PartnerJoinApply = lazyRoute(
  async () => {
    await ensureCloudRouterI18nFeature('public');
    return import('@sdkwork/cloudrouter-pc-partner-join');
  },
  'PartnerJoinApply',
);
const PartnerJoinStatus = lazyRoute(
  async () => {
    await ensureCloudRouterI18nFeature('public');
    return import('@sdkwork/cloudrouter-pc-partner-join');
  },
  'PartnerJoinStatus',
);
// Campaign landing page: a printed marketing QR code opens
// `/campaigns/{campaignId}`. The promotion domain owns the campaign copy, the
// coupon terms, and the claim command, so the portal mounts the shared promotion
// page (lazy-loaded like every other portal route) instead of re-implementing it.
const CloudRouterPromotionCampaignPage = lazyRoute(
  () => import('./promotion/CampaignRoute'),
  'CloudRouterPromotionCampaignPage',
);

const DashboardView = lazyRoute(() => import('@sdkwork/cloudrouter-pc-console-dashboard'), 'DashboardView');
const UsageView = lazyRoute(() => import('@sdkwork/cloudrouter-pc-console-usage'), 'UsageView');
const GatewayView = lazyRoute(() => import('@sdkwork/cloudrouter-pc-console-gateway'), 'GatewayView');
const ModelGroupsView = lazyRoute(() => import('@sdkwork/cloudrouter-pc-console-gateway'), 'ModelGroupsView');
const ApiKeysView = lazyRoute(() => import('@sdkwork/cloudrouter-pc-console-api-keys'), 'ApiKeysView');
// Agents capability: the console entry is a thin adapter that embeds the
// sdkwork-agents console block (agent catalog, creation/edit flow). Route
// packages must stay lazy-loaded (portal lazy-route rule), so the Agents console
// chunk loads with the route.
const AgentsView = lazyRoute(
  async () => {
    await ensureCloudRouterAgentsWorkbenchI18n();
    return import('@sdkwork/cloudrouter-pc-console-agents');
  },
  'AgentsView',
);
// Same chunk as AgentsView (one dynamic import); the create/edit flow is a
// *flow* route rather than a section, so it is mounted outside the console branch
// below — no navbar, no sidebar, no content gutters, because the form owns its
// own header. See the route declaration for the ranking that keeps it there.
const AgentsEditorPage = lazyRoute(
  async () => {
    await ensureCloudRouterAgentsWorkbenchI18n();
    return import('@sdkwork/cloudrouter-pc-console-agents');
  },
  'AgentsEditorPage',
);
// Memory capability: the console entry is a thin adapter that embeds the
// sdkwork-memory console block. Route packages must stay lazy-loaded (portal
// lazy-route rule), so the Memory console chunk loads with the route.
const MemoryView = lazyRoute(() => import('@sdkwork/cloudrouter-pc-console-memory'), 'MemoryView');
// Smart Hardware group: the user's own terminal devices, firmware downloads, and
// per-device agent binding. Lazy-loaded for the same portal lazy-route rule.
const HardwareConsoleView = lazyRoute(
  () => import('@sdkwork/cloudrouter-pc-console-hardware'),
  'HardwareConsoleView',
);
// Virtual machines group (「虚拟机」, directly below Smart Hardware): the
// caller's sandbox VM instances, provisioned and retired from the console. The
// page reads the sdkwork-sandbox app-api face through the shared composed
// client; lazy-loaded for the same portal lazy-route rule.
const VmInstancesConsoleView = lazyRoute(
  () => import('@sdkwork/cloudrouter-pc-console-vm-instances'),
  'VmInstancesConsoleView',
);

const MessagesView = lazyRoute(() => import('@sdkwork/cloudrouter-pc-console-messages'), 'MessagesView');
const UserView = lazyRoute(() => import('@sdkwork/cloudrouter-pc-console-user'), 'UserView');
// Enterprise (company) certification is a *flow* route rather than a console
// page: an applicant photographs a license, waits for a reviewer, and returns
// days later, so it needs its own full-page URL and its own deep link.
const EnterpriseCertificationPage = lazyRoute(
  () => import('@sdkwork/cloudrouter-pc-console-user'),
  'EnterpriseCertificationPage',
);
const SettingsView = lazyRoute(() => import('@sdkwork/cloudrouter-pc-console-settings'), 'SettingsView');
const AccountView = lazyRoute(() => import('./console-business/ConsoleAccountView'), 'ConsoleAccountView');
const SettlementsView = lazyRoute(() => import('./console-business/ConsoleSettlementsView'), 'ConsoleSettlementsView');

function lazyRoute<TProps extends object = Record<string, unknown>>(
  loader: () => Promise<Record<string, unknown>>,
  exportName: string,
): React.LazyExoticComponent<React.ComponentType<TProps>> {
  return lazy(async () => {
    const module = await loader();
    return { default: module[exportName] as React.ComponentType<TProps> };
  });
}

function PublicDocumentsHost({ children }: { children: React.ReactNode }) {
  const runtime = useMemo(
    () => ({ client: createCloudRouterPublicDocumentsClient(), basePath: '/docs' }),
    [],
  );
  return <PublicDocumentsRuntimeProvider value={runtime}>{children}</PublicDocumentsRuntimeProvider>;
}

function PublicDocumentReaderRoute() {
  const { documentRef } = useParams<{ documentRef?: string }>();
  return (
    <PublicDocumentsHost>
      <PublicDocumentReader documentRef={documentRef} />
    </PublicDocumentsHost>
  );
}

function MainLayout({ isDark, toggleTheme }: { isDark: boolean, toggleTheme: () => void }) {
  // The Token Bank balance is rendered inside the account dropdown instead of
  // a standalone navbar chip, so the header keeps only icons beside the
  // account menu. The factory only runs while the menu is open.
  const navbarAuthenticatedMenuSlot = useMemo(
    () => createCloudRouterConsoleBusinessAccountMenuSlot({ isDark, routePrefix: '/console' }),
    [isDark],
  );

  return (
    <AppShellLayout
      isDark={isDark}
      toggleTheme={toggleTheme}
      navbarAuthenticatedMenuSlot={navbarAuthenticatedMenuSlot}
      Home={Home}
      Models={Models}
      ModelDetails={ModelDetails}
      Rankings={Rankings}
      Pricing={Pricing}
      Docs={Docs}
      ApiReference={ApiReference}
      ProductDocs={ProductDocs}
      SdkReference={SdkReference}
      Playground={Playground}
      TokenPlan={CloudRouterTokenPlanPage}
      extraRoutes={
        <>
          {/* Smart Hardware Market (智能硬件市场) — public storefront driven by
              the Product Center catalog; the detail route is deep-linkable. */}
          <Route path="/hardware-market" element={<HardwareMarketPage />} />
          <Route path="/hardware-market/product/:productId" element={<HardwareMarketProductPage />} />
          {/* Partner join (伙伴计划) — public portal marketing module outside console/admin. */}
          <Route path="/partner-join" element={<PartnerJoinLanding />} />
          <Route path="/partner-join/apply" element={<PartnerJoinApply />} />
          <Route path="/partner-join/status" element={<PartnerJoinStatus />} />
          {/* Campaign landing page (活动详情/领券) — public, reached by scanning
              the campaign QR code generated in the marketing admin console. */}
          <Route path={PROMOTION_CAMPAIGN_ROUTE_PATH} element={<CloudRouterPromotionCampaignPage />} />
          {/* Community (圈子社群) — public discovery plus signed-in circle
              workspace and owner management pages. Invoked, not rendered: its
              `<Route>` children must be literal children of this `<Routes>`
              block, and React Router rejects any other element type here
              ("is not a <Route> component"). Same contract as
              `CloudRouterConsoleBusinessHostRoutes()` below. */}
          {CommunityPortalRoutes()}
          <Route
            path="/docs"
            element={
              <PublicDocumentsHost>
                <PublicDocumentIndex />
              </PublicDocumentsHost>
            }
          />
          <Route path="/docs/:documentRef" element={<PublicDocumentReaderRoute />} />
          {/* Public legal policy pages shared with sdkwork-documents. The footer
              links here by default when the operator has not published an
              external privacy or terms URL. */}
          <Route path={LEGAL_DOCUMENT_PATHS['privacy-policy']} element={<PrivacyPolicy />} />
          <Route path={LEGAL_DOCUMENT_PATHS['terms-of-service']} element={<TermsOfService />} />
          <Route path={LEGAL_DOCUMENT_PATHS['cookie-policy']} element={<CookiePolicy />} />
        </>
      }
    />
  );
}

type CloudRouterAdminHostModule = typeof import('./admin/cloudRouterAdminHostMount');
type CloudRouterConsoleBusinessHostModule = typeof import('./console-business/consoleBusinessHostMount');

function PortalRouteTree({
  isDark,
  toggleTheme,
  theme,
  setTheme,
  themeColor,
  setThemeColor,
  navbarAuthenticatedMenuSlot,
}: {
  isDark: boolean;
  toggleTheme: () => void;
  theme: ThemePreference;
  setTheme: (nextTheme: ThemePreference) => void;
  themeColor: ThemeColorPreference;
  setThemeColor: (nextThemeColor: ThemeColorPreference) => void;
  navbarAuthenticatedMenuSlot: () => React.ReactNode;
}) {
  const location = useLocation();
  const isAdminRoute = location.pathname === '/admin' || location.pathname.startsWith('/admin/');
  const isConsoleRoute = location.pathname === '/console' || location.pathname.startsWith('/console/');
  const [adminHost, setAdminHost] = useState<CloudRouterAdminHostModule | null>(null);
  const [consoleBusinessHost, setConsoleBusinessHost] = useState<CloudRouterConsoleBusinessHostModule | null>(null);

  useEffect(() => {
    if (!isAdminRoute || adminHost) {
      return undefined;
    }
    let cancelled = false;
    void import('./admin/cloudRouterAdminHostMount').then((module) => {
      if (!cancelled) {
        setAdminHost(module);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [adminHost, isAdminRoute]);

  useEffect(() => {
    if (!isConsoleRoute || consoleBusinessHost) {
      return undefined;
    }
    let cancelled = false;
    void ensureConsoleServiceClients();
    void import('./console-business/consoleBusinessHostMount').then((module) => {
      if (!cancelled) {
        setConsoleBusinessHost(module);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [consoleBusinessHost, isConsoleRoute]);

  const adminHostRoutes = useMemo(
    () => adminHost?.CloudRouterAdminHostRoutes() ?? [],
    [adminHost],
  );
  const adminFullscreenHostRoutes = useMemo(
    () => adminHost?.CloudRouterAdminFullscreenHostRoutes() ?? [],
    [adminHost],
  );
  const consoleBusinessHostRoutes = useMemo(
    () => consoleBusinessHost?.CloudRouterConsoleBusinessHostRoutes() ?? [],
    [consoleBusinessHost],
  );

  if ((isAdminRoute && !adminHost) || (isConsoleRoute && !consoleBusinessHost)) {
    return <RouteFallback />;
  }

  return (
    <div className="min-h-screen flex flex-col selection:bg-lobster-500/30">
      <ScrollToTop />
      <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/iam/v3/oauth/authorize" element={<CloudRouterAppAuthorizeEntry />} />
            <Route path="/iam/oauth/authorize" element={<CloudRouterAppAuthorizeEntry />} />
            <Route path="/oauth/app" element={<CloudRouterAppAuthorizeEntry />} />
            {/* OAuth login step of the desktop flow. The page renders the
                shared login form and completes the pending authorization named
                by `oauthAuthorizationStateId`; the account surface under
                `/auth/*` stays out of the flow. */}
            <Route path="/oauth/login" element={<CloudRouterAuthRoutes />} />
            {/* Login-success hand-off page of the native-application flow. It is
                a protocol-level `/oauth` route rather than part of the portal's
                `/auth/*` account surface, so the authenticated-visitor bounce
                never drops the one-time code before the deep link fires. */}
            <Route path="/oauth/desktop/launch" element={<CloudRouterAuthRoutes />} />
            {/* Provider callback of the website's OAuth client. The third-party
                round trip is an OAuth hop, so it never enters `/auth/*`. */}
            <Route path="/oauth/callback/:provider" element={<CloudRouterAuthRoutes />} />
            <Route path="/auth/*" element={<PortalAuthenticatedAuthRouteGuard><CloudRouterAuthRoutes /></PortalAuthenticatedAuthRouteGuard>} />

            {/* Unified order cashier, reachable from a QR deep link and from the
                order flow; both paths match sdkwork-im byte for byte. */}
            <Route
              path="/cashier/:orderId"
              element={<PortalErrorBoundary><RequirePortalSession><CloudRouterCashierPage /></RequirePortalSession></PortalErrorBoundary>}
            />
            <Route
              path="/me/orders/:orderId/cashier"
              element={<PortalErrorBoundary><RequirePortalSession><CloudRouterCashierPage /></RequirePortalSession></PortalErrorBoundary>}
            />

            {/* Agents create/edit renders full-bleed, so it is declared as a
                sibling of the console branch rather than a child of it: the form
                is the whole page and the console chrome would fight its own
                header. React Router ranks this static path above the console
                branch's `agents/*` splat, and `agentsConsoleIntegration.test.ts`
                pins that ranking so the shell cannot quietly swallow the flow. */}
            <Route
              path="/console/agents/editor/:agentId?"
              element={<PortalErrorBoundary><RequirePortalSession><AgentsEditorPage /></RequirePortalSession></PortalErrorBoundary>}
            />

            {/* Enterprise certification flow — full page, sibling of the
                console branch for the same reason as the agent editor above:
                the wizard is the whole page. */}
            <Route
              path="/console/enterprise-certification"
              element={<PortalErrorBoundary><RequirePortalSession><EnterpriseCertificationPage /></RequirePortalSession></PortalErrorBoundary>}
            />

            {/* Console Routes - standalone structure with global Navbar */}
            {/* The console branch renders `ConsoleLayout`, not the portal shell:
                the console shell owns the sidebar and its `<Outlet/>`, so the
                console children below mount into it. Mounting the portal shell
                here would nest a second `<Routes>` under a parent whose path
                has no `*` splat, which React Router rejects by rendering
                nothing — the console would become unreachable. */}
            <Route path="/console" element={<PortalErrorBoundary><RequirePortalSession><ConsoleLayout isDark={isDark} toggleTheme={toggleTheme} theme={theme} setTheme={setTheme} themeColor={themeColor} setThemeColor={setThemeColor} navbarAuthenticatedMenuSlot={navbarAuthenticatedMenuSlot} /></RequirePortalSession></PortalErrorBoundary>}>
              <Route index element={<Navigate to="/console/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardView />} />
              <Route path="usage" element={<UsageView />} />
              <Route path="gateway" element={<GatewayView />} />
              <Route path="api-keys" element={<ApiKeysView />} />
              <Route path="routing/default-groups" element={<ModelGroupsView />} />
              {/* Agents console: module sub-routes stay deep-linkable, and the
                  editor deep link carries the agent id. */}
              <Route path="agents/*" element={<AgentsView />} />
              {/* Memory console: module sub-routes stay deep-linkable. */}
              <Route path="memory/*" element={<MemoryView />} />
              {/* Smart Hardware console: the device registry and the firmware
                  catalog are two independent pages on their own URLs. The bare
                  group root redirects to the registry page, and `*` keeps older
                  deep links usable. */}
              <Route path="hardware" element={<Navigate to="devices" replace />} />
              <Route path="hardware/devices" element={<HardwareConsoleView />} />
              <Route path="hardware/firmware" element={<HardwareConsoleView />} />
              <Route path="hardware/*" element={<HardwareConsoleView />} />
              {/* Virtual machines console: the group's single page. `*` keeps
                  older deep links usable without a second screen. */}
              <Route path="vm-instances/*" element={<VmInstancesConsoleView />} />
              <Route path="iam/oauth/official-accounts" element={<CloudRouterConsoleIamOfficialAccountsRoute />} />
              <Route path="iam/oauth/official-accounts/:resourceAccountId/custom-menus" element={<CloudRouterConsoleIamOauthMenuRoute />} />
              <Route path="account" element={<AccountView />} />
              {consoleBusinessHostRoutes}
              <Route path="settlements" element={<SettlementsView />} />
              <Route path="notifications" element={<MessagesView />} />
              <Route path="user" element={<UserView />} />
              <Route path="settings" element={<SettingsView />} />
              <Route path="*" element={<Navigate to="/console/dashboard" replace />} />
            </Route>

            {/* Admin Routes */}
            <Route path="/admin" element={<PortalErrorBoundary><RequireAdminSession><AdminLayout isDark={isDark} toggleTheme={toggleTheme} /></RequireAdminSession></PortalErrorBoundary>}>
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              {adminHostRoutes}
              <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
            </Route>

            {/* Full-bleed admin surfaces (the operator data wall). They keep the
                admin session gate but render no sidebar, no navigation bar, and
                no content gutters: the wall is the whole page. */}
            <Route path="/admin" element={<PortalErrorBoundary><RequireAdminSession><Outlet /></RequireAdminSession></PortalErrorBoundary>}>
              {adminFullscreenHostRoutes}
            </Route>

            <Route path="*" element={<RequirePortalSession><MainLayout isDark={isDark} toggleTheme={toggleTheme} /></RequirePortalSession>} />
          </Routes>
      </Suspense>
    </div>
  );
}

export default function App() {
  const { t } = useTranslation();
  const [theme, setThemeState] = useState<ThemePreference>(() => resolveInitialThemePreference());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedThemePreference>(() => resolveEffectiveThemePreference(resolveInitialThemePreference()));
  const [themeColor, setThemeColorState] = useState<ThemeColorPreference>(() => resolveInitialThemeColorPreference());
  const isDark = resolvedTheme === 'dark';
  // The console shell owns the navbar account dropdown content, so the same
  // Token Bank balance factory is bound here for the `/console` branch.
  const navbarAuthenticatedMenuSlot = useMemo(
    () => createCloudRouterConsoleBusinessAccountMenuSlot({ isDark, routePrefix: '/console' }),
    [isDark],
  );

  useLayoutEffect(() => {
    const syncTheme = () => {
      const nextResolvedTheme = applyThemePreference(theme);
      setResolvedTheme((currentTheme) => (currentTheme === nextResolvedTheme ? currentTheme : nextResolvedTheme));
    };

    syncTheme();
    persistThemePreference(theme);

    if (theme !== 'system' || typeof window === 'undefined') {
      return undefined;
    }

    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mediaQuery) {
      return undefined;
    }

    mediaQuery.addEventListener('change', syncTheme);
    return () => {
      mediaQuery.removeEventListener('change', syncTheme);
    };
  }, [theme]);

  useLayoutEffect(() => {
    applyThemeColorPreference(themeColor);
    persistThemeColorPreference(themeColor);
  }, [themeColor]);

  useLayoutEffect(() => {
    applySdkCommerceThemeVariables(isDark, themeColor);
  }, [isDark, themeColor]);

  const setTheme = (nextTheme: ThemePreference) => {
    setThemeState(nextTheme);
  };

  const setThemeColor = (nextThemeColor: ThemeColorPreference) => {
    setThemeColorState(nextThemeColor);
  };

  const toggleTheme = () => {
    setThemeState((currentTheme) => {
      const currentResolvedTheme = resolveEffectiveThemePreference(currentTheme);
      return currentResolvedTheme === 'dark' ? 'light' : 'dark';
    });
  };

  return (
    <BrowserRouter>
      <SdkworkSessionAuthBrowserRoot
        copy={{
          close: t('shared.sessionAuth.close'),
        }}
      >
        <PortalRouteTree
          isDark={isDark}
          toggleTheme={toggleTheme}
          theme={theme}
          setTheme={setTheme}
          themeColor={themeColor}
          setThemeColor={setThemeColor}
          navbarAuthenticatedMenuSlot={navbarAuthenticatedMenuSlot}
        />
      </SdkworkSessionAuthBrowserRoot>
    </BrowserRouter>
  );
}