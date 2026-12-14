#!/usr/bin/env node
// Rebind a canonical cloud.production browser build to a customer-managed
// API origin (OEM_DEPLOYMENT_SPEC.md §2.3/§2.5: a customer domain is
// deployment data, never a framework family registry entry).
//
// Canonical builds (pnpm build:pc:prod:cloud / build:h5:prod:cloud)
// materialize the 16-domain api.* product family from
// specs/topology.spec.json cloudPublicHosts. For a customer edge the
// deployment-time authority documents (runtime-env.json / runtime-env.js,
// BROWSER_RUNTIME_ENV_SPEC.md) are rebound so the customer API origin is
// selected for the customer page host:
//
//   - runtime-env.json: the customer origin is PREPENDED to
//     cloudApiBaseUrls and to every ";"-joined *BaseUrl family string
//     (the family stays as fallback, matching the platform gateway
//     deployment cloudApiBaseUrl shape).
//   - runtime-env.js: single-origin values on the family api.* hosts are
//     replaced with the customer origin.
//
// Usage:
//   node rebind-runtime-env.mjs [--api-origin https://api.example.com] <dist> [...]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const FAMILY_BASES = [
  'sdkwork.com', 'birdcoder.com', 'dtupay.com', 'noaper.com',
  'sdkwork.cn', 'birdcoder.cn', 'dtupay.cn', 'noaper.cn',
  'skubc.com', 'skubc.cn', 'zowalk.com', 'zowalk.cn',
  'offer86.com', 'offer86.cn', '86offer.com', '86offer.cn',
];

function parseArgs(argv) {
  let apiOrigin = 'https://api.aidaxuesheng.com';
  const dists = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--api-origin') {
      apiOrigin = String(argv[i + 1] ?? '').trim().replace(/\/+$/u, '');
      i += 1;
    } else {
      dists.push(argv[i]);
    }
  }
  if (!/^https:\/\//u.test(apiOrigin) || dists.length === 0) {
    throw new Error('usage: rebind-runtime-env.mjs [--api-origin <https-origin>] <dist> [...]');
  }
  return { apiOrigin, dists };
}

function rebindJsonValue(value, apiOrigin) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') return value;
  const entries = value.split(';').map((entry) => entry.trim()).filter(Boolean);
  if (entries.length > 1 && entries.every((entry) => /^https:\/\/api\./u.test(entry))) {
    return entries.includes(apiOrigin) ? value : [apiOrigin, ...entries].join(';');
  }
  return value;
}

function rebindDist(dist, apiOrigin) {
  let changed = 0;
  const jsonPath = path.join(dist, 'runtime-env.json');
  if (existsSync(jsonPath)) {
    const env = JSON.parse(readFileSync(jsonPath, 'utf8'));
    if (env.deploymentProfile !== 'cloud' || env.environment !== 'production') {
      throw new Error(`${jsonPath}: expected cloud/production, got ${env.deploymentProfile}/${env.environment}`);
    }
    if (Array.isArray(env.cloudApiBaseUrls) && !env.cloudApiBaseUrls.includes(apiOrigin)) {
      env.cloudApiBaseUrls = [apiOrigin, ...env.cloudApiBaseUrls];
    }
    for (const key of Object.keys(env)) {
      if (/baseurl/iu.test(key)) env[key] = rebindJsonValue(env[key], apiOrigin);
    }
    writeFileSync(jsonPath, `${JSON.stringify(env, null, 2)}\n`);
    changed += 1;
  }
  const jsPath = path.join(dist, 'runtime-env.js');
  if (existsSync(jsPath)) {
    let text = readFileSync(jsPath, 'utf8');
    for (const base of FAMILY_BASES) {
      text = text.replaceAll(`https://api.${base}`, apiOrigin);
    }
    writeFileSync(jsPath, text);
    changed += 1;
  }
  return changed;
}

const { apiOrigin, dists } = parseArgs(process.argv.slice(2));
for (const dist of dists) {
  const n = rebindDist(dist, apiOrigin);
  console.log(`REBOUND ${dist} files=${n} api=${apiOrigin}`);
}
