/**
 * Binds the Agents workbench navigation port to the portal's router.
 *
 * The workbench keeps its sidebar tabs in component state. Mounted inside the
 * portal that would make 对话 / 生成 / 灵感 / 资产 / 画布 / Agent share a single
 * `/playground` history entry: no deep link, no bookmark, no Back/Forward. This
 * module is the adapter between the router and the pure binding contract in
 * `playgroundHostBinding.ts`; the tab <-> URL mapping lives in
 * `playgroundTabRouteMapping.ts`.
 */

import type { NavigateFunction } from 'react-router-dom';
import { configureAgentsPlaygroundNavigation } from '@sdkwork/agents-pc-playground';
import { TOKEN_PLAN_PATH } from '@sdkwork/cloudrouter-pc-shell/playgroundPaths';
import {
  bindPlaygroundWorkbenchNavigation,
  type BindPlaygroundWorkbenchNavigationOptions,
} from './playgroundHostBinding';
import type { PlaygroundNavigationBinding } from './playgroundTabRouteMapping';

/**
 * Router facilities the Playground needs to keep the sidebar and URL in sync.
 *
 * The router's `navigate` returns a promise that a sidebar click does not
 * await; it is wrapped into a fire-and-forget push so the mapping stays
 * synchronous.
 */
export interface PlaygroundRouterBinding extends PlaygroundNavigationBinding {
  navigate: NavigateFunction;
}

/**
 * Installs the router-backed port and returns the removal callback.
 *
 * The caller re-binds on every location change (the search string and hash are
 * captured by value) and MUST call the returned function on unmount so a stale
 * router cannot be driven from a detached workbench. The caller also decides
 * whether this location must be announced to the workbench — see
 * {@link BindPlaygroundWorkbenchNavigationOptions.announceHostLocationChange}.
 */
export function bindPlaygroundTabNavigation(
  binding: PlaygroundRouterBinding,
  options: BindPlaygroundWorkbenchNavigationOptions = {},
): () => void {
  return bindPlaygroundWorkbenchNavigation(
    {
      pathname: binding.pathname,
      search: binding.search,
      hash: binding.hash,
      navigate: (to: string) => {
        void binding.navigate(to);
      },
    },
    {
      configure: (port) => {
        configureAgentsPlaygroundNavigation(port);
      },
      notifyHostLocationChange: notifyEmbeddedWorkbenchOfHostLocation,
    },
    {
      // The portal owns the Token Plan as its own route, so the rail's
      // membership (`Go Pro`) entry leaves the Playground instead of opening a
      // second copy of the purchase page inside the workbench.
      membershipPath: TOKEN_PLAN_PATH,
      ...options,
    },
  );
}

/**
 * Tells the embedded workbench to re-resolve the host URL.
 *
 * The workbench listens for `popstate` (its only host-location input), but a
 * router push calls `history.pushState`, which does not dispatch `popstate`.
 * The port is already rebound for the committed location when this runs, so the
 * dispatched event resolves the new pathname. Back/Forward already deliver a
 * native `popstate`; the extra announce is idempotent.
 */
function notifyEmbeddedWorkbenchOfHostLocation(): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}
