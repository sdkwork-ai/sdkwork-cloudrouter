import { useTranslation } from 'react-i18next';
import { TicketCheck } from 'lucide-react';
import { DropdownMenuItem } from '@sdkwork/ui-pc-react';

export interface OrganizationSeatSubscriptionActionProps {
  /**
   * Opens the operator seat-subscription dialog. The host owns the dialog
   * state at page level so it survives the row menu closing and unmounting.
   */
  onOpen: () => void;
}

/**
 * Organization-row menu action that requests the seat subscription dialog.
 *
 * It renders only a dropdown item, so the IAM organization workspace never
 * learns about the membership module. The host decides whether the operator may
 * see it (the `commerce.memberships.manage` grant).
 */
export function OrganizationSeatSubscriptionAction({
  onOpen,
}: OrganizationSeatSubscriptionActionProps) {
  const { t } = useTranslation();
  return (
    <DropdownMenuItem onSelect={onOpen}>
      <TicketCheck aria-hidden="true" className="h-3.5 w-3.5" />
      {t('admin.commerce.memberships.seatGrant.action', 'Open / renew seat subscription')}
    </DropdownMenuItem>
  );
}
