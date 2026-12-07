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
  Input,
  StatusNotice,
  Textarea,
} from "@sdkwork/ui-pc-react";

import type { ApplicationCatalogMessages } from "../i18n";
import type { AppStoreOperatorReason } from "../types/appstore-releases";

export interface AppOperatorReasonDrawerProps {
  messages: ApplicationCatalogMessages;
  copy: {
    title: string;
    description: string;
    reasonCode: string;
    reasonCodePlaceholder: string;
    reasonDetail: string;
    reasonDetailPlaceholder: string;
    submit: string;
    submitting: string;
    success: string;
    cancel: string;
    reasonRequired: string;
  };
  subject: string;
  onClose: () => void;
  onCompleted: (notice: string) => void;
  onConfirm: (reason: AppStoreOperatorReason) => Promise<void>;
}

/**
 * Reason-capturing confirmation shared by every App Store takedown.
 *
 * Retiring a release and revoking a download grant are both recorded in the
 * backend's operator audit ledger, so the drawer refuses an empty reason locally
 * instead of spending a round trip to be rejected.
 */
export function AppOperatorReasonDrawer({
  copy,
  messages,
  onClose,
  onCompleted,
  onConfirm,
  subject,
}: AppOperatorReasonDrawerProps) {
  const [reasonCode, setReasonCode] = useState("");
  const [reasonDetail, setReasonDetail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    if (!reasonCode.trim() && !reasonDetail.trim()) {
      setError(copy.reasonRequired);
      return;
    }
    setError(undefined);
    setSubmitting(true);
    try {
      await onConfirm({
        ...(reasonCode.trim() ? { reasonCode: reasonCode.trim() } : {}),
        ...(reasonDetail.trim() ? { reasonDetail: reasonDetail.trim() } : {}),
      });
      onCompleted(copy.success);
      onClose();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : copy.reasonRequired);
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
          <DrawerTitle>{copy.title}</DrawerTitle>
          <DrawerDescription>
            {subject} · {copy.description}
          </DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="space-y-4">
          <Field>
            <FieldLabel htmlFor="appstore-reason-code">{copy.reasonCode}</FieldLabel>
            <Input
              id="appstore-reason-code"
              onChange={(event) => setReasonCode(event.target.value)}
              placeholder={copy.reasonCodePlaceholder}
              value={reasonCode}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="appstore-reason-detail">{copy.reasonDetail}</FieldLabel>
            <Textarea
              id="appstore-reason-detail"
              onChange={(event) => setReasonDetail(event.target.value)}
              placeholder={copy.reasonDetailPlaceholder}
              rows={3}
              value={reasonDetail}
            />
          </Field>
          {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
        </DrawerBody>
        <DrawerFooter>
          <Button disabled={submitting} onClick={onClose} type="button" variant="ghost">
            {copy.cancel}
          </Button>
          <Button
            disabled={submitting}
            onClick={() => {
              void submit();
            }}
            type="button"
            variant="danger"
          >
            {submitting ? copy.submitting : copy.submit}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
