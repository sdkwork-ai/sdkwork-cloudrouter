import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

/**
 * Login-continuation lifecycle contract (single-use token hygiene).
 *
 * A login continuation is the short-lived proof that a password step already
 * succeeded. It lets the user choose WHICH identity the issued session carries:
 *
 *   - `TENANT`       — "租户管理", the tenant back office (platform organization `0`)
 *   - `ORGANIZATION` — one real organization the user is an active member of
 *
 * `take_login_continuation` REMOVES the token as it reads it, so any rejection
 * after the take must put the token back — otherwise a single mistyped or
 * mismatched selection burns the continuation and the user is bounced to the
 * login screen with no way to retry.
 *
 * Both selection endpoints consume the same token, so both must release it.
 */

/**
 * Walk up from this file until the sibling `sdkwork-iam` checkout is found, so
 * the test does not depend on a hard-coded nesting depth.
 */
function resolveSdkworkIamRoot(): string {
  let current = import.meta.dirname;
  for (let depth = 0; depth < 12; depth += 1) {
    const candidate = path.join(path.dirname(current), 'sdkwork-iam');
    if (existsSync(path.join(candidate, 'crates/sdkwork-routes-iam-app-api/src/handlers.rs'))) {
      return candidate;
    }
    const nested = path.join(current, 'sdkwork-iam');
    if (existsSync(path.join(nested, 'crates/sdkwork-routes-iam-app-api/src/handlers.rs'))) {
      return nested;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }
  throw new Error('sdkwork-iam checkout not found next to the cloudrouter repository');
}

const HANDLERS = path.join(
  resolveSdkworkIamRoot(),
  'crates/sdkwork-routes-iam-app-api/src/handlers.rs',
);

function handlerSource(): string {
  return readFileSync(HANDLERS, 'utf8');
}

/** Returns the body of one async/fn item, starting at its declaration line. */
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

test('organization selection releases a rejected continuation', () => {
  const body = extractFunction(handlerSource(), 'async fn create_session_organization_selection(');
  assert.match(
    body,
    /release_rejected_login_continuation/u,
    'organization_selection consumes the continuation before validating it, '
      + 'so every rejection must release it back to the browser',
  );
});

/**
 * Regression: `login_context_selection` takes the continuation at the top of
 * `take_login_continuation_for_context_selection` and returned every rejection
 * with a bare `Err(...)`. Selecting "租户管理" therefore burned the continuation
 * on any failure and dropped the user back on the login page.
 */
test('login context selection releases a rejected continuation', () => {
  const body = extractFunction(handlerSource(), 'async fn create_session_login_context_selection(');
  assert.match(
    body,
    /release_rejected_login_continuation/u,
    'login_context_selection must release a rejected continuation, exactly like '
      + 'organization_selection, or a failed "租户管理" choice locks the user out',
  );
});

test('both selection endpoints consume the same single-use continuation', () => {
  const source = handlerSource();
  const contextTake = extractFunction(
    source,
    'async fn take_login_continuation_for_context_selection(',
  );
  const organizationTake = extractFunction(
    source,
    'async fn create_session_organization_selection(',
  );

  assert.match(contextTake, /take_login_continuation\(/u);
  assert.match(organizationTake, /take_login_continuation\(/u);
});

/**
 * The platform organization (`0`) is the tenant root, not a selectable
 * organization. A client asking for `ORGANIZATION` scope with id `0` must be
 * told to use `TENANT` scope instead.
 */
test('organization scope rejects the platform organization id', () => {
  const body = extractFunction(handlerSource(), 'async fn create_session_organization_selection(');
  assert.match(body, /is_platform_organization_id\(/u);
  assert.match(body, /iam_organization_invalid/u);
});

/**
 * Regression: the continuation artifact is created, read, and deleted under the
 * ephemeral scope key, but the release helper wrote it back under the user's
 * tenant id. The keys never matched, so "released" rejections silently lost the
 * token and the user was dropped back on the login screen.
 */
test('release writes back under the same scope key as take', () => {
  const body = extractFunction(handlerSource(), 'async fn release_rejected_login_continuation(');
  assert.match(
    body,
    /LOCAL_EPHEMERAL_SCOPE/u,
    'the release path must key the artifact exactly like take_login_continuation, '
      + 'or the returned token is written somewhere the next read never looks',
  );
  assert.doesNotMatch(
    body,
    /let\s+\w+\s*=\s*continuation\.tenant_id\.clone\(\)/u,
    'keying the release by continuation.tenant_id leaves the token unreachable',
  );
});

/**
 * Every rejection that happens AFTER the token was consumed has to hand it back.
 * The branch that finds no continuation (`let Some(continuation) = ... else`)
 * has nothing left to return, so it is excluded: everything past that branch is
 * a post-take rejection.
 */
test('the shared take helper releases every rejection after consuming', () => {
  const body = extractFunction(
    handlerSource(),
    'async fn take_login_continuation_for_context_selection(',
  );

  // The "no continuation found" branch is the unique `else` of the `let Some`
  // guard; everything after its closing brace is a post-take rejection.
  const guardStart = body.indexOf('let Some(continuation) = continuation else {');
  assert.ok(guardStart > 0, 'the helper must guard a missing continuation');
  const guardEnd = body.indexOf('\n    };', guardStart);
  assert.ok(guardEnd > guardStart, 'the missing-continuation branch must terminate');
  const afterTake = body.slice(guardEnd);

  const rejectionCount = (afterTake.match(/StatusCode::(UNAUTHORIZED|BAD_REQUEST|FORBIDDEN)/gu) ?? []).length;
  const releaseCount = (afterTake.match(/release_rejected_login_continuation/gu) ?? []).length;

  assert.ok(rejectionCount > 0, 'the helper must have post-take rejection branches');
  assert.equal(
    releaseCount,
    rejectionCount,
    `every rejection after the take (${rejectionCount}) must release the continuation; `
      + `found ${releaseCount}`,
  );
});
