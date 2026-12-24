/**
 * Local artifact directories inside an application root that must never be
 * watched by a browser dev server.
 *
 * Screenshot/trace output is rewritten while Playwright or a review agent is
 * running; on Windows an open screenshot can make `fs.watch` throw `EBUSY`,
 * which kills the whole Vite renderer. The adaptive ingress would then fall
 * back to the remaining renderer (desktop requests silently served by H5).
 * These directories are local test output, not application modules, so they
 * are excluded from the dev watcher instead of being allowed to take down the
 * renderer.
 */
export const PORTAL_DEV_WATCH_IGNORED = Object.freeze([
  '**/.screenshots/**',
  '**/.tmp/**',
  '**/.tmp-*/**',
  '**/.sdkwork/**',
  '**/test-results/**',
  '**/playwright-report/**',
  '**/dist/**',
]);
