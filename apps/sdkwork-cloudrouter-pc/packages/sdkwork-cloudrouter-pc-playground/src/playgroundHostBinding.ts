/**
 * Host half of the Playground sidebar <-> URL contract.
 *
 * The embedded workbench (`@sdkwork/agents-pc`) keeps its sidebar selection in
 * component state and only re-reads the host URL on `popstate`, during the
 * render that mounts it, or when the host calls its `navigateToTab` hook. Two
 * consequences drive this module:
 *
 * 1. The workbench seeds its selection from `resolveLocation` during its FIRST
 *    render, which happens before the embedding host can run an effect. A host
 *    therefore has to announce the committed location after binding, or a deep
 *    link (`/playground/assets`) renders the default surface.
 * 2. A router push is `history.pushState` and never dispatches `popstate`, so a
 *    rail click that only pushes a URL never reaches the workbench either. The
 *    announce is what closes that gap; the standalone Agents client does the
 *    same in `bootstrap/workbenchHistory.ts`.
 *
 * Kept free of React and of the workbench package so the contract can be
 * exercised without loading the Playground UI bundle; the workbench adapter
 * lives in `playgroundTabNavigation.ts`.
 */

import {
  createPlaygroundNavigationPort,
  isPlaygroundTab,
  type PlaygroundCreationMode,
  type PlaygroundNavigationBinding,
  type PlaygroundTabKey,
} from './playgroundTabRouteMapping';

/** A location the embedded workbench renders. */
export interface PlaygroundWorkbenchLocation {
  tab: PlaygroundTabKey;
  creationMode?: PlaygroundCreationMode;
}

/**
 * The workbench-side port this host binds.
 *
 * Structurally identical to `AgentsWorkbenchNavigationPort` from
 * `@sdkwork/agents-pc/workbench`; declared here so the pure binder stays free
 * of the workbench package.
 */
export interface PlaygroundWorkbenchPort {
  resolveLocation: () => PlaygroundWorkbenchLocation | undefined;
  navigateToTab: (tab: string) => void;
  /**
   * Pushes the portal path of the membership (`Go Pro`) surface.
   *
   * The Token Plan is not a Playground surface: the portal owns it as its own
   * route, so the rail hands the destination to the host instead of rendering a
   * second, in-workbench copy. Absent means the workbench keeps its in-memory
   * fallback.
   */
  navigateToMembership?: () => void;
}

/** Where the binder installs the port and how it announces a committed location. */
export interface PlaygroundWorkbenchNavigationSink {
  /** Installs (`null` removes) the port the workbench resolves tabs through. */
  configure: (port: PlaygroundWorkbenchPort | null) => void;
  /** Tells the workbench that the host URL changed and must be re-resolved. */
  notifyHostLocationChange: () => void;
}

export interface BindPlaygroundWorkbenchNavigationOptions {
  /**
   * Announce the location after (re)binding. Defaults to `true`: a host that
   * just mounted, or that committed a new pathname, must hand the new location
   * over. Pass `false` for a location change that keeps the same surface (a
   * query string or hash update) so the workbench does not reset the open
   * surface, its creation mode, or an open overlay.
   */
  announceHostLocationChange?: boolean;
  /**
   * Portal path of the Token Plan page.
   *
   * When set, the rail's membership entry navigates to that page, which keeps
   * `Go Pro` on one canonical surface (the portal route) instead of opening a
   * workbench-local copy. Leave it unset for a host with no Token Plan route.
   */
  membershipPath?: string;
}

/**
 * Installs the navigation port for one committed host location.
 *
 * Returns the teardown, which MUST run when the host stops owning the URL (or
 * before the next bind) so a detached host can never drive the router, and so
 * the workbench cannot resolve against a stale location snapshot.
 */
export function bindPlaygroundWorkbenchNavigation(
  binding: PlaygroundNavigationBinding,
  sink: PlaygroundWorkbenchNavigationSink,
  options: BindPlaygroundWorkbenchNavigationOptions = {},
): () => void {
  const port = createPlaygroundNavigationPort(binding);
  const membershipPath = options.membershipPath;

  sink.configure({
    resolveLocation: () => port.resolveLocation(),
    // A rail click on a surface the portal does not publish (发现) has no path.
    // Dropping it here keeps the promise of the `navigateToTab` contract —
    // "the host router took ownership" — from becoming an invisible no-op.
    navigateToTab: (tab) => {
      if (!isPlaygroundTab(tab)) {
        return;
      }
      port.navigateToTab(tab);
    },
    ...(membershipPath ? {
      navigateToMembership: () => {
        binding.navigate(membershipPath);
      },
    } : {}),
  });

  if (options.announceHostLocationChange !== false) {
    sink.notifyHostLocationChange();
  }

  return () => {
    sink.configure(null);
  };
}
