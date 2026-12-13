/**
 * Behaviour regression tests for the Playground sidebar <-> URL contract.
 *
 * The portal embeds the Agents workbench (`@sdkwork/agents-pc`), whose sidebar
 * selection is component state that only follows the host URL on `popstate`,
 * during the render that mounts the workbench, or through the host's
 * `navigateToTab` hook. The portal therefore has to bind a port AND announce
 * every committed pathname — a router push is `history.pushState`, which does
 * not dispatch `popstate`.
 *
 * These tests drive the real binding module (`playgroundHostBinding.ts`) and the
 * real path table over a real `react-router` route table shaped exactly like
 * `AppShellLayout`'s (one sibling route per Playground surface, all rendering
 * the same component). The two workbench-side seams are stubs that mirror
 * `configureAgentsWorkbenchNavigation` + `navigateWorkbenchTab` and
 * `WorkbenchLayout`'s "seed once, then follow popstate" state machine; the
 * production adapters are the same one-liners in `playgroundTabNavigation.ts`.
 *
 * Before the announce existed these tests fail the way the product did: the URL
 * moved while the rendered surface stayed behind.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';

import {
  bindPlaygroundWorkbenchNavigation,
  type PlaygroundWorkbenchNavigationSink,
  type PlaygroundWorkbenchPort,
} from './packages/sdkwork-cloudrouter-pc-playground/src/playgroundHostBinding.ts';
import { isPlaygroundTab } from './packages/sdkwork-cloudrouter-pc-playground/src/playgroundTabRouteMapping.ts';
import {
  PLAYGROUND_CREATION_PATHS,
  PLAYGROUND_TAB_PATHS,
  TOKEN_PLAN_PATH,
} from './packages/sdkwork-cloudrouter-pc-shell/src/playgroundPaths.ts';

const DEFAULT_TAB = 'chat_session';

function installDom(url: string): JSDOM {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url,
    pretendToBeVisual: true,
  });
  const globals = globalThis as unknown as Record<string, unknown>;
  globals.window = dom.window;
  globals.document = dom.window.document;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: dom.window.navigator,
  });
  globals.location = dom.window.location;
  globals.history = dom.window.history;
  globals.HTMLElement = dom.window.HTMLElement;
  globals.PopStateEvent = dom.window.PopStateEvent;
  globals.Event = dom.window.Event;
  globals.CustomEvent = dom.window.CustomEvent;
  globals.localStorage = dom.window.localStorage;
  globals.IS_REACT_ACT_ENVIRONMENT = true;
  return dom;
}

installDom('http://localhost/playground/chat');

const React = await import('react');
const { createRoot } = await import('react-dom/client');
const { BrowserRouter, Route, Routes, useLocation, useNavigate } = await import('react-router-dom');
const { act } = React;

interface RecordingSink {
  sink: PlaygroundWorkbenchNavigationSink;
  calls: string[];
  installed: () => PlaygroundWorkbenchPort | null | undefined;
}

/** A sink that records what the binding does instead of touching the workbench. */
function createRecordingSink(): RecordingSink {
  const calls: string[] = [];
  let installed: PlaygroundWorkbenchPort | null | undefined;
  return {
    calls,
    installed: () => installed,
    sink: {
      configure: (port) => {
        installed = port;
        calls.push(port ? 'configure' : 'clear');
      },
      notifyHostLocationChange: () => {
        calls.push('notify');
      },
    },
  };
}

// ---------------------------------------------------------------------------
// Pure binding contract
// ---------------------------------------------------------------------------

test('the binding publishes a port the workbench can resolve and navigate', () => {
  const recorded = createRecordingSink();
  const pushed: string[] = [];

  const unbind = bindPlaygroundWorkbenchNavigation(
    {
      pathname: PLAYGROUND_TAB_PATHS.assets,
      search: '?model=gpt',
      hash: '#top',
      navigate: (to) => {
        pushed.push(to);
      },
    },
    recorded.sink,
  );

  assert.deepEqual(recorded.calls, ['configure', 'notify']);
  const port = recorded.installed();
  assert.ok(port, 'the binding must install a port');
  assert.deepEqual(port.resolveLocation(), { tab: 'assets' });

  port.navigateToTab('inspiration');
  assert.deepEqual(pushed, [`${PLAYGROUND_TAB_PATHS.inspiration}?model=gpt#top`]);

  // 发现 has no portal URL: the click must not fake a navigation.
  port.navigateToTab('discover');
  assert.deepEqual(pushed, [`${PLAYGROUND_TAB_PATHS.inspiration}?model=gpt#top`]);

  // A session on the tab it already shows must not push a duplicate entry.
  port.navigateToTab('assets');
  assert.equal(pushed.length, 1);

  unbind();
  assert.equal(recorded.installed(), null);
  assert.deepEqual(recorded.calls, ['configure', 'notify', 'clear']);
});

test('the creation sub-surfaces resolve to the 生成 tab plus their mode', () => {
  const recorded = createRecordingSink();
  bindPlaygroundWorkbenchNavigation(
    {
      pathname: PLAYGROUND_CREATION_PATHS.video,
      navigate: () => {},
    },
    recorded.sink,
  );

  assert.deepEqual(recorded.installed()?.resolveLocation(), {
    tab: 'creative',
    creationMode: 'video',
  });
});

test('a location that keeps the surface is not announced', () => {
  const recorded = createRecordingSink();
  bindPlaygroundWorkbenchNavigation(
    {
      pathname: PLAYGROUND_TAB_PATHS.creative,
      navigate: () => {},
    },
    recorded.sink,
    { announceHostLocationChange: false },
  );

  assert.deepEqual(recorded.calls, ['configure']);
});

test('the rail membership entry leaves for the portal Token Plan route', () => {
  const recorded = createRecordingSink();
  const pushed: string[] = [];

  const unbind = bindPlaygroundWorkbenchNavigation(
    {
      pathname: PLAYGROUND_TAB_PATHS.chat_session,
      navigate: (to) => {
        pushed.push(to);
      },
    },
    recorded.sink,
    { membershipPath: TOKEN_PLAN_PATH },
  );

  recorded.installed()?.navigateToMembership?.();
  // The portal owns the Token Plan page, so `Go Pro` is a real route change and
  // never an in-workbench state flip that a reload would lose.
  assert.deepEqual(pushed, [TOKEN_PLAN_PATH]);
  assert.equal(TOKEN_PLAN_PATH, '/token-plan');

  unbind();
});

test('a host without a Token Plan route keeps the in-memory membership fallback', () => {
  const recorded = createRecordingSink();
  bindPlaygroundWorkbenchNavigation(
    { pathname: PLAYGROUND_TAB_PATHS.chat_session, navigate: () => {} },
    recorded.sink,
  );

  assert.equal(recorded.installed()?.navigateToMembership, undefined);
});

test('only the surfaces the portal publishes are addressable', () => {
  assert.equal(isPlaygroundTab('assets'), true);
  assert.equal(isPlaygroundTab('discover'), false);
  assert.deepEqual(Object.keys(PLAYGROUND_TAB_PATHS), [
    'chat_session',
    'creative',
    'inspiration',
    'assets',
    'canvas',
    'agents',
  ]);
});

// ---------------------------------------------------------------------------
// Embedded workbench behaviour
// ---------------------------------------------------------------------------

interface HarnessState {
  port: PlaygroundWorkbenchPort | null;
  renderedTab: string;
  setLocalTab: ((tab: string) => void) | null;
}

interface Harness {
  sink: PlaygroundWorkbenchNavigationSink;
  state: HarnessState;
}

/** Mirrors `configureAgentsWorkbenchNavigation` + the host-location announce. */
function createHarness(): Harness {
  const state: HarnessState = { port: null, renderedTab: DEFAULT_TAB, setLocalTab: null };
  return {
    state,
    sink: {
      configure: (port) => {
        state.port = port;
      },
      notifyHostLocationChange: () => {
        window.dispatchEvent(new PopStateEvent('popstate'));
      },
    },
  };
}

/**
 * Mirrors `WorkbenchLayout`: seed the selection once, then follow `popstate`.
 * A rail click goes through `navigateWorkbenchTab`, which hands the tab to the
 * host and leaves the local state alone while a port is bound.
 */
function WorkbenchStub({ harness }: { harness: Harness }) {
  const resolveTab = (): string => harness.state.port?.resolveLocation()?.tab ?? DEFAULT_TAB;
  const [tab, setTab] = React.useState(resolveTab);
  harness.state.setLocalTab = setTab;
  harness.state.renderedTab = tab;

  React.useEffect(() => {
    const sync = () => setTab(resolveTab());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  });

  return React.createElement('output', null, tab);
}

/** Mirrors the host's binding effect in `Playground.tsx`. */
function HostStub({
  harness,
  announce,
}: {
  harness: Harness;
  announce: 'pathname' | 'never';
}) {
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const announcedPathname = React.useRef<string | null>(null);
  const [workbenchMounted, setWorkbenchMounted] = React.useState(false);

  React.useLayoutEffect(() => {
    const announceHostLocationChange =
      announce === 'pathname' ? announcedPathname.current !== pathname : false;
    announcedPathname.current = pathname;
    const unbind = bindPlaygroundWorkbenchNavigation(
      {
        pathname,
        search,
        hash,
        navigate: (to: string) => {
          void navigate(to);
        },
      },
      harness.sink,
      { announceHostLocationChange },
    );
    // Same one-commit gate as `Playground.tsx`: the workbench resolves its tab
    // while rendering, so it must render after the port exists.
    setWorkbenchMounted(true);
    return unbind;
  }, [announce, harness, hash, navigate, pathname, search]);

  return workbenchMounted ? React.createElement(WorkbenchStub, { harness }) : null;
}

/** The rail button: `setActiveTab` -> `navigateWorkbenchTab`. */
function railClick(harness: Harness, tab: string): void {
  const port = harness.state.port;
  if (port) {
    port.navigateToTab(tab);
    return;
  }
  harness.state.setLocalTab?.(tab);
}

async function mountAt(pathname: string, announce: 'pathname' | 'never') {
  window.history.replaceState(null, '', pathname);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const harness = createHarness();
  const root = createRoot(container);

  await act(async () => {
    root.render(
      React.createElement(
        BrowserRouter,
        null,
        React.createElement(
          Routes,
          null,
          Object.values(PLAYGROUND_TAB_PATHS).map((path) =>
            React.createElement(Route, {
              key: path,
              path: `${path}/*`,
              element: React.createElement(HostStub, { harness, announce }),
            }),
          ),
        ),
      ),
    );
  });

  return {
    harness,
    unmount: async () => {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
}

test('a deep link renders its own surface before the first paint', async () => {
  const session = await mountAt(PLAYGROUND_TAB_PATHS.assets, 'pathname');

  // The workbench seeds itself during its first render, before the host can
  // bind; without the announce `/playground/assets` would render 对话.
  assert.equal(session.harness.state.renderedTab, 'assets');

  await session.unmount();
});

test('a sidebar click switches the rendered surface, not just the URL', async () => {
  const session = await mountAt(PLAYGROUND_TAB_PATHS.chat_session, 'pathname');

  await act(async () => {
    railClick(session.harness, 'creative');
  });
  assert.equal(window.location.pathname, PLAYGROUND_TAB_PATHS.creative);
  assert.equal(session.harness.state.renderedTab, 'creative');

  await act(async () => {
    railClick(session.harness, 'canvas');
  });
  assert.equal(window.location.pathname, PLAYGROUND_TAB_PATHS.canvas);
  assert.equal(session.harness.state.renderedTab, 'canvas');

  await act(async () => {
    railClick(session.harness, 'assets');
  });
  assert.equal(window.location.pathname, PLAYGROUND_TAB_PATHS.assets);
  assert.equal(session.harness.state.renderedTab, 'assets');

  await session.unmount();
});

test('a click on the unpublished 发现 surface changes nothing', async () => {
  const session = await mountAt(PLAYGROUND_TAB_PATHS.chat_session, 'pathname');

  await act(async () => {
    railClick(session.harness, 'discover');
  });

  assert.equal(window.location.pathname, PLAYGROUND_TAB_PATHS.chat_session);
  assert.equal(session.harness.state.renderedTab, 'chat_session');

  await session.unmount();
});

test('without the announce a pushed URL never reaches the workbench', async () => {
  // Control case: this is the shipped defect the announce fixes. The router
  // commits the new path but its `pushState` emits no `popstate`, so the
  // workbench keeps rendering the previous surface.
  const session = await mountAt(PLAYGROUND_TAB_PATHS.chat_session, 'never');

  await act(async () => {
    railClick(session.harness, 'assets');
  });

  assert.equal(window.location.pathname, PLAYGROUND_TAB_PATHS.assets);
  assert.equal(session.harness.state.renderedTab, 'chat_session');

  await session.unmount();
});
