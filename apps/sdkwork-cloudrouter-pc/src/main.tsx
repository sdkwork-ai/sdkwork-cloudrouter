import {StrictMode, useSyncExternalStore} from 'react';
import {createRoot} from 'react-dom/client';
import { SdkworkI18nProvider } from '@sdkwork/i18n-pc-react';
import { agentsWorkbenchI18nCatalogs } from '@sdkwork/cloudrouter-pc-playground/i18n';
import { CLOUD_ROUTER_IAM_ADMIN_I18N_CATALOGS } from '@sdkwork/cloudrouter-pc-admin-iam/i18n-runtime';
import {
  cloudRouterI18nCatalog,
  cloudRouterI18nRuntimeConfig,
  getCloudRouterI18nChangeVersion,
  resolveCloudRouterInitialLocale,
  subscribeCloudRouterI18nChange,
} from '@sdkwork/cloudrouter-pc-i18n/runtime';
import App from './App.tsx';
import { CloudRouterLocaleAutoSync } from './CloudRouterLocaleAutoSync.tsx';
import { PortalQueryProvider, PortalErrorBoundary, cloudRouterDocumentsReferenceRuntime } from '@sdkwork/cloudroutes-pc-commons';
import { configureCloudRouterDomainServiceProviders } from './bootstrap/domainServiceProviders.ts';
import { DocumentsReferenceRuntimeProvider } from '@sdkwork/documents-pc-commons';
import '@sdkwork/documents-pc-admin-documents/styles.css';
import '@sdkwork/documents-pc-public-documents/styles.css';
import { initializeThemePreferences } from './themePreference.ts';
import './index.css';

initializeThemePreferences();
configureCloudRouterDomainServiceProviders();

const initialLocale = resolveCloudRouterInitialLocale();
if (typeof document !== 'undefined') {
  // The SDK locale boundary reads `<html lang>` at request time. Set it before
  // the first render so bootstrap requests use the auto-detected locale rather
  // than the static HTML default.
  document.documentElement.lang = initialLocale;
}

function CloudRouterBootstrap() {
  // Feature and module-catalog loaders update live bindings and notify this
  // subscription. The monotonic version re-renders on every notification,
  // including module catalogs (Agents workbench, IAM admin) that arrive without
  // replacing `cloudRouterI18nCatalog`, so the provider rebuilds with all of
  // them instead of freezing an earlier render that raced the second load.
  useSyncExternalStore(
    subscribeCloudRouterI18nChange,
    getCloudRouterI18nChangeVersion,
    getCloudRouterI18nChangeVersion,
  );

  return (
    <PortalQueryProvider>
      <SdkworkI18nProvider
        catalogs={[
          cloudRouterI18nCatalog,
          ...agentsWorkbenchI18nCatalogs,
          // Every IAM admin page resolves its own module namespace; the list is
          // owned by the IAM admin package so this surface registers the whole
          // ��������� family at once (a single missing entry falls back to that
          // catalog's default locale instead of the console's active one).
          ...CLOUD_ROUTER_IAM_ADMIN_I18N_CATALOGS,
        ]}
        config={cloudRouterI18nRuntimeConfig}
        defaultVariables={{ platformName: 'Cloud Router' }}
        locale={initialLocale}
        syncDocumentLanguage
      >
        <CloudRouterLocaleAutoSync />
        <DocumentsReferenceRuntimeProvider value={cloudRouterDocumentsReferenceRuntime}>
          {/* The error boundary must live inside the i18n provider so its
              labels resolve through the provider's i18next instance. */}
          <PortalErrorBoundary>
            <App />
          </PortalErrorBoundary>
        </DocumentsReferenceRuntimeProvider>
      </SdkworkI18nProvider>
    </PortalQueryProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CloudRouterBootstrap />
  </StrictMode>,
);
