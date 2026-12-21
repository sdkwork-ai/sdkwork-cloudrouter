import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const auditScript = path.join(repoRoot, 'tools/audit-openapi-official-alignment.mjs');

function runAudit() {
  const output = execFileSync(
    process.execPath,
    [auditScript, '--root', repoRoot, '--json'],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
  );
  return JSON.parse(output.replace(/^\uFEFF/u, ''));
}

test('every official protocol base URL is reachable after replacing only the host', () => {
  const result = runAudit();
  assert.equal(
    result.baseUrlAlignment.notServed,
    0,
    `unserved official base URLs: ${JSON.stringify(
      result.baseUrlAlignment.failures.map((row) => `${row.vendor}/${row.region} ${row.protocol} -> ${row.officialPath}`),
    )}`,
  );
  assert.equal(result.baseUrlAlignment.served, result.baseUrlAlignment.total);
  assert.ok(
    result.baseUrlAlignment.servedViaAlias > 0,
    'the official-root compatibility layer must be exercised by real catalog base URLs',
  );
  assert.equal(
    result.baseUrlAlignment.servedDirect + result.baseUrlAlignment.servedViaAlias,
    result.baseUrlAlignment.total,
  );
});

test('the audit keeps the OpenAI-compatible and Anthropic-compatible surfaces covered', () => {
  const result = runAudit();
  const byProtocol = {};
  for (const row of [...result.baseUrlAlignment.failures]) {
    byProtocol[row.protocol] = (byProtocol[row.protocol] ?? 0) + 1;
  }
  assert.deepEqual(byProtocol, {}, 'no protocol base URL may be unserved');
  assert.ok(result.baseUrlAlignment.total >= 47, 'catalog protocol base URL coverage must not shrink');
  assert.ok(result.contract.vendorNamespaces.includes('anthropic'));
  assert.ok(result.contract.vendorNamespaces.includes('google'));
  assert.ok(result.contract.vendorNamespaces.includes('kling'));
});

test('the audit reports the remaining contract-level gaps explicitly instead of hiding them', () => {
  const result = runAudit();
  const anchored = [...result.vendorPathAlignment.mismatches].join('\n');
  assert.match(anchored, /\/anthropic\/v1\/files/u);
  assert.match(anchored, /\/google\/v1beta\/cachedContents/u);
  assert.ok(
    result.unroutedPublishedOperations.length > 0,
    'contract operations still declared unrouted must stay visible in the audit',
  );
});
