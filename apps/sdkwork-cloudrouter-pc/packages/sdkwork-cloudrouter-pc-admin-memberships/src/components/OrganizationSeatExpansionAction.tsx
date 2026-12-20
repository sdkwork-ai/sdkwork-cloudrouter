import { useTranslation } from 'react-i18next';
import { UsersRound } from 'lucide-react';
import { DropdownMenuItem } from '@sdkwork/ui-pc-react';

export interface OrganizationSeatExpansionActionProps {
  /**
   * Opens the operator seat-expansion dialog. The host owns the dialog state at
   * page level so it survives the row menu closing and unmounting.
   */
  onOpen: () => void;
}

/**
 * Organization-row menu action that requests the seat-expansion dialog.
 *
 * It renders only a dropdown item, so the IAM organization workspace never
 * learns about the membership module. The host decides whether the operator may
 * see it (the `commerce.memberships.manage` grant).
 */
export function OrganizationSeatExpansionAction({
  onOpen,
}: OrganizationSeatExpansionActionProps) {
  const { t } = useTranslation();
  return (
    <DropdownMenuItem onSelect={onOpen}>
      <UsersRound aria-hidden="true" className="h-3.5 w-3.5" />
      {t('admin.commerce.memberships.seatExpansion.action', 'Expand seats')}
    </DropdownMenuItem>
  );
}
