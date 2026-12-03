import {
  Globe,
  LayoutGrid,
  Monitor,
  Server,
  Shapes,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { Button, Input, Tabs, TabsList, TabsTrigger } from "@sdkwork/ui-pc-react";

import type { ApplicationCatalogMessages } from "../i18n";
import {
  DEPLOY_APP_CATEGORIES,
  DEPLOY_OWNERSHIP_FILTERS,
} from "../services/deploy-application-filter";
import type {
  DeployAppCategoryId,
  DeployAppListFilter,
  DeployOrganizationOption,
  DeployOwnershipFilterId,
} from "../types/application-catalog";

/** Organization lookup state behind the ownership filter's organization field. */
export interface DeployOrganizationLookup {
  status: "idle" | "loading" | "ready" | "failed";
  options: readonly DeployOrganizationOption[];
}

const selectClassName = [
  "h-9 min-w-32 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)]",
  "bg-[var(--sdk-color-surface-panel)] px-3 text-sm text-[var(--sdk-color-text-primary)]",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sdk-color-border-focus)]",
].join(" ");

const fieldLabelClassName = "text-xs font-medium text-[var(--sdk-color-text-muted)]";

/**
 * Rail trigger styling.
 *
 * The library default paints the selected tab with `surface-panel`, which is
 * the same fill as the surrounding card — in dark mode the selection becomes
 * invisible. The selected tab is therefore restated here with a brand tint,
 * brand text, a solid leading indicator and a weight change, so the active
 * category reads at a glance in both color modes.
 */
const categoryTriggerClassName = [
  "group relative w-full justify-start gap-2.5 px-3 py-2 text-sm font-medium",
  "text-[var(--sdk-color-text-secondary)] transition-colors",
  "hover:bg-[var(--sdk-color-surface-panel-muted)] hover:text-[var(--sdk-color-text-primary)]",
  "data-[state=active]:bg-[var(--sdk-color-brand-primary-soft)]",
  "data-[state=active]:font-semibold",
  "data-[state=active]:text-[var(--sdk-color-brand-primary)]",
  "data-[state=active]:shadow-none",
].join(" ");

const categoryIndicatorClassName = [
  "pointer-events-none absolute inset-y-1.5 left-0 w-[3px] rounded-r-full",
  "bg-[var(--sdk-color-brand-primary)] opacity-0 transition-opacity",
  "group-data-[state=active]:opacity-100",
].join(" ");

const categoryIconClassName = [
  "h-4 w-4 shrink-0 text-[var(--sdk-color-text-muted)] transition-colors",
  "group-hover:text-[var(--sdk-color-text-secondary)]",
  "group-data-[state=active]:text-[var(--sdk-color-brand-primary)]",
].join(" ");

const CATEGORY_ICONS: Record<DeployAppCategoryId, LucideIcon> = {
  all: LayoutGrid,
  api: Server,
  desktop: Monitor,
  miniProgram: Shapes,
  mobile: Smartphone,
  web: Globe,
};

/**
 * Deploy application category rail.
 *
 * The deploy catalogue groups applications by the surface they ship on — desktop
 * builds, mobile builds, mini programs, web surfaces and API services — so the
 * left rail is the primary way an operator narrows the list. The selected
 * category is a server-side `app_kind` set, never a client-side filter over the
 * loaded page, and it stays in the URL so a narrowed list is shareable.
 */
export function DeployApplicationCategoryRail({
  filter,
  messages,
  onCategoryChange,
}: {
  filter: DeployAppListFilter;
  messages: ApplicationCatalogMessages;
  onCategoryChange: (category: DeployAppCategoryId) => void;
}) {
  const copy = messages.deployFilters;
  return (
    <aside
      className="flex w-full shrink-0 flex-col lg:h-full lg:w-56"
      data-deploy-category-rail
    >
      {/* The panel fills the list column's height so the two left cards line up
          with the application list instead of stopping after the last category. */}
      <div className="flex min-h-0 flex-1 flex-col rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-2">
        <h2 className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--sdk-color-text-muted)]">
          {copy.kindLabel}
        </h2>
        <Tabs
          onValueChange={(value) => onCategoryChange(value as DeployAppCategoryId)}
          orientation="vertical"
          value={filter.category}
        >
          <TabsList
            aria-label={copy.kindLabel}
            className="flex h-auto w-full flex-col items-stretch gap-1 bg-transparent p-0"
          >
            {DEPLOY_APP_CATEGORIES.map((category) => {
              const Icon = CATEGORY_ICONS[category.id];
              return (
                <TabsTrigger
                  className={categoryTriggerClassName}
                  data-deploy-category={category.id}
                  key={category.id}
                  value={category.id}
                >
                  <span aria-hidden="true" className={categoryIndicatorClassName} />
                  <Icon aria-hidden="true" className={categoryIconClassName} />
                  <span className="min-w-0 truncate">{copy.categories[category.id]}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
      </div>
    </aside>
  );
}

/**
 * Deploy list header controls: the ownership filter and its reset.
 *
 * The component is controlled: it never fetches or re-fetches by itself, so a
 * filter change is one URL update and the page turns that into one server
 * query. Every control is inline so the whole filter set shares the search
 * box's row; the organization field degrades from a directory select to a
 * validated numeric input when the directory is unavailable.
 */
export function DeployApplicationHeaderFilters({
  filter,
  filtersActive,
  lookup,
  messages,
  onClear,
  onOrganizationCommit,
  onOrganizationDraftChange,
  onOrganizationSelect,
  onOwnershipChange,
  organizationDraft,
  organizationError,
  showOwnership,
}: {
  filter: DeployAppListFilter;
  filtersActive: boolean;
  lookup: DeployOrganizationLookup;
  messages: ApplicationCatalogMessages;
  onClear: () => void;
  onOrganizationCommit: () => void;
  onOrganizationDraftChange: (value: string) => void;
  onOrganizationSelect: (value: string) => void;
  onOwnershipChange: (ownership: DeployOwnershipFilterId) => void;
  organizationDraft: string;
  organizationError: boolean;
  /** Owned by the page: an organization drill-down already fixes the scope. */
  showOwnership: boolean;
}) {
  const copy = messages.deployFilters;
  const organizationOptions = lookup.options;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2" data-deploy-header-filters>
      {showOwnership ? (
        <div className="flex flex-wrap items-center gap-2" data-deploy-ownership-filters>
          <span className={fieldLabelClassName}>{copy.ownershipLabel}</span>
          <select
            aria-label={copy.ownershipLabel}
            className={selectClassName}
            data-deploy-ownership-filter
            onChange={(event) => onOwnershipChange(event.target.value as DeployOwnershipFilterId)}
            value={filter.ownership}
          >
            {DEPLOY_OWNERSHIP_FILTERS.map((definition) => (
              <option key={definition.id} value={definition.id}>
                {copy.ownerships[definition.messageKey]}
              </option>
            ))}
          </select>

          {filter.ownership === "ORGANIZATION" ? (
            organizationOptions.length > 0 ? (
              <select
                aria-label={copy.organizationLabel}
                className={selectClassName}
                data-deploy-organization-select
                onChange={(event) => onOrganizationSelect(event.target.value)}
                value={filter.organizationId ?? ""}
              >
                <option value="">{copy.allOrganizations}</option>
                {filter.organizationId
                  && !organizationOptions.some((option) => option.id === filter.organizationId) ? (
                    <option value={filter.organizationId}>#{filter.organizationId}</option>
                  ) : null}
                {organizationOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name ? `${option.name} (#${option.id})` : `#${option.id}`}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                aria-describedby={organizationError ? "deploy-organization-error" : undefined}
                aria-invalid={organizationError}
                aria-label={copy.organizationLabel}
                className="w-40"
                data-deploy-organization-input
                inputMode="numeric"
                onBlur={onOrganizationCommit}
                onChange={(event) => onOrganizationDraftChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    onOrganizationCommit();
                  }
                }}
                placeholder={copy.organizationPlaceholder}
                value={organizationDraft}
              />
            )
          ) : null}

          {filter.ownership === "ORGANIZATION" && organizationOptions.length === 0 ? (
            organizationError ? (
              <p
                className="text-xs text-[var(--sdk-color-state-danger)]"
                data-deploy-organization-error
                id="deploy-organization-error"
                role="alert"
              >
                {copy.organizationInvalid}
              </p>
            ) : (
              <p className="text-xs text-[var(--sdk-color-text-muted)]">
                {lookup.status === "loading"
                  ? copy.organizationLoading
                  : lookup.status === "failed"
                    ? copy.organizationUnavailable
                    : copy.organizationHint}
              </p>
            )
          ) : null}
        </div>
      ) : null}

      {filtersActive ? (
        <Button data-deploy-filter-clear onClick={onClear} size="sm" type="button" variant="ghost">
          {copy.clear}
        </Button>
      ) : null}
    </div>
  );
}
