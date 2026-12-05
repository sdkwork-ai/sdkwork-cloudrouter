/**
 * Binds the Agents workbench navigation port to the portal's router.
 *
 * The workbench keeps its sidebar tabs in component state. Mounted inside the
 * portal that would make 对话 / 生成 / 灵感 / 资产 / 画布 / Agent share a single
 * `/playground` history entry: no deep link, no bookmark, no Back/Forward. This
 * module is the one place where a sidebar tab becomes a URL and a URL becomes a
 * sidebar tab; the pure mapping lives in `playgroundTabRouteMapping.ts`.
 */

import type { NavigateFunction } from 'react-router-dom';
import { configureAgentsPlaygroundNavigation } from '@sdkwork/agents-pc-playground';
import {
  createPlaygroundNavigationPort,
  type PlaygroundNavigationBinding,
  type PlaygroundTabKey,
} from './playgroundTabRouteMapping';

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
 * captured by value), and MUST call the returned function on unmount so a
 * stale router cannot be driven from a detached workbench.
 */
export function bindPlaygroundTabNavigation(
  binding: PlaygroundRouterBinding,
): () => void {
  const port = createPlaygroundNavigationPort({
    pathname: binding.pathname,
    search: binding.search,
    hash: binding.hash,
    navigate: (to: string) => {
      void binding.navigate(to);
    },
  });

  configureAgentsPlaygroundNavigation({
    // The mapping is keyed by the workbench tab union, so the cast is the
    // identity: `PlaygroundTabKey` and `WorkbenchTab` list the same surfaces.
    // `creationMode` narrows to the creation-type ids the creative page accepts.
    resolveLocation: () => {
      const location = port.resolveLocation();
      return location
        ? { tab: location.tab as PlaygroundTabKey, creationMode: location.creationMode }
        : undefined;
    },
    navigateToTab: (tab) => port.navigateToTab(tab as PlaygroundTabKey),
  });

  return () => {
    configureAgentsPlaygroundNavigation(null);
  };
}
