import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PortalAccessDeniedPanel } from '@sdkwork/cloudroutes-pc-commons/components/PortalAccessState';
import {
  readPortalPermissionScope,
  subscribePortalSessionChange,
  useSiteBranding,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  isAdminModuleEnabled,
  resolveAdminModuleSettings,
} from '@sdkwork/cloudroutes-pc-commons/admin-modules';

import { getActiveModuleFromPath } from './adminModuleRegistry.ts';
import { isAdminRouteAllowed } from './admin-menu-permissions.ts';

export function AdminRoutePermissionGuard({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { t } = useTranslation();
  const [permissionScope, setPermissionScope] = useState(() => readPortalPermissionScope());
  const siteBranding = useSiteBranding();
  const adminModuleSettings = useMemo(
    () => resolveAdminModuleSettings(siteBranding.adminModules),
    [siteBranding.adminModules],
  );

  useEffect(() => {
    const syncPermissionScope = () => {
      const nextScope = readPortalPermissionScope();
      setPermissionScope((currentScope) => (
        currentScope.length === nextScope.length
        && currentScope.every((code, index) => code === nextScope[index])
          ? currentScope
          : nextScope
      ));
    };
    syncPermissionScope();
    return subscribePortalSessionChange(syncPermissionScope);
  }, []);

  if (!isAdminModuleEnabled(adminModuleSettings, getActiveModuleFromPath(location.pathname))) {
    return (
      <PortalAccessDeniedPanel
        description={t('admin.moduleUnavailable.description')}
        layout="inline"
        title={t('admin.moduleUnavailable.title')}
      />
    );
  }

  if (!isAdminRouteAllowed(location.pathname, permissionScope)) {
    return (
      <PortalAccessDeniedPanel
        description={t('shared.auth.adminAccess.forbiddenDescription')}
        layout="inline"
        title={t('shared.auth.adminAccess.forbiddenTitle')}
      />
    );
  }

  return <div className="min-h-0 flex-1 flex flex-col overflow-hidden">{children}</div>;
}
