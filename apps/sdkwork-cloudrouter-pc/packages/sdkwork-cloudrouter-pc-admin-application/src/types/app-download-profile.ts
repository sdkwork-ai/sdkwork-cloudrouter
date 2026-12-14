/**
 * Operator download settings of one application.
 *
 * The storefront download detail page (`/app/{appId}` on the SDKWork App Store)
 * renders a mobile-app code and a mini-program code. Their two scan targets are
 * operator input owned by appstore (`appstore_application_download_profile`)
 * and edited here; this console only transports them.
 */

/** Mini-program platforms the storefront can name. */
export const MINIPROGRAM_PLATFORM_CODES = ["wechat", "alipay", "douyin", "qq"] as const;

export type MiniProgramPlatformCode = (typeof MINIPROGRAM_PLATFORM_CODES)[number];

/** One stored download profile as the operator console reads it. */
export interface AppDownloadProfile {
  appId: string;
  /** Absolute http(s) target of the mobile-app code; absent when cleared. */
  mobileAppQrUrl?: string;
  /** Absolute http(s) target of the mini-program code; absent when cleared. */
  miniprogramQrUrl?: string;
  /** Named mini-program platform of `miniprogramQrUrl`. */
  miniprogramPlatformCode?: MiniProgramPlatformCode;
  /** Operator subject of the last write. */
  updatedBy?: string;
  /** Optimistic concurrency token; 0 means the profile was never written. */
  version: number;
  updatedAt?: string;
}

/** Editable form state; numbers and empties stay strings while typing. */
export interface AppDownloadProfileInput {
  mobileAppQrUrl: string;
  miniprogramQrUrl: string;
  miniprogramPlatformCode: MiniProgramPlatformCode | "";
}

export type AppDownloadProfileIssueCode =
  | "mobile-qr-invalid"
  | "miniprogram-qr-invalid"
  | "miniprogram-platform-invalid"
  | "miniprogram-platform-requires-url";

/** One validation issue attributed to a field of the form. */
export interface AppDownloadProfileIssue {
  code: AppDownloadProfileIssueCode;
  field: keyof AppDownloadProfileInput;
}

/** Longest accepted scan target, matching the backend column contract. */
const MAX_TARGET_LENGTH = 2048;

function isAbsoluteHttpUrl(value: string): boolean {
  if (value.length > MAX_TARGET_LENGTH) {
    return false;
  }
  if (/\s/u.test(value)) {
    return false;
  }
  return /^https?:\/\/[^\s]+$/iu.test(value);
}

/**
 * Validate the editable profile before dispatch.
 *
 * Both targets may be empty (that clears the code). A non-empty target must be
 * an absolute http(s) URL because the storefront renders it as a scannable
 * code, and a named mini-program platform needs a mini-program target.
 * @param input - current form state.
 * @returns every issue found; an empty array means the input may be saved.
 */
export function validateAppDownloadProfileInput(
  input: AppDownloadProfileInput,
): AppDownloadProfileIssue[] {
  const issues: AppDownloadProfileIssue[] = [];
  const mobile = input.mobileAppQrUrl.trim();
  const miniprogram = input.miniprogramQrUrl.trim();
  if (mobile && !isAbsoluteHttpUrl(mobile)) {
    issues.push({ code: "mobile-qr-invalid", field: "mobileAppQrUrl" });
  }
  if (miniprogram && !isAbsoluteHttpUrl(miniprogram)) {
    issues.push({ code: "miniprogram-qr-invalid", field: "miniprogramQrUrl" });
  }
  const platform = input.miniprogramPlatformCode.trim();
  if (platform && !MINIPROGRAM_PLATFORM_CODES.includes(platform as MiniProgramPlatformCode)) {
    issues.push({ code: "miniprogram-platform-invalid", field: "miniprogramPlatformCode" });
  }
  if (platform && !miniprogram) {
    issues.push({ code: "miniprogram-platform-requires-url", field: "miniprogramPlatformCode" });
  }
  return issues;
}

/** Empty profile of an application that has never been configured. */
export function emptyAppDownloadProfile(appId: string): AppDownloadProfile {
  return { appId, version: 0 };
}

/** Copy of the settings rendered by the drawer copy. */
export interface AppDownloadSettingsMessages {
  title: string;
  description: string;
  appLabel: string;
  detailPathLabel: string;
  detailPathHint: string;
  fields: {
    mobileAppQrUrl: { label: string; placeholder: string; hint: string };
    miniprogramQrUrl: { label: string; placeholder: string; hint: string };
    miniprogramPlatformCode: { label: string; none: string; options: Record<MiniProgramPlatformCode, string> };
  };
  status: {
    neverConfigured: string;
    updatedAtTemplate: string;
  };
  actions: {
    cancel: string;
    loading: string;
    save: string;
    saving: string;
    retry: string;
  };
  errors: {
    load: string;
    forbidden: string;
    unavailable: string;
    save: string;
  };
  notices: {
    saved: string;
  };
  issues: Record<AppDownloadProfileIssueCode, string>;
}
