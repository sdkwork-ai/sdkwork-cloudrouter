import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  oemSurfaceConfigDirectory,
  oemSurfaceConfigFileName,
  verifyOemSurfaceConfigSetIntegrity,
} from '../../sdkwork-specs/tools/oem-surface-config.mjs';
import { PUBLIC_APP_ACCESS_TOKEN_KEY } from '../../sdkwork-specs/tools/app-access-token.mjs';
import {
  createInstallPackageBuildPlan,
} from './build-cloud-router-install-package.mjs';
import {
  defaultWebOutputRoot,
  parseArgs as parseWebBuildArgs,
} from './build-cloud-router-web.mjs';
import {
  parseEnv as parseOemBuildEnv,
  readJson as readOemBuildJson,
} from './check-cloud-router-oem-build.mjs';
import { checkArtifactOem } from './check-cloud-router-artifact-oem.mjs';
import {
  resolveOemReleaseContext,
} from './oem-release-context.mjs';
import {
  archiveNameFor as webArchiveNameFor,
  assertWebSourceBelongsToOem,
  defaultWebSourceRoot,
} from './package-cloud-router-web.mjs';
import { parseArgs as parseReleaseArgs, releaseBundleDirectory } from './oem-release.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function releaseEnabledBindings() {
  const catalog = readOemBuildJson(path.join(REPO_ROOT, 'etc', 'oem', 'oem.catalog.json'));
  const bindings = [];
  for (const [key, entry] of Object.entries(catalog.oems ?? {})) {
    const binding = readOemBuildJson(path.resolve(REPO_ROOT, 'etc', 'oem', entry.binding));
    if (binding?.release?.enabled === false) continue;
    bindings.push({ key, binding });
  }
  return bindings;
}

function decodeTokenClaims(token) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
}

test('every release-enabled OEM resolves an isolated release context and surface config set', () => {
  const bindings = releaseEnabledBindings();
  assert.ok(bindings.length >= 3, 'expected at least three release-enabled OEM bindings');
  const keys = new Set();
  const domains = new Set();
  const digests = new Set();
  const profileIds = new Set();
  for (const { key, binding } of bindings) {
    const domain = binding.brand.primaryDomain;
    assert.ok(!keys.has(key));
    assert.ok(!domains.has(domain));
    keys.add(key);
    domains.add(domain);
    const context = resolveOemReleaseContext({ appRoot: REPO_ROOT, oemDomain: domain });
    assert.equal(context.key, key);
    assert.equal(context.domain, domain);
    assert.ok(!digests.has(context.bindingSha256), `duplicate binding digest for ${key}`);
    digests.add(context.bindingSha256);
    verifyOemSurfaceConfigSetIntegrity({ rootDir: REPO_ROOT, domain });
    assert.equal(context.surfaceId, 'sdkwork-cloudrouter');
    assert.equal(context.runtimeTarget, 'container');
    for (const environment of ['development', 'test', 'staging', 'demo', 'production']) {
      const profile = context.environments[environment];
      assert.ok(profile, `${key} missing ${environment}`);
      assert.equal(profile.runtimeEnv.SDKWORK_OEM, key);
      assert.equal(profile.runtimeEnv.SDKWORK_OEM_DOMAIN, domain);
      assert.equal(profile.runtimeEnv.SDKWORK_OEM_BINDING_SHA256, context.bindingSha256);
      assert.equal(profile.runtimeEnv.SDKWORK_OEM_PRIMARY_DOMAIN, domain);
      profileIds.add(`${key}:${environment}:${profile.apiBaseUrl}`);
    }
  }
  assert.equal(profileIds.size, bindings.length * 5);
});

test('all client surfaces and profiles keep per-OEM public application tokens isolated', () => {
  const bindings = releaseEnabledBindings();
  const materialization = readOemBuildJson(
    path.join(REPO_ROOT, 'etc', 'client-env.materialization.json'),
  );
  const surfaces = (materialization.surfaces ?? []).filter((surface) => surface.format !== 'none');
  const environments = ['development', 'test', 'staging', 'demo', 'production'];
  const deploymentProfiles = ['standalone', 'cloud'];
  const seenTokens = new Map();
  let checked = 0;
  for (const { key, binding } of bindings) {
    const domain = binding.brand.primaryDomain;
    for (const surface of surfaces) {
      const anchor = binding.surfaces?.[surface.id]?.deployApplicationId;
      assert.ok(anchor, `${key} binding missing anchor for ${surface.id}`);
      for (const deploymentProfile of deploymentProfiles) {
        for (const environment of environments) {
          const profileId = `${deploymentProfile}.${environment}`;
          if (Array.isArray(surface.excludeProfiles) && surface.excludeProfiles.includes(profileId)) {
            continue;
          }
          const configDir = oemSurfaceConfigDirectory(key, domain);
          const configName = oemSurfaceConfigFileName({
            domain,
            surfaceId: surface.id,
            profileId,
            format: surface.format,
          });
          const configPath = path.join(REPO_ROOT, ...configDir.split('/'), configName);
          assert.ok(existsSync(configPath), `${key}/${surface.id}/${profileId} config missing`);
          const content = readFileSync(configPath, 'utf8');
          const values = surface.format === 'vite'
            ? parseOemBuildEnv(content)
            : JSON.parse(content.replace(/^\uFEFF/u, ''));
          const token = String(values[PUBLIC_APP_ACCESS_TOKEN_KEY] ?? '').trim();
          assert.ok(token, `${key}/${surface.id}/${profileId} token missing`);
          const claims = decodeTokenClaims(token);
          assert.equal(
            String(claims.app_id),
            String(anchor),
            `${key}/${surface.id}/${profileId} token anchor mismatch`,
          );
          assert.equal(claims.tenant_id, binding.environments[environment].tenantId);
          assert.equal(claims.organization_id, String(binding.environments[environment].organizationId ?? '0'));
          assert.equal(claims.environment, environment);
          assert.equal(claims.deployment_profile, deploymentProfile);
          assert.equal(claims.runtime_target, surface.runtimeTarget);
          const recordedOem = values.VITE_SDKWORK_OEM ?? values.SDKWORK_OEM;
          assert.equal(recordedOem, key, `${key}/${surface.id}/${profileId} OEM marker mismatch`);
          const identity = `${key}:${surface.id}:${profileId}`;
          assert.equal(
            seenTokens.get(token) ?? null,
            null,
            `${identity} token leaked from ${seenTokens.get(token)}`,
          );
          seenTokens.set(token, identity);
          checked += 1;
        }
      }
    }
  }
  assert.ok(checked >= 3 * surfaces.length * 8, `expected full multi-OEM matrix, checked ${checked}`);
});

test('cloud web build/package outputs are OEM-isolated and reject a sibling build', () => {
  const buildSettings = parseWebBuildArgs(['--environment', 'production']);
  assert.equal(buildSettings.outputRoot, undefined);
  const bird = resolveOemReleaseContext({ appRoot: REPO_ROOT, oemDomain: 'birdcoder.com' });
  const aida = resolveOemReleaseContext({ appRoot: REPO_ROOT, oemDomain: 'aidaxuesheng.com' });
  const birdRoot = defaultWebOutputRoot({
    oem: { key: bird.key, domain: bird.domain },
    environment: 'production',
  });
  const aidaRoot = defaultWebOutputRoot({
    oem: { key: aida.key, domain: aida.domain },
    environment: 'production',
  });
  assert.notEqual(birdRoot, aidaRoot);
  assert.match(birdRoot.replaceAll('\\', '/'), /dist\/cloud-web\/birdcoder\.com\/production$/u);
  assert.match(aidaRoot.replaceAll('\\', '/'), /dist\/cloud-web\/aidaxuesheng\.com\/production$/u);
  assert.equal(
    defaultWebSourceRoot({ oem: { domain: bird.domain }, environment: 'production' }),
    birdRoot,
  );
  assert.notEqual(
    webArchiveNameFor('production', '1.2.3', bird.domain),
    webArchiveNameFor('production', '1.2.3', aida.domain),
  );
  assert.match(webArchiveNameFor('production', '1.2.3', bird.domain), /birdcoder\.com/u);

  const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'cloudrouter-web-oem-'));
  const sourceRoot = path.join(tempRoot, 'dist', 'cloud-web', bird.domain, 'production');
  mkdirSync(path.join(sourceRoot, 'assets'), { recursive: true });
  const surfaceDir = oemSurfaceConfigDirectory(bird.key, bird.domain);
  const surfaceFile = oemSurfaceConfigFileName({
    domain: bird.domain,
    surfaceId: 'sdkwork-cloudrouter-pc',
    profileId: 'cloud.production',
    format: 'vite',
  });
  const surfaceValues = parseOemBuildEnv(readFileSync(
    path.join(REPO_ROOT, ...surfaceDir.split('/'), surfaceFile),
    'utf8',
  ));
  writeFileSync(
    path.join(sourceRoot, 'runtime-env.json'),
    `${JSON.stringify({
      environment: 'production',
      profileId: 'cloud.production',
      SDKWORK_OEM: bird.key,
      SDKWORK_OEM_BINDING_SHA256: bird.bindingSha256,
    }, null, 2)}\n`,
  );
  writeFileSync(path.join(sourceRoot, 'index.html'), '<!doctype html><div id="root"></div>');
  writeFileSync(
    path.join(sourceRoot, 'assets', 'credential-entry.js'),
    `window.__TOKEN__ = ${JSON.stringify(surfaceValues[PUBLIC_APP_ACCESS_TOKEN_KEY])};\n`,
  );

  const selectedBird = {
    key: bird.key,
    domain: bird.domain,
    digest: bird.bindingSha256,
  };
  const selectedAida = {
    key: aida.key,
    domain: aida.domain,
    digest: aida.bindingSha256,
  };
  assert.doesNotThrow(() => assertWebSourceBelongsToOem({
    root: REPO_ROOT,
    selectedOem: selectedBird,
    environment: 'production',
    sourceRoot,
  }));
  assert.throws(
    () => assertWebSourceBelongsToOem({
      root: REPO_ROOT,
      selectedOem: selectedAida,
      environment: 'production',
      sourceRoot,
    }),
    /records SDKWORK_OEM=birdcoder, expected aidaxuesheng/u,
  );
});

test('canonical container install package stays OEM-neutral while host packages carry OEM identity', () => {
  const context = resolveOemReleaseContext({ appRoot: REPO_ROOT, oemDomain: 'birdcoder.com' });
  const outputDir = mkdtempSync(path.join(os.tmpdir(), 'cloudrouter-install-package-'));
  const stagingRoot = path.join(outputDir, 'staging');
  const containerPlan = createInstallPackageBuildPlan({
    packageId: 'linux-x64-container',
    version: '9.9.9',
    root: REPO_ROOT,
    stagingRoot,
    outputDir,
    requireStagedFiles: false,
    oemContext: context,
  });
  assert.equal(containerPlan.embedOem, false);
  assert.equal(containerPlan.oem, null);
  assert.equal(containerPlan.package.archiveName, 'cloudrouter-linux-x64-container-9.9.9.tar.gz');
  assert.ok(!containerPlan.entries.some((entry) => entry.archivePath.startsWith('oem/')));

  const hostPlan = createInstallPackageBuildPlan({
    packageId: 'linux-x64-archive',
    version: '9.9.9',
    root: REPO_ROOT,
    stagingRoot,
    outputDir,
    requireStagedFiles: false,
    oemContext: context,
  });
  assert.equal(hostPlan.embedOem, true);
  assert.equal(hostPlan.oem.domain, 'birdcoder.com');
  assert.equal(
    hostPlan.package.archiveName,
    'cloudrouter-linux-x64-archive-birdcoder.com-9.9.9.tar.gz',
  );
  assert.ok(hostPlan.entries.some((entry) => entry.archivePath === 'oem/manifest.json'));
});

test('built browser artifact checks reject stale sibling OEM tokens and accept the selected OEM', () => {
  const context = resolveOemReleaseContext({ appRoot: REPO_ROOT, oemDomain: 'aidaxuesheng.com' });
  const tempDist = mkdtempSync(path.join(os.tmpdir(), 'cloudrouter-artifact-oem-'));
  const surfaceDir = oemSurfaceConfigDirectory(context.key, context.domain);
  const surfaceFile = oemSurfaceConfigFileName({
    domain: context.domain,
    surfaceId: 'sdkwork-cloudrouter-h5',
    profileId: 'standalone.production',
    format: 'vite',
  });
  const surfaceValues = parseOemBuildEnv(readFileSync(
    path.join(REPO_ROOT, ...surfaceDir.split('/'), surfaceFile),
    'utf8',
  ));
  writeFileSync(
    path.join(tempDist, 'runtime-env.json'),
    `${JSON.stringify({
      environment: 'production',
      profileId: 'standalone.production',
      SDKWORK_OEM: context.key,
      SDKWORK_OEM_BINDING_SHA256: context.bindingSha256,
    }, null, 2)}\n`,
  );
  writeFileSync(path.join(tempDist, 'index.html'), '<!doctype html>');
  writeFileSync(
    path.join(tempDist, 'credential-entry.js'),
    `window.__TOKEN__ = ${JSON.stringify(surfaceValues[PUBLIC_APP_ACCESS_TOKEN_KEY])};\n`,
  );
  assert.deepEqual(checkArtifactOem({
    root: REPO_ROOT,
    distDir: tempDist,
    oemDomain: context.domain,
    surfaceId: 'sdkwork-cloudrouter-h5',
    profileId: 'standalone.production',
  }), []);
  const wrongOemIssues = checkArtifactOem({
    root: REPO_ROOT,
    distDir: tempDist,
    oemDomain: 'birdcoder.com',
    surfaceId: 'sdkwork-cloudrouter-h5',
    profileId: 'standalone.production',
  });
  assert.ok(wrongOemIssues.some((issue) => /SDKWORK_OEM=aidaxuesheng, expected birdcoder/u.test(issue)));
  writeFileSync(path.join(tempDist, 'credential-entry.js'), 'window.__TOKEN__ = "foreign";\n');
  assert.ok(checkArtifactOem({
    root: REPO_ROOT,
    distDir: tempDist,
    oemDomain: context.domain,
    surfaceId: 'sdkwork-cloudrouter-h5',
    profileId: 'standalone.production',
  }).some((issue) => /does not contain the aidaxuesheng\/aidaxuesheng\.com public application token/u.test(issue)));
});

test('OEM release and deployment entrypoints require explicit domain-scoped bundles', () => {
  const parsed = parseReleaseArgs([
    '--environment', 'production',
    '--oem-domain', 'birdcoder.com',
    '--dry-run',
  ]);
  assert.equal(parsed.oemDomain, 'birdcoder.com');
  assert.equal(parsed.environment, 'production');
  assert.equal(parsed.dryRun, true);
  const birdBundle = releaseBundleDirectory({ oemDomain: 'birdcoder.com', version: '1.2.3' });
  const aidaBundle = releaseBundleDirectory({ oemDomain: 'aidaxuesheng.com', version: '1.2.3' });
  assert.notEqual(birdBundle, aidaBundle);
  assert.match(birdBundle.replaceAll('\\', '/'), /dist\/docker-install\/birdcoder\.com\/sdkwork-cloudrouter-birdcoder\.com-1\.2\.3\.bundle$/u);
  assert.match(aidaBundle.replaceAll('\\', '/'), /dist\/docker-install\/aidaxuesheng\.com\/sdkwork-cloudrouter-aidaxuesheng\.com-1\.2\.3\.bundle$/u);

  for (const file of [
    'bin/docker-release.sh',
    'bin/lib/module.sh',
    'bin/docker-bundle-deploy.sh',
    'bin/docker-bundle-release.sh',
    'deployments/docker/bundle/compose/docker-compose.bundle.yml',
  ]) {
    const text = readFileSync(path.join(REPO_ROOT, file), 'utf8');
    if (file === 'bin/docker-release.sh') {
      assert.match(text, /SDKWORK_ENTRY="docker-release"/u);
      continue;
    }
    assert.match(text, /oem-domain|OEM_DOMAIN|SDKWORK_OEM/u, `${file} must carry OEM isolation`);
  }
  const moduleSh = readFileSync(path.join(REPO_ROOT, 'bin', 'lib', 'module.sh'), 'utf8');
  for (const hook of [
    'sdkwork_release_container()',
    'sdkwork_module_install_bundle_dir()',
    'sdkwork_module_verify_oem_bundle()',
    'sdkwork_module_backup_profile()',
  ]) {
    assert.ok(moduleSh.includes(hook), `module.sh missing ${hook}`);
  }
  assert.match(moduleSh, /check-cloud-router-artifact-oem\.mjs/u);
  assert.match(moduleSh, /cloudrouter-\*-archive-\$\{SDKWORK_BIN_OEM_DOMAIN\}/u);
});
