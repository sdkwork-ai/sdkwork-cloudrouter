import type { OpenAiFunctionDefinition } from './open-ai-function-definition';
import type { OpenAiJsonSchema } from './open-ai-json-schema';
import type { ProviderJsonValue } from './provider-json-value';

/** OpenAI-compatible open ai tool schema exposed by Cloud Router. */
export interface OpenAiTool {
  /** Flat function description used by Responses API function tools. */
  description?: string;
  /** Function field on the open ai tool, using the open ai function definition module. */
  function?: OpenAiFunctionDefinition;
  /** Flat function name used by Responses API function tools. */
  name?: string;
  /** Parameters field on the open ai tool, using the open ai json schema module. */
  parameters?: OpenAiJsonSchema;
  /** Whether strict JSON Schema adherence is requested. */
  strict?: boolean;
  /** Tool type. Known values include function, custom, web_search, file_search, local_shell, mcp, code_interpreter, and image_generation; vendor extension types are forwarded verbatim. */
  type: string;
}
