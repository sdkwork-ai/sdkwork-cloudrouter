import { lazy } from 'react';
import { Route } from 'react-router-dom';

const CommunityCreatePage = lazy(async () => ({
  default: (await import('./pages/CommunityCreatePage.tsx')).CommunityCreatePage,
}));
const CommunityDetailPage = lazy(async () => ({
  default: (await import('./pages/CommunityDetailPage.tsx')).CommunityDetailPage,
}));
const CommunityEntryPage = lazy(async () => ({
  default: (await import('./pages/CommunityEntryPage.tsx')).CommunityEntryPage,
}));
const CommunityHubPage = lazy(async () => ({
  default: (await import('./pages/CommunityHubPage.tsx')).CommunityHubPage,
}));
const CommunityManagePage = lazy(async () => ({
  default: (await import('./pages/CommunityManagePage.tsx')).CommunityManagePage,
}));

/**
 * Portal route contributions for the community workspace.
 *
 * Contributed as `<Route>` children of the portal shell's `<Routes>` block
 * (see `AppShellLayout` `extraRoutes`), so every path is absolute and
 * deep-linkable.
 *
 * The host mounts these as `{CommunityPortalRoutes()}`, NOT as
 * `<CommunityPortalRoutes />`: React Router only accepts `<Route>` and
 * `<React.Fragment>` element children, so a component wrapper is rejected at
 * render time ("is not a <Route> component"). For the same reason this
 * function must stay hook-free �� it is called during the host's render.
 *
 * Every page is lazy-loaded: the portal entry only needs the route table, not
 * the community runtime, feeds/drive SDK ports, or page components.
 */
export function CommunityPortalRoutes() {
  return (
    <>
      <Route path="/community" element={<CommunityHubPage />} />
      <Route path="/community/new" element={<CommunityCreatePage />} />
      <Route path="/community/mine" element={<CommunityHubPage />} />
      <Route path="/community/:circleId" element={<CommunityDetailPage />} />
      <Route path="/community/:circleId/manage" element={<CommunityManagePage />} />
      <Route path="/community/:circleId/post/:entryId" element={<CommunityEntryPage />} />
    </>
  );
}

export { communityUiMessages } from './i18n.ts';
export { CLOUDROUTER_PC_COMMUNITY_POST_UPLOAD } from './uploadDeclaration.ts';
export type {
  CircleMembershipOrderResult,
  Community,
  CommunityGroup,
  CommunityMember,
  CreateCircleMembershipOrderInput,
  MembershipTier,
  Post,
  PostComment,
  Resource,
} from './runtime.ts';
