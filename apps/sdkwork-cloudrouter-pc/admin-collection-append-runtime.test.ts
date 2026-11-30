import assert from "node:assert/strict";
import test from "node:test";

/**
 * Behaviour of the "add to collection" append.
 *
 * The write contract replaces a collection's whole item set, so the append is a
 * read-modify-write. These cases pin the three outcomes the console relies on:
 * a new capability is appended after the existing ones, an identical one is a
 * no-op, and a capability kind the collection does not admit never reaches the
 * wire.
 *
 * The backend client is injected through the host runtime hook that
 * `getCloudRouterBackendSdkClient()` already honours, so the service is exercised
 * through its real call path without any transport.
 */

interface FakeCollection {
  id: string;
  collectionKind: 'mixed' | 'skill' | 'mcp' | 'agent' | 'plugin';
  items: Array<{ capabilityType: string; capabilityKey: string; sortOrder: number }>;
}

interface RecordedWrite {
  collectionId: string;
  items: unknown[];
}

/** The collection resource as the generated SDK unwraps it (`data.item`). */
function collectionResource(collection: FakeCollection, collectionId: string, itemCount: number) {
  return {
    ...collection,
    id: collectionId,
    collectionKey: 'demo',
    name: 'Demo collection',
    summary: '',
    description: '',
    iconRef: '',
    categoryId: null,
    categoryName: null,
    visibility: 'public',
    publishStatus: 'draft',
    publishedAt: null,
    itemCount: String(itemCount),
    capabilityCounts: { skill: '0', mcp: '0', agent: '0', plugin: '0' },
    tags: [],
    featured: false,
    sortOrder: 0,
    ownerUserId: '1',
    createdBy: '1',
    updatedBy: '1',
    status: 'enabled',
    latestReleaseNo: null,
    items: collection.items.map((item, index) => ({
      id: String(index + 1),
      collectionId,
      capabilityType: item.capabilityType,
      capabilityKey: item.capabilityKey,
      capabilityName: '',
      capabilityVersion: '',
      capabilityIconRef: '',
      config: {},
      sortOrder: item.sortOrder,
      enabled: true,
      createdAt: '',
      updatedAt: '',
    })),
    createdAt: '',
    updatedAt: '2026-01-01T00:00:00Z',
  };
}

function installFakeBackend(collection: FakeCollection): RecordedWrite[] {
  const writes: RecordedWrite[] = [];
  const client = {
    ai: {
      collections: {
        retrieve: async (collectionId: string) => ({
          code: 0,
          data: { item: collectionResource(collection, collectionId, collection.items.length) },
          traceId: 'trace',
        }),
        items: {
          update: async (collectionId: string, body: { items: unknown[] }) => {
            writes.push({ collectionId, items: body.items });
            // The service re-reads the updated collection, so the fake must
            // answer with the collection as it stands after this write.
            const written: FakeCollection = {
              ...collection,
              items: body.items.map((item, index) => ({
                capabilityType: (item as { capabilityType: string }).capabilityType,
                capabilityKey: (item as { capabilityKey: string }).capabilityKey,
                sortOrder: index,
              })),
            };
            return {
              code: 0,
              data: { item: collectionResource(written, collectionId, written.items.length) },
              traceId: 'trace',
            };
          },
        },
      },
    },
  };
  (globalThis as unknown as Record<string, unknown>).__SDKWORK_CLOUDROUTER_ROUTER_BACKEND_SDK_CLIENT__ = client;
  return writes;
}

function clearFakeBackend(): void {
  delete (globalThis as unknown as Record<string, unknown>).__SDKWORK_CLOUDROUTER_ROUTER_BACKEND_SDK_CLIENT__;
}

async function loadService() {
  return import(
    './packages/sdkwork-cloudrouter-pc-admin-collection/src/collectionService.ts'
  );
}

const MCP_CANDIDATE = {
  capabilityType: 'mcp' as const,
  capabilityKey: 'weather-server',
  capabilityName: 'Weather server',
  capabilityVersion: '',
  capabilityIconRef: '',
  config: {},
  enabled: true,
};

test('appendCollectionItem appends after the existing items and preserves their order', async () => {
  const collection: FakeCollection = {
    id: '42',
    collectionKind: 'mcp',
    items: [
      { capabilityType: 'mcp', capabilityKey: 'a-server', sortOrder: 0 },
      { capabilityType: 'mcp', capabilityKey: 'b-server', sortOrder: 1 },
    ],
  };
  const writes = installFakeBackend(collection);
  try {
    const { CollectionService } = await loadService();
    const result = await CollectionService.appendCollectionItem('42', MCP_CANDIDATE);

    assert.equal(result.added, true);
    assert.equal(writes.length, 1);
    assert.equal(writes[0]?.collectionId, '42');
    const keys = (writes[0]?.items ?? []).map(
      (item) => (item as { capabilityKey: string }).capabilityKey,
    );
    assert.deepEqual(keys, ['a-server', 'b-server', 'weather-server']);
    const orders = (writes[0]?.items ?? []).map(
      (item) => (item as { sortOrder: number }).sortOrder,
    );
    assert.deepEqual(orders, [0, 1, 2]);
  } finally {
    clearFakeBackend();
  }
});

test('appendCollectionItem is a no-op when the collection already holds the capability', async () => {
  const collection: FakeCollection = {
    id: '43',
    collectionKind: 'mcp',
    items: [{ capabilityType: 'mcp', capabilityKey: 'weather-server', sortOrder: 0 }],
  };
  const writes = installFakeBackend(collection);
  try {
    const { CollectionService } = await loadService();
    const result = await CollectionService.appendCollectionItem('43', MCP_CANDIDATE);

    assert.equal(result.added, false);
    assert.equal(writes.length, 0, 'a duplicate must not rewrite the collection');
  } finally {
    clearFakeBackend();
  }
});

test('appendCollectionItem rejects a capability kind the collection does not accept', async () => {
  const collection: FakeCollection = {
    id: '44',
    collectionKind: 'skill',
    items: [{ capabilityType: 'skill', capabilityKey: 'demo', sortOrder: 0 }],
  };
  const writes = installFakeBackend(collection);
  try {
    const { CollectionService } = await loadService();
    await assert.rejects(
      () => CollectionService.appendCollectionItem('44', MCP_CANDIDATE),
      /only accepts skill capabilities/u,
    );
    assert.equal(writes.length, 0, 'a rejected kind must not reach the wire');
  } finally {
    clearFakeBackend();
  }
});

test('appendCollectionItem accepts any kind for a mixed collection', async () => {
  const collection: FakeCollection = {
    id: '45',
    collectionKind: 'mixed',
    items: [{ capabilityType: 'skill', capabilityKey: 'demo', sortOrder: 0 }],
  };
  const writes = installFakeBackend(collection);
  try {
    const { CollectionService } = await loadService();
    const result = await CollectionService.appendCollectionItem('45', MCP_CANDIDATE);
    assert.equal(result.added, true);
    assert.equal(writes.length, 1);
  } finally {
    clearFakeBackend();
  }
});
