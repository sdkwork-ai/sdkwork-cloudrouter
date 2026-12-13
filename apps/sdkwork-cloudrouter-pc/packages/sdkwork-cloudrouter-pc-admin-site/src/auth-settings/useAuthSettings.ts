import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getLoadErrorMessage } from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  fetchCloudRouterAuthSettings,
  loadCloudRouterAuthQrAccounts,
  updateCloudRouterAuthSettings,
} from '../AuthSettingsService';
import {
  findAuthSettingsSectionIssue,
  toAuthSettingsForm,
  toAuthSettingsSectionRequest,
} from './authSettingsForm';
import {
  AUTH_SETTINGS_FORM_SECTIONS,
  DEFAULT_AUTH_SETTINGS_FORM,
  EMPTY_QR_ACCOUNT_CATALOG,
  type AuthSettingsForm,
  type AuthSettingsFormSection,
  type AuthSettingsFormUpdate,
  type AuthSettingsTabId,
  type QrAccountCatalogState,
} from './authSettingsModel';

export type AuthSettingsController = {
  form: AuthSettingsForm;
  loading: boolean;
  saving: boolean;
  loadError: string | null;
  saveError: string | null;
  saveSuccess: string | null;
  catalog: QrAccountCatalogState;
  /** Form sections with unsaved edits, in tab order. */
  dirtySections: readonly AuthSettingsFormSection[];
  updateForm: AuthSettingsFormUpdate;
  reload: () => void;
  reloadCatalog: () => void;
  save: () => void;
};

/**
 * Loads, edits, and saves the authentication settings snapshot.
 *
 * Saves are tab-scoped: only the sections with unsaved edits travel to the
 * PATCH endpoint, and the response (the merged snapshot) replaces the form so
 * every tab shows the persisted state after a save.
 */
export function useAuthSettings(): AuthSettingsController {
  const { t } = useTranslation();
  const [form, setForm] = useState<AuthSettingsForm>(DEFAULT_AUTH_SETTINGS_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<QrAccountCatalogState>(EMPTY_QR_ACCOUNT_CATALOG);
  const [dirtyTabs, setDirtyTabs] = useState<ReadonlySet<AuthSettingsTabId>>(() => new Set());

  const loadSettings = useCallback(async (isActive: () => boolean = () => true) => {
    setLoading(true);
    setLoadError(null);
    try {
      const record = await fetchCloudRouterAuthSettings();
      if (isActive()) {
        setForm(toAuthSettingsForm(record));
        setDirtyTabs(new Set());
      }
    } catch (error) {
      if (isActive()) {
        setLoadError(errorMessage(error, t('admin.authSettings.errors.loadFallback'), t));
      }
    } finally {
      if (isActive()) {
        setLoading(false);
      }
    }
  }, [t]);

  const loadCatalog = useCallback(async (isActive: () => boolean = () => true) => {
    setCatalog((current) => ({ ...current, status: 'loading', error: undefined }));
    try {
      const accounts = await loadCloudRouterAuthQrAccounts();
      if (isActive()) {
        setCatalog({
          status: 'ready',
          officialAccounts: [...accounts.officialAccounts],
          miniPrograms: [...accounts.miniPrograms],
        });
      }
    } catch (error) {
      if (isActive()) {
        setCatalog({
          status: 'error',
          officialAccounts: [],
          miniPrograms: [],
          error: errorMessage(error, t('admin.authSettings.errors.qrAccountsFallback'), t),
        });
      }
    }
  }, [t]);

  useEffect(() => {
    let active = true;
    void loadSettings(() => active);
    void loadCatalog(() => active);
    return () => {
      active = false;
    };
  }, [loadCatalog, loadSettings]);

  const updateForm = useCallback<AuthSettingsFormUpdate>((tab, updater, extraTabs = []) => {
    setForm(updater);
    setDirtyTabs((current) => {
      const next = new Set(current);
      next.add(tab);
      for (const extra of extraTabs) {
        next.add(extra);
      }
      return next;
    });
    setSaveError(null);
    setSaveSuccess(null);
  }, []);

  const dirtySections = useMemo(
    () => AUTH_SETTINGS_FORM_SECTIONS.filter((section) => dirtyTabs.has(section)),
    [dirtyTabs],
  );

  const reload = useCallback(() => {
    setSaveError(null);
    setSaveSuccess(null);
    void loadSettings();
    void loadCatalog();
  }, [loadCatalog, loadSettings]);

  const save = useCallback(() => {
    const sections = AUTH_SETTINGS_FORM_SECTIONS.filter((section) => dirtyTabs.has(section));
    if (sections.length === 0) {
      return;
    }
    setSaveError(null);
    setSaveSuccess(null);
    const issue = findAuthSettingsSectionIssue(form, sections);
    if (issue) {
      setSaveError(t(issue.key, issue.options));
      return;
    }
    void (async () => {
      setSaving(true);
      try {
        const saved = await updateCloudRouterAuthSettings(
          toAuthSettingsSectionRequest(form, sections),
        );
        setForm(toAuthSettingsForm(saved));
        setDirtyTabs((current) => {
          const remaining = new Set(current);
          for (const section of sections) {
            remaining.delete(section);
          }
          return remaining;
        });
        setSaveSuccess(t('admin.authSettings.messages.saved'));
      } catch (error) {
        setSaveError(errorMessage(error, t('admin.authSettings.errors.saveFallback'), t));
      } finally {
        setSaving(false);
      }
    })();
  }, [dirtyTabs, form, t]);

  return {
    form,
    loading,
    saving,
    loadError,
    saveError,
    saveSuccess,
    catalog,
    dirtySections,
    updateForm,
    reload,
    reloadCatalog: () => void loadCatalog(),
    save,
  };
}

function errorMessage(
  error: unknown,
  fallback: string,
  t?: (key: string, options?: { defaultValue?: string } & Record<string, unknown>) => string,
): string {
  return getLoadErrorMessage(error, fallback, t);
}
