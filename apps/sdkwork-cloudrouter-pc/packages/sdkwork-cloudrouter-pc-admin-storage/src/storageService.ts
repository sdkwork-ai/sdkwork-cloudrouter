import {
  getCloudRouterBackendSdkClient,
  getSdkworkDriveAdminStorageSdkClient,
  getSdkworkDriveBackendSdkClient,
} from '@sdkwork/cloudroutes-pc-commons/sdk-clients';
import { createClientOperationToken } from '@sdkwork/cloudroutes-pc-commons/runtime';
import { loadStoredAppSessionToken } from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  createStorageProviderAdminService,
  type StorageProviderAdminService,
} from 'sdkwork-drive-pc-admin-storage-providers';
import type { StorageProviderView } from 'sdkwork-drive-pc-admin-storage-providers';
import type { SessionSnapshot } from 'sdkwork-drive-pc-core';

type BackendStorageService = ReturnType<typeof getCloudRouterBackendSdkClient>['storage'];

/** 存储治理记录类型（保留 cloudrouter 治理 API 契约）。 */
export type StorageDefaultBucketUpdateInput = Parameters<BackendStorageService['defaultBuckets']['update']>[1];
export type StorageQuotaCreateInput = Parameters<BackendStorageService['oss']['quotas']['create']>[0];
export type StorageReconciliationCreateInput = NonNullable<Parameters<BackendStorageService['oss']['storageReconciliationRuns']['create']>[1]>;
export type StorageGarbageCollectionCreateInput = NonNullable<Parameters<BackendStorageService['gcJobs']['create']>[1]>;

/**
 * Drive admin session projection.
 *
 * Drive's admin pages expect the drive-owned `SessionSnapshot` shape; the
 * Cloud Router portal stores the same tenant/user ids in its own session, so
 * the projection is the single bridge between the two contracts. Both the
 * storage-provider editor and the space/file pages use it.
 */
function getDriveAdminSessionSnapshot(): SessionSnapshot {
  const context = loadStoredAppSessionToken()?.context;
  return {
    context: {
      tenantId: context?.tenantId,
      // cloudrouter 会话无 actorId 概念：操作者即当前用户。
      actorId: context?.userId,
    },
  } as SessionSnapshot;
}

/**
 * 存储提供者/桶管理走 drive 存储管理面（sdkwork-drive 属主）：
 * 页面数据与对象浏览全部来自 drive 的 provider 体系（单桶 per provider），
 * cloudrouter 不再维护平行 provider/bucket 数据。
 */
let storageProviderAdminService: StorageProviderAdminService | null = null;

export function getStorageProviderAdminService(): StorageProviderAdminService {
  if (!storageProviderAdminService) {
    storageProviderAdminService = createStorageProviderAdminService({
      adminStorageSdkClient: getSdkworkDriveAdminStorageSdkClient(),
      // drive service 的写操作需要租户与操作者上下文；cloudrouter 从本地会话投影。
      getSession: getDriveAdminSessionSnapshot,
    });
  }
  return storageProviderAdminService;
}

/**
 * Drive admin workspace client: owner of space and file governance.
 *
 * The storage center renders drive's own admin pages, so the transport must be
 * drive's `DriveBackendSdkClient` port rather than a Cloud Router re-implementation.
 */
export function getDriveAdminBackendSdkClient() {
  return getSdkworkDriveBackendSdkClient();
}

/** Session getter passed to drive's admin pages. */
export function getDriveAdminSession() {
  return getDriveAdminSessionSnapshot;
}

/**
 * Drive admin-storage transport for the pages this console mounts directly
 * (overview, provider kinds, buckets, bindings).
 *
 * Those pages are drive-owned components; giving them the same generated
 * admin-storage client the provider facade uses keeps one transport and one
 * envelope decoder in the storage center instead of a Cloud Router copy.
 */
export function getDriveAdminStorageSdkClient() {
  return getSdkworkDriveAdminStorageSdkClient();
}

export type StorageProviderRecord = StorageProviderView;

/**
 * 服务商更新（drive 契约：未提供的字段保持不变）。
 *
 * 字段清单显式声明，与共享服务签名由下方编译期双向断言锁定：共享服务
 * 增删或改型字段时 tsc 立即报错。这样既保留"同一份契约只在一处声明"的
 * 防漂移目标（历史上手抄子集漏掉过 `providerAccountId`），又让字段契约
 * 审计可以静态解析出完整字段清单。
 */
export interface StorageProviderUpdateInput {
  name?: string;
  endpointUrl?: string;
  region?: string;
  bucket?: string;
  pathStyle?: boolean;
  credentialRef?: string;
  providerAccountId?: string;
  serverSideEncryptionMode?: string;
  defaultStorageClass?: string;
  status?: string;
  strictTls?: boolean;
}

/** 编译期防漂移断言：本接口必须与共享服务签名双向可赋值。 */
export type StorageProviderUpdateInputMatchesService = [
  StorageProviderUpdateInput,
] extends [Parameters<StorageProviderAdminService['updateProvider']>[1]]
  ? [Parameters<StorageProviderAdminService['updateProvider']>[1]] extends [
        StorageProviderUpdateInput,
      ]
    ? true
    : never
  : never;

/** 账号中心：可复用服务商账号的查询入参。 */
export type StorageProviderAccountsListInput = Parameters<StorageProviderAdminService['listProviderAccounts']>[0];
/** 账号中心：一页账号 + 服务端续读游标。 */
export type StorageProviderAccountsPage = Awaited<ReturnType<StorageProviderAdminService['listProviderAccountsPage']>>;
/** 账号中心：登记一个可复用账号（含访问密钥对）的入参。 */
export type StorageProviderAccountCreateInput = Parameters<StorageProviderAdminService['createProviderAccount']>[0];
/** 账号中心：账号视图。 */
export type StorageProviderAccountRecord = StorageProviderAccountsPage['items'][number];

/**
 * 全部服务商配置（跨游标页）。
 *
 * 表格没有分页控件，只取第一页会把 25 个内置配置里的尾部藏起来——按 id 排序时
 * 恰好是 `tencent_cos`（默认绑定的那一个）及其相邻几个，界面上看起来就像
 * 「腾讯云 COS 没有初始化」。这里走 drive 共享服务的分页遍历，拿到完整集合。
 */
export async function backendStorageProvidersList() {
  return getStorageProviderAdminService().listAllProviders();
}

/**
 * 一键补齐内置服务商配置（含腾讯云 COS）与租户默认绑定。
 *
 * 幂等：已存在的行一概不动，只补缺失的。部署种子没跑到（或运维换过租户）时，
 * 这是控制台内可用的修复入口。
 */
export async function backendStorageInitializeProviderDefaults() {
  return getStorageProviderAdminService().initializeProviderAccountDefaults();
}

export async function backendStorageProviderCreate(body: StorageProviderCreateInput) {
  return getStorageProviderAdminService().createProvider(body);
}

export async function backendStorageProviderUpdate(providerId: string, body: StorageProviderUpdateInput) {
  return getStorageProviderAdminService().updateProvider(providerId, body);
}

export async function backendStorageProviderDelete(providerId: string) {
  return getStorageProviderAdminService().deleteProvider(providerId);
}

export async function backendStorageProviderHealthCheck(providerId: string) {
  return getStorageProviderAdminService().testProvider(providerId);
}

/** 凭证轮换：只替换 credentialRef，其余字段由 drive 契约保持不变。 */
export async function backendStorageProviderRotateCredential(providerId: string, credentialRef: string) {
  return getStorageProviderAdminService().rotateCredential(providerId, credentialRef);
}

/**
 * 账号中心：列出可复用的服务商账号，供存储服务商绑定。
 *
 * 这是「一个账号应用到各业务」的入口：同一个阿里云账号既可以是存储服务商的
 * 凭证来源，也可以是其它云能力资源的凭证来源，账号只在账号中心维护一份。
 */
export async function backendStorageProviderAccountsList(input?: StorageProviderAccountsListInput) {
  return getStorageProviderAdminService().listProviderAccounts(input);
}

/**
 * 账号中心：读取**一页**可复用账号，并带回服务端续读游标。
 *
 * 共享编辑器（drive 属主）用它填充「更换账号」弹窗：账号列表是分页接口，
 * 只取一页会把排在窗口之外的账号（包括运维刚刚新建的那个）当作不存在。
 */
export async function backendStorageProviderAccountsPage(input?: StorageProviderAccountsListInput) {
  return getStorageProviderAdminService().listProviderAccountsPage(input);
}

/** 账号中心：直接登记一个可复用账号 + 访问密钥对，省去先去账号中心建号的往返。 */
export async function backendStorageProviderAccountCreate(input: StorageProviderAccountCreateInput) {
  return getStorageProviderAdminService().createProviderAccount(input);
}

export type StorageProviderCreateInput = Parameters<StorageProviderAdminService['createProvider']>[0];

/* ---------------- 存储治理（保留 cloudrouter 后端） ---------------- */

/**
 * Upper bound on the number of governance pages a console read follows.
 *
 * The backend caps `page_size` at 200 and returns an opaque `nextCursor`; the
 * console tables have no pagination footer, so reading only the first page made
 * every row past the window permanently invisible (and client-side search then
 * reported "not found" for data that exists). Following the cursor to a bound
 * keeps one request per page while guaranteeing termination against a server
 * that repeats a cursor.
 */
const STORAGE_GOVERNANCE_LIST_MAX_PAGES = 50;

type StorageGovernancePage<T> = {
  items: readonly T[];
  pageInfo?: { nextCursor?: string | null; hasMore?: boolean } | null;
};

/**
 * Read every page of a governance list and flatten it into one collection.
 * Throws when the page bound is exhausted with more pages remaining —
 * silently returning a partial governance list would hide rows (and make
 * client-side search report them missing).
 */
async function collectStorageGovernancePages<T>(
  load: (cursor?: string) => Promise<StorageGovernancePage<T>>,
): Promise<{ items: T[] }> {
  const items: T[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;
  for (let page = 0; page < STORAGE_GOVERNANCE_LIST_MAX_PAGES; page += 1) {
    const response = await load(cursor);
    items.push(...response.items);
    const nextCursor = response.pageInfo?.nextCursor;
    if (!nextCursor || seenCursors.has(nextCursor)) {
      return { items };
    }
    seenCursors.add(nextCursor);
    cursor = nextCursor;
    if (page === STORAGE_GOVERNANCE_LIST_MAX_PAGES - 1) {
      throw new Error(
        `governance list exceeds the ${STORAGE_GOVERNANCE_LIST_MAX_PAGES}-page walk bound; paginate server-side instead`,
      );
    }
  }
  return { items };
}

export async function backendStorageDefaultBucketsList(pageSize = 200) {
  return collectStorageGovernancePages((cursor) =>
    getCloudRouterBackendSdkClient().storage.defaultBuckets.list({ pageSize, cursor }),
  );
}

export async function backendStorageDefaultBucketUpdate(
  logicalScope: string,
  body: StorageDefaultBucketUpdateInput,
) {
  return getCloudRouterBackendSdkClient().storage.defaultBuckets.update(logicalScope, body);
}

export async function backendStorageQuotasList(pageSize = 200) {
  return collectStorageGovernancePages((cursor) =>
    getCloudRouterBackendSdkClient().storage.oss.quotas.list({ pageSize, cursor }),
  );
}

export async function backendStorageQuotaCreate(body: StorageQuotaCreateInput) {
  return getCloudRouterBackendSdkClient().storage.oss.quotas.create(body, {
    idempotencyKey: createClientOperationToken('storage-quota'),
  });
}

export async function backendStorageUsageList(pageSize = 200) {
  return collectStorageGovernancePages((cursor) =>
    getCloudRouterBackendSdkClient().storage.oss.usage.list({ pageSize, cursor }),
  );
}

export async function backendStorageReconciliationRunsList(pageSize = 200) {
  return collectStorageGovernancePages((cursor) =>
    getCloudRouterBackendSdkClient().storage.oss.storageReconciliationRuns.list({ pageSize, cursor }),
  );
}

export async function backendStorageReconciliationRunCreate(body: StorageReconciliationCreateInput) {
  return getCloudRouterBackendSdkClient().storage.oss.storageReconciliationRuns.create(
    { idempotencyKey: createClientOperationToken('storage-reconciliation') },
    body,
  );
}

export async function backendStorageGarbageCollectionJobsList(pageSize = 200) {
  return collectStorageGovernancePages((cursor) =>
    getCloudRouterBackendSdkClient().storage.gcJobs.list({ pageSize, cursor }),
  );
}

export async function backendStorageGarbageCollectionJobCreate(body: StorageGarbageCollectionCreateInput) {
  return getCloudRouterBackendSdkClient().storage.gcJobs.create(
    { idempotencyKey: createClientOperationToken('storage-garbage-collection') },
    body,
  );
}
