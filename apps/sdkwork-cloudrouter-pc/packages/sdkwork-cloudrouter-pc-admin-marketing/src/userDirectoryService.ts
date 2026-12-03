import { getSdkworkAppbaseBackendSdkClient } from '@sdkwork/cloudroutes-pc-commons/runtime';
import { readMarketingProblemStatus } from './marketingService';

/**
 * 用户目录名称解析（`ownerUserId` → 用户展示名）。
 *
 * 钱包券契约只带 `ownerUserId`，没有用户名称字段；名称来自 IAM 用户目录，
 * 与后台用户管理页是同一条管理接口（`iam.users.retrieve`，会话鉴权由 commons
 * 的 SDK 边界统一注入），因此这里不新增请求头、不拼 URL，也不复制用户 DTO。
 *
 * 解析是尽力而为的：
 * - 命中过的用户 id 按名称缓存，翻页与刷新不重复请求；
 * - 并发上限 4，避免一页 100 行同时打满用户目录；
 * - 缺少 IAM 读取权限（401/403）时整个会话停止解析，列表退回只显示用户 ID，
 *   而不是每行都发一次注定失败的请求，也不把目录故障渲染成页面错误。
 */

/** IAM 用户记录里可能承载展示名的字段，优先级与后台用户管理页一致。 */
const USER_DISPLAY_NAME_KEYS = ['displayName', 'nickname', 'name', 'username', 'email'] as const;

/** 在途用户目录查询的并发上限。 */
const MAX_CONCURRENT_USER_LOOKUPS = 4;

const resolvedUserNames = new Map<string, string>();
const pendingUserLookups = new Map<string, Promise<string | null>>();
let activeUserLookups = 0;
const userLookupWaiters: Array<() => void> = [];
let userDirectoryUnavailable = false;

/** 纯函数：从 IAM 用户记录中读出展示名；没有可用名称时返回空串。 */
export function readUserDisplayName(record: unknown): string {
  if (!record || typeof record !== 'object') {
    return '';
  }
  const source = record as Record<string, unknown>;
  for (const key of USER_DISPLAY_NAME_KEYS) {
    const value = source[key];
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return '';
}

/** 已经解析到的展示名；尚未解析（或解析失败）返回 `null`。 */
export function readCachedUserDisplayName(userId: string): string | null {
  const normalized = userId.trim();
  return normalized ? resolvedUserNames.get(normalized) ?? null : null;
}

async function runWithLookupSlot<T>(task: () => Promise<T>): Promise<T> {
  if (activeUserLookups >= MAX_CONCURRENT_USER_LOOKUPS) {
    await new Promise<void>((resolve) => {
      userLookupWaiters.push(resolve);
    });
  }
  activeUserLookups += 1;
  try {
    return await task();
  } finally {
    activeUserLookups -= 1;
    userLookupWaiters.shift()?.();
  }
}

/**
 * 解析一个用户的展示名；解析失败返回 `null`，调用方回退展示用户 ID。
 * 同一个用户 id 的并发调用共享同一次请求。
 */
export function backendUserDisplayName(userId: string): Promise<string | null> {
  const normalized = userId.trim();
  if (!normalized || userDirectoryUnavailable) {
    return Promise.resolve(null);
  }
  const cached = resolvedUserNames.get(normalized);
  if (cached !== undefined) {
    return Promise.resolve(cached);
  }
  const pending = pendingUserLookups.get(normalized);
  if (pending) {
    return pending;
  }
  const lookup = runWithLookupSlot(async () => {
    try {
      const record = await getSdkworkAppbaseBackendSdkClient().iam.users.retrieve(normalized);
      const displayName = readUserDisplayName(record);
      if (displayName) {
        resolvedUserNames.set(normalized, displayName);
        return displayName;
      }
      return null;
    } catch (error) {
      const status = readMarketingProblemStatus(error);
      if (status === 401 || status === 403) {
        // 运营没有用户目录读取权限：停止解析，列表退回显示用户 ID。
        userDirectoryUnavailable = true;
      }
      return null;
    }
  }).finally(() => {
    pendingUserLookups.delete(normalized);
  });
  pendingUserLookups.set(normalized, lookup);
  return lookup;
}
