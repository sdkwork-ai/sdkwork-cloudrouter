import { PluginsPage as PluginsBlock } from '@sdkwork/plugins-pc-admin';
import {
  configurePluginsAdminRuntime,
  listFeaturedShelves as listPluginFeaturedShelves,
  upsertFeaturedShelf as upsertPluginFeaturedShelf,
} from '@sdkwork/plugins-pc-admin/pluginsAdminService';
import {
  CuratedRowActions,
  type FeaturedShelfPort,
} from '@sdkwork/cloudrouter-pc-admin-collection';
import {
  getPluginsBackendSdkClient,
  getSdkworkDriveAppSdkClient,
  getSdkworkPluginsAppSdkClient,
  readPortalRoleCodes,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import { useAssignableRoles } from '@sdkwork/cloudroutes-pc-commons';
import { useMemo } from 'react';

/**
 * Binds the host runtime once, as a side effect of loading this chunk.
 *
 * The Plugins admin block takes no client props: it reads its backend SDK
 * client from the runtime configured through `configurePluginsAdminRuntime`,
 * so it has to be registered before the first render. Binding at module scope
 * is what the console Agents seam (`sdkwork-cloudrouter-pc-console-agents`)
 * does too, and it also means a route that imports this package but fails
 * before rendering still leaves the runtime wired for whatever renders next.
 *
 * The backend client comes from the host commons getter — same-origin base
 * URL, the portal session token manager, and the shared session auth
 * boundary — so this block never configures transport itself.
 */
configurePluginsAdminRuntime({
  getBackendSdkClient: getPluginsBackendSdkClient,
  getDriveSdkClient: getSdkworkDriveAppSdkClient,
  getCatalogSdkClient: getSdkworkPluginsAppSdkClient,
});

/**
 * Featured-shelf port for the plugin catalog.
 *
 * Plugin shelves are read through the catalog client and written through the
 * backend client; both are already bound by the runtime above, so the console
 * only has to replay a shelf's members and append this `pluginKey`.
 */
function usePluginFeaturedShelfPort(): FeaturedShelfPort {
  return useMemo<FeaturedShelfPort>(
    () => ({
      kindLabel: 'Plugin',
      async listShelves(capability) {
        const shelves = await listPluginFeaturedShelves('plugin');
        return shelves.map((shelf) => ({
          shelfCode: shelf.shelfCode,
          title: shelf.title,
          memberCount: shelf.items.length,
          alreadyContains: shelf.items.some((item) => item.itemKey === capability.capabilityKey),
        }));
      },
      async appendToShelf(shelfCode, capability) {
        const existing = (await listPluginFeaturedShelves('plugin'))
          .find((shelf) => shelf.shelfCode === shelfCode);
        if (!existing) {
          throw new Error(`Featured shelf ${shelfCode} no longer exists`);
        }
        if (existing.items.some((item) => item.itemKey === capability.capabilityKey)) {
          return { alreadyPresent: true, shelfTitle: existing.title };
        }
        await upsertPluginFeaturedShelf('plugin', shelfCode, {
          scope: 'plugin',
          shelfCode,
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
    [],
  );
}

/**
 * Cloud Router admin-console entry for the plugin management page
 * (`/admin/plugin`).
 *
 * The page owns its own catalog layout, category filter and role-scope switch;
 * this adapter only supplies the operator's IAM role codes so "my roles" means
 * the signed-in operator rather than a hard-coded list.
 */
export function PluginsAdminPage() {
  const { roles: assignableRoles } = useAssignableRoles();
  const featuredPort = usePluginFeaturedShelfPort();
  return (
    <PluginsBlock
      roleCodes={readPortalRoleCodes()}
      assignableRoles={assignableRoles}
      pluginActions={(record) => (
        <CuratedRowActions
          capabilityType="plugin"
          featured={featuredPort}
          presentation="menu"
          capability={{ capabilityName: record.name, capabilityKey: record.pluginKey }}
        />
      )}
    />
  );
}

export { PluginCategoriesAdminPage } from './PluginCategoriesAdminPage.tsx';
