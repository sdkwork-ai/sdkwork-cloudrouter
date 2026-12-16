import { getSdkworkAppbaseBackendSdkClient } from "@sdkwork/cloudroutes-pc-commons/runtime";

import type {
  ApplicationSsoLoginPolicyDraft,
  ApplicationSsoLoginPolicyRecord,
} from "../types/application-config";

/**
 * IAM-owned environment-scoped application SSO login policy.
 *
 * This module is the only App Center seam that knows the generated
 * `iam.applicationSsoLoginPolicies` backend resource. The server is the
 * authority for the origin, authority binding, and revision checks; the console
 * only maps the typed draft and record.
 */
export interface ApplicationSsoLoginPolicyTransport {
  applicationSsoLoginPolicies: {
    retrieve(applicationId: string, environment: string): Promise<unknown>;
    update(
      applicationId: string,
      environment: string,
      body: Record<string, unknown>,
    ): Promise<unknown>;
  };
}

export interface ApplicationSsoLoginPolicyService {
  retrieve(
    applicationId: string,
    environment: string,
  ): Promise<ApplicationSsoLoginPolicyRecord>;
  save(
    applicationId: string,
    environment: string,
    draft: ApplicationSsoLoginPolicyDraft,
    expectedRevision: string,
  ): Promise<ApplicationSsoLoginPolicyRecord>;
}

export function createApplicationSsoLoginPolicyService(
  transport: ApplicationSsoLoginPolicyTransport,
): ApplicationSsoLoginPolicyService {
  return {
    async retrieve(applicationId, environment) {
      const payload = await transport.applicationSsoLoginPolicies.retrieve(
        applicationId,
        environment,
      );
      return requirePolicy(payload, applicationId, environment);
    },
    async save(applicationId, environment, draft, expectedRevision) {
      const origin = draft.ssoLoginOrigin.trim();
      if (draft.ssoLoginEnabled && origin === "") {
        throw new Error("sso-login-origin-required");
      }
      const payload = await transport.applicationSsoLoginPolicies.update(
        applicationId,
        environment,
        {
          expectedRevision,
          ssoLoginEnabled: draft.ssoLoginEnabled,
          // Empty string clears a retained origin; the server still validates
          // the canonical origin while SSO is enabled.
          ssoLoginOrigin: origin,
        },
      );
      return requirePolicy(payload, applicationId, environment);
    },
  };
}

let defaultService: ApplicationSsoLoginPolicyService | null = null;

export function getApplicationSsoLoginPolicyService(): ApplicationSsoLoginPolicyService {
  if (!defaultService) {
    const api = getSdkworkAppbaseBackendSdkClient().iam.applicationSsoLoginPolicies;
    defaultService = createApplicationSsoLoginPolicyService({
      applicationSsoLoginPolicies: {
        retrieve: (applicationId, environment) =>
          api.retrieve(applicationId, environment),
        update: (applicationId, environment, body) =>
          api.update(
            applicationId,
            environment,
            body as Parameters<typeof api.update>[2],
          ),
      },
    });
  }
  return defaultService;
}

export function resetApplicationSsoLoginPolicyService(): void {
  defaultService = null;
}

export function mapApplicationSsoLoginPolicy(
  value: unknown,
  applicationIdFallback: string,
  environmentFallback: string,
): ApplicationSsoLoginPolicyRecord | undefined {
  const record = unwrapItem(value);
  const applicationId = readString(record, "applicationId") || applicationIdFallback;
  const environment = readString(record, "environment") || environmentFallback;
  if (!applicationId || !environment) {
    return undefined;
  }
  const ssoAuthorityRevision = readNullableString(record, "ssoAuthorityRevision");
  return {
    applicationId,
    configured: readBoolean(record, "configured", false),
    environment,
    revision: readRevision(record, "revision") ?? "0",
    ssoAuthorityId: readNullableString(record, "ssoAuthorityId"),
    ssoAuthorityRevision,
    ssoLoginEnabled: readBoolean(record, "ssoLoginEnabled", false),
    ssoLoginOrigin: readNullableString(record, "ssoLoginOrigin"),
    ...(readString(record, "updatedAt") ? { updatedAt: readString(record, "updatedAt") } : {}),
    ...(readString(record, "updatedBy") ? { updatedBy: readString(record, "updatedBy") } : {}),
  };
}

function requirePolicy(
  value: unknown,
  applicationId: string,
  environment: string,
): ApplicationSsoLoginPolicyRecord {
  const policy = mapApplicationSsoLoginPolicy(value, applicationId, environment);
  if (!policy) {
    throw new Error("application SSO login policy response is missing");
  }
  return policy;
}

function unwrapItem(value: unknown): Record<string, unknown> {
  const record = asRecord(value);
  const item = record.item;
  return item !== null && typeof item === "object" && !Array.isArray(item)
    ? (item as Record<string, unknown>)
    : record;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === "string" ? value : "";
}

function readNullableString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === "string" && value !== "" ? value : null;
}

function readBoolean(
  record: Record<string, unknown>,
  key: string,
  fallback: boolean,
): boolean {
  const value = record[key];
  return typeof value === "boolean" ? value : fallback;
}

function readRevision(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  if (typeof value === "string" && value.trim() !== "") {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

export function isApplicationSsoPolicyConflict(error: unknown): boolean {
  return readStatus(error) === 409;
}

export function isApplicationSsoPolicyForbidden(error: unknown): boolean {
  const status = readStatus(error);
  return status === 401 || status === 403;
}

export function isApplicationSsoPolicyUnavailable(error: unknown): boolean {
  const status = readStatus(error);
  return status === 501 || status === 502 || status === 503 || status === 504;
}

function readStatus(error: unknown): number | undefined {
  const record = asRecord(error);
  for (const key of ["status", "statusCode"]) {
    const value = record[key];
    if (typeof value === "number") {
      return value;
    }
  }
  return undefined;
}
