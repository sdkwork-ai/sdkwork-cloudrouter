import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  readPortalPermissionScope,
  revokeAppSession,
  subscribePortalSessionChange,
  useSiteBranding,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  getFirstAvailableAdminModuleId,
  resolveAdminModuleSettings,
} from '@sdkwork/cloudroutes-pc-commons/admin-modules';
import { AdminHeader } from './AdminHeader.tsx';
import {
  getFilteredAdminModuleMenu,
  isAdminRouteAllowed,
  listVisibleAdminModuleIds,
  resolveFirstAllowedAdminRoute,
} from './admin-menu-permissions.ts';
import { AdminRoutePermissionGuard } from './AdminRoutePermissionGuard.tsx';
import { hasActiveSidebarGroupItem, isSidebarItemActive } from './adminSidebarActive.ts';
import {
  ADMIN_MODULES,
  getActiveModuleFromPath,
  type AdminMenuGroup,
  type AdminMenuItem,
  type AdminModuleId,
  type AdminModuleMenu,
} from './adminModuleRegistry.ts';

const ADMIN_SIDEBAR_GROUPS_DEFAULT_OPEN = true;

function sidebarItemClassName(): string {
  return 'sdkwork-portal-sidebar-item';
}

function SidebarGroup({
  group,
  menu,
  defaultOpen,
  onNavigate,
  depth = 0,
}: {
  group: AdminMenuGroup;
  menu: AdminModuleMenu;
  defaultOpen: boolean;
  onNavigate?: () => void;
  depth?: number;
}) {
  const { t } = useTranslation();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const groupItemsId = useId();
  const hasActiveChild = hasActiveSidebarGroupItem(location.pathname, group, menu);
  const isNested = depth > 0;

  return (
    <div className={isNested ? 'mt-0.5' : 'mb-1'}>
      <button
        aria-controls={groupItemsId}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        data-active={hasActiveChild ? 'true' : 'false'}
        data-depth={depth}
        className={`sdkwork-portal-sidebar-group-label${isNested ? ' sdkwork-portal-sidebar-group-label--nested' : ''}`}
        type="button"
      >
        <span>{t(group.groupKey)}</span>
        {isOpen ? (
          <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
        ) : (
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
        )}
      </button>
      {isOpen ? (
        <div id={groupItemsId} className="flex flex-col gap-0.5">
          {group.items.map((item) => (
            <SidebarItem
              key={item.path}
              item={item}
              menu={menu}
              onNavigate={onNavigate}
              nested={isNested}
            />
          ))}
          {(group.groups ?? []).length > 0 ? (
            <div className="sdkwork-portal-sidebar-nested">
              {(group.groups ?? []).map((nestedGroup) => (
                <SidebarGroup
                  key={nestedGroup.groupKey}
                  group={nestedGroup}
                  menu={menu}
                  defaultOpen={defaultOpen}
                  onNavigate={onNavigate}
                  depth={depth + 1}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SidebarItem({
  item,
  menu,
  onNavigate,
  nested = false,
}: {
  item: AdminMenuItem;
  menu: AdminModuleMenu;
  onNavigate?: () => void;
  nested?: boolean;
}) {
  const { t } = useTranslation();
  const location = useLocation();
  const isActive = isSidebarItemActive(location.pathname, item, menu);

  return (
    <Link
      key={item.path}
      to={item.path}
      data-active={isActive ? 'true' : 'false'}
      aria-current={isActive ? 'page' : undefined}
      className={`${sidebarItemClassName()}${nested ? ' sdkwork-portal-sidebar-item--nested' : ''}`}
      onClick={onNavigate}
    >
      <item.icon aria-hidden="true" className={`sdkwork-portal-sidebar-item__icon h-4 w-4 ${item.iconColor ?? ''}`} />
      {t(item.labelKey)}
    </Link>
  );
}

function AdminSidebarPanel({
  currentModuleMenu,
  isLoggingOut,
  onLogout,
  onNavigate,
}: {
  currentModuleMenu: AdminModuleMenu;
  isLoggingOut: boolean;
  onLogout: () => Promise<void>;
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-white dark:bg-[#17191f]">
      <nav
        aria-label={t('navbar.menu.label', 'Navigation menu')}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-3"
      >
        {currentModuleMenu.items?.map((item) => (
          <SidebarItem
            key={item.path}
            item={item}
            menu={currentModuleMenu}
            onNavigate={onNavigate}
          />
        ))}
        {currentModuleMenu.groups.map((group) => (
          <SidebarGroup
            key={group.groupKey}
            group={group}
            menu={currentModuleMenu}
            defaultOpen={ADMIN_SIDEBAR_GROUPS_DEFAULT_OPEN}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
      <div className="shrink-0 border-t border-slate-200 p-3 dark:border-white/10">
        <button
          aria-busy={isLoggingOut}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-wait disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-500/10"
          disabled={isLoggingOut}
          onClick={() => void onLogout()}
          type="button"
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
          {t('admin.menu.logout')}
        </button>
      </div>
    </div>
  );
}

export function AdminLayout({ isDark, toggleTheme }: { isDark: boolean; toggleTheme: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [permissionScope, setPermissionScope] = useState(() => readPortalPermissionScope());
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  const activeModule = useMemo<AdminModuleId>(
    () => getActiveModuleFromPath(location.pathname),
    [location.pathname],
  );

  const currentModuleMenu = useMemo(
    () => getFilteredAdminModuleMenu(activeModule, permissionScope),
    [activeModule, permissionScope],
  );

  const allowedModules = useMemo(() => {
    const permissionVisibleIds = new Set(listVisibleAdminModuleIds(permissionScope));
    const order = new Map(adminModuleSettings.modules.map((entry, index) => [entry.id, index]));
    return ADMIN_MODULES
      .filter((module) => adminModuleSettings.modules.some(
        (entry) => entry.id === module.id && entry.enabled && entry.visible,
      ))
      .filter((module) => permissionVisibleIds.has(module.id))
      .sort((left, right) => (order.get(left.id) ?? 0) - (order.get(right.id) ?? 0));
  }, [adminModuleSettings, permissionScope]);

  /**
   * A disabled module has no navigation entry by design. If a bookmark or a stale header link
   * still points at one, move to the first module the operator can actually use instead of
   * rendering a sidebar for a module that no longer exists.
   */
  useEffect(() => {
    const isActiveModuleEnabled = adminModuleSettings.modules.some(
      (entry) => entry.id === activeModule && entry.enabled,
    );
    if (!isActiveModuleEnabled) {
      const fallbackId = allowedModules[0]?.id ?? getFirstAvailableAdminModuleId(adminModuleSettings);
      const fallback = ADMIN_MODULES.find((module) => module.id === fallbackId);
      if (fallback && fallback.defaultPath !== location.pathname) {
        navigate(fallback.defaultPath, { replace: true });
      }
      return;
    }
    // `/admin` and the default landing page must not bounce an operator who is
    // allowed into the shell but cannot open the dashboard (for example a
    // `cloudrouter.system.read` operations account) into an access-denied dead
    // end right after login.
    if (
      (location.pathname === '/admin' || location.pathname === '/admin/dashboard')
      && !isAdminRouteAllowed(location.pathname, permissionScope)
    ) {
      const fallbackPath = resolveFirstAllowedAdminRoute(permissionScope);
      if (fallbackPath && fallbackPath !== location.pathname) {
        navigate(fallbackPath, { replace: true });
      }
    }
  }, [
    activeModule,
    adminModuleSettings,
    allowedModules,
    location.pathname,
    navigate,
    permissionScope,
  ]);

  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);
  const toggleMobileMenu = useCallback(() => setMobileMenuOpen((open) => !open), []);

  useEffect(() => {
    closeMobileMenu();
  }, [closeMobileMenu, location.pathname]);

  useEffect(() => {
    const desktopMediaQuery = window.matchMedia('(min-width: 768px)');
    const closeAtDesktopBreakpoint = (event: MediaQueryListEvent) => {
      if (event.matches) {
        closeMobileMenu();
      }
    };

    if (desktopMediaQuery.matches) {
      closeMobileMenu();
    }
    desktopMediaQuery.addEventListener('change', closeAtDesktopBreakpoint);
    return () => desktopMediaQuery.removeEventListener('change', closeAtDesktopBreakpoint);
  }, [closeMobileMenu]);

  const handleLogout = useCallback(async () => {
    closeMobileMenu();
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    try {
      await revokeAppSession();
    } finally {
      navigate('/', { replace: true });
    }
  }, [closeMobileMenu, isLoggingOut, navigate]);

  return (
    <div className="sdkwork-admin-shell flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-slate-50 font-sans text-slate-900 dark:bg-[#0f1115] dark:text-white">
      <AdminHeader
        isDark={isDark}
        toggleTheme={toggleTheme}
        activeModule={activeModule}
        allowedModules={allowedModules}
        mobileMenuOpen={mobileMenuOpen}
        mobileNavigation={(
          <AdminSidebarPanel
            currentModuleMenu={currentModuleMenu}
            isLoggingOut={isLoggingOut}
            onLogout={handleLogout}
            onNavigate={closeMobileMenu}
          />
        )}
        onMobileMenuClose={closeMobileMenu}
        onMobileMenuToggle={toggleMobileMenu}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden pt-16">
        <aside
          className="hidden min-h-0 w-64 shrink-0 overflow-hidden border-r border-slate-200 md:flex dark:border-white/10"
          data-admin-desktop-sidebar
        >
          <AdminSidebarPanel
            currentModuleMenu={currentModuleMenu}
            isLoggingOut={isLoggingOut}
            onLogout={handleLogout}
          />
        </aside>

        <div className="relative flex min-h-0 w-full max-w-none min-w-0 flex-1 flex-col overflow-hidden bg-slate-50 dark:bg-[#0f1115]">
          <div
            className="flex min-h-0 w-full max-w-none flex-1 flex-col overflow-hidden p-3 sm:p-4 xl:p-5"
            data-admin-content-viewport
          >
            <AdminRoutePermissionGuard>
              <Outlet />
            </AdminRoutePermissionGuard>
          </div>
        </div>
      </div>
    </div>
  );
}
