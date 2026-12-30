import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SPECS_APP_ACCESS_TOKEN = path.resolve(
  REPO_ROOT,
  '..',
  'sdkwork-specs',
  'tools',
  'app-access-token.mjs',
);
const WRAPPER_SOURCE = path.join(REPO_ROOT, 'scripts', 'docker', 'ops', 'app-access-token');

function withOverrides(baseLines, overrides) {
  const overriddenKeys = new Set(
    overrides.map((line) => line.slice(0, line.indexOf('='))).filter(Boolean),
  );
  return [
    ...baseLines.filter((line) => !overriddenKeys.has(line.slice(0, line.indexOf('=')))),
    ...overrides,
    '',
  ];
}

function writeBundle(root, { envLines = [], oemLines = [] } = {}) {
  mkdirSync(path.join(root, 'ops'), { recursive: true });
  mkdirSync(path.join(root, 'env'), { recursive: true });
  mkdirSync(path.join(root, 'oem'), { recursive: true });
  copyFileSync(WRAPPER_SOURCE, path.join(root, 'app-access-token'));
  copyFileSync(SPECS_APP_ACCESS_TOKEN, path.join(root, 'ops', 'app-access-token.mjs'));
  writeFileSync(
    path.join(root, 'env', 'production.env'),
    withOverrides([
      'GATEWAY_IAM_TENANT_ID=100001',
      'GATEWAY_IAM_ORGANIZATION_ID=42',
      'GATEWAY_IAM_ALLOWED_AUDIENCES=anchor-main',
    ], envLines).join('\n'),
    'utf8',
  );
  writeFileSync(
    path.join(root, 'oem', 'production.env'),
    withOverrides([
      'SDKWORK_OEM_DOMAIN=birdcoder.com',
      'SDKWORK_OEM_PUBLIC_HOSTS=api.birdcoder.com',
      'SDKWORK_OEM_TENANT_ID=100001',
      'SDKWORK_OEM_ORGANIZATION_ID=42',
      'SDKWORK_DEPLOY_APPLICATION_ID=anchor-main',
    ], oemLines).join('\n'),
    'utf8',
  );
}

function toBashPath(dir) {
  if (process.platform !== 'win32') return dir;
  const resolved = realpathSync.native(dir);
  const match = /^([A-Za-z]):[\\/](.*)$/u.exec(resolved);
  return match ? `/mnt/${match[1].toLowerCase()}/${match[2].replaceAll('\\', '/')}` : resolved;
}

function shellQuote(value) {
  return `'${String(value).replaceAll("'", "'\\''")}'`;
}

function runWrapper(bundleRoot, args) {
  const command = [
    `cd ${shellQuote(toBashPath(bundleRoot))}`,
    `bash ./app-access-token ${args.map(shellQuote).join(' ')}`,
  ].join(' && ');
  return spawnSync('bash', [process.platform === 'win32' ? '-lc' : '-c', command], {
    encoding: 'utf8',
    timeout: 30_000,
  });
}

function removeDir(dir) {
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

function decodeToken(token) {
  const parts = String(token ?? '').trim().split('.');
  assert.equal(parts.length, 3, `expected a three-part JWT, got ${JSON.stringify(token)}`);
  return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
}

function generate(bundleRoot, args) {
  const result = runWrapper(bundleRoot, ['--runtime-target', 'browser', ...args]);
  assert.equal(
    result.status,
    0,
    `wrapper failed (${result.status}): ${result.stderr || result.stdout}`,
  );
  return decodeToken(result.stdout);
}

test('deployment app-access-token wrapper defaults to cloud and a TENANT-level token', () => {
  const bundleRoot = mkdtempSync(path.join(os.tmpdir(), 'cloudrouter-ops-token-'));
  try {
    writeBundle(bundleRoot);
    const cloudTenant = generate(bundleRoot, []);
    assert.equal(cloudTenant.app_id, 'anchor-main');
    assert.equal(cloudTenant.tenant_id, '100001');
    assert.equal(cloudTenant.environment, 'production');
    assert.equal(cloudTenant.deployment_profile, 'cloud');
    assert.equal(cloudTenant.deployment_mode, 'saas');
    assert.equal(cloudTenant.organization_id, '0');
    assert.equal(cloudTenant.login_scope, 'TENANT');
    assert.equal(cloudTenant.ownership_scope, 'TENANT');

    const organization = generate(bundleRoot, ['--scope', 'organization']);
    assert.equal(organization.organization_id, '42');
    assert.equal(organization.login_scope, 'ORGANIZATION');
    assert.equal(organization.ownership_scope, 'ORGANIZATION');
    assert.equal(organization.deployment_profile, 'cloud');

    const explicitOrganization = generate(bundleRoot, [
      '--scope', 'organization',
      '--organization-id', '77',
    ]);
    assert.equal(explicitOrganization.organization_id, '77');
    assert.equal(explicitOrganization.login_scope, 'ORGANIZATION');

    const standaloneTenant = generate(bundleRoot, ['--deployment-profile', 'standalone']);
    assert.equal(standaloneTenant.deployment_profile, 'standalone');
    assert.equal(standaloneTenant.deployment_mode, 'private');
    assert.equal(standaloneTenant.organization_id, '0');

    const standaloneOrganization = generate(bundleRoot, [
      '--deployment-profile', 'standalone',
      '--scope', 'organization',
    ]);
    assert.equal(standaloneOrganization.deployment_profile, 'standalone');
    assert.equal(standaloneOrganization.organization_id, '42');
  } finally {
    removeDir(bundleRoot);
  }
});

test('deployment app-access-token wrapper honors a standalone bundle profile and refuses missing org ids', () => {
  const standaloneRoot = mkdtempSync(path.join(os.tmpdir(), 'cloudrouter-ops-token-standalone-'));
  const noOrgRoot = mkdtempSync(path.join(os.tmpdir(), 'cloudrouter-ops-token-no-org-'));
  try {
    writeBundle(standaloneRoot, {
      envLines: ['GATEWAY_DEPLOYMENT_PROFILE=standalone'],
    });
    const fromBundle = generate(standaloneRoot, []);
    assert.equal(fromBundle.deployment_profile, 'standalone');
    assert.equal(fromBundle.organization_id, '0');
    assert.equal(fromBundle.login_scope, 'TENANT');

    writeBundle(noOrgRoot, {
      envLines: ['GATEWAY_IAM_ORGANIZATION_ID=0'],
      oemLines: ['SDKWORK_OEM_ORGANIZATION_ID=0'],
    });
    const rejected = runWrapper(noOrgRoot, [
      '--runtime-target', 'browser',
      '--scope', 'organization',
    ]);
    assert.notEqual(rejected.status, 0);
    assert.match(rejected.stderr, /organization-level token requested but no non-zero organization id/u);
  } finally {
    removeDir(standaloneRoot);
    removeDir(noOrgRoot);
  }
});
