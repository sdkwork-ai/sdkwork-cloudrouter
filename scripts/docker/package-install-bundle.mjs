#!/usr/bin/env node
/**
 * Package the Cloud Router unified install bundle for one explicit OEM domain.
 *
 * The canonical container image is OEM-neutral; OEM identity is rendered from
 * the immutable binding into the domain-isolated bundle under
 * `dist/docker-install/<domain>/sdkwork-cloudrouter-<domain>-<version>.bundle`.
 * No tracked topology carrier is read as a release selector or rewritten here.
 */

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createReadStream, createWriteStream } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { createGzip } from 'node:zlib';

import {
  artifactOemMetadata,
  resolveOemReleaseContext,
  verifyOemArtifactFiles,
  verifyOemReleaseContext,
  writeOemArtifactFiles,
} from '../oem-release-context.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_OUTPUT_ROOT = path.join(REPO_ROOT, 'dist', 'docker-install');
const DEFAULT_IMAGE_REPOSITORY = 'registry.sdkwork.com/apps/sdkwork-cloudrouter';
const ENVIRONMENTS = Object.freeze(['development', 'test', 'staging', 'demo', 'production']);
let activeStageDir = '';

function normalizeVersion(value) {
  const text = String(value ?? '').trim();
  if (!/^[0-9A-Za-z][0-9A-Za-z._+-]*$/u.test(text) || /^latest$/iu.test(text)) {
    throw new Error(`Invalid immutable package version: ${value}`);
  }
  return text;
}

function appVersion() {
  const manifest = JSON.parse(
    readFileSync(path.join(REPO_ROOT, 'agent.app.config.json'), 'utf8').replace(/^\uFEFF/u, ''),
  );
  return normalizeVersion(manifest?.release?.currentVersion);
}

function parseArgs(argv) {
  const settings = {
    version: appVersion(),
    tag: undefined,
    repository: process.env.SDKWORK_CONTAINER_REPOSITORY || DEFAULT_IMAGE_REPOSITORY,
    outputRoot: DEFAULT_OUTPUT_ROOT,
    skipImageBuild: false,
    dryRun: false,
    help: false,
    oemDomain: '',
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--') continue;
    const next = () => {
      const value = argv[++index];
      if (!value || value.startsWith('-')) throw new Error(`${argument} requires a value`);
      return value;
    };
    switch (argument) {
      case '--version': settings.version = normalizeVersion(next()); break;
      case '--tag': settings.tag = normalizeVersion(next()); break;
      case '--repository': settings.repository = next(); break;
      case '--out': settings.outputRoot = path.resolve(next()); break;
      case '--oem-domain': settings.oemDomain = next().trim(); break;
      case '--skip-image-build': settings.skipImageBuild = true; break;
      case '--dry-run': settings.dryRun = true; break;
      case '--help':
      case '-h': settings.help = true; break;
      default: throw new Error(`unsupported option: ${argument}`);
    }
  }
  settings.tag ??= settings.version;
  settings.tag = normalizeVersion(settings.tag);
  return settings;
}

function printHelp() {
  console.log(`Usage: node scripts/docker/package-install-bundle.mjs [options]

Package the Cloud Router unified install bundle.

Options:
  --version <semver>   Default: agent.app.config.json release.currentVersion
  --tag <image-tag>    Default: release version
  --repository <repo>  Image repository (default: ${DEFAULT_IMAGE_REPOSITORY})
  --out <dir>          Output root (default: dist/docker-install)
  --skip-image-build   Require an already-built image; do not invoke the container build
  --oem-domain <domain> Explicit OEM domain (required for OEM-hosting roots)
  --dry-run            Print the resolved plan only
  --help, -h           Show this help`);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? REPO_ROOT,
    encoding: 'utf8',
    stdio: options.stdio ?? 'inherit',
    timeout: options.timeoutMs ?? 60 * 60 * 1000,
    windowsHide: true,
  });
  if (result.error || result.status !== 0) {
    const detail = result.error?.message ?? `exit ${result.status}`;
    throw new Error(`${command} ${args.join(' ')} failed: ${detail}`);
  }
  return result;
}

function imageRef(repository, tag) {
  return `${repository}:${tag}`;
}

function imageExists(ref) {
  return spawnSync('docker', ['image', 'inspect', ref], {
    stdio: 'ignore',
    windowsHide: true,
  }).status === 0;
}

function inspectedImageId(ref) {
  const result = spawnSync('docker', ['image', 'inspect', '--format', '{{.Id}}', ref], {
    encoding: 'utf8',
    windowsHide: true,
  });
  return result.status === 0 ? result.stdout.trim() : '';
}

function buildImage(settings, ref) {
  if (imageExists(ref)) {
    console.log(`image already present: ${ref}`);
    return;
  }
  if (settings.skipImageBuild) {
    throw new Error(`image missing and --skip-image-build set: ${ref}`);
  }
  run('node', [
    path.join(REPO_ROOT, 'scripts', 'build-cloud-router-container.mjs'),
    '--version',
    settings.version,
    '--tag',
    ref,
    '--deployment-profile',
    'standalone',
    ...(settings.oemDomain ? ['--oem-domain', settings.oemDomain] : []),
  ]);
  if (!imageExists(ref)) {
    throw new Error(`image was not produced: ${ref}`);
  }
}

function assertBuiltImageIdentity(ref, oemContext, version) {
  const manifestPath = path.join(REPO_ROOT, 'dist', 'container-image.json');
  if (!existsSync(manifestPath)) {
    throw new Error(`container image identity manifest is missing: ${manifestPath}`);
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/u, ''));
  if (manifest?.imageTag !== ref) {
    throw new Error(
      `container image manifest ${manifestPath} records ${manifest?.imageTag ?? '<none>'}, expected ${ref}`,
    );
  }
  if (manifest?.version !== version) {
    throw new Error(`container image manifest version ${manifest?.version ?? '<none>'} does not match ${version}`);
  }
  if (manifest?.imageId !== inspectedImageId(ref)) {
    throw new Error(`container image ${ref} does not match recorded immutable image id`);
  }
  if (manifest?.oem !== null) {
    throw new Error(
      `container image ${ref} still embeds OEM identity; only OEM-neutral images can be shared by install bundles`,
    );
  }
  return manifest;
}

function bundleDirectory(settings, oemContext) {
  const stem = 'sdkwork-cloudrouter';
  if (!oemContext) {
    return path.join(settings.outputRoot, `${stem}-install-${settings.version}.bundle`);
  }
  return path.join(
    settings.outputRoot,
    oemContext.domain,
    `${stem}-${oemContext.domain}-${settings.version}.bundle`,
  );
}

function reusableBundle({ bundleDir, ref, oemContext, version, imageManifest }) {
  const manifestPath = path.join(bundleDir, 'manifest.json');
  if (!existsSync(manifestPath)) {
    return { reuse: false, reason: '' };
  }
  let recorded;
  try {
    recorded = JSON.parse(readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/u, ''));
  } catch {
    return { reuse: false, reason: `existing bundle manifest is unreadable: ${manifestPath}` };
  }
  const expectedOem = oemContext ? artifactOemMetadata(oemContext) : null;
  const sameOem = (recorded?.oem?.key ?? null) === (expectedOem?.key ?? null)
    && (recorded?.oem?.domain ?? null) === (expectedOem?.domain ?? null)
    && (recorded?.oem?.bindingSha256 ?? null) === (expectedOem?.bindingSha256 ?? null);
  const imagePath = path.join(bundleDir, 'image.tar.gz');
  const checksumPath = path.join(bundleDir, 'image.sha256');
  const sizeMatches = existsSync(imagePath)
    && Number.isSafeInteger(recorded?.imageBytes)
    && statSync(imagePath).size === recorded.imageBytes;
  if (
    !sameOem
    || recorded?.version !== version
    || recorded?.image !== ref
    || recorded?.imageTag !== imageManifest.imageTag
    || recorded?.imageId !== imageManifest.imageId
    || !sizeMatches
    || !existsSync(checksumPath)
    || readFileSync(checksumPath, 'utf8').trim().split(/\s+/u)[0] !== recorded?.imageSha256
  ) {
    return {
      reuse: false,
      reason:
        `bundle directory already exists for ${version} but does not match the current OEM/image identity: ${bundleDir}`,
    };
  }
  try {
    if (oemContext) {
      verifyOemArtifactFiles({
        appRoot: REPO_ROOT,
        outDir: bundleDir,
        oemDomain: oemContext.domain,
      });
    }
  } catch {
    return { reuse: false, reason: `bundle OEM identity is stale: ${bundleDir}` };
  }
  return { reuse: true, manifest: recorded };
}

async function saveImage(ref, destination) {
  const child = spawn('docker', ['save', ref], {
    stdio: ['ignore', 'pipe', 'inherit'],
    windowsHide: true,
  });
  const exited = new Promise((resolve, reject) => {
    child.on('exit', (code) => resolve(code));
    child.on('error', reject);
  });
  await pipeline(child.stdout, createGzip({ level: 1 }), createWriteStream(destination));
  const code = await exited;
  if (code !== 0) {
    throw new Error(`docker save exited ${code}`);
  }
}

async function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

const BUNDLE_README = `# sdkwork-cloudrouter install bundle

Self-contained deployment bundle for the OEM-neutral Cloud Router image.
Every environment's OEM runtime identity lives under oem/<environment>.env and
oem/manifest.json; deployment verifies the selected --oem-domain against them.

    bash deploy.sh --environment <env> --oem-domain <domain> [--replicas N] [--embedded]
    bash release.sh status --environment <env>
`;

async function main() {
  const settings = parseArgs(process.argv.slice(2));
  if (settings.help) {
    printHelp();
    return;
  }
  const ref = imageRef(settings.repository, settings.tag);
  const catalogPath = path.join(REPO_ROOT, 'etc', 'oem', 'oem.catalog.json');
  if (!settings.oemDomain && existsSync(catalogPath)) {
    throw new Error('OEM hosting is enabled; pass --oem-domain <domain>');
  }
  const oemContext = settings.oemDomain
    ? resolveOemReleaseContext({ appRoot: REPO_ROOT, oemDomain: settings.oemDomain })
    : null;
  if (oemContext) {
    verifyOemReleaseContext({ appRoot: REPO_ROOT, oemDomain: oemContext.domain });
  }
  const bundleDir = bundleDirectory(settings, oemContext);
  console.log(`bundle directory: ${bundleDir}`);
  console.log(`image: ${ref}`);
  console.log(`OEM: ${oemContext ? `${oemContext.key}/${oemContext.domain}` : '<none>'}`);
  if (settings.dryRun) {
    console.log(`docker save ${ref} | gzip -> ${path.join(bundleDir, 'image.tar.gz')}`);
    console.log('compose templates: deployments/docker/bundle/compose/docker-compose.bundle.yml');
    console.log(`env templates: ${ENVIRONMENTS.map((env) => `deployments/docker/bundle/env/${env}.env.example`).join(', ')}`);
    console.log('deploy script: bin/docker-bundle-deploy.sh -> deploy.sh');
    console.log('release lifecycle script: bin/docker-bundle-release.sh -> release.sh');
    return;
  }

  buildImage(settings, ref);
  const imageManifest = assertBuiltImageIdentity(ref, oemContext, settings.version);
  const existingBundle = reusableBundle({
    bundleDir,
    ref,
    oemContext,
    version: settings.version,
    imageManifest,
  });
  if (existingBundle.reuse) {
    const actualDigest = await sha256File(path.join(bundleDir, 'image.tar.gz'));
    if (actualDigest !== existingBundle.manifest.imageSha256) {
      throw new Error(`existing bundle image checksum mismatch: ${bundleDir}`);
    }
    console.log(`reusing verified immutable bundle: ${bundleDir}`);
    return;
  }
  if (existingBundle.reason) {
    throw new Error(`${existingBundle.reason}; publish a new immutable version`);
  }

  const stageDir = `${bundleDir}.staging-${process.pid}-${Date.now()}`;
  activeStageDir = stageDir;
  mkdirSync(path.join(stageDir, 'compose'), { recursive: true });
  mkdirSync(path.join(stageDir, 'env'), { recursive: true });

  console.log(`saving image ${ref} (gzip, this can take several minutes)...`);
  const imageTgz = path.join(stageDir, 'image.tar.gz');
  await saveImage(ref, imageTgz);
  const digest = await sha256File(imageTgz);
  const imageBytes = statSync(imageTgz).size;
  writeFileSync(path.join(stageDir, 'image.sha256'), `${digest}  image.tar.gz\n`);
  writeFileSync(
    path.join(stageDir, 'image.env'),
    `SDKWORK_CLOUDROUTER_IMAGE_TAG=${settings.tag}\n`,
  );

  copyFileSync(
    path.join(REPO_ROOT, 'deployments', 'docker', 'bundle', 'compose', 'docker-compose.bundle.yml'),
    path.join(stageDir, 'compose', 'docker-compose.bundle.yml'),
  );
  for (const environment of ENVIRONMENTS) {
    const source = path.join(REPO_ROOT, 'deployments', 'docker', 'bundle', 'env', `${environment}.env.example`);
    if (!existsSync(source)) throw new Error(`env template missing: ${source}`);
    copyFileSync(source, path.join(stageDir, 'env', `${environment}.env.example`));
  }
  const deployScript = path.join(stageDir, 'deploy.sh');
  copyFileSync(path.join(REPO_ROOT, 'bin', 'docker-bundle-deploy.sh'), deployScript);
  const releaseScript = path.join(stageDir, 'release.sh');
  copyFileSync(path.join(REPO_ROOT, 'bin', 'docker-bundle-release.sh'), releaseScript);
  // Server-only credential initialization (`APP_ACCESS_TOKEN_SPEC.md` §10,
  // `DOCKER_SPEC.md` §4.1): every standalone/cloud deployment ships the
  // canonical public access-token generator and account operator beside
  // deploy.sh so it can create the system developer and generate TENANT or
  // ORGANIZATION tokens without exposing an HTTP route.
  const opsDir = path.join(stageDir, 'ops');
  mkdirSync(opsDir, { recursive: true });
  const specsRoot = path.resolve(REPO_ROOT, '..', 'sdkwork-specs');
  const iamRoot = path.resolve(REPO_ROOT, '..', 'sdkwork-iam');
  const opsSources = [
    [path.join(specsRoot, 'tools', 'app-access-token.mjs'), path.join(opsDir, 'app-access-token.mjs')],
    [path.join(iamRoot, 'tools', 'account-operations', 'iam-account', 'iam-account.mjs'), path.join(opsDir, 'iam-account.mjs')],
    [path.join(iamRoot, 'tools', 'account-operations', 'iam-account', 'iam-client.mjs'), path.join(opsDir, 'iam-client.mjs')],
    [path.join(iamRoot, 'tools', 'account-operations', 'iam-account', 'account-types.mjs'), path.join(opsDir, 'account-types.mjs')],
    [path.join(iamRoot, 'tools', 'account-operations', 'iam-account', 'account-types.json'), path.join(opsDir, 'account-types.json')],
    [path.join(iamRoot, 'tools', 'account-operations', 'iam-account', 'README.md'), path.join(opsDir, 'README.md')],
    [path.join(REPO_ROOT, 'scripts', 'docker', 'ops', 'iam-account'), path.join(stageDir, 'iam-account')],
    [path.join(REPO_ROOT, 'scripts', 'docker', 'ops', 'app-access-token'), path.join(stageDir, 'app-access-token')],
  ];
  for (const [source, destination] of opsSources) {
    if (!existsSync(source)) {
      throw new Error(`credential operations source is missing: ${source}`);
    }
    copyFileSync(source, destination);
  }
  spawnSync('chmod', ['0755', deployScript, releaseScript,
    path.join(stageDir, 'iam-account'), path.join(stageDir, 'app-access-token')], { stdio: 'ignore' });

  writeFileSync(
    path.join(stageDir, 'manifest.json'),
    `${JSON.stringify(
      {
        kind: 'sdkwork.component-deployment-bundle',
        application: 'sdkwork-cloudrouter',
        deploymentProfile: 'standalone',
        version: settings.version,
        image: ref,
        imageTag: settings.tag,
        imageId: imageManifest.imageId,
        imageSha256: digest,
        imageBytes,
        sourceIdentity: imageManifest.sourceIdentity ?? null,
        environments: ENVIRONMENTS,
        dependencyModes: ['external', 'embedded'],
        multiInstance: true,
        healthPath: '/healthz',
        readinessPath: '/readyz',
        createdAt: process.env.SOURCE_DATE_EPOCH
          ? new Date(Number(process.env.SOURCE_DATE_EPOCH) * 1000).toISOString()
          : new Date().toISOString(),
        spec: [
          'DEPLOYMENT_SPEC.md#6',
          'OEM_DEPLOYMENT_SPEC.md#8',
          'OEM_SURFACE_CONFIG_SPEC.md#5',
        ],
        oem: oemContext
          ? {
            key: oemContext.key,
            domain: oemContext.domain,
            bindingSha256: oemContext.bindingSha256,
            surfaceId: oemContext.surfaceId,
            runtimeTarget: oemContext.runtimeTarget,
            surfaceConfigFile: oemContext.surfaceConfigFile,
            surfaceConfigSha256: oemContext.surfaceConfigSha256,
          }
          : null,
      },
      null,
      2,
    )}\n`,
  );
  writeOemArtifactFiles({ appRoot: REPO_ROOT, context: oemContext, outDir: stageDir });
  if (oemContext) {
    verifyOemArtifactFiles({
      appRoot: REPO_ROOT,
      outDir: stageDir,
      oemDomain: oemContext.domain,
    });
    const bundleManifest = JSON.parse(readFileSync(path.join(stageDir, 'manifest.json'), 'utf8'));
    if (
      bundleManifest?.oem?.key !== oemContext.key
      || bundleManifest?.oem?.domain !== oemContext.domain
      || bundleManifest?.oem?.bindingSha256 !== oemContext.bindingSha256
    ) {
      throw new Error('packaged bundle manifest OEM identity does not match the selected binding');
    }
  }
  writeFileSync(path.join(stageDir, 'README.md'), BUNDLE_README);
  mkdirSync(path.dirname(bundleDir), { recursive: true });
  if (existsSync(bundleDir)) {
    throw new Error(`bundle destination appeared during packaging; refusing to overwrite: ${bundleDir}`);
  }
  renameSync(stageDir, bundleDir);
  activeStageDir = '';
  console.log(`packaged ${bundleDir}`);
  console.log(`  image:    ${ref}`);
  console.log(`  sha256:   ${digest}`);
  if (oemContext) {
    console.log(`  OEM:      ${oemContext.key}/${oemContext.domain} (${oemContext.bindingSha256})`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    if (activeStageDir && existsSync(activeStageDir)) {
      rmSync(activeStageDir, { recursive: true, force: true });
    }
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}

export {
  assertBuiltImageIdentity,
  bundleDirectory,
  main,
  parseArgs,
  reusableBundle,
};
