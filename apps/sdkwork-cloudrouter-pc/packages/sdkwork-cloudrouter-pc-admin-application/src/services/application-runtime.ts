import {
  getCloudRouterBackendSdkClient,
  readApiRecord,
  readMediaResourceUrl,
  readString,
  toExternalUrlMediaResource,
  toSdkMediaResource,
  type CloudRouterSdkMediaResource,
} from "@sdkwork/cloudroutes-pc-commons/runtime";

/**
 * Application runtime configuration editor boundary.
 *
 * The application configuration page edits one product application's public
 * runtime document through the admin app-settings API
 * (`GET|PATCH /backend/v3/api/system/app/settings?app_id=...`). Clients read the
 * matching public document from `GET /app/v3/api/system/app/runtime?app_id=...`
 * on first paint (application name, brand icon/logo, filing information,
 * feature switches and SEO metadata).
 * This service is the single mapping between the console form and the
 * generated backend settings SDK:
 *
 * - text fields are sent verbatim after trimming;
 * - an untouched media URL is omitted, so a stored Drive reference (whose
 *   read URL is not an external image URL) is never rewritten by a save;
 * - changing a media URL writes a public external-url media resource and
 *   clearing it writes the backend's "cleared" media shape.
 */

export interface ApplicationRuntimeForm {
  siteName: string;
  shortName: string;
  description: string;
  logoUrl: string;
  iconUrl: string;
  faviconUrl: string;
  brandColor: string;
  accentColor: string;
  icpRecordNumber: string;
  icpRecordUrl: string;
  policeRecordNumber: string;
  policeRecordUrl: string;
  seoTitle: string;
  seoDescription: string;
  supportUrl: string;
  docsUrl: string;
  privacyUrl: string;
  termsUrl: string;
  footerCopyright: string;
  /** Whether clients expose the membership/token-plan commerce surface. */
  membershipEnabled: boolean;
}

export type ApplicationRuntimeField = keyof ApplicationRuntimeForm;

export type ApplicationRuntimeValidationReason =
  | "required"
  | "length"
  | "color"
  | "url"
  | "control";

export interface ApplicationRuntimeValidationIssue {
  field: ApplicationRuntimeField;
  reason: ApplicationRuntimeValidationReason;
}

export interface ApplicationRuntimeService {
  retrieve(appId: string): Promise<ApplicationRuntimeForm>;
  /**
   * Saves the edited runtime document. `previous` is the form the editor
   * loaded; it is what lets an unchanged media URL leave the stored resource
   * alone while a cleared URL sends the explicit clear shape.
   */
  save(
    appId: string,
    input: ApplicationRuntimeForm,
    previous: ApplicationRuntimeForm,
  ): Promise<ApplicationRuntimeForm>;
}

/** Mirrors the backend `SiteSettings::default()` public runtime values. */
export const DEFAULT_APPLICATION_RUNTIME: ApplicationRuntimeForm = {
  siteName: "Cloud Router",
  shortName: "Cloud Router",
  description: "Unified AI gateway and model routing platform.",
  logoUrl: "",
  iconUrl: "",
  faviconUrl: "",
  brandColor: "#0f172a",
  accentColor: "#e9583f",
  icpRecordNumber: "",
  icpRecordUrl: "",
  policeRecordNumber: "",
  policeRecordUrl: "",
  seoTitle: "Cloud Router",
  seoDescription: "Unified AI gateway and model routing platform.",
  supportUrl: "",
  docsUrl: "/docs",
  privacyUrl: "/privacy",
  termsUrl: "/terms",
  footerCopyright: "Cloud Router. All rights reserved.",
  membershipEnabled: true,
};

const MAX_TEXT_LENGTH: Partial<Record<ApplicationRuntimeField, number>> = {
  siteName: 255,
  shortName: 255,
  description: 4096,
  logoUrl: 2048,
  iconUrl: 2048,
  faviconUrl: 2048,
  brandColor: 32,
  accentColor: 32,
  icpRecordNumber: 255,
  icpRecordUrl: 2048,
  policeRecordNumber: 255,
  policeRecordUrl: 2048,
  seoTitle: 255,
  seoDescription: 4096,
  supportUrl: 2048,
  docsUrl: 2048,
  privacyUrl: 2048,
  termsUrl: 2048,
  footerCopyright: 4096,
};

const COLOR_FIELDS: ReadonlySet<ApplicationRuntimeField> = new Set([
  "brandColor",
  "accentColor",
]);
const MEDIA_URL_FIELDS: ReadonlySet<ApplicationRuntimeField> = new Set([
  "logoUrl",
  "iconUrl",
  "faviconUrl",
]);
const LINK_URL_FIELDS: ReadonlySet<ApplicationRuntimeField> = new Set([
  "icpRecordUrl",
  "policeRecordUrl",
  "supportUrl",
  "docsUrl",
  "privacyUrl",
  "termsUrl",
]);
const HEX_COLOR = /^#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?$/u;

/**
 * Maps the generated backend settings response into the editor form.
 * Unknown or missing fields fall back to the backend defaults, matching the
 * runtime endpoint's fallback for a deployment that never saved settings.
 */
export function toApplicationRuntimeForm(record: unknown): ApplicationRuntimeForm {
  const source = readApiRecord(record);
  return {
    siteName: readString(source, "siteName", DEFAULT_APPLICATION_RUNTIME.siteName),
    shortName: readString(source, "shortName", DEFAULT_APPLICATION_RUNTIME.shortName),
    description: readString(source, "description", DEFAULT_APPLICATION_RUNTIME.description),
    logoUrl: readMediaResourceUrl(source.logo),
    iconUrl: readMediaResourceUrl(source.icon),
    faviconUrl: readMediaResourceUrl(source.favicon),
    brandColor: readString(source, "brandColor", DEFAULT_APPLICATION_RUNTIME.brandColor),
    accentColor: readString(source, "accentColor", DEFAULT_APPLICATION_RUNTIME.accentColor),
    icpRecordNumber: readString(source, "icpRecordNumber", ""),
    icpRecordUrl: readString(source, "icpRecordUrl", ""),
    policeRecordNumber: readString(source, "policeRecordNumber", ""),
    policeRecordUrl: readString(source, "policeRecordUrl", ""),
    seoTitle: readString(source, "seoTitle", DEFAULT_APPLICATION_RUNTIME.seoTitle),
    seoDescription: readString(source, "seoDescription", DEFAULT_APPLICATION_RUNTIME.seoDescription),
    supportUrl: readString(source, "supportUrl", DEFAULT_APPLICATION_RUNTIME.supportUrl),
    docsUrl: readString(source, "docsUrl", DEFAULT_APPLICATION_RUNTIME.docsUrl),
    privacyUrl: readString(source, "privacyUrl", DEFAULT_APPLICATION_RUNTIME.privacyUrl),
    termsUrl: readString(source, "termsUrl", DEFAULT_APPLICATION_RUNTIME.termsUrl),
    footerCopyright: readString(source, "footerCopyright", DEFAULT_APPLICATION_RUNTIME.footerCopyright),
    membershipEnabled: readBoolean(
      source,
      "membershipEnabled",
      DEFAULT_APPLICATION_RUNTIME.membershipEnabled,
    ),
  };
}

function readBoolean(
  source: Record<string, unknown>,
  key: string,
  fallback: boolean,
): boolean {
  const value = source[key];
  return typeof value === "boolean" ? value : fallback;
}

/**
 * Validates the editor form against the backend normalization rules, so a
 * save never fails with an opaque 400 and the operator sees the field.
 * Returns the first issue, or `null` when the form can be submitted.
 */
export function validateApplicationRuntimeForm(
  form: ApplicationRuntimeForm,
): ApplicationRuntimeValidationIssue | null {
  const fields = Object.keys(form) as ApplicationRuntimeField[];
  for (const field of fields) {
    const raw = form[field];
    if (typeof raw === "boolean") {
      continue;
    }
    const value = raw.trim();
    const maxLength = MAX_TEXT_LENGTH[field];
    if (field === "siteName" && value === "") {
      return { field, reason: "required" };
    }
    if (maxLength !== undefined && [...value].length > maxLength) {
      return { field, reason: "length" };
    }
    if (/[\u0000-\u001F\u007F]/u.test(value)) {
      return { field, reason: "control" };
    }
    if (COLOR_FIELDS.has(field) && !HEX_COLOR.test(value)) {
      return { field, reason: "color" };
    }
    if (LINK_URL_FIELDS.has(field) && !isValidPublicUrl(value, false)) {
      return { field, reason: "url" };
    }
    if (MEDIA_URL_FIELDS.has(field) && !isValidPublicUrl(value, true)) {
      return { field, reason: "url" };
    }
  }
  return null;
}

function isValidPublicUrl(value: string, allowDataImage: boolean): boolean {
  if (value === "") {
    return true;
  }
  if (/\s/u.test(value)) {
    return false;
  }
  if (value.startsWith("/")) {
    return true;
  }
  if (value.startsWith("https://") || value.startsWith("http://")) {
    return true;
  }
  return allowDataImage && value.startsWith("data:image/");
}

/** Builds the PATCH payload; exported for the mapping tests. */
export function buildApplicationRuntimeUpdate(
  input: ApplicationRuntimeForm,
  previous: ApplicationRuntimeForm,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    siteName: input.siteName.trim(),
    shortName: input.shortName.trim(),
    description: input.description.trim(),
    brandColor: input.brandColor.trim(),
    accentColor: input.accentColor.trim(),
    icpRecordNumber: input.icpRecordNumber.trim(),
    icpRecordUrl: input.icpRecordUrl.trim(),
    policeRecordNumber: input.policeRecordNumber.trim(),
    policeRecordUrl: input.policeRecordUrl.trim(),
    seoTitle: input.seoTitle.trim(),
    seoDescription: input.seoDescription.trim(),
    supportUrl: input.supportUrl.trim(),
    docsUrl: input.docsUrl.trim(),
    privacyUrl: input.privacyUrl.trim(),
    termsUrl: input.termsUrl.trim(),
    footerCopyright: input.footerCopyright.trim(),
    membershipEnabled: input.membershipEnabled,
  };
  for (const [field, key] of [
    ["logoUrl", "logo"],
    ["iconUrl", "icon"],
    ["faviconUrl", "favicon"],
  ] as const) {
    const media = buildMediaUpdate(input[field], previous[field]);
    if (media !== undefined) {
      payload[key] = media;
    }
  }
  return payload;
}

function buildMediaUpdate(
  nextUrl: string,
  previousUrl: string,
): CloudRouterSdkMediaResource | undefined {
  const next = nextUrl.trim();
  if (next === previousUrl.trim()) {
    return undefined;
  }
  if (next === "") {
    return { kind: "image", source: "external_url", publicUrl: "" };
  }
  return toSdkMediaResource(toExternalUrlMediaResource(next, "image"), "applicationRuntime.media");
}

function createSdkApplicationRuntimeService(): ApplicationRuntimeService {
  const client = () => getCloudRouterBackendSdkClient();
  return {
    async retrieve(appId: string): Promise<ApplicationRuntimeForm> {
      const result = await client().system.app.settings.retrieve({ appId });
      return toApplicationRuntimeForm(result);
    },
    async save(
      appId: string,
      input: ApplicationRuntimeForm,
      previous: ApplicationRuntimeForm,
    ): Promise<ApplicationRuntimeForm> {
      const payload = buildApplicationRuntimeUpdate(input, previous);
      const result = await client().system.app.settings.update(
        payload as Parameters<ReturnType<typeof client>["system"]["app"]["settings"]["update"]>[0],
        { appId },
      );
      return toApplicationRuntimeForm(result);
    },
  };
}

let runtimeService: ApplicationRuntimeService | undefined;

/** Returns the shared backend-SDK-backed runtime settings service. */
export function getApplicationRuntimeService(): ApplicationRuntimeService {
  runtimeService ??= createSdkApplicationRuntimeService();
  return runtimeService;
}

/** Test seam: replace or clear the shared service instance. */
export function setApplicationRuntimeService(service: ApplicationRuntimeService | undefined): void {
  runtimeService = service;
}
