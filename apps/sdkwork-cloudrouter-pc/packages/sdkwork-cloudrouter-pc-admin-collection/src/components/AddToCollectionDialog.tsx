import { useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  CollectionService,
  collectionKindCapabilityTypes,
  isCapabilityAllowedForCollectionKind,
  type AdminCollection,
  type CollectionCapabilityType,
} from '../collectionService';
import {
  CollectionKindBadge,
  PublishStatusBadge,
} from '../collectionUi';

/**
 * One catalog capability the operator wants to file into a collection.
 *
 * The dialog never invents identity: the caller passes the owning catalog's own
 * key (`packageKey`, `server_key`, `pluginKey`, or `agentId`) plus the display
 * name it already shows in its own list, so a collection row reads the same in
 * both consoles.
 */
export interface AddToCollectionCandidate {
  capabilityType: CollectionCapabilityType;
  capabilityKey: string;
  capabilityName: string;
  capabilityVersion?: string;
  capabilityIconRef?: string;
}

export interface AddToCollectionLabels {
  title: (name: string) => string;
  description: string;
  searchLabel: string;
  searchPlaceholder: string;
  empty: string;
  noResults: string;
  loading: string;
  incompatible: string;
  alreadyMember: string;
  cancel: string;
  confirm: string;
  saving: string;
  added: (collectionName: string) => string;
  present: (collectionName: string) => string;
}

export interface AddToCollectionDialogProps {
  candidate: AddToCollectionCandidate;
  labels: AddToCollectionLabels;
  onClose: () => void;
  onAdded: (collection: AdminCollection, added: boolean) => void;
}

const PAGE_SIZE = 200;

const INPUT_CLASS =
  'w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500';

/**
 * Pick a collection and append one capability to it.
 *
 * Only collections that admit this capability's kind are selectable: a
 * single-kind collection of another kind would be rejected by the backend, so
 * it is shown as an explained, disabled row instead of a failing action. The
 * dialog owns its own loading and save state so the hosting list page keeps its
 * table interactive behind it.
 */
export function AddToCollectionDialog({
  candidate,
  labels,
  onClose,
  onAdded,
}: AddToCollectionDialogProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [keyword, setKeyword] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    CollectionService.listCollections({ page: 1, pageSize: PAGE_SIZE })
      .then((result) => {
        if (!cancelled) {
          setCollections(result.items);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setLoadError(cause instanceof Error ? cause.message : String(cause));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || saving) {
        return;
      }
      event.preventDefault();
      onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, saving]);

  const visible = useMemo(() => {
    const needle = keyword.trim().toLowerCase();
    if (!needle) {
      return collections;
    }
    return collections.filter((collection) =>
      collection.name.toLowerCase().includes(needle)
      || collection.collectionKey.toLowerCase().includes(needle),
    );
  }, [collections, keyword]);

  const selected = visible.find((collection) => collection.id === selectedId) ?? null;
  const selectedIsCompatible = selected !== null
    && isCapabilityAllowedForCollectionKind(selected.collectionKind, candidate.capabilityType);

  async function submit() {
    if (!selected || !selectedIsCompatible || saving) {
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const result = await CollectionService.appendCollectionItem(selected.id, {
        capabilityType: candidate.capabilityType,
        capabilityKey: candidate.capabilityKey,
        capabilityName: candidate.capabilityName,
        capabilityVersion: candidate.capabilityVersion ?? '',
        capabilityIconRef: candidate.capabilityIconRef ?? '',
        config: {},
        enabled: true,
      });
      onAdded(result.collection, result.added);
    } catch (cause: unknown) {
      setSaveError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[85vh] w-full max-w-xl flex-col gap-4 overflow-hidden rounded-lg border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
        data-admin-add-to-collection
      >
        <header className="flex flex-col gap-1">
          <h2 id={titleId} className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            {labels.title(candidate.capabilityName)}
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{labels.description}</p>
        </header>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={`${titleId}-search`}
            className="text-xs font-medium text-zinc-500 dark:text-zinc-400"
          >
            {labels.searchLabel}
          </label>
          <input
            id={`${titleId}-search`}
            type="search"
            className={INPUT_CLASS}
            placeholder={labels.searchPlaceholder}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            data-admin-collection-picker-search
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-zinc-200 dark:border-zinc-800">
          {loading ? (
            <p className="p-4 text-sm text-zinc-500 dark:text-zinc-400">{labels.loading}</p>
          ) : loadError ? (
            <p role="alert" className="p-4 text-sm text-red-600 dark:text-red-400">
              {loadError}
            </p>
          ) : visible.length === 0 ? (
            <p className="p-4 text-sm text-zinc-500 dark:text-zinc-400">
              {collections.length === 0 ? labels.empty : labels.noResults}
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
              {visible.map((collection) => {
                const compatible = isCapabilityAllowedForCollectionKind(
                  collection.collectionKind,
                  candidate.capabilityType,
                );
                return (
                  <li key={collection.id}>
                    <label
                      className={
                        compatible
                          ? 'flex cursor-pointer items-start gap-3 p-3 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                          : 'flex cursor-not-allowed items-start gap-3 p-3 opacity-60'
                      }
                    >
                      <input
                        type="radio"
                        name={`${titleId}-collection`}
                        className="mt-1"
                        value={collection.id}
                        checked={collection.id === selectedId}
                        disabled={!compatible || saving}
                        onChange={() => setSelectedId(collection.id)}
                      />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {collection.name}
                          </span>
                          <CollectionKindBadge kind={collection.collectionKind} />
                          <PublishStatusBadge status={collection.publishStatus} />
                        </span>
                        <span className="truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
                          {collection.collectionKey}
                        </span>
                        {collection.categoryName ? (
                          <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                            {collection.categoryName}
                          </span>
                        ) : null}
                        {compatible ? null : (
                          <span className="text-xs text-amber-600 dark:text-amber-400">
                            {labels.incompatible}
                          </span>
                        )}
                        {compatible && containsCapability(collection, candidate) ? (
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                            {labels.alreadyMember}
                          </span>
                        ) : null}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {saveError ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {saveError}
          </p>
        ) : null}

        <footer className="flex items-center justify-end gap-2">
          <button
            type="button"
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            onClick={onClose}
            disabled={saving}
          >
            {labels.cancel}
          </button>
          <button
            type="button"
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            onClick={() => void submit()}
            disabled={!selectedIsCompatible || saving}
            data-admin-collection-picker-confirm
          >
            {saving ? labels.saving : labels.confirm}
          </button>
        </footer>
      </div>
    </div>
  );
}

/**
 * Whether a collection already carries this capability.
 *
 * The row says so before the write so an operator does not expect a duplicate;
 * the append itself is idempotent, so this is presentation only.
 */
function containsCapability(
  collection: AdminCollection,
  candidate: AddToCollectionCandidate,
): boolean {
  return collection.items.some(
    (item) => item.capabilityType === candidate.capabilityType
      && item.capabilityKey === candidate.capabilityKey,
  );
}

/** Capability types a picker may offer for one collection kind. */
export function addableCapabilityTypes(kind: AdminCollection['collectionKind']): CollectionCapabilityType[] {
  return [...collectionKindCapabilityTypes(kind)];
}
