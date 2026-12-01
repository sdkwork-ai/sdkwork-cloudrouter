#!/usr/bin/env node

import { spawn } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const POSTGRES_TEST_DATABASE_URL = 'SDKWORK_DATABASE_URL';
const POSTGRES_TEST_PORT = 'SDKWORK_CLOUDROUTER_POSTGRES_TEST_PORT';
const POSTGRES_DOCKER_COMPOSE_FILE = 'docker-compose.postgres-test.yml';
const POSTGRES_DOCKER_PROJECT = 'sdkwork-cloudrouter-postgres-test';
const DEFAULT_WORKSPACE_ROOT = path.resolve(__dirname, '..');

function printHelp() {
  console.log(`Usage: node scripts/run-postgres-integration.mjs [options] [-- cargo-test-args...]

Run the sdkwork-cloudrouter-router-service real Postgres transaction integration tests.

Options:
  --with-docker       Start the app-local Docker Postgres test database before cargo.
  --keep-docker       Keep the Docker Postgres test database running after cargo.
  --require-database  Fail before running cargo when ${POSTGRES_TEST_DATABASE_URL} is absent.
  --dry-run           Print the cargo command without executing it.
  -h, --help          Show this help.

Examples:
  pnpm test:postgres
  pnpm test:postgres:required
  pnpm test:postgres:docker
  pnpm test:postgres -- --nocapture
`);
}

function parseArgs(argv) {
  const result = {
    withDocker: false,
    keepDocker: false,
    requireDatabase: false,
    dryRun: false,
    help: false,
    extraArgs: [],
  };
  let forwardOnly = false;

  const applyRunnerOption = (arg) => {
    if (arg === '--require-database') {
      result.requireDatabase = true;
      return true;
    }
    if (arg === '--with-docker') {
      result.withDocker = true;
      return true;
    }
    if (arg === '--keep-docker') {
      result.keepDocker = true;
      return true;
    }
    if (arg === '--dry-run') {
      result.dryRun = true;
      return true;
    }
    if (arg === '--help' || arg === '-h') {
      result.help = true;
      return true;
    }
    return false;
  };

  for (const arg of argv) {
    if (applyRunnerOption(arg)) {
      continue;
    }
    if (arg === '--') {
      forwardOnly = true;
      continue;
    }
    if (forwardOnly) {
      if (applyRunnerOption(arg)) {
        continue;
      }
      result.extraArgs.push(arg);
      continue;
    }
    result.extraArgs.push(arg);
  }

  return result;
}

function postgresDockerTestPort(env = process.env) {
  const value = (env[POSTGRES_TEST_PORT] ?? '').trim();
  return value.length > 0 ? value : '15432';
}

function postgresDockerDatabaseUrl(env = process.env) {
  return `postgres://sdkwork_ai_test:sdkwork_ai_test_password@127.0.0.1:${postgresDockerTestPort(env)}/sdkwork_ai_test`;
}

function hasPostgresDatabaseUrl(env = process.env) {
  return (env[POSTGRES_TEST_DATABASE_URL] ?? '').trim().length > 0;
}

function postgresIntegrationCargoArgs(testTarget, extraArgs = []) {
  const args = [
    'test',
    '-p',
    'sdkwork-cloudrouter-router-service',
    '--test',
    testTarget,
  ];
  return extraArgs.length > 0 ? [...args, '--', ...extraArgs] : args;
}

function dockerComposeFilePath(workspaceRoot = DEFAULT_WORKSPACE_ROOT) {
  return path.join(workspaceRoot, POSTGRES_DOCKER_COMPOSE_FILE);
}

function postgresDockerComposeArgs(action, workspaceRoot = DEFAULT_WORKSPACE_ROOT) {
  const baseArgs = [
    'compose',
    '-p',
    POSTGRES_DOCKER_PROJECT,
    '-f',
    dockerComposeFilePath(workspaceRoot),
  ];
  switch (action) {
    case 'up':
      return [...baseArgs, 'up', '-d', '--wait'];
    case 'down':
      return [...baseArgs, 'down', '--volumes', '--remove-orphans'];
    default:
      throw new Error(`Unsupported Postgres Docker action: ${action}`);
  }
}

function dockerAvailabilityArgs() {
  return ['version', '--format', '{{.Server.Version}}'];
}

/**
 * Every test target in this crate that reads `SDKWORK_DATABASE_URL`.
 *
 * Cargo has no "run all targets that need a database" mode, and each of these
 * binaries *self-skips* when the variable is absent: every test returns early
 * through `let Some(ctx) = ... else { return }`, so the binary still reports
 * `test result: ok`. Running only a subset — or running them without a
 * database — therefore produced a green lane that never touched a schema. That
 * is exactly how a fresh install missing five billing tables, and a settled
 * usage fact that rejected its own verbatim replay, stayed undetected.
 *
 * `postgres_transaction_integration` is first because it builds the widest
 * schema and fails fastest on a baseline defect.
 */
const POSTGRES_TEST_TARGETS = [
  'postgres_transaction_integration',
  'postgres_usage_settlement_store_e2e',
  'postgres_payment_refund_cap_e2e',
  'postgres_payment_reconciliation_live',
  'postgres_admin_record_keyset',
  'postgres_admin_upstream_store',
  'postgres_app_routing_read_store',
  'postgres_chat_completion_routing_e2e',
  'postgres_marketing_recharge_e2e',
  'postgres_openai_invocation_telemetry_plugin',
  'postgres_pricing_catalog_loader',
  'postgres_pricing_integrity_migration',
  'postgres_responses_resource_routing_e2e',
  'postgres_runtime_invocation_reaper',
  'postgres_site_settings_store',
  'postgres_soft_delete_active_unique',
  'postgres_upstream_routing_migration',
  'ai_routing_seed_idempotency',
];

function createPostgresIntegrationPlan(
  settings,
  env = process.env,
  workspaceRoot = DEFAULT_WORKSPACE_ROOT,
) {
  const testEnv = settings.withDocker
    ? {
        ...env,
        [POSTGRES_TEST_DATABASE_URL]: postgresDockerDatabaseUrl(env),
      }
    : env;
  const steps = [];

  if (settings.withDocker) {
    steps.push({
      label: 'docker availability check',
      command: 'docker',
      args: dockerAvailabilityArgs(),
      cwd: workspaceRoot,
      env,
      preflight: true,
      quiet: true,
    });
    steps.push({
      label: 'postgres docker up',
      command: 'docker',
      args: postgresDockerComposeArgs('up', workspaceRoot),
      cwd: workspaceRoot,
      env,
    });
  }

  // One cargo invocation per target: `--test` accepts a single target, and
  // separate steps make a failure point at the suite that broke instead of at
  // an opaque combined run.
  for (const testTarget of POSTGRES_TEST_TARGETS) {
    steps.push({
      label: `postgres ${testTarget}`,
      command: 'cargo',
      args: postgresIntegrationCargoArgs(testTarget, settings.extraArgs),
      cwd: workspaceRoot,
      env: testEnv,
    });
  }

  if (settings.withDocker && !settings.keepDocker) {
    steps.push({
      label: 'postgres docker down',
      command: 'docker',
      args: postgresDockerComposeArgs('down', workspaceRoot),
      cleanup: true,
      cwd: workspaceRoot,
      env,
    });
  }

  return {
    steps,
    configured: hasPostgresDatabaseUrl(testEnv),
  };
}

function formatCommand(command, args) {
  return `${command} ${args.join(' ')}`;
}

function runCommand(
  command,
  args,
  { cwd = process.cwd(), env = process.env, dryRun = false, quiet = false } = {},
) {
  if (dryRun) {
    console.log(formatCommand(command, args));
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env,
      stdio: quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit',
      windowsHide: process.platform === 'win32',
    });
    let output = '';

    if (quiet) {
      child.stdout?.on('data', (chunk) => {
        output += chunk.toString();
      });
      child.stderr?.on('data', (chunk) => {
        output += chunk.toString();
      });
    }

    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (signal) {
        reject(new Error(`${command} exited with signal ${signal}`));
        return;
      }
      if ((code ?? 1) !== 0) {
        const details = output.trim();
        reject(
          new Error(
            details
              ? `${command} exited with code ${code}: ${details}`
              : `${command} exited with code ${code}`,
          ),
        );
        return;
      }
      resolve();
    });
  });
}

function dockerUnavailableError(error) {
  const suffix = error?.message ? ` Original error: ${error.message}` : '';
  return new Error(
    `Docker engine is not available. Preflight command: docker version. Start Docker Desktop or a compatible Docker engine, then run pnpm.cmd test:postgres:docker again.${suffix}`,
  );
}

async function runPostgresIntegrationPlan(plan, { dryRun = false } = {}) {
  if (dryRun) {
    for (const step of plan.steps) {
      console.log(formatCommand(step.command, step.args));
    }
    return;
  }

  let primaryError = null;
  let cleanupEnabled = false;
  try {
    for (const step of plan.steps.filter((candidate) => !candidate.cleanup)) {
      console.error(`[postgres-integration] ${step.label}: ${formatCommand(step.command, step.args)}`);
      try {
        await runCommand(step.command, step.args, {
          cwd: step.cwd,
          env: step.env,
          quiet: step.quiet ?? false,
        });
        if (step.label === 'postgres docker up') {
          cleanupEnabled = true;
        }
      } catch (error) {
        if (step.preflight) {
          throw dockerUnavailableError(error);
        }
        throw error;
      }
    }
  } catch (error) {
    primaryError = error;
  } finally {
    for (const step of plan.steps.filter((candidate) => candidate.cleanup && cleanupEnabled)) {
      try {
        console.error(`[postgres-integration] ${step.label}: ${formatCommand(step.command, step.args)}`);
        await runCommand(step.command, step.args, {
          cwd: step.cwd,
          env: step.env,
        });
      } catch (cleanupError) {
        if (!primaryError) {
          primaryError = cleanupError;
        } else {
          console.error(`[postgres-integration] cleanup failed: ${cleanupError.message}`);
        }
      }
    }
  }

  if (primaryError) {
    throw primaryError;
  }
}

async function main() {
  const settings = parseArgs(process.argv.slice(2));
  if (settings.help) {
    printHelp();
    return;
  }

  const plan = createPostgresIntegrationPlan(settings);
  if (settings.requireDatabase && !plan.configured) {
    console.error(
      `[postgres-integration] ${POSTGRES_TEST_DATABASE_URL} is required for CI-grade Postgres transaction verification.`,
    );
    process.exit(2);
  }
  if (!plan.configured) {
    console.error(
      `[postgres-integration] ${POSTGRES_TEST_DATABASE_URL} is not set; Rust tests will compile and exercise the env-gated skip path.`,
    );
  }

  await runPostgresIntegrationPlan(plan, {
    dryRun: settings.dryRun,
  });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/'))) {
  main().catch((error) => {
    console.error(`[postgres-integration] ${error.message}`);
    process.exit(1);
  });
}

export {
  POSTGRES_TEST_DATABASE_URL,
  createPostgresIntegrationPlan,
  dockerAvailabilityArgs,
  hasPostgresDatabaseUrl,
  parseArgs,
  postgresDockerComposeArgs,
  postgresDockerDatabaseUrl,
  postgresIntegrationCargoArgs,
};
