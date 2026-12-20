import { MembershipEntitlementsPage as EntitlementsTab } from './pages/MembershipEntitlementsPage';
import { MembershipMembersPage as MembersTab } from './pages/MembershipMembersPage';
import { MembershipPackageGroupsPage } from './pages/MembershipPackageGroupsPage';
import { MembershipPackagesPage } from './pages/MembershipPackagesPage';
import { MembershipPlansPage } from './pages/MembershipPlansPage';
import { MembershipRechargePackagesPage } from './pages/MembershipRechargePackagesPage';
import { MembershipTeamSeatsPage } from './pages/MembershipTeamSeatsPage';
import { TokenBankRatesPage } from './pages/TokenBankRatesPage';
import { fetchMembershipAdminEntitlements } from './membershipsService';

export type MembershipsAdminSectionId =
  | 'packages'
  | 'vipPackages'
  | 'packageGroups'
  | 'plans'
  | 'members'
  | 'entitlements'
  | 'rechargePackages'
  | 'teamSeats';

type MembershipsAdminProps = {
  sectionId?: string;
};

function resolveMembershipSectionId(sectionId?: string): MembershipsAdminSectionId {
  if (
    sectionId === 'packages'
    || sectionId === 'vipPackages'
    || sectionId === 'packageGroups'
    || sectionId === 'plans'
    || sectionId === 'members'
    || sectionId === 'entitlements'
    || sectionId === 'rechargePackages'
    || sectionId === 'teamSeats'
  ) {
    return sectionId;
  }
  return 'packages';
}

export function MembershipsAdmin({ sectionId }: MembershipsAdminProps = {}) {
  const activeSection = resolveMembershipSectionId(sectionId);

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-hidden">
      {activeSection === 'packages' ? (
        <MembershipPackagesPage />
      ) : activeSection === 'vipPackages' ? (
        /**
         * `vipPackages` is a retired route: it was a second, identical list of
         * `membership_package` rows with no data distinction from `packages`,
         * which is exactly the "two parallel price catalogs" confusion the
         * membership centre had. Old deep links keep working and land on the
         * single price catalog.
         */
        <MembershipPackagesPage />
      ) : activeSection === 'packageGroups' ? (
        <MembershipPackageGroupsPage />
      ) : activeSection === 'plans' ? (
        <MembershipPlansPage />
      ) : activeSection === 'members' ? (
        <MembersTab />
      ) : activeSection === 'entitlements' ? (
        <EntitlementsTab loadEntitlements={fetchMembershipAdminEntitlements} />
      ) : activeSection === 'teamSeats' ? (
        <MembershipTeamSeatsPage />
      ) : (
        <MembershipRechargePackagesPage />
      )}
    </div>
  );
}

export type RechargeAdminSectionId = 'packages' | 'tokenBankRates';

type RechargeAdminProps = {
  sectionId?: string;
};

function resolveRechargeSectionId(sectionId?: string): RechargeAdminSectionId {
  if (sectionId === 'packages' || sectionId === 'tokenBankRates') {
    return sectionId;
  }
  return 'packages';
}

export function RechargeAdmin({ sectionId }: RechargeAdminProps = {}) {
  const activeSection = resolveRechargeSectionId(sectionId);

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-hidden">
      {activeSection === 'packages' ? (
        <MembershipRechargePackagesPage />
      ) : (
        <TokenBankRatesPage />
      )}
    </div>
  );
}

export { OrganizationSeatSubscriptionAction } from './components/OrganizationSeatSubscriptionAction';
export type { OrganizationSeatSubscriptionActionProps } from './components/OrganizationSeatSubscriptionAction';
export { OrganizationSeatExpansionAction } from './components/OrganizationSeatExpansionAction';
export type { OrganizationSeatExpansionActionProps } from './components/OrganizationSeatExpansionAction';
export { GrantTeamSubscriptionDialog } from './components/GrantTeamSubscriptionDialog';
export { ExpandTeamSubscriptionSeatsDialog } from './components/ExpandTeamSubscriptionSeatsDialog';

export default MembershipsAdmin;
