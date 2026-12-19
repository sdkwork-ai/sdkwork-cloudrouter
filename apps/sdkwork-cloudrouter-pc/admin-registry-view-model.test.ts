/**
 * Service-registry admin view model: lease liveness and serving state must map
 * onto the console's enabled / health badges so operators can tell a healthy
 * instance from a degraded, unknown or expired one.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { mapRegistryInstance, summarizeRegistryServices } from './packages/sdkwork-cloudrouter-pc-admin-service-nodes/src/registryViewModel';

const base = {
  uuid: 'u-1',
  serviceName: 'cloudrouter',
  instanceId: 'api-1.example.com',
  endpoint: 'https://api-1.example.com',
  status: 'serving',
  live: true,
  region: 'cn-hangzhou',
  zone: 'zone-a',
  updatedAt: '2026-12-18T12:00:00Z',
};

test('a live serving instance is enabled and online', () => {
  const node = mapRegistryInstance(base);
  assert.equal(node.id, 'u-1');
  assert.equal(node.name, 'cloudrouter');
  assert.equal(node.baseUrl, 'https://api-1.example.com');
  assert.equal(node.remark, 'api-1.example.com');
  assert.equal(node.status, 'enabled');
  assert.equal(node.healthStatus, 'online');
  assert.equal(node.ip, 'cn-hangzhou · zone-a');
  assert.equal(node.updatedAt, '2026-12-18T12:00:00Z');
});

test('a degraded instance is enabled but flagged warning', () => {
  const node = mapRegistryInstance({ ...base, status: 'degraded' });
  assert.equal(node.status, 'enabled');
  assert.equal(node.healthStatus, 'warning');
});

test('an expired lease is disabled and offline even when status says serving', () => {
  const node = mapRegistryInstance({ ...base, live: false });
  assert.equal(node.status, 'disabled');
  assert.equal(node.healthStatus, 'offline');
});

test('not_serving is offline and unknown live states stay visible', () => {
  assert.equal(mapRegistryInstance({ ...base, status: 'not_serving' }).healthStatus, 'offline');
  assert.equal(mapRegistryInstance({ ...base, status: 'warming' }).healthStatus, 'unknown');
});

test('missing fields fall back to empty strings and the instance id keeps the key stable', () => {
  const node = mapRegistryInstance({ instanceId: 'only-id' });
  assert.equal(node.id, 'only-id');
  assert.equal(node.remark, 'only-id');
  assert.equal(node.name, '');
  assert.equal(node.status, 'disabled');
  assert.equal(node.healthStatus, 'offline');
});

test('service health summary aggregates online, degraded and offline instances per service', () => {
  const nodes = [
    mapRegistryInstance({ ...base, instanceId: 'a', status: 'serving' }),
    mapRegistryInstance({ ...base, instanceId: 'b', status: 'degraded' }),
    mapRegistryInstance({ ...base, instanceId: 'c', status: 'serving', live: false }),
    mapRegistryInstance({ ...base, instanceId: 'd', serviceName: 'generations', status: 'serving' }),
  ];
  const summaries = summarizeRegistryServices(nodes);
  assert.deepEqual(summaries, [
    { service: 'cloudrouter', total: 3, enabled: 2, online: 1, degraded: 1, offline: 1 },
    { service: 'generations', total: 1, enabled: 1, online: 1, degraded: 0, offline: 0 },
  ]);
});

test('an empty registry yields no service rows', () => {
  assert.deepEqual(summarizeRegistryServices([]), []);
});
test('traffic weight and priority round-trip through the view model', () => {
  const weighted = mapRegistryInstance({ ...base, weight: 250, priority: 10 });
  assert.equal(weighted.weight, 250);
  assert.equal(weighted.priority, 10);
  const defaults = mapRegistryInstance(base);
  assert.equal(defaults.weight, 100);
  assert.equal(defaults.priority, 100);
});