import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  UpstreamAccountGroup,
  UpstreamAccountGroupModelListEntry,
  UpstreamResourceCatalogResponse,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { errorMessageI18n, InlineError, Modal, resolveGroupDisplayName } from './components';
import { ModelSupportEditor } from './modelSupportEditor';
import { normalizeSupportedModelEntries } from './modelSupport';
import { upstreamService } from './upstreamService';

/**
 * Standalone supported-model editor for one account group.
 *
 * The group edit form already embeds the same editor, but operators often only
 * need to adjust the allow-list. Saving here updates the allow-list plus its
 * derived `supportedVendors` / `supportedModels` mirrors without requiring a
 * full group form edit.
 */
export function GroupSupportedModelsModal({
  group,
  onSaved,
  onClose,
}: {
  group: UpstreamAccountGroup;
  onSaved: (group: UpstreamAccountGroup) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [entries, setEntries] = useState<UpstreamAccountGroupModelListEntry[]>(() =>
    normalizeSupportedModelEntries(
      group.modelWhitelist && group.modelWhitelist.length > 0
        ? group.modelWhitelist
        : (group.supportedModels ?? []),
    ));
  const [catalog, setCatalog] = useState<UpstreamResourceCatalogResponse | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void upstreamService.fetchResourceCatalog()
      .then((value) => {
        if (!cancelled && value && Array.isArray(value.resources)) setCatalog(value);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const availableVendors = useMemo(() => {
    const labels = new Map<string, string>();
    for (const resource of catalog?.resources.filter((entry) => entry.resourceType === 'vendor') ?? []) {
      if (resource.vendorCode) labels.set(resource.vendorCode, `${resource.displayName} (${resource.vendorCode})`);
    }
    for (const entry of entries) {
      if (entry.vendorCode && !labels.has(entry.vendorCode)) labels.set(entry.vendorCode, entry.vendorCode);
    }
    return [...labels.entries()].map(([vendorCode, label]) => ({ vendorCode, label }));
  }, [catalog, entries]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const normalized = normalizeSupportedModelEntries(entries);
      const updated = await upstreamService.accountGroups.update(group, {
        supportedVendors: [...new Set(
          normalized.map((entry) => entry.vendorCode.trim()).filter(Boolean),
        )],
        supportedModels: normalized,
        modelWhitelist: normalized,
      });
      onSaved(updated);
      onClose();
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={t('admin.upstream.accountGroup.supportedModels.modalTitle')}
      description={resolveGroupDisplayName(group, i18n.language)}
      size="2xl"
      busy={saving || catalogLoading}
      submitLabel={t('admin.upstream.accountGroup.supportedModels.save')}
      onSubmit={(event) => void save(event)}
      onClose={onClose}
    >
      <div className="grid gap-3">
        <InlineError message={error} />
        {catalogLoading ? (
          <p className="py-8 text-center text-sm text-slate-500">{t('admin.upstream.common.status.loading')}</p>
        ) : (
          <ModelSupportEditor
            entries={entries}
            vendors={availableVendors}
            groupType={group.groupType}
            onChange={setEntries}
          />
        )}
      </div>
    </Modal>
  );
}
