import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

/**
 * `grantType` alignment for `POST /app/v3/api/auth/sessions`.
 *
 * The backend dispatches on `grantType` and fails closed on anything it does not
 * recognise (`400 iam_unsupported_grant_type`). Every value the frontend can
 * send must therefore have a backend branch; otherwise that whole sign-in
 * method is dead on arrival and reports nothing more specific than
 * "unsupported authentication grant type".
 */

function resolveSdkworkIamRoot(): string {
  let current = import.meta.dirname;
  const marker = 'crates/sdkwork-routes-iam-app-api/src/handlers.rs';
  for (let depth = 0; depth < 12; depth += 1) {
    for (const candidate of [path.join(current, 'sdkwork-iam'), path.join(path.dirname(current), 'sdkwork-iam')]) {
      if (existsSync(path.join(candidate, marker))) {
        return candidate;
      }
    }
    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }
  throw new Error('sdkwork-iam checkout not found next to the cloudrouter repository');
}

const IAM_ROOT = resolveSdkworkIamRoot();
const HANDLERS = readFileSync(
  path.join(IAM_ROOT, 'crates/sdkwork-routes-iam-app-api/src/handlers.rs'),
  'utf8',
);
const AUTH_RUNTIME = readFileSync(
  path.join(
    IAM_ROOT,
    'apps/sdkwork-iam-pc/packages/sdkwork-auth-pc-react/src/auth-iam-runtime.ts',
  ),
  'utf8',
);

/** The `match grant_type.as_str()` body from the sessions.create dispatcher. */
function grantDispatchBody(): string {
  const anchor = HANDLERS.indexOf('match grant_type.as_str()');
  assert.ok(anchor > 0, 'the sessions.create handler must dispatch on grantType');
  const end = HANDLERS.indexOf('\n    }\n', anchor);
  return HANDLERS.slice(anchor, end);
}

/** Grant types the backend recognises. */
function backendGrantTypes(): string[] {
  const body = grantDispatchBody();
  const values = new Set<string>();
  for (const match of body.matchAll(/"([a-z_]+)"\s*(?:\||=>)/gu)) {
    values.add(match[1]!);
  }
  return [...values].sort();
}

/** Grant types the frontend sends from `signIn*` helpers. */
function frontendGrantTypes(): string[] {
  const values = new Set<string>();
  for (const match of AUTH_RUNTIME.matchAll(/grantType:\s*"([a-z_]+)"/gu)) {
    values.add(match[1]!);
  }
  return [...values].sort();
}

/**
 * `session_bridge` is deliberately NOT a backend grant: IAM's router test pins
 * that it answers `400 iam_unsupported_grant_type`
 * (`iam_local_app_router_test.rs`, "Grants outside the supported set stay
 * rejected up front").
 *
 * The frontend therefore must never offer it as a normal sign-in method. It runs
 * only when the URL carries a `bridgeToken`, i.e. inside an embedding host that
 * supplies the bridge itself, and the auth page filters the method out
 * otherwise. This test keeps that exemption explicit instead of silently
 * pretending every frontend grant is backend-served.
 */
const FRONTEND_ONLY_GRANTS = new Set(['session_bridge']);

test('every grant type the frontend sends is handled by the backend', () => {
  const backend = new Set(backendGrantTypes());
  const frontend = frontendGrantTypes();

  assert.ok(frontend.length > 0, 'the frontend must declare at least one grant type');
  const unhandled = frontend.filter(
    (grantType) => !backend.has(grantType) && !FRONTEND_ONLY_GRANTS.has(grantType),
  );
  assert.deepEqual(
    unhandled,
    [],
    `these sign-in methods are sent by the client but rejected by the backend `
      + `as "unsupported authentication grant type": ${unhandled.join(', ')}; `
      + `backend handles: ${[...backend].sort().join(', ')}`,
  );
});

test('frontend-only grants stay out of the always-on sign-in method list', () => {
  const page = readFileSync(
    path.join(
      IAM_ROOT,
      'apps/sdkwork-iam-pc/packages/sdkwork-auth-pc-react/src/pages/AuthPage.tsx',
    ),
    'utf8',
  );
  // The bridge method must be gated on the bridge token the host supplies.
  assert.match(
    page,
    /sessionBridgeToken\s*\?[\s\S]{0,200}loginMethods\.filter\(\s*\(method\)\s*=>\s*method\s*!==\s*"sessionBridge"/u,
    'sessionBridge must only appear when a bridgeToken is present; otherwise the '
      + 'auth page would offer a method the backend rejects outright',
  );
});

test('password sign-in is supported end to end', () => {
  assert.ok(backendGrantTypes().includes('password'));
  assert.ok(frontendGrantTypes().includes('password'));
});

test('code sign-in is supported for both email and phone', () => {
  const backend = backendGrantTypes();
  assert.ok(backend.includes('email_code'));
  assert.ok(backend.includes('phone_code'));
});
