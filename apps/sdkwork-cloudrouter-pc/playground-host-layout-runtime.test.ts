import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const playgroundSource = readFileSync(
  new URL('./packages/sdkwork-cloudrouter-pc-playground/src/pages/Playground.tsx', import.meta.url),
  'utf8',
);

const appShellSource = readFileSync(
  new URL('./packages/sdkwork-cloudrouter-pc-shell/src/AppShellLayout.tsx', import.meta.url),
  'utf8',
);

const playgroundPathsSource = readFileSync(
  new URL('./packages/sdkwork-cloudrouter-pc-shell/src/playgroundPaths.ts', import.meta.url),
  'utf8',
);

const playgroundTabNavigationSource = readFileSync(
  new URL(
    './packages/sdkwork-cloudrouter-pc-playground/src/playgroundTabNavigation.ts',
    import.meta.url,
  ),
  'utf8',
);

const portalStyles = readFileSync(new URL('./src/index.css', import.meta.url), 'utf8') + readFileSync(new URL('./src/styles/feature.css', import.meta.url), 'utf8');

test('configures Agents overlays below the Playground host header', () => {
  assert.match(
    playgroundSource,
    /DEFAULT_PLAYGROUND_OVERLAY_TOP_INSET = 'var\(--sdkwork-portal-navbar-height, 4rem\)'/,
  );
  assert.match(playgroundSource, /overlayTopInset\?: string/);
  assert.match(playgroundSource, /overlayTopInset=\{overlayTopInset\}/);
});

test('binds the embedded workbench model catalog and account session to the host', () => {
  // The Agents workbench does not expose models/MCP providers through its
  // runtime port; without the explicit host binding those clients fall back to
  // the Agents build origin instead of the Cloud Router authored app API.
  assert.match(playgroundSource, /configureModelsAppSdkClientProvider\(getModelsAppSdkClient\)/);
  assert.match(playgroundSource, /configureMcpAppSdkClientProvider\(getSdkworkMcpAppSdkClient\)/);
  // Portal session changes must scope and clear the workbench's account-scoped
  // browser storage before it mounts.
  assert.match(playgroundSource, /startPlaygroundAgentsSessionBridge\(\)/);
  // A scope switch must also remount the workbench so in-memory sessions,
  // drafts and catalog state from the previous account/organization disappear.
  assert.match(playgroundSource, /useSyncExternalStore\(\s*subscribeStoredAppSessionChange,\s*resolvePlaygroundAgentsSessionScopeKey,/);
  assert.match(playgroundSource, /<AgentsPlayground\s+key=\{playgroundAgentsScopeKey\}/);
});

test('keeps the embedded workbench on the portal color scheme', () => {
  // The workbench ThemeProvider rewrites <html>'s dark/light classes from its
  // own preference (default light). Embedded in the portal it must project the
  // host theme instead, otherwise /playground flips a dark portal to light.
  assert.match(playgroundSource, /WORKBENCH_THEME_STORAGE_KEY = 'sdkwork-agents-theme'/);
  assert.match(playgroundSource, /root\.classList\.contains\('dark'\)/);
  assert.match(playgroundSource, /root\.classList\.toggle\('dark', resolvedTheme === 'dark'\)/);
  assert.match(playgroundSource, /useLayoutEffect\(\(\) => \{\s*syncEmbeddedWorkbenchTheme\(\);/);
});

test('maps the playground onto the sdkwork-birdcoder2 design palette', () => {
  // Light and dark ramps of the design platform, projected onto the workbench
  // `--ag-*` contract instead of the retired navy/studio palette.
  assert.match(portalStyles, /\.sdkwork-playground-host \{\s*--sdkwork-birdcoder-bg-base:/);
  assert.match(portalStyles, /html\.dark \.sdkwork-playground-host \{/);
  assert.match(portalStyles, /--sdkwork-birdcoder-bg-base: #151517/);
  assert.match(portalStyles, /--ag-color-rail: var\(--sdkwork-birdcoder-bg-sidebar\)/);
  assert.match(portalStyles, /--ag-color-primary: var\(--sdkwork-birdcoder-primary-fill\)/);
  // The workbench hard-codes the navy chat sidebar; the bridge must translate it.
  assert.match(portalStyles, /\[class~="bg-\[#0A1B3D\]"\]/);
});

test('themes every playground tab, including the dark-only canvas and agents pages', () => {
  // Canvas ships with no `dark:` variants: light mode must translate the
  // `#0d0d0e` board and its inline white dot grid.
  assert.match(portalStyles, /html:not\(\.dark\) \.sdkwork-playground-host \[class~="bg-\[#0d0d0e\]"\]/);
  assert.match(portalStyles, /html:not\(\.dark\) \.sdkwork-playground-host \.canvas-background/);
  // Dark mode collapses the workbench's one-off greys onto the platform stack.
  assert.match(portalStyles, /html\.dark \.sdkwork-playground-host \[class~="dark:bg-\[#1e1e1e\]"\]/);
  assert.match(portalStyles, /html\.dark \.sdkwork-playground-host \[class~="dark:bg-\[#141414\]"\]/);
  // Agents page: tech-blue radial wash and accent literals are neutralized.
  assert.match(portalStyles, /bg-\[radial-gradient\(circle_at_20%_0%/);
  assert.match(portalStyles, /\[class~="text-\[#4080FF\]"\]/);
});

test('themes dialogs, menus and the portaled model picker', () => {
  // Dark-first dialogs are translated in light mode.
  assert.match(portalStyles, /html:not\(\.dark\) \.sdkwork-playground-host \[class~="bg-\[#1e1e1e\]"\]/);
  // Dialog text fields get a control surface instead of white-on-white.
  assert.match(portalStyles, /\[class~="dark:bg-\[#282828\]"\] input\[class~="bg-white"\]/);
  // The model picker menu is portaled to <body>; its palette is restated through
  // its design variables outside the host scope.
  assert.match(portalStyles, /\.sdkwork-model-picker-menu \{\s*--sdkwork-model-picker-menu-bg:/);
  assert.match(portalStyles, /html\.dark \.sdkwork-model-picker-menu \{/);
  // The BirdCoder promo's light glass card inverts in dark mode.
  assert.match(portalStyles, /html\.dark \.sdkwork-playground-host \[class~="bg-white\/60"\]/);
  // Media viewers and code blocks stay dark islands.
  assert.match(portalStyles, /\.chat-md-code-block \[class~="bg-\[#1e1e1e\]"\]/);
  assert.match(portalStyles, /\[class~="bg-\[#0a0a0a\]"\] \[class~="bg-\[#1e1e1e\]"\]/);
});

test('keeps the creative (生成) tab visible so inspiration submit opens the dedicated generation page', () => {
  // creative must NOT be hidden: inspiration submit dispatches switch-tab -> creative, and
  // hiding it makes the workbench fall back to the unified chat agent interface.
  assert.doesNotMatch(playgroundSource, /hiddenTabs=\{\[['"]creative/);
  // The workbench tab registry owns the composition; the host must not
  // reference a tab (such as the retired demo surface) by name.
  assert.doesNotMatch(playgroundSource, /presentation/);
});

test('registers one route per Playground sidebar surface instead of one shared splat', () => {
  // 对话 / 生成 / 灵感 / 资产 / 画布 / Agent must each answer on their own URL so a
  // surface can be deep-linked, bookmarked and reloaded.
  for (const tab of [
    'chat_session',
    'creative',
    'inspiration',
    'assets',
    'canvas',
    'agents',
  ]) {
    // Every surface is mounted as its own `<Route path={`${PLAYGROUND_TAB_PATHS.X}/*`}>`.
    const routePattern = new RegExp(
      'path=\\{`\\$\\{PLAYGROUND_TAB_PATHS\\.' + tab + '\\}/\\*\\`\\} element=\\{<Playground />\\}',
    );
    assert.match(
      appShellSource,
      routePattern,
      `missing a dedicated route for the ${tab} surface`,
    );
  }
  // 生成's creation sub-surfaces are separate routes too: a customer can be
  // sent straight to `/playground/image`, `/playground/video`, `/playground/voice`,
  // `/playground/sfx` or any other creation type instead of a generic generator.
  assert.match(
    appShellSource,
    /Object\.values\(PLAYGROUND_CREATION_PATHS\)\.map\(\(path\) => \(\s*<Route key=\{path\} path=\{`\$\{path\}\/\*`\} element=\{<Playground \/>\} \/>/,
  );
  // The bare area path redirects to 对话 instead of rendering an ambiguous
  // workbench; the trailing splat keeps older deep links working the same way.
  assert.match(
    appShellSource,
    /path="\/playground" element=\{<Navigate replace to=\{PLAYGROUND_TAB_PATHS\.chat_session\} \/>\}/,
  );
  assert.match(
    appShellSource,
    /path="\/playground\/\*" element=\{<Navigate replace to=\{PLAYGROUND_TAB_PATHS\.chat_session\} \/>\}/,
  );
  // The host offset and footer suppression key off the shared predicate, so
  // every surface (and the conversation deep link) keeps the Playground chrome.
  assert.match(appShellSource, /isPlaygroundPathname\(location\.pathname\)/);
  assert.doesNotMatch(appShellSource, /location\.pathname\.startsWith\('\/playground'\)/);
});

test('binds the workbench navigation port to the router', () => {
  // Without the port the workbench keeps 对话/生成/… in component state and every
  // sidebar click would stay on one history entry.
  assert.match(
    playgroundSource,
    /bindPlaygroundTabNavigation\(\s*\{ navigate, pathname, search, hash \},\s*\{ announceHostLocationChange \},?\s*\)/,
  );
});

test('announces the committed location so the workbench follows the URL', () => {
  // A router push is `history.pushState`, which never dispatches `popstate`,
  // and the workbench re-resolves the host location only on `popstate`. Without
  // the announce a rail click moves the URL and leaves the surface behind.
  assert.match(playgroundTabNavigationSource, /new PopStateEvent\('popstate'\)/);
  assert.match(playgroundTabNavigationSource, /window\.dispatchEvent\(/);
  // The announce has to run after binding and before paint, and the workbench
  // must mount only once the port exists (it seeds its tab while rendering).
  assert.match(playgroundSource, /useLayoutEffect\(\(\) => \{\s*const announceHostLocationChange/);
  assert.match(playgroundSource, /setWorkbenchMounted\(true\)/);
  assert.match(playgroundSource, /workbenchMounted && \(/);
  assert.doesNotMatch(playgroundSource, /useEffect\(/);
});

test('hides the 发现 surface the portal publishes no route for', () => {
  // `PLAYGROUND_TAB_PATHS` declares six surfaces and the shell mounts one route
  // per surface; the workbench rail additionally offers 发现 (`discover`). The
  // host must hide it, or the rail ships a button that can neither change the
  // URL nor the rendered surface.
  assert.match(playgroundSource, /HIDDEN_WORKBENCH_TABS[^=]*= \['discover'\]/);
  assert.match(playgroundSource, /hiddenTabs=\{HIDDEN_WORKBENCH_TABS\}/);
  assert.doesNotMatch(playgroundPathsSource, /discover:/);
});
