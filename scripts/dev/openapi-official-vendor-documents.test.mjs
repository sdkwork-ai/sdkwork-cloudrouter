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
  let publishedVendorOperations = 0;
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
        publishedVendorOperations += 1;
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

  const aggregateVendorOperations = Object.entries(aggregate.paths)
    .filter(([pathKey]) => {
      const first = pathKey.split('/').filter(Boolean)[0];
      return first && first !== 'v1' && first !== 'v1beta' && first !== 'responses';
    })
    .reduce(
      (total, [, item]) =>
        total + METHODS.filter((method) => Object.hasOwn(item, method)).length,
      0,
    );
  assert.equal(
    publishedVendorOperations,
    aggregateVendorOperations,
    'every published vendor operation must appear exactly once in the official views',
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
