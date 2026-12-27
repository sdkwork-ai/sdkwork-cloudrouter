import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allowedAuthProjectionBodySelectorKeysForPath,
  allowedAuthProjectionQuerySelectorKeysForPath,
  omitAuthProjectionBody,
  omitAuthProjectionQuery,
} from './auth-projection.ts';

test('omitAuthProjectionQuery removes tenant and subject selectors', () => {
  assert.deepEqual(
    omitAuthProjectionQuery({
      tenantId: '100001',
      page: '1',
      userId: '1',
    }),
    { page: '1' },
  );
});

test('omitAuthProjectionBody removes tenant selector fields', () => {
  assert.deepEqual(
    omitAuthProjectionBody({
      tenantId: '100001',
      prompt: 'hello',
    }),
    { prompt: 'hello' },
  );
});

test('login context selection preserves only its declared organization selector', () => {
  const body = {
    continuationToken: 'continuation-token',
    loginScope: 'ORGANIZATION',
    organizationId: 'iamorg-42',
    tenantId: '100001',
  };
  assert.deepEqual(
    omitAuthProjectionBody(
      body,
      allowedAuthProjectionBodySelectorKeysForPath(
        '/app/v3/api/auth/sessions/login_context_selection',
      ),
    ),
    {
      continuationToken: 'continuation-token',
      loginScope: 'ORGANIZATION',
      organizationId: 'iamorg-42',
    },
  );
});

test('team seat commands preserve only their declared target selectors', () => {
  const allowedUserId = allowedAuthProjectionBodySelectorKeysForPath(
    '/app/v3/api/memberships/team/seats/login',
  );
  assert.deepEqual(
    omitAuthProjectionBody({ userId: 'u-1', organizationId: 'o-1' }, allowedUserId),
    { userId: 'u-1' },
  );

  const allowedOrganizationId = allowedAuthProjectionBodySelectorKeysForPath(
    '/app/v3/api/memberships/team/subscription/bind',
  );
  assert.deepEqual(
    omitAuthProjectionBody({ organizationId: 'o-1', tenantId: 't-1' }, allowedOrganizationId),
    { organizationId: 'o-1' },
  );

  const unrelated = allowedAuthProjectionBodySelectorKeysForPath(
    '/app/v3/api/auth/sessions/login_context_selection',
  );
  assert.deepEqual(
    omitAuthProjectionBody({ userId: 'u-1', organizationId: 'o-1' }, unrelated),
    { organizationId: 'o-1' },
  );
});

test('public app runtime query preserves app_id but strips other context selectors', () => {
  assert.deepEqual(
    omitAuthProjectionQuery(
      { app_id: 'sdkwork-cloudrouter', tenantId: '100001', page: '1' },
      allowedAuthProjectionQuerySelectorKeysForPath(
        'https://api.example.test/app/v3/api/system/app/runtime?x=1',
      ),
    ),
    { app_id: 'sdkwork-cloudrouter', page: '1' },
  );
  assert.equal(
    allowedAuthProjectionQuerySelectorKeysForPath('/app/v3/api/drive/spaces').size,
    0,
  );
});
