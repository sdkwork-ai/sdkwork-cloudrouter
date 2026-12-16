import type {
  AdminSiteSettingsResponse,
  AdminSiteSettingsUpdateRequest,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { getCloudRouterBackendSdkClient } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import {
  FOOTER_SECTIONS,
  SOCIAL_PLATFORMS,
  createDefaultFooterSectionSwitches,
  createDefaultSocialPlatformLinks,
  socialPlatformFieldNames,
  type FooterSectionSwitches,
  type SocialPlatformCode,
  type SocialPlatformLinks,
} from '@sdkwork/cloudroutes-pc-commons/footer-settings';
import {
  createDefaultAdminModuleSettings,
  normalizeAdminModuleSettings,
  toAdminModuleSettingsPayload,
  type AdminModuleSettings,
} from '@sdkwork/cloudroutes-pc-commons/admin-modules';
import {
  createDefaultHomepageMenuSettings,
  hasHiddenHomepageMenuItems,
  normalizeHomepageMenuSettings,
  toHomepageMenuSettingsPayload,
  type HomepageMenuSettings,
} from '@sdkwork/cloudroutes-pc-commons/homepage-menu';
import {
  ensureSdkworkApiSuccess,
  readApiRecord,
  readMediaResource,
  readMediaResourceUrl,
  toSdkMediaResource,
  type CloudRouterMediaResource,
  type CloudRouterSdkMediaResource,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  SITE_SETTINGS_LOCALES,
  isSiteSettingsLocale,
  type SiteSettingsLocale,
} from './siteSettingsLocales';
import {
  SITE_SETTINGS_I18N_FIELDS,
  siteSettingsI18nFieldFor,
  type SiteSettingsCopyField,
  type SiteSettingsI18nField,
  type SiteSettingsI18nMap,
} from './siteSettingsI18nFields';
import {
  createDefaultHomeContentForm,
  readDownloadCatalogText,
  readHomeContentForm,
  toDownloadsPayload,
  toHomeContentPayload,
  type HomeContentForm,
} from './siteContentFields';

export { SITE_SETTINGS_LOCALES, isSiteSettingsLocale };
export { SITE_SETTINGS_I18N_FIELDS, siteSettingsI18nFieldFor };
export type {
  SiteSettingsCopyField,
  SiteSettingsI18nField,
  SiteSettingsI18nMap,
  SiteSettingsLocale,
};
export type { HomeContentForm } from './siteContentFields';

/**
 * The contract spells the follow-us fields as `footerSocial<Platform><Suffix>`. Deriving them
 * from the platform registry means a new platform is a registry entry, not a 24-line diff here —
 * and a typo in the casing is a compile error rather than a field that silently never round-trips.
 */
type SocialFormFields = {
  [K in SocialPlatformCode as `footerSocial${Capitalize<K>}Enabled`]: boolean;
} & {
  [K in SocialPlatformCode as `footerSocial${Capitalize<K>}Url`]: string;
};

type MediaBackedKeys =
  | 'logo'
  | 'icon'
  | 'favicon'
  | 'officialAccountQrCode'
  | 'communityGroupQrCode'
  | 'videoChannelQrCode'
  | 'douyinQrCode';

type QrVisibilityKeys =
  | 'officialAccountQrCodeEnabled'
  | 'communityGroupQrCodeEnabled'
  | 'videoChannelQrCodeEnabled'
  | 'douyinQrCodeEnabled';

/**
 * The two contract fields that carry a document rather than a scalar.
 *
 * Both are re-declared on the form with types the generated contract cannot express: the contract
 * spells them `Record<string, JsonValue>`, which would let any control write any shape into the
 * payload. `homepage` becomes the console's flat editor state and `downloads` the canonical JSON
 * text of the catalog, so the compiler — not a reviewer — keeps a control from writing the wrong
 * thing into either document.
 *
 * The homepage header menu is not a separate contract field: it rides inside the same `homepage`
 * document as `menu`, so it is modelled as its own form field (below) and merged back on save
 * rather than added here.
 */
type DocumentBackedKeys = 'homepage' | 'downloads' | 'adminModules';

/**
 * The form owns the maps itself rather than inheriting them as opaque objects: each one is keyed by
 * a supported locale, so the type is what stops the editor from writing a tag the backend rejects.
 * Derived from the pairing table, so there is one list of translated fields, not two.
 */
type I18nBackedKeys = SiteSettingsI18nField;

export type SiteSettingsForm = Omit<
  AdminSiteSettingsResponse,
  MediaBackedKeys | QrVisibilityKeys | I18nBackedKeys | DocumentBackedKeys
> & {
  logo?: CloudRouterMediaResource;
  icon?: CloudRouterMediaResource;
  favicon?: CloudRouterMediaResource;
  officialAccountQrCode?: CloudRouterMediaResource;
  communityGroupQrCode?: CloudRouterMediaResource;
  videoChannelQrCode?: CloudRouterMediaResource;
  douyinQrCode?: CloudRouterMediaResource;
  // The generated contract marks these optional; the form always resolves them to a boolean
  // so the page never has to branch on `undefined`.
  officialAccountQrCodeEnabled: boolean;
  communityGroupQrCodeEnabled: boolean;
  videoChannelQrCodeEnabled: boolean;
  douyinQrCodeEnabled: boolean;
  /** The homepage document, flattened into the controls that edit it. */
  homepage: HomeContentForm;
  /**
   * Which links the public homepage header draws.
   *
   * Stored inside the `homepage` document as `menu`; exposed as its own form field so the header
   * menu gets its own tab and its own dirty counter instead of being buried in the copy form.
   */
  homepageMenu: HomepageMenuSettings;
  /** The download catalog as canonical JSON text; blank means "publish the bundled catalog". */
  downloads: string;
  /** Admin module enablement, header visibility and header order. */
  adminModules: AdminModuleSettings;
} & Record<I18nBackedKeys, SiteSettingsI18nMap> & FooterSectionSwitches & SocialFormFields;

const BASE_DEFAULTS = {
  siteName: 'Cloud Router',
  shortName: 'Cloud Router',
  description: 'Unified AI gateway and model routing platform.',
  logo: undefined,
  icon: undefined,
  favicon: undefined,
  officialAccountQrCode: undefined,
  communityGroupQrCode: undefined,
  videoChannelQrCode: undefined,
  douyinQrCode: undefined,
  // Every follow channel is advertised by default; operators switch off the ones they do
  // not run. The backend seeds the same defaults, so an untouched deployment matches.
  officialAccountQrCodeEnabled: true,
  communityGroupQrCodeEnabled: true,
  videoChannelQrCodeEnabled: true,
  douyinQrCodeEnabled: true,
  brandColor: '#0f172a',
  accentColor: '#e9583f',
  footerCopyright: 'Cloud Router. All rights reserved.',
  icpRecordNumber: '',
  icpRecordUrl: '',
  policeRecordNumber: '',
  policeRecordUrl: '',
  seoTitle: 'Cloud Router',
  seoDescription: 'Unified AI gateway and model routing platform.',
  supportUrl: '',
  docsUrl: '/docs',
  privacyUrl: '/privacy',
  termsUrl: '/terms',
  customCss: '',
  // Both documents start empty, which is the state the landing page already renders: no homepage
  // overrides means the bundled copy publishes, and no catalog means the one checked into the
  // repository publishes. An operator who never touches these tabs changes nothing.
  downloads: '',
  homepage: createDefaultHomeContentForm(),
  // Every bundled header link stays visible, which is exactly what a deployment that never opened
  // this page renders.
  homepageMenu: createDefaultHomepageMenuSettings(),
  adminModules: createDefaultAdminModuleSettings(),
  // No locale starts out translated: an empty map means every language publishes the base copy,
  // which is exactly what a deployment that never opened this page renders.
  siteNameI18n: {},
  shortNameI18n: {},
  descriptionI18n: {},
  seoTitleI18n: {},
  seoDescriptionI18n: {},
  footerCopyrightI18n: {},
};

export const DEFAULT_SITE_SETTINGS: SiteSettingsForm = {
  ...BASE_DEFAULTS,
  ...createDefaultFooterSectionSwitches(),
  ...toSocialFormFields(createDefaultSocialPlatformLinks()),
};

export const SiteSettingsService = {
  async fetchSettings(): Promise<SiteSettingsForm> {
    const result = await getCloudRouterBackendSdkClient().system.site.settings.retrieve();
    ensureSdkworkApiSuccess(result, 'Unable to load site settings');
    return toSiteSettings(readApiRecord(result));
  },

  async updateSettings(input: SiteSettingsForm, previous: SiteSettingsForm = input): Promise<SiteSettingsForm> {
    const result = await getCloudRouterBackendSdkClient().system.site.settings.update(
      toSiteSettingsUpdateRequest(input, previous),
    );
    ensureSdkworkApiSuccess(result, 'Unable to update site settings');
    return toSiteSettings(readApiRecord(result));
  },
};

export function toSiteSettings(record: Record<string, unknown>): SiteSettingsForm {
  return {
    siteName: readString(record, 'siteName', DEFAULT_SITE_SETTINGS.siteName),
    shortName: readString(record, 'shortName', DEFAULT_SITE_SETTINGS.shortName),
    description: readString(record, 'description', DEFAULT_SITE_SETTINGS.description),
    logo: readMediaResource(record.logo),
    icon: readMediaResource(record.icon),
    favicon: readMediaResource(record.favicon),
    officialAccountQrCode: readMediaResource(record.officialAccountQrCode),
    communityGroupQrCode: readMediaResource(record.communityGroupQrCode),
    videoChannelQrCode: readMediaResource(record.videoChannelQrCode),
    douyinQrCode: readMediaResource(record.douyinQrCode),
    officialAccountQrCodeEnabled: readBoolean(record, 'officialAccountQrCodeEnabled', true),
    communityGroupQrCodeEnabled: readBoolean(record, 'communityGroupQrCodeEnabled', true),
    videoChannelQrCodeEnabled: readBoolean(record, 'videoChannelQrCodeEnabled', true),
    douyinQrCodeEnabled: readBoolean(record, 'douyinQrCodeEnabled', true),
    brandColor: readString(record, 'brandColor', DEFAULT_SITE_SETTINGS.brandColor),
    accentColor: readString(record, 'accentColor', DEFAULT_SITE_SETTINGS.accentColor),
    footerCopyright: readString(record, 'footerCopyright', DEFAULT_SITE_SETTINGS.footerCopyright),
    icpRecordNumber: readString(record, 'icpRecordNumber', DEFAULT_SITE_SETTINGS.icpRecordNumber),
    icpRecordUrl: readString(record, 'icpRecordUrl', DEFAULT_SITE_SETTINGS.icpRecordUrl),
    policeRecordNumber: readString(record, 'policeRecordNumber', DEFAULT_SITE_SETTINGS.policeRecordNumber),
    policeRecordUrl: readString(record, 'policeRecordUrl', DEFAULT_SITE_SETTINGS.policeRecordUrl),
    seoTitle: readString(record, 'seoTitle', DEFAULT_SITE_SETTINGS.seoTitle),
    seoDescription: readString(record, 'seoDescription', DEFAULT_SITE_SETTINGS.seoDescription),
    supportUrl: readString(record, 'supportUrl', DEFAULT_SITE_SETTINGS.supportUrl),
    docsUrl: readString(record, 'docsUrl', DEFAULT_SITE_SETTINGS.docsUrl),
    privacyUrl: readString(record, 'privacyUrl', DEFAULT_SITE_SETTINGS.privacyUrl),
    termsUrl: readString(record, 'termsUrl', DEFAULT_SITE_SETTINGS.termsUrl),
    customCss: readString(record, 'customCss', DEFAULT_SITE_SETTINGS.customCss),
    homepage: readHomeContentForm(record.homepage),
    homepageMenu: readHomepageMenuSettings(record.homepage),
    downloads: readDownloadCatalogText(record.downloads),
    adminModules: normalizeAdminModuleSettings(record.adminModules),
    ...readFooterFields(record),
    ...readI18nFields(record),
  };
}

/**
 * Reads the header-menu document out of the homepage payload.
 *
 * A payload written before the menu existed, or one an operator hand-edited into an unexpected
 * shape, resolves to every bundled link — the header can lose configuration, never its navigation.
 */
export function readHomepageMenuSettings(homepage: unknown): HomepageMenuSettings {
  const document = homepage && typeof homepage === 'object' && !Array.isArray(homepage)
    ? (homepage as Record<string, unknown>)
    : undefined;
  return normalizeHomepageMenuSettings(document?.menu);
}

/**
 * Reads the six per-locale override maps off a response payload.
 *
 * Unsupported locale keys and blank values are dropped rather than surfaced, mirroring the
 * backend's own normalization: a blank override publishes the base copy, so keeping it in the
 * form would make the editor claim a translation that never renders.
 */
function readI18nFields(
  record: Record<string, unknown>,
): Record<SiteSettingsI18nField, SiteSettingsI18nMap> {
  const fields = {} as Record<SiteSettingsI18nField, SiteSettingsI18nMap>;
  for (const { i18nField } of SITE_SETTINGS_I18N_FIELDS) {
    fields[i18nField] = readI18nMap(record[i18nField]);
  }
  return fields;
}

function readI18nMap(value: unknown): SiteSettingsI18nMap {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }
  const map: SiteSettingsI18nMap = {};
  for (const [tag, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!isSiteSettingsLocale(tag) || typeof entry !== 'string') {
      continue;
    }
    const trimmed = entry.trim();
    if (trimmed.length > 0) {
      map[tag] = trimmed;
    }
  }
  return map;
}

/**
 * Reads the footer region switches and the follow-us field pairs off a response payload.
 *
 * An absent switch means the payload predates the field. Regions all rendered before they became
 * switchable, and the four `defaultEnabled` platforms rendered before they became configurable,
 * so the registry's own defaults are the correct fallback — an operator who never touched the
 * page keeps exactly the footer they had.
 */
function readFooterFields(
  record: Record<string, unknown>,
): FooterSectionSwitches & SocialFormFields {
  const fields: Record<string, string | boolean> = {};
  for (const section of FOOTER_SECTIONS) {
    fields[section.field] = readBoolean(record, section.field, true);
  }
  for (const platform of SOCIAL_PLATFORMS) {
    const names = socialPlatformFieldNames(platform.code);
    fields[names.enabled] = readBoolean(record, names.enabled, platform.defaultEnabled);
    fields[names.url] = readLinkString(record, names.url, platform.defaultUrl);
  }
  return fields as unknown as FooterSectionSwitches & SocialFormFields;
}

/**
 * Reads an operator-editable link, where an **empty string is a stored value** rather than a
 * missing field.
 *
 * `readString` below folds blank into "unset", which is right for optional copy — but applied to
 * a link it makes the form lie: the operator clears a platform's URL, saves, reloads, and the
 * shipped default is back in the input, so the next save silently restores a link they removed.
 * The backend already distinguishes the two (`normalize_social_link_field` stores an empty value),
 * so only a genuinely absent key falls back here.
 */
function readLinkString(record: Record<string, unknown>, key: string, fallback: string): string {
  const value = record[key];
  return typeof value === 'string' ? value.trim() : fallback;
}

function readString(record: Record<string, unknown>, key: string, fallback = ''): string {
  const value = record[key];
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return fallback;
}

function readBoolean(record: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const value = record[key];
  return typeof value === 'boolean' ? value : fallback;
}

/** Flattens the registry's link map into the contract's per-platform field pair. */
function toSocialFormFields(links: SocialPlatformLinks): SocialFormFields {
  const fields: Record<string, string | boolean> = {};
  for (const platform of SOCIAL_PLATFORMS) {
    const names = socialPlatformFieldNames(platform.code);
    const link = links[platform.code];
    fields[names.enabled] = link.enabled;
    fields[names.url] = link.url;
  }
  return fields as SocialFormFields;
}

/**
 * Every footer field is sent on save, including the ones the operator did not touch. The update
 * endpoint applies whichever keys are present, so sending the full set is what keeps a disabled
 * platform from being resurrected by a partial payload.
 */
function pickFooterFields(form: SiteSettingsForm): FooterSectionSwitches & SocialFormFields {
  const fields: Record<string, string | boolean> = {};
  for (const section of FOOTER_SECTIONS) {
    fields[section.field] = form[section.field];
  }
  for (const platform of SOCIAL_PLATFORMS) {
    const names = socialPlatformFieldNames(platform.code);
    const enabledKey = names.enabled as keyof SiteSettingsForm;
    const urlKey = names.url as keyof SiteSettingsForm;
    fields[names.enabled] = form[enabledKey] === true;
    const urlValue = form[urlKey];
    fields[names.url] = typeof urlValue === 'string' ? urlValue : '';
  }
  return fields as unknown as FooterSectionSwitches & SocialFormFields;
}

/**
 * The only "clear" spelling the update contract has for a media field.
 *
 * `AdminSiteSettingsUpdateRequest` types every brand asset as a non-nullable `MediaResource`, a
 * JSON `null` deserializes to "absent" on the service, and an absent key means "leave the stored
 * value alone". So omitting the field can never express removal — which is exactly what the
 * operator's Clear button looked like it did until the next reload put the old logo back.
 *
 * A resource with no reference at all is the one value that survives normalization (the service
 * requires `kind` and `source`) and resolves to `''` on every read path, so the navbar, footer,
 * admin header, auth chrome and favicon fall back to the shipped brand mark. That is the state
 * the operator asked for; the stored record is inert rather than a second logo.
 */
const CLEARED_MEDIA_RESOURCE: CloudRouterSdkMediaResource = {
  kind: 'image',
  source: 'external_url',
  publicUrl: '',
};

/**
 * Builds the PATCH payload for one media field.
 *
 * `previous` is what the field held when the page loaded (or after the last save): a field that
 * never had a reference is simply omitted, so an untouched form keeps the stored document saying
 * "nothing configured" instead of accumulating empty records. A field that *did* have one and was
 * cleared travels as {@link CLEARED_MEDIA_RESOURCE}, because dropping the key would mean "keep the
 * stored logo" and the artwork would come back on the next load.
 */
function toMediaPayload(
  value: CloudRouterMediaResource | undefined,
  previous: CloudRouterMediaResource | undefined,
  fieldName: string,
): CloudRouterSdkMediaResource | undefined {
  const payload = toSdkMediaResource(value, fieldName);
  if (payload) {
    const url = readMediaResourceUrl(value);
    // The publication API returns a node locator. Retain it so the panel switches to the newly
    // published Drive node instead of treating the blank optional fields as a removed logo.
    for (const key of ['publicUrl', 'url', 'uri', 'id'] as const) {
      if (!payload[key]) delete payload[key];
    }
    if (url) payload.uri = url;
    return payload;
  }
  return readMediaResourceUrl(previous) === '' ? undefined : CLEARED_MEDIA_RESOURCE;
}

/**
 * Builds the PATCH payload. Exported so the payload's shape — in particular "every footer field
 * is always present" — can be asserted without standing up an SDK client.
 *
 * `previous` defaults to the submitted form, which means "nothing changed about the media fields";
 * the page passes the last loaded/saved form so a cleared asset is distinguishable from one that
 * was never configured.
 */
export function toSiteSettingsUpdateRequest(
  form: SiteSettingsForm,
  previous: SiteSettingsForm = form,
): AdminSiteSettingsUpdateRequest {
  // Both documents are normalised here rather than by each control: an untouched homepage goes out
  // as `{}` — "publish the bundled copy" — and an empty downloads box as `{}` — "publish the
  // catalog checked into the repository" — so saving the form cannot pin content the operator
  // never authored.
  const homepageDocument = toHomeContentPayload(form.homepage);
  // The header menu rides inside the homepage document. A fully visible menu writes nothing, so
  // the untouched payload stays `{}`; only a deliberate hide is persisted as `menu`.
  if (hasHiddenHomepageMenuItems(form.homepageMenu)) {
    homepageDocument.menu = toHomepageMenuSettingsPayload(form.homepageMenu);
  }
  const homepage = homepageDocument as unknown as AdminSiteSettingsUpdateRequest['homepage'];
  const downloads = toDownloadsPayload(form.downloads) as unknown as AdminSiteSettingsUpdateRequest['downloads'];
  const adminModules = toAdminModuleSettingsPayload(form.adminModules) as unknown as AdminSiteSettingsUpdateRequest['adminModules'];
  return {
    siteName: form.siteName,
    shortName: form.shortName,
    description: form.description,
    logo: toMediaPayload(form.logo, previous.logo, 'siteSettings.logo'),
    icon: toMediaPayload(form.icon, previous.icon, 'siteSettings.icon'),
    favicon: toMediaPayload(form.favicon, previous.favicon, 'siteSettings.favicon'),
    officialAccountQrCode: toMediaPayload(form.officialAccountQrCode, previous.officialAccountQrCode, 'siteSettings.officialAccountQrCode'),
    communityGroupQrCode: toMediaPayload(form.communityGroupQrCode, previous.communityGroupQrCode, 'siteSettings.communityGroupQrCode'),
    videoChannelQrCode: toMediaPayload(form.videoChannelQrCode, previous.videoChannelQrCode, 'siteSettings.videoChannelQrCode'),
    douyinQrCode: toMediaPayload(form.douyinQrCode, previous.douyinQrCode, 'siteSettings.douyinQrCode'),
    officialAccountQrCodeEnabled: form.officialAccountQrCodeEnabled,
    communityGroupQrCodeEnabled: form.communityGroupQrCodeEnabled,
    videoChannelQrCodeEnabled: form.videoChannelQrCodeEnabled,
    douyinQrCodeEnabled: form.douyinQrCodeEnabled,
    brandColor: form.brandColor,
    accentColor: form.accentColor,
    footerCopyright: form.footerCopyright,
    icpRecordNumber: form.icpRecordNumber,
    icpRecordUrl: form.icpRecordUrl,
    policeRecordNumber: form.policeRecordNumber,
    policeRecordUrl: form.policeRecordUrl,
    seoTitle: form.seoTitle,
    seoDescription: form.seoDescription,
    supportUrl: form.supportUrl,
    docsUrl: form.docsUrl,
    privacyUrl: form.privacyUrl,
    termsUrl: form.termsUrl,
    customCss: form.customCss,
    homepage,
    downloads,
    adminModules,
    ...pickFooterFields(form),
    ...pickI18nFields(form),
  };
}

/**
 * Builds the translation half of the payload.
 *
 * Like the footer fields, every map is sent on every save: the endpoint replaces whichever maps
 * are present, so sending the full set is what lets an operator clear one language's override
 * without that locale being resurrected from the stored payload.
 *
 * Blank entries are dropped rather than sent as empty strings — "no override" and "override to
 * nothing" are the same state on the backend, and only the former keeps the base copy published.
 */
function pickI18nFields(
  form: SiteSettingsForm,
): Record<SiteSettingsI18nField, Record<string, string>> {
  const fields = {} as Record<SiteSettingsI18nField, Record<string, string>>;
  for (const { i18nField } of SITE_SETTINGS_I18N_FIELDS) {
    const payload: Record<string, string> = {};
    for (const locale of SITE_SETTINGS_LOCALES) {
      const value = form[i18nField][locale]?.trim();
      if (value) {
        payload[locale] = value;
      }
    }
    fields[i18nField] = payload;
  }
  return fields;
}
