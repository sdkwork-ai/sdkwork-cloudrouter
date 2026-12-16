import { useMemo, type ReactNode } from 'react';

import { AdminSkillsPage } from '@sdkwork/skills-pc-admin';
import { SkillCategoriesPage } from '@sdkwork/skills-pc-admin-skill';
import {
  CuratedRowActions,
  type FeaturedShelfPort,
} from '@sdkwork/cloudrouter-pc-admin-collection';
import {
  SkillsClientsProvider,
  type SkillsClients,
} from '@sdkwork/skills-pc-core';
import {
  getSdkworkDriveAppSdkClient,
  getSdkworkSkillsAppSdkClient,
  getSkillsBackendSdkClient,
  readPortalRoleCodes,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import { useAssignableRoles } from '@sdkwork/cloudroutes-pc-commons';
import { listFeaturedShelves, upsertFeaturedShelf } from '@sdkwork/skills-pc-admin-core';

/**
 * Builds the Skills client inventory from the host runtime.
 *
 * The Skills admin surfaces read their SDK clients from the
 * `SkillsClientsProvider` owned by sdkwork-skills, so a composing host has to
 * supply one. Every client comes from the host commons getters — same-origin
 * base URLs, the portal session token manager, and the shared session auth
 * boundary — so this block never configures transport itself. The drive client
 * is shared because the Skills artifact upload flow streams package archives
 * through `sdkwork-drive`.
 */
function useHostSkillsClients(): SkillsClients {
  return useMemo(
    () => ({
      app: getSdkworkSkillsAppSdkClient(),
      drive: getSdkworkDriveAppSdkClient(),
      backend: getSkillsBackendSdkClient(),
    }),
    [],
  );
}

function SkillsAdminClientsProvider({ children }: { children: ReactNode }) {
  const clients = useHostSkillsClients();
  return <SkillsClientsProvider clients={clients}>{children}</SkillsClientsProvider>;
}

export interface SkillsAdminPageProps {
  grantedPermissions?: readonly string[];
  roleCodes?: readonly string[];
  initialEditPackageId?: string | null;
}

/**
 * Reads the Skill shelves, turning a backend without the capability into a
 * readable message rather than a `Cannot read properties of undefined`
 * TypeError when a deployment does not serve the shelves API.
 */
async function listSkillShelves(clients: SkillsClients) {
  const featuredShelves = clients?.backend?.skills?.featuredShelves;
  if (!featuredShelves) {
    throw new Error('Skill featured shelves are unavailable in this deployment');
  }
  return listFeaturedShelves(clients, { pageSize: 200 });
}

/**
 * Featured-shelf port for the Skill catalog.
 *
 * The Skill shelf lives in sdkwork-skills (`featuredShelves` with scope
 * `skill`), and its write contract replaces a shelf's whole member set. Placing
 * one package therefore means replaying the shelf's current members and adding
 * this package's `packageKey` — never a foreign id — so the console can offer
 * "set featured" from a catalog row without opening the shelf editor.
 */
function useSkillFeaturedShelfPort(): FeaturedShelfPort {
  const clients = useHostSkillsClients();
  return useMemo<FeaturedShelfPort>(
    () => ({
      kindLabel: 'Skill',
      async listShelves(capability) {
        const page = await listSkillShelves(clients);
        return page.items.map((shelf) => ({
          shelfCode: shelf.shelfCode,
          title: shelf.title,
          memberCount: shelf.items.length,
          alreadyContains: shelf.items.some((item) => item.itemKey === capability.capabilityKey),
        }));
      },
      async appendToShelf(shelfCode, capability) {
        const existing = (await listSkillShelves(clients)).items
          .find((shelf) => shelf.shelfCode === shelfCode);
        if (!existing) {
          throw new Error(`Featured shelf ${shelfCode} no longer exists`);
        }
        const alreadyPresent = existing.items.some((item) => item.itemKey === capability.capabilityKey);
        if (alreadyPresent) {
          return { alreadyPresent: true, shelfTitle: existing.title };
        }
        await upsertFeaturedShelf(clients, shelfCode, {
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
 * Cloud Router admin-console entry for the Skills management page
 * (技能管理, route `/admin/skill`).
 *
 * This package is a thin, UI-free adapter: it binds the host runtime to the
 * `AdminSkillsPage` block owned by sdkwork-skills. It holds no Skills
 * presentation, no Skills business rules, and no generated-SDK import of its
 * own — the package CRUD surface, category binding and their styles all come
 * from `@sdkwork/skills-pc-admin`.
 *
 * The create-skill flow owned by that shared page supports the three artifact
 * sources at once (ZIP archive through sdkwork-drive, a Git repository path,
 * and an existing sdkwork-drive directory) behind tabs. The source
 * `SkillsClientsProvider` below supplies both the Skills backend client and the
 * Drive client those tabs need, so the Cloud Router console inherits the
 * multi-source create flow without a second implementation.
 */
export function SkillsAdminPage({
  grantedPermissions,
  roleCodes,
  initialEditPackageId,
}: SkillsAdminPageProps) {
  // The page needs the operator's own IAM role codes for its category
  // permission check. A host that does not pass them gets the signed-in
  // operator's roles instead of an empty list, which would read as "no role".
  const effectiveRoleCodes = roleCodes ?? readPortalRoleCodes();
  const { roles: assignableRoles } = useAssignableRoles();
  const featuredPort = useSkillFeaturedShelfPort();
  return (
    <SkillsAdminClientsProvider>
      <AdminSkillsPage
        grantedPermissions={grantedPermissions}
        roleCodes={effectiveRoleCodes}
        assignableRoles={assignableRoles}
        initialEditPackageId={initialEditPackageId}
        capabilityActions={(item) => (
          <CuratedRowActions
            capabilityType="skill"
            featured={featuredPort}
            presentation="menu"
            capability={{
              capabilityName: item.displayName,
              capabilityKey: item.packageKey,
            }}
          />
        )}
        /*
         * Host action region of the tab strip. The console draws the page frame
         * and the tab strip here; the create action belongs to whichever tab is
         * in front of the operator, so the slot receives that tab's descriptor
         * and renders it through `node` unless the console adds actions of its
         * own beside it.
         */
        actionsSlot={(action) => action.node}
      />
    </SkillsAdminClientsProvider>
  );
}

/**
 * Cloud Router admin-console entry for the skill category management page
 * (技能分类管理, route `/admin/skill/categories`).
 *
 * Same adapter contract as {@link SkillsAdminPage}: the category CRUD surface
 * is owned by sdkwork-skills (`@sdkwork/skills-pc-admin-skill`) and only the
 * runtime binding happens here.
 */
export function SkillCategoriesAdminPage() {
  return (
    <SkillsAdminClientsProvider>
      <SkillCategoriesPage />
    </SkillsAdminClientsProvider>
  );
}
