/**
 * Keep local Vite dev-server responses out of the browser HTTP disk cache.
 *
 * Vite serves transformed source modules with `Cache-Control: no-cache` and a
 * weak ETag, so a reload revalidates and receives `304 Not Modified` and the
 * browser then reads the response body from its disk cache. When that cache
 * entry is stale or corrupt (common on Windows profiles and after a Vite
 * renderer was killed mid-write), Chromium fails the module request with
 * `net::ERR_CACHE_READ_FAILURE`; every lazy route that depends on the failed
 * module fails to boot and the page stays black even though the dev server and
 * the API are healthy.
 *
 * Local dev traffic is loopback-only and already transformed on every request,
 * so caching it buys almost nothing while a corrupt entry breaks the page until
 * the user clears the browser cache. The dev server therefore answers every
 * request with `Cache-Control: no-store` and ignores conditional headers, so a
 * browser that still holds a poisoned entry is healed on the next reload with a
 * fresh `200` response instead of another `304`.
 */
export const PORTAL_DEV_NO_STORE_HEADERS = Object.freeze({
  'Cache-Control': 'no-store',
});

export function createPortalDevNoStorePlugin() {
  return {
    name: 'sdkwork-portal-dev-no-store',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const method = request.method ?? 'GET';
        if (method === 'GET' || method === 'HEAD') {
          if (request.headers) {
            delete request.headers['if-none-match'];
            delete request.headers['if-modified-since'];
          }
          if (typeof response.setHeader === 'function') {
            response.setHeader('Cache-Control', 'no-store');
          }
        }
        next();
      });
    },
  };
}
