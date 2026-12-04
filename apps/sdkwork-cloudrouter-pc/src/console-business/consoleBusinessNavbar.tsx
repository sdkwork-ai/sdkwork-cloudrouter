import type { ReactNode } from 'react';

import { CloudRouterNavbarWalletEntry } from './CloudRouterNavbarWalletEntry.tsx';
import type { CloudRouterConsoleBusinessHostConfig } from './consoleBusinessConfig.ts';

export interface CloudRouterConsoleBusinessNavbarActionsProps
  extends CloudRouterConsoleBusinessHostConfig {
  isDark: boolean;
}

export function CloudRouterConsoleBusinessNavbarActions({
  isDark,
  routePrefix,
}: CloudRouterConsoleBusinessNavbarActionsProps) {
  return <CloudRouterNavbarWalletEntry isDark={isDark} routePrefix={routePrefix} />;
}

/**
 * Builds the content the header renders inside the account dropdown.
 *
 * The Token Bank balance is an account fact, not a header action, so it lives
 * in the account menu rather than in `authenticatedActionsStart` where it
 * would compete with the notification bell, language switcher, and theme
 * toggle for header width. The returned factory runs only while the menu is
 * open, so the wallet controller boots on demand instead of on every portal
 * page.
 */
export function createCloudRouterConsoleBusinessAccountMenuSlot({
  isDark,
  routePrefix,
}: CloudRouterConsoleBusinessNavbarActionsProps): () => ReactNode {
  return function CloudRouterConsoleBusinessAccountMenuSlot() {
    return <CloudRouterNavbarWalletEntry isDark={isDark} routePrefix={routePrefix} />;
  };
}
