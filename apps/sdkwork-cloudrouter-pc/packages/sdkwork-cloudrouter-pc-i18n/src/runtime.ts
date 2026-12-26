import { createSdkworkMessageCatalog } from '@sdkwork/i18n-pc-react';
import { mergeI18nBundles } from './resources/merge.ts';
import type { I18nMessageBundle, I18nResources } from './resources/types.ts';
import { coreI18nBundles } from './runtime/core.ts';

export {
  CLOUD_ROUTER_EXPLICIT_LOCALE_STORAGE_KEY,
  cloudRouterI18nRuntimeConfig,
  readCloudRouterExplicitLocale,
  resolveCloudRouterInitialLocale,
  resolveCloudRouterLocaleFromCandidates,
} from './locale-resolution.ts';

export type CloudRouterI18nFeature =
  | 'admin'
  | 'console'
  | 'playground'
  | 'public'
  | 'documentsAdmin'
  | 'publicDocuments';

let loadedBundles: I18nMessageBundle[] = [...coreI18nBundles];
let currentResources: I18nResources = mergeI18nBundles(loadedBundles);

function createRuntimeCatalog(resources: I18nResources) {
  return createSdkworkMessageCatalog({
    defaultLocale: 'zh-CN',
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
}

/**
 * The initial catalog is the shell/public core. Route feature loaders replace
 * this live binding with the merged core + loaded feature catalog; the portal
 * root subscribes through `subscribeCloudRouterI18nChange` and re-renders the
 * provider with the new catalog identity.
 */
export let cloudRouterI18nCatalog = createRuntimeCatalog(currentResources);

const loadedFeatures = new Set<CloudRouterI18nFeature>();
const pendingFeatures = new Map<CloudRouterI18nFeature, Promise<void>>();
const changeListeners = new Set<() => void>();
let changeVersion = 0;

export function subscribeCloudRouterI18nChange(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

export function getCloudRouterI18nSnapshot() {
  return cloudRouterI18nCatalog;
}

/**
 * Monotonic change marker for `useSyncExternalStore`.
 *
 * Module catalogs (Agents workbench, IAM admin) arrive through live bindings
 * that are not part of `cloudRouterI18nCatalog`; notifying only after the route
 * catalog changed would leave a render that ran between the two loads with the
 * old module catalogs. Subscribing to this version makes every notification
 * re-render the provider so it re-reads all catalog bindings.
 */
export function getCloudRouterI18nChangeVersion(): number {
  return changeVersion;
}

export function notifyCloudRouterI18nChange(): void {
  changeVersion += 1;
  for (const listener of changeListeners) {
    listener();
  }
}

async function loadFeatureBundles(feature: CloudRouterI18nFeature): Promise<readonly I18nMessageBundle[]> {
  switch (feature) {
    case 'admin': {
      const module = await import('./runtime/admin.ts');
      return module.adminI18nBundles;
    }
    case 'console': {
      const module = await import('./runtime/console.ts');
      return module.consoleI18nBundles;
    }
    case 'playground': {
      const module = await import('./runtime/playground.ts');
      return module.playgroundI18nBundles;
    }
    case 'public': {
      const module = await import('./runtime/public.ts');
      return module.publicI18nBundles;
    }
    case 'documentsAdmin': {
      const module = await import('./runtime/documents-admin.ts');
      return module.documentsAdminI18nBundles;
    }
    case 'publicDocuments': {
      const module = await import('./runtime/public-documents.ts');
      return module.publicDocumentsI18nBundles;
    }
  }
}

/**
 * Loads one route feature catalog (idempotent). The catalog object identity is
 * replaced once all feature bundles have been merged so the provider rebuilds
 * its i18next instance with the additional messages.
 */
export function loadCloudRouterI18nFeature(feature: CloudRouterI18nFeature): Promise<void> {
  if (loadedFeatures.has(feature)) {
    return Promise.resolve();
  }
  const pending = pendingFeatures.get(feature);
  if (pending) {
    return pending;
  }
  const promise = loadFeatureBundles(feature)
    .then((bundles) => {
      if (loadedFeatures.has(feature)) {
        return;
      }
      const nextBundles = [...loadedBundles, ...bundles];
      const nextResources = mergeI18nBundles(nextBundles);
      loadedBundles = nextBundles;
      currentResources = nextResources;
      cloudRouterI18nCatalog = createRuntimeCatalog(currentResources);
      loadedFeatures.add(feature);
      notifyCloudRouterI18nChange();
    })
    .finally(() => {
      pendingFeatures.delete(feature);
    });
  pendingFeatures.set(feature, promise);
  return promise;
}
