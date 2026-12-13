import { useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { TicketCheck } from 'lucide-react';
import { GrantTeamSubscriptionDialog } from './GrantTeamSubscriptionDialog';

export interface OrganizationSeatSubscriptionActionProps {
  /** IAM organization id the operator is licensing. */
  organizationId: string;
  /** Display name shown in the dialog header and success message. */
  organizationName: string;
}

/**
 * Organization-row action that opens the seat subscription provisioning
 * dialog.
 *
 * It renders as a plain action button so the IAM organization workspace can
 * inject it next to its own row actions without knowing the membership
 * module's dialog. The host decides whether the operator may see it (the
 * `commerce.memberships.manage` grant); the component never guesses.
 */
export function OrganizationSeatSubscriptionAction({
  organizationId,
  organizationName,
}: OrganizationSeatSubscriptionActionProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  const open = (event: MouseEvent<HTMLButtonElement>) => {
    // The organization table treats a row click as "open structure"; the
    // action must not also navigate.
    event.stopPropagation();
    setIsOpen(true);
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={open}
        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
      >
        <TicketCheck className="h-3.5 w-3.5" />
        {t('admin.commerce.memberships.seatGrant.action', 'Open seat subscription')}
      </button>
      {isOpen
        ? createPortal(
          <GrantTeamSubscriptionDialog
            organizationId={organizationId}
            organizationName={organizationName}
            onClose={() => setIsOpen(false)}
          />,
          document.body,
        )
        : null}
    </>
  );
}
