import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const aggregate = JSON.parse(
  fs.readFileSync(
    path.join(repoRoot, 'apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json'),
    'utf8',
  ),
);
const officialRoot = path.join(repoRoot, 'generated/openapi/official');
const manifest = JSON.parse(fs.readFileSync(path.join(officialRoot, 'manifest.json'), 'utf8'));

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

function officialDocuments() {
  return Object.entries(manifest.vendors).map(([vendor, entry]) => {
    const document = JSON.parse(
      fs.readFileSync(path.join(officialRoot, entry.file), 'utf8'),
    );
    return { vendor, entry, document };
  });
}

test('every contract vendor namespace has an official-root OpenAPI view', () => {
  const namespaces = new Set();
  for (const contractPath of Object.keys(aggregate.paths)) {
    const first = contractPath.split('/').filter(Boolean)[0];
    if (!first || first === 'v1' || first === 'v1beta' || first === 'responses') continue;
    namespaces.add(first);
  }
  const vendors = new Set(Object.keys(manifest.vendors));
  for (const namespace of namespaces) {
    assert.ok(vendors.has(namespace), `${namespace} must have an official vendor OpenAPI`);
  }
});

test('official vendor documents use official root paths and keep legacy paths as metadata', () => {
  const nativeLegacyOperations = new Set();
  for (const { vendor, entry, document } of officialDocuments()) {
    const paths = document.paths ?? {};
    assert.ok(Object.keys(paths).length > 0, `${vendor} has no paths`);
    assert.equal(entry.paths, Object.keys(paths).length);

    for (const [pathKey, item] of Object.entries(paths)) {
      assert.ok(
        !pathKey.startsWith(`/${vendor}/`) && pathKey !== `/${vendor}`,
        `${vendor}: official path must not retain the vendor namespace: ${pathKey}`,
      );
      for (const method of METHODS) {
        const operation = item[method];
        if (!operation) continue;
        assert.ok(operation.operationId, `${vendor} ${method} ${pathKey}: operationId`);
        assert.equal(operation['x-sdkwork-official-path'], pathKey);
        assert.ok(
          typeof operation['x-sdkwork-legacy-contract-path'] === 'string',
          `${vendor} ${method} ${pathKey}: legacy contract path metadata`,
        );
        const legacy = operation['x-sdkwork-legacy-contract-path'];
        assert.ok(
          Object.hasOwn(aggregate.paths, legacy),
          `${vendor}: legacy path ${legacy} must remain in the aggregate contract`,
        );
        assert.ok(
          Object.hasOwn(aggregate.paths[legacy], method),
          `${vendor}: legacy operation ${method} ${legacy} must remain in the aggregate contract`,
        );
        if (legacy.startsWith(`/${vendor}/`)) {
          nativeLegacyOperations.add(`${vendor} ${method} ${legacy}`);
        } else {
          assert.ok(
            legacy.startsWith('/v1/') || legacy.startsWith('/anthropic/'),
            `${vendor} ${method} ${legacy}: protocol projection must come from a root protocol path`,
          );
        }
      }
    }

    const serialized = JSON.stringify(document);
    for (const match of serialized.matchAll(/#\/components\/([^/"]+)\/([^/"]+)/g)) {
      const [, section, name] = match;
      assert.ok(
        document.components?.[section]?.[name],
        `${vendor}: unresolved component ref ${section}/${name}`,
      );
    }
  }

  const aggregateNativeOperations = new Set();
  for (const [pathKey, item] of Object.entries(aggregate.paths)) {
    const first = pathKey.split('/').filter(Boolean)[0];
    if (!first || first === 'v1' || first === 'v1beta' || first === 'responses') continue;
    for (const method of METHODS) {
      if (Object.hasOwn(item, method)) {
        aggregateNativeOperations.add(`${first} ${method} ${pathKey}`);
      }
    }
  }
  assert.deepEqual(
    [...nativeLegacyOperations].sort(),
    [...aggregateNativeOperations].sort(),
    'every published vendor operation must appear exactly once in its official view',
  );
});

test('official views preserve the vendor-native schema refs rather than dropping components', () => {
  const { document } = officialDocuments().find(({ vendor }) => vendor === 'google');
  assert.ok(document.components?.schemas, 'google official view must carry referenced schemas');
  assert.ok(Object.keys(document.components.schemas).length > 0);
  const { document: kling } = officialDocuments().find(({ vendor }) => vendor === 'kling');
  assert.ok(Object.hasOwn(kling.paths, '/v1/videos/text2video'));
  assert.ok(Object.hasOwn(kling.paths, '/v1/images/generations/{task_id}'));
  assert.ok(Object.hasOwn(kling.paths, '/v1/videos/avatar/image2video'));
});

test('declared standard-protocol operations are projected onto each vendor official base prefix', () => {
  const byVendor = new Map(officialDocuments().map(({ vendor, document }) => [vendor, document]));
  const alibaba = byVendor.get('alibaba');
  assert.ok(Object.hasOwn(alibaba.paths, '/compatible-mode/v1/chat/completions'));
  assert.ok(Object.hasOwn(alibaba.paths, '/compatible-mode/v1/embeddings'));
  assert.ok(Object.hasOwn(alibaba.paths, '/apps/anthropic/v1/messages'));
  const deepseek = byVendor.get('deepseek');
  assert.ok(Object.hasOwn(deepseek.paths, '/v1/chat/completions'));
  assert.ok(Object.hasOwn(deepseek.paths, '/anthropic/v1/messages'));
  assert.ok(Object.hasOwn(deepseek.paths, '/responses'));
  const google = byVendor.get('google');
  assert.ok(Object.hasOwn(google.paths, '/v1beta/openai/chat/completions'));
  const openai = byVendor.get('openai');
  assert.ok(Object.hasOwn(openai.paths, '/v1/chat/completions'));
  assert.ok(Object.hasOwn(openai.paths, '/v1/responses'));
});
