import { useEffect, useState } from "react";
import {
  Button,
  DataTable,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  StatusNotice,
  type DataTableColumn,
} from "@sdkwork/ui-pc-react";

import type { ApplicationCatalogMessages } from "../i18n";
import { formatBytes, formatDateTime } from "../services/format";
import { appCenterTableSlots } from "./AppCenterListShell";
import type {
  AppStoreDownloadTicket,
  AppStoreRelease,
  AppStoreReleaseArtifact,
  AppStoreReleaseService,
} from "../types/appstore-releases";

export interface AppReleaseArtifactsDrawerProps {
  messages: ApplicationCatalogMessages;
  onClose: () => void;
  release: AppStoreRelease;
  service: AppStoreReleaseService;
}

type LoadState =
  | { status: "loading"; items: readonly AppStoreReleaseArtifact[] }
  | { status: "ready"; items: readonly AppStoreReleaseArtifact[] }
  | { status: "error"; items: readonly AppStoreReleaseArtifact[]; error: unknown };

/**
 * Installer inventory of one release plus the operator's own download escape
 * hatch.
 *
 * The download URL is never constructed here: the backend mints a single-use,
 * five-minute grant for the calling operator and returns the signed location.
 */
export function AppReleaseArtifactsDrawer({
  messages,
  onClose,
  release,
  service,
}: AppReleaseArtifactsDrawerProps) {
  const copy = messages.appStoreReleases.artifacts;
  const [state, setState] = useState<LoadState>({ status: "loading", items: [] });
  const [ticket, setTicket] = useState<AppStoreDownloadTicket>();
  const [issuingId, setIssuingId] = useState<string>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading", items: [] });
    void service.listArtifacts(release.releaseId).then(
      (items) => {
        if (!cancelled) {
          setState({ status: "ready", items });
        }
      },
      (nextError: unknown) => {
        if (!cancelled) {
          setState({ status: "error", items: [], error: nextError });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [release.releaseId, service]);

  const issue = async (artifact: AppStoreReleaseArtifact) => {
    setError(undefined);
    setTicket(undefined);
    setIssuingId(artifact.artifactId);
    try {
      setTicket(await service.createDownloadTicket(artifact.artifactId));
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : copy.failed);
    } finally {
      setIssuingId(undefined);
    }
  };

  const columns: DataTableColumn<AppStoreReleaseArtifact>[] = [
    {
      id: "platform",
      header: copy.columns.platform,
      cell: (artifact) => `${artifact.platform || "—"} / ${artifact.architecture || "—"}`,
    },
    {
      id: "format",
      header: copy.columns.format,
      cell: (artifact) => artifact.packageFormat || "—",
    },
    {
      id: "size",
      header: copy.columns.size,
      cell: (artifact) => formatBytes(artifact.fileSizeBytes),
    },
    {
      id: "status",
      header: copy.columns.status,
      cell: (artifact) => artifact.artifactStatus,
    },
    {
      id: "checksum",
      header: copy.columns.checksum,
      cell: (artifact) => (
        <span className="font-mono text-[11px]">
          {artifact.checksumSha256 ? `${artifact.checksumSha256.slice(0, 16)}…` : "—"}
        </span>
      ),
    },
    {
      id: "actions",
      header: copy.download,
      cell: (artifact) => (
        <Button
          disabled={issuingId === artifact.artifactId}
          onClick={() => {
            void issue(artifact);
          }}
          size="sm"
          type="button"
          variant="outline"
        >
          {issuingId === artifact.artifactId ? copy.downloading : copy.download}
        </Button>
      ),
    },
  ];

  return (
    <Drawer
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      open
    >
      <DrawerContent size="lg">
        <DrawerHeader>
          <DrawerTitle>{copy.title}</DrawerTitle>
          <DrawerDescription>
            {release.versionName} · {copy.description}
          </DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="space-y-3">
          {state.status === "error" ? (
            <StatusNotice tone="danger">{copy.failed}</StatusNotice>
          ) : null}
          {ticket ? (
            <StatusNotice tone="success">
              {copy.issued}{" "}
              <a className="underline" href={ticket.downloadUrl} rel="noreferrer" target="_blank">
                {ticket.downloadUrl}
              </a>
              {ticket.downloadUrlExpiresAt
                ? ` · ${formatDateTime(ticket.downloadUrlExpiresAt)}`
                : ""}
            </StatusNotice>
          ) : null}
          {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
          <DataTable
            columns={columns}
            emptyDescription={copy.empty}
            emptyTitle={copy.empty}
            getRowId={(artifact) => artifact.artifactId}
            loading={state.status === "loading"}
            loadingLabel={copy.downloading}
            rows={[...state.items]}
            slotProps={appCenterTableSlots()}
            stickyHeader
          />
        </DrawerBody>
        <DrawerFooter>
          <Button onClick={onClose} type="button" variant="ghost">
            {copy.close}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
