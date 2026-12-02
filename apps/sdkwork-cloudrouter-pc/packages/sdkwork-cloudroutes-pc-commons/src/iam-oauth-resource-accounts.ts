/**
 * OAuth resource-account catalog used by scan-login association pickers.
 *
 * The authoritative WeChat official-account and mini-program records live in the
 * IAM OAuth data plane (`iam_oauth_resource_account`). The CloudRouter auth
 * settings page associates one of those accounts with a QR channel instead of
 * re-entering an AppID/secret pair, so the picker reads the same catalog the
 * OAuth admin pages write through the injected IAM service boundary — never a
 * raw HTTP client.
 */
import { createSdkworkIamService, type SdkworkIamService } from '@sdkwork/iam-service';

import {
  getSdkworkAppbaseAppSdkClient,
  getSdkworkAppbaseBackendSdkClient,
} from './sdk-clients.ts';

/** Resource-account kinds that can power a login QR code. */
export type OauthResourceAccountKind = 'official_account' | 'mini_program';

/** One selectable OAuth-managed WeChat account. */
export interface OauthQrResourceAccount {
  /** `iam_oauth_resource_account.id` as a decimal string. */
  id: string;
  kind: OauthResourceAccountKind;
  displayName: string;
  /** WeChat AppID bound to the account. */
  appId: string;
  /** WeChat original id (`gh_...`); official accounts only. */
  originalId?: string;
  enabled: boolean;
  /** Provider verification state (`verified`, `unverified`, ...). */
  verificationStatus?: string;
  /** Callback/webhook registration state. */
  webhookVerifyStatus?: string;
}

/** The OAuth account catalog grouped by the QR channel it can serve. */
export interface OauthQrResourceAccountCatalog {
  officialAccounts: OauthQrResourceAccount[];
  miniPrograms: OauthQrResourceAccount[];
}

const CATALOG_PAGE_SIZE = 200;
/** Hard bound on the page walk so a broken cursor cannot spin forever. */
const CATALOG_MAX_PAGES = 5;

let oauthResourceAccountService: SdkworkIamService | null = null;

function getOauthResourceAccountService(): SdkworkIamService {
  if (!oauthResourceAccountService) {
    oauthResourceAccountService = createSdkworkIamService({
      appbaseAppClient: getSdkworkAppbaseAppSdkClient() as Parameters<typeof createSdkworkIamService>[0]['appbaseAppClient'],
      appbaseBackendClient: getSdkworkAppbaseBackendSdkClient() as Parameters<typeof createSdkworkIamService>[0]['appbaseBackendClient'],
    });
  }
  return oauthResourceAccountService;
}

/** Test helper: drop the memoized IAM service after a session reset. */
export function resetOauthResourceAccountService(): void {
  oauthResourceAccountService = null;
}

/**
 * Loads every OAuth resource account and groups it by QR channel.
 *
 * A deployment with no official account or mini program yields empty groups;
 * the caller renders an "associate an account first" empty state instead of
 * treating the missing catalog as an error.
 */
export async function loadOauthQrResourceAccountCatalog(): Promise<OauthQrResourceAccountCatalog> {
  const service = getOauthResourceAccountService();
  const accounts: OauthQrResourceAccount[] = [];
  for (let page = 1; page <= CATALOG_MAX_PAGES; page += 1) {
    const payload = await service.iam.oauth.resourceAccounts.list({
      page,
      page_size: CATALOG_PAGE_SIZE,
    });
    accounts.push(...readCatalogItems(payload));
    if (!readHasMore(payload)) {
      break;
    }
  }

  return {
    officialAccounts: sortAccounts(accounts.filter((account) => account.kind === 'official_account')),
    miniPrograms: sortAccounts(accounts.filter((account) => account.kind === 'mini_program')),
  };
}

function readCatalogItems(payload: unknown): OauthQrResourceAccount[] {
  return readItems(payload)
    .map((item) => mapResourceAccount(item))
    .filter((item): item is OauthQrResourceAccount => item !== undefined);
}

function mapResourceAccount(value: unknown): OauthQrResourceAccount | undefined {
  const record = asRecord(value);
  const kind = resourceAccountKind(record.resourceAccountKind ?? record.resource_account_kind);
  if (!kind) {
    return undefined;
  }
  const id = readText(record.id ?? record.resourceAccountId ?? record.resource_account_id);
  if (!id) {
    return undefined;
  }
  const appId = readText(
    record.appId
      ?? record.providerAccountId
      ?? record.provider_account_id,
  ) ?? '';
  const originalId = readText(
    record.providerAccountOriginalId ?? record.provider_account_original_id,
  );
  const verificationStatus = readText(
    record.verificationStatus ?? record.verification_status,
  );
  const webhookVerifyStatus = readText(
    record.webhookVerifyStatus ?? record.webhook_verify_status,
  );
  return {
    id,
    kind,
    displayName: readText(record.displayName ?? record.display_name) ?? appId ?? id,
    appId,
    ...(originalId === undefined ? {} : { originalId }),
    enabled: readBoolean(record.enabled) ?? false,
    ...(verificationStatus === undefined ? {} : { verificationStatus }),
    ...(webhookVerifyStatus === undefined ? {} : { webhookVerifyStatus }),
  };
}

/**
 * Enabled accounts first, then by display name, then by id.
 *
 * Disabled accounts stay in the list: the page marks them and refuses to
 * associate them, so an operator sees why a previously linked account stopped
 * serving instead of watching it disappear.
 */
function sortAccounts(accounts: OauthQrResourceAccount[]): OauthQrResourceAccount[] {
  return [...accounts].sort((left, right) => Number(right.enabled) - Number(left.enabled)
    || left.displayName.localeCompare(right.displayName)
    || left.id.localeCompare(right.id));
}

function resourceAccountKind(value: unknown): OauthResourceAccountKind | undefined {
  const normalized = readText(value);
  if (normalized === 'official_account' || normalized === 'official-account') {
    return 'official_account';
  }
  if (normalized === 'mini_program' || normalized === 'mini-program') {
    return 'mini_program';
  }
  return undefined;
}

function readItems(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter(isRecord);
  }
  const record = asRecord(payload);
  if (Array.isArray(record.items)) {
    return record.items.filter(isRecord);
  }
  const data = asRecord(record.data);
  return Array.isArray(data.items) ? data.items.filter(isRecord) : [];
}

function readHasMore(payload: unknown): boolean {
  const record = asRecord(payload);
  const data = asRecord(record.data);
  const pageInfo = asRecord(record.pageInfo ?? data.pageInfo);
  return readBoolean(pageInfo.hasMore ?? pageInfo.has_more) ?? false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function readText(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function readBoolean(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') {
    return value;
  }
  if (value === 1 || value === '1' || value === 'true') {
    return true;
  }
  if (value === 0 || value === '0' || value === 'false') {
    return false;
  }
  return undefined;
}
