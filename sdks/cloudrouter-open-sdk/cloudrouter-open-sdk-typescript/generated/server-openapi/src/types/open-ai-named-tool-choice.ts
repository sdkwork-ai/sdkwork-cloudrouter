import type { OpenAiNamedToolChoiceFunction } from './open-ai-named-tool-choice-function';
import type { ProviderJsonValue } from './provider-json-value';

/** OpenAI-compatible open ai named tool choice schema exposed by Cloud Router. */
export interface OpenAiNamedToolChoice {
  /** Function field on the open ai named tool choice, using the open ai named tool choice function module. */
  function?: OpenAiNamedToolChoiceFunction;
  /** Flat tool name used by Responses API tool_choice objects. */
  name?: string;
  /** Tool type selected by name, including built-in or vendor extension tools. */
  type: string;
}
