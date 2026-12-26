import { createInstance, type i18n as I18nInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import type { SdkworkConsoleLocale } from '@sdkwork/cloudrouter-h5-i18n/locale';
import { CLOUDROUTER_ORDER_MESSAGES } from '@sdkwork/cloudrouter-h5-i18n/orders';

/**
 * Builds the isolated i18next instance consumed by the order-owned mobile UI.
 *
 * `@sdkwork/order-mobile-react-orders` reads the `orders.*` resource keys and
 * falls back to inline copy. Only the order/cashier message fragment is loaded
 * here (not the whole console catalog), and the instance disables both the key
 * and namespace separators; every `orders.*` key then resolves verbatim instead
 * of being split into a nested namespace path (`I18N_SPEC.md` section 6).
 */
export function createCloudRouterOrdersI18n(locale: SdkworkConsoleLocale): I18nInstance {
  const instance = createInstance();
  const zhMessages = CLOUDROUTER_ORDER_MESSAGES['zh-CN'];
  const enMessages = CLOUDROUTER_ORDER_MESSAGES['en-US'];
  void instance.use(initReactI18next).init({
    lng: locale,
    fallbackLng: 'zh-CN',
    resources: {
      'zh-CN': { translation: zhMessages },
      'en-US': { translation: enMessages },
    },
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
    // Resources are local and already loaded: initializing synchronously keeps
    // the first cashier render from flashing untranslated inline defaults.
    initAsync: false,
  });
  return instance;
}
