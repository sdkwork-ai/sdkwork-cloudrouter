/**
 * Canonical Playground URLs.
 *
 * The Playground sidebar exposes six workbench surfaces (对话 / 生成 / 灵感 /
 * 资产 / 画布 / Agent). Each one owns an independent, deep-linkable path so a
 * surface can be linked, bookmarked, reloaded, and navigated with the browser's
 * Back/Forward buttons instead of collapsing into one `/playground` entry.
 *
 * 生成 additionally has a creation sub-surface for every creation type the
 * composer offers (`image`, `video`, `music`, `voice`, `sfx`, `digital_human`,
 * `action`, `agent`) that renders the same creative page with the composer
 * pre-set to that modality. They stay deep-linkable so a customer can be sent
 * straight to "make me a video" instead of landing on a generic generator and
 * having to switch mode.
 *
 * Authority: this module. The route table in
 * `@sdkwork/cloudrouter-pc-shell` and the navigation port bound by
 * `@sdkwork/cloudrouter-pc-playground` both resolve through it, so a path is
 * never declared twice.
 */

/** Every Playground surface, keyed by the workbench tab it renders. */
export const PLAYGROUND_TAB_PATHS = {
  chat_session: '/playground/chat',
  creative: '/playground/generate',
  inspiration: '/playground/inspiration',
  assets: '/playground/assets',
  canvas: '/playground/canvas',
  agents: '/playground/agents',
} as const;

export type PlaygroundTab = keyof typeof PLAYGROUND_TAB_PATHS;

/**
 * Creation sub-surfaces of the 生成 tab.
 *
 * The values are members of the shared creation-type taxonomy
 * (`@sdkwork/agents-pc-core/sdk/creationTypes`), so the `CreativeView`
 * `defaultCreationMode` prop accepts them unchanged.
 */
export const PLAYGROUND_CREATION_PATHS = {
  image: '/playground/image',
  video: '/playground/video',
  music: '/playground/music',
  voice: '/playground/voice',
  sfx: '/playground/sfx',
  digital_human: '/playground/digital-human',
  action: '/playground/action',
  agent: '/playground/agent',
} as const;

export type PlaygroundCreationMode = keyof typeof PLAYGROUND_CREATION_PATHS;

/** Root path of the Playground area. */
export const PLAYGROUND_ROOT_PATH = '/playground';

/**
 * Portal path of the Token Plan page.
 *
 * The Playground rail's membership (`Go Pro`) entry is the one sidebar entry
 * that leaves the Playground: the portal owns the Token Plan page as a route of
 * its own, so the rail pushes this path instead of flipping workbench state that
 * a reload would lose. Both the shell route table (`AppShellLayout`) and the
 * Playground navigation port resolve through this constant.
 */
export const TOKEN_PLAN_PATH = '/token-plan';

/** Path of the conversation deep link (`/c/:conversationId`), kept for compatibility. */
export const PLAYGROUND_CONVERSATION_PATH_PREFIX = '/c/';

/** Every path a Playground surface answers on, root included. */
export const PLAYGROUND_SURFACE_PATHS: readonly string[] = [
  PLAYGROUND_ROOT_PATH,
  ...Object.values(PLAYGROUND_TAB_PATHS),
  ...Object.values(PLAYGROUND_CREATION_PATHS),
];

/**
 * Resolves the Playground surface a location pathname addresses.
 *
 * Matching is longest-prefix so a future nested surface (`/playground/assets/x`)
 * still activates its parent surface. Creation sub-surfaces resolve to the
 * 生成 tab plus their modality. A pathname that is not a Playground surface —
 * including a `/playground/…` typo — resolves to `undefined` and the caller
 * keeps its current selection.
 */
export function resolvePlaygroundLocation(
  pathname: string,
): { tab: PlaygroundTab; creationMode?: PlaygroundCreationMode } | undefined {
  const normalized = normalizePathname(pathname);
  if (!normalized) {
    return undefined;
  }

  const creationMode = matchLongest(normalized, PLAYGROUND_CREATION_PATHS);
  if (creationMode) {
    return { tab: 'creative', creationMode };
  }

  const tab = matchLongest(normalized, PLAYGROUND_TAB_PATHS);
  return tab ? { tab } : undefined;
}

/** Resolves just the Playground tab a pathname addresses. */
export function resolvePlaygroundTabPathname(pathname: string): PlaygroundTab | undefined {
  return resolvePlaygroundLocation(pathname)?.tab;
}

/** Resolves the creation sub-surface a pathname addresses, if any. */
export function resolvePlaygroundCreationModePathname(
  pathname: string,
): PlaygroundCreationMode | undefined {
  return resolvePlaygroundLocation(pathname)?.creationMode;
}

/**
 * Whether a pathname belongs to the Playground area.
 *
 * The shell uses this to give the Playground its own host offset and to hide
 * the portal footer; the conversation deep link counts as Playground too.
 */
export function isPlaygroundPathname(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  if (!normalized) {
    return false;
  }
  if (
    normalized === PLAYGROUND_ROOT_PATH ||
    normalized.startsWith(`${PLAYGROUND_ROOT_PATH}/`) ||
    normalized.startsWith(PLAYGROUND_CONVERSATION_PATH_PREFIX)
  ) {
    return true;
  }
  return resolvePlaygroundLocation(normalized) !== undefined;
}

/** Builds the absolute path for one Playground tab, preserving the query string. */
export function buildPlaygroundTabUrl(
  tab: PlaygroundTab,
  options?: { search?: string; hash?: string },
): string {
  return `${PLAYGROUND_TAB_PATHS[tab]}${options?.search ?? ''}${options?.hash ?? ''}`;
}

/** Builds the absolute path for one 生成 creation sub-surface. */
export function buildPlaygroundCreationUrl(
  creationMode: PlaygroundCreationMode,
  options?: { search?: string; hash?: string },
): string {
  return `${PLAYGROUND_CREATION_PATHS[creationMode]}${options?.search ?? ''}${options?.hash ?? ''}`;
}

/**
 * Longest prefix match over a path table.
 *
 * Exact matches win; a deeper path (`<surface>/nested`) keeps its parent
 * surface active so nested deep links never fall back to the default tab.
 */
function matchLongest<Key extends string>(
  normalized: string,
  table: Record<Key, string>,
): Key | undefined {
  let matchedKey: Key | undefined;
  let matchedLength = 0;
  for (const key of Object.keys(table) as Key[]) {
    const candidatePath = table[key];
    const matches = normalized === candidatePath || normalized.startsWith(`${candidatePath}/`);
    if (matches && candidatePath.length > matchedLength) {
      matchedKey = key;
      matchedLength = candidatePath.length;
    }
  }
  return matchedKey;
}

function normalizePathname(pathname: string): string {
  const withoutQuery = pathname.split('?')[0]?.split('#')[0] ?? '';
  if (!withoutQuery.startsWith('/')) {
    return '';
  }
  // Tolerate a trailing slash (and repeated ones) so `/playground/chat/`
  // resolves to the 对话 surface instead of falling through.
  return withoutQuery.replace(/\/{2,}$/g, '/').replace(/\/$/, '') || '/';
}
