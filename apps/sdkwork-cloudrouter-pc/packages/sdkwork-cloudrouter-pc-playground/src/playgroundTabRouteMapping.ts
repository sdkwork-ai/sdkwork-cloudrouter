/**
 * Tab <-> URL mapping for the Playground sidebar.
 *
 * Kept free of React and of the workbench package so the mapping can be
 * exercised (and reused) without loading the whole Playground UI bundle. The
 * router binding lives in `playgroundTabNavigation.ts`.
 *
 * 生成 has creation sub-surfaces on top of its tab path: `/playground/images`
 * and friends resolve to the `creative` tab *plus* a creation mode, which the
 * workbench forwards to the creative page's composer.
 */

import {
  PLAYGROUND_CREATION_PATHS,
  PLAYGROUND_TAB_PATHS,
  resolvePlaygroundLocation,
} from '@sdkwork/cloudrouter-pc-shell/playgroundPaths';

/** Minimal router surface the Playground needs: push an absolute path. */
export type PlaygroundNavigate = (to: string) => void;

/** The workbench tab identifiers this mapping understands. */
export type PlaygroundTabKey = keyof typeof PLAYGROUND_TAB_PATHS;

/** The 生成 creation sub-surfaces this mapping understands. */
export type PlaygroundCreationMode = keyof typeof PLAYGROUND_CREATION_PATHS;

/**
 * Whether `tab` is a surface this host can address with a URL.
 *
 * The workbench sidebar also carries surfaces the portal does not publish
 * (发现 / `discover` has no `PLAYGROUND_TAB_PATHS` entry). A rail click on one
 * of those must be dropped explicitly instead of being cast to
 * {@link PlaygroundTabKey}: the cast would silently forward an unknown tab to a
 * path lookup that resolves to `undefined`, and the click would neither change
 * the URL nor the rendered surface.
 */
export function isPlaygroundTab(tab: string): tab is PlaygroundTabKey {
  return Object.prototype.hasOwnProperty.call(PLAYGROUND_TAB_PATHS, tab);
}

/** A location the workbench renders: a tab, optionally pinned to a creation mode. */
export interface PlaygroundLocation {
  tab: PlaygroundTabKey;
  creationMode?: PlaygroundCreationMode;
}

/** Everything the mapping needs from the current location. */
export interface PlaygroundNavigationBinding {
  navigate: PlaygroundNavigate;
  /** Pathname of the current location. */
  pathname: string;
  /** Query string of the current location, preserved across tab changes. */
  search?: string;
  /** Hash fragment of the current location, preserved across tab changes. */
  hash?: string;
}

/** The port shape bound for the current location snapshot. */
export interface PlaygroundNavigationPort {
  resolveLocation: () => PlaygroundLocation | undefined;
  navigateToTab: (tab: PlaygroundTabKey) => void;
}

/**
 * Builds the navigation port for one location snapshot.
 *
 * A push is skipped when the target path is already on screen, and always
 * carries the current query string and hash over. A creation sub-surface such
 * as `/playground/video` resolves to the 生成 tab *and* the `video` mode, so the
 * composer opens on the modality the URL asked for.
 */
export function createPlaygroundNavigationPort(
  binding: PlaygroundNavigationBinding,
): PlaygroundNavigationPort {
  return {
    resolveLocation: () => resolvePlaygroundLocation(binding.pathname),
    navigateToTab: (tab) => {
      const target = PLAYGROUND_TAB_PATHS[tab];
      if (!target || target === binding.pathname) {
        return;
      }
      binding.navigate(`${target}${binding.search ?? ''}${binding.hash ?? ''}`);
    },
  };
}
