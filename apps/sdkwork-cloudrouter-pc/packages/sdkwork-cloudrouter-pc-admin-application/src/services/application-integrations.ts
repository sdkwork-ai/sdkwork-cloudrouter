/**
 * Default transport for application integration bindings.
 *
 * Three owning services are composed here instead of in the page:
 *
 * - Deploy app SDK: read the anchor app, persist the cross-system link on
 *   `deploy_app.metadata.integrations` (the only metadata key this console
 *   writes), and read/write the authoritative account bindings through
 *   `apps.resourceLinks.list|update|delete`
 *   (`deploy_application_resource_link`). The pre-migration binding rows in the
 *   same document are read once as a seed and never rewritten.
 * - IAM service: list the unified `iam_oauth_resource_account` rows of kind
 *   `official_account` / `mini_program`, and probe a linked mini program's
 *   sign-in configuration through `miniProgramLoginChecks.create`.
 * - Payment backend SDK: list provider accounts and their environment,
 *   capability and metadata facts.
 *
 * The page only sees normalized options, never a raw HTTP response.
 */

import {
  getSdkworkDeploymentsAppSdkClient,
  getSdkworkPaymentBackendSdkClient,
  resolveStoredPortalTenantId,
} from "@sdkwork/cloudroutes-pc-commons/runtime";

import type {
  ApplicationChannelAccountOption,
  ApplicationEnvironmentOption,
  ApplicationIntegrationBindings,
  ApplicationIntegrationSaveInput,
  ApplicationIntegrationSaveResult,
  ApplicationIntegrationService,
  ApplicationMiniProgramLoginCheck,
  ApplicationPaymentAccountOption,
  ApplicationResourceLinkRecord,
  ChannelAccountKind,
  IntegrationAccountPage,
  IntegrationAccountQuery,
  IntegrationAccountScope,
} from "../types/application-integrations";
import {
  APPLICATION_INTEGRATION_METADATA_KEY,
  APPLICATION_INTEGRATION_SCHEMA,
} from "../types/application-integrations";
import {
  applicationIntegrationBindingsFromResourceLinks,
  buildResourceLinkChangeSet,
  linkApplication,
  mapApplicationResourceLink,
  readApplicationIntegrationDocument,
  unlinkApplication,
  writeApplicationIntegrationAnchor,
  writeApplicationIntegrationMigration,
} from "./application-integration-document";
import { getApplicationCatalogIamService } from "./iam-service";

const CATALOG_PAGE_SIZE = 200;
const CHANNEL_PAGE_SIZE = 200;
/** Resource links are small rows; 200 per page covers every realistic app. */
const RESOURCE_LINK_PAGE_SIZE = 200;
/** Hard bound on the page walk so a broken cursor cannot spin forever. */
const RESOURCE_LINK_MAX_PAGES = 20;
/** Bound on the IAM installation page walk used for the cross-plane type check. */
const IAM_APP_TYPE_MAX_PAGES = 5;

let defaultIntegrationService: ApplicationIntegrationService | null = null;

/** Process-wide service; the composed SDK clients are process singletons. */
export function getApplicationIntegrationService(): ApplicationIntegrationService {
  if (!defaultIntegrationService) {
    defaultIntegrationService = createApplicationIntegrationService();
  }
  return defaultIntegrationService;
}

/** Test helper: drop the process-wide service after a session reset. */
export function resetApplicationIntegrationService(): void {
  defaultIntegrationService = null;
}

export function createApplicationIntegrationService(): ApplicationIntegrationService {
  return {
    async loadChannelAccounts(kind) {
      const service = getApplicationCatalogIamService();
      const payload = await service.iam.oauth.resourceAccounts.list({
        page: 1,
        page_size: CHANNEL_PAGE_SIZE,
      });
      const items = extractItems(payload);
      return items
        .map((item) => mapChannelAccount(item, kind))
        .filter((item): item is ApplicationChannelAccountOption => item !== undefined)
        .sort(compareChannelAccounts);
    },

    async loadPaymentAccounts() {
      const client = getSdkworkPaymentBackendSdkClient();
      const page = await client.payments.providerAccounts.list({
        page: 1,
        pageSize: CATALOG_PAGE_SIZE,
      });
      return (page.items ?? [])
        .map((item) => mapPaymentAccount(item))
        .filter((item): item is ApplicationPaymentAccountOption => item !== undefined)
        .sort(comparePaymentAccounts);
    },

    async loadChannelAccountPage(kind, scope, query) {
      const service = getApplicationCatalogIamService();
      const serverPage = cursorPage(query.cursor);
      const payload = await service.iam.oauth.resourceAccounts.list({
        page: serverPage,
        page_size: query.pageSize,
        ...(query.search ? { q: query.search } : {}),
      });
      const items = extractItems(payload)
        .map((item) => mapChannelAccount(item, kind))
        .filter((item): item is ApplicationChannelAccountOption => item !== undefined)
        .filter((item) => scopeOf(item) === scope)
        .sort(compareChannelAccounts);
      return toAccountPage(items, payload, serverPage);
    },

    async loadPaymentAccountPage(scope, query) {
      const client = getSdkworkPaymentBackendSdkClient();
      const serverPage = cursorPage(query.cursor);
      const page = await client.payments.providerAccounts.list({
        page: serverPage,
        pageSize: query.pageSize,
        ...(query.search ? { q: query.search } : {}),
      });
      const items = (page.items ?? [])
        .map((item) => mapPaymentAccount(item))
        .filter((item): item is ApplicationPaymentAccountOption => item !== undefined)
        .filter((item) => scopeOf(item) === scope)
        .sort(comparePaymentAccounts);
      const hasMore = Boolean(page.pageInfo?.hasMore);
      return {
        items,
        hasMore,
        ...(hasMore ? { nextCursor: String(serverPage + 1) } : {}),
      } satisfies IntegrationAccountPage<ApplicationPaymentAccountOption>;
    },

    async loadEnvironments(deployAppId, fallbackEnvironment) {
      const client = getSdkworkDeploymentsAppSdkClient();
      try {
        const page = await client.appEnvironment.list(deployAppId);
        const options = (page.items ?? [])
          .map((item) => mapEnvironment(item))
          .filter((item): item is ApplicationEnvironmentOption => item !== undefined);
        if (options.length > 0) {
          return options.sort(compareEnvironments);
        }
      } catch {
        // An app that has not declared environments yet still has its default
        // environment; the fallback keeps the drawer usable.
      }
      return fallbackEnvironment?.trim() ? [{ key: fallbackEnvironment.trim().toLowerCase() }] : [];
    },

    async loadBindings(deployAppId, legacyMetadata) {
      const client = getSdkworkDeploymentsAppSdkClient();
      const links = await listAllResourceLinks(client, deployAppId);
      return applicationIntegrationBindingsFromResourceLinks(links, legacyMetadata);
    },

    async checkMiniProgramLogin(channelAccountId) {
      const service = getApplicationCatalogIamService();
      const payload = await service.iam.oauth.resourceAccounts.miniProgramLoginChecks.create(
        channelAccountId,
        {},
      );
      return mapMiniProgramLoginCheck(payload);
    },

    async loadIamApplicationType(deployApplicationId, deployApplicationUuid) {
      const tenantId = resolveStoredPortalTenantId();
      if (!tenantId) {
        return undefined;
      }
      const service = getApplicationCatalogIamService();
      for (let page = 1; page <= IAM_APP_TYPE_MAX_PAGES; page += 1) {
        const payload = await service.iam.installations.list(tenantId, {
          page,
          page_size: CHANNEL_PAGE_SIZE,
        });
        const match = extractItems(payload)
          .map((item) => asRecord(item))
          .find((item) => {
            const anchored = readString(item.deployApplicationId ?? item.deploy_application_id);
            return anchored === deployApplicationId
              || (deployApplicationUuid !== undefined && anchored === deployApplicationUuid);
          });
        if (match) {
          return readString(match.applicationType ?? match.application_type);
        }
        if (!readHasMore(payload)) {
          break;
        }
      }
      return undefined;
    },

    async save(input) {
      return saveApplicationIntegration(input);
    },
  };
}

async function saveApplicationIntegration(
  input: ApplicationIntegrationSaveInput,
): Promise<ApplicationIntegrationSaveResult> {
  const client = getSdkworkDeploymentsAppSdkClient();
  const current = await client.app.retrieve(input.deployAppId);
  const currentMetadata = asRecord(current.metadata);
  const rawDocument = asRecord(currentMetadata[APPLICATION_INTEGRATION_METADATA_KEY]);
  if (
    input.linkedApplication
    && rawDocument.schema !== undefined
    && rawDocument.schema !== APPLICATION_INTEGRATION_SCHEMA
  ) {
    // Only the anchor is written to metadata. A newer schema owns that key, so
    // refuse to overwrite a format this build cannot round-trip. Binding writes
    // below are independent and still allowed.
    throw new Error("application integration document version is not supported by this client");
  }

  let metadata = currentMetadata;
  let updatedAt = current.updatedAt;
  const currentDocument = readApplicationIntegrationDocument(currentMetadata);
  const linkedApplication = input.linkedApplication;
  if (linkedApplication) {
    // The drawer filters candidates, but two operators can still race. A fresh
    // read is the last point at which the one-to-one relation can be enforced
    // before the link is written, so a conflicting row is refused instead of
    // silently turning the anchor into a one-to-many.
    const conflict = currentDocument.linkedApplications.find((link) => (
      link.groupId === linkedApplication.groupId && link.id !== linkedApplication.id
    ));
    if (conflict) {
      throw new Error("application-integration-anchor-conflict");
    }
  }
  const migrated = new Set(currentDocument.migratedEnvironments ?? []);
  const pendingMigration = input.environments
    .map((environment) => environment.key.toLowerCase())
    .filter((key) => (
      !migrated.has(key)
      && Object.prototype.hasOwnProperty.call(currentDocument.environments, key)
    ));
  let nextMetadata = currentMetadata;
  if (input.linkedApplication) {
    const document = linkApplication(currentDocument, input.linkedApplication);
    nextMetadata = writeApplicationIntegrationAnchor(nextMetadata, document.linkedApplications);
  }
  if (!sameMetadata(currentMetadata, nextMetadata)) {
    const updated = await client.app.update(input.deployAppId, { metadata: nextMetadata });
    metadata = asRecord(updated.metadata ?? nextMetadata);
    updatedAt = updated.updatedAt;
  }

  // Account bindings are owned by `deploy_application_resource_link`. The diff
  // is per environment: a single-instance kind is addressed by
  // (environment, kind), a payment account by (environment, kind, resourceRef).
  const existingLinks = await listAllResourceLinks(client, input.deployAppId);
  for (const environment of input.environments) {
    const changes = buildResourceLinkChangeSet({
      environment: environment.key,
      existingLinks,
      integration: environment.integration,
    });
    for (const upsert of changes.upserts) {
      await client.app.resourceLinks.update(input.deployAppId, upsert);
    }
    for (const deletion of changes.deletes) {
      await client.app.resourceLinks.delete(input.deployAppId, deletion.id);
    }
  }

  // Record the migration only after the authoritative rows are durable. If a
  // binding write failed above, the legacy row must stay seeded so the operator
  // can retry instead of silently losing the configuration.
  if (pendingMigration.length > 0) {
    const withLedger = writeApplicationIntegrationMigration(metadata, pendingMigration);
    if (!sameMetadata(metadata, withLedger)) {
      const updated = await client.app.update(input.deployAppId, { metadata: withLedger });
      metadata = asRecord(updated.metadata ?? withLedger);
      updatedAt = updated.updatedAt;
    }
  }

  const previousDeployAppId = input.previousDeployAppId?.trim();
  let previousDeployApp: ApplicationIntegrationSaveResult["previousDeployApp"];
  if (input.linkedApplication && previousDeployAppId && previousDeployAppId !== input.deployAppId) {
    // The new anchor is durable before the old one is cleaned, so a failure in
    // this step surfaces as "saved but move incomplete" and a retry is
    // idempotent (the link removal is a no-op the second time).
    const previousMetadata = await removeApplicationLink(client, previousDeployAppId, input.linkedApplication);
    if (previousMetadata) {
      previousDeployApp = { deployAppId: previousDeployAppId, metadata: previousMetadata };
    }
  }
  return {
    deployAppId: input.deployAppId,
    metadata,
    ...(updatedAt === undefined ? {} : { updatedAt }),
    ...(previousDeployApp === undefined ? {} : { previousDeployApp }),
  };
}

async function removeApplicationLink(
  client: ReturnType<typeof getSdkworkDeploymentsAppSdkClient>,
  deployAppId: string,
  application: NonNullable<ApplicationIntegrationSaveInput["linkedApplication"]>,
): Promise<Record<string, unknown> | undefined> {
  let previous;
  try {
    previous = await client.app.retrieve(deployAppId);
  } catch (error: unknown) {
    if (readStatus(error) === 404) {
      return undefined;
    }
    throw error;
  }
  const previousMetadata = asRecord(previous.metadata);
  const previousDocument = readApplicationIntegrationDocument(previousMetadata);
  const nextDocument = unlinkApplication(previousDocument, application);
  if (nextDocument === previousDocument) {
    return undefined;
  }
  const nextMetadata = writeApplicationIntegrationAnchor(previousMetadata, nextDocument.linkedApplications);
  const updated = await client.app.update(deployAppId, { metadata: nextMetadata });
  return asRecord(updated.metadata ?? nextMetadata);
}

/**
 * Lists every resource-link row for one application (bounded page walk).
 * Throws when the walk bound is exhausted with more pages remaining rather
 * than silently dropping links past the bound.
 */
async function listAllResourceLinks(
  client: ReturnType<typeof getSdkworkDeploymentsAppSdkClient>,
  deployAppId: string,
): Promise<ApplicationResourceLinkRecord[]> {
  const links: ApplicationResourceLinkRecord[] = [];
  for (let page = 1; page <= RESOURCE_LINK_MAX_PAGES; page += 1) {
    const result = await client.app.resourceLinks.list(deployAppId, {
      page,
      pageSize: RESOURCE_LINK_PAGE_SIZE,
    });
    for (const item of result.items ?? []) {
      const link = mapApplicationResourceLink(item);
      if (link) {
        links.push(link);
      }
    }
    if (!result.pageInfo?.hasMore) {
      return links;
    }
    if (page === RESOURCE_LINK_MAX_PAGES) {
      throw new Error(
        `resource links exceed the ${RESOURCE_LINK_MAX_PAGES}-page walk bound; paginate server-side instead`,
      );
    }
  }
  return links;
}

/** `true` when a metadata write would not change the stored document. */
function sameMetadata(before: unknown, after: unknown): boolean {
  return JSON.stringify(before) === JSON.stringify(after);
}

/**
 * Normalizes one IAM mini program login probe.
 *
 * The backend records a diagnostic run even when the provider probe fails, so
 * the HTTP call succeeding says nothing about the verdict; only `status` does.
 */
export function mapMiniProgramLoginCheck(payload: unknown): ApplicationMiniProgramLoginCheck {
  const record = readItem(payload);
  const status = (readString(record.status) ?? "").trim().toLowerCase();
  const summary = readString(record.resultSummary ?? record.result_summary);
  const checkedAt = readString(
    record.finishedAt ?? record.finished_at ?? record.createdAt ?? record.created_at,
  );
  return {
    status: status === "succeeded" || status === "passed" || status === "ok" ? "succeeded" : "failed",
    ...(summary === undefined ? {} : { summary }),
    ...(checkedAt === undefined ? {} : { checkedAt }),
  };
}

/** Unwraps one SDKWork envelope item tolerantly across transport hops. */
function readItem(payload: unknown): Record<string, unknown> {
  const record = asRecord(payload);
  const data = asRecord(record.data);
  const item = asRecord(data.item ?? record.item);
  if (Object.keys(item).length > 0) {
    return item;
  }
  return Object.keys(data).length > 0 ? data : record;
}

function readStatus(error: unknown): number | undefined {
  const record = asRecord(error);
  const status = Number(record.status ?? record.statusCode);
  return Number.isFinite(status) ? status : undefined;
}

function mapChannelAccount(
  value: unknown,
  expectedKind: ChannelAccountKind,
): ApplicationChannelAccountOption | undefined {
  const record = asRecord(value);
  const rawKind = readString(record.resourceAccountKind ?? record.resource_account_kind);
  const kind = channelKindOf(rawKind);
  if (!kind || kind !== expectedKind) {
    return undefined;
  }
  const id = readString(record.id ?? record.resourceAccountId ?? record.resource_account_id);
  if (!id) {
    return undefined;
  }
  const appId = readString(
    record.appId
      ?? record.providerClientId
      ?? record.provider_client_id
      ?? record.providerAccountId
      ?? record.provider_account_id,
  ) ?? "";
  const accountType = readString(record.providerAccountType ?? record.provider_account_type);
  const status = readString(record.status);
  const authorizationStatus = readString(record.authorizationStatus ?? record.authorization_status);
  const domainVerifyStatus = readString(record.domainVerifyStatus ?? record.domain_verify_status);
  const scope = resolveIntegrationAccountScope(record);
  const organizationId = readString(record.organizationId ?? record.organization_id);
  const ownerUserId = readString(record.ownerUserId ?? record.owner_user_id);
  return {
    id,
    kind,
    appId,
    displayName: readString(record.displayName ?? record.display_name) ?? appId ?? id,
    providerCode: readString(record.providerCode ?? record.provider_code) ?? "wechat",
    ...(accountType === undefined ? {} : { accountType }),
    enabled: readBoolean(record.enabled) ?? false,
    ...(status === undefined ? {} : { status }),
    ...(authorizationStatus === undefined ? {} : { authorizationStatus }),
    ...(domainVerifyStatus === undefined ? {} : { domainVerifyStatus }),
    scope,
    ...(organizationId === undefined ? {} : { organizationId }),
    ...(ownerUserId === undefined ? {} : { ownerUserId }),
  };
}

function mapPaymentAccount(value: unknown): ApplicationPaymentAccountOption | undefined {
  const record = asRecord(value);
  const id = readString(record.id);
  if (!id) {
    return undefined;
  }
  const accountName = readString(record.accountName ?? record.account_name);
  const settlementCurrency = readString(record.settlementCurrency ?? record.settlement_currency);
  const countryCode = readString(record.countryCode ?? record.country_code);
  const scope = resolveIntegrationAccountScope(record);
  const organizationId = readString(
    record.organizationId ?? record.organization_id ?? asRecord(record.metadata).organizationId,
  );
  const ownerUserId = readString(
    record.ownerUserId ?? record.owner_user_id ?? asRecord(record.metadata).ownerUserId,
  );
  return {
    id,
    accountNo: readString(record.accountNo ?? record.account_no) ?? id,
    ...(accountName === undefined ? {} : { accountName }),
    providerCode: readString(record.providerCode ?? record.provider_code) ?? "unknown",
    environment: readString(record.environment) ?? "production",
    accountMode: readString(record.accountMode ?? record.account_mode) ?? "direct",
    status: readString(record.status) ?? "inactive",
    ...(settlementCurrency === undefined ? {} : { settlementCurrency }),
    ...(countryCode === undefined ? {} : { countryCode }),
    capabilities: asRecord(record.capabilities),
    metadata: asRecord(record.metadata),
    scope,
    ...(organizationId === undefined ? {} : { organizationId }),
    ...(ownerUserId === undefined ? {} : { ownerUserId }),
  };
}

function mapEnvironment(value: unknown): ApplicationEnvironmentOption | undefined {
  const record = asRecord(value);
  const key = readString(record.envKey ?? record.env_key)?.toLowerCase();
  if (!key) {
    return undefined;
  }
  const name = readString(record.envName ?? record.env_name);
  const level = readString(record.envLevel ?? record.env_level);
  return {
    key,
    ...(name === undefined ? {} : { name }),
    ...(level === undefined ? {} : { level }),
  };
}

/**
 * Resolve the catalog scope of one integration account row.
 *
 * Explicit owner/scope fields win. Legacy rows that carry neither ownership
 * column are tenant-wide, which is the only catalog level the existing
 * contracts guarantee. `user_id`/`tenant_id` are intentionally ignored: they
 * identify the creator/tenant, not the catalog level.
 */
export function resolveIntegrationAccountScope(
  record: Record<string, unknown>,
): IntegrationAccountScope {
  const explicit = readString(
    record.scope
      ?? record.ownerScope
      ?? record.owner_scope
      ?? record.ownerType
      ?? record.owner_type,
  )?.toLowerCase();
  if (explicit === "personal" || explicit === "user" || explicit === "individual") {
    return "personal";
  }
  if (explicit === "organization" || explicit === "org" || explicit === "organization_verified") {
    return "organization";
  }
  if (explicit === "tenant") {
    return "tenant";
  }
  const metadata = asRecord(record.metadata);
  if (readString(record.ownerUserId ?? record.owner_user_id ?? metadata.ownerUserId ?? metadata.owner_user_id)) {
    return "personal";
  }
  if (readString(record.organizationId ?? record.organization_id ?? metadata.organizationId ?? metadata.organization_id)) {
    return "organization";
  }
  return "tenant";
}

function scopeOf(option: { scope?: IntegrationAccountScope }): IntegrationAccountScope {
  return option.scope ?? "tenant";
}

function cursorPage(cursor: string | undefined): number {
  const value = Number(cursor);
  return Number.isInteger(value) && value > 0 ? value : 1;
}

function toAccountPage<T>(
  items: readonly T[],
  payload: unknown,
  serverPage: number,
): IntegrationAccountPage<T> {
  const hasMore = readHasMore(payload);
  return {
    items,
    hasMore,
    ...(hasMore ? { nextCursor: String(serverPage + 1) } : {}),
  };
}

function readHasMore(payload: unknown): boolean {
  const record = asRecord(payload);
  const data = asRecord(record.data);
  const pageInfo = asRecord(record.pageInfo ?? data.pageInfo);
  return readBoolean(pageInfo.hasMore ?? pageInfo.has_more) ?? false;
}

function channelKindOf(value: string | undefined): ChannelAccountKind | undefined {
  if (value === "official_account" || value === "official-account") {
    return "official-account";
  }
  if (value === "mini_program" || value === "mini-program") {
    return "mini-program";
  }
  return undefined;
}

function compareChannelAccounts(
  left: ApplicationChannelAccountOption,
  right: ApplicationChannelAccountOption,
): number {
  return Number(right.enabled) - Number(left.enabled)
    || left.displayName.localeCompare(right.displayName)
    || left.id.localeCompare(right.id);
}

function comparePaymentAccounts(
  left: ApplicationPaymentAccountOption,
  right: ApplicationPaymentAccountOption,
): number {
  return Number(right.status === "active") - Number(left.status === "active")
    || left.providerCode.localeCompare(right.providerCode)
    || (left.accountName ?? left.accountNo).localeCompare(right.accountName ?? right.accountNo);
}

function compareEnvironments(
  left: ApplicationEnvironmentOption,
  right: ApplicationEnvironmentOption,
): number {
  const order: Record<string, number> = {
    DEVELOPMENT: 0,
    STAGING: 1,
    PRODUCTION: 2,
  };
  return (order[(left.level ?? "").toUpperCase()] ?? 3) - (order[(right.level ?? "").toUpperCase()] ?? 3)
    || left.key.localeCompare(right.key);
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
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

function readBoolean(value: unknown): boolean | undefined {
  if (typeof value === "boolean") {
    return value;
  }
  if (value === 1 || value === "1" || value === "true") {
    return true;
  }
  if (value === 0 || value === "0" || value === "false") {
    return false;
  }
  return undefined;
}
