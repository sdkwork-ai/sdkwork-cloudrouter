import type { ProviderJsonValue } from './provider-json-value';

/** OpenAI-compatible open ai reasoning config schema exposed by Cloud Router. */
export interface OpenAiReasoningConfig {
  /** Reasoning effort hint; vendor-specific levels such as xhigh are forwarded verbatim. */
  effort?: 'none' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';
  /** Reasoning summary behavior when supported. */
  summary?: 'auto' | 'concise' | 'detailed';
}
