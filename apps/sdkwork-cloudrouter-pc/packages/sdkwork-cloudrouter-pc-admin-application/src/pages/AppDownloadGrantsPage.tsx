import { AppDownloadGrantsPanel } from "../components/AppDownloadGrantsPanel";
import { useApplicationCatalogMessages } from "../i18n";

/** App Center download-grant ledger route. */
export function AppDownloadGrantsPage() {
  const messages = useApplicationCatalogMessages();
  return (
    <div className="flex h-full min-h-0 flex-col gap-5">
      <AppDownloadGrantsPanel messages={messages} />
    </div>
  );
}
