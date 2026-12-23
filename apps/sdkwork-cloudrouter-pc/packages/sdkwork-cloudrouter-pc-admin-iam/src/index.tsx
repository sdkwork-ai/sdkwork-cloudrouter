import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType, type LazyExoticComponent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  getCloudRouterDriveImageService,
  readPortalPermissionScope,
  resolveStoredPortalTenantId,
  subscribePortalSessionChange,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import { createAdminOfficialAccountAgentDirectory } from './officialAccountAgentDirectory';
import { hasPermissionInScope } from '@sdkwork/iam-contracts';
import type { SdkworkIamService } from '@sdkwork/iam-service';
// The deploy-application mini program inventory is owned by the application
// center: every Deploy app already records the IAM mini program account it
// links per environment. The custom-menu editor only needs that projection.
import { loadDeployedMiniProgramApps } from '@sdkwork/cloudrouter-pc-admin-application/deploy-mini-program-apps';

import { getCloudRouterIamAdminService } from './iamService';
// Organization-keyed commercial action: the IAM organization table injects it
// through a render prop so the IAM workspace never learns about commerce.
import { OrganizationSeatSubscriptionAction } from '@sdkwork/cloudrouter-pc-admin-memberships/seat-subscription-action';
import { GrantTeamSubscriptionDialog } from '@sdkwork/cloudrouter-pc-admin-memberships/grant-team-subscription-dialog';
import { OrganizationSeatExpansionAction } from '@sdkwork/cloudrouter-pc-admin-memberships/seat-expansion-action';
import { ExpandTeamSubscriptionSeatsDialog } from '@sdkwork/cloudrouter-pc-admin-memberships/expand-team-subscription-seats-dialog';
import { ChannelPaymentAssociations } from './payments/ChannelPaymentAssociations';

export { IAM_ADMIN_DEFAULT_PATH } from './iamAdminContribution';

/**
 * IAM admin capability integration for the Cloud Router admin surface.
 *
 * Each exported route component lazy-loads the matching `@sdkwork/iam-pc-admin-*`
 * capability workspace and wires it with the portal's shared IAM service,
 * permission scope, and locale. Workspaces never create HTTP clients; all
 * remote calls flow through `getCloudRouterIamAdminService()`.
 */

function IamAdminRouteLoading() {
  const { t } = useTranslation();
  return (
    <div
      className="flex min-h-full flex-col items-center justify-center gap-3 px-6 py-24 text-center"
      role="status"
    >
      <p className="text-sm text-slate-600 dark:text-slate-300">{t('admin.iam.loading')}</p>
    </div>
  );
}

function useIamAdminService(): SdkworkIamService {
  return useMemo(() => getCloudRouterIamAdminService(), []);
}

function useIamAdminLocale(): string {
  const { i18n } = useTranslation();
  // IAM capability catalogs ship en-US/zh-CN only; other portal locales fall back to English.
  return i18n.language === 'zh-CN' ? 'zh-CN' : 'en-US';
}

function useIamAdminPermissionScope(): readonly string[] {
  const [permissionScope, setPermissionScope] = useState(() => readPortalPermissionScope());
  useEffect(() => {
    const syncPermissionScope = () => setPermissionScope(readPortalPermissionScope());
    syncPermissionScope();
    return subscribePortalSessionChange(syncPermissionScope);
  }, []);
  return permissionScope;
}

function useIamAdminPermission(): (permission: string) => boolean {
  const permissionScope = useIamAdminPermissionScope();
  return (permission) => hasPermissionInScope(permissionScope, permission);
}

/**
 * Session tenant of the signed-in operator.
 *
 * The cloud account center decides the `platform` ownership level by comparing
 * the caller's tenant against the platform tenant, so the page needs the same
 * fact the server reads. It is taken from the stored app session and refreshed
 * on session change, never from an environment variable.
 */
function useIamAdminTenantId(): string | undefined {
  const [tenantId, setTenantId] = useState<string | undefined>(() => resolveStoredPortalTenantId());
  useEffect(() => {
    const syncTenantId = () => setTenantId(resolveStoredPortalTenantId());
    syncTenantId();
    return subscribePortalSessionChange(syncTenantId);
  }, []);
  return tenantId;
}

function createIamAdminRoute(LazyComponent: LazyExoticComponent<ComponentType>): ComponentType {
  return function CloudRouterIamAdminRouteEntry() {
    return (
      <Suspense fallback={<IamAdminRouteLoading />}>
        <LazyComponent />
      </Suspense>
    );
  };
}

const LazyIamUsersAdmin = lazy(async () => {
  const { createSdkworkIamUserAdminController, SdkworkIamUserAdminWorkspace } = await import('@sdkwork/iam-pc-admin-user');
  return {
    default: function CloudRouterIamUsersAdminContent() {
      const service = useIamAdminService();
      const locale = useIamAdminLocale();
      const can = useIamAdminPermission();
      const controller = useMemo(() => createSdkworkIamUserAdminController(service), [service]);
      // Declared upload purpose for the user avatar (DRIVE_SPEC.md section
      // 18.3); the user drawer renders the shared Drive upload placeholder.
      const driveUploadImageService = useMemo(
        () => getCloudRouterDriveImageService('admin-user-avatar'),
        [],
      );
      return (
        <SdkworkIamUserAdminWorkspace
          controller={controller}
          driveUploadImageService={driveUploadImageService}
          locale={locale}
          permissions={{
            create: can('iam.users.create'),
            delete: can('iam.users.delete'),
            update: can('iam.users.update'),
          }}
        />
      );
    },
  };
});

const LazyIamCloudAccountsAdmin = lazy(async () => {
  const { CloudRouterIamCloudAccountsWorkspace } = await import('./cloudAccounts/CloudAccountsWorkspace');
  return {
    default: function CloudRouterIamCloudAccountsAdminContent() {
      const service = useIamAdminService();
      const permissionScope = useIamAdminPermissionScope();
      const tenantId = useIamAdminTenantId();
      return (
        <CloudRouterIamCloudAccountsWorkspace
          permissionScope={permissionScope}
          service={service}
          tenantId={tenantId}
        />
      );
    },
  };
});

const LazyIamTenantsAdmin = lazy(async () => {
  const { createSdkworkIamTenantController, SdkworkIamTenantAdminWorkspace } = await import('@sdkwork/iam-pc-admin-tenant');
  return {
    default: function CloudRouterIamTenantsAdminContent() {
      const service = useIamAdminService();
      const permissionScope = useIamAdminPermissionScope();
      const can = useIamAdminPermission();
      const controller = useMemo(
        () => createSdkworkIamTenantController({ permissionScope, service }),
        [permissionScope, service],
      );
      // Declared upload purpose for the tenant logo (DRIVE_SPEC.md section
      // 18.3); the workspace renders the shared Drive upload placeholder.
      const driveUploadImageService = useMemo(
        () => getCloudRouterDriveImageService('admin-tenant-logo'),
        [],
      );
      const navigate = useNavigate();
      return (
        <SdkworkIamTenantAdminWorkspace
          controller={controller}
          driveUploadImageService={driveUploadImageService}
          onOpenApplications={(tenant) =>
            navigate(`/admin/iam/tenants/${encodeURIComponent(tenant.tenantId)}/applications`)}
          permissions={{
            members: {
              create: can('iam.tenant_members.create'),
              delete: can('iam.tenant_members.delete'),
              read: can('iam.tenant_members.read'),
              update: can('iam.tenant_members.update'),
            },
            tenants: {
              create: can('iam.tenants.create'),
              delete: can('iam.tenants.delete'),
              update: can('iam.tenants.update'),
            },
          }}
        />
      );
    },
  };
});

const LazyIamPersonnelAdmin = lazy(async () => {
  const { CloudRouterIamPersonnelWorkspace } = await import('./personnel/PersonnelWorkspace');
  return {
    default: function CloudRouterIamPersonnelAdminContent() {
      const service = useIamAdminService();
      const can = useIamAdminPermission();
      return <CloudRouterIamPersonnelWorkspace can={can} service={service} />;
    },
  };
});

const LazyIamOrganizationsAdmin = lazy(async () => {
  const { createSdkworkIamOrganizationController, SdkworkIamOrganizationAdminWorkspace } = await import('@sdkwork/iam-pc-admin-organization');
  return {
    default: function CloudRouterIamOrganizationsAdminContent() {
      const service = useIamAdminService();
      const can = useIamAdminPermission();
      const controller = useMemo(() => createSdkworkIamOrganizationController(service), [service]);
      // The organization logo is a declared upload purpose
      // (`specs/upload.declaration.json` → `specs`-mirrored catalog slot). The
      // workspace renders the shared Drive upload placeholder and never
      // composes upload intent itself (DRIVE_SPEC.md section 18.3).
      const driveUploadImageService = useMemo(
        () => getCloudRouterDriveImageService('admin-organization-logo'),
        [],
      );
      const navigate = useNavigate();
      const canGrantSeatSubscription = can('commerce.memberships.manage');
      const [seatGrantTarget, setSeatGrantTarget] = useState<{
        organizationId: string;
        organizationName: string;
      } | null>(null);
      const [seatExpansionTarget, setSeatExpansionTarget] = useState<{
        organizationId: string;
        organizationName: string;
      } | null>(null);
      return (
        <>
          <SdkworkIamOrganizationAdminWorkspace
            controller={controller}
            driveUploadImageService={driveUploadImageService}
            renderOrganizationRowActions={canGrantSeatSubscription
              ? (organization) => (
                <>
                  <OrganizationSeatSubscriptionAction
                    onOpen={() => setSeatGrantTarget({
                      organizationId: organization.organizationId,
                      organizationName: organization.name,
                    })}
                  />
                  <OrganizationSeatExpansionAction
                    onOpen={() => setSeatExpansionTarget({
                      organizationId: organization.organizationId,
                      organizationName: organization.name,
                    })}
                  />
                </>
              )
              : undefined}
          onOpenApplications={(organization) =>
            navigate(`/admin/iam/organizations/${encodeURIComponent(organization.organizationId)}/applications`)}
          onOpenDetail={(organization) =>
            navigate(`/admin/iam/organizations/${encodeURIComponent(organization.organizationId)}`)}
          onOpenStructure={(organization) =>
            navigate(`/admin/iam/organizations/${encodeURIComponent(organization.organizationId)}/structure`)}
          permissions={{
            departments: {
              create: can('iam.departments.create'),
              delete: can('iam.departments.delete'),
              read: can('iam.departments.read'),
              update: can('iam.departments.update'),
            },
            memberships: {
              create: can('iam.memberships.create'),
              read: can('iam.memberships.read'),
              update: can('iam.memberships.update'),
            },
            organizations: {
              create: can('iam.organizations.create'),
              delete: can('iam.organizations.delete'),
              update: can('iam.organizations.update'),
            },
            positions: { read: can('iam.positions.read') },
            roleBindings: { read: can('iam.role_bindings.read') },
            // The organization super administrator is the account an enterprise
            // signs in with (`login_scope = "ORGANIZATION"`). Appointing one
            // writes the organization's owner membership, so it rides on the
            // organization update grant; creating the not-yet-registered person
            // inline additionally needs the user-create grant.
            superAdmin: {
              createUser: can('iam.users.create'),
              read: can('iam.organizations.read'),
              update: can('iam.organizations.update'),
            },
            }}
          />
          {seatGrantTarget ? (
            <GrantTeamSubscriptionDialog
              organizationId={seatGrantTarget.organizationId}
              organizationName={seatGrantTarget.organizationName}
              onExpandSeats={() => {
                setSeatGrantTarget(null);
                setSeatExpansionTarget({
                  organizationId: seatGrantTarget.organizationId,
                  organizationName: seatGrantTarget.organizationName,
                });
              }}
              onClose={() => setSeatGrantTarget(null)}
            />
          ) : null}
          {seatExpansionTarget ? (
            <ExpandTeamSubscriptionSeatsDialog
              organizationId={seatExpansionTarget.organizationId}
              organizationName={seatExpansionTarget.organizationName}
              onClose={() => setSeatExpansionTarget(null)}
            />
          ) : null}
        </>
      );
    },
  };
});

const LazyIamOrganizationDetailAdmin = lazy(async () => {
  const { createSdkworkIamOrganizationController, SdkworkIamOrganizationDetailWorkspace } = await import('@sdkwork/iam-pc-admin-organization');
  return {
    default: function CloudRouterIamOrganizationDetailAdminContent() {
      const service = useIamAdminService();
      const can = useIamAdminPermission();
      const controller = useMemo(() => createSdkworkIamOrganizationController(service), [service]);
      const navigate = useNavigate();
      const { organizationId } = useParams<{ organizationId: string }>();
      if (!organizationId) {
        return null;
      }
      return (
        <SdkworkIamOrganizationDetailWorkspace
          controller={controller}
          organizationId={organizationId}
          onBack={() => navigate('/admin/iam/organizations')}
          onOpenApplications={(organization) =>
            navigate(`/admin/iam/organizations/${encodeURIComponent(organization.organizationId)}/applications`)}
          onOpenRoles={() => navigate('/admin/iam/roles')}
          onOpenStructure={(organization) =>
            navigate(`/admin/iam/organizations/${encodeURIComponent(organization.organizationId)}/structure`)}
          permissions={{
            initializeResources: can('iam.organizations.update'),
            organizations: {
              read: can('iam.organizations.read'),
              update: can('iam.organizations.update'),
            },
            superAdmin: {
              createUser: can('iam.users.create'),
              read: can('iam.organizations.read'),
              update: can('iam.organizations.update'),
            },
          }}
        />
      );
    },
  };
});

const LazyIamOrganizationStructureAdmin = lazy(async () => {
  const { createSdkworkIamOrganizationController, SdkworkIamOrganizationStructureWorkspace } = await import('@sdkwork/iam-pc-admin-organization');
  return {
    default: function CloudRouterIamOrganizationStructureAdminContent() {
      const service = useIamAdminService();
      const can = useIamAdminPermission();
      const controller = useMemo(() => createSdkworkIamOrganizationController(service), [service]);
      const navigate = useNavigate();
      const { organizationId } = useParams<{ organizationId: string }>();
      if (!organizationId) {
        return null;
      }
      return (
        <SdkworkIamOrganizationStructureWorkspace
          controller={controller}
          onBack={() => navigate('/admin/iam/organizations')}
          organizationId={organizationId}
          permissions={{
            assignments: {
              create: can('iam.assignments.create'),
              // Removing a member from a department rewrites that member's
              // department set, which is a membership change on the server.
              delete: can('iam.memberships.update'),
              read: can('iam.assignments.read'),
              update: can('iam.assignments.update'),
            },
            departments: {
              create: can('iam.departments.create'),
              delete: can('iam.departments.delete'),
              update: can('iam.departments.update'),
            },
            // The member picker reads the organization roster, and its
            // "add a person" action joins a new account to the organization
            // before the department assignment is written.
            memberships: {
              create: can('iam.memberships.create'),
              read: can('iam.memberships.read'),
            },
            users: { create: can('iam.users.create') },
          }}
        />
      );
    },
  };
});

const LazyIamRolesAdmin = lazy(async () => {
  const { createSdkworkIamPermissionController, SdkworkIamRoleAdminWorkspace } = await import('@sdkwork/iam-pc-admin-permission');
  return {
    default: function CloudRouterIamRolesAdminContent() {
      const service = useIamAdminService();
      const permissionScope = useIamAdminPermissionScope();
      const locale = useIamAdminLocale();
      const can = useIamAdminPermission();
      const controller = useMemo(
        () => createSdkworkIamPermissionController({ permissionScope, service }),
        [permissionScope, service],
      );
      return (
        <SdkworkIamRoleAdminWorkspace
          controller={controller}
          locale={locale}
          permissions={{
            roleBindings: {
              create: can('iam.role_bindings.create'),
              delete: can('iam.role_bindings.delete'),
            },
            rolePermissions: {
              create: can('iam.role_permissions.create'),
              delete: can('iam.role_permissions.delete'),
            },
            roles: {
              create: can('iam.roles.create'),
              delete: can('iam.roles.delete'),
              update: can('iam.roles.update'),
            },
          }}
        />
      );
    },
  };
});

const LazyIamPermissionsAdmin = lazy(async () => {
  const { createSdkworkIamPermissionController, SdkworkIamPermissionAdminWorkspace } = await import('@sdkwork/iam-pc-admin-permission');
  return {
    default: function CloudRouterIamPermissionsAdminContent() {
      const service = useIamAdminService();
      const permissionScope = useIamAdminPermissionScope();
      const locale = useIamAdminLocale();
      const can = useIamAdminPermission();
      const controller = useMemo(
        () => createSdkworkIamPermissionController({ permissionScope, service }),
        [permissionScope, service],
      );
      return (
        <SdkworkIamPermissionAdminWorkspace
          controller={controller}
          locale={locale}
          permissions={{
            permissions: {
              create: can('iam.permissions.create'),
              delete: can('iam.permissions.delete'),
              update: can('iam.permissions.update'),
            },
          }}
        />
      );
    },
  };
});

const LazyIamTemplateCatalogAdmin = lazy(async () => {
  const { SdkworkIamTemplateCatalogWorkspace } = await import('@sdkwork/iam-pc-admin-permission');
  return {
    default: function CloudRouterIamTemplateCatalogAdminContent() {
      const service = useIamAdminService();
      const locale = useIamAdminLocale();
      return (
        <SdkworkIamTemplateCatalogWorkspace
          service={service}
          locale={locale}
        />
      );
    },
  };
});

const LazyIamPoliciesAdmin = lazy(async () => {
  const { createSdkworkIamPermissionController, SdkworkIamPolicyAdminWorkspace } = await import('@sdkwork/iam-pc-admin-permission');
  return {
    default: function CloudRouterIamPoliciesAdminContent() {
      const service = useIamAdminService();
      const permissionScope = useIamAdminPermissionScope();
      const locale = useIamAdminLocale();
      const can = useIamAdminPermission();
      const controller = useMemo(
        () => createSdkworkIamPermissionController({ permissionScope, service }),
        [permissionScope, service],
      );
      return (
        <SdkworkIamPolicyAdminWorkspace
          controller={controller}
          locale={locale}
          permissions={{
            policies: {
              create: can('iam.policies.create'),
              delete: can('iam.policies.delete'),
              update: can('iam.policies.update'),
            },
          }}
        />
      );
    },
  };
});

const LazyIamAuthorizationsAdmin = lazy(async () => {
  const { createSdkworkIamPermissionController, SdkworkIamAuthorizationAdminWorkspace } = await import('@sdkwork/iam-pc-admin-permission');
  return {
    default: function CloudRouterIamAuthorizationsAdminContent() {
      const service = useIamAdminService();
      const permissionScope = useIamAdminPermissionScope();
      const locale = useIamAdminLocale();
      const can = useIamAdminPermission();
      const controller = useMemo(
        () => createSdkworkIamPermissionController({ permissionScope, service }),
        [permissionScope, service],
      );
      return (
        <SdkworkIamAuthorizationAdminWorkspace
          controller={controller}
          locale={locale}
          permissions={{
            roleBindings: {
              create: can('iam.role_bindings.create'),
              delete: can('iam.role_bindings.delete'),
            },
          }}
        />
      );
    },
  };
});

const LazyIamOauthAdmin = lazy(async () => {
  const { createSdkworkIamOauthAdminController, SdkworkIamOauthAdminWorkspace } = await import('@sdkwork/iam-pc-admin-oauth');
  return {
    default: function CloudRouterIamOauthAdminContent() {
      const service = useIamAdminService();
      const controller = useMemo(() => createSdkworkIamOauthAdminController(service), [service]);
      return <SdkworkIamOauthAdminWorkspace controller={controller} />;
    },
  };
});

const LazyIamOauthProviderConnectionsAdmin = lazy(async () => {
  const { createSdkworkIamOauthAdminController, SdkworkIamOauthProviderConnectionsPage } = await import('@sdkwork/iam-pc-admin-oauth');
  return {
    default: function CloudRouterIamOauthProviderConnectionsAdminContent() {
      const service = useIamAdminService();
      const controller = useMemo(() => createSdkworkIamOauthAdminController(service), [service]);
      return <SdkworkIamOauthProviderConnectionsPage controller={controller} />;
    },
  };
});

const LazyIamOauthRelyingPartyAdmin = lazy(async () => {
  const { createSdkworkIamOauthAdminController, SdkworkIamOauthRelyingPartyPage } = await import('@sdkwork/iam-pc-admin-oauth');
  return {
    default: function CloudRouterIamOauthRelyingPartyAdminContent() {
      const service = useIamAdminService();
      const controller = useMemo(() => createSdkworkIamOauthAdminController(service), [service]);
      return <SdkworkIamOauthRelyingPartyPage controller={controller} />;
    },
  };
});

const LazyIamOauthMiniProgramsAdmin = lazy(async () => {
  const { createSdkworkIamOauthAdminController, SdkworkIamOauthMiniProgramAccountsPage } = await import('@sdkwork/iam-pc-admin-oauth');
  return {
    default: function CloudRouterIamOauthMiniProgramsAdminContent() {
      const service = useIamAdminService();
      const controller = useMemo(() => createSdkworkIamOauthAdminController(service), [service]);
      const driveUploadImageService = useMemo(
        () => getCloudRouterDriveImageService('admin-oauth-account-logo'),
        [],
      );
      return (
        <SdkworkIamOauthMiniProgramAccountsPage
          controller={controller}
          driveUploadImageService={driveUploadImageService}
          renderPaymentAccounts={(account) => (
            <ChannelPaymentAssociations
              appKind="mini_program"
              displayName={account.displayName}
              providerAppId={account.appId}
              providerCode="wechat"
              resourceAccountId={account.miniProgramId}
            />
          )}
        />
      );
    },
  };
});

const LazyIamOauthOperatorPlatformsAdmin = lazy(async () => {
  const { createSdkworkIamOauthAdminController, SdkworkIamOauthOperatorPlatformsPage } = await import('@sdkwork/iam-pc-admin-oauth');
  return {
    default: function CloudRouterIamOauthOperatorPlatformsAdminContent() {
      const service = useIamAdminService();
      const controller = useMemo(() => createSdkworkIamOauthAdminController(service), [service]);
      return <SdkworkIamOauthOperatorPlatformsPage controller={controller} />;
    },
  };
});

const LazyIamOauthAuthorizedAccountsAdmin = lazy(async () => {
  const { createSdkworkIamOauthAdminController, SdkworkIamOauthAuthorizedAccountsPage } = await import('@sdkwork/iam-pc-admin-oauth');
  return {
    default: function CloudRouterIamOauthAuthorizedAccountsAdminContent() {
      const service = useIamAdminService();
      const controller = useMemo(() => createSdkworkIamOauthAdminController(service), [service]);
      return <SdkworkIamOauthAuthorizedAccountsPage controller={controller} />;
    },
  };
});

const LazyIamOauthChannelReleasesAdmin = lazy(async () => {
  const { CloudRouterIamChannelReleasesPage } = await import('./channelReleases');
  return { default: CloudRouterIamChannelReleasesPage };
});

const LazyIamOauthOfficialAccountsAdmin = lazy(async () => {
  const { createSdkworkIamOauthAdminController, SdkworkIamOauthOfficialAccountsPage } = await import('@sdkwork/iam-pc-admin-oauth');
  return {
    default: function CloudRouterIamOauthOfficialAccountsAdminContent() {
      const service = useIamAdminService();
      const controller = useMemo(() => createSdkworkIamOauthAdminController(service), [service]);
      const driveUploadImageService = useMemo(
        () => getCloudRouterDriveImageService('admin-oauth-account-logo'),
        [],
      );
      // Operator authority: the backend SDK lists every managed agent of the
      // tenant, so the association dialog can bind any of them.
      const agentDirectory = useMemo(createAdminOfficialAccountAgentDirectory, []);
      // The custom menu manager opens as a full-screen modal inside the page;
      // the dedicated route below remains for deep links.
      return (
        <SdkworkIamOauthOfficialAccountsPage
          agentDirectory={agentDirectory}
          controller={controller}
          driveUploadImageService={driveUploadImageService}
          loadDeployedMiniProgramApps={loadDeployedMiniProgramApps}
          renderPaymentAccounts={(account) => (
            <ChannelPaymentAssociations
              appKind="official_account"
              displayName={account.displayName}
              providerAppId={account.appId}
              providerCode="wechat"
              resourceAccountId={account.id}
            />
          )}
        />
      );
    },
  };
});

const LazyIamOauthOfficialAccountCustomMenuAdmin = lazy(async () => {
  const { createSdkworkIamOauthAdminController, SdkworkIamOauthOfficialAccountCustomMenuPage } = await import('@sdkwork/iam-pc-admin-oauth');
  return {
    default: function CloudRouterIamOauthOfficialAccountCustomMenuAdminContent() {
      const service = useIamAdminService();
      const navigate = useNavigate();
      const { resourceAccountId } = useParams<{ resourceAccountId: string }>();
      const controller = useMemo(() => createSdkworkIamOauthAdminController(service), [service]);
      if (!resourceAccountId) {
        return null;
      }
      return (
        <SdkworkIamOauthOfficialAccountCustomMenuPage
          controller={controller}
          loadDeployedMiniProgramApps={loadDeployedMiniProgramApps}
          onClose={() => navigate('/admin/iam/oauth/official-accounts')}
          resourceAccountId={resourceAccountId}
        />
      );
    },
  };
});

const LazyIamOauthScanLoginAdmin = lazy(async () => {
  const { createSdkworkIamOauthAdminController, SdkworkIamOauthScanLoginSettingsPage } = await import('@sdkwork/iam-pc-admin-oauth');
  return {
    default: function CloudRouterIamOauthScanLoginAdminContent() {
      const service = useIamAdminService();
      const controller = useMemo(() => createSdkworkIamOauthAdminController(service), [service]);
      return <SdkworkIamOauthScanLoginSettingsPage controller={controller} />;
    },
  };
});

const LazyIamOauthLoginFollowQrAdmin = lazy(async () => {
  const { createSdkworkIamOauthAdminController, SdkworkIamOauthLoginFollowQrPage } = await import('@sdkwork/iam-pc-admin-oauth');
  return {
    default: function CloudRouterIamOauthLoginFollowQrAdminContent() {
      const service = useIamAdminService();
      const controller = useMemo(() => createSdkworkIamOauthAdminController(service), [service]);
      return <SdkworkIamOauthLoginFollowQrPage controller={controller} />;
    },
  };
});

const LazyIamAccountBindingAdmin = lazy(async () => {
  const { createSdkworkIamAccountBindingController, SdkworkIamAccountBindingSettings } = await import('@sdkwork/iam-pc-admin-account-binding');
  return {
    default: function CloudRouterIamAccountBindingAdminContent() {
      const service = useIamAdminService();
      const controller = useMemo(() => createSdkworkIamAccountBindingController(service), [service]);
      return <SdkworkIamAccountBindingSettings controller={controller} />;
    },
  };
});

const LazyIamAuditAdmin = lazy(async () => {
  const { createSdkworkIamAuditController, SdkworkIamAuditAdminWorkspace } = await import('@sdkwork/iam-pc-admin-audit');
  return {
    default: function CloudRouterIamAuditAdminContent() {
      const service = useIamAdminService();
      const controller = useMemo(() => createSdkworkIamAuditController(service), [service]);
      return <SdkworkIamAuditAdminWorkspace controller={controller} />;
    },
  };
});

export const CloudRouterIamUsersAdmin: ComponentType = createIamAdminRoute(LazyIamUsersAdmin);
export const CloudRouterIamCloudAccountsAdmin: ComponentType = createIamAdminRoute(LazyIamCloudAccountsAdmin);
export const CloudRouterIamTenantsAdmin: ComponentType = createIamAdminRoute(LazyIamTenantsAdmin);
export const CloudRouterIamPersonnelAdmin: ComponentType = createIamAdminRoute(LazyIamPersonnelAdmin);
export const CloudRouterIamOrganizationsAdmin: ComponentType = createIamAdminRoute(LazyIamOrganizationsAdmin);
export const CloudRouterIamOrganizationStructureAdmin: ComponentType = createIamAdminRoute(LazyIamOrganizationStructureAdmin);
export const CloudRouterIamOrganizationDetailAdmin: ComponentType = createIamAdminRoute(LazyIamOrganizationDetailAdmin);
export const CloudRouterIamRolesAdmin: ComponentType = createIamAdminRoute(LazyIamRolesAdmin);
export const CloudRouterIamTemplateCatalogAdmin: ComponentType = createIamAdminRoute(LazyIamTemplateCatalogAdmin);
export const CloudRouterIamPermissionsAdmin: ComponentType = createIamAdminRoute(LazyIamPermissionsAdmin);
export const CloudRouterIamPoliciesAdmin: ComponentType = createIamAdminRoute(LazyIamPoliciesAdmin);
export const CloudRouterIamAuthorizationsAdmin: ComponentType = createIamAdminRoute(LazyIamAuthorizationsAdmin);
export const CloudRouterIamOauthAdmin: ComponentType = createIamAdminRoute(LazyIamOauthAdmin);
export const CloudRouterIamOauthProviderConnectionsAdmin: ComponentType = createIamAdminRoute(LazyIamOauthProviderConnectionsAdmin);
export const CloudRouterIamOauthRelyingPartyAdmin: ComponentType = createIamAdminRoute(LazyIamOauthRelyingPartyAdmin);
export const CloudRouterIamOauthMiniProgramsAdmin: ComponentType = createIamAdminRoute(LazyIamOauthMiniProgramsAdmin);
export const CloudRouterIamOauthOperatorPlatformsAdmin: ComponentType = createIamAdminRoute(LazyIamOauthOperatorPlatformsAdmin);
export const CloudRouterIamOauthAuthorizedAccountsAdmin: ComponentType = createIamAdminRoute(LazyIamOauthAuthorizedAccountsAdmin);
export const CloudRouterIamOauthChannelReleasesAdmin: ComponentType = createIamAdminRoute(LazyIamOauthChannelReleasesAdmin);
export const CloudRouterIamOauthOfficialAccountsAdmin: ComponentType = createIamAdminRoute(LazyIamOauthOfficialAccountsAdmin);
export const CloudRouterIamOauthOfficialAccountCustomMenuAdmin: ComponentType = createIamAdminRoute(LazyIamOauthOfficialAccountCustomMenuAdmin);
export const CloudRouterIamOauthScanLoginAdmin: ComponentType = createIamAdminRoute(LazyIamOauthScanLoginAdmin);
export const CloudRouterIamOauthLoginFollowQrAdmin: ComponentType = createIamAdminRoute(LazyIamOauthLoginFollowQrAdmin);
export const CloudRouterIamAccountBindingAdmin: ComponentType = createIamAdminRoute(LazyIamAccountBindingAdmin);
export const CloudRouterIamAuditAdmin: ComponentType = createIamAdminRoute(LazyIamAuditAdmin);
