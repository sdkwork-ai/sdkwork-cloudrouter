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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusNotice,
  Textarea,
} from "@sdkwork/ui-pc-react";

import type { ApplicationCatalogMessages } from "../i18n";
import type {
  AppStoreRelease,
  AppStoreReleaseService,
  AppStoreRolloutInput,
} from "../types/appstore-releases";

const STRATEGIES = ["full", "staged", "pause"] as const;

export interface AppReleaseRolloutDrawerProps {
  messages: ApplicationCatalogMessages;
  onClose: () => void;
  onSaved: () => void;
  release: AppStoreRelease;
  service: AppStoreReleaseService;
}

/**
 * Control the rollout of one published release.
 *
 * Delivery speed is the only lever an operator owns on published content, so the
 * drawer always shows the current share, keeps the target explicit, and refuses a
 * pause without a reason (the backend records it in the audit ledger).
 */
export function AppReleaseRolloutDrawer({
  messages,
  onClose,
  onSaved,
  release,
  service,
}: AppReleaseRolloutDrawerProps) {
  const copy = messages.appStoreReleases.rollout;
  const [strategy, setStrategy] = useState<AppStoreRolloutInput["rolloutStrategy"]>(
    release.rollout?.rolloutStrategy === "staged" ? "staged" : "full",
  );
  const [percentage, setPercentage] = useState(
    String(release.rollout?.currentPercentage ?? 100),
  );
  const [reasonCode, setReasonCode] = useState("");
  const [reasonDetail, setReasonDetail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    const targetPercentage = Number(percentage);
    if (strategy === "pause" && !reasonCode.trim() && !reasonDetail.trim()) {
      setError(copy.pauseReasonRequired);
      return;
    }
    setError(undefined);
    setSubmitting(true);
    try {
      await service.updateRollout(release.releaseId, {
        rolloutStrategy: strategy,
        targetPercentage: strategy === "pause" ? 0 : targetPercentage,
        ...(reasonCode.trim() ? { reasonCode: reasonCode.trim() } : {}),
        ...(reasonDetail.trim() ? { reasonDetail: reasonDetail.trim() } : {}),
      });
      onSaved();
      onClose();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : copy.pauseReasonRequired);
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
            {release.versionName} · {copy.description}
          </DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="space-y-4">
          <Field>
            <FieldLabel htmlFor="release-rollout-strategy">{copy.strategy}</FieldLabel>
            <Select
              onValueChange={(value) =>
                setStrategy(value as AppStoreRolloutInput["rolloutStrategy"])
              }
              value={strategy}
            >
              <SelectTrigger id="release-rollout-strategy">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STRATEGIES.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option === "full" ? copy.full : option === "staged" ? copy.staged : copy.pause}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="release-rollout-percentage">{copy.targetPercentage}</FieldLabel>
            <Input
              disabled={strategy === "pause"}
              id="release-rollout-percentage"
              max={100}
              min={0}
              onChange={(event) => setPercentage(event.target.value)}
              type="number"
              value={strategy === "pause" ? "0" : percentage}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="release-rollout-reason-code">{copy.reasonCode}</FieldLabel>
            <Input
              id="release-rollout-reason-code"
              onChange={(event) => setReasonCode(event.target.value)}
              placeholder={copy.reasonCodePlaceholder}
              value={reasonCode}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="release-rollout-reason-detail">{copy.reasonDetail}</FieldLabel>
            <Textarea
              id="release-rollout-reason-detail"
              onChange={(event) => setReasonDetail(event.target.value)}
              placeholder={copy.reasonDetailPlaceholder}
              rows={2}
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
          >
            {submitting ? copy.submitting : copy.submit}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
