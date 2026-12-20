/**
 * Service Registry admin wiring (Admin header → module → routes → menu → copy).
 *
 * The registry console is a first-class admin module (服务注册中心) with its own
 * header entry, sidebar menu and route, backed by the CloudRouter service-node
 * instance registry. This static wiring test keeps every layer aligned without
 * loading the React shell (and its icon deps) in Node.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('.', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const registry = read('packages/sdkwork-cloudrouter-pc-admin-shell/src/adminModuleRegistry.ts');
const hostMount = read('src/admin/cloudRouterAdminHostMount.tsx');
const enCopy = read('packages/sdkwork-cloudrouter-pc-i18n/src/resources/admin/core-navigation.ts');
const siteCopy = read('packages/sdkwork-cloudrouter-pc-i18n/src/resources/admin/site-settings.ts');
const catalog = read('packages/sdkwork-cloudroutes-pc-commons/src/admin-modules.ts');
const permissionHints = read('packages/sdkwork-cloudrouter-pc-admin-shell/src/admin-route-permission-hints.ts');
const settingsEditor = read('packages/sdkwork-cloudrouter-pc-admin-site/src/AdminModuleSettingsEditor.tsx');

test('the registry admin module has a header entry, menu and route', () => {
  assert.match(registry, /id:\s*'serviceRegistry'/);
  assert.match(registry, /nameKey:\s*'admin\.header\.serviceRegistry'/);
  assert.match(registry, /defaultPath:\s*'\/admin\/registry'/);
  assert.match(registry, /pathPrefixes:\s*\['\/admin\/registry'\]/);
  assert.match(registry, /moduleId:\s*'serviceRegistry'/);
  assert.match(registry, /labelKey:\s*'admin\.menu\.serviceRegistry'/);
  assert.match(hostMount, /import\('@sdkwork\/cloudrouter-pc-admin-service-nodes'\),\s*'RegistryAdmin'/);
  assert.match(hostMount, /route\('registry',\s*'sdkwork-cloudrouter',\s*'@sdkwork\/cloudrouter-pc-admin-service-nodes',\s*\['cloudrouter-backend-sdk'\],\s*'cloudrouter\.system\.read',\s*<RegistryAdmin \/>\)/);
  assert.match(permissionHints, /pathPrefix:\s*'\/admin\/registry',\s*requiredPermission:\s*'cloudrouter\.system\.read'/);
});

test('the registry module is a first-class, configurable admin module', () => {
  assert.match(catalog, /id:\s*'serviceRegistry'/);
  assert.match(catalog, /admin\.siteSettings\.adminModules\.items\.serviceRegistry\.label/);
  assert.match(catalog, /admin\.siteSettings\.adminModules\.items\.serviceRegistry\.description/);
  assert.match(settingsEditor, /serviceRegistry:\s*Network/);
});

test('the registry module ships both locale copies', () => {
  assert.match(enCopy, /"admin\.header\.serviceRegistry":\s*"Service Registry"/);
  assert.match(enCopy, /"admin\.menu\.serviceRegistry":\s*"Service Registry"/);
  assert.match(enCopy, /"admin\.header\.serviceRegistry":\s*"服务注册中心"/);
  assert.match(enCopy, /"admin\.menu\.serviceRegistry":\s*"服务注册中心"/);
  assert.match(siteCopy, /"admin\.siteSettings\.adminModules\.items\.serviceRegistry\.label":\s*"Service Registry"/);
  assert.match(siteCopy, /"admin\.siteSettings\.adminModules\.items\.serviceRegistry\.label":\s*"服务注册中心"/);
});

test('the registry console is a dedicated module built on the service-node registry', () => {
  const consoleFile = new URL(
    'packages/sdkwork-cloudrouter-pc-admin-service-nodes/src/registryAdmin.tsx',
    root,
  );
  assert.ok(existsSync(consoleFile), 'registry admin page exists');
  const source = readFileSync(consoleFile, 'utf8');
  assert.match(source, /export function RegistryAdmin\(\)/);
  assert.match(source, /RegistryService\.fetchNodes/);
  assert.match(source, /RegistryService\.createNode/);
  assert.match(source, /RegistryService\.updateNode/);
  assert.match(source, /RegistryService\.updateNodeStatus/);
  assert.match(source, /RegistryService\.deleteNode/);
  assert.match(source, /admin\.serviceRegistry\.discovery\.title/, 'discovery preview section');
  assert.match(source, /admin\.serviceRegistry\.monitor\.title/, 'service health monitoring section');
  assert.match(source, /summarizeRegistryServices\(nodes\)/, 'per-service health summary');
  assert.match(read('packages/sdkwork-cloudrouter-pc-admin-service-nodes/src/registryViewModel.ts'), /export function summarizeRegistryServices/);
  const serviceSource = read('packages/sdkwork-cloudrouter-pc-admin-service-nodes/src/registryService.ts');
  assert.match(serviceSource, /system\.serviceRegistry\.list/);
  assert.match(serviceSource, /system\.serviceRegistry\.instances\.create/);
  assert.match(serviceSource, /system\.serviceRegistry\.instances\.delete/);
  assert.match(serviceSource, /system\.serviceRegistry\.instances\.renew\.update/);
  assert.match(serviceSource, /system\.serviceRegistry\.services\.retrieve/);
  assert.match(serviceSource, /system\.serviceRegistry\.discover\.retrieve/);
  assert.match(serviceSource, /weight: current\.weight/);
  assert.match(serviceSource, /priority: current\.priority/);
  assert.match(source, /RegistryService\.previewDiscovery\(discoveryService\)/, 'preview uses the discovery API');
  assert.match(source, /RegistryService\.renewNode\(node\.id\)/, 'renew action');
  assert.match(source, /previewTargets\.map/, 'preview renders real discovered targets');
  assert.match(read('packages/sdkwork-cloudrouter-pc-admin-service-nodes/src/index.tsx'), /export \{ RegistryAdmin \} from '\.\/registryAdmin'/);
});

const registryCopy = read('packages/sdkwork-cloudrouter-pc-i18n/src/resources/admin/service-registry.ts');
const resourcesIndex = read('packages/sdkwork-cloudrouter-pc-i18n/src/resources/index.ts');

/** Parse the flat `en: { ... }` / `zh: { ... }` maps of the registry fragment. */
function registryLocaleKeys() {
  const bundles = { en: new Set(), zh: new Set() };
  let current = null;
  for (const rawLine of registryCopy.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (/^en:\s*\{$/.test(line)) {
      current = 'en';
      continue;
    }
    if (/^zh:\s*\{$/.test(line)) {
      current = 'zh';
      continue;
    }
    if (current && line === '},') {
      current = null;
      continue;
    }
    if (!current) continue;
    const match = /^['"]([^'"]+)['"]\s*:/.exec(line);
    if (match) bundles[current].add(match[1]);
  }
  return bundles;
}

test('the registry console copy is translated in en and zh and registered in the host catalog', () => {
  assert.match(
    resourcesIndex,
    /import \{ adminServiceRegistryMessages \} from '\.\/admin\/service-registry'/,
  );
  assert.match(resourcesIndex, /mergeI18nBundles\(\[[\s\S]*adminServiceRegistryMessages/);

  const bundles = registryLocaleKeys();
  assert.ok(bundles.en.size > 50, `expected the registry fragment to be substantial (got ${bundles.en.size})`);
  assert.deepEqual([...bundles.zh].sort(), [...bundles.en].sort());

  const page = read('packages/sdkwork-cloudrouter-pc-admin-service-nodes/src/registryAdmin.tsx');
  const keys = [...page.matchAll(/['"`](admin\.serviceRegistry\.[A-Za-z0-9_.]+)['"`]/g)].map((match) => match[1]);
  assert.ok(keys.length > 40, `expected registryAdmin.tsx to reference translated keys (got ${keys.length})`);
  for (const key of new Set(keys)) {
    assert.ok(bundles.en.has(key), `missing en ${key}`);
    assert.ok(bundles.zh.has(key), `missing zh ${key}`);
  }

  // Dynamic key families rendered from wire enum values.
  const dynamicKeys = [
    ...['enabled', 'disabled'].map((value) => `admin.serviceRegistry.status.${value}`),
    ...['online', 'warning', 'offline', 'unknown'].map((value) => `admin.serviceRegistry.health.${value}`),
    ...['cloud', 'standalone'].map((value) => `admin.serviceRegistry.profile.${value}`),
    ...['serving', 'degraded', 'not_serving', 'warming', 'unknown']
      .map((value) => `admin.serviceRegistry.discovery.status.${value}`),
  ];
  for (const key of dynamicKeys) {
    assert.ok(bundles.en.has(key), `missing en ${key}`);
    assert.ok(bundles.zh.has(key), `missing zh ${key}`);
  }

  // No raw wire enum or English sentence may stay hardcoded in the page.
  assert.doesNotMatch(page, />\{node\.(status|healthStatus|deploymentProfile)\}</);
  assert.doesNotMatch(page, /priority \{target\.priority\} · weight \{target\.weight\}/);
  assert.match(page, /admin\.serviceRegistry\.discovery\.priorityWeight/);
});
