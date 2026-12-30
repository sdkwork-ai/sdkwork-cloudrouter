import type { AppModelProviderModel } from './app-model-provider-model';

/** App model provider schema exposed by Cloud Router. */
export interface AppModelProvider {
  /** Api field on app model provider. */
  api: 'openai-completions' | 'openai-responses' | 'anthropic-messages';
  /** Api key field on app model provider. */
  apiKey: string;
  /** Display name field on app model provider. */
  displayName: string;
  /** Display name i18n field on app model provider. */
  displayNameI18n: Record<string, string>;
  /** Models field on app model provider. */
  models: AppModelProviderModel[];
  /** Protocol field on app model provider. */
  protocol: 'openai_chat_completions' | 'openai_responses' | 'anthropic_messages';
  /** Provider field on app model provider. */
  provider: string;
  /** Provider code field on app model provider. */
  providerCode: string;
  /** Sort order field on app model provider. */
  sortOrder: number;
  /** Supplier type field on app model provider. */
  supplierType: 'official' | 'relay';
  /** Upstream id field on app model provider. */
  upstreamId: string;
}
