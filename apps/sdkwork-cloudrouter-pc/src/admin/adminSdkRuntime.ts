/**
 * Admin SDK host wiring, loaded on demand by the admin route shell.
 *
 * Each wiring module imports a shared domain service / generated backend SDK;
 * importing them from `main.tsx` pushed every admin SDK client into the public
 * home entry chunk. Admin routes wait for this promise before rendering, and
 * the portal never touches these clients until an operator opens `/admin`.
 */
let configured = false;
let pending: Promise<void> | null = null;

async function configureAdminSdkRuntime(): Promise<void> {
  const [
    logWiring,
    accountWiring,
    orderWiring,
    partnerWiring,
    messagingWiring,
    hardwareWiring,
  ] = await Promise.all([
    import('./logSdkHostWiring.ts'),
    import('./accountSdkHostWiring.ts'),
    import('./orderSdkHostWiring.ts'),
    import('./partnerSdkHostWiring.ts'),
    import('./messagingSdkHostWiring.ts'),
    import('./hardwareSdkHostWiring.ts'),
    import('@sdkwork/cloudroutes-pc-commons/base-data-pc-react-config'),
  ]);
  logWiring.configureCloudRouterLogBackendSdkClient();
  accountWiring.configureCloudRouterAccountBackendSdkClient();
  orderWiring.configureCloudRouterOrderBackendSdkClient();
  partnerWiring.configureCloudRouterPartnerBackendSdkClient();
  messagingWiring.configureCloudRouterMessagingBackendSdkClient();
  hardwareWiring.configureCloudRouterHardwareBackendSdkClient();
}

export function ensureCloudRouterAdminSdkRuntime(): Promise<void> {
  if (configured) {
    return Promise.resolve();
  }
  pending ??= configureAdminSdkRuntime().then(() => {
    configured = true;
  }).finally(() => {
    pending = null;
  });
  return pending;
}
