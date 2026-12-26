import { lazy, Suspense, useState, type ComponentType, type LazyExoticComponent } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';

import { APP_OAUTH_CALLBACK_PATH } from './oauth/appAuthorizeEntry.js';
import { CLOUDROUTER_H5_ORDER_ROUTES } from '@sdkwork/cloudrouter-h5-orders/routes';
import { PROMOTION_CAMPAIGN_ROUTE_PATH } from '@sdkwork/promotion-pc-coupon/campaign-path';
import {
  ConsoleRuntimeProvider,
  consumePendingConsoleRuntime,
  useConsoleRuntime,
  type ConsoleRuntimeConfiguration,
} from './providers/AppProviders.js';
import { ensureCloudRouterH5CommunityRuntime } from './bootstrap/runtime.js';
import {
  ensureCloudRouterH5MembershipRuntime,
  ensureCloudRouterH5MessagesRuntime,
  ensureCloudRouterH5OrderRuntime,
  ensureCloudRouterH5PlaygroundRuntime,
} from './bootstrap/sdkClients.js';

/** Loads one named React component from a lazily imported route module. */
function lazyNamed<P extends object>(
  loader: () => Promise<Record<string, unknown>>,
  exportName: string,
): LazyExoticComponent<ComponentType<P>> {
  return lazy(async () => {
    const module = await loader();
    const component = module[exportName];
    if (!component) {
      throw new Error(`CloudRouter H5 route module is missing export ${exportName}.`);
    }
    return { default: component as ComponentType<P> };
  });
}

/*
 * Every top-level route is a real dynamic import boundary. The anonymous
 * cashier also has its own minimal `cashier.html` entry; the console, hosted
 * auth, membership, campaign, order, and community packages stay out of the
 * main shell chunk and are only fetched when their route actually opens.
 */
const AppAuthorizeEntryPage = lazyNamed(
  () => import('./oauth/AppAuthPages.js'),
  'AppAuthorizeEntryPage',
);
const AppSignInPage = lazyNamed(() => import('./oauth/AppAuthPages.js'), 'AppSignInPage');
const AppLaunchPage = lazyNamed(() => import('./oauth/AppAuthPages.js'), 'AppLaunchPage');
const AppAuthGate = lazyNamed(() => import('./AuthGate.js'), 'AppAuthGate');
const ConsoleSignInRoute = lazyNamed(() => import('./AuthGate.js'), 'ConsoleSignInRoute');
const IamOAuthCallbackRoute = lazyNamed(
  () => import('./routes/IamAuthRoutes.js'),
  'IamOAuthCallbackRoute',
);
const ConsoleRouteAssembly = lazyNamed(
  () => import('./routes/consoleRoutes.js'),
  'ConsoleRouteAssembly',
);
const MessagesDetailRoute = lazyNamed(
  async () => {
    await ensureCloudRouterH5MessagesRuntime();
    return import('./routes/consoleRoutes.js');
  },
  'MessagesDetailRoute',
);
const SettingsRoute = lazyNamed(() => import('./routes/consoleRoutes.js'), 'SettingsRoute');
const MembershipRoute = lazyNamed(
  async () => {
    await ensureCloudRouterH5MembershipRuntime();
    return import('./routes/CommerceRoutes.js');
  },
  'MembershipRoute',
);
const RechargeRoute = lazyNamed(
  async () => {
    await ensureCloudRouterH5MembershipRuntime();
    return import('./routes/CommerceRoutes.js');
  },
  'RechargeRoute',
);
const CampaignDetailRoute = lazyNamed(
  () => import('./routes/CampaignRoutes.js'),
  'CampaignDetailRoute',
);
const loadOrderRoutes = async (): Promise<Record<string, unknown>> => {
  await ensureCloudRouterH5OrderRuntime();
  return import('./routes/OrderRoutes.js');
};
const CashierEntryRoute = lazyNamed(loadOrderRoutes, 'CashierEntryRoute');
const OrderCashierRoute = lazyNamed(loadOrderRoutes, 'OrderCashierRoute');
const OrderCenterRoute = lazyNamed(loadOrderRoutes, 'OrderCenterRoute');
const OrderDetailRoute = lazyNamed(loadOrderRoutes, 'OrderDetailRoute');
const RefundRequestsRoute = lazyNamed(loadOrderRoutes, 'RefundRequestsRoute');
const CommunityRoutes = lazyNamed(
  async () => {
    await ensureCloudRouterH5CommunityRuntime();
    return import('@sdkwork/cloudrouter-h5-community');
  },
  'CommunityRoutes',
) as LazyExoticComponent<ComponentType<{ readonly locale: 'zh-CN' | 'en-US' }>>;

/**
 * Community host route: the community pages need the console locale and the
 * IAM session, both supplied by the runtime provider mounted above.
 */
function CommunityHostRoute() {
  const { locale } = useConsoleRuntime();
  return (
    <AppAuthGate>
      <CommunityRoutes locale={locale} />
    </AppAuthGate>
  );
}

function RouteFallback() {
  const { translate } = useConsoleRuntime();
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-ink-muted">
      {translate('cloudrouter.console.shared.loading')}
    </div>
  );
}

export function App() {
  const [configuration] = useState<ConsoleRuntimeConfiguration | null>(
    () => consumePendingConsoleRuntime(),
  );
  if (!configuration) {
    throw new Error('CloudRouter H5 console runtime was not configured before render.');
  }
  return (
    <BrowserRouter>
      <ConsoleRuntimeProvider configuration={configuration}>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/oauth/app" element={<AppAuthorizeEntryPage />} />
            <Route path="/iam/v3/oauth/authorize" element={<AppAuthorizeEntryPage />} />
            <Route path="/iam/oauth/authorize" element={<AppAuthorizeEntryPage />} />
            <Route path="/oauth/login" element={<AppSignInPage />} />
            <Route path="/oauth/desktop/launch" element={<AppLaunchPage />} />
            {/* The website's own sign-in page, which is also the scan-login QR
                target the IAM server emits (`/auth/login?session_key=…`). The
                OAuth flow never lands here: its login step is `/oauth/login`. */}
            <Route path="/auth/login" element={<ConsoleSignInRoute />} />
            {/* Scan-login fallback / universal-link entry (`/auth/qr/<sessionKey>`).
                The IAM QR URL also carries the session key in the query, so the
                shared H5 login surface resolves the same scan context here. */}
            <Route path="/auth/qr/:sessionKey" element={<ConsoleSignInRoute />} />
            {/* Shared IAM H5 OAuth callback: the IAM login surface redirects the
                browser to this real path, which the history router renders
                directly so the same screen resumes the session exchange. */}
            <Route path={APP_OAUTH_CALLBACK_PATH} element={<IamOAuthCallbackRoute />} />
            {/* Order/cashier surfaces render outside the console shell: the
                unified cashier entry (`/cashier/:orderId`) is emitted by the
                order/payment backend, and `/me/orders/...` keeps the exact
                sdkwork-im path shape. */}
            <Route path={CLOUDROUTER_H5_ORDER_ROUTES.cashierEntry.path} element={<CashierEntryRoute />} />
            <Route path={CLOUDROUTER_H5_ORDER_ROUTES.orderCashier.path} element={<OrderCashierRoute />} />
            <Route path={CLOUDROUTER_H5_ORDER_ROUTES.refundRequests.path} element={<RefundRequestsRoute />} />
            <Route path={CLOUDROUTER_H5_ORDER_ROUTES.orderDetail.path} element={<OrderDetailRoute />} />
            <Route path={CLOUDROUTER_H5_ORDER_ROUTES.orderCenter.path} element={<OrderCenterRoute />} />
            {/* IM chat detail is a stacked screen outside the tab shell, matching
                the IM H5 `/chat/:conversationId` route shape used by ChatList. */}
            <Route
              path="/chat/:conversationId"
              element={
                <AppAuthGate>
                  <div className="h-full min-h-0 bg-canvas">
                    <MessagesDetailRoute />
                  </div>
                </AppAuthGate>
              }
            />
            {/* Console sign-in is a dedicated screen outside the tab shell: the
                home tab stays public, protected tabs link here, and the shell
                keeps rendering the tab bar only on the four tab roots. */}
            <Route path="/sign-in" element={<ConsoleSignInRoute />} />
            {/* Membership purchase and points recharge are stacked commerce
                screens reached from the home tab; they render outside the tab
                shell so the commerce pages own their own back/title bar. */}
            <Route path="/membership" element={<MembershipRoute />} />
            <Route path="/recharge" element={<RechargeRoute />} />
            {/* Settings is a stacked page reached from 我的; the shared settings
                center owns its own header/back and list/detail composition. */}
            <Route path="/settings" element={<SettingsRoute />} />
            {/* Campaign landing page (活动详情/领券): public, reached by scanning
                the campaign QR code generated in the marketing admin console. It
                renders outside the tab shell and owns its bottom action bar. */}
            <Route path={PROMOTION_CAMPAIGN_ROUTE_PATH} element={<CampaignDetailRoute />} />
            {/* Community (circles and groups) is a stacked workspace outside the
                tab shell; the community-owned mobile pages own their headers and
                flow, and the route catalog matches sdkwork-im H5. */}
            <Route path="/community/*" element={<CommunityHostRoute />} />
            <Route path="*" element={<ConsoleRouteAssembly />} />
          </Routes>
        </Suspense>
      </ConsoleRuntimeProvider>
    </BrowserRouter>
  );
}
