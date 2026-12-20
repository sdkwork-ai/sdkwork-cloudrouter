import { beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({
  getCloudRouterBackendSdkClient: vi.fn(),
  getModelsBackendSdkClient: vi.fn(),
}));

vi.mock('@sdkwork/cloudrouter-pc-admin-core/sdk', () => sdk);

import { initializeUpstreamAccountGroupVendorModels } from './upstreamService';

describe('upstream account group vendor model initialization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('initializes only the selected vendor through the sdkwork-models backend SDK', async () => {
    const sync = vi.fn().mockResolvedValue({
      synced: true,
      vendorCodes: ['deepseek'],
      models: [{ model: 'deepseek-chat' }],
    });
    sdk.getModelsBackendSdkClient.mockReturnValue({
      ai: { models: { sync } },
    });

    const result = await initializeUpstreamAccountGroupVendorModels(' deepseek ');

    expect(sdk.getModelsBackendSdkClient).toHaveBeenCalledTimes(1);
    expect(sync).toHaveBeenCalledTimes(1);
    expect(sync).toHaveBeenCalledWith({
      source: 'sdkwork_models',
      mode: 'vendor_refresh',
      vendorCodes: ['deepseek'],
      force: true,
    });
    expect(sdk.getCloudRouterBackendSdkClient).not.toHaveBeenCalled();
    expect(result).toEqual({
      synced: true,
      vendorCodes: ['deepseek'],
      models: [{ model: 'deepseek-chat' }],
    });
  });
});
