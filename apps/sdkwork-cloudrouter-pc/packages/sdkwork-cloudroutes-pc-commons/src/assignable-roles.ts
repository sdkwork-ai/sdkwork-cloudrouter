import { useEffect, useState } from 'react';

import { createSdkworkIamService, type SdkworkIamService } from '@sdkwork/iam-service';

import {
  getSdkworkAppbaseAppSdkClient,
  getSdkworkAppbaseBackendSdkClient,
} from './sdk-clients.ts';

/**
 * One IAM role a catalog record may be shown to.
 *
 * `code` is the canonical lowercase role code used by role bindings and
 * visibility grants; `label` is the tenant's display name when the IAM catalog
 * publishes one.
 */
export interface AssignableRole {
  code: string;
  label: string;
}

let assignableRoleService: SdkworkIamService | null = null;

function getAssignableRoleService(): SdkworkIamService {
  if (!assignableRoleService) {
    assignableRoleService = createSdkworkIamService({
      appbaseAppClient: getSdkworkAppbaseAppSdkClient() as Parameters<typeof createSdkworkIamService>[0]['appbaseAppClient'],
      appbaseBackendClient: getSdkworkAppbaseBackendSdkClient() as Parameters<typeof createSdkworkIamService>[0]['appbaseBackendClient'],
    });
  }
  return assignableRoleService;
}

function readItems(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter((item): item is Record<string, unknown> =>
      typeof item === 'object' && item !== null,
    );
  }
  if (typeof payload === 'object' && payload !== null) {
    const items = (payload as { items?: unknown }).items;
    if (Array.isArray(items)) {
      return items.filter((item): item is Record<string, unknown> =>
        typeof item === 'object' && item !== null,
      );
    }
  }
  return [];
}

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Loads the tenant's assignable IAM roles for catalog visibility pickers.
 *
 * Catalog admin screens used to ship a hard-coded role list; that list can
 * drift from the tenant catalog and cannot know organization-defined roles.
 * Reading `iam.roles` through the same service the personnel screen uses makes
 * "role granted to a user" and "role offered to a catalog record" the same
 * identifier. A caller without `iam.roles.read` receives an empty list, so the
 * picker keeps its static fallback rather than failing the edit.
 */
export function useAssignableRoles(): {
  roles: AssignableRole[];
  loading: boolean;
} {
  const [roles, setRoles] = useState<AssignableRole[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let request: ReturnType<SdkworkIamService['iam']['roles']['list']>;
    try {
      request = getAssignableRoleService().iam.roles.list({ pageSize: 200 });
    } catch {
      // A host without the IAM transport keeps the picker's static fallback.
      setLoading(false);
      return undefined;
    }
    request
      .then((payload) => {
        if (!active) return;
        const byCode = new Map<string, AssignableRole>();
        for (const row of readItems(payload)) {
          const code = readText(row.code);
          if (!code) continue;
          const label = readText(row.name) || readText(row.displayName) || code;
          byCode.set(code, { code, label });
        }
        setRoles([...byCode.values()].sort((left, right) => left.code.localeCompare(right.code)));
      })
      .catch(() => {
        // Keep the picker's static fallback when the role catalog is not
        // readable; a visibility edit must not fail because of the picker.
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { roles, loading };
}
