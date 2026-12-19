import type { OpenAiJsonSchemaAdditionalProperties } from './open-ai-json-schema-additional-properties';
import type { ProviderJsonValue } from './provider-json-value';

/** OpenAI-compatible open ai json schema schema exposed by Cloud Router. */
export interface OpenAiJsonSchema {
  /** Additional map values using the open ai json schema additional properties module. */
  additionalProperties?: OpenAiJsonSchemaAdditionalProperties;
  /** JSON schema description. */
  description?: string;
  /** Allowed literal values. */
  enum?: ProviderJsonValue[];
  /** Element schema, or the draft-07 tuple form with one schema per position. */
  items?: unknown | unknown[];
  /** Object property schemas. */
  properties?: Record<string, unknown>;
  /** Required object property names. */
  required?: string[];
  /** JSON Schema type name or union of type names, for example ["string", "null"]. */
  type?: string | string[];
}
