import assert from 'node:assert/strict';
import test from 'node:test';

import { storeAppSessionFromResult } from './app-session-token.ts';
import {
  attachCloudRouterSdkSessionAuthRetryBoundary,
  isTransientSessionAuthRejection,
} from './sdk-clients.ts';

/**
 * Regression anchor for the production login bounce.
 *
 * A fresh IAM session has no `authz_epoch` yet, and every client fires its first
 * authenticated batch in parallel. The gateway's lazy snapshot refresh is a
 * compare-and-set, so one request wins and the others were answered
 * `401 40103 invalid or expired IAM session` even though the token pair was
 * accepted milliseconds later. The client then cleared the session and returned
 * to `/auth/login`. The transport now retries that specific transient rejection
 * once before the shared boundary clears the session.
 */

function transientSessionError(): Record<string, unknown> {
  return {
    name: 'AuthenticationError',
    message: 'invalid or expired IAM session',
    code: 'UNAUTHORIZED',
    httpStatus: 401,
    problem: { code: 40103, status: 401, detail: 'invalid or expired IAM session' },
  };
}

function seedUserSession(): void {
  storeAppSessionFromResult({
    accessToken: 'access-token-value',
    authToken: 'auth-token-value',
  });
}

test('only the platform session-resolution code is retried', () => {
  assert.equal(isTransientSessionAuthRejection(transientSessionError(), { method: 'GET' }), true);

  assert.equal(
    isTransientSessionAuthRejection(
      { httpStatus: 401, problem: { code: 40101, detail: 'Authentication required' } },
      { method: 'GET' },
    ),
    false,
    'a missing credential is not a transient resolution failure',
  );
  assert.equal(
    isTransientSessionAuthRejection(
      { httpStatus: 401, problem: { code: 'iam_invalid_login' } },
      { method: 'POST' },
    ),
    false,
    'a wrong-password rejection must never be retried',
  );
  assert.equal(
    isTransientSessionAuthRejection({ httpStatus: 401 }, { method: 'GET' }),
    false,
    'a bare 401 cannot be classified as transient',
  );
  assert.equal(
    isTransientSessionAuthRejection(
      { httpStatus: 403, problem: { code: 40103 } },
      { method: 'GET' },
    ),
    false,
    'a non-401 status is never a session-auth failure',
  );
});

test('credential-entry calls never participate in the retry', () => {
  for (const options of [
    { method: 'POST', skipAuth: true },
    { method: 'GET', accessTokenOnly: true },
    { method: 'POST', credentialEntryBootstrap: true },
  ]) {
    assert.equal(isTransientSessionAuthRejection(transientSessionError(), options), false);
  }
});

test('a transient rejection is retried once and succeeds with the same credentials', async () => {
  seedUserSession();
  let calls = 0;
  const client = {
    http: {
      async request<TResponse>(): Promise<TResponse> {
        calls += 1;
        if (calls === 1) {
          throw transientSessionError();
        }
        return { code: 0 } as TResponse;
      },
    },
  };

  attachCloudRouterSdkSessionAuthRetryBoundary(client);
  const result = await client.http.request();
  assert.deepEqual(result, { code: 0 });
  assert.equal(calls, 2);
});

test('a repeated transient rejection is surfaced after a single retry', async () => {
  seedUserSession();
  let calls = 0;
  const client = {
    http: {
      async request<TResponse>(): Promise<TResponse> {
        calls += 1;
        throw transientSessionError();
      },
    },
  };

  attachCloudRouterSdkSessionAuthRetryBoundary(client);
  await assert.rejects(
    () => client.http.request(),
    (error: unknown) => {
      assert.equal(
        (error as { problem?: { code?: number } }).problem?.code,
        40103,
        'the persistent rejection must surface unchanged after the single retry',
      );
      return true;
    },
  );
  assert.equal(calls, 2, 'the transport must never loop on a persistent rejection');
});

test('a genuinely invalid session is not retried', async () => {
  seedUserSession();
  let calls = 0;
  const client = {
    http: {
      async request<TResponse>(): Promise<TResponse> {
        calls += 1;
        throw { httpStatus: 401, problem: { code: 40101 } };
      },
    },
  };

  attachCloudRouterSdkSessionAuthRetryBoundary(client);
  await assert.rejects(() => client.http.request());
  assert.equal(calls, 1);
});

test('a request without a stored user session is not retried', async () => {
  const { clearStoredAppSessionToken } = await import('./app-session-token.ts');
  clearStoredAppSessionToken();
  let calls = 0;
  const client = {
    http: {
      async request<TResponse>(): Promise<TResponse> {
        calls += 1;
        throw transientSessionError();
      },
    },
  };

  attachCloudRouterSdkSessionAuthRetryBoundary(client);
  await assert.rejects(() => client.http.request());
  assert.equal(calls, 1);
});

test('a 401 from a superseded session retries once with the newly stored session', async () => {
  seedUserSession();
  let calls = 0;
  const client = {
    http: {
      async request<TResponse>(): Promise<TResponse> {
        calls += 1;
        if (calls === 1) {
          // Another tab signs in while this request is in flight and replaces
          // the stored session with a new token pair; the old pair was revoked.
          storeAppSessionFromResult({
            accessToken: 'replacement-access-token',
            authToken: 'replacement-auth-token',
          });
          throw { httpStatus: 401, problem: { code: 40103 } };
        }
        return { code: 0 } as TResponse;
      },
    },
  };

  attachCloudRouterSdkSessionAuthRetryBoundary(client);
  const result = await client.http.request();
  assert.deepEqual(result, { code: 0 });
  assert.equal(calls, 2);
});

test('the entry SDK transport also retries a 401 from a superseded session', async () => {
  const entry = await import('./entry-sdk-clients.ts');
  seedUserSession();
  let calls = 0;
  const client = {
    http: {
      async request<TResponse>(): Promise<TResponse> {
        calls += 1;
        if (calls === 1) {
          storeAppSessionFromResult({
            accessToken: 'entry-replacement-access-token',
            authToken: 'entry-replacement-auth-token',
          });
          throw { httpStatus: 401, problem: { code: 40103 } };
        }
        return { code: 0 } as TResponse;
      },
    },
  };

  entry.attachCloudRouterSdkSessionAuthRetryBoundary(client);
  const result = await client.http.request();
  assert.deepEqual(result, { code: 0 });
  assert.equal(calls, 2);
});
