import { createSdkworkMessageCatalog } from '@sdkwork/i18n-pc-react';
import { resources } from './resources';

export { consoleGatewayI18nKeyRegistry } from './console-gateway-i18n-key-registry.ts';
export {
  CLOUD_ROUTER_EXPLICIT_LOCALE_STORAGE_KEY,
  cloudRouterI18nRuntimeConfig,
  readCloudRouterExplicitLocale,
  resolveCloudRouterInitialLocale,
  resolveCloudRouterLocaleFromCandidates,
} from './locale-resolution.ts';

export const cloudRouterI18nCatalog = createSdkworkMessageCatalog({
  defaultLocale: 'en-US',
  locales: {
    'de-DE': resources.de.translation,
    'en-US': resources.en.translation,
    'fr-FR': resources.fr.translation,
    'ja-JP': resources.ja.translation,
    'ko-KR': resources.ko.translation,
    'ru-RU': resources.ru.translation,
    'zh-CN': resources.zh.translation,
  },
  namespace: 'translation',
});

export { resources } from './resources';
