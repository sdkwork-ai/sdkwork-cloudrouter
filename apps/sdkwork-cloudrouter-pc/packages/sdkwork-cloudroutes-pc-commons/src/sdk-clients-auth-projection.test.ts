import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOrganizationLoginContextSelectionBody } from '@sdkwork/iam-contracts';
import {
  APP_API_PREFIX,
  BACKEND_API_PREFIX,
  OPEN_API_PREFIX,
  requiresClientContextSelectorSanitization,
  resolveRequiredMessagingAppBaseUrl,
  sanitizeSdkHttpRequestOptions,
} from './sdk-clients.ts';
import {
  sanitizeSdkHttpRequestOptions as sanitizeEntrySdkHttpRequestOptions,
} from './entry-sdk-clients.ts';

test('requiresClientContextSelectorSanitization guards app and open surfaces only', () => {
  assert.equal(requiresClientContextSelectorSanitization(`${APP_API_PREFIX}/drive/spaces`), true);
  assert.equal(requiresClientContextSelectorSanitization(`${OPEN_API_PREFIX}/chat/completions`), true);
  assert.equal(requiresClientContextSelectorSanitization(`${BACKEND_API_PREFIX}/ai/agents`), false);
});

test('sanitizeSdkHttpRequestOptions strips selectors for app API requests', () => {
  assert.deepEqual(
    sanitizeSdkHttpRequestOptions(`${APP_API_PREFIX}/generations/images/text-to-image`, {
      method: 'POST',
      params: { tenantId: '100001', page: '1' },
      body: { tenantId: '100001', prompt: 'draw a cat' },
    }),
    {
      method: 'POST',
      params: { page: '1' },
      body: { prompt: 'draw a cat' },
    },
  );
});

test('sanitizeSdkHttpRequestOptions leaves backend admin filters intact', () => {
  assert.deepEqual(
    sanitizeSdkHttpRequestOptions(`${BACKEND_API_PREFIX}/ai/agents`, {
      params: { tenantId: '100001', page: '1' },
    }),
    {
      params: { tenantId: '100001', page: '1' },
    },
  );
});

test('sanitizeSdkHttpRequestOptions strips projection headers on every surface', () => {
  for (const path of [
    `${APP_API_PREFIX}/notification/notifications`,
    `${BACKEND_API_PREFIX}/ai/agents`,
    `${OPEN_API_PREFIX}/chat/completions`,
  ]) {
    assert.deepEqual(
      sanitizeSdkHttpRequestOptions(path, {
        method: 'GET',
        headers: {
          'X-Tenant-Id': '100001',
          'X-Platform': 'web-admin',
          'x-sdkwork-tenant-id': '100001',
          'X-SdkWork-User-Id': 'u-1',
          'x-sdkwork-organization-id': '30002',
          Accept: 'application/json',
        },
      }),
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
      },
      `projection headers must be stripped for ${path}`,
    );
  }
});

test('sanitizeSdkHttpRequestOptions keeps standard locale header and drops retired protocol headers', () => {
  assert.deepEqual(
    sanitizeSdkHttpRequestOptions(`${APP_API_PREFIX}/notification/notifications`, {
      method: 'GET',
      headers: {
        'Accept-Language': 'zh-CN',
        // Retired by `I18N_SPEC.md` §4; stripped defensively.
        'X-SdkWork-Locale': 'zh-CN', // i18n-retired-locale-header-allow
        'Idempotency-Key': 'req-1',
        Authorization: 'Bearer AU-456',
      },
    }),
    {
      method: 'GET',
      headers: {
        'Accept-Language': 'zh-CN',
        'Idempotency-Key': 'req-1',
        Authorization: 'Bearer AU-456',
      },
    },
  );
});

test('both SDK transport entrypoints preserve the login continuation organization selection body', () => {
  const organizationLoginBody = buildOrganizationLoginContextSelectionBody(
    `sdkwork-login-continuation-${'x'.repeat(43)}`,
    'iamorg-42',
  );
  for (const [name, sanitize] of [
    ['sdk-clients', sanitizeSdkHttpRequestOptions],
    ['entry-sdk-clients', sanitizeEntrySdkHttpRequestOptions],
  ] as const) {
    assert.deepEqual(
      sanitize(`${APP_API_PREFIX}/auth/sessions/login_context_selection`, {
        method: 'POST',
        body: {
          ...organizationLoginBody,
          tenantId: '100001',
        },
      }),
      {
        method: 'POST',
        body: organizationLoginBody,
      },
      `${name} must not strip the organization chosen by the login continuation`,
    );
  }
});

test('both SDK transport entrypoints preserve only declared target selectors', () => {
  const cases: Array<{
    path: string;
    body: Record<string, unknown>;
    expected: Record<string, unknown>;
  }> = [
    {
      path: `${APP_API_PREFIX}/memberships/team/seats`,
      body: { userId: 'user-1', organizationId: 'org-1' },
      expected: { userId: 'user-1' },
    },
    {
      path: `${APP_API_PREFIX}/memberships/team/seats/login`,
      body: { userId: 'user-1', tenantId: '100001' },
      expected: { userId: 'user-1' },
    },
    {
      path: `${APP_API_PREFIX}/memberships/team/seat_blacklist`,
      body: { userId: 'user-1', reason: 'policy' },
      expected: { userId: 'user-1', reason: 'policy' },
    },
    {
      path: `${APP_API_PREFIX}/memberships/team/subscription/bind`,
      body: { organizationId: 'org-1', userId: 'user-1' },
      expected: { organizationId: 'org-1' },
    },
    {
      path: `${APP_API_PREFIX}/auth/sessions/login_context_selection`,
      body: { organization_id: 'org-1', tenantId: '100001' },
      expected: { organization_id: 'org-1' },
    },
    {
      path: `${APP_API_PREFIX}/generations/images/text-to-image`,
      body: { organizationId: 'org-1', userId: 'user-1', prompt: 'cat' },
      expected: { prompt: 'cat' },
    },
  ];

  for (const [name, sanitize] of [
    ['sdk-clients', sanitizeSdkHttpRequestOptions],
    ['entry-sdk-clients', sanitizeEntrySdkHttpRequestOptions],
  ] as const) {
    for (const entry of cases) {
      assert.deepEqual(
        sanitize(entry.path, { method: 'POST', body: entry.body }),
        { method: 'POST', body: entry.expected },
        `${name} on ${entry.path}`,
      );
    }
  }
});

test('both SDK transport entrypoints preserve the public app runtime app_id query selector', () => {
  for (const [name, sanitize] of [
    ['sdk-clients', sanitizeSdkHttpRequestOptions],
    ['entry-sdk-clients', sanitizeEntrySdkHttpRequestOptions],
  ] as const) {
    assert.deepEqual(
      sanitize('https://api.example.test/app/v3/api/system/app/runtime', {
        method: 'GET',
        params: { app_id: 'sdkwork-cloudrouter', tenantId: '100001', locale: 'zh-CN' },
      }),
      {
        method: 'GET',
        params: { app_id: 'sdkwork-cloudrouter', locale: 'zh-CN' },
      },
      name,
    );
    assert.deepEqual(
      sanitize(`${APP_API_PREFIX}/drive/spaces`, {
        method: 'GET',
        params: { app_id: 'sdkwork-cloudrouter', page: '1' },
      }),
      {
        method: 'GET',
        params: { page: '1' },
      },
      `${name} must keep stripping app_id outside the public runtime route`,
    );
  }
});

test('sanitizeSdkHttpRequestOptions leaves non-object and header-less options untouched', () => {
  assert.equal(sanitizeSdkHttpRequestOptions(`${APP_API_PREFIX}/x`, undefined), undefined);
  assert.deepEqual(
    sanitizeSdkHttpRequestOptions(`${BACKEND_API_PREFIX}/ai/agents`, { params: { page: '1' } }),
    { params: { page: '1' } },
  );
});

test('resolveRequiredMessagingAppBaseUrl honors an explicit messaging app base URL', () => {
  assert.equal(
    resolveRequiredMessagingAppBaseUrl({ appBaseUrl: 'https://messaging.example.test' }),
    'https://messaging.example.test',
  );
});

test('resolveRequiredMessagingAppBaseUrl falls back to the common app base when messaging is not configured', () => {
  assert.equal(resolveRequiredMessagingAppBaseUrl({}), APP_API_PREFIX);
});
