import type { AppModelProvider } from './app-model-provider';

/** App model provider config schema exposed by Cloud Router. */
export interface AppModelProviderConfig {
  /** Providers field on app model provider config. */
  providers: AppModelProvider[];
  /** Schema version field on app model provider config. */
  schemaVersion: string;
  /** Updated at field on app model provider config. */
  updatedAt: string;
  /** Version field on app model provider config. */
  version: string;
}
