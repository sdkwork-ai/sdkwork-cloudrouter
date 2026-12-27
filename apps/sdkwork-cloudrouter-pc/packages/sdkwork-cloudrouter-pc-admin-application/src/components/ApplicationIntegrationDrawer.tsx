import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CreditCard,
  Link2,
  MessageCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  Button,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusNotice,
  Switch,
} from "@sdkwork/ui-pc-react";
import {
  ScopeResourcePickerDialog,
  type ScopeResourcePickerItem,
  type ScopeResourcePickerLabels,
  type ScopeResourcePickerPage,
  type ScopeResourcePickerSource,
} from "@sdkwork/cloudroutes-pc-commons";

import type { ApplicationCatalogMessages } from "../i18n";
import { formatDateTime } from "../services/format";
import { templateMessage } from "../services/message-template";
import {
  emptyEnvironmentIntegration,
  readApplicationIntegrationDocument,
  resolveDeployApplicationForRecord,
  toChannelBinding,
  validateApplicationIntegration,
} from "../services/application-integration-document";
import {
  DEFAULT_OFFICIAL_ACCOUNT_LOGIN_CONFIG,
} from "../types/application-integrations";
import {
  evaluateApplicationIntegrationReadiness,
  INTEGRATION_REQUIREMENT_ORDER,
  isBindableEnvironmentKey,
  matchesProviderPrefix,
  resolveApplicationIntegrationSurface,
  type ApplicationIntegrationReadiness,
  type ApplicationIntegrationReadinessStatus,
  type ApplicationIntegrationSurface,
  type IntegrationRequirementKey,
} from "../services/application-integration-requirements";
import type {
  ApplicationChannelAccountOption,
  ApplicationChannelLoginCheck,
  ApplicationEnvironmentIntegration,
  ApplicationEnvironmentOption,
  ApplicationIntegrationBindings,
  ApplicationIntegrationIssue,
  ApplicationIntegrationIssueCode,
  ApplicationIntegrationKind,
  ApplicationIntegrationSaveResult,
  ApplicationIntegrationService,
  ApplicationIntegrationTestReport,
  ApplicationOfficialAccountLoginConfig,
  ChannelAccountKind,
  IntegrationAccountScope,
} from "../types/application-integrations";
import type { ApplicationRecord } from "../types/application-catalog";
import { ApplicationIntegrationTestReportNotice } from "./ApplicationIntegrationTestReport";
import { ApplicationPaymentAssociationsDrawer } from "./ApplicationPaymentAssociationsDrawer";

interface CatalogState<T> {
  status: "loading" | "ready" | "error";
  items: readonly T[];
  error?: unknown;
}

/** State of the on-demand official-account / mini-program probe. */
type ChannelLoginCheckState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "ready"; result: ApplicationChannelLoginCheck }
  | { status: "error"; reason: "forbidden" | "not-found" | "failed" };

/** State of the one-click application integration test. */
type IntegrationTestState =
  | { status: "idle" }
  | { status: "running" }
  | { status: "ready"; report: ApplicationIntegrationTestReport }
  | { status: "error"; reason: "forbidden" | "failed" };

export interface ApplicationIntegrationDrawerProps {
  application: ApplicationRecord;
  deployApplications: readonly ApplicationRecord[];
  kind: ApplicationIntegrationKind;
  messages: ApplicationCatalogMessages;
  onClose: () => void;
  onSaved: (result: ApplicationIntegrationSaveResult) => void;
  service: ApplicationIntegrationService;
}

/**
 * One drawer for the three application integration actions.
 *
 * The shell is shared on purpose: the Deploy anchor, environment scoping,
 * validation and save semantics are identical for payments, official accounts
 * and mini programs; only the catalog and the editable slot differ.
 */
export function ApplicationIntegrationDrawer(props: ApplicationIntegrationDrawerProps) {
  if (props.kind === "payment") {
    const deployApp = resolveDeployApplicationForRecord(props.application, props.deployApplications);
    const deployApplicationId = deployApp?.deployApplicationId ?? props.application.deployApplicationId;
    if (deployApplicationId === undefined || deployApplicationId === "") {
      return null;
    }
    return (
      <ApplicationPaymentAssociationsDrawer
        appKind={props.application.kind ?? deployApp?.kind ?? ""}
        applicationName={props.application.name}
        {...(deployApp ? { deployApp } : {})}
        deployApplicationId={deployApplicationId}
        {...(deployApp?.environment ? { environment: deployApp.environment } : {})}
        messages={props.messages}
        onClose={props.onClose}
        testService={props.service}
      />
    );
  }
  return <LegacyApplicationIntegrationDrawer {...props} />;
}

function LegacyApplicationIntegrationDrawer({
  application,
  deployApplications,
  kind,
  messages,
  onClose,
  onSaved,
  service,
}: ApplicationIntegrationDrawerProps) {
  const copy = messages.integrations;
  const [selectedDeployAppId, setSelectedDeployAppId] = useState(
    () => resolveDeployApplicationForRecord(application, deployApplications)?.id ?? "",
  );
  const [initialDeployAppId] = useState(selectedDeployAppId);
  const [catalogReloadToken, setCatalogReloadToken] = useState(0);
  const [officialCatalog, setOfficialCatalog] = useState<CatalogState<ApplicationChannelAccountOption>>({
    items: [],
    status: "loading",
  });
  const [miniProgramCatalog, setMiniProgramCatalog] = useState<CatalogState<ApplicationChannelAccountOption>>({
    items: [],
    status: "loading",
  });
  const [environments, setEnvironments] = useState<readonly ApplicationEnvironmentOption[]>([]);
  const [environmentsStatus, setEnvironmentsStatus] = useState<"loading" | "ready" | "error">("loading");
  const [bindingsStatus, setBindingsStatus] = useState<"loading" | "ready" | "error">("loading");
  const [legacySeed, setLegacySeed] = useState(false);
  const [iamApplicationType, setIamApplicationType] = useState<string>();
  const [environmentKey, setEnvironmentKey] = useState("");
  const [drafts, setDrafts] = useState<Record<string, ApplicationEnvironmentIntegration>>({});
  const [baseline, setBaseline] = useState<Record<string, ApplicationEnvironmentIntegration>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [saveError, setSaveError] = useState<unknown>();
  const [loginCheck, setLoginCheck] = useState<ChannelLoginCheckState>({ status: "idle" });
  const [integrationTest, setIntegrationTest] = useState<IntegrationTestState>({ status: "idle" });

  // Catalogs are independent so a missing payment service cannot blank the
  // official-account drawer (and vice versa); each error is reported on its own.
  useEffect(() => {
    let cancelled = false;
    setOfficialCatalog({ items: [], status: "loading" });
    void service.loadChannelAccounts("official-account")
      .then((items) => {
        if (!cancelled) setOfficialCatalog({ items, status: "ready" });
      })
      .catch((error: unknown) => {
        if (!cancelled) setOfficialCatalog({ error, items: [], status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [catalogReloadToken, kind, service]);

  useEffect(() => {
    let cancelled = false;
    setMiniProgramCatalog({ items: [], status: "loading" });
    void service.loadChannelAccounts("mini-program")
      .then((items) => {
        if (!cancelled) setMiniProgramCatalog({ items, status: "ready" });
      })
      .catch((error: unknown) => {
        if (!cancelled) setMiniProgramCatalog({ error, items: [], status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [catalogReloadToken, kind, service]);

  useEffect(() => {
    let cancelled = false;
    const deployApplication = deployApplications.find((candidate) => candidate.id === selectedDeployAppId);
    if (!deployApplication) {
      setEnvironments([]);
      setEnvironmentsStatus("ready");
      setBindingsStatus("ready");
      setLegacySeed(false);
      setEnvironmentKey("");
      setDrafts({});
      setBaseline({});
      return () => {
        cancelled = true;
      };
    }
    setEnvironmentsStatus("loading");
    setBindingsStatus("loading");
    void (async () => {
      let loaded: readonly ApplicationEnvironmentOption[] = [];
      let environmentsFailed = false;
      try {
        loaded = await service.loadEnvironments(deployApplication.id, deployApplication.environment);
      } catch {
        environmentsFailed = true;
        const fallback = deployApplication.environment?.trim().toLowerCase();
        loaded = fallback ? [{ key: fallback }] : [];
      }
      let bindings: ApplicationIntegrationBindings | undefined;
      let bindingsFailed = false;
      if (service.loadBindings) {
        try {
          bindings = await service.loadBindings(deployApplication.id, deployApplication.metadata);
        } catch {
          bindingsFailed = true;
        }
      }
      if (cancelled) {
        return;
      }
      const legacy = readApplicationIntegrationDocument(deployApplication.metadata);
      // The authority wins; the legacy document is only a migration seed when
      // the resource-link table has no row for this app yet.
      const seedSource = bindings?.environments ?? legacy.environments;
      const keys = new Set<string>([
        ...loaded.map((environment) => environment.key),
        ...Object.keys(seedSource),
      ]);
      if (deployApplication.environment?.trim()) {
        keys.add(deployApplication.environment.trim().toLowerCase());
      }
      const options = [...keys]
        .map((key) => loaded.find((environment) => environment.key === key) ?? { key })
        .sort(compareEnvironmentOptions);
      const seed = Object.fromEntries(
        options.map((environment) => [
          environment.key,
          seedSource[environment.key] ?? emptyEnvironmentIntegration(),
        ]),
      );
      setEnvironments(options);
      setDrafts(seed);
      setBaseline(seed);
      setLegacySeed(bindings?.legacySeed ?? false);
      setEnvironmentKey((current) => preferredEnvironmentKey(options, current, deployApplication.environment));
      setEnvironmentsStatus(environmentsFailed ? "error" : "ready");
      setBindingsStatus(bindingsFailed ? "error" : "ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [catalogReloadToken, deployApplications, selectedDeployAppId, service]);

  // Cross-plane consistency: the IAM installation and the Deploy app describe
  // the same endpoint. The lookup is optional and never blocks the drawer; a
  // missing installation simply omits the governance warning.
  useEffect(() => {
    const deployApplication = deployApplications.find(
      (candidate) => candidate.id === selectedDeployAppId,
    );
    const deployApplicationId = deployApplication?.deployApplicationId ?? deployApplication?.id;
    if (!service.loadIamApplicationType || !selectedDeployAppId || !deployApplicationId) {
      setIamApplicationType(undefined);
      return;
    }
    let cancelled = false;
    setIamApplicationType(undefined);
    void service.loadIamApplicationType(deployApplicationId, deployApplication?.id)
      .then((value) => {
        if (!cancelled) {
          setIamApplicationType(value);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIamApplicationType(undefined);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [deployApplications, selectedDeployAppId, service]);

  const selectedDeployApplication = deployApplications.find(
    (candidate) => candidate.id === selectedDeployAppId,
  );
  // One Deploy app carries one row per application system. A candidate already
  // linked to another IAM/App Store row is not offered, so the picker cannot
  // create an ambiguous one-to-many link.
  const anchorCandidates = deployApplications.filter((candidate) => {
    if (candidate.id === selectedDeployAppId) {
      return true;
    }
    const document = readApplicationIntegrationDocument(candidate.metadata);
    return !document.linkedApplications.some(
      (link) => link.groupId === application.groupId && link.id !== application.id,
    );
  });
  const environment = environments.find((candidate) => candidate.key === environmentKey);
  const draft = drafts[environmentKey] ?? emptyEnvironmentIntegration();
  const appKind = selectedDeployApplication?.kind ?? application.kind;
  const surface = useMemo(() => resolveApplicationIntegrationSurface(appKind), [appKind]);
  const readiness = useMemo(
    () => evaluateApplicationIntegrationReadiness({ appKind, integration: draft }),
    [appKind, draft],
  );
  const environmentBindable = isBindableEnvironmentKey(environmentKey);
  const currentValidation = useMemo(() => {
    if (!selectedDeployAppId) {
      return [];
    }
    if (!isValidationReady({
      bindings: bindingsStatus,
      integration: draft,
      miniProgram: miniProgramCatalog,
      official: officialCatalog,
    })) {
      return [];
    }
    return validateApplicationIntegration({
      ...(appKind ? { appKind } : {}),
      ...(iamApplicationType ? { iamApplicationType } : {}),
      environment: environmentKey,
      ...(environment?.level === undefined ? {} : { environmentLevel: environment.level }),
      integration: draft,
      channelAccounts: [...officialCatalog.items, ...miniProgramCatalog.items],
    });
  }, [
    appKind,
    bindingsStatus,
    draft,
    environment?.level,
    environmentKey,
    iamApplicationType,
    miniProgramCatalog,
    officialCatalog,
    selectedDeployAppId,
  ]);

  const changedEnvironmentKeys = useMemo(
    () => Object.keys(drafts).filter(
      (key) => integrationFingerprint(drafts[key] ?? emptyEnvironmentIntegration())
        !== integrationFingerprint(baseline[key] ?? emptyEnvironmentIntegration()),
    ),
    [baseline, drafts],
  );
  const anchorChanged = selectedDeployAppId !== initialDeployAppId && Boolean(selectedDeployAppId);
  const dirty = anchorChanged || changedEnvironmentKeys.length > 0;

  const changedIssuesByEnvironment = useMemo(() => {
    const issuesByEnvironment = new Map<string, ApplicationIntegrationIssue[]>();
    for (const key of changedEnvironmentKeys) {
      const integration = drafts[key] ?? emptyEnvironmentIntegration();
      // Only the catalogs that can actually resolve this environment's bound
      // accounts have to be ready. An unrelated catalog outage (for example the
      // payment service failing while a mini program is being linked) must not
      // silently disable channel validation.
      if (!isValidationReady({
        bindings: bindingsStatus,
        integration,
        miniProgram: miniProgramCatalog,
        official: officialCatalog,
      })) {
        continue;
      }
      const option = environments.find((candidate) => candidate.key === key);
      issuesByEnvironment.set(key, validateApplicationIntegration({
        ...(appKind ? { appKind } : {}),
        ...(iamApplicationType ? { iamApplicationType } : {}),
        environment: key,
        ...(option?.level === undefined ? {} : { environmentLevel: option.level }),
        integration,
        channelAccounts: [...officialCatalog.items, ...miniProgramCatalog.items],
      }));
    }
    return issuesByEnvironment;
  }, [
    appKind,
    bindingsStatus,
    changedEnvironmentKeys,
    drafts,
    environments,
    iamApplicationType,
    miniProgramCatalog,
    officialCatalog,
  ]);
  const errorCount = [...changedIssuesByEnvironment.values()]
    .flat()
    .filter((issue) => issue.severity === "error").length;
  const warningCount = currentValidation.filter((issue) => issue.severity === "warning").length;

  const setDraft = (next: ApplicationEnvironmentIntegration) => {
    if (!environmentKey) {
      return;
    }
    setDrafts((current) => ({ ...current, [environmentKey]: next }));
    setFormError(undefined);
    setSaveError(undefined);
  };

  const bindChannel = (channelKind: ChannelAccountKind, option: ApplicationChannelAccountOption) => {
    const binding = toChannelBinding(option, channelKind);
    setDraft(channelKind === "official-account"
      ? { ...draft, officialAccount: binding }
      : { ...draft, miniProgram: binding });
  };

  const clearChannel = (channelKind: ChannelAccountKind) => {
    if (channelKind === "official-account") {
      const next = { ...draft };
      delete next.officialAccount;
      setDraft(next);
      return;
    }
    const next = { ...draft };
    delete next.miniProgram;
    setDraft(next);
  };

  /**
   * Updates the official-account login policy. The policy is application-scoped:
   * the same official account may be bound by other applications with a
   * different scope or association channel.
   */
  const updateOfficialLoginConfig = (
    config: ApplicationOfficialAccountLoginConfig | undefined,
  ) => {
    if (!draft.officialAccount) {
      return;
    }
    const officialAccount = { ...draft.officialAccount };
    if (config) {
      officialAccount.loginAuthorization = config;
    } else {
      delete officialAccount.loginAuthorization;
    }
    setDraft({ ...draft, officialAccount });
  };

  const handleSave = async () => {
    setFormError(undefined);
    setSaveError(undefined);
    if (!selectedDeployApplication) {
      setFormError(copy.drawer.anchor.required);
      return;
    }
    if (!dirty) {
      setFormError(copy.drawer.noChanges);
      return;
    }
    const unbindableEnvironments = changedEnvironmentKeys.filter((key) => !isBindableEnvironmentKey(key));
    if (unbindableEnvironments.length > 0) {
      setEnvironmentKey(unbindableEnvironments[0]);
      setFormError(copy.drawer.environment.notBindable);
      return;
    }
    if (errorCount > 0) {
      const firstInvalidEnvironment = [...changedIssuesByEnvironment.entries()]
        .find(([, issues]) => issues.some((issue) => issue.severity === "error"))?.[0];
      if (firstInvalidEnvironment && firstInvalidEnvironment !== environmentKey) {
        setEnvironmentKey(firstInvalidEnvironment);
      }
      setFormError(templateMessage(copy.drawer.errors, { count: String(errorCount) }));
      return;
    }
    setSaving(true);
    try {
      const result = await service.save({
        deployAppId: selectedDeployApplication.id,
        ...(application.groupId === "deploy"
          ? {}
          : {
            linkedApplication: {
              groupId: application.groupId,
              id: application.id,
              ...(application.reference === undefined ? {} : { reference: application.reference }),
              ...(application.name ? { name: application.name } : {}),
            },
            ...(initialDeployAppId && initialDeployAppId !== selectedDeployApplication.id
              ? { previousDeployAppId: initialDeployAppId }
              : {}),
          }),
        environments: changedEnvironmentKeys.map((key) => ({
          key,
          integration: drafts[key] ?? emptyEnvironmentIntegration(),
        })),
      });
      setSaving(false);
      onSaved(result);
      onClose();
    } catch (error: unknown) {
      if (error instanceof Error && error.message === "application-integration-anchor-conflict") {
        setFormError(copy.drawer.anchor.conflict);
      } else {
        setSaveError(error);
      }
      setSaving(false);
    }
  };

  const relevantCatalog = kind === "official-account" ? officialCatalog : miniProgramCatalog;
  const catalogLoading = relevantCatalog.status === "loading"
    || environmentsStatus === "loading"
    || bindingsStatus === "loading";
  const catalogFailed = relevantCatalog.status === "error";
  const bindingsFailed = bindingsStatus === "error";

  const selectedChannel = kind === "official-account" ? draft.officialAccount : draft.miniProgram;
  const channelProbe = kind === "official-account"
    ? service.checkOfficialAccount
    : service.checkMiniProgramLogin;
  const loginCheckAvailable = Boolean(channelProbe);

  // A probe verdict describes one account in one environment; switching either
  // invalidates it instead of showing a stale "passed" badge.
  useEffect(() => {
    setLoginCheck({ status: "idle" });
  }, [environmentKey, kind, selectedChannel?.id]);
  useEffect(() => {
    setIntegrationTest({ status: "idle" });
  }, [environmentKey, selectedDeployAppId, selectedChannel?.id]);

  const runLoginCheck = async () => {
    if (!channelProbe || !selectedChannel) {
      return;
    }
    const accountId = selectedChannel.id;
    setLoginCheck({ status: "checking" });
    try {
      const result = await channelProbe.call(service, accountId);
      setLoginCheck({ status: "ready", result });
    } catch (error: unknown) {
      const status = Number((error as { status?: unknown; statusCode?: unknown } | null)?.status
        ?? (error as { statusCode?: unknown } | null)?.statusCode);
      setLoginCheck({
        status: "error",
        reason: status === 403 ? "forbidden" : status === 404 || status === 501 ? "not-found" : "failed",
      });
    }
  };

  const runIntegrationTest = async () => {
    const tester = service.testApplicationIntegration;
    if (!tester || !selectedDeployApplication) {
      return;
    }
    setIntegrationTest({ status: "running" });
    try {
      const report = await tester.call(service, {
        deployAppId: selectedDeployApplication.id,
        deployApplicationId: selectedDeployApplication.deployApplicationId
          ?? selectedDeployApplication.id,
        application: selectedDeployApplication,
        environment: environmentKey,
        ...(environment?.level === undefined ? {} : { environmentLevel: environment.level }),
        integration: draft,
        channelAccounts: [...officialCatalog.items, ...miniProgramCatalog.items],
        ...(iamApplicationType === undefined ? {} : { iamApplicationType }),
      });
      setIntegrationTest({ status: "ready", report });
    } catch (error: unknown) {
      const status = Number((error as { status?: unknown; statusCode?: unknown } | null)?.status
        ?? (error as { statusCode?: unknown } | null)?.statusCode);
      setIntegrationTest({
        status: "error",
        reason: status === 403 ? "forbidden" : "failed",
      });
    }
  };

  const pickerCopy = copy.picker;
  const pickerLabels = useMemo<ScopeResourcePickerLabels>(() => ({
    title: pickerCopy.title[kindKey(kind)],
    description: pickerCopy.description[kindKey(kind)],
    searchPlaceholder: pickerCopy.searchPlaceholder,
    empty: pickerCopy.empty,
    emptySearch: pickerCopy.emptySearch,
    loading: pickerCopy.loading,
    error: pickerCopy.error,
    retry: pickerCopy.retry,
    cancel: pickerCopy.cancel,
    confirm: pickerCopy.confirm,
    loadMore: pickerCopy.loadMore,
    scopeLabel: pickerCopy.scopeLabel,
    listLabel: pickerCopy.listLabel,
    close: pickerCopy.close,
    selectedCount: (count) => pickerCopy.selectedCount.replace("{count}", String(count)),
  }), [kind, pickerCopy]);

  const pickerSources = useMemo<readonly ScopeResourcePickerSource[]>(() => buildPickerSources({
    // A Douyin surface must not offer the tenant's WeChat mini programs only to
    // reject them on save; the picker keeps the accounts the kind can act as.
    channelItems: (kind === "official-account" ? officialCatalog.items : miniProgramCatalog.items)
      .filter((item) => matchesProviderPrefix(item.providerCode, surface.channelProviderPrefixes)),
    kind,
    messages,
    service,
  }), [
    kind,
    messages,
    miniProgramCatalog.items,
    officialCatalog.items,
    service,
    surface.channelProviderPrefixes,
    surface.paymentProviderPrefixes,
  ]);

  const pickerInitialSelection = useMemo<readonly ScopeResourcePickerItem[]>(() => (
    selectedChannel ? [channelBindingToPickerItem(selectedChannel, messages)] : []
  ), [messages, selectedChannel]);

  const applyPickerSelection = (items: readonly ScopeResourcePickerItem[]) => {
    const option = asChannelOption(items[0]?.payload);
    if (option) {
      bindChannel(kind === "mini-program" ? "mini-program" : "official-account", option);
    }
    setPickerOpen(false);
  };

  return (
    <Drawer
      modal={false}
      onOpenChange={(open) => {
        if (!open && !saving) {
          onClose();
        }
      }}
      open
    >
      <DrawerContent size="xl">
        <DrawerHeader>
          <DrawerTitle>{copy.drawer.titles[kindKey(kind)]}</DrawerTitle>
          <DrawerDescription>
            {templateMessage(copy.drawer.descriptions[kindKey(kind)], { app: application.name })}
          </DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="space-y-5">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-[var(--sdk-color-text-muted)]">{copy.drawer.application}</dt>
            <dd className="min-w-0 truncate font-medium text-[var(--sdk-color-text-primary)]">
              {application.name}
              {application.reference ? ` · ${application.reference}` : ""}
            </dd>
            <dt className="text-[var(--sdk-color-text-muted)]">{copy.drawer.deployAnchor}</dt>
            <dd className="min-w-0 truncate">
              {selectedDeployApplication
                ? `${selectedDeployApplication.name}${selectedDeployApplication.reference ? ` · ${selectedDeployApplication.reference}` : ""}`
                : "-"}
            </dd>
            <dt className="text-[var(--sdk-color-text-muted)]">{messages.columns.applicationId}</dt>
            <dd
              className="min-w-0 select-all truncate font-mono text-xs"
              title={selectedDeployApplication?.deployApplicationId ?? undefined}
            >
              {selectedDeployApplication?.deployApplicationId ?? "-"}
            </dd>
          </dl>

          {application.groupId !== "deploy" ? (
            <section className="space-y-2">
              <div>
                <h3 className="text-sm font-medium text-[var(--sdk-color-text-primary)]">
                  {copy.drawer.anchor.title}
                </h3>
                <p className="text-xs leading-5 text-[var(--sdk-color-text-muted)]">
                  {copy.drawer.anchor.description}
                </p>
              </div>
              {anchorCandidates.length === 0 ? (
                <StatusNotice tone="warning">{copy.drawer.anchor.noDeployApps}</StatusNotice>
              ) : (
                <Select
                  onValueChange={(value) => {
                    setSelectedDeployAppId(value);
                    setFormError(undefined);
                    setSaveError(undefined);
                  }}
                  value={selectedDeployAppId}
                >
                  <SelectTrigger aria-label={copy.drawer.anchor.title}>
                    <SelectValue placeholder={copy.drawer.anchor.placeholder} />
                  </SelectTrigger>
                  <SelectContent>
                    {anchorCandidates.map((candidate) => (
                      <SelectItem key={candidate.id} value={candidate.id}>
                        {candidate.name}
                        {candidate.reference ? ` · ${candidate.reference}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </section>
          ) : null}

          <section className="space-y-2">
            <div>
              <h3 className="text-sm font-medium text-[var(--sdk-color-text-primary)]">
                {copy.drawer.environment.label}
              </h3>
              <p className="text-xs leading-5 text-[var(--sdk-color-text-muted)]">
                {copy.drawer.environment.description}
              </p>
            </div>
            {environments.length === 0 ? (
              <StatusNotice tone="warning">{copy.drawer.environment.empty}</StatusNotice>
            ) : (
              <Select onValueChange={setEnvironmentKey} value={environmentKey}>
                <SelectTrigger aria-label={copy.drawer.environment.label}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {environments.map((candidate) => (
                    <SelectItem key={candidate.key} value={candidate.key}>
                      {environmentLabel(candidate)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </section>

          {legacySeed ? (
            <StatusNotice tone="warning">{copy.drawer.legacySeed}</StatusNotice>
          ) : null}

          {bindingsFailed ? (
            <StatusNotice tone="danger">
              <span className="flex flex-wrap items-center gap-3">
                <span>{copy.drawer.bindingsLoadError}</span>
                <Button
                  onClick={() => setCatalogReloadToken((token) => token + 1)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {copy.drawer.retry}
                </Button>
              </span>
            </StatusNotice>
          ) : null}

          {environmentKey && !environmentBindable ? (
            <StatusNotice tone="warning">{copy.drawer.environment.notBindable}</StatusNotice>
          ) : null}

          {kind !== "payment" && !catalogLoading && environments.length > 0 ? (
            <ChannelBindingOverview
              baseline={baseline}
              channelKind={kind}
              drafts={drafts}
              environments={environments}
              messages={messages}
              onSelect={setEnvironmentKey}
              selectedKey={environmentKey}
            />
          ) : null}

          <ReadinessSection copy={copy} integration={draft} readiness={readiness} surface={surface} />

          {service.testApplicationIntegration && selectedDeployApplication ? (
            <section
              className="space-y-2.5 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] p-3"
              data-application-integration-test-panel
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-medium text-[var(--sdk-color-text-primary)]">
                    {copy.test.action}
                  </h3>
                  <p className="text-xs leading-5 text-[var(--sdk-color-text-muted)]">
                    {copy.drawer.descriptions[kindKey(kind)]}
                  </p>
                </div>
                <Button
                  data-application-integration-test
                  disabled={integrationTest.status === "running" || !environmentKey}
                  onClick={() => void runIntegrationTest()}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {integrationTest.status === "running"
                    ? copy.test.running
                    : copy.test.action}
                </Button>
              </div>
              {integrationTest.status === "ready" ? (
                <ApplicationIntegrationTestReportNotice
                  copy={copy.test}
                  report={integrationTest.report}
                />
              ) : null}
              {integrationTest.status === "error" ? (
                <StatusNotice tone="danger">
                  {integrationTest.reason === "forbidden"
                    ? copy.test.forbidden
                    : copy.test.error}
                </StatusNotice>
              ) : null}
            </section>
          ) : null}

          {catalogFailed ? (
            <StatusNotice tone="danger">
              <span className="flex flex-wrap items-center gap-3">
                <span>{catalogFailureMessage(relevantCatalog.error, copy)}</span>
                <Button onClick={() => setCatalogReloadToken((token) => token + 1)} size="sm" type="button" variant="outline">
                  <RefreshCw className="h-3.5 w-3.5" />
                  {copy.drawer.retry}
                </Button>
              </span>
            </StatusNotice>
          ) : null}

          {catalogLoading ? (
            <p className="text-sm text-[var(--sdk-color-text-muted)]" role="status">
              {copy.drawer.loading}
            </p>
          ) : null}

          {!catalogLoading && !catalogFailed && kind !== "payment" ? (
            <ChannelSection
              channelKind={kind}
              copy={copy}
              disabled={!environmentBindable}
              loginCheck={loginCheck}
              loginCheckAvailable={loginCheckAvailable}
              loginConfig={
                selectedChannel?.loginAuthorization
                ?? DEFAULT_OFFICIAL_ACCOUNT_LOGIN_CONFIG
              }
              loginConfigInherited={selectedChannel?.loginAuthorization === undefined}
              messages={messages}
              onClear={clearChannel}
              onLoginConfigChange={updateOfficialLoginConfig}
              onOpenPicker={() => setPickerOpen(true)}
              onRunLoginCheck={() => void runLoginCheck()}
              selected={selectedChannel}
            />
          ) : null}

          {currentValidation.length > 0 ? (
            <ValidationNotice copy={copy} issues={currentValidation} tone={currentValidation.some((issue) => issue.severity === "error") ? "danger" : "warning"} />
          ) : null}

          {formError ? <StatusNotice tone="danger">{formError}</StatusNotice> : null}
          {saveError ? (
            <StatusNotice tone="danger">
              {isForbiddenError(saveError) ? copy.drawer.forbidden : copy.drawer.saveError}
            </StatusNotice>
          ) : null}
          {!formError && !saveError && errorCount > 0 ? (
            <p className="text-xs text-[var(--sdk-color-text-muted)]">
              {templateMessage(copy.drawer.errors, { count: String(errorCount) })}
            </p>
          ) : null}
          {!formError && !saveError && errorCount === 0 && warningCount > 0 ? (
            <p className="text-xs text-[var(--sdk-color-text-muted)]">
              {templateMessage(copy.drawer.warnings, { count: String(warningCount) })}
            </p>
          ) : null}
        </DrawerBody>
        <DrawerFooter>
          <Button disabled={saving} onClick={onClose} type="button" variant="secondary">
            {copy.drawer.close}
          </Button>
          <Button disabled={saving || !dirty} onClick={() => void handleSave()} type="button">
            {saving ? copy.drawer.saving : copy.drawer.save}
          </Button>
        </DrawerFooter>
        <ScopeResourcePickerDialog
          initialSelection={pickerInitialSelection}
          labels={pickerLabels}
          mode={kind === "payment" ? "multiple" : "single"}
          onConfirm={applyPickerSelection}
          onOpenChange={setPickerOpen}
          open={pickerOpen}
          sources={pickerSources}
        />
      </DrawerContent>
    </Drawer>
  );
}

function OfficialAccountLoginConfigPanel({
  config,
  copy,
  disabled,
  inherited,
  onChange,
}: {
  config: ApplicationOfficialAccountLoginConfig;
  copy: ApplicationCatalogMessages["integrations"];
  disabled: boolean;
  inherited: boolean;
  onChange: (config: ApplicationOfficialAccountLoginConfig | undefined) => void;
}) {
  const updateAssociation = (
    patch: Partial<ApplicationOfficialAccountLoginConfig["accountAssociation"]>,
  ) => {
    onChange({
      ...config,
      accountAssociation: { ...config.accountAssociation, ...patch },
    });
  };
  return (
    <section
      className="space-y-3 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] p-3"
      data-official-account-login-config
    >
      <div className="space-y-1">
        <h4 className="text-sm font-medium text-[var(--sdk-color-text-primary)]">
          {copy.loginConfig.title}
        </h4>
        <p className="text-xs text-[var(--sdk-color-text-muted)]">
          {copy.loginConfig.description}
        </p>
        {inherited ? (
          <p
            className="text-xs text-[var(--sdk-color-text-muted)]"
            data-login-config-inherited
          >
            {copy.loginConfig.inheritedHint}
          </p>
        ) : (
          <Button
            disabled={disabled}
            onClick={() => onChange(undefined)}
            size="sm"
            type="button"
            variant="outline"
          >
            {copy.loginConfig.useTenantDefault}
          </Button>
        )}
      </div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="official-account-login-enabled">{copy.loginConfig.enabled}</Label>
        <Switch
          checked={config.enabled}
          disabled={disabled}
          id="official-account-login-enabled"
          onCheckedChange={(enabled) => onChange({ ...config, enabled })}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="official-account-login-scope">{copy.loginConfig.scopeLabel}</Label>
        <Select
          disabled={disabled || !config.enabled}
          onValueChange={(scope) => onChange({
            ...config,
            scope: scope === "userinfo" ? "userinfo" : "base",
          })}
          value={config.scope}
        >
          <SelectTrigger id="official-account-login-scope">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="base">{copy.loginConfig.scopeBase}</SelectItem>
            <SelectItem value="userinfo">{copy.loginConfig.scopeUserinfo}</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-[var(--sdk-color-text-muted)]">
          {config.scope === "userinfo"
            ? copy.loginConfig.scopeUserinfoHint
            : copy.loginConfig.scopeBaseHint}
        </p>
      </div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="official-account-association-enabled">
          {copy.loginConfig.associationEnabled}
        </Label>
        <Switch
          checked={config.accountAssociation.enabled}
          disabled={disabled || !config.enabled}
          id="official-account-association-enabled"
          onCheckedChange={(enabled) => updateAssociation({ enabled })}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="official-account-association-channel">
          {copy.loginConfig.associationChannelLabel}
        </Label>
        <Select
          disabled={disabled || !config.enabled || !config.accountAssociation.enabled}
          onValueChange={(channel) => updateAssociation({
            channel: channel === "email" ? "email" : "phone",
          })}
          value={config.accountAssociation.channel}
        >
          <SelectTrigger id="official-account-association-channel">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="phone">{copy.loginConfig.associationChannelPhone}</SelectItem>
            <SelectItem value="email">{copy.loginConfig.associationChannelEmail}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="official-account-auto-link">{copy.loginConfig.autoLink}</Label>
        <Switch
          checked={config.accountAssociation.autoLinkVerifiedContact}
          disabled={disabled || !config.enabled || !config.accountAssociation.enabled}
          id="official-account-auto-link"
          onCheckedChange={(autoLinkVerifiedContact) => updateAssociation({
            autoLinkVerifiedContact,
          })}
        />
      </div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="official-account-require-binding">
          {copy.loginConfig.requireBinding}
        </Label>
        <Switch
          checked={config.accountAssociation.requireContactBinding}
          disabled={disabled || !config.enabled || !config.accountAssociation.enabled}
          id="official-account-require-binding"
          onCheckedChange={(requireContactBinding) => updateAssociation({
            requireContactBinding,
          })}
        />
      </div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="official-account-auto-registration">
          {copy.loginConfig.autoRegistration}
        </Label>
        <Switch
          checked={config.autoRegistrationEnabled}
          disabled={disabled || !config.enabled}
          id="official-account-auto-registration"
          onCheckedChange={(autoRegistrationEnabled) => onChange({
            ...config,
            autoRegistrationEnabled,
          })}
        />
      </div>
    </section>
  );
}

function ChannelSection({
  channelKind,
  copy,
  disabled,
  loginCheck,
  loginCheckAvailable,
  loginConfig,
  loginConfigInherited,
  messages,
  onClear,
  onLoginConfigChange,
  onOpenPicker,
  onRunLoginCheck,
  selected,
}: {
  channelKind: ChannelAccountKind;
  copy: ApplicationCatalogMessages["integrations"];
  disabled: boolean;
  loginCheck: ChannelLoginCheckState;
  loginCheckAvailable: boolean;
  loginConfig: ApplicationOfficialAccountLoginConfig;
  /** `true` when the binding has no explicit policy and inherits the tenant. */
  loginConfigInherited: boolean;
  messages: ApplicationCatalogMessages;
  onClear: (kind: ChannelAccountKind) => void;
  onLoginConfigChange: (config: ApplicationOfficialAccountLoginConfig | undefined) => void;
  onOpenPicker: () => void;
  onRunLoginCheck: () => void;
  selected: ApplicationEnvironmentIntegration["officialAccount"] | ApplicationEnvironmentIntegration["miniProgram"];
}) {
  const Icon = channelKind === "official-account" ? MessageCircle : Smartphone;
  const checking = loginCheck.status === "checking";
  const checkActionLabel = channelKind === "official-account"
    ? copy.channel.officialCheckAction
    : copy.channel.loginCheckAction;
  const checkingLabel = channelKind === "official-account"
    ? copy.channel.officialCheckChecking
    : copy.channel.loginChecking;
  const passedLabel = channelKind === "official-account"
    ? copy.channel.officialCheckPassed
    : copy.channel.loginCheckPassed;
  const failedLabel = channelKind === "official-account"
    ? copy.channel.officialCheckFailed
    : copy.channel.loginCheckFailed;
  const errorLabel = channelKind === "official-account"
    ? copy.channel.officialCheckError
    : copy.channel.loginCheckError;
  const forbiddenLabel = channelKind === "official-account"
    ? copy.channel.officialCheckForbidden
    : copy.channel.loginCheckForbidden;
  const notFoundLabel = channelKind === "official-account"
    ? copy.channel.officialCheckNotFound
    : copy.channel.loginCheckNotFound;
  const checkedAtTemplate = channelKind === "official-account"
    ? copy.channel.officialCheckAt
    : copy.channel.loginCheckAt;
  return (
    <section className="space-y-3" data-channel-kind={channelKind}>
      <h3 className="flex items-center gap-2 text-sm font-medium text-[var(--sdk-color-text-primary)]">
        <Icon className="h-4 w-4" />
        {copy.channel.currentTitle}
      </h3>
      {!selected ? (
        <p className="text-sm text-[var(--sdk-color-text-muted)]">{copy.channel.emptyCurrent}</p>
      ) : (
        <div
          className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel-muted)] px-3 py-2"
          data-channel-binding={selected.id}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-medium text-[var(--sdk-color-text-primary)]">
                {selected.displayName}
              </span>
              <span className="rounded-full border border-[var(--sdk-color-border-default)] px-2 py-0.5 text-[11px] text-[var(--sdk-color-text-muted)]">
                {providerLabel(selected.providerCode)}
              </span>
              <span className="rounded-full bg-[var(--sdk-color-brand-primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--sdk-color-brand-primary)]">
                {copy.channel.selected}
              </span>
            </div>
            <dl className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[var(--sdk-color-text-muted)]">
              {channelAccountFacts(selected, copy, messages).map((fact) => (
                <div className="flex min-w-0 items-baseline gap-1" data-channel-fact={fact.key} key={fact.key}>
                  <dt>{fact.label}:</dt>
                  <dd className="min-w-0 truncate text-[var(--sdk-color-text-secondary)]">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <Button disabled={disabled || checking} onClick={() => onClear(channelKind)} size="sm" type="button" variant="outline">
            <Trash2 className="h-3.5 w-3.5" />
            {copy.channel.clear}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={disabled || checking} onClick={onOpenPicker} type="button" variant="outline">
          <Link2 className="h-3.5 w-3.5" />
          {selected ? copy.picker.changeChannel : copy.picker.channelOpen}
        </Button>
        {loginCheckAvailable && selected ? (
          <Button
            data-channel-check={channelKind}
            data-mini-program-login-check={channelKind === "mini-program" ? "" : undefined}
            data-official-account-check={channelKind === "official-account" ? "" : undefined}
            disabled={disabled || checking}
            onClick={onRunLoginCheck}
            type="button"
            variant="outline"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {checking ? checkingLabel : checkActionLabel}
          </Button>
        ) : null}
      </div>
      {channelKind === "official-account" && selected ? (
        <OfficialAccountLoginConfigPanel
          config={loginConfig}
          copy={copy}
          disabled={disabled}
          inherited={loginConfigInherited}
          onChange={onLoginConfigChange}
        />
      ) : null}
      {checking ? (
        <p className="text-xs text-[var(--sdk-color-text-muted)]" role="status">
          {checkingLabel}
        </p>
      ) : null}
      {loginCheck.status === "ready" ? (
        <StatusNotice
          data-channel-check-result={loginCheck.result.status}
          data-mini-program-login-check-result={
            channelKind === "mini-program" ? loginCheck.result.status : undefined
          }
          data-official-account-check-result={
            channelKind === "official-account" ? loginCheck.result.status : undefined
          }
          tone={loginCheck.result.status === "succeeded" ? "success" : "danger"}
        >
          <div className="space-y-0.5">
            <p className="font-medium">
              {loginCheck.result.status === "succeeded" ? passedLabel : failedLabel}
            </p>
            {loginCheck.result.summary ? (
              <p className="text-xs leading-5">{loginCheck.result.summary}</p>
            ) : null}
            {loginCheck.result.checkedAt ? (
              <p className="text-xs text-[var(--sdk-color-text-muted)]">
                {templateMessage(checkedAtTemplate, { time: formatDateTime(loginCheck.result.checkedAt) })}
              </p>
            ) : null}
          </div>
        </StatusNotice>
      ) : null}
      {loginCheck.status === "error" ? (
        <StatusNotice tone="danger">
          {loginCheck.reason === "forbidden"
            ? forbiddenLabel
            : loginCheck.reason === "not-found"
              ? notFoundLabel
              : errorLabel}
        </StatusNotice>
      ) : null}
    </section>
  );
}

/**
 * One account fact list shared by the drawer card: AppID first, then whatever
 * the provider actually reports so an operator can tell a healthy mini program
 * from one that is disabled, unauthorized or still a test account.
 */
function channelAccountFacts(
  selected: NonNullable<ApplicationEnvironmentIntegration["miniProgram"]>,
  copy: ApplicationCatalogMessages["integrations"],
  messages: ApplicationCatalogMessages,
): ReadonlyArray<{ key: string; label: string; value: string }> {
  const facts: Array<{ key: string; label: string; value: string }> = [
    { key: "appId", label: copy.channel.appId, value: selected.appId || "-" },
  ];
  if (selected.accountType) {
    facts.push({
      key: "accountType",
      label: copy.channel.accountType,
      value: localizedAccountType(selected.accountType, copy),
    });
  }
  if (selected.authorizationStatus) {
    facts.push({
      key: "authorizationStatus",
      label: copy.channel.authStatus,
      value: localizedAuthorizationStatus(selected.authorizationStatus, copy),
    });
  }
  if (selected.status) {
    facts.push({ key: "status", label: copy.channel.status, value: statusLabel(selected.status, messages) });
  }
  if (selected.domainVerifyStatus) {
    facts.push({
      key: "domainStatus",
      label: copy.channel.domainStatus,
      value: selected.domainVerifyStatus,
    });
  }
  return facts;
}

/** Localizes the IAM `provider_account_type` vocabulary, keeping unknown values. */
function localizedAccountType(
  value: string,
  copy: ApplicationCatalogMessages["integrations"],
): string {
  const normalized = value.trim().toLowerCase();
  const known: Record<string, keyof typeof copy.channel.accountTypes> = {
    company: "enterprise",
    corporate: "enterprise",
    enterprise: "enterprise",
    government: "government",
    individual: "personal",
    media: "media",
    organization: "organization",
    personal: "personal",
    test: "test",
    test_account: "test",
  };
  const key = known[normalized];
  return key ? copy.channel.accountTypes[key] : value;
}

/** Localizes `authorization_status`, keeping unknown values. */
function localizedAuthorizationStatus(
  value: string,
  copy: ApplicationCatalogMessages["integrations"],
): string {
  const normalized = value.trim().toLowerCase();
  const known: Record<string, keyof typeof copy.channel.authorizationStatuses> = {
    authorized: "authorized",
    expired: "expired",
    pending: "unauthorized",
    revoked: "revoked",
    unauthorized: "unauthorized",
    unverified: "unauthorized",
  };
  const key = known[normalized];
  return key ? copy.channel.authorizationStatuses[key] : value;
}

/**
 * Per-environment binding overview.
 *
 * A mini program or official account is linked once per environment, so the
 * drawer shows the whole matrix before the operator pages through the selector;
 * an environment carrying unsaved edits is marked instead of silently looking
 * like the stored state.
 */
function ChannelBindingOverview({
  baseline,
  channelKind,
  drafts,
  environments,
  messages,
  onSelect,
  selectedKey,
}: {
  baseline: Record<string, ApplicationEnvironmentIntegration>;
  channelKind: ChannelAccountKind;
  drafts: Record<string, ApplicationEnvironmentIntegration>;
  environments: readonly ApplicationEnvironmentOption[];
  messages: ApplicationCatalogMessages;
  onSelect: (key: string) => void;
  selectedKey: string;
}) {
  const copy = messages.integrations.channel;
  return (
    <section className="space-y-2" data-channel-overview={channelKind}>
      <h3 className="text-sm font-medium text-[var(--sdk-color-text-primary)]">{copy.bindingsTitle}</h3>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {environments.map((environment) => {
          const integration = drafts[environment.key] ?? emptyEnvironmentIntegration();
          const bound = channelKind === "official-account"
            ? integration.officialAccount
            : integration.miniProgram;
          const unsaved = integrationFingerprint(integration)
            !== integrationFingerprint(baseline[environment.key] ?? emptyEnvironmentIntegration());
          const active = environment.key === selectedKey;
          return (
            <li key={environment.key}>
              <button
                aria-current={active ? "true" : undefined}
                className={[
                  "flex w-full min-w-0 flex-col gap-0.5 rounded-[var(--sdk-radius-control)] border px-3 py-2 text-left transition-colors",
                  active
                    ? "border-[var(--sdk-color-brand-primary)] bg-[var(--sdk-color-brand-primary-soft)]"
                    : "border-[var(--sdk-color-border-default)] hover:bg-[var(--sdk-color-surface-panel-muted)]",
                ].join(" ")}
                data-channel-overview-environment={environment.key}
                data-channel-overview-bound={bound ? "true" : "false"}
                onClick={() => onSelect(environment.key)}
                type="button"
              >
                <span className="flex items-center gap-2 text-xs text-[var(--sdk-color-text-secondary)]">
                  <span className="truncate font-medium">{environmentLabel(environment)}</span>
                  {unsaved ? (
                    <span className="rounded-full border border-[var(--sdk-color-status-warning)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--sdk-color-status-warning)]">
                      {copy.unsaved}
                    </span>
                  ) : null}
                </span>
                <span className="truncate text-xs text-[var(--sdk-color-text-muted)]">
                  {bound
                    ? `${bound.displayName}${bound.appId ? ` · ${bound.appId}` : ""}`
                    : copy.emptyCurrent}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ReadinessSection({
  copy,
  integration,
  readiness,
  surface,
}: {
  copy: ApplicationCatalogMessages["integrations"];
  integration: ApplicationEnvironmentIntegration;
  readiness: ApplicationIntegrationReadiness;
  surface: ApplicationIntegrationSurface;
}) {
  const appKindLabel = copy.appKinds[surface.id] ?? surface.appKind;
  const rows: Array<{
    key: "autoLogin" | "channel" | "checkout" | "payment";
    dimension: ApplicationIntegrationReadiness["channel"];
  }> = [
    { dimension: readiness.channel, key: "channel" },
    { dimension: readiness.payment, key: "payment" },
    { dimension: readiness.autoLogin, key: "autoLogin" },
    { dimension: readiness.checkout, key: "checkout" },
  ];
  const requirements = INTEGRATION_REQUIREMENT_ORDER.filter((requirement) => (
    requirement === "payment-account"
      ? surface.paymentApplies
      : surface.channelKinds.includes(requirement)
  ));
  return (
    <section
      className="space-y-2.5 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-3"
      data-application-integration-app-kind={surface.appKind}
      data-application-integration-readiness={surface.id}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-medium text-[var(--sdk-color-text-primary)]">
          <ShieldCheck className="h-4 w-4" />
          {copy.readiness.title}
        </h3>
        <span className="rounded-full border border-[var(--sdk-color-border-default)] px-2 py-0.5 text-[11px] text-[var(--sdk-color-text-secondary)]">
          {copy.readiness.appKind}: {appKindLabel}
        </span>
      </div>
      <p className="text-xs leading-5 text-[var(--sdk-color-text-muted)]">{copy.readiness.description}</p>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {rows.map(({ dimension, key }) => {
          const statusLabel = readinessStatusLabel(dimension.status, copy);
          const Icon = dimension.status === "ready"
            ? CheckCircle2
            : dimension.status === "incomplete"
              ? AlertTriangle
              : XCircle;
          return (
            <li
              className="flex items-center gap-2 text-xs text-[var(--sdk-color-text-secondary)]"
              data-readiness-dimension={key}
              data-readiness-status={dimension.status}
              key={key}
            >
              <Icon
                aria-hidden="true"
                className={[
                  "h-3.5 w-3.5 shrink-0",
                  dimension.status === "ready"
                    ? "text-[var(--sdk-color-status-success)]"
                    : dimension.status === "incomplete"
                      ? "text-[var(--sdk-color-status-warning)]"
                      : "text-[var(--sdk-color-text-muted)]",
                ].join(" ")}
              />
              <span className="font-medium text-[var(--sdk-color-text-primary)]">
                {copy.readiness.labels[key]}
              </span>
              <span>· {statusLabel}</span>
            </li>
          );
        })}
      </ul>
      {requirements.length > 0 ? (
        <div className="space-y-1">
          <p className="text-xs font-medium text-[var(--sdk-color-text-secondary)]">
            {copy.readiness.requirements}
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {requirements.map((requirement) => {
              const required = surface.requires.includes(requirement);
              const configured = requirementConfigured(requirement, integration);
              return (
                <li key={requirement}>
                  <span
                    className={[
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]",
                      configured
                        ? "border-[var(--sdk-color-status-success)] text-[var(--sdk-color-status-success)]"
                        : "border-[var(--sdk-color-border-default)] text-[var(--sdk-color-text-muted)]",
                    ].join(" ")}
                    data-requirement={requirement}
                    data-requirement-configured={configured ? "true" : "false"}
                    data-requirement-level={required ? "required" : "recommended"}
                  >
                    {configured ? <Check className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                    {copy.requirements[requirement]}
                    <span className="opacity-70">
                      · {required ? copy.readiness.required : copy.readiness.recommended}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function requirementConfigured(
  requirement: IntegrationRequirementKey,
  integration: ApplicationEnvironmentIntegration,
): boolean {
  switch (requirement) {
    case "official-account":
      return Boolean(integration.officialAccount);
    case "mini-program":
      return Boolean(integration.miniProgram);
    case "payment-account":
      return false;
  }
}

function readinessStatusLabel(
  status: ApplicationIntegrationReadinessStatus,
  copy: ApplicationCatalogMessages["integrations"],
): string {
  return copy.readiness.statuses[status];
}

function buildPickerSources(input: {
  channelItems: readonly ApplicationChannelAccountOption[];
  kind: ApplicationIntegrationKind;
  messages: ApplicationCatalogMessages;
  service: ApplicationIntegrationService;
}): readonly ScopeResourcePickerSource[] {
  const { channelItems, kind, messages, service } = input;
  const copy = messages.integrations.picker;
  const scopes: readonly IntegrationAccountScope[] = ["personal", "organization", "tenant"];
  return scopes.map((scope) => ({
    scope,
    label: copy.scopes[scope],
    description: copy.scopeDescriptions[scope],
    load: async (query) => {
      const channelKind = kind === "mini-program" ? "mini-program" : "official-account";
      if (service.loadChannelAccountPage) {
        const page = await service.loadChannelAccountPage(channelKind, scope, query);
        return toPickerPage(page, (option) => channelOptionToPickerItem(option, messages));
      }
      return localPickerPage(channelItems, scope, query, (option) => channelOptionToPickerItem(option, messages), (option) => [
        option.displayName,
        option.appId,
        option.providerCode,
        option.accountType ?? "",
      ]);
    },
  }));
}

function toPickerPage<T>(
  page: { items: readonly T[]; hasMore: boolean; nextCursor?: string },
  mapItem: (item: T) => ScopeResourcePickerItem,
): ScopeResourcePickerPage {
  return {
    items: page.items.map(mapItem),
    hasMore: page.hasMore,
    ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}),
  };
}

// Local fallback paging over already-loaded option arrays (used only when
// the service exposes no server page loader). The continuation token is
// opaque to the picker UI — a base64url-encoded internal offset — never a
// bare numeric-offset cursor (PAGINATION_SPEC §2.4/§3).
function encodeLocalPickerCursor(offset: number): string {
  return btoa(String(offset)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function decodeLocalPickerCursor(cursor?: string): number {
  if (!cursor) return 0;
  try {
    const standard = cursor.replaceAll("-", "+").replaceAll("_", "/");
    const padded = standard.padEnd(Math.ceil(standard.length / 4) * 4, "=");
    const value = Number(atob(padded));
    return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  } catch {
    return 0;
  }
}

function localPickerPage<T extends { scope?: IntegrationAccountScope }>(
  items: readonly T[],
  scope: IntegrationAccountScope,
  query: { search: string; cursor?: string; pageSize: number },
  mapItem: (item: T) => ScopeResourcePickerItem,
  searchValues: (item: T) => readonly string[],
): ScopeResourcePickerPage {
  const fromIndex = decodeLocalPickerCursor(query.cursor);
  const needle = query.search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if ((item.scope ?? "tenant") !== scope) {
      return false;
    }
    return !needle || searchValues(item).some((value) => value.toLowerCase().includes(needle));
  });
  const pageItems = filtered.slice(fromIndex, fromIndex + query.pageSize);
  const nextOffset = fromIndex + pageItems.length;
  return {
    items: pageItems.map(mapItem),
    hasMore: nextOffset < filtered.length,
    ...(nextOffset < filtered.length ? { nextCursor: encodeLocalPickerCursor(nextOffset) } : {}),
  };
}

function channelOptionToPickerItem(
  option: ApplicationChannelAccountOption,
  messages: ApplicationCatalogMessages,
): ScopeResourcePickerItem {
  return {
    id: option.id,
    scope: option.scope ?? "tenant",
    label: option.displayName,
    description: [providerLabel(option.providerCode), option.accountType].filter(Boolean).join(" · "),
    meta: option.appId || option.id,
    ...(option.enabled ? {} : { badge: messages.integrations.channel.disabled, badgeTone: "danger" as const }),
    disabled: !option.enabled,
    payload: option,
  };
}

function channelBindingToPickerItem(
  binding: NonNullable<ApplicationEnvironmentIntegration["officialAccount"]>,
  messages: ApplicationCatalogMessages,
): ScopeResourcePickerItem {
  return {
    id: binding.id,
    scope: "tenant",
    label: binding.displayName,
    description: providerLabel(binding.providerCode),
    meta: binding.appId || binding.id,
    ...(binding.enabled ? {} : { badge: messages.integrations.channel.disabled, badgeTone: "danger" as const }),
  };
}

function asChannelOption(value: unknown): ApplicationChannelAccountOption | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  return typeof record.id === "string" && typeof record.appId === "string" && typeof record.kind === "string"
    ? (value as ApplicationChannelAccountOption)
    : undefined;
}

function ValidationNotice({
  copy,
  issues,
  tone,
}: {
  copy: ApplicationCatalogMessages["integrations"];
  issues: readonly ApplicationIntegrationIssue[];
  tone: "danger" | "warning";
}) {
  const unique = dedupeIssues(issues);
  return (
    <StatusNotice role="alert" tone={tone}>
      <div className="space-y-1">
        <p className="flex items-center gap-2 text-sm font-medium">
          <AlertTriangle className="h-4 w-4" />
          {tone === "danger"
            ? templateMessage(copy.drawer.errors, { count: String(unique.filter((issue) => issue.severity === "error").length) })
            : templateMessage(copy.drawer.warnings, { count: String(unique.length) })}
        </p>
        <ul className="list-disc space-y-1 pl-5 text-xs leading-5">
          {unique.map((issue) => (
            <li key={`${issue.code}:${JSON.stringify(issue.params ?? {})}`}>
              {localizeIssue(issue, copy)}
            </li>
          ))}
        </ul>
      </div>
    </StatusNotice>
  );
}

function localizeIssue(
  issue: ApplicationIntegrationIssue,
  copy: ApplicationCatalogMessages["integrations"],
): string {
  const templateText = copy.validation[issue.code as ApplicationIntegrationIssueCode];
  if (!templateText) {
    return issue.code;
  }
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(issue.params ?? {})) {
    if (key === "surface") {
      params.surface = copy.appKinds[value as ApplicationIntegrationSurface["id"]] ?? value;
      continue;
    }
    if (key === "requirement") {
      params.requirement = copy.requirements[value as IntegrationRequirementKey] ?? value;
      continue;
    }
    params[key] = value;
  }
  return templateMessage(templateText, params);
}

function dedupeIssues(issues: readonly ApplicationIntegrationIssue[]): ApplicationIntegrationIssue[] {
  const seen = new Set<string>();
  const unique: ApplicationIntegrationIssue[] = [];
  for (const issue of issues) {
    const key = `${issue.code}:${JSON.stringify(issue.params ?? {})}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    unique.push(issue);
  }
  return unique;
}

/**
 * `true` when every catalog the draft actually references has loaded.
 *
 * Validation resolves the accounts a draft references (channel and payment
 * accounts) against their catalogs; a catalog the draft does not reference is
 * irrelevant. Requiring all three would let an unrelated outage silently
 * suppress findings — exactly how a broken mini program binding becomes
 * invisible.
 */
function isValidationReady(input: {
  bindings: "loading" | "ready" | "error";
  integration: ApplicationEnvironmentIntegration;
  miniProgram: CatalogState<ApplicationChannelAccountOption>;
  official: CatalogState<ApplicationChannelAccountOption>;
}): boolean {
  if (input.bindings === "loading") {
    return false;
  }
  const { integration } = input;
  // Either channel kind may still be bound on a legacy row, so both catalogs
  // are needed before any channel account can be resolved.
  if (
    (integration.officialAccount || integration.miniProgram)
    && (input.official.status !== "ready" || input.miniProgram.status !== "ready")
  ) {
    return false;
  }
  return true;
}

function isForbiddenError(error: unknown): boolean {
  return Number((error as { status?: unknown; statusCode?: unknown } | null)?.status
    ?? (error as { statusCode?: unknown } | null)?.statusCode) === 403;
}

function catalogFailureMessage(
  error: unknown,
  copy: ApplicationCatalogMessages["integrations"],
): string {
  const status = Number((error as { status?: unknown; statusCode?: unknown } | null)?.status
    ?? (error as { statusCode?: unknown } | null)?.statusCode);
  if (status === 403) {
    return copy.drawer.forbidden;
  }
  if (status === 404 || status === 501) {
    return copy.drawer.unavailable;
  }
  return copy.drawer.loadError;
}

function preferredEnvironmentKey(
  environments: readonly ApplicationEnvironmentOption[],
  current: string,
  fallback: string | undefined,
): string {
  if (current && environments.some((environment) => environment.key === current)) {
    return current;
  }
  const normalizedFallback = fallback?.trim().toLowerCase();
  if (normalizedFallback && environments.some((environment) => environment.key === normalizedFallback)) {
    return normalizedFallback;
  }
  return environments[0]?.key ?? "";
}

function compareEnvironmentOptions(
  left: ApplicationEnvironmentOption,
  right: ApplicationEnvironmentOption,
): number {
  const order: Record<string, number> = { DEVELOPMENT: 0, STAGING: 1, PRODUCTION: 2 };
  return (order[(left.level ?? "").toUpperCase()] ?? 3) - (order[(right.level ?? "").toUpperCase()] ?? 3)
    || left.key.localeCompare(right.key);
}

function environmentLabel(environment: ApplicationEnvironmentOption): string {
  const base = environment.name?.trim() || environment.key;
  return environment.level ? `${base} · ${environment.level}` : base;
}

function paymentEnvironmentLabel(environment: string, messages: ApplicationCatalogMessages): string {
  const normalized = environment.trim().toLowerCase();
  if (normalized === "development" || normalized === "sandbox" || normalized === "production") {
    return messages.integrations.paymentEnvironments[normalized];
  }
  return environment;
}

function paymentStatusLabel(status: string, messages: ApplicationCatalogMessages): string {
  const normalized = status.trim().toLowerCase();
  const labels = messages.integrations.paymentStatuses as Record<string, string>;
  return labels[normalized] ?? labels.unknown;
}

function statusLabel(status: string, messages: ApplicationCatalogMessages): string {
  const normalized = status.trim().toLowerCase();
  const labels = messages.statuses as Record<string, string>;
  return labels[normalized] ?? status;
}

function providerLabel(providerCode: string): string {
  const normalized = providerCode.trim().toLowerCase();
  switch (normalized) {
    case "wechat_pay":
      return "WeChat Pay";
    case "wechat":
    case "wechat_official_account":
      return "WeChat";
    case "wechat_mini_program":
      return "WeChat Mini Program";
    case "alipay":
      return "Alipay";
    case "stripe":
      return "Stripe";
    case "apple_pay":
      return "Apple Pay";
    case "google_pay":
      return "Google Pay";
    case "sandbox":
      return "Sandbox";
    default:
      return providerCode || "-";
  }
}

function kindKey(kind: ApplicationIntegrationKind): "miniProgram" | "officialAccount" | "payment" {
  if (kind === "official-account") {
    return "officialAccount";
  }
  return kind === "mini-program" ? "miniProgram" : "payment";
}

function integrationFingerprint(integration: ApplicationEnvironmentIntegration): string {
  return JSON.stringify({
    officialAccount: integration.officialAccount?.id ?? "",
    miniProgram: integration.miniProgram?.id ?? "",
  });
}
