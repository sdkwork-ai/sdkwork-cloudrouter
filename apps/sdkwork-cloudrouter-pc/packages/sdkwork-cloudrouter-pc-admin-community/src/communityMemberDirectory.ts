import { getSdkworkAppbaseBackendSdkClient } from '@sdkwork/cloudroutes-pc-commons/runtime';
import type {
  SdkworkIamUserPickerPage,
  SdkworkIamUserPickerQuery,
  SdkworkIamUserPickerUser,
} from '@sdkwork/iam-pc-admin-core';

/**
 * IAM 用户目录分页查询，作为圈子成员选择器的候选人数据源。
 *
 * 走管理端 IAM `users.list`（`q` 服务端搜索 + 分页），与 IAM 用户管理页是同一条
 * 管理接口；会话鉴权、租户范围与错误映射都由 commons 的 SDK 客户端负责，这里只
 * 把用户记录映射成用户选择器约定的行模型。
 */
export async function fetchCommunityMemberCandidateUsers(
  query: SdkworkIamUserPickerQuery,
): Promise<SdkworkIamUserPickerPage> {
  const page = await getSdkworkAppbaseBackendSdkClient().iam.users.list({
    page: query.page,
    pageSize: query.pageSize,
    ...(query.q ? { q: query.q } : {}),
  });
  const items = Array.isArray(page.items) ? page.items : [];
  return {
    items: items
      .map(normalizeCandidateUser)
      .filter((user): user is SdkworkIamUserPickerUser => user !== null),
    // The generated backend page info and the picker's contract describe the
    // same offset/cursor shape; the cast only drops the generated module's
    // nominal identity.
    pageInfo: page.pageInfo as SdkworkIamUserPickerPage['pageInfo'],
  };
}

function normalizeCandidateUser(record: Record<string, unknown>): SdkworkIamUserPickerUser | null {
  const id = readField(record, 'id');
  if (!id) {
    return null;
  }
  const username = readField(record, 'username');
  const displayName = readField(record, 'displayName')
    || readField(record, 'name')
    || username
    || id;
  const email = readField(record, 'email');
  const phone = readField(record, 'phone') || readField(record, 'phoneNumber');
  const status = readField(record, 'status');
  return {
    id,
    userId: id,
    displayName,
    ...(username ? { username } : {}),
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(status ? { status } : {}),
  };
}

function readField(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value === 'string') {
    return value.trim();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return '';
}
