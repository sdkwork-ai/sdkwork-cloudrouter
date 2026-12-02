import type { AppUpdateMessages } from "../types/app-update-target-messages";
import { appUpdateErrorText, classifyAppUpdateError } from "./app-update-target";

/**
 * Shared presentation helpers of the application update surfaces.
 *
 * The update dialog and the release drawer explain the same failures and open
 * the same kinds of link, so the copy mapping and the external-link guard live
 * here instead of being duplicated per component.
 */

/** Human copy of a normalized update failure. */
export function appUpdateFailureText(copy: AppUpdateMessages, error: unknown): string {
  const kind = classifyAppUpdateError(error);
  switch (kind) {
    case "unauthorized":
    case "forbidden":
      return copy.loadErrorForbidden;
    case "not-found":
      return copy.loadErrorNotFound;
    case "unavailable":
      return copy.loadErrorUnavailable;
    default: {
      const detail = appUpdateErrorText(error);
      return detail || copy.loadError;
    }
  }
}

/** Open a package, store page or release-notes link in a new tab. */
export function openUpdateExternal(url: string | undefined): void {
  if (!url) {
    return;
  }
  if (typeof window === "undefined") {
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
