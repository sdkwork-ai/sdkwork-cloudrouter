import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PLAYGROUND_CREATION_PATHS,
  PLAYGROUND_ROOT_PATH,
  PLAYGROUND_SURFACE_PATHS,
  PLAYGROUND_TAB_PATHS,
  buildPlaygroundCreationUrl,
  buildPlaygroundTabUrl,
  isPlaygroundPathname,
  resolvePlaygroundCreationModePathname,
  resolvePlaygroundLocation,
  resolvePlaygroundTabPathname,
} from './packages/sdkwork-cloudrouter-pc-shell/src/playgroundPaths.ts';
import { createPlaygroundNavigationPort } from './packages/sdkwork-cloudrouter-pc-playground/src/playgroundTabRouteMapping.ts';

test('every playground sidebar surface owns an independent path', () => {
  // 对话 / 生成 / 灵感 / 资产 / 画布 / Agent — one URL each, never a shared
  // `/playground` path with hidden tab state.
  assert.deepEqual(PLAYGROUND_TAB_PATHS, {
    chat_session: '/playground/chat',
    creative: '/playground/generate',
    inspiration: '/playground/inspiration',
    assets: '/playground/assets',
    canvas: '/playground/canvas',
    agents: '/playground/agents',
  });

  const paths = Object.values(PLAYGROUND_TAB_PATHS);
  assert.equal(new Set(paths).size, paths.length, 'two surfaces share one path');
  for (const path of paths) {
    assert.notEqual(path, PLAYGROUND_ROOT_PATH, `${path} reuses the bare area path`);
  }
  assert.ok(PLAYGROUND_SURFACE_PATHS.includes(PLAYGROUND_ROOT_PATH));
  for (const path of paths) {
    assert.ok(PLAYGROUND_SURFACE_PATHS.includes(path));
  }
});

test('resolves the sidebar tab a deep link addresses', () => {
  for (const [tab, path] of Object.entries(PLAYGROUND_TAB_PATHS)) {
    assert.equal(resolvePlaygroundTabPathname(path), tab);
    // Trailing slash and nested surfaces keep their parent tab.
    assert.equal(resolvePlaygroundTabPathname(`${path}/`), tab);
    assert.equal(resolvePlaygroundTabPathname(`${path}/nested/deeper`), tab);
    assert.equal(resolvePlaygroundTabPathname(`${path}?query=1#fragment`), tab);
  }

  // The bare area path carries no tab identity; the route table redirects it.
  assert.equal(resolvePlaygroundTabPathname(PLAYGROUND_ROOT_PATH), undefined);
  assert.equal(resolvePlaygroundTabPathname('/playground/not-a-surface'), undefined);
  assert.equal(resolvePlaygroundTabPathname('/'), undefined);
  assert.equal(resolvePlaygroundTabPathname(''), undefined);
});

test('the playground host offset covers every surface and the conversation deep link', () => {
  for (const path of PLAYGROUND_SURFACE_PATHS) {
    assert.equal(isPlaygroundPathname(path), true, `${path} lost the playground chrome`);
  }
  assert.equal(isPlaygroundPathname('/c/conversation-1'), true);
  assert.equal(isPlaygroundPathname('/console/dashboard'), false);
  assert.equal(isPlaygroundPathname('/models'), false);
});

test('builds a surface URL while preserving the query string', () => {
  assert.equal(buildPlaygroundTabUrl('creative'), '/playground/generate');
  assert.equal(
    buildPlaygroundTabUrl('creative', { search: '?model=gpt', hash: '#top' }),
    '/playground/generate?model=gpt#top',
  );
});

test('the navigation port maps a sidebar tab to its own URL', () => {
  const pushed: string[] = [];
  const port = createPlaygroundNavigationPort({
    navigate: (to) => {
      pushed.push(String(to));
      return Promise.resolve();
    },
    pathname: PLAYGROUND_TAB_PATHS.chat_session,
    search: '?model=gpt',
  });

  port.navigateToTab?.('creative');
  port.navigateToTab?.('assets');

  // Each tab pushes its own path and the query string survives the switch.
  assert.deepEqual(pushed, ['/playground/generate?model=gpt', '/playground/assets?model=gpt']);
});

test('the navigation port never re-pushes the surface already on screen', () => {
  const pushed: string[] = [];
  const port = createPlaygroundNavigationPort({
    navigate: (to) => {
      pushed.push(String(to));
      return Promise.resolve();
    },
    pathname: PLAYGROUND_TAB_PATHS.assets,
  });

  port.navigateToTab?.('assets');
  assert.deepEqual(pushed, []);
});

test('the navigation port resolves the URL back to the sidebar tab', () => {
  const port = createPlaygroundNavigationPort({
    navigate: () => Promise.resolve(),
    pathname: PLAYGROUND_TAB_PATHS.inspiration,
  });

  assert.equal(port.resolveLocation?.()?.tab, 'inspiration');
});

test('生成 owns independent creation sub-paths for every creation type', () => {
  // Each creation surface is its own linkable URL, not a mode hidden behind
  // `/playground/generate`.
  assert.deepEqual(PLAYGROUND_CREATION_PATHS, {
    image: '/playground/image',
    video: '/playground/video',
    music: '/playground/music',
    voice: '/playground/voice',
    sfx: '/playground/sfx',
    digital_human: '/playground/digital-human',
    action: '/playground/action',
    agent: '/playground/agent',
  });

  for (const [mode, path] of Object.entries(PLAYGROUND_CREATION_PATHS)) {
    // The URL resolves to the 生成 tab plus that exact creation mode...
    assert.deepEqual(resolvePlaygroundLocation(path), { tab: 'creative', creationMode: mode });
    assert.equal(resolvePlaygroundTabPathname(path), 'creative');
    assert.equal(resolvePlaygroundCreationModePathname(path), mode);
    // ...keeps the Playground chrome and host offset...
    assert.equal(isPlaygroundPathname(path), true);
    // ...survives a trailing slash and nested segments...
    assert.equal(resolvePlaygroundCreationModePathname(`${path}/`), mode);
    assert.equal(resolvePlaygroundCreationModePathname(`${path}/nested`), mode);
    // ...and is listed as a surface.
    assert.ok(PLAYGROUND_SURFACE_PATHS.includes(path));
    assert.equal(
      buildPlaygroundCreationUrl(mode as keyof typeof PLAYGROUND_CREATION_PATHS, {
        search: '?ref=1',
        hash: '#top',
      }),
      `${path}?ref=1#top`,
    );
  }

  // Clicking the 生成 rail icon from another tab lands on the plain generator;
  // the creation sub-paths are entry points, not alternate rail destinations.
  const pushed: string[] = [];
  const port = createPlaygroundNavigationPort({
    navigate: (to) => {
      pushed.push(String(to));
      return Promise.resolve();
    },
    pathname: PLAYGROUND_TAB_PATHS.assets,
    search: '?ref=1',
  });
  port.navigateToTab?.('creative');
  assert.deepEqual(pushed, ['/playground/generate?ref=1']);

  // Re-clicking the rail while already on a creation sub-path is a no-op for
  // the 生成 tab path, so a pinned mode never silently loses its URL.
  const onSubPath: string[] = [];
  const subPathPort = createPlaygroundNavigationPort({
    navigate: (to) => {
      onSubPath.push(String(to));
      return Promise.resolve();
    },
    pathname: PLAYGROUND_CREATION_PATHS.music,
  });
  subPathPort.navigateToTab?.('creative');
  assert.deepEqual(onSubPath, ['/playground/generate']);

  // Distinct from the plain 生成 tab: `/playground/generate` pins no mode.
  assert.deepEqual(resolvePlaygroundLocation(PLAYGROUND_TAB_PATHS.creative), { tab: 'creative' });
  assert.equal(resolvePlaygroundCreationModePathname(PLAYGROUND_TAB_PATHS.creative), undefined);
  // And an unknown modality is not silently accepted.
  assert.equal(resolvePlaygroundCreationModePathname('/playground/imagex'), undefined);
  assert.deepEqual(resolvePlaygroundLocation(PLAYGROUND_TAB_PATHS.assets), { tab: 'assets' });
});

test('the navigation port resolves a creation sub-path to 生成 plus its mode', () => {
  const port = createPlaygroundNavigationPort({
    navigate: () => Promise.resolve(),
    pathname: PLAYGROUND_CREATION_PATHS.video,
  });

  assert.deepEqual(port.resolveLocation?.(), { tab: 'creative', creationMode: 'video' });
});
