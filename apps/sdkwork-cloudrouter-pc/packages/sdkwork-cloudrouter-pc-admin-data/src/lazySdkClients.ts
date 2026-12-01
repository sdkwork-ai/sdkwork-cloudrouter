/**
 * Lazily resolved SDK clients for lazy feature surfaces.
 *
 * `sdk-clients.ts` is the portal's single seam for generated clients, but it is a
 * barrel: importing it pulls every backend/app SDK in the family (30+ packages,
 * tens of megabytes of source in development). A route that genuinely needs that
 * breadth can pay for it; a lazily-loaded wall that only reads two clients should
 * not, because the cost lands on first paint.
 *
 * This module keeps the same construction rules (session auth projection and the
 * same base-URL resolution) while deferring the module graph to the first call.
 * Consumers get a promise and cache nothing themselves; the factories below
 * cache the resulting client per family.
 */

/** One lazily-created client, cached after the first resolution. */
export interface LazySdkClient<TClient> {
  get(): Promise<TClient>;
}

function createLazyClient<TClient>(load: () => Promise<TClient>): LazySdkClient<TClient> {
  let pending: Promise<TClient> | null = null;
  return {
    get(): Promise<TClient> {
      if (!pending) {
        pending = load().catch((error: unknown) => {
          // A failed import must not poison the cache: the next attempt retries.
          pending = null;
          throw error;
        });
      }
      return pending;
    },
  };
}

let backendClient: LazySdkClient<import('@sdkwork/cloudroutes-pc-commons/sdk-clients').CloudRouterBackendSdkClient> | null = null;
let paymentBackendClient: LazySdkClient<import('@sdkwork/cloudroutes-pc-commons/sdk-clients').SdkworkPaymentBackendSdkClient> | null = null;

/**
 * Cloud Router backend client (analytics, billing, service nodes), resolved on
 * first use. The dynamic import keeps the client family out of the caller's
 * initial chunk.
 */
export function lazyCloudRouterBackendSdkClient() {
  if (!backendClient) {
    backendClient = createLazyClient(async () => {
      const { getCloudRouterBackendSdkClient } = await import('@sdkwork/cloudroutes-pc-commons/sdk-clients');
      return getCloudRouterBackendSdkClient();
    });
  }
  return backendClient;
}

/** Payment backend client (intents, refunds), resolved on first use. */
export function lazySdkworkPaymentBackendSdkClient() {
  if (!paymentBackendClient) {
    paymentBackendClient = createLazyClient(async () => {
      const { getSdkworkPaymentBackendSdkClient } = await import('@sdkwork/cloudroutes-pc-commons/sdk-clients');
      return getSdkworkPaymentBackendSdkClient();
    });
  }
  return paymentBackendClient;
}

/** Drops the cached clients so the next call re-resolves (tests, tenant switch). */
export function resetLazySdkClients(): void {
  backendClient = null;
  paymentBackendClient = null;
}
