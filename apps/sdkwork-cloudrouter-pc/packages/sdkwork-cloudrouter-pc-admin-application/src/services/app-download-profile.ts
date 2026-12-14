import { getSdkworkAppstoreBackendSdkClient } from "@sdkwork/cloudroutes-pc-commons/runtime";

import {
  emptyAppDownloadProfile,
  type AppDownloadProfile,
  type AppDownloadProfileInput,
  type MiniProgramPlatformCode,
  MINIPROGRAM_PLATFORM_CODES,
  validateAppDownloadProfileInput,
} from "../types/app-download-profile";

/**
 * App Store backend transport seam for the download profile.
 *
 * Structural rather than the generated class so tests can pass a double; the
 * generated method unwraps `data.item`, so both a bare profile and the full
 * envelope are accepted by the mapper.
 */
export interface DownloadProfileTransport {
  applications: {
    appstore: {
      applications: {
        downloadProfile: {
          retrieve(appId: string): Promise<unknown>;
          update(
            appId: string,
            body: Record<string, unknown>,
            params: { idempotencyKey: string },
          ): Promise<unknown>;
        };
      };
    };
  };
}

export type AppDownloadProfileErrorKind =
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "validation"
  | "unavailable"
  | "unknown";

export class AppDownloadProfileServiceError extends Error {
  readonly kind: AppDownloadProfileErrorKind;
  readonly status?: number;

  constructor(kind: AppDownloadProfileErrorKind, message: string, status?: number) {
    super(message);
    this.name = "AppDownloadProfileServiceError";
    this.kind = kind;
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export interface AppDownloadProfileService {
  /**
   * Read the stored profile; an unconfigured application resolves to an empty
   * profile (`version` 0) so the drawer can render an actionable form.
   */
  retrieve(appId: string): Promise<AppDownloadProfile>;
  /** Replace both targets atomically and return the stored profile. */
  save(appId: string, input: AppDownloadProfileInput): Promise<AppDownloadProfile>;
}

export function createAppDownloadProfileService(
  transport: DownloadProfileTransport,
): AppDownloadProfileService {
  const api = transport.applications.appstore.applications.downloadProfile;

  return {
    async retrieve(appId) {
      const identity = appId.trim();
      if (!identity) {
        throw new AppDownloadProfileServiceError("validation", "appId is required");
      }
      const payload = await call("retrieve", () => api.retrieve(identity));
      return mapProfile(payload, identity);
    },

    async save(appId, input) {
      const identity = appId.trim();
      if (!identity) {
        throw new AppDownloadProfileServiceError("validation", "appId is required");
      }
      const issues = validateAppDownloadProfileInput(input);
      if (issues.length > 0) {
        throw new AppDownloadProfileServiceError(
          "validation",
          `invalid download settings: ${issues.map((issue) => issue.code).join(", ")}`,
        );
      }
      const body = {
        mobileAppQrUrl: input.mobileAppQrUrl.trim(),
        miniprogramQrUrl: input.miniprogramQrUrl.trim(),
        miniprogramPlatformCode: input.miniprogramPlatformCode.trim(),
      };
      const payload = await call("update", () =>
        api.update(identity, body, { idempotencyKey: createIdempotencyKey() }),
      );
      return mapProfile(payload, identity);
    },
  };
}

let defaultService: AppDownloadProfileService | null = null;

export function getAppDownloadProfileService(): AppDownloadProfileService {
  if (!defaultService) {
    defaultService = createAppDownloadProfileService(
      getSdkworkAppstoreBackendSdkClient() as unknown as DownloadProfileTransport,
    );
  }
  return defaultService;
}

export function resetAppDownloadProfileService(): void {
  defaultService = null;
}

export function isAppDownloadProfileForbidden(error: unknown): boolean {
  return error instanceof AppDownloadProfileServiceError
    && (error.kind === "forbidden" || error.kind === "unauthorized");
}

export function isAppDownloadProfileUnavailable(error: unknown): boolean {
  return error instanceof AppDownloadProfileServiceError
    && (error.kind === "unavailable" || error.kind === "unknown");
}

/** Mint one idempotency key per save attempt. */
function createIdempotencyKey(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  return `download-profile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function mapProfile(payload: unknown, appId: string): AppDownloadProfile {
  const record = asRecord(payload);
  const data = asRecord(record.data);
  const item = asRecord(record.item ?? data.item);
  const source = Object.keys(item).length > 0 ? item : Object.keys(data).length > 0 ? data : record;
  if (Object.keys(source).length === 0) {
    return emptyAppDownloadProfile(appId);
  }
  const mobileAppQrUrl = readString(source.mobileAppQrUrl ?? source.mobile_app_qr_url);
  const miniprogramQrUrl = readString(source.miniprogramQrUrl ?? source.miniprogram_qr_url);
  const platform = readString(source.miniprogramPlatformCode ?? source.miniprogram_platform_code);
  const updatedBy = readString(source.updatedBy ?? source.updated_by);
  const updatedAt = readString(source.updatedAt ?? source.updated_at);
  const version = readNumber(source.version) ?? 0;
  return {
    appId: readString(source.appId ?? source.app_id) ?? appId,
    ...(mobileAppQrUrl ? { mobileAppQrUrl } : {}),
    ...(miniprogramQrUrl ? { miniprogramQrUrl } : {}),
    ...(platform && MINIPROGRAM_PLATFORM_CODES.includes(platform as MiniProgramPlatformCode)
      ? { miniprogramPlatformCode: platform as MiniProgramPlatformCode }
      : {}),
    ...(updatedBy ? { updatedBy } : {}),
    version,
    ...(updatedAt ? { updatedAt } : {}),
  };
}

async function call<T>(operation: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const record = asRecord(error);
    const status = readNumber(record.status ?? record.statusCode ?? record.status_code);
    const detail = readString(record.detail ?? record.message) ?? `${operation} failed`;
    if (status === 401) {
      throw new AppDownloadProfileServiceError("unauthorized", detail, status);
    }
    if (status === 403) {
      throw new AppDownloadProfileServiceError("forbidden", detail, status);
    }
    if (status === 404) {
      throw new AppDownloadProfileServiceError("not-found", detail, status);
    }
    if (status === 400 || status === 422) {
      throw new AppDownloadProfileServiceError("validation", detail, status);
    }
    if (status === 429 || status === 502 || status === 503 || status === 504) {
      throw new AppDownloadProfileServiceError("unavailable", detail, status);
    }
    throw new AppDownloadProfileServiceError("unknown", detail, status);
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? value as Record<string, unknown> : {};
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function readNumber(value: unknown): number | undefined {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}
