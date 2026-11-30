import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

/**
 * The featured-shelf guards behind the admin "set featured" dialogs.
 *
 * Curated shelves are an optional part of each catalog backend, and the
 * placements read them through different clients: the Skill and MCP ports read
 * `clients.backend.<catalog>.featuredShelves`, and the Expert port reads the
 * agents admin service. When a deployment binds a client without that node, the
 * page must report a readable reason — the original defect surfaced as
 * `Cannot read properties of undefined (reading 'list')` inside 精选位加载失败.
 *
 * These cases pin the readable error, so a future refactor cannot silently
 * reintroduce the bare property chain.
 */

const UNDEFINED_ACCESS = /Cannot read properties of undefined/iu;

type FeaturedShelvesListParams = { scope: string; page: number; pageSize: number };

async function loadExpertService() {
  // Resolve through the admin adapters' workspace link so the test imports the
  // same module instance the adapter renders with (the service keeps its bound
  // runtime in module state).
  const appRoot = dirname(fileURLToPath(import.meta.url));
  const servicePath = join(
    appRoot,
    'packages/sdkwork-cloudrouter-pc-admin-agent/node_modules/@sdkwork/agents-pc-admin/src/agentsAdminService.ts',
  );
  return import(pathToFileURL(servicePath).href);
}

test("expert featured shelves report a readable error when the client omits the node", async () => {
  const service = await loadExpertService();
  service.configureAgentsAdminRuntime({
    // A host backend that serves the agent catalog but not curated shelves.
    getBackendSdkClient: () => ({ ai: { agents: { experts: { list: async () => ({ items: [] }) } } } }),
  });

  await assert.rejects(
    () => service.listExpertFeaturedShelves(),
    (error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      assert.doesNotMatch(message, UNDEFINED_ACCESS, "the message must not leak a bare TypeError");
      assert.match(message, /featured shelves/iu);
      return true;
    },
  );
});

test("expert candidates report a readable error when the client omits the catalog", async () => {
  const service = await loadExpertService();
  service.configureAgentsAdminRuntime({
    getBackendSdkClient: () => ({ ai: { agents: {} } }),
  });

  await assert.rejects(
    () => service.listExpertFeaturedCandidates(),
    (error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      assert.doesNotMatch(message, UNDEFINED_ACCESS, "the message must not leak a bare TypeError");
      assert.match(message, /expert catalog/iu);
      return true;
    },
  );
});

test("expert featured shelves still return the catalog rows when the node is present", async () => {
  const service = await loadExpertService();
  const calls: FeaturedShelvesListParams[] = [];
  service.configureAgentsAdminRuntime({
    getBackendSdkClient: () => ({
      ai: {
        agents: {
          featuredShelves: {
            list: async (params: FeaturedShelvesListParams) => {
              calls.push(params);
              return { items: [{ shelfCode: 'spotlight', kind: 'item', title: 'Spotlight', items: [] }] };
            },
          },
        },
      },
    }),
  });

  const shelves = await service.listExpertFeaturedShelves();
  assert.equal(shelves.length, 1);
  assert.equal(shelves[0]?.shelfCode, 'spotlight');
  assert.deepEqual(calls, [{ scope: 'expert', page: 1, pageSize: 200 }]);
});
