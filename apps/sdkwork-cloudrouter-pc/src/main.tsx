import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import { SdkworkI18nProvider } from '@sdkwork/i18n-pc-react';
import { agentsWorkbenchI18nCatalogs } from '@sdkwork/cloudrouter-pc-playground/i18n';
import { CLOUD_ROUTER_IAM_ADMIN_I18N_CATALOGS } from '@sdkwork/cloudrouter-pc-admin-iam/i18n';
import {
  cloudRouterI18nCatalog,
  cloudRouterI18nRuntimeConfig,
  resolveCloudRouterInitialLocale,
} from '@sdkwork/cloudrouter-pc-i18n';
import App from './App.tsx';
import { CloudRouterLocaleAutoSync } from './CloudRouterLocaleAutoSync.tsx';
import { PortalQueryProvider, PortalErrorBoundary, cloudRouterDocumentsReferenceRuntime } from '@sdkwork/cloudroutes-pc-commons';
import { configureCloudRouterDomainServiceProviders } from '@sdkwork/cloudroutes-pc-commons/domain-service-providers';
import { configureCloudRouterLogBackendSdkClient } from './admin/logSdkHostWiring.ts';
import { configureCloudRouterAccountBackendSdkClient } from './admin/accountSdkHostWiring.ts';
import { configureCloudRouterOrderBackendSdkClient } from './admin/orderSdkHostWiring.ts';
import { configureCloudRouterPartnerBackendSdkClient } from './admin/partnerSdkHostWiring.ts';
import { configureCloudRouterMessagingBackendSdkClient } from './admin/messagingSdkHostWiring.ts';
import { configureCloudRouterHardwareBackendSdkClient } from './admin/hardwareSdkHostWiring.ts';
import { DocumentsReferenceRuntimeProvider } from '@sdkwork/documents-pc-commons';
import '@sdkwork/documents-pc-admin-documents/styles.css';
import '@sdkwork/documents-pc-public-documents/styles.css';
import { initializeThemePreferences } from './themePreference.ts';
import './index.css';

initializeThemePreferences();
configureCloudRouterDomainServiceProviders();
configureCloudRouterLogBackendSdkClient();
configureCloudRouterAccountBackendSdkClient();
configureCloudRouterOrderBackendSdkClient();
configureCloudRouterPartnerBackendSdkClient();
configureCloudRouterMessagingBackendSdkClient();
configureCloudRouterHardwareBackendSdkClient();

const initialLocale = resolveCloudRouterInitialLocale();
if (typeof document !== 'undefined') {
  // The SDK locale boundary reads `<html lang>` at request time. Set it before
  // the first render so bootstrap requests use the auto-detected locale rather
  // than the static HTML default.
  document.documentElement.lang = initialLocale;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PortalQueryProvider>
      <SdkworkI18nProvider
        catalogs={[
          cloudRouterI18nCatalog,
          ...agentsWorkbenchI18nCatalogs,
          // Every IAM admin page resolves its own module namespace; the list is
          // owned by the IAM admin package so this surface registers the whole
          // 身份与访问 family at once (a single missing entry falls back to that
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
  </StrictMode>,
);
