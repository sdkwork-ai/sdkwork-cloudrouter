import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildOrganizationLoginContextSelectionBody,
  buildPersonalLoginContextSelectionBody,
  normalizeIamLoginContextSelectionChallenge,
} from '@sdkwork/iam-contracts';
import { PLATFORM_ORGANIZATION_ID } from '@sdkwork/iam-contracts';

/**
 * The platform has exactly two login identities on one account:
 *
 *   - `TENANT`       — the personal account of the tenant (platform organization
 *                      id `0`). This is "租户管理": the tenant-wide back office.
 *   - `ORGANIZATION` — a specific organization the user is an active member of.
 *
 * Both are continuations of the SAME verified password step; the choice only
 * decides which subject the issued session carries. Picking the wrong one does
 * not fail loudly — the login simply lands without the tenant back office.
 */

test('tenant administration is the TENANT scope, never an organization id', () => {
  const body = buildPersonalLoginContextSelectionBody('continuation-token');
  assert.equal(body.loginScope, 'TENANT');
  assert.equal(body.organizationId, PLATFORM_ORGANIZATION_ID);
  assert.equal(body.continuationToken, 'continuation-token');
});

test('an organization login names a real, non-platform organization', () => {
  const body = buildOrganizationLoginContextSelectionBody('continuation-token', 'iamorg-42');
  assert.equal(body.loginScope, 'ORGANIZATION');
  assert.equal(body.organizationId, 'iamorg-42');
});

test('organization login rejects the platform organization id', () => {
  // The backend answers this combination with `iam_organization_invalid`
  // ("organization id 0 is reserved for platform login"), so the client must
  // never build it.
  assert.throws(
    () => buildOrganizationLoginContextSelectionBody('continuation-token', PLATFORM_ORGANIZATION_ID),
    /organization id is required for organization login/u,
  );
  assert.throws(
    () => buildOrganizationLoginContextSelectionBody('continuation-token', '   '),
    /organization id is required for organization login/u,
  );
});

test('the challenge exposes one option per login identity', () => {
  const challenge = normalizeIamLoginContextSelectionChallenge({
    challengeType: 'LOGIN_CONTEXT_SELECTION',
    continuationToken: 'token',
    organizations: [
      { organizationId: 'iamorg-1', displayName: 'aaaaaa' },
      { organizationId: 'iamorg-2', displayName: '测试' },
    ],
    options: [
      { loginScope: 'TENANT', organizationId: PLATFORM_ORGANIZATION_ID },
      { loginScope: 'ORGANIZATION', organizationId: 'iamorg-1', requiresOrganizationSelection: true },
      { loginScope: 'ORGANIZATION', organizationId: 'iamorg-2', requiresOrganizationSelection: true },
    ],
  });

  assert.ok(challenge, 'a login context challenge must normalize');
  assert.equal(challenge.challengeType, 'LOGIN_CONTEXT_SELECTION');
  assert.deepEqual(
    challenge.options?.map((option) => [option.loginScope, option.organizationId ?? '<none>']),
    [
      ['TENANT', PLATFORM_ORGANIZATION_ID],
      ['ORGANIZATION', 'iamorg-1'],
      ['ORGANIZATION', 'iamorg-2'],
    ],
  );
});

/**
 * The platform organization (id `0`) is the tenant root, not a selectable
 * organization. It must never appear in the organization list next to real
 * tenants, or a user could pick "platform" as if it were an organization.
 */
test('the platform organization never appears as a selectable organization', () => {
  const challenge = normalizeIamLoginContextSelectionChallenge({
    challengeType: 'LOGIN_CONTEXT_SELECTION',
    continuationToken: 'token',
    organizations: [
      { organizationId: PLATFORM_ORGANIZATION_ID, displayName: 'platform' },
      { organizationId: 'iamorg-1', displayName: 'aaaaaa' },
    ],
  });

  assert.deepEqual(
    challenge?.organizations.map((organization) => organization.organizationId),
    ['iamorg-1'],
  );
});
