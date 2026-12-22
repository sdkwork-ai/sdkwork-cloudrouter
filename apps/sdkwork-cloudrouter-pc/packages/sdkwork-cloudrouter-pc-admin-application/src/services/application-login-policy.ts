import {
  getCloudRouterAppSdkClient,
  getSdkworkAppbaseBackendSdkClient,
} from "@sdkwork/cloudroutes-pc-commons/runtime";

import type {
  ApplicationLoginPolicyDraft,
  ApplicationLoginPolicyRecord,
} from "../types/application-config";

/**
 * Per-application login verification configuration service.
 *
 * IAM owns the switches (`iam_application_login_policy`): this module is the
 * only place in the App Center that knows the IAM backend surface
 * (`iam.applicationLoginPolicies`), maps the wire shape into the console's
 * record, and classifies failures the page must explain (a stale revision is
 * a *conflict to reload from*, not a generic save failure).
 *
 * Saves are merge-style and revision-guarded: the draft is sent with the
 * revision the page loaded, so a second console's change surfaces as a 409
 * instead of being silently overwritten.
 */

/** A normalized, typed failure the page can explain. */
export type ApplicationLoginPolicyErrorKind =
  | "unauthorized"
  | "forbidden"
  | "conflict"
  | "validation"
  | "unavailable"
  | "unknown";

export class ApplicationLoginPolicyError extends Error {
  readonly kind: ApplicationLoginPolicyErrorKind;
  readonly status?: number;

  constructor(kind: ApplicationLoginPolicyErrorKind, message: string, status?: number) {
    super(message);
    this.name = "ApplicationLoginPolicyError";
    this.kind = kind;
    if (status !== undefined) {
      this.status = status;
    }
  }
}

/** Transport seam; production passes the generated IAM backend client slice. */
export interface ApplicationLoginPolicyTransport {
  applicationLoginPolicies: {
    retrieve(applicationId: string): Promise<unknown>;
    update(applicationId: string, body: Record<string, unknown>): Promise<unknown>;
    /** Delete the application override so the deployment/global policy applies. */
    reset(applicationId: string, expectedRevision: number): Promise<unknown>;
  };
}

/** Operations the login-verification section renders. */
export interface ApplicationLoginPolicyService {
  retrieve(applicationId: string): Promise<ApplicationLoginPolicyRecord>;
  save(
    applicationId: string,
    draft: ApplicationLoginPolicyDraft,
    expectedRevision: number,
  ): Promise<ApplicationLoginPolicyRecord>;
  /** Delete the application override so it follows the deployment/global default. */
  resetToDefaults(
    applicationId: string,
    expectedRevision: number,
  ): Promise<ApplicationLoginPolicyRecord>;
}

/** Build the service on top of one transport. */
export function createApplicationLoginPolicyService(
  transport: ApplicationLoginPolicyTransport,
): ApplicationLoginPolicyService {
  return {
    async retrieve(applicationId) {
      const payload = await call("retrieve", () =>
        transport.applicationLoginPolicies.retrieve(applicationId));
      return requirePolicy(payload, applicationId);
    },

    async save(applicationId, draft, expectedRevision) {
      const payload = await call("save", () =>
        transport.applicationLoginPolicies.update(applicationId, {
          ...draft,
          expectedRevision,
        }));
      return requirePolicy(payload, applicationId);
    },

    async resetToDefaults(applicationId, expectedRevision) {
      const payload = await call("resetToDefaults", () =>
        transport.applicationLoginPolicies.reset(applicationId, expectedRevision));
      return requirePolicy(payload, applicationId);
    },
  };
}

let defaultService: ApplicationLoginPolicyService | null = null;

/** Shared service backed by the portal's generated IAM backend client. */
export function getApplicationLoginPolicyService(): ApplicationLoginPolicyService {
  if (!defaultService) {
    const client = getSdkworkAppbaseBackendSdkClient();
    const api = client.iam.applicationLoginPolicies;
    defaultService = createApplicationLoginPolicyService({
      applicationLoginPolicies: {
        reset: async (applicationId, expectedRevision) => {
          await api.delete(applicationId, { expectedRevision: String(expectedRevision) });
          return applyGlobalPolicyWhenUnconfigured(
            unconfiguredPolicyRecord(applicationId),
            applicationId,
          );
        },
        retrieve: async (applicationId) =>
          applyGlobalPolicyWhenUnconfigured(
            await api.retrieve(applicationId),
            applicationId,
          ),
        update: (applicationId, body) =>
          api.update(applicationId, body as Parameters<typeof api.update>[1]),
      },
    });
  }
  return defaultService;
}

/** Test/extension seam: drop the cached default service. */
export function resetApplicationLoginPolicyService(): void {
  defaultService = null;
}

/* ------------------------------- validation -------------------------------- */

/** Pure draft validation; returns an issue code the page maps to copy. */
export function validateLoginPolicyDraft(
  draft: ApplicationLoginPolicyDraft,
): "login-channel-required" | null {
  if (!draft.personalLoginEnabled && !draft.enterpriseLoginEnabled) {
    return "login-channel-required";
  }
  return null;
}

/** True when both registration channels are closed (invite/SSO-only onboarding). */
export function isRegistrationFullyClosed(draft: ApplicationLoginPolicyDraft): boolean {
  return !draft.personalRegistrationEnabled && !draft.enterpriseRegistrationEnabled;
}

/* --------------------------------- mapping --------------------------------- */

export function mapApplicationLoginPolicy(
  value: unknown,
  applicationIdFallback: string,
): ApplicationLoginPolicyRecord | undefined {
  const record = unwrapItem(value);
  const applicationId = readString(record, "applicationId") || applicationIdFallback;
  if (!applicationId) {
    return undefined;
  }
  return {
    applicationId,
    configured: readBoolean(record, "configured", true),
    enterpriseLoginEnabled: readBoolean(record, "enterpriseLoginEnabled", true),
    enterpriseRegistrationEnabled: readBoolean(
      record,
      "enterpriseRegistrationEnabled",
      true,
    ),
    extensions: readRecord(record, "extensions"),
    personalLoginEnabled: readBoolean(record, "personalLoginEnabled", true),
    personalRegistrationEnabled: readBoolean(record, "personalRegistrationEnabled", true),
    revision: readNumber(record, "revision") ?? 0,
    ...(readString(record, "updatedAt") ? { updatedAt: readString(record, "updatedAt") } : {}),
    ...(readString(record, "updatedBy") ? { updatedBy: readString(record, "updatedBy") } : {}),
  };
}

/**
 * For an application without its own row, shows the effective global policy
 * instead of the all-open deployment fallback. This keeps the configuration
 * page honest about what the application actually follows while preserving
 * `configured: false` so saving can still establish an override.
 */
export function applyGlobalLoginPolicyWhenUnconfigured(
  value: unknown,
  applicationId: string,
  globalAccountScopePolicy: unknown,
): ApplicationLoginPolicyRecord | undefined {
  const policy = mapApplicationLoginPolicy(value, applicationId);
  if (!policy || policy.configured) {
    return policy;
  }
  const scope = asRecord(globalAccountScopePolicy);
  if (!hasAccountScopePolicy(scope)) {
    return policy;
  }
  return {
    ...policy,
    enterpriseLoginEnabled: readBoolean(
      scope,
      "enterpriseLoginEnabled",
      policy.enterpriseLoginEnabled,
    ),
    enterpriseRegistrationEnabled: readBoolean(
      scope,
      "enterpriseRegistrationEnabled",
      policy.enterpriseRegistrationEnabled,
    ),
    personalLoginEnabled: readBoolean(
      scope,
      "personalLoginEnabled",
      policy.personalLoginEnabled,
    ),
    personalRegistrationEnabled: readBoolean(
      scope,
      "personalRegistrationEnabled",
      policy.personalRegistrationEnabled,
    ),
  };
}

async function applyGlobalPolicyWhenUnconfigured(
  value: unknown,
  applicationId: string,
): Promise<unknown> {
  const policy = mapApplicationLoginPolicy(value, applicationId);
  if (!policy || policy.configured) {
    return value;
  }
  try {
    const result = await getCloudRouterAppSdkClient().iam.auth.runtime.retrieve();
    const record = asRecord(result);
    const data = asRecord(record.data);
    const globalScope = hasAccountScopePolicy(asRecord(data.accountScopePolicy))
      ? data.accountScopePolicy
      : record.accountScopePolicy;
    return applyGlobalLoginPolicyWhenUnconfigured(value, applicationId, globalScope) ?? value;
  } catch {
    // The deployment-default all-open display remains; the backend still
    // enforces the actual global policy on every login attempt.
    return value;
  }
}

function hasAccountScopePolicy(record: Record<string, unknown>): boolean {
  return [
    "personalLoginEnabled",
    "enterpriseLoginEnabled",
    "personalRegistrationEnabled",
    "enterpriseRegistrationEnabled",
  ].some((key) => typeof record[key] === "boolean");
}

function unconfiguredPolicyRecord(applicationId: string): ApplicationLoginPolicyRecord {
  return {
    applicationId,
    configured: false,
    enterpriseLoginEnabled: true,
    enterpriseRegistrationEnabled: true,
    extensions: {},
    personalLoginEnabled: true,
    personalRegistrationEnabled: true,
    revision: 0,
  };
}

function requirePolicy(value: unknown, applicationId: string): ApplicationLoginPolicyRecord {
  const policy = mapApplicationLoginPolicy(value, applicationId);
  if (!policy) {
    throw new ApplicationLoginPolicyError("unknown", "application login policy response is missing");
  }
  return policy;
}

/* -------------------------------- failures --------------------------------- */

export function classifyApplicationLoginPolicyError(
  error: unknown,
): ApplicationLoginPolicyErrorKind {
  if (error instanceof ApplicationLoginPolicyError) {
    return error.kind;
  }
  const record = asRecord(error);
  const status = readNumber(record, "status", "statusCode");
  if (status === 401) {
    return "unauthorized";
  }
  if (status === 403) {
    return "forbidden";
  }
  if (status === 409) {
    return "conflict";
  }
  if (status === 400 || status === 422) {
    return "validation";
  }
  if (status === 501 || status === 502 || status === 503 || status === 504) {
    return "unavailable";
  }
  const message = readString(record, "message", "detail", "title").toLowerCase();
  if (
    message.includes("failed to fetch")
    || message.includes("networkerror")
    || message.includes("network error")
    || message.includes("timeout")
    || message.includes("offline")
  ) {
    return "unavailable";
  }
  return "unknown";
}

export function isApplicationLoginPolicyConflict(error: unknown): boolean {
  return classifyApplicationLoginPolicyError(error) === "conflict";
}

export function isApplicationLoginPolicyForbidden(error: unknown): boolean {
  const kind = classifyApplicationLoginPolicyError(error);
  return kind === "forbidden" || kind === "unauthorized";
}

export function isApplicationLoginPolicyUnavailable(error: unknown): boolean {
  return classifyApplicationLoginPolicyError(error) === "unavailable";
}

function call<T>(operation: string, run: () => Promise<T>): Promise<T> {
  return run().catch((error: unknown) => {
    throw normalizeError(operation, error);
  });
}

function normalizeError(operation: string, error: unknown): ApplicationLoginPolicyError {
  if (error instanceof ApplicationLoginPolicyError) {
    return error;
  }
  const record = asRecord(error);
  const status = readNumber(record, "status", "statusCode");
  const kind = classifyApplicationLoginPolicyError(error);
  const message = readString(record, "message", "detail", "title")
    || `${operation} failed`;
  return new ApplicationLoginPolicyError(kind, message, status);
}

/* --------------------------------- helpers --------------------------------- */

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

function readRecord(record: Record<string, unknown>, key: string): Record<string, unknown> {
  const value = record[key];
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(record: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string") {
      return value;
    }
  }
  return "";
}

function readBoolean(record: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const value = record[key];
  return typeof value === "boolean" ? value : fallback;
}

function readNumber(record: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === "string" && value.trim() !== "") {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return undefined;
}
