import test from 'node:test'
import assert from 'node:assert/strict'

import { resolveTokenPlanMembershipTierKey } from './src/token-plan/tokenPlanMemberSummaryModel.ts'

test('Token Plan tier projection ignores a checkout override after the membership expires', () => {
  const key = resolveTokenPlanMembershipTierKey(
    {
      isAuthenticated: true,
      status: 'expired',
      isMember: false,
      currentLevelValue: 3,
    },
    'peak',
  )
  assert.equal(key, 'none')
})

test('Token Plan tier projection uses the live rank when there is no override', () => {
  assert.equal(
    resolveTokenPlanMembershipTierKey(
      { isAuthenticated: true, status: 'active', isMember: true, currentLevelValue: 1 },
      null,
    ),
    'pro',
  )
  assert.equal(
    resolveTokenPlanMembershipTierKey(
      { isAuthenticated: true, status: 'active', isMember: true, currentLevelValue: 3 },
      null,
    ),
    'peak',
  )
})

test('Token Plan tier projection keeps a signed-in member checkout hint while refreshing', () => {
  assert.equal(
    resolveTokenPlanMembershipTierKey(
      { isAuthenticated: true, status: 'active', isMember: true, currentLevelValue: 1 },
      'peak',
    ),
    'peak',
  )
})

test('Token Plan tier projection hides a stale hint for guests and signed-out sessions', () => {
  assert.equal(
    resolveTokenPlanMembershipTierKey(
      { isAuthenticated: false, status: 'guest', isMember: false, currentLevelValue: 3 },
      'peak',
    ),
    'none',
  )
  assert.equal(
    resolveTokenPlanMembershipTierKey(
      { isAuthenticated: true, status: 'guest', isMember: false, currentLevelValue: 3 },
      'peak',
    ),
    'none',
  )
})
