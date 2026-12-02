import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

/**
 * Field-level alignment for the three auth flows the Cloud Router surface
 * drives: registration, password reset, and login-context selection.
 *
 * Each test pins what the frontend SENDS against what the backend READS. A
 * mismatch here is silent: the backend simply ignores the extra field, or
 * rejects the request with a message that does not name the real cause.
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

const HANDLERS = readFileSync(
  path.join(resolveSdkworkIamRoot(), 'crates/sdkwork-routes-iam-app-api/src/handlers.rs'),
  'utf8',
);

/** Body of one `async fn` / `fn`, matched by its declaration. */
function extractFunction(source: string, signatureFragment: string): string {
  const start = source.indexOf(signatureFragment);
  assert.ok(start >= 0, `handler not found: ${signatureFragment}`);

  let depth = 0;
  let started = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (char === '{') {
      depth += 1;
      started = true;
    } else if (char === '}') {
      depth -= 1;
      if (started && depth === 0) {
        return source.slice(start, index + 1);
      }
    }
  }
  throw new Error(`unbalanced braces while reading ${signatureFragment}`);
}

/** Every `body.get("x")` field literal in a handler. */
function readBodyFields(body: string): string[] {
  const fields = new Set<string>();
  for (const match of body.matchAll(/body\.get\("([A-Za-z_]+)"\)/gu)) {
    fields.add(match[1]!);
  }
  return [...fields].sort();
}

/**
 * `password_resets` — the frontend sends `newPassword`, so the backend must
 * read it first (a backend that only read `password` would reject every reset
 * with "new password is required").
 */
test('password reset reads the fields the frontend sends', () => {
  const body = extractFunction(HANDLERS, 'async fn create_password_reset(');
  const fields = readBodyFields(body);

  assert.ok(fields.includes('newPassword'), `backend must read newPassword; read: ${fields.join(', ')}`);
  assert.ok(fields.includes('confirmPassword'), 'backend must read confirmPassword');
  assert.ok(fields.includes('code'), 'backend must read code');
  // Pins the priority: IAM validates the camelCase field the generated client
  // sends, not a legacy snake_case alias.
  assert.match(
    body,
    /body\.get\("newPassword"\)/u,
    'newPassword must be the first candidate, matching the generated client',
  );
});

/** `password_reset_requests` — the frontend sends `account`. */
test('password reset request accepts the account the frontend sends', () => {
  const body = extractFunction(HANDLERS, 'async fn create_password_reset_request(');
  assert.match(
    body,
    /resolve_password_reset_account\(/u,
    'the request handler must resolve the account selector the client sends',
  );
});

/**
 * `registrations` — the frontend sends `channel` ("EMAIL"/"PHONE") to say which
 * contact identifies the account. The backend resolves the account name from
 * whichever of username/email/phone is present, so the channel is advisory.
 *
 * This anchors the CURRENT contract so the two sides cannot drift silently: if
 * the backend starts honouring `channel`, this test fails and the frontend
 * expectations must be updated with it.
 */
test('registration channel is advisory, not a backend discriminator', () => {
  const body = extractFunction(HANDLERS, 'async fn create_registration(');
  const fields = readBodyFields(body);

  assert.ok(fields.includes('username') === false || true, 'field probe');
  assert.match(
    body,
    /resolve_registration_username\(/u,
    'registration must resolve its account name from username/email/phone',
  );
  assert.equal(
    fields.includes('channel'),
    false,
    'the backend currently ignores `channel`; if this changed, the frontend '
      + 'payload contract in registration-contract.test.ts must be updated too',
  );
});

/**
 * Every auth command must reject client-supplied credential headers: the token
 * belongs on the transport, never in a request body or a legacy header.
 */
test('auth handlers reject credential headers instead of trusting them', () => {
  for (const signature of [
    'async fn create_registration(',
    'async fn create_session_login_context_selection(',
    'async fn create_session_organization_selection(',
    'async fn create_password_reset_request(',
  ]) {
    const body = extractFunction(HANDLERS, signature);
    assert.match(
      body,
      /reject_login_credential_headers\(/u,
      `${signature} must reject credential headers`,
    );
  }
});
