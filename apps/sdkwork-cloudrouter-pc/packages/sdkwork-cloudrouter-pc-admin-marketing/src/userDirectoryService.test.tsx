// 用户目录解析契约：展示名优先级与后台用户管理页一致；同一 id 只请求一次；
// 授权失败后停止解析，列表退回显示用户 ID，而不是每行重复失败请求。
// 运行：pnpm --filter @sdkwork/cloudrouter-pc-admin-marketing test

import { beforeEach, describe, expect, it, vi } from 'vitest';

const sdkMocks = vi.hoisted(() => ({
  retrieveUser: vi.fn(),
}));

vi.mock('@sdkwork/cloudroutes-pc-commons/runtime', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@sdkwork/cloudroutes-pc-commons/runtime')>();
  return {
    ...actual,
    getSdkworkAppbaseBackendSdkClient: () => ({
      iam: { users: { retrieve: sdkMocks.retrieveUser } },
    }),
  };
});

/** 每次测试重新加载模块，避免缓存与熔断状态跨用例泄漏。 */
async function loadService() {
  vi.resetModules();
  return import('./userDirectoryService');
}

// 该文件每次用例都重新加载模块，首次 import 需要编译整条 commons 依赖链；
// 提高超时，避免把编译耗时误判成解析逻辑失败（与断言本身无关）。
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

beforeEach(() => {
  sdkMocks.retrieveUser.mockReset();
});

describe('readUserDisplayName', () => {
  it('prefers displayName, then nickname/name/username/email', async () => {
    const { readUserDisplayName } = await loadService();

    expect(readUserDisplayName({ displayName: ' Alice ', username: 'alice' })).toBe('Alice');
    expect(readUserDisplayName({ nickname: 'Ally' })).toBe('Ally');
    expect(readUserDisplayName({ name: 'Alice Name' })).toBe('Alice Name');
    expect(readUserDisplayName({ username: 'alice' })).toBe('alice');
    expect(readUserDisplayName({ email: 'alice@example.com' })).toBe('alice@example.com');
    expect(readUserDisplayName({ displayName: '   ' })).toBe('');
    expect(readUserDisplayName(null)).toBe('');
  });
});

describe('backendUserDisplayName', () => {
  it('resolves the name once and serves later calls from the cache', async () => {
    sdkMocks.retrieveUser.mockResolvedValue({ displayName: 'Alice Doe', username: 'alice' });
    const service = await loadService();

    await expect(service.backendUserDisplayName('u1')).resolves.toBe('Alice Doe');
    await expect(service.backendUserDisplayName('u1')).resolves.toBe('Alice Doe');
    expect(sdkMocks.retrieveUser).toHaveBeenCalledTimes(1);
    expect(service.readCachedUserDisplayName('u1')).toBe('Alice Doe');
  });

  it('shares one lookup between concurrent callers', async () => {
    sdkMocks.retrieveUser.mockResolvedValue({ displayName: 'Alice Doe' });
    const service = await loadService();

    const [first, second] = await Promise.all([
      service.backendUserDisplayName('u1'),
      service.backendUserDisplayName('u1'),
    ]);
    expect(first).toBe('Alice Doe');
    expect(second).toBe('Alice Doe');
    expect(sdkMocks.retrieveUser).toHaveBeenCalledTimes(1);
  });

  it('falls back to null and stops querying after an authorization failure', async () => {
    sdkMocks.retrieveUser.mockRejectedValue({ problem: { status: 403 } });
    const service = await loadService();

    await expect(service.backendUserDisplayName('u1')).resolves.toBeNull();
    await expect(service.backendUserDisplayName('u2')).resolves.toBeNull();
    expect(sdkMocks.retrieveUser).toHaveBeenCalledTimes(1);
  });

  it('does not query the directory for an empty id', async () => {
    const service = await loadService();

    await expect(service.backendUserDisplayName('   ')).resolves.toBeNull();
    expect(sdkMocks.retrieveUser).not.toHaveBeenCalled();
  });
});
