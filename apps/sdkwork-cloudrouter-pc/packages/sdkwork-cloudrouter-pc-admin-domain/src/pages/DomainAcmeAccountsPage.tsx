/**
 * Domain Center → ACME accounts.
 *
 * A section of its own rather than a panel above the certificate list. The account is
 * the prerequisite the whole issuance flow depends on, it is maintained on its own
 * schedule, and it belongs to one owner (the platform's default, an organization, or a
 * user) — none of which fits "a banner on another page".
 */

import { useTranslation } from 'react-i18next';

import { DomainAcmeAccountsPanel } from '../components/DomainAcmeAccountsPanel';
import { DomainSectionIntro } from '../components/domainUi';

export function DomainAcmeAccountsPage() {
  const { t } = useTranslation();

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-4 overflow-y-auto p-1">
      <DomainSectionIntro
        title={t('admin.domainCenter.acmeAccounts.title', 'Certificate authority account')}
        description={t(
          'admin.domainCenter.acmeAccounts.pageDescription',
          'Certificates are issued under a CA account. The platform keeps one default account for administration, an organization keeps one shared by its members, and every user keeps their own — registration is what opens certificate orders.',
        )}
      />
      {/*
        The panel owns its own loading, error and empty states, so this page stays a
        layout: a second copy of that logic here would be a second place to keep right.
      */}
      <DomainAcmeAccountsPanel onChanged={() => undefined} />
    </div>
  );
}
