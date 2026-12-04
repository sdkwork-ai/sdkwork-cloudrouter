import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import type { SdkworkIamService } from '@sdkwork/iam-service';
import {
  createSdkworkIamOrganizationController,
  SdkworkIamOrganizationStructureWorkspace,
  type SdkworkIamDepartmentMember,
  type SdkworkIamOrganization,
} from '@sdkwork/iam-pc-admin-organization';
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@sdkwork/ui-pc-react';

import { ADMIN_MUTED_TEXT_CLASS } from '../components/adminSurface';

/**
 * 人员管理 (personnel management) workspace.
 *
 * This page is the organization-structure surface with two deliberate
 * differences, so both pages share one tree, one member table, one department
 * dialog, and one visual language:
 *
 * 1. the operator picks the organization from a switcher in the header instead
 *    of arriving through a fixed organization route;
 * 2. the roster additionally exposes role grants and a CSV export.
 *
 * Everything else — department tree with drag re-parenting, the department
 * create/edit dialog, the member picker, pagination, and the "set as primary"
 * row action — is owned by `SdkworkIamOrganizationStructureWorkspace` and is
 * not re-implemented here. Local code is limited to the organization switcher
 * and the role editor, which the structure page has no concept of.
 */

export interface CloudRouterIamPersonnelWorkspaceProps {
  can: (permission: string) => boolean;
  service: SdkworkIamService;
}

interface Organization {
  id: string;
  name: string;
}

interface RoleRef {
  dataScopeKind: string;
  effect: string;
  roleBindingId: string;
  roleCode: string;
  roleId: string;
  scopeId: string;
  scopeKind: string;
}

interface RosterMember {
  departments: { departmentId: string; isPrimary: boolean; name: string }[];
  displayName: string;
  email: string;
  membershipId: string;
  phone: string;
  roles: RoleRef[];
  username: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asItems(payload: unknown): Record<string, unknown>[] {
  return asArray(asRecord(payload).items).map(asRecord);
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function asBoolean(value: unknown): boolean {
  return value === true || value === 1;
}

function toOrganization(row: Record<string, unknown>): Organization {
  return { id: asText(row.organizationId ?? row.id), name: asText(row.name) };
}

function toRosterMember(row: Record<string, unknown>): RosterMember {
  return {
    departments: asArray(row.departments).map((value) => {
      const entry = asRecord(value);
      return {
        departmentId: asText(entry.departmentId),
        isPrimary: asBoolean(entry.isPrimary),
        name: asText(entry.name),
      };
    }),
    displayName: asText(row.displayName) || asText(row.username),
    email: asText(row.email),
    membershipId: asText(row.membershipId),
    phone: asText(row.phone),
    roles: asArray(row.roles).map((value) => {
      const entry = asRecord(value);
      return {
        dataScopeKind: asText(entry.dataScopeKind),
        effect: asText(entry.effect),
        roleBindingId: asText(entry.roleBindingId),
        roleCode: asText(entry.roleCode),
        roleId: asText(entry.roleId),
        scopeId: asText(entry.scopeId),
        scopeKind: asText(entry.scopeKind),
      };
    }),
    username: asText(row.username),
  };
}

function reasonMessage(reason: unknown): string {
  if (reason instanceof Error) return reason.message;
  const record = asRecord(reason);
  const message = asText(record.message);
  const traceId = asText(record.traceId);
  if (message && traceId) return `${message} (${traceId})`;
  return message || 'request failed';
}

function csvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return /[",\n]/.test(value) ? `"${escaped}"` : escaped;
}

interface RosterCsvCopy {
  /** Column headers, in output order. */
  headers: string[];
  /** Suffix marking the primary department inside the departments cell. */
  primarySuffix: string;
  /** Separator joining multiple departments or roles in one cell. */
  listSeparator: string;
}

function exportRosterCsv(members: RosterMember[], copy: RosterCsvCopy): void {
  const rows = members.map((member) =>
    [
      member.displayName,
      member.username,
      member.departments
        .map((department) => `${department.name}${department.isPrimary ? copy.primarySuffix : ''}`)
        .join(copy.listSeparator),
      member.email,
      member.phone,
      member.roles.map((role) => role.roleCode).join(copy.listSeparator),
    ]
      .map(csvCell)
      .join(','),
  );
  const blob = new Blob([`\ufeff${[copy.headers.map(csvCell).join(','), ...rows].join('\n')}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `personnel-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function CloudRouterIamPersonnelWorkspace({
  can,
  service,
}: CloudRouterIamPersonnelWorkspaceProps) {
  const { t } = useTranslation();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState('');
  const [roster, setRoster] = useState<RosterMember[]>([]);
  // Catalog offered by the member drawer's roles tab. Reading it is optional:
  // without the grant the drawer simply shows no roles to pick from.
  const [roleCatalog, setRoleCatalog] = useState<{ code: string; roleId: string }[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  // One controller for the whole organization capability: the structure
  // workspace drives it, and this page reuses the same instance for the roster
  // and role reads so both surfaces observe one cache and one contract.
  const controller = useMemo(() => createSdkworkIamOrganizationController(service), [service]);

  const loadOrganizations = useCallback(async () => {
    try {
      const payload = await service.iam.organizations.list({ pageSize: 200 });
      const next = asItems(payload).map(toOrganization).filter((item) => item.id.length > 0);
      setOrganizations(next);
      setSelectedOrganizationId((current) => current || next[0]?.id || '');
    } catch (reason) {
      setError(reasonMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [service]);

  const loadRoster = useCallback(async () => {
    if (!selectedOrganizationId) return;
    try {
      const payload = await service.iam.organizationMemberships.roster.list({
        organizationId: selectedOrganizationId,
        page: 1,
        pageSize: 200,
      });
      setRoster(
        asItems(payload).map(toRosterMember).filter((item) => item.membershipId.length > 0),
      );
    } catch (reason) {
      setError(reasonMessage(reason));
    }
  }, [selectedOrganizationId, service]);

  useEffect(() => {
    void loadOrganizations();
  }, [loadOrganizations]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const payload = await service.iam.roles.list({ pageSize: 200 });
        if (!active) return;
        setRoleCatalog(
          asItems(payload)
            .map((row) => ({ code: asText(row.code), roleId: asText(row.roleId ?? row.id) }))
            .filter((entry) => entry.roleId.length > 0),
        );
      } catch {
        // Reading the catalog is optional: the drawer's roles tab stays empty
        // rather than blocking the department and position sections.
      }
    })();
    return () => {
      active = false;
    };
  }, [service]);

  useEffect(() => {
    void loadRoster();
  }, [loadRoster]);

  const selectedOrganization = organizations.find((item) => item.id === selectedOrganizationId);

  if (loading && organizations.length === 0) {
    return (
      <section className="embedded-fill-page">
        <div className="admin-list-state min-h-full">
          <span>{t('admin.iam.personnel.loading')}</span>
        </div>
      </section>
    );
  }

  if (!selectedOrganizationId) {
    return (
      <section className="embedded-fill-page">
        <div className="admin-list-state min-h-full">
          <span>{t('admin.iam.personnel.noOrganization')}</span>
        </div>
      </section>
    );
  }

  return (
    <section className="embedded-fill-page">
      {error ? (
        <div className="admin-alert admin-alert--error" role="alert">
          {error}
        </div>
      ) : null}

      <SdkworkIamOrganizationStructureWorkspace
        // Remounting per organization drops the previous organization's
        // department selection and member page instead of showing them against
        // the newly picked organization.
        key={selectedOrganizationId}
        controller={controller}
        organizationId={selectedOrganizationId}
        renderHeaderIdentity={() => (
          <div className="flex min-w-0 flex-wrap items-end gap-2 pt-1.5">
            <label className="min-w-0" htmlFor="personnel-organization">
              <span className={`block text-xs ${ADMIN_MUTED_TEXT_CLASS}`}>
                {t('admin.iam.personnel.organization')}
              </span>
              <Select
                onValueChange={(value) => setSelectedOrganizationId(value)}
                value={selectedOrganizationId}
              >
                <SelectTrigger className="mt-1 w-64" id="personnel-organization">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {organizations.map((organization) => (
                    <SelectItem key={organization.id} value={organization.id}>
                      {organization.name || organization.id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            {selectedOrganization ? (
              <h1 className="min-w-0 truncate pb-2 text-base font-semibold text-[var(--sdk-color-text-primary)]">
                {selectedOrganization.name}
              </h1>
            ) : null}
          </div>
        )}
        renderMemberToolbar={() => (
          <Button
            disabled={roster.length === 0}
            onClick={() => exportRosterCsv(roster, {
              headers: [
                t('admin.iam.personnel.csv.name'),
                t('admin.iam.personnel.csv.username'),
                t('admin.iam.personnel.csv.departments'),
                t('admin.iam.personnel.csv.email'),
                t('admin.iam.personnel.csv.phone'),
                t('admin.iam.personnel.csv.roles'),
              ],
              listSeparator: t('admin.iam.personnel.csv.listSeparator'),
              primarySuffix: t('admin.iam.personnel.csv.primarySuffix'),
            })}
            type="button"
            variant="outline"
          >
            <Download className="h-4 w-4" />
            {t('admin.iam.personnel.exportCsv')}
          </Button>
        )}
        permissions={{
          assignments: {
            create: can('iam.assignments.create'),
            delete: can('iam.memberships.update'),
            read: can('iam.assignments.read'),
            update: can('iam.assignments.update'),
          },
          departments: {
            create: can('iam.departments.create'),
            delete: can('iam.departments.delete'),
            update: can('iam.departments.update'),
          },
          memberships: {
            create: can('iam.memberships.create'),
            read: can('iam.memberships.read'),
            // Adding, moving, and removing a membership rewrites the member's
            // department set through `PUT .../departments`.
            update: can('iam.memberships.update'),
          },
          positionsCreate: can('iam.position_assignments.create'),
          rolesCreate: can('iam.role_bindings.create'),
          rolesDelete: can('iam.role_bindings.delete'),
          users: { create: can('iam.users.create') },
        }}
        roleCatalog={roleCatalog}
      />
    </section>
  );
}
