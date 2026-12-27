import {
  getSdkworkAppbaseAppSdkClient,
  getSdkworkDeploymentsAppSdkClient,
  resolveStoredPortalTenantId,
} from "@sdkwork/cloudroutes-pc-commons/runtime";

import type {
  ApplicationAccessToken,
  ApplicationCatalogContext,
  ApplicationCatalogPage,
  ApplicationCatalogPageInfo,
  ApplicationCatalogQuery,
  ApplicationRecord,
  DeployAppKind,
  DeployAppListQuery,
  DeployOrganizationOption,
} from "../types/application-catalog";
import { getApplicationCatalogIamService } from "./iam-service";
import { getAppStoreListingService } from "./appstore-listings";
import {
  DEFAULT_DEPLOY_APP_LIST_FILTER,
  normalizeDeployOwnershipScope,
  toDeployAppListQuery,
} from "./deploy-application-filter";

/**
 * Application source loaders.
 *
 * - IAM: tenant application instances from the IAM backend API (tenant-level,
 *   optionally narrowed to one organization).
 * - Deploy: the deploy app inventory the current tenant session may reach,
 *   narrowed to the organization when the page targets one.
 * - App Store: the tenant's store catalog (`listings.admin.list`), i.e. the
 *   listings the operator governs. It is deliberately not the caller's own
 *   installed library: a store operator manages the catalog, not their installs.
 */

const CATALOG_PAGE_SIZE = 200;
/** Default rows per App Store catalogue page (the interactive table's first page). */
export const APP_STORE_PAGE_SIZE = 20;
/** Page sizes the App Store catalogue footer offers. */
export const APP_STORE_PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

export async function loadIamApplications(
  context: ApplicationCatalogContext,
): Promise<readonly ApplicationRecord[]> {
  const service = getApplicationCatalogIamService();
  const payload = await service.iam.installations.list(context.tenantId, {
    page: 1,
    page_size: CATALOG_PAGE_SIZE,
  });
  return extractItems(payload)
    .map((item) => mapIamApplication(item))
    .filter((item): item is ApplicationRecord => item !== undefined)
    .filter((item) => matchesOrganization(item, context.organizationId));
}

/**
 * One page of the Deploy app inventory.
 *
 * The list is an offset-paginated admin table (`PAGINATION_SPEC.md` §3), so the
 * backend — not the browser — owns the filter, the search, the window, and the
 * total. Nothing here slices an array: the answer is one page plus the metadata
 * the footer renders.
 */
export async function loadDeployApplicationPage(
  context: ApplicationCatalogContext,
  query?: ApplicationCatalogQuery,
): Promise<ApplicationCatalogPage> {
  const client = getSdkworkDeploymentsAppSdkClient();
  const page = query?.page ?? 1;
  const pageSize = query?.pageSize ?? CATALOG_PAGE_SIZE;
  const keyword = query?.keyword?.trim();
  const response = await client.app.list({
    page,
    pageSize,
    ...(keyword ? { keyword } : {}),
    ...toDeployAppPageQuery(query?.deploy ?? DEFAULT_DEPLOY_APP_LIST_FILTER, context),
  });
  const items = (response.items ?? [])
    .map((item) => mapDeployApplication(item))
    .filter((item): item is ApplicationRecord => item !== undefined)
    .filter((item) => matchesOrganization(item, context.organizationId));
  return {
    items,
    pageInfo: toApplicationCatalogPageInfo(response.pageInfo, { itemCount: items.length, page, pageSize }),
  };
}

/**
 * The Deploy inventory as one flat array.
 *
 * Only for callers that summarize the reachable apps (the App Center overview
 * metric) instead of paging them; an interactive table must use
 * {@link loadDeployApplicationPage} so the browser never paginates locally.
 */
export async function loadDeployApplications(
  context: ApplicationCatalogContext,
  query?: ApplicationCatalogQuery,
): Promise<readonly ApplicationRecord[]> {
  return (await loadDeployApplicationPage(context, query)).items;
}

/**
 * Correct the endpoint kind of one draft deploy application.
 *
 * `apps.update` accepts `appKind` only as a guarded correction: the deploy API
 * refuses it once the application has platform targets or releases, rejects the
 * legacy `SPA_WEB` value, and re-provisions the IAM installation so its
 * `applicationType` follows the new endpoint. The backend stays the authority;
 * the page only offers the action for a draft row.
 *
 * @param appId - deploy application uuid (`AppResponse.id`)
 * @param kind - the canonical endpoint kind to store
 */
export async function correctDeployApplicationKind(
  appId: string,
  kind: DeployAppKind,
): Promise<void> {
  const client = getSdkworkDeploymentsAppSdkClient();
  await client.app.update(appId, { appKind: kind });
}

/** `true` when the deploy API refused the kind correction as a conflict. */
export function isApplicationKindCorrectionConflict(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const record = error as Record<string, unknown>;
  return Number(record.status ?? record.statusCode) === 409;
}

/**
 * Deploy list query for one page window.
 *
 * An organization drill-down narrows on the server: `owner_organization_id`
 * is a conjunctive facet, so the window, the total, and the owner gate all
 * agree. Filtering the returned page locally instead would make the count and
 * the page boundary describe a different set than the rows on screen.
 */
function toDeployAppPageQuery(
  filter: Parameters<typeof toDeployAppListQuery>[0],
  context: ApplicationCatalogContext,
): DeployAppListQuery {
  const query = toDeployAppListQuery(filter);
  if (!context.organizationId) {
    return query;
  }
  return {
    ...query,
    ownerOrganizationId: context.organizationId,
    ownershipScope: "ORGANIZATION",
  };
}

/**
 * Normalize the generated SDK's `pageInfo` into the loader's page vocabulary.
 *
 * `totalItems` arrives as a decimal int64 string and is the only trustworthy
 * total; `hasMore` wins over arithmetic when the backend reports it. When the
 * backend publishes neither, the window itself is the fallback signal.
 */
function toApplicationCatalogPageInfo(
  value: unknown,
  fallback: { itemCount: number; page: number; pageSize: number },
): ApplicationCatalogPageInfo {
  const record = asRecord(value);
  const reportedPage = parseCount(record.page);
  const reportedPageSize = parseCount(record.pageSize);
  const totalItems = parseCount(record.totalItems);
  const page = reportedPage ?? fallback.page;
  const pageSize = reportedPageSize ?? fallback.pageSize;
  const hasMore = typeof record.hasMore === "boolean"
    ? record.hasMore
    : totalItems !== undefined
      ? page * pageSize < totalItems
      : fallback.itemCount >= pageSize;
  return {
    page,
    pageSize,
    hasMore,
    ...(totalItems !== undefined ? { totalItems } : {}),
  };
}

/** Non-negative integer from a wire count that may be a decimal string. */
function parseCount(value: unknown): number | undefined {
  const candidate = typeof value === "number"
    ? value
    : typeof value === "string" && /^[0-9]+$/u.test(value.trim())
      ? Number(value)
      : undefined;
  return candidate !== undefined && Number.isSafeInteger(candidate) && candidate >= 0
    ? candidate
    : undefined;
}


/**
 * Organization options for the deploy ownership filter.
 *
 * The deploy service owns no organization table, so the admin IAM directory is
 * the only source of display names. A failure is not fatal: the page falls back
 * to a validated numeric organization id input.
 */
export async function loadDeployOrganizationOptions(): Promise<readonly DeployOrganizationOption[]> {
  const service = getApplicationCatalogIamService();
  const payload = await service.iam.organizations.list({ page: 1, page_size: CATALOG_PAGE_SIZE });
  return extractItems(payload)
    .map((value): DeployOrganizationOption | undefined => {
      const record = asRecord(value);
      const id = optionalString(record.id) ?? optionalString(record.organizationId);
      if (!id) {
        return undefined;
      }
      const name = optionalString(record.name) ?? optionalString(record.displayName);
      return name ? { id, name } : { id };
    })
    .filter((option): option is DeployOrganizationOption => option !== undefined);
}

/**
 * One server page of the tenant's store catalog.
 *
 * The store operator governs listings, so the group reads the backend-admin
 * listing inventory every management state included. The App Store API is
 * cursor-paginated: the footer walks the pages with `nextCursor`/`hasMore` and
 * prints `totalItems` only when the backend actually reports it, never a
 * guessed collection size.
 */
export async function loadAppStoreApplicationPage(
  _context: ApplicationCatalogContext,
  query?: ApplicationCatalogQuery,
): Promise<ApplicationCatalogPage> {
  // The keyword and the cursor are server facets: the backend searches the whole
  // catalogue, so a row on page 3 stays findable from page 1.
  const page = await getAppStoreListingService().list({
    pageSize: query?.pageSize ?? APP_STORE_PAGE_SIZE,
    ...(query?.keyword?.trim() ? { keyword: query.keyword.trim() } : {}),
    ...(query?.cursor ? { cursor: query.cursor } : {}),
  });
  const items = page.items
    .map((item) => mapStoreListing(item))
    .filter((item): item is ApplicationRecord => item !== undefined);
  return {
    items,
    pageInfo: {
      page: 1,
      pageSize: query?.pageSize ?? APP_STORE_PAGE_SIZE,
      hasMore: page.hasMore,
      ...(page.total !== undefined ? { totalItems: page.total } : {}),
      // Prefer the backend's cursor; the last row id is only a fallback for a
      // host that reports `hasMore` without the cursor value.
      ...(page.nextCursor
        ? { nextCursor: page.nextCursor }
        : page.hasMore && items.length > 0
          ? { nextCursor: items[items.length - 1]?.id }
          : {}),
    },
  };
}

/**
 * One App Store catalog window as a flat array.
 *
 * Only for callers that summarize a bounded window; an interactive table must
 * page through {@link loadAppStoreApplicationPage} with `nextCursor` so the
 * browser never grows the list page by page.
 */
export async function loadAppStoreApplications(
  context: ApplicationCatalogContext,
): Promise<readonly ApplicationRecord[]> {
  return (await loadAppStoreApplicationPage(context)).items;
}

/** Server-reported deploy application total for the overview metric. */
export async function loadDeployApplicationTotal(
  context: ApplicationCatalogContext,
): Promise<number | undefined> {
  const page = await loadDeployApplicationPage(context, { page: 1, pageSize: 1 });
  return page.pageInfo.totalItems;
}

/**
 * Resolves the tenant / organization labels shown in the page header.
 * Fetch failures degrade to the raw identifiers instead of blocking the page.
 */
export async function resolveApplicationCatalogContext(input: {
  tenantId?: string;
  organizationId?: string;
}): Promise<ApplicationCatalogContext> {
  const service = getApplicationCatalogIamService();
  if (input.organizationId) {
    try {
      const organization = asRecord(await service.iam.organizations.retrieve(input.organizationId));
      const tenantId = optionalString(organization.tenantId) ?? resolveStoredPortalTenantId() ?? "";
      return {
        organizationId: input.organizationId,
        organizationName: optionalString(organization.name),
        tenantId,
      };
    } catch {
      return {
        organizationId: input.organizationId,
        tenantId: resolveStoredPortalTenantId() ?? "",
      };
    }
  }
  const tenantId = input.tenantId ?? resolveStoredPortalTenantId() ?? "";
  try {
    const tenant = asRecord(await service.iam.tenants.retrieve(tenantId));
    return { tenantId, tenantName: optionalString(tenant.name) };
  } catch {
    return { tenantId };
  }
}

/** `true` when the source is not mounted in this deployment (403/404/501). */
export function isApplicationSourceUnavailable(error: unknown): boolean {
  const record = asRecord(error);
  const status = Number(record.status ?? record.statusCode);
  return status === 403 || status === 404 || status === 501;
}

/**
 * Issues an application access token for one application.
 *
 * Per `APP_ACCESS_TOKEN_SPEC.md` §8, runtime application credentials are
 * exchanged through the dual-token protected app-api endpoint
 * `POST /app/v3/api/iam/app_access_tokens` (`iam.appAccessTokens.create`), not
 * the retired bootstrap-body backend path. The endpoint serves admin-created
 * (`TENANT` / `ORGANIZATION`) applications and user-owned (`USER`) applications
 * from the same call: the server derives the tenant/organization from the
 * signed-in session and resolves ownership entitlement from the installation.
 *
 * IAM rows anchor the request with their installation id; Deploy and App Store
 * rows prefer the deployment application anchor (`appId`, the decimal Deploy
 * application id) and fall back to the row's stable `instanceKey`.
 */
export async function issueApplicationAccessToken(
  _context: ApplicationCatalogContext,
  application: ApplicationRecord,
): Promise<ApplicationAccessToken> {
  return issueApplicationAccessTokenForApplication(application);
}

/**
 * Issues an application access token without requiring a catalog context.
 *
 * Used by integration tests and the payment drawer, which address an
 * application row directly. The server derives all tenant/organization scope
 * from the authenticated dual-token session; the request body carries only the
 * application selector and optional declaration hints.
 */
export async function issueApplicationAccessTokenForApplication(
  application: ApplicationRecord,
): Promise<ApplicationAccessToken> {
  const client = getSdkworkAppbaseAppSdkClient();
  const body: Parameters<typeof client.iam.appAccessTokens.create>[0] = {};
  if (application.groupId === "iam") {
    body.installationId = application.id;
  } else if (application.groupId === "deploy" && application.deployApplicationId?.trim()) {
    // The deployment anchor is the token subject (`app_id`/`aud`).
    body.appId = application.deployApplicationId.trim();
  } else if (application.groupId === "app-store") {
    // Store rows are listings: their stable key is the listing code (falling back
    // to the listing id), never the localized display name.
    body.instanceKey = application.reference ?? application.id;
  } else if (application.deployApplicationId?.trim()) {
    body.appId = application.deployApplicationId.trim();
  } else {
    body.instanceKey = application.reference ?? application.id;
  }
  const environment = application.environment?.trim().toLowerCase();
  if (
    environment === "development"
    || environment === "test"
    || environment === "staging"
    || environment === "demo"
    || environment === "production"
  ) {
    body.environment = environment;
  }
  const ownershipScope = application.ownershipScope === "TENANT"
    || application.ownershipScope === "ORGANIZATION"
    || application.ownershipScope === "USER"
    ? application.ownershipScope
    : undefined;
  if (ownershipScope) {
    // A declaration checked against the installation, never a selector.
    body.ownershipScope = ownershipScope;
  }

  const payload = await client.iam.appAccessTokens.create(body);
  const record = asRecord(payload);
  const data = asRecord(record.data);
  const item = asRecord(data.item ?? record.item ?? record);
  const accessToken = optionalString(item.accessToken) ?? optionalString(item.accessCredential);
  if (!accessToken) {
    throw new Error("IAM app access token response is missing accessToken");
  }
  const authToken = optionalString(item.authToken);
  return {
    accessToken,
    ...(authToken === undefined ? {} : { authToken }),
    appId: optionalString(item.appId),
    expiresAt: optionalString(item.expiresAt),
    organizationId: optionalString(item.organizationId),
    ...(optionalString(item.ownershipScope) === undefined
      ? {}
      : { ownershipScope: optionalString(item.ownershipScope) }),
    ...(optionalString(item.environment) === undefined
      ? {}
      : { environment: optionalString(item.environment) }),
    sessionId: optionalString(item.sessionId),
    installationId: optionalString(item.installationId),
  };
}

/** `true` when the IAM registry has no enabled tenant application for the row. */
export function isApplicationTokenUnavailable(error: unknown): boolean {
  const record = asRecord(error);
  const status = Number(record.status ?? record.statusCode);
  if (status === 400 || status === 404) {
    return true;
  }
  const message = String(record.message ?? record.error ?? "").toLowerCase();
  return message.includes("not found")
    || message.includes("must be enabled")
    || message.includes("was not found")
    || message.includes("not registered");
}

/** `true` when the caller lacks the access-credential issuance permission. */
export function isApplicationTokenForbidden(error: unknown): boolean {
  const record = asRecord(error);
  const status = Number(record.status ?? record.statusCode);
  if (status === 403) {
    return true;
  }
  const message = String(record.message ?? record.error ?? "").toLowerCase();
  return message.includes("forbidden") || message.includes("permission");
}

function mapIamApplication(value: unknown): ApplicationRecord | undefined {
  const record = asRecord(value);
  const id = optionalString(record.installationId) ?? optionalString(record.appId);
  if (!id) {
    return undefined;
  }
  return {
    // IAM's anchor is the decimal `deploy_app.id`, but the catalog keeps the
    // raw value here: `resolveDeployApplicationForRecord` deliberately tolerates
    // a host that mirrors the deploy uuid in this field and matches it as a
    // fallback. Only the Deploy row's own id is validated as decimal, because
    // that is the value the list renders.
    deployApplicationId: optionalString(record.deployApplicationId),
    domain: optionalString(record.primaryDomain),
    environment: optionalString(record.environment),
    groupId: "iam",
    id,
    kind: optionalString(record.applicationType),
    name: optionalString(record.displayName) ?? optionalString(record.instanceKey) ?? id,
    organizationId: optionalString(record.organizationId),
    reference: optionalString(record.appId) ?? optionalString(record.instanceKey),
    status: optionalString(record.status),
    updatedAt: optionalString(record.updatedAt),
  };
}

function mapDeployApplication(value: unknown): ApplicationRecord | undefined {
  const record = asRecord(value);
  const id = optionalString(record.id) ?? optionalString(record.slug);
  if (!id) {
    return undefined;
  }
  const organizationId = optionalString(record.organizationId);
  const ownershipScope = normalizeDeployOwnershipScope(record.ownershipScope)
    ?? normalizeDeployOwnershipScope(record.ownerType)
    // Older payloads carried only the numeric organization: `0` is the tenant
    // encoding, anything positive is an organization.
    ?? (organizationId && organizationId !== "0" ? "ORGANIZATION" : "TENANT");
  return {
    // `deployApplicationId` is the contract field. A host that already puts the
    // decimal snowflake in `id` is accepted too: a UUID is not a decimal, so
    // this fallback can never turn the public address into an application id.
    deployApplicationId:
      decimalIdString(record.deployApplicationId) ?? decimalIdString(record.id),
    environment: optionalString(record.defaultEnvironment),
    groupId: "deploy",
    id,
    identityStatus: optionalString(record.identityStatus),
    kind: optionalString(record.appKind),
    name: optionalString(record.name) ?? optionalString(record.slug) ?? id,
    organizationId,
    ownershipScope,
    reference: optionalString(record.slug),
    status: optionalString(record.appStatus),
    updatedAt: optionalString(record.updatedAt),
    ...(isRecord(record.metadata) ? { metadata: record.metadata } : {}),
  };
}

/** Project one store listing row into the catalog row vocabulary. */
function mapStoreListing(value: {
  listingId: string;
  appId?: string;
  displayName?: string;
  listingCode?: string;
  iconMediaResourceId?: string;
  categories?: readonly {
    categoryId: string;
    categoryCode?: string;
    displayName: string;
    isPrimary?: boolean;
  }[];
  publisherId?: string;
  publisherName?: string;
  listingStatus?: string;
  storefrontVisibility?: string;
  platform?: string;
  latestReleaseVersion?: string;
  updatedAt?: string;
}): ApplicationRecord | undefined {
  const id = optionalString(value.listingId);
  if (!id) {
    return undefined;
  }
  return {
    groupId: "app-store",
    id,
    ...(optionalString(value.appId) ? { appId: optionalString(value.appId) } : {}),
    name: value.displayName ?? value.listingCode ?? id,
    ...(value.listingCode ? { reference: value.listingCode } : {}),
    ...(value.iconMediaResourceId ? { iconMediaResourceId: value.iconMediaResourceId } : {}),
    ...(value.categories && value.categories.length > 0
      ? {
          categories: value.categories.map((category) => ({
            categoryId: category.categoryId,
            ...(category.categoryCode ? { categoryCode: category.categoryCode } : {}),
            displayName: category.displayName,
            ...(category.isPrimary ? { isPrimary: true } : {}),
          })),
        }
      : {}),
    ...(value.publisherId ? { organizationId: value.publisherId } : {}),
    ...(value.listingStatus ? { status: value.listingStatus } : {}),
    ...(value.platform ? { kind: value.platform } : {}),
    ...(value.latestReleaseVersion ? { version: value.latestReleaseVersion } : {}),
    ...(value.updatedAt ? { updatedAt: value.updatedAt } : {}),
    ...(value.publisherName || value.storefrontVisibility
      ? {
          metadata: {
            ...(value.publisherName ? { publisherName: value.publisherName } : {}),
            ...(value.storefrontVisibility
              ? { storefrontVisibility: value.storefrontVisibility }
              : {}),
          },
        }
      : {}),
  };
}

function matchesOrganization(
  item: ApplicationRecord,
  organizationId: string | undefined,
): boolean {
  if (!organizationId) {
    return true;
  }
  return item.organizationId === organizationId;
}

function extractItems(payload: unknown): readonly unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  const record = asRecord(payload);
  if (Array.isArray(record.items)) {
    return record.items;
  }
  const data = asRecord(record.data);
  return Array.isArray(data.items) ? data.items : [];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function optionalString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/**
 * A decimal int64 id exactly as the wire carried it.
 *
 * `API_SPEC.md` §13.6 requires int64 ids on the wire as decimal strings; a
 * snowflake is past 2^53, so reading it through `Number` would round it onto a
 * neighbouring application. Anything that is not the declared decimal shape is
 * not an application id: it is dropped rather than rendered next to the row.
 */
function decimalIdString(value: unknown): string | undefined {
  const text = optionalString(value);
  return text !== undefined && /^-?[0-9]+$/u.test(text) ? text : undefined;
}
