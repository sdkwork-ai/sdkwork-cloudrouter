/**
 * Minimal core surface for the H5 application shell.
 *
 * Keeps the root bootstrap off the broad `./sdk` barrel, which also exports the
 * commerce/community/IM domain services. The shell only needs the runtime env,
 * the generated Cloud Router app SDK client, the console ports over that client,
 * and the shared session store.
 */
export {
  loadRuntimeEnv,
  resolveCloudRouterAppApiBaseUrl,
  resolveRuntimeEnv,
} from '../sdk/runtimeEnv.js';
export {
  createCloudRouterH5AppSdkClient,
  getCloudRouterH5AppSdkClient,
  initCloudRouterH5AppSdkClient,
} from '../sdk/sdkClients.js';
export { createCloudRouterH5ConsolePorts } from '../sdk/consolePorts.js';
export {
  getCloudRouterTokenManager,
  readCloudRouterSession,
} from '../session/index.js';
