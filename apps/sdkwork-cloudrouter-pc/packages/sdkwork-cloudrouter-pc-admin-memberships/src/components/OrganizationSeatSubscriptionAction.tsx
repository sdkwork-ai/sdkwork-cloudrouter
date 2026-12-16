import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { TicketCheck } from 'lucide-react';
import { DropdownMenuItem } from '@sdkwork/ui-pc-react';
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
 * It renders a dropdown item so the IAM organization workspace can inject it
 * into its overflow menu without knowing the membership module's dialog.
 * The host decides whether the operator may see it (the
 * `commerce.memberships.manage` grant); the component never guesses.
 */
export function OrganizationSeatSubscriptionAction({
  organizationId,
  organizationName,
}: OrganizationSeatSubscriptionActionProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const needsMenuFocus = useRef(false);
  const dialogId = useId();
  const handoffTimeout = useRef<number>();

  useEffect(() => {
    if (!isOpen) return;
    const handoff = window.setTimeout(() => {
      const content = document.getElementById(dialogId);
      const firstField = content?.querySelector<HTMLElement>('select, input, button');
      if (needsMenuFocus.current && (firstField ?? content)?.focus()) {
        needsMenuFocus.current = false;
      }
    });
    handoffTimeout.current = handoff;
    return () => window.clearTimeout(handoff);
  }, [dialogId, isOpen]);

  useEffect(() => () => {
    window.clearTimeout(handoffTimeout.current);
  }, []);

  return (
    <>
      <DropdownMenuItem
        onSelect={(event) => {
          // Radix restores focus to the menu trigger as it closes. Defer the
          // modal's focus handoff so it does not steal focus back from the dialog.
          event.preventDefault();
          // A modal menu focuses the first item on mount, including on Escape.
          // Only transfer focus after that opening cycle has completed.
          setIsOpen(true);
        }}
      >
        <TicketCheck aria-hidden="true" className="h-3.5 w-3.5" />
        {t('admin.commerce.memberships.seatGrant.action', 'Open seat subscription')}
      </DropdownMenuItem>
      {isOpen
        ? createPortal(
          <GrantTeamSubscriptionDialog
            dialogId={dialogId}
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
