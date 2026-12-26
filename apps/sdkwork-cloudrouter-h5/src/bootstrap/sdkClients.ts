import {
  createCloudRouterH5ConsolePorts,
  initCloudRouterH5AppSdkClient,
  resolveCloudRouterAppApiBaseUrl,
} from '@sdkwork/cloudrouter-h5-core/console';
import type { CloudRouterConsolePorts } from '@sdkwork/cloudrouter-sdk-ports';

export interface CloudRouterH5SdkBootstrap {
  readonly appApiBaseUrl: string;
  readonly consolePorts: CloudRouterConsolePorts;
}

/**
 * Constructs the generated Cloud Router app SDK client and the shared console
 * ports once per page load. `APP_SDK_INTEGRATION_SPEC.md` §4 requires the
 * inventory to be built before feature services are constructed.
 *
 * Feature runtimes that are only reachable from a lazy route (order cashier,
 * membership, playground, messages, community) are initialized by that route's
 * lazy loader through the `ensure*` helpers below instead of running on the
 * first paint.
 *
 * BROWSER_RUNTIME_ENV_SPEC.md §4: `loadRuntimeEnv()` (bootstrap/runtime.ts) has
 * already published the `/runtime-env.json` document to
 * `globalThis.SDKWORK_RUNTIME_ENV`; the SDK base is resolved from that loaded
 * document. Re-publishing `resolveRuntimeEnv()` here would overwrite a cloud
 * document with the standalone build-time defaults.
 */
export function bootstrapH5SdkClients(): CloudRouterH5SdkBootstrap {
  const appApiBaseUrl = resolveCloudRouterAppApiBaseUrl();
  initCloudRouterH5AppSdkClient();
  return { appApiBaseUrl, consolePorts: createCloudRouterH5ConsolePorts() };
}

let orderRuntimePromise: Promise<void> | null = null;
let messagesRuntimePromise: Promise<void> | null = null;
let playgroundRuntimePromise: Promise<void> | null = null;
let membershipRuntimePromise: Promise<void> | null = null;

/** Binds the order SDK client + order-mobile runtime when an order route loads. */
export function ensureCloudRouterH5OrderRuntime(): Promise<void> {
  orderRuntimePromise ??= Promise.all([
    import('@sdkwork/cloudrouter-h5-core/cashier'),
    import('@sdkwork/cloudrouter-h5-orders/runtime'),
  ]).then(([coreCashier, orderRuntime]) => {
    const client = coreCashier.initCloudRouterH5OrderAppSdkClient();
    orderRuntime.configureCloudRouterOrderRuntime({ client: client });
  });
  return orderRuntimePromise;
}

/** Binds the IM client lazily when the messages/chat route loads. */
export function ensureCloudRouterH5MessagesRuntime(): Promise<void> {
  messagesRuntimePromise ??= import('@sdkwork/cloudrouter-h5-messages').then(
    ({ configureCloudRouterIm }) => {
      configureCloudRouterIm();
    },
  );
  return messagesRuntimePromise;
}

/** Binds the Agents H5 playground runtime lazily when `/playground` loads. */
export function ensureCloudRouterH5PlaygroundRuntime(): Promise<void> {
  playgroundRuntimePromise ??= import('@sdkwork/cloudrouter-h5-playground').then(
    ({ configureCloudRouterPlayground }) => {
      configureCloudRouterPlayground({ locale: resolveCloudRouterLocale() });
    },
  );
  return playgroundRuntimePromise;
}

/** Binds membership/account/order services lazily when membership/recharge loads. */
export function ensureCloudRouterH5MembershipRuntime(): Promise<void> {
  membershipRuntimePromise ??= Promise.all([
    import('@sdkwork/cloudrouter-h5-core/sdk'),
    import('@sdkwork/cloudrouter-h5-membership/runtime'),
  ]).then(([coreSdk, membership]) => {
    coreSdk.initCloudRouterH5CommerceServices();
    membership.bootstrapCloudRouterH5Membership();
  });
  return membershipRuntimePromise;
}

function resolveCloudRouterLocale(): string {
  if (typeof navigator === 'undefined') {
    return 'zh-CN';
  }
  const language = String(navigator.language || '').toLowerCase();
  return language.startsWith('en') ? 'en-US' : 'zh-CN';
}
