import {
  Activity,
  ArrowRightLeft,
  BadgePercent,
  BarChart3,
  BookOpen,
  Boxes,
  Building2,
  Bot,
  Cable,
  CalendarClock,
  ClipboardList,
  CloudCog,
  Compass,
  CreditCard,
  Crown,
  Database,
  DatabaseZap,
  Download,
  FileText,
  FileClock,
  FolderHeart,
  FolderTree,
  Gauge,
  Globe,
  Globe2,
  GraduationCap,
  HardDrive,
  Home,
  KeyRound,
  Landmark,
  Layers3,
  LayoutDashboard,
  ListTree,
  Megaphone,
  MessagesSquare,
  Network,
  Package,
  PackageCheck,
  Puzzle,
  Plus,
  Radio,
  ReceiptText,
  Recycle,
  RefreshCcw,
  ScrollText,
  Server,
  Send,
  Settings,
  Shapes,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  Table2,
  TicketPercent,
  TrendingUp,
  Undo2,
  UserRound,
  Users,
  UsersRound,
  WalletCards,
  Wrench,
  type LucideIcon,
  ShieldHalf,
} from 'lucide-react';
import { IAM_ADMIN_MENU, IAM_ADMIN_MODULE_DEF } from '@sdkwork/cloudrouter-pc-admin-iam/contribution';
import { RTC_ADMIN_MENU, RTC_ADMIN_MODULE_DEF } from '@sdkwork/cloudrouter-pc-admin-rtc/contribution';
import { TRADE_ADMIN_MENU, TRADE_ADMIN_MODULE_DEF } from '@sdkwork/order-pc-admin-trade/contribution';
import {
  PRODUCT_CENTER_ADMIN_MENU,
  PRODUCT_CENTER_ADMIN_MODULE_DEF,
} from '@sdkwork/cloudrouter-pc-admin-product/contribution';
import {
  MESSAGING_ADMIN_MENU,
  MESSAGING_ADMIN_MODULE_DEF,
} from '@sdkwork/messaging-pc-admin-notify/contribution';
import {
  HARDWARE_ADMIN_MENU,
  HARDWARE_ADMIN_MODULE_DEF,
} from '@sdkwork/cloudrouter-pc-admin-hardware/contribution';
import {
  ENTERPRISE_ADMIN_MENU,
  ENTERPRISE_ADMIN_MODULE_DEF,
} from '@sdkwork/company-pc-admin-enterprise/contribution';

export type AdminModuleId =
  | 'home'
  | 'dataCenter'
  | 'appCenter'
  | 'iam'
  | 'rtc'
  | 'accountCenter'
  | 'membershipCenter'
  | 'communityCenter'
  | 'courseCenter'
  | 'rechargeCenter'
  | 'marketingCenter'
  | 'partnerCenter'
  | 'paymentCenter'
  | 'storageCenter'
  | 'domainCenter'
  | 'productCenter'
  | 'tradeCenter'
  | 'enterpriseCenter'
  | 'notifyCenter'
  | 'documentCenter'
  | 'hardwareCenter'
  | 'serviceRegistry'
  | 'operations';

export interface AdminModuleDef {
  id: AdminModuleId;
  nameKey: string;
  icon: LucideIcon;
  defaultPath: string;
  pathPrefixes: string[];
}

export type AdminMenuItem = {
  path: string;
  labelKey: string;
  icon: LucideIcon;
  iconColor?: string;
  /**
   * Extra route prefixes (internal tabs of a consolidated page) that keep this
   * sidebar entry active while their content is displayed.
   */
  activePathPrefixes?: readonly string[];
};

/**
 * One collapsible sidebar group.
 *
 * `items` are the clickable entries at this group's own level. A group may
 * also carry `groups`, which render one level deeper: the admin sidebar
 * supports three navigation levels (domain group → capability group → page),
 * for example `人工智能基础管理` → `技能管理` → `技能分类管理`.
 */
export type AdminMenuGroup = {
  groupKey: string;
  items: AdminMenuItem[];
  groups?: AdminMenuGroup[];
};

export type AdminModuleMenu = {
  moduleId: AdminModuleId;
  items?: AdminMenuItem[];
  groups: AdminMenuGroup[];
};

function moduleBlock(definition: AdminModuleDef): AdminModuleDef {
  return definition;
}

function groupBlock(
  groupKey: string,
  items: AdminMenuItem[],
  groups?: AdminMenuGroup[],
): AdminMenuGroup {
  return groups && groups.length > 0 ? { groupKey, items, groups } : { groupKey, items };
}

function itemBlock(item: AdminMenuItem): AdminMenuItem {
  return item;
}

export const ADMIN_MODULES: AdminModuleDef[] = [
  moduleBlock({
    id: 'home',
    nameKey: 'admin.header.home',
    icon: Home,
    defaultPath: '/admin/dashboard',
    pathPrefixes: [
      '/admin/dashboard',
      '/admin/upstream',
      '/admin/model',
      '/admin/record',
      '/admin/request-log',
      '/admin/analytics',
      '/admin/pricing',
      '/admin/skill',
      '/admin/mcp',
      '/admin/plugin',
      '/admin/agent',
      '/admin/memory',
      '/admin/collection',
    ],
  }),
  moduleBlock({
    id: 'dataCenter',
    nameKey: 'admin.header.dataCenter',
    icon: Table2,
    defaultPath: '/admin/data/overview',
    pathPrefixes: ['/admin/data'],
  }),
  moduleBlock({
    id: 'appCenter',
    nameKey: 'admin.header.appCenter',
    icon: Boxes,
    defaultPath: '/admin/applications',
    pathPrefixes: ['/admin/applications'],
  }),
  IAM_ADMIN_MODULE_DEF,
  RTC_ADMIN_MODULE_DEF,
  // Account Centre: the ledger of record. It sits right after the identity
  // modules because money is attributed to the subjects IAM owns, and an operator
  // moving from a user to that user's wallet should not cross the whole header.
  moduleBlock({
    id: 'accountCenter',
    nameKey: 'admin.header.accountCenter',
    icon: Landmark,
    defaultPath: '/admin/accounts/overview',
    pathPrefixes: ['/admin/accounts'],
  }),
  PRODUCT_CENTER_ADMIN_MODULE_DEF,
  TRADE_ADMIN_MODULE_DEF,
  ENTERPRISE_ADMIN_MODULE_DEF,
  MESSAGING_ADMIN_MODULE_DEF,
  moduleBlock({
    id: 'membershipCenter',
    nameKey: 'admin.header.membershipCenter',
    icon: Crown,
    defaultPath: '/admin/memberships/plans',
    pathPrefixes: ['/admin/memberships'],
  }),
  moduleBlock({
    id: 'communityCenter',
    nameKey: 'admin.header.communityCenter',
    icon: Compass,
    defaultPath: '/admin/community/overview',
    pathPrefixes: ['/admin/community'],
  }),
  moduleBlock({
    id: 'courseCenter',
    nameKey: 'admin.header.courseCenter',
    icon: GraduationCap,
    defaultPath: '/admin/course/overview',
    pathPrefixes: ['/admin/course'],
  }),
  moduleBlock({
    id: 'rechargeCenter',
    nameKey: 'admin.header.rechargeCenter',
    icon: WalletCards,
    defaultPath: '/admin/recharges/packages',
    pathPrefixes: ['/admin/recharges'],
  }),
  moduleBlock({
    id: 'marketingCenter',
    nameKey: 'admin.header.marketingCenter',
    icon: BadgePercent,
    defaultPath: '/admin/marketing/promotionOffers',
    pathPrefixes: ['/admin/marketing', '/admin/promotions'],
  }),
  moduleBlock({
    id: 'partnerCenter',
    nameKey: 'admin.header.partnerCenter',
    icon: Network,
    defaultPath: '/admin/partner',
    pathPrefixes: ['/admin/partner'],
  }),
  moduleBlock({
    id: 'paymentCenter',
    nameKey: 'admin.header.paymentCenter',
    icon: CreditCard,
    defaultPath: '/admin/payments/providerAccounts',
    pathPrefixes: ['/admin/payments'],
  }),
  moduleBlock({
    id: 'storageCenter',
    nameKey: 'admin.header.storageCenter',
    icon: CloudCog,
    defaultPath: '/admin/storage/providers',
    pathPrefixes: ['/admin/storage'],
  }),
  moduleBlock({
    id: 'domainCenter',
    nameKey: 'admin.header.domainCenter',
    icon: Globe2,
    defaultPath: '/admin/domains',
    pathPrefixes: ['/admin/domains'],
  }),
  moduleBlock({
    id: 'documentCenter',
    nameKey: 'admin.header.documentCenter',
    icon: BookOpen,
    defaultPath: '/admin/documents',
    pathPrefixes: ['/admin/documents'],
  }),
  HARDWARE_ADMIN_MODULE_DEF,
  moduleBlock({
    id: 'operations',
    nameKey: 'admin.header.operations',
    icon: Wrench,
    defaultPath: '/admin/monitor',
    pathPrefixes: [
      '/admin/ratelimit',
      '/admin/monitor',
      '/admin/cache',
      '/admin/service-nodes',
      '/admin/runtime-region',
      '/admin/site',
      '/admin/cors',
    ],
  }),
  moduleBlock({
    id: 'serviceRegistry',
    nameKey: 'admin.header.serviceRegistry',
    icon: Network,
    defaultPath: '/admin/registry',
    pathPrefixes: ['/admin/registry'],
  }),
];

export const ADMIN_MODULE_MENUS: AdminModuleMenu[] = [
  {
    moduleId: 'home',
    items: [
      itemBlock({ path: '/admin/dashboard', labelKey: 'admin.menu.dashboard', icon: LayoutDashboard }),
    ],
    groups: [
      groupBlock('admin.menu.home.modelManagement', [
        itemBlock({ path: '/admin/model', labelKey: 'admin.menu.models', icon: Database }),
        itemBlock({ path: '/admin/model/resources', labelKey: 'admin.menu.modelResources', icon: Boxes, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/model/mappings', labelKey: 'admin.menu.modelMappings', icon: ArrowRightLeft, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/model/frontend', labelKey: 'admin.menu.modelFrontend', icon: SlidersHorizontal, iconColor: 'text-lobster-400' }),
      ]),
      groupBlock('admin.menu.home.upstreamManagement', [
        itemBlock({ path: '/admin/upstream/suppliers', labelKey: 'admin.menu.upstream.suppliers', icon: Building2, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/upstream/accounts', labelKey: 'admin.menu.upstream.accounts', icon: UsersRound, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/upstream/account-groups', labelKey: 'admin.menu.upstream.accountGroups', icon: Layers3, iconColor: 'text-lobster-400' }),
      ]),
      groupBlock('admin.menu.home.dataManagement', [
        itemBlock({ path: '/admin/record', labelKey: 'admin.menu.records', icon: Activity }),
        itemBlock({ path: '/admin/request-log', labelKey: 'admin.menu.requestLog', icon: ScrollText }),
        itemBlock({ path: '/admin/analytics', labelKey: 'admin.menu.analytics', icon: BarChart3 }),
      ]),
      groupBlock('admin.menu.home.pricingManagement', [
        itemBlock({ path: '/admin/pricing/settings', labelKey: 'admin.menu.pricing.settings', icon: BadgePercent, iconColor: 'text-lobster-400' }),
      ]),
      groupBlock('admin.menu.home.aiFoundation', [], [
        groupBlock('admin.menu.home.skillManagement', [
          itemBlock({ path: '/admin/skill/categories', labelKey: 'admin.menu.skills.categories', icon: FolderTree, iconColor: 'text-lobster-400' }),
          // Featured curation has no sidebar destination: the skills
          // management page owns it as a "featured" tab, so a second menu
          // entry would only duplicate that tab.
          itemBlock({ path: '/admin/skill', labelKey: 'admin.menu.skills', icon: Sparkles }),
        ]),
        groupBlock('admin.menu.home.connectorManagement', [
          itemBlock({ path: '/admin/mcp/categories', labelKey: 'admin.menu.connectors.categories', icon: FolderTree, iconColor: 'text-lobster-400' }),
          // Featured curation is the "featured" tab of the MCP management
          // page, not a separate sidebar destination.
          itemBlock({ path: '/admin/mcp', labelKey: 'admin.menu.connectors', icon: Cable }),
        ]),
        groupBlock('admin.menu.home.pluginManagement', [
          itemBlock({ path: '/admin/plugin/categories', labelKey: 'admin.menu.plugins.categories', icon: FolderTree, iconColor: 'text-lobster-400' }),
          // Featured curation is the "featured" tab of the plugin management
          // page, not a separate sidebar destination.
          itemBlock({ path: '/admin/plugin', labelKey: 'admin.menu.plugins', icon: Puzzle }),
        ]),
        groupBlock('admin.menu.home.agentManagement', [
          itemBlock({ path: '/admin/agent/categories', labelKey: 'admin.menu.agents.categories', icon: FolderTree, iconColor: 'text-lobster-400' }),
          // Featured curation is the "featured" tab of the agent management
          // page, not a separate sidebar destination.
          itemBlock({ path: '/admin/agent', labelKey: 'admin.menu.agents', icon: Bot }),
          // Reachability is governed from each agent row's "edit visibility"
          // action, which deep-links to the visibility surface. It has no
          // sidebar destination of its own: a second menu entry would only
          // duplicate that per-row action.
        ]),
        // Collections span the four capability kinds: a mixed collection can
        // hold any of them, and a single-kind collection holds only its own.
        // The group therefore sits after the per-kind groups instead of inside
        // one of them.
        groupBlock('admin.menu.home.collectionManagement', [
          itemBlock({ path: '/admin/collection/categories', labelKey: 'admin.menu.collections.categories', icon: FolderTree, iconColor: 'text-lobster-400' }),
          itemBlock({ path: '/admin/collection', labelKey: 'admin.menu.collections', icon: Layers3 }),
        ]),
      ]),
    ],
  },
  {
    moduleId: 'dataCenter',
    items: [
      itemBlock({ path: '/admin/data/overview', labelKey: 'admin.menu.data.overview', icon: LayoutDashboard }),
    ],
    groups: [
      groupBlock('admin.menu.data.access', [
        itemBlock({ path: '/admin/data/sources', labelKey: 'admin.menu.data.sources', icon: Cable }),
      ]),
      groupBlock('admin.menu.data.assets', [
        itemBlock({ path: '/admin/data/tables', labelKey: 'admin.menu.data.tables', icon: Table2 }),
      ]),
      groupBlock('admin.menu.data.services', [
        itemBlock({ path: '/admin/data/exports', labelKey: 'admin.menu.data.exports', icon: Download }),
      ]),
      groupBlock('admin.menu.data.governance', [
        itemBlock({ path: '/admin/data/audits', labelKey: 'admin.menu.data.audits', icon: ScrollText }),
      ]),
    ],
  },
  {
    moduleId: 'appCenter',
    // App-factory information architecture: one overview, then the app,
    // store-governance, and scaffold groups. The groups keep the menu legible
    // as more capabilities (reviews, publishers, analytics) are added.
    items: [
      itemBlock({ path: '/admin/applications', labelKey: 'admin.menu.appCenter.overview', icon: LayoutDashboard }),
    ],
    groups: [
      groupBlock('admin.menu.appCenter.applicationsGroup', [
        itemBlock({ path: '/admin/applications/deploy', labelKey: 'admin.menu.appCenter.deploy', icon: Layers3 }),
      ]),
      groupBlock('admin.menu.appCenter.storeGroup', [
        itemBlock({ path: '/admin/applications/app-store', labelKey: 'admin.menu.appCenter.appStore', icon: Store }),
        itemBlock({ path: '/admin/applications/categories', labelKey: 'admin.menu.appCenter.categories', icon: FolderTree }),
        itemBlock({ path: '/admin/applications/listings', labelKey: 'admin.menu.appCenter.listings', icon: Globe }),
        itemBlock({ path: '/admin/applications/releases', labelKey: 'admin.menu.appCenter.releases', icon: PackageCheck }),
        itemBlock({ path: '/admin/applications/collections', labelKey: 'admin.menu.appCenter.collections', icon: FolderHeart }),
        itemBlock({ path: '/admin/applications/featured', labelKey: 'admin.menu.appCenter.featured', icon: Sparkles }),
      ]),
      groupBlock('admin.menu.appCenter.governanceGroup', [
        itemBlock({ path: '/admin/applications/publishers', labelKey: 'admin.menu.appCenter.publishers', icon: Building2 }),
        itemBlock({ path: '/admin/applications/moderation', labelKey: 'admin.menu.appCenter.moderation', icon: ShieldCheck }),
        itemBlock({ path: '/admin/applications/appeals', labelKey: 'admin.menu.appCenter.appeals', icon: FileClock }),
      ]),
      groupBlock('admin.menu.appCenter.scaffoldsGroup', [
        itemBlock({ path: '/admin/applications/templates', labelKey: 'admin.menu.appCenter.scaffolds', icon: Shapes }),
        itemBlock({ path: '/admin/applications/scaffold-reviews', labelKey: 'admin.menu.appCenter.scaffoldReviews', icon: ShieldCheck }),
        itemBlock({ path: '/admin/applications/scaffold-categories', labelKey: 'admin.menu.appCenter.scaffoldCategories', icon: FolderTree }),
      ]),
      groupBlock('admin.menu.appCenter.analyticsGroup', [
        itemBlock({ path: '/admin/applications/analytics', labelKey: 'admin.menu.appCenter.analytics', icon: BarChart3 }),
      ]),
      groupBlock('admin.menu.appCenter.downloadsGroup', [
        itemBlock({ path: '/admin/applications/download-grants', labelKey: 'admin.menu.appCenter.downloadGrants', icon: KeyRound }),
        itemBlock({ path: '/admin/applications/downloads', labelKey: 'admin.menu.appCenter.downloads', icon: Download }),
      ]),
    ],
  },
  IAM_ADMIN_MENU,
  RTC_ADMIN_MENU,
  // Account Centre menu. The groups follow the money's path through the ledger:
  // locate a wallet, read what moved, then repair what is stuck or wrong. The
  // funding rules and their diagnostic come last because they are configuration,
  // not daily operations.
  {
    moduleId: 'accountCenter',
    items: [
      itemBlock({ path: '/admin/accounts/overview', labelKey: 'admin.menu.accounts.overview', icon: LayoutDashboard }),
    ],
    groups: [
      groupBlock('admin.menu.accounts.ledgerGroup', [
        itemBlock({ path: '/admin/accounts/directory', labelKey: 'admin.menu.accounts.directory', icon: UsersRound }),
        itemBlock({ path: '/admin/accounts/ledger', labelKey: 'admin.menu.accounts.ledger', icon: ReceiptText, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/accounts/allowances', labelKey: 'admin.menu.accounts.allowances', icon: TicketPercent }),
      ]),
      groupBlock('admin.menu.accounts.operationsGroup', [
        itemBlock({ path: '/admin/accounts/reservations', labelKey: 'admin.menu.accounts.reservations', icon: ShieldAlert, iconColor: 'text-red-500' }),
        itemBlock({ path: '/admin/accounts/adjustments', labelKey: 'admin.menu.accounts.adjustments', icon: Undo2, iconColor: 'text-lobster-400' }),
      ]),
      groupBlock('admin.menu.accounts.policyGroup', [
        itemBlock({ path: '/admin/accounts/policy', labelKey: 'admin.menu.accounts.policy', icon: SlidersHorizontal }),
        itemBlock({ path: '/admin/accounts/simulate', labelKey: 'admin.menu.accounts.simulate', icon: Gauge }),
      ]),
      groupBlock('admin.menu.accounts.healthGroup', [
        itemBlock({ path: '/admin/accounts/operations', labelKey: 'admin.menu.accounts.operations', icon: DatabaseZap }),
      ]),
    ],
  },
  PRODUCT_CENTER_ADMIN_MENU,
  TRADE_ADMIN_MENU,
  ENTERPRISE_ADMIN_MENU,
  MESSAGING_ADMIN_MENU,
  {
    moduleId: 'membershipCenter',
    groups: [
      // Catalog group: the membership catalog has exactly one plan list, one
      // price list, and one billing-period list. The retired `vipPackages`
      // entry was a second, identical price list over the same table and is
      // intentionally absent — old links still resolve to the price catalog.
      groupBlock('admin.menu.memberships.catalog', [
        itemBlock({ path: '/admin/memberships/plans', labelKey: 'admin.menu.memberships.plans', icon: Crown }),
        itemBlock({ path: '/admin/memberships/packages', labelKey: 'admin.menu.memberships.packages', icon: Package }),
        itemBlock({ path: '/admin/memberships/packageGroups', labelKey: 'admin.menu.memberships.packageGroups', icon: Boxes }),
      ]),
      groupBlock('admin.menu.memberships.users', [
        itemBlock({ path: '/admin/memberships/members', labelKey: 'admin.menu.memberships.members', icon: Users }),
        itemBlock({ path: '/admin/memberships/entitlements', labelKey: 'admin.menu.memberships.entitlements', icon: ShieldCheck }),
      ]),
      // Organization licensing: members outnumber purchased seats, so seat
      // assignment is managed explicitly instead of per member record.
      groupBlock('admin.menu.memberships.organization', [
        itemBlock({ path: '/admin/memberships/teamSeats', labelKey: 'admin.menu.memberships.teamSeats', icon: UsersRound }),
      ]),
    ],
  },
  {
    moduleId: 'communityCenter',
    groups: [
      groupBlock('admin.menu.community.content', [
        itemBlock({ path: '/admin/community/overview', labelKey: 'admin.menu.community.overview', icon: LayoutDashboard }),
        itemBlock({ path: '/admin/community/circles', labelKey: 'admin.menu.community.circles', icon: Compass, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/community/entries', labelKey: 'admin.menu.community.entries', icon: FileText, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/community/moderation', labelKey: 'admin.menu.community.moderation', icon: ShieldCheck, iconColor: 'text-lobster-400' }),
      ]),
      groupBlock('admin.menu.community.members', [
        itemBlock({ path: '/admin/community/members', labelKey: 'admin.menu.community.members', icon: Users }),
        itemBlock({ path: '/admin/community/groups', labelKey: 'admin.menu.community.groups', icon: MessagesSquare, iconColor: 'text-lobster-400' }),
      ]),
      groupBlock('admin.menu.community.monetize', [
        itemBlock({ path: '/admin/community/tiers', labelKey: 'admin.menu.community.tiers', icon: Crown, iconColor: 'text-lobster-400' }),
      ]),
    ],
  },
  {
    moduleId: 'courseCenter',
    groups: [
      groupBlock('admin.menu.course.catalog', [
        itemBlock({ path: '/admin/course/overview', labelKey: 'admin.menu.course.overview', icon: LayoutDashboard }),
        itemBlock({ path: '/admin/course/courses', labelKey: 'admin.menu.course.courses', icon: BookOpen, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/course/categories', labelKey: 'admin.menu.course.categories', icon: FolderTree, iconColor: 'text-lobster-400' }),
      ]),
      groupBlock('admin.menu.course.teaching', [
        itemBlock({ path: '/admin/course/instructors', labelKey: 'admin.menu.course.instructors', icon: UserRound }),
        itemBlock({ path: '/admin/course/offerings', labelKey: 'admin.menu.course.offerings', icon: CalendarClock, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/course/content', labelKey: 'admin.menu.course.content', icon: ListTree, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/course/liveSessions', labelKey: 'admin.menu.course.liveSessions', icon: Radio, iconColor: 'text-lobster-400' }),
      ]),
      groupBlock('admin.menu.course.learners', [
        itemBlock({ path: '/admin/course/enrollments', labelKey: 'admin.menu.course.enrollments', icon: ClipboardList }),
        itemBlock({ path: '/admin/course/progress', labelKey: 'admin.menu.course.progress', icon: TrendingUp }),
        itemBlock({ path: '/admin/course/applications', labelKey: 'admin.menu.course.applications', icon: FileText }),
      ]),
      groupBlock('admin.menu.course.governance', [
        itemBlock({ path: '/admin/course/reports', labelKey: 'admin.menu.course.reports', icon: BarChart3 }),
        itemBlock({ path: '/admin/course/auditLogs', labelKey: 'admin.menu.course.auditLogs', icon: ScrollText }),
      ]),
    ],
  },
  {
    moduleId: 'rechargeCenter',
    groups: [
      groupBlock('admin.menu.recharges.business', [
        itemBlock({ path: '/admin/recharges/packages', labelKey: 'admin.menu.recharges.packages', icon: Package }),
        itemBlock({ path: '/admin/recharges/tokenBankRates', labelKey: 'admin.menu.recharges.tokenBankRates', icon: ArrowRightLeft }),
      ]),
    ],
  },
  {
    moduleId: 'partnerCenter',
    groups: [
      groupBlock('admin.menu.partner.manage', [
        itemBlock({ path: '/admin/partner', labelKey: 'admin.partner.menu.home', icon: LayoutDashboard }),
        itemBlock({ path: '/admin/partner/partners', labelKey: 'admin.partner.menu.partners', icon: UsersRound }),
        itemBlock({ path: '/admin/partner/customers', labelKey: 'admin.partner.menu.customers', icon: Users }),
        itemBlock({ path: '/admin/partner/tree', labelKey: 'admin.partner.menu.tree', icon: Network }),
        itemBlock({ path: '/admin/partner/applications', labelKey: 'admin.partner.menu.applications', icon: ClipboardList }),
      ]),
      groupBlock('admin.menu.partner.commission', [
        itemBlock({ path: '/admin/partner/levels', labelKey: 'admin.partner.menu.levels', icon: BadgePercent }),
        itemBlock({ path: '/admin/partner/config', labelKey: 'admin.partner.menu.config', icon: Settings }),
        itemBlock({ path: '/admin/partner/events', labelKey: 'admin.partner.menu.events', icon: Activity }),
        itemBlock({ path: '/admin/partner/ledger', labelKey: 'admin.partner.menu.ledger', icon: ReceiptText }),
      ]),
      groupBlock('admin.menu.partner.finance', [
        itemBlock({ path: '/admin/partner/join-fees', labelKey: 'admin.partner.menu.joinFees', icon: WalletCards }),
        itemBlock({ path: '/admin/partner/withdrawals', labelKey: 'admin.partner.menu.withdrawals', icon: WalletCards }),
        itemBlock({ path: '/admin/partner/stats', labelKey: 'admin.partner.menu.stats', icon: BarChart3 }),
      ]),
      groupBlock('admin.menu.partner.governance', [
        itemBlock({ path: '/admin/partner/audit-logs', labelKey: 'admin.partner.menu.auditLogs', icon: ScrollText }),
      ]),
    ],
  },
  {
    moduleId: 'marketingCenter',
    groups: [
      groupBlock('admin.menu.marketing.design', [
        itemBlock({ path: '/admin/marketing/campaigns', labelKey: 'admin.menu.marketing.campaigns', icon: Megaphone }),
        itemBlock({ path: '/admin/marketing/promotionOffers', labelKey: 'admin.menu.marketing.offers', icon: BadgePercent }),
        itemBlock({ path: '/admin/marketing/promotionCouponStocks', labelKey: 'admin.menu.marketing.couponStocks', icon: Boxes }),
      ]),
      groupBlock('admin.menu.marketing.codes', [
        itemBlock({ path: '/admin/marketing/codeBatches', labelKey: 'admin.menu.marketing.codeBatches', icon: Layers3 }),
        itemBlock({ path: '/admin/marketing/promotionCodes', labelKey: 'admin.menu.marketing.codes', icon: TicketPercent }),
      ]),
      groupBlock('admin.menu.marketing.lifecycle', [
        itemBlock({ path: '/admin/marketing/userCoupons', labelKey: 'admin.menu.marketing.userCoupons', icon: WalletCards }),
        itemBlock({ path: '/admin/marketing/discountApplications', labelKey: 'admin.menu.marketing.discountApplications', icon: ReceiptText }),
        itemBlock({ path: '/admin/marketing/redemptionAttempts', labelKey: 'admin.menu.marketing.redemptionAttempts', icon: ScrollText }),
        itemBlock({ path: '/admin/marketing/distributionTasks', labelKey: 'admin.menu.marketing.distributionTasks', icon: Send }),
      ]),
      groupBlock('admin.menu.marketing.growth', [
        itemBlock({ path: '/admin/marketing/promotionCouponLedger', labelKey: 'admin.menu.marketing.couponLedger', icon: Database }),
        itemBlock({ path: '/admin/marketing/reports', labelKey: 'admin.menu.marketing.reports', icon: BarChart3 }),
        itemBlock({ path: '/admin/marketing/referralStrategies', labelKey: 'admin.menu.marketing.referralStrategies', icon: Megaphone }),
        itemBlock({ path: '/admin/marketing/referrals', labelKey: 'admin.menu.marketing.referrals', icon: Users }),
        itemBlock({ path: '/admin/marketing/referralRelations', labelKey: 'admin.menu.marketing.referralRelations', icon: Network }),
      ]),
    ],
  },
  {
    moduleId: 'paymentCenter',
    groups: [
      groupBlock('admin.menu.payments.settings', [
        itemBlock({ path: '/admin/payments/domainSettings', labelKey: 'admin.menu.payments.domainSettings', icon: Globe2 }),
        itemBlock({ path: '/admin/payments/cashierToken', labelKey: 'admin.menu.payments.cashierToken', icon: KeyRound }),
      ]),
      groupBlock('admin.menu.payments.configuration', [
        itemBlock({ path: '/admin/payments/providers', labelKey: 'admin.menu.payments.providers', icon: CloudCog }),
        itemBlock({ path: '/admin/payments/providerAccounts', labelKey: 'admin.menu.payments.providerAccounts', icon: CreditCard }),
        itemBlock({ path: '/admin/payments/methods', labelKey: 'admin.menu.payments.methods', icon: WalletCards }),
        itemBlock({ path: '/admin/payments/channels', labelKey: 'admin.menu.payments.channels', icon: Network }),
        itemBlock({ path: '/admin/payments/routeRules', labelKey: 'admin.menu.payments.routeRules', icon: ArrowRightLeft }),
      ]),
      groupBlock('admin.menu.payments.monitoring', [
        itemBlock({ path: '/admin/payments/intents', labelKey: 'admin.menu.payments.intents', icon: ReceiptText }),
        itemBlock({ path: '/admin/payments/attempts', labelKey: 'admin.menu.payments.attempts', icon: Activity }),
        itemBlock({ path: '/admin/payments/webhookEvents', labelKey: 'admin.menu.payments.webhookEvents', icon: RefreshCcw }),
        itemBlock({ path: '/admin/payments/reconciliationRuns', labelKey: 'admin.menu.payments.reconciliation', icon: DatabaseZap }),
        itemBlock({ path: '/admin/payments/refunds', labelKey: 'admin.menu.payments.refunds', icon: Undo2 }),
      ]),
    ],
  },
  {
    moduleId: 'storageCenter',
    groups: [
      groupBlock('admin.menu.storage.overview', [
        itemBlock({ path: '/admin/storage/overview', labelKey: 'admin.menu.storage.overview', icon: LayoutDashboard }),
      ]),
      groupBlock('admin.menu.storage.configuration', [
        itemBlock({ path: '/admin/storage/providers', labelKey: 'admin.menu.storage.providers', icon: CloudCog }),
        itemBlock({ path: '/admin/storage/kinds', labelKey: 'admin.menu.storage.kinds', icon: Boxes }),
        itemBlock({ path: '/admin/storage/buckets', labelKey: 'admin.menu.storage.buckets', icon: Database }),
      ]),
      groupBlock('admin.menu.storage.knowledge', [
        itemBlock({ path: '/admin/storage/knowledgeDefaultProvider', labelKey: 'admin.menu.storage.knowledgeDefaultProvider', icon: BookOpen }),
        itemBlock({ path: '/admin/storage/knowledgeProviders', labelKey: 'admin.menu.storage.knowledgeProviders', icon: Bot }),
      ]),
      groupBlock('admin.menu.storage.routing', [
        itemBlock({ path: '/admin/storage/bindings', labelKey: 'admin.menu.storage.bindings', icon: Network }),
        itemBlock({ path: '/admin/storage/defaultBuckets', labelKey: 'admin.menu.storage.defaultBuckets', icon: HardDrive }),
      ]),
      groupBlock('admin.menu.storage.workspace', [
        itemBlock({ path: '/admin/storage/spaces', labelKey: 'admin.menu.storage.spaces', icon: FolderTree }),
        itemBlock({ path: '/admin/storage/files', labelKey: 'admin.menu.storage.files', icon: FileText }),
      ]),
      groupBlock('admin.menu.storage.governance', [
        itemBlock({ path: '/admin/storage/quotas', labelKey: 'admin.menu.storage.quotas', icon: Gauge }),
        itemBlock({ path: '/admin/storage/usage', labelKey: 'admin.menu.storage.usage', icon: BarChart3 }),
        itemBlock({ path: '/admin/storage/reconciliation', labelKey: 'admin.menu.storage.reconciliation', icon: RefreshCcw }),
        itemBlock({ path: '/admin/storage/garbageCollection', labelKey: 'admin.menu.storage.garbageCollection', icon: Recycle }),
      ]),
    ],
  },
  {
    // Domain Center: one control plane over the deployments domain contract,
    // laid out as the industry-standard chain an operator reasons about:
    // root domain -> hostname -> resolution -> TLS, plus the credentials that
    // publish DNS records.
    moduleId: 'domainCenter',
    items: [
      itemBlock({ path: '/admin/domains', labelKey: 'admin.menu.domains.overview', icon: LayoutDashboard }),
    ],
    groups: [
      groupBlock('admin.menu.domains.management', [
        itemBlock({ path: '/admin/domains/zones', labelKey: 'admin.menu.domains.zones', icon: Globe2 }),
        itemBlock({ path: '/admin/domains/hostnames', labelKey: 'admin.menu.domains.hostnames', icon: Server }),
      ]),
      groupBlock('admin.menu.domains.resolution', [
        itemBlock({ path: '/admin/domains/dns', labelKey: 'admin.menu.domains.dns', icon: Network }),
      ]),
      groupBlock('admin.menu.domains.security', [
        itemBlock({ path: '/admin/domains/certificates', labelKey: 'admin.menu.domains.certificates', icon: ShieldCheck }),
        itemBlock({ path: '/admin/domains/accounts', labelKey: 'admin.menu.domains.accounts', icon: KeyRound }),
        // The CA account every certificate is issued under. Its own entry because it is
        // a prerequisite maintained on its own schedule, not an appendix of the
        // certificate list.
        itemBlock({ path: '/admin/domains/acme', labelKey: 'admin.menu.domains.acme', icon: ShieldHalf }),
      ]),
    ],
  },
  {
    moduleId: 'documentCenter',
    groups: [
      groupBlock('admin.menu.documents.management', [
        itemBlock({ path: '/admin/documents', labelKey: 'admin.menu.documents.list', icon: FileText }),
        itemBlock({ path: '/admin/documents/new', labelKey: 'admin.menu.documents.create', icon: Plus }),
      ]),
    ],
  },
  HARDWARE_ADMIN_MENU,
  {
    moduleId: 'operations',
    groups: [
      groupBlock('admin.menu.ops.monitoring', [
        itemBlock({ path: '/admin/monitor', labelKey: 'admin.menu.monitor', icon: Activity }),
      ]),
      groupBlock('admin.menu.ops.security', [
        itemBlock({ path: '/admin/ratelimit', labelKey: 'admin.menu.rateLimit', icon: ShieldAlert, iconColor: 'text-red-500' }),
      ]),
      // Platform browser origin allowlist (`CORS_SPEC.md` §2 layer 3). It owns
      // an independent group so an operator finds it by its own name instead of
      // inside a settings form whose save would also change auth policy.
      groupBlock('admin.menu.ops.cors', [
        itemBlock({ path: '/admin/cors', labelKey: 'admin.menu.corsPolicy', icon: Globe2, iconColor: 'text-lobster-400' }),
      ]),
      groupBlock('admin.menu.ops.infrastructure', [
        itemBlock({ path: '/admin/service-nodes', labelKey: 'admin.menu.serviceNodes', icon: Server, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/cache', labelKey: 'admin.menu.cache', icon: HardDrive, iconColor: 'text-lobster-400' }),
      ]),
      groupBlock('admin.menu.ops.system', [
        itemBlock({ path: '/admin/runtime-region', labelKey: 'admin.menu.runtimeRegion', icon: Globe2, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/site', labelKey: 'admin.menu.siteSettings', icon: Settings, iconColor: 'text-lobster-400' }),
      ]),
    ],
  },
  {
    moduleId: 'serviceRegistry',
    groups: [
      groupBlock('admin.menu.registry.management', [
        itemBlock({ path: '/admin/registry', labelKey: 'admin.menu.serviceRegistry', icon: Network, iconColor: 'text-lobster-400' }),
        itemBlock({ path: '/admin/service-nodes', labelKey: 'admin.menu.serviceNodes', icon: Server, iconColor: 'text-lobster-400' }),
      ]),
    ],
  },
];

export function getActiveModuleFromPath(pathname: string): AdminModuleId {
  for (const mod of ADMIN_MODULES) {
    if (mod.pathPrefixes.some((prefix) => pathname.startsWith(prefix))) {
      return mod.id;
    }
  }
  return 'home';
}

export function getAdminModuleMenu(moduleId: AdminModuleId): AdminModuleMenu {
  return ADMIN_MODULE_MENUS.find((menu) => menu.moduleId === moduleId) ?? ADMIN_MODULE_MENUS[0]!;
}
