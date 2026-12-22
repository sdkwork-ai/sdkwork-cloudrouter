#!/usr/bin/env node

/**
 * Generates the vendor-aligned mock catalog from the authored open-api contract.
 *
 * The catalog is the single source of truth for the `sdkwork-cloudrouter-mock-vendor`
 * runtime: every operation the open-api contract publishes must appear here, and
 * the sample body is synthesized from the operation's declared 2xx response
 * schema so a mock answer is structurally indistinguishable from a vendor answer.
 *
 * Usage:
 *   node tools/generate-mock-vendor-catalog.mjs --check
 *   node tools/generate-mock-vendor-catalog.mjs --write
 */

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';

const ROOT = resolve(import.meta.dirname, '..');
const CONTRACT_PATH = join(
  ROOT,
  'apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json',
);
const CATALOG_PATH = join(
  ROOT,
  'crates/sdkwork-cloudrouter-mock-vendor/src/catalog/cloudrouter-open-api-mock-catalog.json',
);

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];
const SUCCESS_STATUS_PREFERENCE = ['200', '201', '202', '204'];
const JSON_CONTENT_TYPE = 'application/json';
const MAX_SCHEMA_DEPTH = 12;

/** Field names whose value is a stable identifier the runtime mints per call. */
const ID_FIELD_PATTERN = /(^id$|_id$|Id$|_ids$)/;

/** Field names copied back from the request body so a mock answer echoes the call. */
const ECHO_FIELDS = new Set([
  'model',
  'prompt',
  'size',
  'seconds',
  'duration',
  'voice',
  'voice_id',
  'text',
  'input',
  'language',
  'format',
  'quality',
  'style',
  'negative_prompt',
  'aspect_ratio',
  'resolution',
  'seed',
  'n',
  'instruction',
  'image',
  'image_url',
  'reference_image',
]);

const ENUM_PREFERENCE = [
  'succeeded',
  'success',
  'completed',
  'complete',
  'finished',
  'active',
  'ready',
  'available',
  'enabled',
  'done',
  'assistant',
  'message',
  'list',
  'response',
];

const BINARY_CONTENT_TYPES = new Set([
  'application/octet-stream',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'video/mp4',
  'application/sdp',
]);

const BINARY_PAYLOADS = {
  'application/octet-stream': 'SDKWORK-MOCK-VENDOR-BINARY',
  'audio/mpeg': 'SDKWORK-MOCK-VENDOR-AUDIO',
  'audio/mp3': 'SDKWORK-MOCK-VENDOR-AUDIO',
  'audio/wav': 'SDKWORK-MOCK-VENDOR-AUDIO',
  'video/mp4': 'SDKWORK-MOCK-VENDOR-VIDEO',
  'application/sdp':
    'v=0\r\no=- 0 0 IN IP4 127.0.0.1\r\ns=SDKWork Mock Vendor\r\nt=0 0\r\n',
};

/** Deterministic id/timestamp bases shared with the Rust runtime. */
const MOCK_EPOCH_SECONDS = 1767225600;
const ID_MARKER = '<mock:id>';

function fail(message) {
  console.error(`generate-mock-vendor-catalog: ${message}`);
  process.exit(1);
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function loadContract() {
  let source;
  try {
    source = readFileSync(CONTRACT_PATH, 'utf8');
  } catch (error) {
    fail(`read the open-api contract ${CONTRACT_PATH} failed: ${error.message}`);
  }
  let document;
  try {
    document = JSON.parse(source);
  } catch (error) {
    fail(`the open-api contract must be valid JSON: ${error.message}`);
  }
  const schemas = document?.components?.schemas;
  if (!isObject(schemas)) {
    fail('the open-api contract must declare components.schemas');
  }
  if (!isObject(document?.paths)) {
    fail('the open-api contract must declare paths');
  }
  return { document, schemas };
}

function resolveRef(schema, schemas) {
  if (!isObject(schema) || typeof schema.$ref !== 'string') {
    return schema;
  }
  const name = schema.$ref.split('/').pop();
  const target = schemas[name];
  if (!isObject(target)) {
    fail(`unresolvable $ref: ${schema.$ref}`);
  }
  return target;
}

function preferredEnumValue(values) {
  for (const preferred of ENUM_PREFERENCE) {
    const match = values.find(
      (value) => value.toLowerCase() === preferred.toLowerCase(),
    );
    if (match !== undefined) {
      return match;
    }
  }
  return values[0];
}

function integerSample(name) {
  const lower = name.toLowerCase();
  if (/(created|created_at|createdat|timestamp|updated_at|updatedat|expires_at)/.test(lower)) {
    return MOCK_EPOCH_SECONDS;
  }
  if (/(^total_tokens$|total_tokens|usage|token)/.test(lower)) {
    if (lower.includes('total')) return 48;
    if (lower.includes('completion') || lower.includes('output')) return 16;
    return 32;
  }
  if (/(duration|seconds|length|frames)/.test(lower)) {
    return 5;
  }
  if (/(index|count|credits|n$|priority|status_code|rate)/.test(lower)) {
    return 0;
  }
  return 1;
}

function numberSample(name) {
  if (/(duration|seconds|length|frames)/.test(name.toLowerCase())) {
    return 5;
  }
  if (/(cost|price|amount|score|similarity|confidence)/.test(name.toLowerCase())) {
    return 0.01;
  }
  return 1;
}

function stringSample(name, schema) {
  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    const value = preferredEnumValue(schema.enum.filter((item) => typeof item === 'string'));
    return value ?? 'mock';
  }
  const lower = name.toLowerCase();
  const format = typeof schema.format === 'string' ? schema.format : '';
  if (format === 'date-time') return '2026-01-01T00:00:00Z';
  if (format === 'date') return '2026-01-01';
  if (format === 'email') return 'mock@example.com';
  if (format === 'uri' || format === 'url') {
    return 'https://mock.sdkwork.local/media/mock-asset';
  }
  if (ID_FIELD_PATTERN.test(name)) {
    return ID_MARKER;
  }
  if (ECHO_FIELDS.has(name)) {
    return `<mock:echo:${name}>`;
  }
  if (
    lower === 'status' ||
    lower === 'state' ||
    lower === 'task_status' ||
    lower.endsWith('_status') ||
    lower.endsWith('_state')
  ) {
    return 'succeeded';
  }
  if (lower === 'stop_reason' || lower === 'finish_reason') {
    return lower === 'stop_reason' ? 'end_turn' : 'stop';
  }
  if (lower === 'mime_type' || lower === 'content_type' || lower === 'media_type') {
    return 'application/octet-stream';
  }
  if (lower === 'object' || lower === 'type') {
    return 'mock_object';
  }
  if (lower.endsWith('_at') || lower.endsWith('_time')) {
    return '2026-01-01T00:00:00Z';
  }
  if (/(message|content|text|prompt|description|title|label|name)/.test(lower)) {
    return 'SDKWork mock vendor response.';
  }
  if (/(base64|b64|image_base64)/.test(lower)) {
    return 'U0RLV09SSy1NT0NL';
  }
  return `mock-${name.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}`;
}

function synthesize(schema, name, ctx) {
  if (!isObject(schema)) {
    return null;
  }
  if (ctx.depth > MAX_SCHEMA_DEPTH) {
    return null;
  }
  const next = { ...ctx, depth: ctx.depth + 1 };

  if (typeof schema.$ref === 'string') {
    const refName = schema.$ref.split('/').pop();
    if (ctx.stack.includes(refName)) {
      return null;
    }
    return synthesize(resolveRef(schema, ctx.schemas), name, {
      ...next,
      stack: [...ctx.stack, refName],
    });
  }

  if (Array.isArray(schema.allOf) && schema.allOf.length > 0) {
    const merged = {};
    let scalar = null;
    for (const part of schema.allOf) {
      const value = synthesize(part, name, next);
      if (isObject(value)) {
        Object.assign(merged, value);
      } else if (value !== null && Object.keys(merged).length === 0) {
        scalar = value;
      }
    }
    return Object.keys(merged).length > 0 ? merged : scalar;
  }

  const union = Array.isArray(schema.oneOf)
    ? schema.oneOf
    : Array.isArray(schema.anyOf)
      ? schema.anyOf
      : null;
  if (union && union.length > 0) {
    return synthesize(union[0], name, next);
  }

  if (schema.const !== undefined) {
    return schema.const;
  }
  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    const strings = schema.enum.filter((item) => typeof item === 'string');
    return strings.length > 0 ? preferredEnumValue(strings) : schema.enum[0];
  }

  const type = Array.isArray(schema.type) ? schema.type[0] : schema.type;
  switch (type) {
    case 'object': {
      const properties = isObject(schema.properties) ? schema.properties : {};
      const sample = {};
      for (const [propertyName, propertySchema] of Object.entries(properties)) {
        sample[propertyName] = synthesize(propertySchema, propertyName, next);
      }
      return sample;
    }
    case 'array': {
      if (!isObject(schema.items)) {
        return [];
      }
      const item = synthesize(schema.items, name, next);
      return item === null ? [] : [item];
    }
    case 'string':
      return stringSample(name, schema);
    case 'integer':
      return integerSample(name);
    case 'number':
      return numberSample(name);
    case 'boolean':
      return false;
    case 'null':
      return null;
    default:
      if (isObject(schema.properties)) {
        return synthesize({ ...schema, type: 'object' }, name, next);
      }
      return null;
  }
}

function requestBodyAcceptsStream(operation, schemas) {
  const content = operation?.requestBody?.content;
  if (!isObject(content)) {
    return false;
  }
  const media = content[JSON_CONTENT_TYPE];
  if (!isObject(media) || !isObject(media.schema)) {
    return false;
  }
  const schema = resolveRef(media.schema, schemas);
  const properties = isObject(schema.properties) ? schema.properties : {};
  return Object.prototype.hasOwnProperty.call(properties, 'stream');
}

function pickSuccessResponse(operation) {
  const responses = operation?.responses;
  if (!isObject(responses)) {
    return null;
  }
  for (const code of SUCCESS_STATUS_PREFERENCE) {
    if (isObject(responses[code])) {
      return { status: Number.parseInt(code, 10), response: responses[code] };
    }
  }
  for (const [code, response] of Object.entries(responses)) {
    if (/^2\d\d$/.test(code)) {
      return { status: Number.parseInt(code, 10), response };
    }
  }
  return null;
}

function buildOperation(path, method, operation, schemas) {
  const success = pickSuccessResponse(operation);
  if (!success) {
    fail(`${method.toUpperCase()} ${path} declares no 2xx response; cannot mock it`);
  }
  const content = isObject(success.response.content) ? success.response.content : {};
  const contentTypes = Object.keys(content);
  const contentType = contentTypes.includes(JSON_CONTENT_TYPE)
    ? JSON_CONTENT_TYPE
    : (contentTypes[0] ?? JSON_CONTENT_TYPE);
  const media = content[contentType] ?? {};
  const binary = BINARY_CONTENT_TYPES.has(contentType);

  let body = null;
  if (!binary && isObject(media.schema) && success.status !== 204) {
    body = synthesize(media.schema, 'response', {
      schemas,
      depth: 0,
      stack: [],
    });
  }

  const segments = path.split('/').filter(Boolean);
  const vendor =
    operation['x-sdkwork-vendor-namespace'] ??
    (segments[0] === 'v1' ? 'openai' : segments[0]);
  const operationId =
    typeof operation.operationId === 'string' && operation.operationId.length > 0
      ? operation.operationId
      : `${method.toLowerCase()}:${path}`;

  return {
    operationId,
    method: method.toUpperCase(),
    path,
    vendor,
    status: success.status,
    contentType,
    binary,
    streaming: requestBodyAcceptsStream(operation, schemas) || path.includes(':streamGenerateContent'),
    body,
  };
}

function buildCatalog() {
  const { document, schemas } = loadContract();
  const operations = [];
  const seen = new Set();
  for (const [path, item] of Object.entries(document.paths)) {
    if (!isObject(item)) {
      continue;
    }
    for (const method of HTTP_METHODS) {
      if (!isObject(item[method])) {
        continue;
      }
      const key = `${method.toUpperCase()} ${path}`;
      if (seen.has(key)) {
        fail(`duplicate operation ${key}`);
      }
      seen.add(key);
      operations.push(buildOperation(path, method, item[method], schemas));
    }
  }
  operations.sort((left, right) => {
    if (left.path !== right.path) {
      return left.path.localeCompare(right.path);
    }
    return left.method.localeCompare(right.method);
  });
  const vendorCounts = {};
  for (const operation of operations) {
    vendorCounts[operation.vendor] = (vendorCounts[operation.vendor] ?? 0) + 1;
  }
  return {
    catalog: {
      schemaVersion: 1,
      contract: 'apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json',
      contractSha256: sha256(CONTRACT_PATH),
      generatedBy: 'tools/generate-mock-vendor-catalog.mjs',
      operationCount: operations.length,
      vendorCounts,
      operations,
    },
    operationCount: operations.length,
  };
}

function renderCatalog(catalog) {
  const header = {
    schemaVersion: catalog.schemaVersion,
    contract: catalog.contract,
    contractSha256: catalog.contractSha256,
    generatedBy: catalog.generatedBy,
    operationCount: catalog.operationCount,
    vendorCounts: catalog.vendorCounts,
  };
  const lines = [
    '{',
    `"schemaVersion": ${JSON.stringify(header.schemaVersion)},`,
    `"contract": ${JSON.stringify(header.contract)},`,
    `"contractSha256": ${JSON.stringify(header.contractSha256)},`,
    `"generatedBy": ${JSON.stringify(header.generatedBy)},`,
    `"operationCount": ${JSON.stringify(header.operationCount)},`,
    `"vendorCounts": ${JSON.stringify(header.vendorCounts)},`,
    `"operations": [`,
  ];
  const operationLines = catalog.operations.map(
    (operation) => `  ${JSON.stringify(operation)}`,
  );
  lines.push(operationLines.join(',\n'));
  lines.push(']', '}');
  return `${lines.join('\n')}\n`;
}

function main() {
  const argv = process.argv.slice(2);
  const write = argv.includes('--write');
  const check = argv.includes('--check') || !write;
  const { catalog, operationCount } = buildCatalog();
  const rendered = renderCatalog(catalog);

  let existing = null;
  try {
    existing = readFileSync(CATALOG_PATH, 'utf8');
  } catch {
    existing = null;
  }

  if (write) {
    mkdirSync(dirname(CATALOG_PATH), { recursive: true });
    writeFileSync(CATALOG_PATH, rendered, 'utf8');
    console.log(
      `wrote ${CATALOG_PATH} (${operationCount} operations, ${Object.keys(catalog.vendorCounts).length} vendors)`,
    );
    return;
  }

  if (check) {
    if (existing === null) {
      fail(`missing generated catalog ${CATALOG_PATH}; run with --write`);
    }
    if (existing !== rendered) {
      fail(
        `generated mock catalog is stale; run node tools/generate-mock-vendor-catalog.mjs --write`,
      );
    }
    console.log(`mock catalog is up to date (${operationCount} operations)`);
  }
}

main();
