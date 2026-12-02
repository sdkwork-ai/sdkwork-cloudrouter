#!/usr/bin/env node
/**
 * Per-operation probe coverage gate for the published open-api contract.
 *
 * `per_api_chain_e2e::every_published_api_reaches_its_vendor_account_on_the_real_catalog`
 * dials one probe per published operation, and
 * `every_probe_path_is_a_published_route` proves every probe names a real
 * route. Neither proves the reverse: that every *published* operation has a
 * probe. Without this direction a newly published operation, or one whose
 * probe silently disappeared, is simply never dialled and stays green.
 *
 * This gate closes the loop. It reads the authored contract, the generated
 * route manifest and the probe table, and fails when:
 *
 *   1. a published operation is not mounted by `generated_open_http_route_manifest`,
 *   2. a published operation has no probe in the `API_CASES` table.
 *
 * Both are contract-vs-runtime facts, not style. Use:
 *
 *     node scripts/dev/check-open-api-probe-coverage.mjs [--root .] [--json]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');

const argv = process.argv.slice(2);
const flagValue = (name) => {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
};
const hasFlag = (name) => argv.includes(name);

const ROOT = path.resolve(flagValue('--root') ?? repoRoot);
const AS_JSON = hasFlag('--json');

const CONTRACT = path.join(ROOT, 'apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json');
const MANIFEST = path.join(ROOT, 'crates/sdkwork-api-cloudrouter-assembly/src/generated_open_http_route_manifest.rs');
const PROBE = path.join(ROOT, 'crates/sdkwork-cloudrouter-edge-runtime/tests/per_api_chain_e2e.rs');

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

/** Collapse a manifest/probe path template to its `{}` placeholder form. */
function normalisePath(value) {
  return value.replace(/\{[^}]*\}/g, '{}');
}

function readPublishedOperations() {
  const contract = JSON.parse(fs.readFileSync(CONTRACT, 'utf8'));
  const operations = [];
  for (const [operationPath, item] of Object.entries(contract.paths ?? {})) {
    for (const [method, operation] of Object.entries(item)) {
      if (!METHODS.includes(method.toLowerCase())) continue;
      operations.push({
        method: method.toUpperCase(),
        path: operationPath,
        operationId: operation.operationId ?? '',
      });
    }
  }
  return operations;
}

function readMountedOperations() {
  const source = fs.readFileSync(MANIFEST, 'utf8');
  const mounted = new Set();
  for (const [marker, verb] of [
    ['HttpMethod::Get', 'GET'],
    ['HttpMethod::Post', 'POST'],
    ['HttpMethod::Put', 'PUT'],
    ['HttpMethod::Patch', 'PATCH'],
    ['HttpMethod::Delete', 'DELETE'],
  ]) {
    const pattern = new RegExp(`${marker}\\s*,\\s*"([^"]+)"`, 'gs');
    for (const match of source.matchAll(pattern)) {
      mounted.add(`${verb} ${normalisePath(match[1])}`);
    }
  }
  return mounted;
}

/**
 * Read the `API_CASES` table. Each entry spells `api_code`, `method`, `path`
 * and optionally `published_path`; the published template wins because probes
 * dial concrete parameter values.
 */
function readProbedOperations() {
  const source = fs.readFileSync(PROBE, 'utf8');
  const probed = new Map();
  // Entries are brace-balanced enough that `{ ... },` blocks are reliable when
  // the block terminator is anchored at the member indentation.
  for (const match of source.matchAll(/\n    ApiCase \{(.*?)\n    \},/gs)) {
    const body = match[1];
    const method = body.match(/method:\s*"([^"]*)"/);
    const concrete = body.match(/path:\s*"([^"]*)"/);
    const published = body.match(/published_path:\s*"([^"]*)"/);
    const apiCode = body.match(/api_code:\s*"([^"]*)"/);
    if (!method || !concrete) continue;
    const template = published && published[1].length > 0 ? published[1] : concrete[1];
    probed.set(`${method[1]} ${normalisePath(template)}`, {
      method: method[1],
      path: template,
      apiCode: apiCode ? apiCode[1] : '',
    });
  }
  return probed;
}

function main() {
  const published = readPublishedOperations();
  const mounted = readMountedOperations();
  const probed = readProbedOperations();

  const unmounted = [];
  const unprobed = [];
  for (const operation of published) {
    const key = `${operation.method} ${normalisePath(operation.path)}`;
    if (!mounted.has(key)) unmounted.push(operation);
    if (!probed.has(key)) unprobed.push(operation);
  }

  const summary = {
    published: published.length,
    mounted: mounted.size,
    probed: probed.size,
    unmounted,
    unprobed,
  };

  if (AS_JSON) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(
      `open-api probe coverage: published=${published.length} mounted=${mounted.size} probed=${probed.size}`,
    );
    for (const operation of unmounted) {
      console.error(
        `  UNMOUNTED ${operation.method} ${operation.path} (${operation.operationId}): published by the contract but missing from generated_open_http_route_manifest`,
      );
    }
    for (const operation of unprobed) {
      console.error(
        `  UNPROBED  ${operation.method} ${operation.path} (${operation.operationId}): published and mounted but no API_CASES probe dials it`,
      );
    }
  }

  if (unmounted.length > 0 || unprobed.length > 0) {
    process.exitCode = 1;
    return;
  }
  console.log('open-api probe coverage: passed');
}

main();
