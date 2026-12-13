import type { ComponentType, ReactNode } from 'react';
import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Footer, Navbar } from '@sdkwork/cloudroutes-pc-commons';
import {
  isPlaygroundPathname,
  PLAYGROUND_CREATION_PATHS,
  PLAYGROUND_TAB_PATHS,
  TOKEN_PLAN_PATH,
} from './playgroundPaths';

export type AppShellRouteProps = {
  isDark: boolean;
  toggleTheme: () => void;
};

export type AppShellLayoutProps = AppShellRouteProps & {
  Home: ComponentType;
  Models: ComponentType;
  ModelDetails: ComponentType;
  Rankings: ComponentType;
  Pricing: ComponentType;
  Docs: ComponentType;
  ApiReference: ComponentType;
  ProductDocs: ComponentType;
  SdkReference: ComponentType;
  Playground: ComponentType;
  TokenPlan: ComponentType;
  navbarAuthenticatedActionsStart?: ReactNode;
  /**
   * Content the host renders inside the navbar account dropdown, under the
   * signed-in identity (for example the Token Bank credit balance).
   */
  navbarAuthenticatedMenuSlot?: () => ReactNode;
  /**
   * Host-owned extra portal routes rendered inside the shell layout.
   *
   * These land inside the shell's `<Routes>`, which only accepts `<Route>` and
   * `<React.Fragment>` element children — React Router throws
   * "[X] is not a <Route> component" for anything else. A route package that
   * returns route elements therefore has to be invoked
   * (`{CommunityPortalRoutes()}`) or inlined, never mounted as
   * `<RouteContributions />`.
   */
  extraRoutes?: ReactNode;
};

export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

export function RouteFallback() {
  const { pathname } = useLocation();

  // The portal's own auth pages (/auth/*) and the native-application login
  // flow (/oauth/app, /oauth/desktop/launch) both resolve the shared IAM auth
  // chunk, so they get the full-viewport auth skeleton instead of the product
  // content placeholder.
  if (pathname.startsWith('/auth') || pathname.startsWith('/oauth')) {
    return (
      <div className="sdkwork-auth-route-fallback sdkwork-cloudrouter-auth-route-fallback fixed inset-0 z-[60] h-[100dvh] min-h-[100dvh] w-full" />
    );
  }

  return <div className="min-h-[40vh] bg-white dark:bg-slate-950" />;
}

/**
 * Portal routes whose content starts at the top of the viewport and therefore
 * has to be pushed below the fixed navbar by the shell.
 *
 * `community` belongs here: its pages are ordinary workspace pages with no hero
 * or self-owned top inset, so without the offset the circle title renders under
 * the fixed header. Storefront-style routes such as `/hardware-market` are
 * deliberately absent — they own their inset inside the page component.
 */
const PORTAL_HOST_OFFSET_ROUTE_PATTERN =
  /^\/(?:pricing|product-docs|docs|dev-docs|api-reference|sdk-reference|token-plan|partner-join|community|privacy|terms|cookies)(?:\/|$)/;

export function AppShellLayout({
  isDark,
  toggleTheme,
  Home,
  Models,
  ModelDetails,
  Rankings,
  Pricing,
  Docs,
  ApiReference,
  ProductDocs,
  SdkReference,
  Playground,
  TokenPlan,
  navbarAuthenticatedActionsStart,
  navbarAuthenticatedMenuSlot,
  extraRoutes,
}: AppShellLayoutProps) {
  const location = useLocation();
  const { t } = useTranslation();
  // Every Playground surface (对话 / 生成 / 灵感 / 资产 / 画布 / Agent) plus the
  // `/c/:conversationId` deep link owns its own URL, and all of them use the
  // Playground host offset and hide the portal footer.
  const isPlayground = isPlaygroundPathname(location.pathname);
  const usesPortalHostOffset = PORTAL_HOST_OFFSET_ROUTE_PATTERN.test(location.pathname);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-background focus:text-foreground focus:rounded-md focus:shadow-md"
      >
        {t('common.skipToContent', 'Skip to content')}
      </a>
      <Navbar
        authenticatedActionsStart={navbarAuthenticatedActionsStart}
        authenticatedMenuSlot={navbarAuthenticatedMenuSlot}
        isDark={isDark}
        toggleTheme={toggleTheme}
      />
      <div
        id="main-content"
        className={
          isPlayground
            ? 'sdkwork-cloudrouter-playground-host-offset flex-1'
            : usesPortalHostOffset
              ? 'sdkwork-cloudrouter-documents-host-offset flex-1'
              : 'flex-1'
        }
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/models" element={<Models />} />
          <Route path="/models/:id" element={<ModelDetails />} />
          <Route path="/models/:provider/:model" element={<ModelDetails />} />
          <Route path="/rankings" element={<Rankings />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/dev-docs" element={<Docs />} />
          <Route path="/dev-docs/api-reference" element={<ApiReference />} />
          <Route path="/dev-docs/sdk-reference" element={<SdkReference />} />
          <Route path="/dev-docs/product-docs" element={<ProductDocs />} />
          {/* Legacy developer-docs links: /docs and its children now belong to
              the Drive-backed document center, so old deep links are redirected
              to the relocated developer documentation. */}
          <Route path="/api-reference" element={<Navigate replace to="/dev-docs/api-reference" />} />
          <Route path="/sdk-reference" element={<Navigate replace to="/dev-docs/sdk-reference" />} />
          <Route path="/product-docs" element={<Navigate replace to="/dev-docs/product-docs" />} />
          {/* Playground surfaces. Each sidebar tab is its own route so it can be
              linked, bookmarked and reloaded; the sidebar itself navigates
              through the workbench navigation port. The bare `/playground` path
              and any unmatched `/playground/...` link redirect to the default
              对话 surface instead of falling through to the portal 404. */}
          <Route path="/playground" element={<Navigate replace to={PLAYGROUND_TAB_PATHS.chat_session} />} />
          <Route path={`${PLAYGROUND_TAB_PATHS.chat_session}/*`} element={<Playground />} />
          <Route path={`${PLAYGROUND_TAB_PATHS.creative}/*`} element={<Playground />} />
          <Route path={`${PLAYGROUND_TAB_PATHS.inspiration}/*`} element={<Playground />} />
          <Route path={`${PLAYGROUND_TAB_PATHS.assets}/*`} element={<Playground />} />
          <Route path={`${PLAYGROUND_TAB_PATHS.canvas}/*`} element={<Playground />} />
          <Route path={`${PLAYGROUND_TAB_PATHS.agents}/*`} element={<Playground />} />
          {/* 生成's creation sub-surfaces. They render the creative page with the
              composer pre-set to that modality, so `/playground/image`,
              `/playground/video` and `/playground/music` are each linkable. */}
          <Route path={`${PLAYGROUND_CREATION_PATHS.image}/*`} element={<Playground />} />
          <Route path={`${PLAYGROUND_CREATION_PATHS.video}/*`} element={<Playground />} />
          <Route path={`${PLAYGROUND_CREATION_PATHS.music}/*`} element={<Playground />} />
          <Route path="/playground/*" element={<Navigate replace to={PLAYGROUND_TAB_PATHS.chat_session} />} />
          <Route path="/c/:conversationId" element={<Playground />} />
          <Route path={TOKEN_PLAN_PATH} element={<TokenPlan />} />
          {extraRoutes}
        </Routes>
      </div>
      {!isPlayground && <Footer />}
    </>
  );
}
