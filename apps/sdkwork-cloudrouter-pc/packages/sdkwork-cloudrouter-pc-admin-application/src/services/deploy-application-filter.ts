import {
  DEPLOY_APP_KINDS,
  DEPLOY_OWNERSHIP_SCOPES,
  type ApplicationCatalogPageInfo,
  type DeployAppCategoryId,
  type DeployAppKind,
  type DeployAppListFilter,
  type DeployAppListQuery,
  type DeployKindMessageKey,
  type DeployOwnershipFilterId,
  type DeployOwnershipMessageKey,
  type DeployOwnershipScope,
} from "../types/application-catalog";

/**
 * Deploy application list filter: kind tabs, ownership scope, and URL state.
 *
 * The deploy app list is filtered by the server (`GET /app/v3/api/apps`), so a
 * filter change must become a query change rather than a local array filter.
 * This module owns the one mapping table from UI tabs to the wire's multi-value
 * `app_kind`, the ownership mapping to `ownership_scope` /
 * `owner_organization_id`, and the URL codec that keeps a filtered list
 * refreshable and shareable. It is pure so the page can stay a rendering
 * surface and the mapping is unit-testable without React.
 */

/** One header category tab and the app kinds it selects. */
export interface DeployAppCategoryDefinition {
  id: DeployAppCategoryId;
  /** Empty for the "all" tab, which sends no `app_kind` at all. */
  appKinds: readonly DeployAppKind[];
}

/**
 * Application categories in header tab order.
 *
 * Every `AppKind` value belongs to exactly one category, so the server query is
 * always one unambiguous `app_kind` set. The categories follow the canonical
 * deploy surface taxonomy (`APPLICATION_FACTORY_DEPLOYMENT_SPEC` section 5):
 * `PAD_APP` is its own PAD tablet category, `DOCKER_APP` is its own
 * container-only Docker category, `H5_WEB` is its own H5 web page category, and
 * `PC_WEB` plus the legacy `STATIC_WEB` / `SPA_WEB` rendering kinds (IAM `pc`
 * web default) belong to PC web. A Flutter build ships both desktop and mobile
 * targets; it is grouped with mobile because that is where an operator looks
 * for a packaged app, and the desktop list covers native desktop kinds.
 */
export const DEPLOY_APP_CATEGORIES: readonly DeployAppCategoryDefinition[] = [
  { appKinds: [], id: "all" },
  { appKinds: ["DESKTOP_APP"], id: "desktop" },
  { appKinds: ["IOS_APP", "ANDROID_APP", "HARMONYOS_APP", "FLUTTER_APP"], id: "mobile" },
  { appKinds: ["PAD_APP"], id: "pad" },
  { appKinds: ["WECHAT_MINIPROGRAM", "DOUYIN_MINIPROGRAM"], id: "miniProgram" },
  { appKinds: ["H5_WEB"], id: "h5" },
  { appKinds: ["PC_WEB", "STATIC_WEB", "SPA_WEB"], id: "pc" },
  { appKinds: ["API_SERVICE"], id: "api" },
  { appKinds: ["DOCKER_APP"], id: "docker" },
];

/**
 * Retired single-kind `kind` values and the category they now belong to.
 *
 * Older shared links keep working: a saved `kind=ios` opens the mobile category,
 * and the legacy web kind opens PC web. `h5` and `pc` are live category ids
 * above; the retired combined `web` value falls back to `all` because it no
 * longer names one tab.
 */
const LEGACY_DEPLOY_CATEGORY_IDS: Readonly<Record<string, DeployAppCategoryId>> = {
  android: "mobile",
  flutter: "mobile",
  harmonyos: "mobile",
  ios: "mobile",
  legacyWeb: "pc",
};

/** One ownership filter choice; `all` omits `ownership_scope`. */
export interface DeployOwnershipFilterDefinition {
  id: DeployOwnershipFilterId;
  messageKey: DeployOwnershipMessageKey;
}

/**
 * Ownership filters in product order.
 *
 * `PLATFORM` is intentionally not offered: platform-operated apps are reviewed
 * through the unfiltered list, while the three tenant-visible levels are what
 * an operator switches between.
 */
export const DEPLOY_OWNERSHIP_FILTERS: readonly DeployOwnershipFilterDefinition[] = [
  { id: "all", messageKey: "all" },
  { id: "TENANT", messageKey: "tenant" },
  { id: "ORGANIZATION", messageKey: "organization" },
  { id: "USER", messageKey: "user" },
];

/** The filter used when the URL carries no (valid) deploy filter. */
export const DEFAULT_DEPLOY_APP_LIST_FILTER: DeployAppListFilter = {
  category: "all",
  ownership: "all",
};

/**
 * Page-size choices in the deploy list footer.
 *
 * The list is an offset-paginated admin table, so a page is a server window;
 * the smallest choice is the default and every choice stays inside the
 * platform's `page_size` ceiling.
 */
export const DEPLOY_APP_PAGE_SIZE_OPTIONS = [20, 50, 100] as const;

/** The window the deploy list opens with. */
export const DEFAULT_DEPLOY_APP_PAGE_SIZE: number = DEPLOY_APP_PAGE_SIZE_OPTIONS[0];

/** Query parameter names. Short, stable, and shareable. */
export const DEPLOY_FILTER_PARAMS = {
  kind: "kind",
  organization: "org",
  ownership: "scope",
} as const;

/** Maps an app kind to the kind label key shared by tabs and row badges. */
export const DEPLOY_APP_KIND_MESSAGE_KEYS: Record<DeployAppKind, DeployKindMessageKey> = {
  ANDROID_APP: "android",
  API_SERVICE: "api",
  DESKTOP_APP: "desktop",
  DOCKER_APP: "docker",
  DOUYIN_MINIPROGRAM: "miniProgram",
  FLUTTER_APP: "flutter",
  HARMONYOS_APP: "harmonyos",
  H5_WEB: "h5",
  IOS_APP: "ios",
  PAD_APP: "pad",
  PC_WEB: "pc",
  SPA_WEB: "legacyWeb",
  STATIC_WEB: "legacyWeb",
  WECHAT_MINIPROGRAM: "miniProgram",
};

/**
 * Resolve the kind tab that owns an app kind.
 *
 * Used by tests and by callers that need to reflect a row back onto the tab
 * strip; an unknown kind falls back to "all" so a newer backend enum never
 * breaks the page.
 */
export function deployAppKindCategory(kind: string | undefined): DeployAppCategoryId {
  if (!kind) {
    return "all";
  }
  const category = DEPLOY_APP_CATEGORIES
    .find((candidate) => candidate.appKinds.includes(kind as DeployAppKind));
  return category?.id ?? "all";
}

/**
 * Resolve a stored `kind` value to its category.
 *
 * Accepts a current category id, a retired single-kind id, and anything else as
 * the unfiltered category, so a URL never produces an impossible filter.
 */
export function resolveDeployAppCategory(value: string | null | undefined): DeployAppCategoryId {
  if (!value) {
    return DEFAULT_DEPLOY_APP_LIST_FILTER.category;
  }
  if (DEPLOY_APP_CATEGORIES.some((category) => category.id === value)) {
    return value as DeployAppCategoryId;
  }
  return LEGACY_DEPLOY_CATEGORY_IDS[value] ?? DEFAULT_DEPLOY_APP_LIST_FILTER.category;
}

/** The localized label key of one app kind, when the kind is known. */
export function deployAppKindMessageKey(
  kind: string | undefined,
): DeployKindMessageKey | undefined {
  return DEPLOY_APP_KINDS.includes(kind as DeployAppKind)
    ? DEPLOY_APP_KIND_MESSAGE_KEYS[kind as DeployAppKind]
    : undefined;
}

/** The localized label key of one ownership scope. */
export function deployOwnershipMessageKey(
  scope: string | undefined,
): DeployOwnershipMessageKey | undefined {
  switch (scope) {
    case "PLATFORM":
      return "platform";
    case "TENANT":
      return "tenant";
    case "ORGANIZATION":
      return "organization";
    case "USER":
      return "user";
    default:
      return undefined;
  }
}

/** `true` when the value is a positive decimal organization id. */
export function isValidDeployOrganizationId(value: string | undefined): boolean {
  return typeof value === "string" && /^[1-9][0-9]*$/u.test(value.trim());
}

/**
 * Normalize a free-text organization id.
 *
 * Trims and rejects everything that is not a positive decimal: `0` is the
 * tenant encoding, and the deploy API expects int64 on the wire (a string).
 */
export function normalizeDeployOrganizationId(
  value: string | undefined,
): string | undefined {
  const normalized = value?.trim();
  return normalized && isValidDeployOrganizationId(normalized) ? normalized : undefined;
}

/**
 * Translate the UI filter into the generated deploy SDK's list query.
 *
 * The "all" choices are omitted rather than sent as sentinels, and the owner
 * organization only accompanies an `ORGANIZATION` scope.
 */
export function toDeployAppListQuery(filter: DeployAppListFilter): DeployAppListQuery {
  const category = DEPLOY_APP_CATEGORIES.find((candidate) => candidate.id === filter.category);
  const appKind = category && category.appKinds.length > 0 ? [...category.appKinds] : undefined;
  const ownershipScope: DeployOwnershipScope | undefined = filter.ownership === "all"
    ? undefined
    : filter.ownership;
  const ownerOrganizationId = ownershipScope === "ORGANIZATION"
    ? normalizeDeployOrganizationId(filter.organizationId)
    : undefined;
  return {
    ...(appKind ? { appKind } : {}),
    ...(ownershipScope ? { ownershipScope } : {}),
    ...(ownerOrganizationId ? { ownerOrganizationId } : {}),
  };
}

/**
 * Parse the deploy filter out of URL search parameters.
 *
 * Unknown values degrade to the "all" default instead of throwing: a shared
 * link carrying a retired tab or a malformed organization id must still render
 * a list, never a crash.
 */
export function parseDeployAppListFilter(
  search: URLSearchParams | string,
): DeployAppListFilter {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const category = resolveDeployAppCategory(params.get(DEPLOY_FILTER_PARAMS.kind));
  const scope = params.get(DEPLOY_FILTER_PARAMS.ownership);
  const ownership = DEPLOY_OWNERSHIP_FILTERS.some((filter) => filter.id === scope)
    ? (scope as DeployOwnershipFilterId)
    : DEFAULT_DEPLOY_APP_LIST_FILTER.ownership;
  const organizationId = ownership === "ORGANIZATION"
    ? normalizeDeployOrganizationId(params.get(DEPLOY_FILTER_PARAMS.organization) ?? undefined)
    : undefined;
  return {
    category,
    ownership,
    ...(organizationId ? { organizationId } : {}),
  };
}

/**
 * Write the deploy filter into a copy of the current search parameters.
 *
 * Unrelated parameters (view state owned by other features) are preserved, and
 * default choices delete their parameter so a cleared list keeps a clean URL.
 */
export function writeDeployAppListFilter(
  current: URLSearchParams,
  filter: DeployAppListFilter,
): URLSearchParams {
  const next = new URLSearchParams(current);
  if (filter.category === "all") {
    next.delete(DEPLOY_FILTER_PARAMS.kind);
  } else {
    next.set(DEPLOY_FILTER_PARAMS.kind, filter.category);
  }
  if (filter.ownership === "all") {
    next.delete(DEPLOY_FILTER_PARAMS.ownership);
  } else {
    next.set(DEPLOY_FILTER_PARAMS.ownership, filter.ownership);
  }
  const organizationId = filter.ownership === "ORGANIZATION"
    ? normalizeDeployOrganizationId(filter.organizationId)
    : undefined;
  if (organizationId) {
    next.set(DEPLOY_FILTER_PARAMS.organization, organizationId);
  } else {
    next.delete(DEPLOY_FILTER_PARAMS.organization);
  }
  return next;
}

/**
 * `true` when at least one server-side filter narrows the list.
 *
 * The owner organization only narrows an already-active `ORGANIZATION` scope,
 * so it never makes an otherwise-default filter active on its own.
 */
export function hasActiveDeployAppListFilter(filter: DeployAppListFilter | undefined): boolean {
  if (!filter) {
    return false;
  }
  return filter.category !== "all" || filter.ownership !== "all";
}

/**
 * `true` when the deploy API rejected the query itself (HTTP 400 / 422).
 *
 * A rejected parameter set is not an outage: the page must say the filter is
 * invalid instead of offering a retry that would fail the same way.
 */
export function isDeployAppListQueryInvalid(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const record = error as Record<string, unknown>;
  const status = Number(record.status ?? record.statusCode);
  return status === 400 || status === 422;
}

/** Coerce a deploy ownership scope coming off the wire. */
export function normalizeDeployOwnershipScope(
  value: unknown,
): DeployOwnershipScope | undefined {
  return typeof value === "string" && DEPLOY_OWNERSHIP_SCOPES.includes(value as DeployOwnershipScope)
    ? (value as DeployOwnershipScope)
    : undefined;
}

/** Facts the deploy list footer renders for the current page window. */
export interface DeployAppPagination {
  /** Current page, clamped to the pages the total actually has. */
  page: number;
  pageSize: number;
  /** Matching rows across every page. */
  totalItems: number;
  /** Last page number; at least 1 so an empty list still renders one page. */
  totalPages: number;
  hasNextPage: boolean;
}

/**
 * Resolve the footer's window from the server page metadata.
 *
 * The request's page is authoritative for "which page am I on" (the metadata
 * still describes the previous window while the next one is in flight); the
 * backend owns the total and the next-page flag. Arithmetic over the rows on
 * screen is only the fallback for a loader that answers with a plain array. The
 * page is clamped so deleting the last row of the last page cannot strand the
 * operator on an empty window.
 */
export function resolveDeployAppPagination(input: {
  page: number;
  pageSize: number;
  itemCount: number;
  pageInfo?: ApplicationCatalogPageInfo;
}): DeployAppPagination {
  const pageSize = Math.max(1, input.pageInfo?.pageSize ?? input.pageSize);
  const requestedPage = Math.max(1, input.page);
  const totalItems = Math.max(
    0,
    input.pageInfo?.totalItems ?? (requestedPage - 1) * pageSize + input.itemCount,
  );
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(requestedPage, totalPages);
  return {
    page,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: input.pageInfo?.hasMore ?? page < totalPages,
  };
}
