import { useMemo, type ReactNode } from 'react';

import {
  AdminCategoriesPage,
  AdminServerDetailPage,
  AdminServersPage,
  McpAdminRouteProvider,
} from '@sdkwork/mcp-pc-admin';
import {
  listAdminFeaturedShelves,
  MCPClientsProvider,
  upsertAdminFeaturedShelf,
  useMCPClients,
  type MCPClients,
} from '@sdkwork/mcp-pc-core';
import {
  CuratedRowActions,
  type FeaturedShelfPort,
} from '@sdkwork/cloudrouter-pc-admin-collection';
import {
  getMcpBackendSdkClient,
  getSdkworkDriveAppSdkClient,
  getSdkworkMcpAppSdkClient,
  readPortalRoleCodes,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import { useAssignableRoles } from '@sdkwork/cloudroutes-pc-commons';

/**
 * Base path of the MCP admin server list inside this host.
 *
 * The MCP admin block builds detail links from
 * `useMcpAdminServersBasePath()`, so the provider below must stay in sync with
 * the host route table (`/admin/mcp` plus `/admin/mcp/:serverKey`).
 */
const MCP_ADMIN_SERVERS_BASE_PATH = '/admin/mcp';

/**
 * Builds the MCP client inventory from the host runtime.
 *
 * The MCP admin surfaces read their SDK clients from the `MCPClientsProvider`
 * owned by sdkwork-mcp, so a composing host has to supply one. Every client
 * comes from the host commons getters — same-origin base URLs, the portal
 * session token manager, and the shared session auth boundary — so this block
 * never configures transport itself. The drive client is shared because the
 * MCP server icon upload flow stores images through `sdkwork-drive`.
 */
function McpAdminClientsProvider({ children }: { children: ReactNode }) {
  const clients = useMemo<MCPClients>(
    () => ({
      app: getSdkworkMcpAppSdkClient(),
      drive: getSdkworkDriveAppSdkClient(),
      backend: getMcpBackendSdkClient(),
    }),
    [],
  );
  return <MCPClientsProvider clients={clients}>{children}</MCPClientsProvider>;
}

/**
 * Reads the MCP shelves, turning a backend without the capability into a
 * readable message rather than a `Cannot read properties of undefined`
 * TypeError when a deployment does not serve the shelves API.
 */
async function listMcpShelves(clients: MCPClients) {
  if (!clients?.backend?.mcp?.mcpAdmin?.listFeaturedShelves) {
    throw new Error('MCP featured shelves are unavailable in this deployment');
  }
  return listAdminFeaturedShelves(clients, { pageSize: 200 });
}

/**
 * Featured-shelf port for the MCP catalog.
 *
 * MCP shelves live in sdkwork-mcp (`featuredShelves` with scope `mcp`) and the
 * write contract replaces a shelf's whole member set, so placing one server
 * replays the shelf's current members and appends this `server_key`.
 *
 * Takes the client inventory as an argument rather than reading the provider:
 * `useMCPClients()` throws outside `MCPClientsProvider`, so this hook may only
 * run in a descendant of the provider below.
 */
function useMcpFeaturedShelfPort(clients: MCPClients): FeaturedShelfPort {
  return useMemo<FeaturedShelfPort>(
    () => ({
      kindLabel: 'MCP',
      async listShelves(capability) {
        const page = await listMcpShelves(clients);
        return page.items.map((shelf) => ({
          shelfCode: shelf.shelfCode,
          title: shelf.title,
          memberCount: shelf.items.length,
          alreadyContains: shelf.items.some((item) => item.itemKey === capability.capabilityKey),
        }));
      },
      async appendToShelf(shelfCode, capability) {
        const existing = (await listMcpShelves(clients)).items
          .find((shelf) => shelf.shelfCode === shelfCode);
        if (!existing) {
          throw new Error(`Featured shelf ${shelfCode} no longer exists`);
        }
        if (existing.items.some((item) => item.itemKey === capability.capabilityKey)) {
          return { alreadyPresent: true, shelfTitle: existing.title };
        }
        await upsertAdminFeaturedShelf(clients, shelfCode, {
          kind: existing.kind,
          title: existing.title,
          description: existing.description ?? undefined,
          artworkUrl: existing.artworkUrl ?? undefined,
          sortOrder: existing.sortOrder,
          visibility: existing.visibility,
          allowedRoleCodes: existing.allowedRoleCodes,
          members: [
            ...existing.items.map((item) => ({
              itemKey: item.itemKey,
              sortOrder: item.sortOrder,
              installWithCollection: item.installWithCollection,
              displayName: item.displayName ?? undefined,
              displayDescription: item.displayDescription ?? undefined,
            })),
            {
              itemKey: capability.capabilityKey,
              sortOrder: existing.items.length + 1,
              displayName: capability.capabilityName,
            },
          ],
        });
        return { alreadyPresent: false, shelfTitle: existing.title };
      },
    }),
    [clients],
  );
}

/**
 * Cloud Router admin-console entry for the MCP server management page
 * (MCP管理, route `/admin/mcp`).
 *
 * This package is a thin, UI-free adapter: it binds the host runtime to the
 * admin blocks owned by sdkwork-mcp. It holds no MCP presentation, no MCP
 * business rules, and no generated-SDK import of its own — the server CRUD
 * surface, connector/tool catalogs and their styles all come from
 * `@sdkwork/mcp-pc-admin`.
 */
export function McpServersAdminPage() {
  return (
    <McpAdminClientsProvider>
      <McpAdminRouteProvider serversBasePath={MCP_ADMIN_SERVERS_BASE_PATH}>
        <McpServersCatalog />
      </McpAdminRouteProvider>
    </McpAdminClientsProvider>
  );
}

/**
 * The server catalog, rendered inside the two providers above.
 *
 * It lives in its own component because it reads `useMCPClients()`, which only
 * resolves below `MCPClientsProvider`: calling it in `McpServersAdminPage`
 * itself would run before the provider mounts and throw
 * "useMCPClients must be used within MCPClientsProvider".
 */
function McpServersCatalog() {
  const { roles: assignableRoles } = useAssignableRoles();
  const clients = useMCPClients();
  const featuredPort = useMcpFeaturedShelfPort(clients);
  return (
    <AdminServersPage
      roleCodes={readPortalRoleCodes()}
      assignableRoles={assignableRoles}
      serverActions={(server) => (
        <CuratedRowActions
          capabilityType="mcp"
          featured={featuredPort}
          presentation="menu"
          capability={{
            capabilityName: server.name,
            capabilityKey: server.server_key,
          }}
        />
      )}
    />
  );
}

/**
 * Cloud Router admin-console entry for the MCP server detail page
 * (route `/admin/mcp/:serverKey`). Detail links rendered by
 * {@link McpServersAdminPage} resolve through the same base path.
 */
export function McpServerDetailAdminPage() {
  const { roles: assignableRoles } = useAssignableRoles();
  return (
    <McpAdminClientsProvider>
      <McpAdminRouteProvider serversBasePath={MCP_ADMIN_SERVERS_BASE_PATH}>
        <AdminServerDetailPage assignableRoles={assignableRoles} />
      </McpAdminRouteProvider>
    </McpAdminClientsProvider>
  );
}

/**
 * Cloud Router admin-console entry for the MCP category management page
 * (MCP分类管理, route `/admin/mcp/categories`).
 */
export function McpCategoriesAdminPage() {
  return (
    <McpAdminClientsProvider>
      <McpAdminRouteProvider serversBasePath={MCP_ADMIN_SERVERS_BASE_PATH}>
        <AdminCategoriesPage />
      </McpAdminRouteProvider>
    </McpAdminClientsProvider>
  );
}
