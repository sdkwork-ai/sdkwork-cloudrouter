import { AppReleasesPanel } from "../components/AppReleasesPanel";
import { useApplicationCatalogMessages } from "../i18n";

/** App Center release operations route. */
export function AppReleasesPage() {
  const messages = useApplicationCatalogMessages();
  return (
    <div className="flex h-full min-h-0 flex-col gap-5">
      <AppReleasesPanel messages={messages} />
    </div>
  );
}
