import { useState } from "react";
import {
  Button,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  Field,
  FieldLabel,
  StatusNotice,
  Textarea,
} from "@sdkwork/ui-pc-react";

import type { ApplicationCatalogMessages } from "../i18n";
import {
  AppStoreListingServiceError,
  isAppStoreListingForbidden,
} from "../services/appstore-listings";
import type {
  AppStoreListing,
  AppStoreListingService,
} from "../types/appstore-listings";

/** Operator-owned lifecycle command offered by the listing status command. */
export type AppListingStatusAction = "DELIST" | "REINSTATE";

export interface AppListingStatusDialogProps {
  action: AppListingStatusAction;
  listing: AppStoreListing;
  messages: ApplicationCatalogMessages;
  onClose: () => void;
  onSaved: () => void;
  service: AppStoreListingService;
}

/**
 * Delist or reinstate one App Store listing.
 *
 * Delisting is the operator-facing soft delete: the backend appends the reason
 * to the operator action ledger and hides the listing from the storefront,
 * while a reinstatement clears the delist marker. The reason is therefore
 * mandatory for a delist (the authority refuses it without one) and optional
 * for a reinstatement.
 */
export function AppListingStatusDialog({
  action,
  listing,
  messages,
  onClose,
  onSaved,
  service,
}: AppListingStatusDialogProps) {
  const copy = messages.listings.lifecycle;
  const delisting = action === "DELIST";
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>();

  const reasonMissing = delisting && reason.trim().length === 0;

  const submit = async () => {
    if (submitting || reasonMissing) {
      return;
    }
    setSubmitting(true);
    setError(undefined);
    try {
      await service.updateStatus(listing.listingId, {
        listingStatus: delisting ? "DELISTED" : "ACTIVE",
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      onSaved();
    } catch (nextError) {
      setError(nextError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      onOpenChange={(open) => {
        if (!open && !submitting) {
          onClose();
        }
      }}
      open
    >
      <DrawerContent size="md">
        <DrawerHeader>
          <DrawerTitle>{delisting ? copy.delistTitle : copy.reinstateTitle}</DrawerTitle>
          <DrawerDescription>
            {listing.displayName} · {delisting ? copy.delistDescription : copy.reinstateDescription}
          </DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="space-y-4">
          <Field>
            <FieldLabel htmlFor="listing-status-reason">{copy.reason}</FieldLabel>
            <Textarea
              id="listing-status-reason"
              onChange={(event) => setReason(event.target.value)}
              placeholder={copy.reasonPlaceholder}
              rows={3}
              value={reason}
            />
            {reasonMissing ? (
              <p className="text-xs text-[var(--sdk-color-text-muted)]">{copy.reasonRequired}</p>
            ) : null}
          </Field>

          {error ? (
            <StatusNotice tone="danger">{statusErrorText(error, messages, copy)}</StatusNotice>
          ) : null}
        </DrawerBody>
        <DrawerFooter>
          <Button disabled={submitting} onClick={onClose} type="button" variant="secondary">
            {copy.cancel}
          </Button>
          <Button disabled={submitting || reasonMissing} onClick={() => void submit()} type="button">
            {submitting
              ? copy.submitting
              : delisting
                ? copy.confirmDelist
                : copy.confirmReinstate}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

function statusErrorText(
  error: unknown,
  messages: ApplicationCatalogMessages,
  copy: ApplicationCatalogMessages["listings"]["lifecycle"],
): string {
  if (isAppStoreListingForbidden(error)) {
    return copy.forbidden;
  }
  if (error instanceof AppStoreListingServiceError) {
    if (error.kind === "conflict") {
      return copy.conflict;
    }
    if (error.kind === "not-found") {
      return copy.notFound;
    }
  }
  return copy.error;
}
