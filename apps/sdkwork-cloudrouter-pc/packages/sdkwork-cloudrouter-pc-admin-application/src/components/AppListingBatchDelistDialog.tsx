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
import { templateMessage } from "../services/message-template";
import {
  AppStoreListingServiceError,
  isAppStoreListingForbidden,
} from "../services/appstore-listings";
import type {
  AppStoreListing,
  AppStoreListingService,
} from "../types/appstore-listings";

/** Outcome of one batch delist run, split so a partial failure stays visible. */
export interface AppListingBatchDelistResult {
  failed: number;
  succeeded: number;
}

export interface AppListingBatchDelistDialogProps {
  /** The listings the command acts on; already filtered to delistable rows. */
  listings: readonly AppStoreListing[];
  messages: ApplicationCatalogMessages;
  onClose: () => void;
  onCompleted: (result: AppListingBatchDelistResult) => void;
  service: AppStoreListingService;
}

/**
 * Delist several App Store listings in one operator command.
 *
 * The status endpoint is per listing, so a batch is a sequence of the same
 * idempotent command: one reason is captured once, then applied to every
 * selected listing in order. A failure does not abort the run — the operator
 * gets the exact split so a retry can target what is left — and the row count
 * is bounded by the page the operator selected on.
 */
export function AppListingBatchDelistDialog({
  listings,
  messages,
  onClose,
  onCompleted,
  service,
}: AppListingBatchDelistDialogProps) {
  const copy = messages.listings.batchDelist;
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [error, setError] = useState<unknown>();

  const reasonMissing = reason.trim().length === 0;
  const total = listings.length;
  const subject = templateMessage(copy.subjectTemplate, {
    count: String(total),
    names: listingNames(listings),
  });

  const submit = async () => {
    if (submitting || reasonMissing || total === 0) {
      return;
    }
    setSubmitting(true);
    setError(undefined);
    setCompleted(0);
    let succeeded = 0;
    let failed = 0;
    for (const listing of listings) {
      try {
        await service.updateStatus(listing.listingId, {
          listingStatus: "DELISTED",
          reason: reason.trim(),
        });
        succeeded += 1;
      } catch (nextError) {
        failed += 1;
        setError(nextError);
      }
      setCompleted(succeeded + failed);
    }
    setSubmitting(false);
    onCompleted({ failed, succeeded });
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
          <DrawerTitle>{copy.title}</DrawerTitle>
          <DrawerDescription>{subject}</DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="space-y-4">
          <p className="text-sm leading-5 text-[var(--sdk-color-text-secondary)]">
            {copy.description}
          </p>
          <Field>
            <FieldLabel htmlFor="listing-batch-delist-reason">{copy.reason}</FieldLabel>
            <Textarea
              id="listing-batch-delist-reason"
              onChange={(event) => setReason(event.target.value)}
              placeholder={copy.reasonPlaceholder}
              rows={3}
              value={reason}
            />
            {reasonMissing ? (
              <p className="text-xs text-[var(--sdk-color-text-muted)]">{copy.reasonRequired}</p>
            ) : null}
          </Field>

          {submitting ? (
            <p className="text-sm text-[var(--sdk-color-text-muted)]" role="status">
              {templateMessage(copy.progressTemplate, {
                done: String(completed),
                total: String(total),
              })}
            </p>
          ) : null}

          {error && !submitting ? (
            <StatusNotice tone="danger">{batchErrorText(error, messages)}</StatusNotice>
          ) : null}
        </DrawerBody>
        <DrawerFooter>
          <Button disabled={submitting} onClick={onClose} type="button" variant="secondary">
            {copy.cancel}
          </Button>
          <Button
            disabled={submitting || reasonMissing || total === 0}
            onClick={() => void submit()}
            type="button"
            variant="danger"
          >
            {submitting
              ? copy.submitting
              : templateMessage(copy.confirm, { count: String(total) })}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

/** The first few names, so a long selection still names what it will act on. */
function listingNames(listings: readonly AppStoreListing[]): string {
  const names = listings.slice(0, 3).map((listing) => listing.displayName);
  return names.length < listings.length ? `${names.join(", ")}…` : names.join(", ");
}

function batchErrorText(
  error: unknown,
  messages: ApplicationCatalogMessages,
): string {
  const copy = messages.listings.batchDelist;
  const lifecycle = messages.listings.lifecycle;
  if (isAppStoreListingForbidden(error)) {
    return lifecycle.forbidden;
  }
  if (error instanceof AppStoreListingServiceError) {
    if (error.kind === "conflict") {
      return lifecycle.conflict;
    }
    if (error.kind === "not-found") {
      return lifecycle.notFound;
    }
  }
  return copy.failure;
}
