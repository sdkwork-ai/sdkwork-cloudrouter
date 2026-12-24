import {
  Building2,
  FileAudio,
  Gauge,
  KeyRound,
  LayoutDashboard,
  Plug,
  Radio,
  Route,
  Settings2,
  ShieldCheck,
  TerminalSquare,
  Users,
  Video,
  Wand2,
  Webhook,
  type LucideIcon,
} from 'lucide-react';
import {
  RTC_ADMIN_DEFAULT_SEGMENT,
  RTC_ADMIN_NAVIGATION,
  buildRtcAdminNavigationPath,
  type RtcAdminNavigationIconKey,
} from '@sdkwork/rtc-pc-admin-core/navigation';

/**
 * Cloud Router RTC admin contribution metadata — 实时音视频中心.
 *
 * Per BACKEND_UI_SPEC, route records, menu records, and permission constants
 * for a backend-admin domain package stay in the owning package; the host
 * shell only composes them. The navigation model itself is owned by
 * `@sdkwork/rtc-pc-admin-core/navigation` so the standalone RTC PC/H5 admin
 * shells and the Cloud Router admin render the same groups, ordering, labels,
 * and route prefixes. All RTC admin page orchestration lives in
 * `@sdkwork/rtc-pc-admin-core` (RtcAdminCenterWorkspace); this package only
 * wires it into the Cloud Router admin surface with an injected service.
 */

const RTC_ADMIN_PATH_PREFIX = '/admin/rtc';

export const RTC_ADMIN_DEFAULT_PATH = buildRtcAdminNavigationPath(
  RTC_ADMIN_DEFAULT_SEGMENT,
  RTC_ADMIN_PATH_PREFIX,
);

const RTC_ADMIN_NAVIGATION_ICONS: Readonly<Record<RtcAdminNavigationIconKey, LucideIcon>> = {
  dashboard: LayoutDashboard,
  rooms: Users,
  sessions: Radio,
  artifacts: FileAudio,
  quality: Gauge,
  providers: ShieldCheck,
  accounts: Building2,
  applications: Plug,
  credentials: KeyRound,
  profiles: Settings2,
  routes: Route,
  wizard: Wand2,
  webhooks: Webhook,
  queryJobs: TerminalSquare,
};

export interface CloudRouterRtcAdminModuleDef {
  id: 'rtc';
  nameKey: string;
  icon: LucideIcon;
  defaultPath: string;
  pathPrefixes: string[];
}

export const RTC_ADMIN_MODULE_DEF: CloudRouterRtcAdminModuleDef = {
  id: 'rtc',
  nameKey: 'admin.header.rtcCenter',
  icon: Video,
  defaultPath: RTC_ADMIN_DEFAULT_PATH,
  pathPrefixes: [RTC_ADMIN_PATH_PREFIX],
};

export interface CloudRouterRtcAdminMenuItem {
  path: string;
  labelKey: string;
  icon: LucideIcon;
  iconColor?: string;
  /**
   * Additional path prefixes that keep this sidebar entry active while the
   * user is on one of its internal tabs (for example provider accounts under
   * the consolidated provider management entry).
   */
  activePathPrefixes?: string[];
}

export interface CloudRouterRtcAdminMenuGroup {
  groupKey: string;
  items: CloudRouterRtcAdminMenuItem[];
}

export interface CloudRouterRtcAdminMenu {
  moduleId: 'rtc';
  groups: CloudRouterRtcAdminMenuGroup[];
}

export const RTC_ADMIN_MENU: CloudRouterRtcAdminMenu = {
  moduleId: 'rtc',
  groups: RTC_ADMIN_NAVIGATION.map((group) => ({
    groupKey: group.groupKey,
    items: group.items.map((item) => {
      const childPrefixes = (item.childSegments ?? []).map((segment) =>
        buildRtcAdminNavigationPath(segment, RTC_ADMIN_PATH_PREFIX),
      );
      return {
        path: buildRtcAdminNavigationPath(item.segment, RTC_ADMIN_PATH_PREFIX),
        labelKey: item.labelKey,
        icon: RTC_ADMIN_NAVIGATION_ICONS[item.iconKey],
        ...(childPrefixes.length > 0 ? { activePathPrefixes: childPrefixes } : {}),
      };
    }),
  })),
};

export interface CloudRouterRtcAdminRouteRecord {
  path: string;
  requiredPermission: string;
  redirectTo?: string;
}

const RTC_ADMIN_ROUTE_DETAIL_PARAMS: Readonly<Record<string, string>> = {
  rooms: 'roomId',
  'media-sessions': 'mediaSessionId',
  'media-artifacts': 'mediaArtifactId',
};

export const RTC_ADMIN_ROUTE_RECORDS: readonly CloudRouterRtcAdminRouteRecord[] = [
  { path: 'rtc', requiredPermission: 'cloudrouter.admin.access', redirectTo: RTC_ADMIN_DEFAULT_PATH },
  ...RTC_ADMIN_NAVIGATION.flatMap((group) => group.items).flatMap((item) => {
    const segments = [item.segment, ...(item.childSegments ?? [])];
    return segments.flatMap((segment) => {
      const basePath = `rtc/${segment}`;
      const detailParam = RTC_ADMIN_ROUTE_DETAIL_PARAMS[segment];
      return [
        { path: basePath, requiredPermission: 'cloudrouter.admin.access' },
        ...(detailParam
          ? [{ path: `${basePath}/:${detailParam}`, requiredPermission: 'cloudrouter.admin.access' }]
          : []),
      ];
    });
  }),
];

export interface CloudRouterRtcAdminPermissionHint {
  pathPrefix: string;
  requiredPermission: string;
}

export const RTC_ADMIN_PERMISSION_HINTS: readonly CloudRouterRtcAdminPermissionHint[] = [
  { pathPrefix: '/admin/rtc', requiredPermission: 'cloudrouter.admin.access' },
];
