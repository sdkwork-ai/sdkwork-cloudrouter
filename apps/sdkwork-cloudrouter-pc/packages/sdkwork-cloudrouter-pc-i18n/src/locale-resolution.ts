import {
  defineSdkworkI18nRuntimeConfig,
  normalizeSdkworkLocale,
} from '@sdkwork/i18n-pc-react';

interface LegacyNavigatorLanguage {
  userLanguage?: string;
}

/** Storage key the language switchers (Navbar, AdminHeader) write on an explicit pick. */
export const CLOUD_ROUTER_EXPLICIT_LOCALE_STORAGE_KEY = 'user_explicit_lang';

export const cloudRouterI18nRuntimeConfig = defineSdkworkI18nRuntimeConfig({
  activeLocales: ['en-US', 'zh-CN', 'de-DE', 'fr-FR', 'ja-JP', 'ko-KR', 'ru-RU'],
  defaultLocale: 'en-US',
  fallbackLocale: 'en-US',
  loadingStrategy: 'eager-core-lazy-feature',
  supportedLocales: ['en-US', 'zh-CN', 'de-DE', 'fr-FR', 'ja-JP', 'ko-KR', 'ru-RU'],
});

/**
 * The visitor's explicit pick, or `null` when they never chose one. Auto-detected locales
 * are never written to storage, so `null` here is the signal that the UI should keep
 * following the browser/OS language list. Storage access can throw in sandboxed contexts
 * (blocked cookies/storage), which must degrade to "no explicit pick", not crash bootstrap.
 */
export function readCloudRouterExplicitLocale(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(CLOUD_ROUTER_EXPLICIT_LOCALE_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Pure precedence core: an explicit pick wins, otherwise the first browser language that
 * maps to a supported locale (the `navigator.languages` preference order, which is the
 * order the browser/OS exposes). Candidates that normalize to the default locale only win
 * when they actually are English; unsupported entries are skipped, never guessed.
 */
export function resolveCloudRouterLocaleFromCandidates(
  explicitLocale: string | null | undefined,
  browserLanguages: Iterable<string | null | undefined>,
): string {
  if (explicitLocale) {
    return normalizeSdkworkLocale(explicitLocale, cloudRouterI18nRuntimeConfig);
  }

  for (const candidate of browserLanguages) {
    if (!candidate) {
      continue;
    }
    const resolvedLocale = normalizeSdkworkLocale(candidate, cloudRouterI18nRuntimeConfig);
    if (
      resolvedLocale !== cloudRouterI18nRuntimeConfig.defaultLocale
      || candidate.toLowerCase().startsWith('en')
    ) {
      return resolvedLocale;
    }
  }

  return cloudRouterI18nRuntimeConfig.defaultLocale;
}

/**
 * Initial locale for the app bootstrap: explicit pick first, then the browser/OS language
 * list (`navigator.languages` in preference order, then `navigator.language` /
 * `userLanguage` fallbacks), then the configured default.
 */
export function resolveCloudRouterInitialLocale(): string {
  if (typeof window === 'undefined') {
    return cloudRouterI18nRuntimeConfig.defaultLocale;
  }

  const navigatorLanguage = window.navigator as Navigator & LegacyNavigatorLanguage;
  const candidates = [
    ...(navigatorLanguage.languages ?? []),
    navigatorLanguage.language,
    navigatorLanguage.userLanguage,
  ];
  return resolveCloudRouterLocaleFromCandidates(readCloudRouterExplicitLocale(), candidates);
}
