#!/usr/bin/env node

import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';

function printHelp() {
  console.log(`Usage: node scripts/verify-cloud-router-application.mjs [options]

Run the standard sdkwork-cloudrouter verification sequence.

Options:
  --fast                 Run the low-cost local iteration gate for Codex loops.
  --precommit            Run the staged, commit-time verification gate.
  --ci                   Run the pull-request CI verification gate.
  --parallel             Run dependency-safe verification groups concurrently.
  --concurrency <count>  Maximum commands to run at once in a parallel group. Defaults to 4.
  --build-jobs <count>   Override Cargo build parallelism for Rust verify steps.
  --with-edge-dev-smoke  Also run the real pnpm dev:server edge server smoke.
  --skip-edge-dev-smoke
                         Skip the real pnpm dev:server edge server smoke even when CI or env opts in.
  --skip-rust-tests      Skip cargo test --workspace.
  --skip-python-tests    Skip python -B -m unittest discover tests.
  --skip-schema-gate     Skip python -B -m tools.schema_quality_gate.
  --skip-contract-guardians
                         Skip SDK, architecture, OpenAPI, frontend, Flyway, and legacy audits.
  --dry-run              Print commands without executing them.
  -h, --help             Show this help.
`);
}

function parseArgs(argv) {
  const settings = {
    buildJobs: null,
    fast: false,
    precommit: false,
    ci: false,
    parallel: false,
    concurrency: 4,
    withEdgeDevSmoke: false,
    skipEdgeDevSmoke: false,
    skipRustTests: false,
    skipPythonTests: false,
    skipSchemaGate: false,
    skipContractGuardians: false,
    dryRun: false,
    help: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--') {
      continue;
    }
    switch (arg) {
      case '--build-jobs':
        index += 1;
        if (!argv[index] || !/^[1-9][0-9]*$/u.test(argv[index])) {
          throw new Error('--build-jobs requires a positive integer');
        }
        settings.buildJobs = argv[index];
        break;
      case '--fast':
        settings.fast = true;
        break;
      case '--precommit':
        settings.precommit = true;
        break;
      case '--ci':
        settings.ci = true;
        break;
      case '--parallel':
        settings.parallel = true;
        break;
      case '--concurrency':
        index += 1;
        if (!argv[index] || !/^[1-9][0-9]*$/u.test(argv[index])) {
          throw new Error('--concurrency requires a positive integer');
        }
        settings.concurrency = Number(argv[index]);
        break;
      case '--with-edge-dev-smoke':
        settings.withEdgeDevSmoke = true;
        settings.skipEdgeDevSmoke = false;
        break;
      case '--skip-edge-dev-smoke':
        settings.withEdgeDevSmoke = false;
        settings.skipEdgeDevSmoke = true;
        break;
      case '--skip-rust-tests':
        settings.skipRustTests = true;
        break;
      case '--skip-python-tests':
        settings.skipPythonTests = true;
        break;
      case '--skip-schema-gate':
        settings.skipSchemaGate = true;
        break;
      case '--skip-contract-guardians':
        settings.skipContractGuardians = true;
        break;
      case '--dry-run':
        settings.dryRun = true;
        break;
      case '--help':
      case '-h':
        settings.help = true;
        break;
      default:
        throw new Error(`Unsupported verify option: ${arg}`);
    }
  }

  const profileCount = Number(settings.fast) + Number(settings.precommit) + Number(settings.ci);
  if (profileCount > 1) {
    throw new Error('Choose only one verification profile: --fast, --precommit, or --ci');
  }

  return settings;
}

function mergeRustFlags(existing, requiredFlag) {
  const flags = (existing ?? '').trim();
  if (!flags) {
    return requiredFlag;
  }
  if (flags.includes(requiredFlag)) {
    return flags;
  }
  return `${flags} ${requiredFlag}`;
}

function pnpmCommand(platform = process.platform) {
  return platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
}

function isEnabled(value) {
  return ['1', 'true', 'yes', 'on'].includes(String(value ?? '').trim().toLowerCase());
}

function shouldRunEdgeDevSmoke(settings, env = process.env) {
  if (settings.skipEdgeDevSmoke || isEnabled(env.CLOUDROUTER_EDGE_DEV_SMOKE_SKIP)) {
    return false;
  }
  return (
    settings.withEdgeDevSmoke === true
    || isEnabled(env.CLOUDROUTER_VERIFY_EDGE_DEV_SMOKE)
    || isEnabled(env.CLOUDROUTER_EDGE_DEV_SMOKE_REQUIRED)
  );
}

function cargoVerifyEnv(env = process.env) {
  const verifyEnv = {
    ...env,
    CARGO_TARGET_DIR: env.CLOUDROUTER_VERIFY_CARGO_TARGET_DIR || env.CARGO_TARGET_DIR || 'target-verify',
    CARGO_INCREMENTAL: '0',
    CARGO_PROFILE_DEV_DEBUG: '0',
    CARGO_PROFILE_DEV_INCREMENTAL: 'false',
    CARGO_PROFILE_TEST_DEBUG: '0',
    CARGO_PROFILE_TEST_INCREMENTAL: 'false',
  };
  delete verifyEnv.CARGO_BUILD_JOBS;
  return verifyEnv;
}

function buildCargoVerificationEnv(env = process.env, settings = {}) {
  const verifyEnv = cargoVerifyEnv(env);
  if (settings.buildJobs) {
    verifyEnv.CARGO_BUILD_JOBS = settings.buildJobs;
  }
  return verifyEnv;
}

const COMMERCIAL_CONTRACT_GUARDIANS = [
  ['sdkwork standard alignment guard', 'tools.sdkwork_standard_alignment_guardian', ['--strict']],
  ['repository delivery guard', 'tools.repository_delivery_guardian'],
  ['cloudrouter generated SDK guard', 'tools.cloudrouter_sdk_guardian'],
  ['cloudrouter project skill guard', 'tools.cloudrouter_skill_guardian'],
  ['architecture standard guard', 'tools.architecture_standard_guardian'],
  ['rust backend architecture guard', 'tools.rust_backend_architecture_guardian'],
  ['gateway openapi freshness check', 'tools.cloudrouter_gateway_openapi_generator', ['--check']],
  ['openapi precision audit', 'tools.cloudrouter_openapi_precision_audit'],
  ['payload SDK audit', 'tools.cloudrouter_payload_sdk_audit'],
  ['frontend static source manifest check', 'tools.frontend_static_source_manifest', ['--check']],
  ['frontend contract guard', 'tools.frontend_contract_guardian'],
  ['schema registry guard', 'tools.schema_guardian'],
  ['flyway schema contract audit', 'tools.flyway_schema_contract_audit'],
  ['frontend operation audit', 'tools.frontend_operation_audit'],
  ['frontend field audit', 'tools.frontend_field_audit'],
  ['java legacy contract audit', 'tools.java_legacy_contract_audit'],
];

function buildCommercialContractGuardianPlan(env = process.env) {
  return COMMERCIAL_CONTRACT_GUARDIANS.map(([label, moduleName, extraArgs = []]) => ({
    label,
    command: 'python',
    args: ['-B', '-m', moduleName, ...extraArgs],
    env,
  }));
}

function buildTopologyVerificationPlan(env = process.env) {
  return [
    {
      label: 'topology spec validate',
      command: 'node',
      args: [
        '../sdkwork-app-topology/scripts/sdkwork-topology.mjs',
        'validate',
        '--root',
        '.',
        '--spec',
        'specs/topology.spec.json',
      ],
      env,
    },
    {
      label: 'topology contract tests',
      command: 'node',
      args: [
        '--test',
        '--experimental-test-isolation=none',
        'scripts/verify-cloud-router-topology.test.mjs',
      ],
      env,
    },
    {
      label: 'app-topology core tests',
      command: 'node',
      args: [
        '--test',
        '--experimental-test-isolation=none',
        '../sdkwork-app-topology/tests/topology-core.test.mjs',
      ],
      env,
    },
    {
      label: 'IAM embedded bootstrap workspace audit',
      command: 'node',
      args: ['../sdkwork-specs/tools/audit-iam-embedded-bootstrap-workspace.mjs'],
      env,
    },
  ];
}

function buildSdkRuntimeBuildPlan(env = process.env) {
  return [
    {
      label: 'app SDK runtime build',
      command: pnpmCommand(),
      args: ['--dir', 'sdks/cloudrouter-app-sdk/cloudrouter-app-sdk-typescript/generated/server-openapi', 'build'],
      env,
    },
    {
      label: 'backend SDK runtime build',
      command: pnpmCommand(),
      args: ['--dir', 'sdks/cloudrouter-backend-sdk/cloudrouter-backend-sdk-typescript/generated/server-openapi', 'build'],
      env,
    },
    {
      label: 'open SDK runtime build',
      command: pnpmCommand(),
      args: ['--dir', 'sdks/cloudrouter-open-sdk/cloudrouter-open-sdk-typescript/generated/server-openapi', 'build'],
      env,
    },
  ];
}

function buildApplicationEnvVerificationPlan(env = process.env) {
  return [
    {
      label: 'application env standard check',
      command: pnpmCommand(),
      args: ['check:application-env'],
      env,
    },
  ];
}

function buildDatabaseAndGatewayVerificationPlan(env = process.env) {
  return [
    {
      label: 'gateway request identity check',
      command: pnpmCommand(),
      args: ['check:gateway-request-identity'],
      env,
    },
    {
      label: 'database framework standard check',
      command: pnpmCommand(),
      args: ['db:validate'],
      env,
    },
  ];
}

function buildFastVerificationPlan(env = process.env) {
  return [
    {
      label: 'sdkwork-models catalog check',
      command: pnpmCommand(),
      args: ['models:check'],
      env,
    },
    {
      label: 'cloud router download catalog check',
      command: pnpmCommand(),
      args: ['downloads:check'],
      env,
    },
    {
      label: 'app store seed check',
      command: pnpmCommand(),
      args: ['app-store:seed:check'],
      env,
    },
    {
      label: 'skills seed check',
      command: pnpmCommand(),
      args: ['skills:seed:check'],
      env,
    },
    {
      label: 'repository delivery guard',
      command: 'python',
      args: ['-B', '-m', 'tools.repository_delivery_guardian'],
      env,
    },
    {
      label: 'agent workflow standard check',
      command: pnpmCommand(),
      args: ['check:agent-workflow-standard'],
      env,
    },
    {
      label: 'pnpm script standard check',
      command: pnpmCommand(),
      args: ['check:pnpm-script-standard'],
      env,
    },
    {
      label: 'api contract materialization check',
      command: pnpmCommand(),
      args: ['api:materialize:check'],
      env,
    },
    {
      label: 'payment money units check',
      command: pnpmCommand(),
      args: ['check:payment-money-units'],
      env,
    },
    ...buildApplicationEnvVerificationPlan(env),
    ...buildTopologyVerificationPlan(env),
    {
      label: 'tooling contract tests',
      command: 'node',
      args: ['scripts/run-cloud-router-application.test.mjs'],
      env,
    },
    ...buildSdkRuntimeBuildPlan(env),
    {
      label: 'portal auth runtime tests',
      command: pnpmCommand(),
      args: ['--dir', 'apps/sdkwork-cloudrouter-pc', 'exec', 'tsx', 'auth-runtime.test.ts'],
      env,
    },
  ];
}

function buildPrecommitVerificationPlan(env = process.env) {
  return [
    {
      label: 'sdkwork-models catalog check',
      command: pnpmCommand(),
      args: ['models:check'],
      env,
    },
    {
      label: 'cloud router download catalog check',
      command: pnpmCommand(),
      args: ['downloads:check'],
      env,
    },
    {
      label: 'app store seed check',
      command: pnpmCommand(),
      args: ['app-store:seed:check'],
      env,
    },
    {
      label: 'skills seed check',
      command: pnpmCommand(),
      args: ['skills:seed:check'],
      env,
    },
    {
      label: 'repository delivery guard',
      command: 'python',
      args: ['-B', '-m', 'tools.repository_delivery_guardian'],
      env,
    },
    {
      label: 'agent workflow standard check',
      command: pnpmCommand(),
      args: ['check:agent-workflow-standard'],
      env,
    },
    {
      label: 'pnpm script standard check',
      command: pnpmCommand(),
      args: ['check:pnpm-script-standard'],
      env,
    },
    {
      label: 'api contract materialization check',
      command: pnpmCommand(),
      args: ['api:materialize:check'],
      env,
    },
    {
      label: 'payment money units check',
      command: pnpmCommand(),
      args: ['check:payment-money-units'],
      env,
    },
    ...buildApplicationEnvVerificationPlan(env),
    ...buildDatabaseAndGatewayVerificationPlan(env),
    ...buildTopologyVerificationPlan(env),
    {
      label: 'tooling contract tests',
      command: 'node',
      args: ['scripts/run-cloud-router-application.test.mjs'],
      env,
    },
    ...buildSdkRuntimeBuildPlan(env),
    {
      label: 'relay retired admin surfaces guard',
      command: 'python',
      args: ['-B', '-m', 'unittest', 'tests.test_relay_retired_admin_surfaces_standard'],
      env,
    },
    {
      label: 'admin route registry runtime tests',
      command: 'python',
      args: ['-B', '-m', 'unittest', 'tests.test_admin_route_registry_runtime_standard'],
      env,
    },
    {
      label: 'staged Rust auto tests',
      command: 'node',
      args: ['scripts/run-cloud-router-rust-tests.mjs', 'auto', '--staged'],
      env,
    },
  ];
}

/**
 * `-p name` arguments for every workspace member whose manifest lives inside
 * this repository. The warnings gate holds crates this repository owns to
 * `-D warnings`; federated sibling crates (resolved through `../sdkwork-*`
 * path dependencies) are linted by their own workspaces — mirroring the
 * packaging workflow's documented split ("RUSTFLAGS -D warnings belongs on
 * the clippy invocation, which lints the crates this repository owns").
 */
function ownedRustPackageArgs(env) {
  // Plan construction must not depend on the caller handing us a complete
  // process environment (unit tests pass a partial env): cargo is located
  // through PATH, so inherit it when the supplied env does not carry one.
  const spawnEnv = { ...env, PATH: env.PATH ?? process.env.PATH ?? '' };
  const metadata = JSON.parse(
    spawnSync('cargo', ['metadata', '--format-version', '1', '--no-deps'], {
      encoding: 'utf8',
      env: spawnEnv,
      maxBuffer: 256 * 1024 * 1024,
    }).stdout,
  );
  const repoRoot = path.resolve(env.PWD ?? process.cwd());
  return metadata.workspace_members
    .map((id) => metadata.packages.find((pkg) => pkg.id === id))
    .filter((pkg) => pkg && path.resolve(pkg.manifest_path).startsWith(repoRoot))
    .map((pkg) => ['-p', pkg.name])
    .flat();
}

function buildCiVerificationPlan(env = process.env, settings = {}) {
  const rustEnv = buildCargoVerificationEnv(env, settings);
  const plan = buildPrecommitVerificationPlan(env);
  plan.push({
    label: 'rust format for frequently touched packages',
    command: 'cargo',
    args: [
      'fmt',
      '-p',
      'sdkwork-cloudrouter-config',
      '-p',
      'sdkwork-cloudrouter-http',
      '-p',
      'sdkwork-cloudrouter-security',
      '-p',
      'sdkwork-cloudrouter-test-support',
      '-p',
      'sdkwork-cloudrouter-router-service',
      '-p',
      'sdkwork-cloudrouter-admin-gateway',
      '-p',
      'sdkwork-cloudrouter-edge-runtime',
      '--check',
    ],
    env,
  });
  const runtimeRustArgs = [
    'test',
    '-p',
    'sdkwork-cloudrouter-admin-gateway',
    '--test',
    'product_model_route',
    '--test',
    'messaging_route',
  ];
  plan.push({
    label: 'admin api integration tests',
    command: 'cargo',
    args: runtimeRustArgs,
    env: rustEnv,
  });
  // The flagship Verify Application workflow must enforce the same
  // warnings-as-errors clippy gate as the full local plan; without this
  // step the CI lane passed code the release gate would reject.
  plan.push({
    label: 'rust clippy warnings gate (owned crates)',
    command: 'cargo',
    args: [
      'clippy',
      '--all-targets',
      ...ownedRustPackageArgs(env),
      '--',
      '-D',
      'warnings',
    ],
    env: rustEnv,
  });
  plan.push(...buildCommercialContractGuardianPlan(env));
  plan.push({
    label: 'portal frontend typecheck',
    command: pnpmCommand(),
    args: ['--dir', 'apps/sdkwork-cloudrouter-pc', 'typecheck'],
    env,
  });
  return plan;
}

function buildVerificationPlan(settings, env = process.env) {
  if (settings.fast) {
    return buildFastVerificationPlan(env);
  }
  if (settings.precommit) {
    return buildPrecommitVerificationPlan(env);
  }
  if (settings.ci) {
    return buildCiVerificationPlan(env, settings);
  }

  const rustEnv = buildCargoVerificationEnv(env, settings);
  const plan = [
    {
      label: 'sdkwork-models catalog check',
      command: pnpmCommand(),
      args: ['models:check'],
      env,
    },
    {
      label: 'cloud router download catalog check',
      command: pnpmCommand(),
      args: ['downloads:check'],
      env,
    },
    {
      label: 'rust format',
      command: 'node',
      args: ['scripts/cargo-fmt-workspace.mjs', '--check'],
      env,
    },
    {
      label: 'rust compile warnings gate',
      command: 'cargo',
      args: [
        'clippy',
        '--all-targets',
        ...ownedRustPackageArgs(env),
        '--',
        '-D',
        'warnings',
      ],
      env: rustEnv,
    },
    {
      label: 'agent workflow standard check',
      command: pnpmCommand(),
      args: ['check:agent-workflow-standard'],
      env,
    },
    {
      label: 'pnpm script standard check',
      command: pnpmCommand(),
      args: ['check:pnpm-script-standard'],
      env,
    },
    {
      label: 'api contract materialization check',
      command: pnpmCommand(),
      args: ['api:materialize:check'],
      env,
    },
    {
      label: 'payment money units check',
      command: pnpmCommand(),
      args: ['check:payment-money-units'],
      env,
    },
    ...buildApplicationEnvVerificationPlan(env),
    ...buildDatabaseAndGatewayVerificationPlan(env),
    ...buildTopologyVerificationPlan(env),
    {
      label: 'tooling contract tests',
      command: 'node',
      args: ['scripts/run-cloud-router-application.test.mjs'],
      env,
    },
  ];

  if (!settings.skipContractGuardians) {
    plan.push(...buildCommercialContractGuardianPlan(env));
  }
  plan.push(...buildSdkRuntimeBuildPlan(env));
  plan.push({
    label: 'portal vite config runtime tests',
    command: 'node',
    args: ['--experimental-strip-types', 'apps/sdkwork-cloudrouter-pc/vite-config-runtime.test.ts'],
    env,
  });
  if (shouldRunEdgeDevSmoke(settings, env)) {
    plan.push({
      label: 'edge dev server smoke',
      command: 'node',
      args: ['scripts/smoke-edge-dev-server.mjs'],
      env: rustEnv,
    });
  }
  plan.push({
    label: 'portal frontend typecheck',
    command: pnpmCommand(),
    args: ['--dir', 'apps/sdkwork-cloudrouter-pc', 'typecheck'],
    env,
  });
  plan.push({
    label: 'production artifact build',
    command: pnpmCommand(),
    args: ['build'],
    env,
  });
  plan.push({
    label: 'portal bundle budget audit',
    command: 'node',
    args: ['apps/sdkwork-cloudrouter-pc/scripts/audit-bundle-budget.mjs'],
    env,
  });
  plan.push({
    label: 'portal production edge smoke',
    command: 'cargo',
    args: ['test', '-p', 'sdkwork-cloudrouter-edge-runtime', '--test', 'edge_server', 'edge_server_can_serve_portal_dist_without_node_server'],
    env: rustEnv,
  });
  plan.push({
    label: 'portal production browser DOM smoke',
    command: 'node',
    args: ['apps/sdkwork-cloudrouter-pc/scripts/smoke-production-browser.mjs'],
    env: rustEnv,
  });
  plan.push({
    label: 'portal runtime app SDK refresh',
    command: pnpmCommand(),
    args: ['--dir', 'sdks/cloudrouter-app-sdk/cloudrouter-app-sdk-typescript/generated/server-openapi', 'build'],
    env,
  });
  plan.push({
    label: 'portal runtime backend SDK refresh',
    command: pnpmCommand(),
    args: ['--dir', 'sdks/cloudrouter-backend-sdk/cloudrouter-backend-sdk-typescript/generated/server-openapi', 'build'],
    env,
  });
  plan.push({
    label: 'portal runtime open SDK refresh',
    command: pnpmCommand(),
    args: ['--dir', 'sdks/cloudrouter-open-sdk/cloudrouter-open-sdk-typescript/generated/server-openapi', 'build'],
    env,
  });
  plan.push({
    label: 'portal commons runtime tests',
    command: 'node',
    args: ['--experimental-strip-types', 'apps/sdkwork-cloudrouter-pc/commons-runtime.test.ts'],
    env,
  });
  // Upload declarations must satisfy the shared Drive component family's runtime
  // validator, not only the local mirror JSON: a narrowed validator has to fail here
  // before release instead of throwing while `/admin/site` renders its media fields.
  plan.push({
    label: 'portal upload declaration tests',
    command: pnpmCommand(),
    args: [
      '--dir',
      'apps/sdkwork-cloudrouter-pc',
      'exec',
      'vitest',
      'run',
      'packages/sdkwork-cloudroutes-pc-commons/src/file-upload/upload-declaration.test.ts',
      '--config',
      'vitest.config.ts',
    ],
    env,
  });
  plan.push({
    label: 'portal site branding runtime tests',
    command: pnpmCommand(),
    args: ['--dir', 'apps/sdkwork-cloudrouter-pc', 'exec', 'tsx', 'site-branding-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal admin site i18n runtime tests',
    command: pnpmCommand(),
    args: ['--dir', 'apps/sdkwork-cloudrouter-pc', 'exec', 'tsx', 'admin-site-i18n-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal site settings parity tests',
    command: pnpmCommand(),
    args: ['--dir', 'apps/sdkwork-cloudrouter-pc', 'exec', 'tsx', 'site-settings-parity.test.ts'],
    env,
  });
  plan.push({
    label: 'portal site content authoring tests',
    command: pnpmCommand(),
    args: ['--dir', 'apps/sdkwork-cloudrouter-pc', 'exec', 'tsx', 'site-content-authoring.test.ts'],
    env,
  });
  plan.push({
    label: 'portal auth runtime tests',
    command: pnpmCommand(),
    args: ['--dir', 'apps/sdkwork-cloudrouter-pc', 'exec', 'tsx', 'auth-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal models runtime tests',
    command: 'node',
    args: ['--experimental-strip-types', 'apps/sdkwork-cloudrouter-pc/models-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal rankings runtime tests',
    command: 'node',
    args: ['--experimental-strip-types', 'apps/sdkwork-cloudrouter-pc/rankings-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal home downloads runtime tests',
    command: 'node',
    args: ['--experimental-strip-types', 'apps/sdkwork-cloudrouter-pc/home-downloads-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal api reference playground runtime tests',
    command: pnpmCommand(),
    args: ['--dir', 'apps/sdkwork-cloudrouter-pc', 'exec', 'tsx', 'api-reference-playground-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal api reference SSR smoke tests',
    command: 'node',
    args: ['apps/sdkwork-cloudrouter-pc/api-reference-ssr-smoke.test.cjs'],
    env,
  });
  plan.push({
    label: 'portal playground chat runtime tests',
    command: pnpmCommand(),
    args: [
      '--dir',
      'apps/sdkwork-cloudrouter-pc',
      'exec',
      'vitest',
      'run',
      'playground-chat-runtime.test.ts',
      '--config',
      'vite.config.ts',
      '--pool',
      'vmThreads',
    ],
    env,
  });
  plan.push({
    label: 'portal api key runtime tests',
    command: 'node',
    args: ['--experimental-strip-types', 'apps/sdkwork-cloudrouter-pc/api-key-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal commerce business runtime tests',
    command: pnpmCommand(),
    args: ['--dir', 'apps/sdkwork-cloudrouter-pc', 'exec', 'tsx', 'commerce-business-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal console app runtime tests',
    command: pnpmCommand(),
    args: ['--dir', 'apps/sdkwork-cloudrouter-pc', 'exec', 'tsx', 'console-app-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal console routing runtime tests',
    command: 'node',
    args: ['--experimental-strip-types', 'apps/sdkwork-cloudrouter-pc/console-routing-runtime.test.ts'],
    env,
  });
  // The console shell route/menu contract: this spec reads `ConsoleLayout.tsx`,
  // `App.tsx`, and the console page sources as text, so it is the only place a
  // new console route can be forgotten in either the sidebar or the router.
  plan.push({
    label: 'portal console layout runtime tests',
    command: 'node',
    args: ['--experimental-strip-types', 'apps/sdkwork-cloudrouter-pc/console-layout-runtime.test.ts'],
    env,
  });
  // Cross-repository console blocks (Agents, Memory) are embedded through host
  // adapter packages, so their integration specs have to be named explicitly
  // here: the plan enumerates portal test entrypoints and never globs
  // `packages/**/*.test.tsx`.
  plan.push({
    label: 'portal console agents integration tests',
    command: pnpmCommand(),
    args: ['--filter', '@sdkwork/cloudrouter-pc-console-agents', 'test'],
    env,
  });
  plan.push({
    label: 'portal console memory integration tests',
    command: pnpmCommand(),
    args: ['--filter', '@sdkwork/cloudrouter-pc-console-memory', 'test'],
    env,
  });
  plan.push({
    label: 'portal admin model runtime tests',
    command: 'node',
    args: ['--experimental-strip-types', 'apps/sdkwork-cloudrouter-pc/admin-model-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal admin ratelimit runtime tests',
    command: 'node',
    args: ['--experimental-strip-types', 'apps/sdkwork-cloudrouter-pc/admin-ratelimit-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal admin operations runtime tests',
    command: 'node',
    args: ['--experimental-strip-types', 'apps/sdkwork-cloudrouter-pc/admin-operations-runtime.test.ts'],
    env,
  });
  plan.push({
    label: 'portal models SSR smoke tests',
    command: 'node',
    args: ['apps/sdkwork-cloudrouter-pc/models-ssr-smoke.test.cjs'],
    env,
  });
  if (!settings.skipRustTests) {
    const rustWorkspaceTestArgs = [
      'scripts/run-cloud-router-rust-tests.mjs',
      'full',
      '--target-dir',
      rustEnv.CARGO_TARGET_DIR,
      '--test-threads',
      '1',
    ];
    if (settings.buildJobs) {
      rustWorkspaceTestArgs.push('--build-jobs', settings.buildJobs);
    }
    plan.push({
      label: 'rust workspace tests',
      command: 'node',
      args: rustWorkspaceTestArgs,
      env: rustEnv,
    });
  }
  if (!settings.skipPythonTests) {
    plan.push({
      label: 'python standard tests',
      command: 'python',
      args: ['-B', '-m', 'unittest', 'discover', 'tests'],
      env,
    });
  }
  if (!settings.skipSchemaGate) {
    plan.push({
      label: 'schema quality gate',
      command: 'python',
      args: ['-B', '-m', 'tools.schema_quality_gate'],
      env,
    });
  }

  return plan;
}

const PARALLEL_SAFE_LABELS = new Set([
  ...COMMERCIAL_CONTRACT_GUARDIANS.map(([label]) => label),
  'app SDK runtime build',
  'backend SDK runtime build',
  'open SDK runtime build',
  'portal runtime app SDK refresh',
  'portal runtime backend SDK refresh',
  'portal runtime open SDK refresh',
  'portal commons runtime tests',
  'portal auth runtime tests',
  'portal models runtime tests',
  'portal rankings runtime tests',
  'portal home downloads runtime tests',
  'portal api reference playground runtime tests',
  'portal api reference SSR smoke tests',
  'portal playground chat runtime tests',
  'portal api key runtime tests',
  'portal commerce business runtime tests',
  'portal console app runtime tests',
  'portal console routing runtime tests',
  'portal admin model runtime tests',
  'portal admin ratelimit runtime tests',
  'portal admin operations runtime tests',
  'portal models SSR smoke tests',
]);

function canRunInParallel(step) {
  return PARALLEL_SAFE_LABELS.has(step.label);
}

function buildVerificationExecutionPlan(settings, env = process.env) {
  const steps = buildVerificationPlan(settings, env);
  const concurrency = Number(settings.concurrency ?? 4);
  if (!settings.parallel) {
    return {
      parallel: false,
      concurrency,
      groups: steps.map((step) => ({
        parallel: false,
        steps: [step],
      })),
    };
  }

  const groups = [];
  let currentParallelGroup = [];
  const flushParallelGroup = () => {
    if (currentParallelGroup.length === 0) {
      return;
    }
    groups.push({
      parallel: currentParallelGroup.length > 1,
      steps: currentParallelGroup,
    });
    currentParallelGroup = [];
  };

  for (const step of steps) {
    if (canRunInParallel(step)) {
      currentParallelGroup.push(step);
      continue;
    }
    flushParallelGroup();
    groups.push({
      parallel: false,
      steps: [step],
    });
  }
  flushParallelGroup();

  return {
    parallel: true,
    concurrency,
    groups,
  };
}

function runStep(step, { dryRun = false } = {}) {
  const commandLine = `${step.command} ${step.args.join(' ')}`;
  if (dryRun) {
    console.log(commandLine);
    return Promise.resolve();
  }

  console.error(`[verify-cloud-router-application] ${step.label}: ${commandLine}`);
  return new Promise((resolve, reject) => {
    const child = spawn(step.command, step.args, {
      cwd: process.cwd(),
      env: step.env,
      stdio: 'inherit',
      shell: step.shell ?? (process.platform === 'win32' && step.command.endsWith('.cmd')),
      windowsHide: process.platform === 'win32',
    });

    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (signal) {
        reject(new Error(`${step.label} exited with signal ${signal}`));
        return;
      }
      if ((code ?? 1) !== 0) {
        reject(new Error(`${step.label} exited with code ${code}`));
        return;
      }
      resolve();
    });
  });
}

async function runStepGroup(group, { dryRun = false, concurrency = 4 } = {}) {
  if (!group.parallel || group.steps.length <= 1) {
    for (const step of group.steps) {
      await runStep(step, { dryRun });
    }
    return;
  }

  if (dryRun) {
    console.log(`# parallel group (${Math.min(concurrency, group.steps.length)} workers)`);
    for (const step of group.steps) {
      await runStep(step, { dryRun });
    }
    return;
  }

  console.error(
    `[verify-cloud-router-application] parallel group: ${group.steps.length} steps, concurrency ${concurrency}`,
  );
  let nextIndex = 0;
  let firstError = null;
  const workerCount = Math.min(concurrency, group.steps.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (!firstError) {
      const step = group.steps[nextIndex];
      nextIndex += 1;
      if (!step) {
        return;
      }
      try {
        await runStep(step, { dryRun });
      } catch (error) {
        firstError = error;
        throw error;
      }
    }
  });
  await Promise.allSettled(workers);
  if (firstError) {
    throw firstError;
  }
}

async function main() {
  const settings = parseArgs(process.argv.slice(2));
  if (settings.help) {
    printHelp();
    return;
  }

  const executionPlan = buildVerificationExecutionPlan(settings);
  for (const group of executionPlan.groups) {
    await runStepGroup(group, {
      dryRun: settings.dryRun,
      concurrency: executionPlan.concurrency,
    });
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/'))) {
  main().catch((error) => {
    console.error(`[verify-cloud-router-application] ${error.message}`);
    process.exit(1);
  });
}

export {
  buildCiVerificationPlan,
  buildFastVerificationPlan,
  buildPrecommitVerificationPlan,
  buildVerificationPlan,
  buildVerificationExecutionPlan,
  cargoVerifyEnv,
  buildSdkRuntimeBuildPlan,
  canRunInParallel,
  mergeRustFlags,
  parseArgs,
  pnpmCommand,
  runStepGroup,
  shouldRunEdgeDevSmoke,
};
