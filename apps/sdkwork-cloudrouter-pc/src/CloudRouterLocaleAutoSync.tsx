import { useEffect } from 'react';
import { useSdkworkI18n } from '@sdkwork/i18n-pc-react';
import {
  readCloudRouterExplicitLocale,
  resolveCloudRouterInitialLocale,
} from '@sdkwork/cloudrouter-pc-i18n/runtime';

/**
 * Keeps the UI locale following the browser/OS language when the visitor never made an
 * explicit pick. `SdkworkI18nProvider` resolves the initial locale once at mount
 * (`resolveCloudRouterInitialLocale` in main.tsx); this component re-resolves on the
 * window `languagechange` event — fired when the OS/browser preferred language changes —
 * so an auto-detected locale tracks the system instead of freezing at first paint. An
 * explicit pick (Navbar/AdminHeader write `user_explicit_lang`) always wins and stops the
 * sync, mirroring the portal homepage's PreferencesProvider behavior.
 */
export function CloudRouterLocaleAutoSync() {
  const sdkworkI18n = useSdkworkI18n();

  useEffect(() => {
    if (typeof window === 'undefined' || !sdkworkI18n) {
      return;
    }
    const onLanguageChange = () => {
      if (readCloudRouterExplicitLocale()) {
        return;
      }
      const nextLocale = resolveCloudRouterInitialLocale();
      if (nextLocale !== sdkworkI18n.localeTag) {
        void sdkworkI18n.changeLocale(nextLocale);
      }
    };
    window.addEventListener('languagechange', onLanguageChange);
    return () => window.removeEventListener('languagechange', onLanguageChange);
  }, [sdkworkI18n]);

  return null;
}
