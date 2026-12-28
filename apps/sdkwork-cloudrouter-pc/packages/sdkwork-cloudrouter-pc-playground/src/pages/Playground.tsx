import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AgentsPlayground,
  configureAgentsPlaygroundRuntime,
} from '@sdkwork/agents-pc-playground';
import { createDefaultAgentHistoryPort } from '@sdkwork/agents-pc-agents/services';
import { configureCreativeAgentHistoryPort } from '@sdkwork/agents-pc-core/sdk/creativeAgentHistoryPort';
import { configureMcpAppSdkClientProvider } from '@sdkwork/agents-pc-core/sdk/mcpAppSdkClient';
import { configureModelsAppSdkClientProvider } from '@sdkwork/agents-pc-core/sdk/modelsAppSdkClient';
import {
  getModelsAppSdkClient,
  getSdkworkAgentAppSdkClient,
  getSdkworkAssetsAppSdkClient,
  getSdkworkCommunityAppSdkClient,
  getSdkworkDriveAppSdkClient,
  getSdkworkFeedsOpenSdkClient,
  getSdkworkGenerationsAppSdkClient,
  getSdkworkMemoryAppSdkClient,
  getSdkworkMcpAppSdkClient,
  getSdkworkPromptsAppSdkClient,
  getSdkworkSkillsAppSdkClient,
  subscribeStoredAppSessionChange,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import { buildPortalAuthLoginRedirect } from '@sdkwork/cloudroutes-pc-commons';
import {
  getCloudRouterCouponRechargeService,
  getCloudRouterMembershipCheckoutService,
  getCloudRouterTokenBankRechargeService,
} from '@sdkwork/cloudroutes-pc-commons/domain-service-providers';
import { createPlaygroundBalancePort } from '../playgroundBalancePort';
import { createPlaygroundAgentGenerationPort } from '../playgroundAgentGenerationPort';
import {
  resolvePlaygroundAgentsSessionScopeKey,
  startPlaygroundAgentsSessionBridge,
} from '../playgroundAgentsSessionBridge';
import { bindPlaygroundTabNavigation } from '../playgroundTabNavigation';

// Cloud Router is a host of the single Playground package
// (`@sdkwork/agents-pc-playground`): the workbench shell, sidebar tabs, and
// chat/creative surfaces are owned by sdkwork-agents; this adapter only
// binds the host runtime — SDK clients, balance, token plan, login redirect.
// The Agents workbench's models/MCP clients are not part of the playground
// runtime port; without these providers they fall back to the Agents build
// origin instead of the Cloud Router authored app API base URL (wrong under a
// cross-origin cloud deployment, and missing the portal token manager).
configureModelsAppSdkClientProvider(getModelsAppSdkClient);
configureMcpAppSdkClientProvider(getSdkworkMcpAppSdkClient);
configureCreativeAgentHistoryPort(createDefaultAgentHistoryPort());

configureAgentsPlaygroundRuntime({
  getAgentsAppSdkClient: getSdkworkAgentAppSdkClient,
  getAssetsAppSdkClient: getSdkworkAssetsAppSdkClient,
  getCommunityAppSdkClient: getSdkworkCommunityAppSdkClient,
  getDriveAppSdkClient: getSdkworkDriveAppSdkClient,
  getFeedsOpenSdkClient: getSdkworkFeedsOpenSdkClient,
  getGenerationsAppSdkClient: getSdkworkGenerationsAppSdkClient,
  getMemoryAppSdkClient: getSdkworkMemoryAppSdkClient,
  getPromptsAppSdkClient: getSdkworkPromptsAppSdkClient,
  getSkillsAppSdkClient: getSdkworkSkillsAppSdkClient,
  balance: createPlaygroundBalancePort(),
  tokenPlan: {
    checkoutService: getCloudRouterMembershipCheckoutService(),
    couponRechargeService: getCloudRouterCouponRechargeService(),
    onLoginRequired: () => window.location.assign(buildPortalAuthLoginRedirect(window.location)),
    // The agents host still names this slot `pointsRechargeService`; the
    // Playground sells Token Bank compute credits, so it must receive the
    // token_bank_recharge service, never the membership-points one.
    pointsRechargeService: getCloudRouterTokenBankRechargeService(),
  },
  // Creative "Agent 模式": the host routes the submit through the managed
  // Agents conversation runtime so its built-in tool loop plans the turn and
  // calls the media generation tools; it must not degrade to a single chat
  // completion (which cannot produce media) or to an assisted image command.
  agentGeneration: createPlaygroundAgentGenerationPort(),
});

export interface PlaygroundProps {
  overlayTopInset?: string;
}

const DEFAULT_PLAYGROUND_OVERLAY_TOP_INSET = 'var(--sdkwork-portal-navbar-height, 4rem)';
const WORKBENCH_THEME_STORAGE_KEY = 'sdkwork-agents-theme';

/**
 * The agents-pc rail still publishes its standalone `discover` surface, but
 * Cloud Router declares no portal route for it. Leaving it visible lets a rail
 * item change the in-memory workbench without changing the URL or surviving a
 * reload, so the host must hide it.
 */
const HIDDEN_WORKBENCH_TABS = ['discover'] as const;

/**
 * Keeps the embedded workbench on the portal's color scheme.
 *
 * `@sdkwork/agents-pc` wraps the workbench in its own `ThemeProvider`, which
 * rewrites `<html>`'s `dark`/`light` classes from a workbench-local preference
 * that defaults to `light`. Embedded in the portal that strips the host's
 * resolved theme: a dark portal turned light as soon as `/playground` mounted,
 * and the light palette rendered on top of the dark chrome. Project the host's
 * current mode into the workbench preference before it initializes, then
 * reassert it after the child effects so the host stays authoritative.
 */
function syncEmbeddedWorkbenchTheme(): void {
  if (typeof document === 'undefined') {
    return;
  }

  const root = document.documentElement;
  const resolvedTheme = root.classList.contains('dark') ? 'dark' : 'light';

  try {
    window.localStorage.setItem(WORKBENCH_THEME_STORAGE_KEY, resolvedTheme);
  } catch {
    // Storage can be unavailable in private or embedded contexts; the class
    // projection below still keeps this mount on the host theme.
  }

  root.classList.toggle('dark', resolvedTheme === 'dark');
  root.classList.toggle('light', resolvedTheme === 'light');
}

export function Playground({
  overlayTopInset = DEFAULT_PLAYGROUND_OVERLAY_TOP_INSET,
}: PlaygroundProps) {
  // Runs during render, before `ThemeProvider` reads its stored preference.
  syncEmbeddedWorkbenchTheme();

  // Child effects (the workbench ThemeProvider) run before parent effects, so
  // this reasserts the host theme in the same commit, before the first paint.
  useLayoutEffect(() => {
    syncEmbeddedWorkbenchTheme();
  }, []);

  // Identity scope of the portal session. A change remounts the workbench so
  // in-memory sessions, drafts, model caches and pending turns from a previous
  // account / organization / login scope cannot remain visible.
  const playgroundAgentsScopeKey = useSyncExternalStore(
    subscribeStoredAppSessionChange,
    resolvePlaygroundAgentsSessionScopeKey,
    resolvePlaygroundAgentsSessionScopeKey,
  );

  // Mirror the portal session into the embedded Agents session store before
  // the workbench mounts (its mount is deferred one layout-effect commit).
  // This scopes the workbench's account-scoped browser storage to the signed-in
  // tenant/user instead of the shared anonymous bucket.
  useLayoutEffect(() => {
    startPlaygroundAgentsSessionBridge();
  }, [playgroundAgentsScopeKey]);

  // Every sidebar tab owns its own URL (`/playground/chat`, `/playground/generate`,
  // `/playground/inspiration`, `/playground/assets`, `/playground/canvas`,
  // `/playground/agents`). The workbench keeps the tab in state, so the portal
  // binds a navigation port: the route table decides which tab a URL addresses,
  // and a rail click pushes the tab's path. Re-binding on every location change
  // keeps the captured search/hash current; unmounting restores the in-memory
  // behaviour so a detached workbench can never drive the router.
  //
  // The workbench resolves its sidebar tab through the port while it renders,
  // and only re-resolves afterwards on `popstate` — which a router push never
  // emits. Two rules follow:
  //
  // 1. The workbench mounts one commit *after* the port is bound (the
  //    `workbenchMounted` gate below). An effect always runs after children
  //    render, so mounting it immediately would seed the default surface and a
  //    deep link such as `/playground/assets` would show 对话. Deferring one
  //    layout-effect commit still paints before the browser and keeps the
  //    workbench mounted from then on, so no surface state is thrown away.
  // 2. Every committed *pathname* is announced after binding, which is what
  //    makes a rail click reach the workbench. A query-only change keeps the
  //    surface, its creation mode, and an open overlay untouched.
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const announcedPathname = useRef<string | null>(null);
  const [workbenchMounted, setWorkbenchMounted] = useState(false);
  useLayoutEffect(() => {
    const announceHostLocationChange = announcedPathname.current !== pathname;
    announcedPathname.current = pathname;
    const unbind = bindPlaygroundTabNavigation(
      { navigate, pathname, search, hash },
      { announceHostLocationChange },
    );
    setWorkbenchMounted(true);
    return unbind;
  }, [navigate, pathname, search, hash]);

  return (
    <div className="sdkwork-playground-host flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden">
      {/* The creative (生成) tab renders the dedicated generation page (bottom input,
          creative sidebar session list, and generation history) via @sdkwork/agents-pc-creative.
          It stays visible so inspiration submit routes to the creative generation
          page; the workbench tab registry owns the rest of the composition. */}
      {workbenchMounted && (
        <AgentsPlayground
          key={playgroundAgentsScopeKey}
          hiddenTabs={HIDDEN_WORKBENCH_TABS}
          overlayTopInset={overlayTopInset}
        />
      )}
    </div>
  );
}
