import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import {
  AddToCollectionDialog,
  type AddToCollectionCandidate,
} from '@sdkwork/cloudrouter-pc-admin-collection';

/**
 * Per-kind curated placement wiring for one capability catalog row.
 *
 * "Set featured" and "add to collection" are placements, not catalog edits: the
 * featured shelf and the collection catalog each belong to a different admin
 * package (and, for Skill/MCP/plugin/agent, to a different sibling console). The
 * catalog page therefore renders a host-supplied action slot per row, and this
 * module owns the two presentations that slot can hold so every capability kind
 * gets the same behaviour:
 *
 * - {@link CuratedRowActions} renders "add to collection" itself (the collection
 *   catalog and its transport live in this console) and delegates the featured
 *   half to the kind's own shelf owner.
 * - {@link FeaturedPlacementButton} is the featured half: it opens the shelf
 *   picker for one capability kind and appends the row without disturbing the
 *   shelf's existing members.
 */
export interface CapabilityRowIdentity {
  capabilityName: string;
  capabilityKey: string;
  capabilityVersion?: string;
  capabilityIconRef?: string;
}

export interface FeaturedShelfOption {
  shelfCode: string;
  title: string;
  memberCount: number;
  alreadyContains: boolean;
}

/**
 * One capability kind's featured-shelf port.
 *
 * The bundle supplies list/append for its own shelf scope, so the console never
 * reaches into another package's transport for this and a kind that has no
 * shelf (or a deployment that has them disabled) simply renders no button.
 */
export interface FeaturedShelfPort {
  kindLabel: string;
  listShelves: (capability: CapabilityRowIdentity) => Promise<FeaturedShelfOption[]>;
  appendToShelf: (
    shelfCode: string,
    capability: CapabilityRowIdentity,
  ) => Promise<{ alreadyPresent: boolean; shelfTitle: string }>;
}

export interface CuratedRowActionsProps {
  capabilityType: AddToCollectionCandidate['capabilityType'];
  capability: CapabilityRowIdentity;
  featured?: FeaturedShelfPort;
  /**
   * How the two placement actions are presented.
   *
   * `inline` keeps them as standalone buttons, for a surface whose row still
   * has room. `menu` renders them as stacked commands so a catalog page can
   * place them inside its own row overflow menu and keep only edit and the
   * lifecycle toggle as permanent buttons.
   */
  presentation?: 'inline' | 'menu';
}

const SECONDARY_BUTTON_CLASS =
  'rounded-md border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800';

/**
 * Command styling inside a catalog row's overflow menu.
 *
 * Deliberately duplicated from the row-menu component each capability admin
 * package ships: this console and those packages are separate repositories, so
 * a shared import would mean a new cross-repository dependency. The class
 * string is the visual contract — a placement action has to look exactly like
 * the package-owned command rendered next to it in the same panel.
 */
const MENU_ITEM_CLASS =
  'flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 disabled:cursor-not-allowed disabled:opacity-50 dark:text-zinc-200 dark:hover:bg-zinc-800';

/**
 * The two curated-placement actions for one catalog row.
 *
 * Both are additive placements, so neither is disabled by the row's own state:
 * an operator can file a capability into a collection and onto a shelf without
 * touching the capability itself.
 */
export function CuratedRowActions({
  capabilityType,
  capability,
  featured,
  presentation = 'inline',
}: CuratedRowActionsProps): ReactNode {
  const { t } = useTranslation();
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [featuredOpen, setFeaturedOpen] = useState(false);
  const actionClass = presentation === 'menu' ? MENU_ITEM_CLASS : SECONDARY_BUTTON_CLASS;

  return (
    <>
      {featured ? (
        <button
          type="button"
          className={actionClass}
          onClick={() => setFeaturedOpen(true)}
          data-admin-row-action="set-featured"
        >
          {t('admin.collections.actions.setFeatured', 'Set featured')}
        </button>
      ) : null}
      <button
        type="button"
        className={actionClass}
        onClick={() => setCollectionOpen(true)}
        data-admin-row-action="add-to-collection"
      >
        {t('admin.collections.actions.addToCollection', 'Add to collection')}
      </button>
      {collectionOpen ? (
        <AddToCollectionDialog
          candidate={{
            capabilityType,
            capabilityKey: capability.capabilityKey,
            capabilityName: capability.capabilityName,
            ...(capability.capabilityVersion === undefined
              ? {}
              : { capabilityVersion: capability.capabilityVersion }),
            ...(capability.capabilityIconRef === undefined
              ? {}
              : { capabilityIconRef: capability.capabilityIconRef }),
          }}
          labels={{
            title: (name) => t('admin.collections.addToCollection.title', 'Add {{name}} to a collection', { name }),
            description: t(
              'admin.collections.addToCollection.description',
              'Pick a collection that accepts this capability kind. The capability is appended after its existing items.',
            ),
            searchLabel: t('admin.collections.addToCollection.searchLabel', 'Search collections'),
            searchPlaceholder: t(
              'admin.collections.addToCollection.searchPlaceholder',
              'name or collection key',
            ),
            empty: t(
              'admin.collections.addToCollection.empty',
              'No collections yet. Create one on the Collections page first.',
            ),
            noResults: t('admin.collections.addToCollection.noResults', 'No collection matches this keyword.'),
            loading: t('admin.collections.addToCollection.loading', 'Loading collections…'),
            incompatible: t(
              'admin.collections.addToCollection.incompatible',
              'This collection does not accept that capability kind.',
            ),
            alreadyMember: t(
              'admin.collections.addToCollection.alreadyMember',
              'Already in this collection.',
            ),
            cancel: t('admin.collections.actions.cancel', 'Cancel'),
            confirm: t('admin.collections.addToCollection.confirm', 'Add to collection'),
            saving: t('admin.collections.addToCollection.saving', 'Adding…'),
            added: (collectionName) => t(
              'admin.collections.addToCollection.added',
              'Added to {{collectionName}}.',
              { collectionName },
            ),
            present: (collectionName) => t(
              'admin.collections.addToCollection.present',
              '{{collectionName}} already holds this capability.',
              { collectionName },
            ),
          }}
          onClose={() => setCollectionOpen(false)}
          onAdded={(collection, added) => {
            setCollectionOpen(false);
            setNotice(
              added
                ? t('admin.collections.addToCollection.added', 'Added to {{collectionName}}.', {
                    collectionName: collection.name,
                  })
                : t('admin.collections.addToCollection.present', '{{collectionName}} already holds this capability.', {
                    collectionName: collection.name,
                  }),
            );
          }}
        />
      ) : null}
      {featured && featuredOpen ? (
        <FeaturedShelfPickerDialog
          capability={capability}
          port={featured}
          onClose={() => setFeaturedOpen(false)}
          onPlaced={(message) => {
            setFeaturedOpen(false);
            setNotice(message);
          }}
        />
      ) : null}
      {notice ? (
        <p
          role="status"
          className={
            presentation === 'menu'
              ? 'px-2.5 pb-1 text-xs text-emerald-600 dark:text-emerald-400'
              : 'text-xs text-emerald-600 dark:text-emerald-400'
          }
        >
          {notice}
        </p>
      ) : null}
    </>
  );
}

interface FeaturedShelfPickerDialogProps {
  capability: CapabilityRowIdentity;
  port: FeaturedShelfPort;
  onClose: () => void;
  onPlaced: (message: string) => void;
}

/**
 * Pick a featured shelf of the row's own capability kind and append the row.
 *
 * The shelf always carries its whole member set, so placing one capability
 * means replaying the current members and adding this one: the port does that,
 * which keeps this dialog free of shelf-command details.
 */
function FeaturedShelfPickerDialog({
  capability,
  port,
  onClose,
  onPlaced,
}: FeaturedShelfPickerDialogProps) {
  const { t } = useTranslation();
  const [shelves, setShelves] = useState<FeaturedShelfOption[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    setShelves(null);
    port
      .listShelves(capability)
      .then(setShelves)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause)));
  }, [capability, port]);

  // Load once on mount; the retry button below reuses the same call.
  useEffect(() => {
    load();
  }, [load]);

  async function place(shelfCode: string) {
    setBusyCode(shelfCode);
    setError(null);
    try {
      const result = await port.appendToShelf(shelfCode, capability);
      onPlaced(
        result.alreadyPresent
          ? t('admin.collections.featured.alreadyPresent', '{{shelf}} already features this item.', {
              shelf: result.shelfTitle,
            })
          : t('admin.collections.featured.placed', 'Added to the featured shelf “{{shelf}}”.', {
              shelf: result.shelfTitle,
            }),
      );
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusyCode(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && busyCode === null) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('admin.collections.featured.title', 'Set featured for {{name}}', {
          name: capability.capabilityName,
        })}
        className="flex max-h-[85vh] w-full max-w-lg flex-col gap-4 overflow-hidden rounded-lg border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
        data-admin-featured-picker
      >
        <header className="flex flex-col gap-1">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            {t('admin.collections.featured.title', 'Set featured for {{name}}', {
              name: capability.capabilityName,
            })}
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {t(
              'admin.collections.featured.description',
              'Pick a {{kind}} featured shelf. The item is appended after the shelf’s existing members.',
              { kind: port.kindLabel },
            )}
          </p>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-zinc-200 dark:border-zinc-800">
          {error ? (
            <div className="flex flex-col items-start gap-2 p-4">
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {error}
              </p>
              <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={load}>
                {t('admin.collections.actions.refresh', 'Refresh')}
              </button>
            </div>
          ) : shelves === null ? (
            <p className="p-4 text-sm text-zinc-500 dark:text-zinc-400">
              {t('admin.collections.featured.loading', 'Loading featured shelves…')}
            </p>
          ) : shelves.length === 0 ? (
            <p className="p-4 text-sm text-zinc-500 dark:text-zinc-400">
              {t(
                'admin.collections.featured.empty',
                'No featured shelves of this kind yet. Create one on the featured tab first.',
              )}
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
              {shelves.map((shelf) => (
                <li key={shelf.shelfCode} className="flex items-center justify-between gap-3 p-3">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {shelf.title}
                    </span>
                    <span className="truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      {shelf.shelfCode}
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {t('admin.collections.featured.memberCount', '{{count}} members', {
                        count: shelf.memberCount,
                      })}
                      {shelf.alreadyContains
                        ? ` · ${t('admin.collections.featured.alreadyPresent', 'Already featured.')}`
                        : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={SECONDARY_BUTTON_CLASS}
                    disabled={busyCode !== null || shelf.alreadyContains}
                    onClick={() => void place(shelf.shelfCode)}
                    data-admin-featured-picker-place
                  >
                    {busyCode === shelf.shelfCode
                      ? t('admin.collections.featured.placing', 'Adding…')
                      : t('admin.collections.featured.place', 'Add')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="flex justify-end">
          <button
            type="button"
            className={SECONDARY_BUTTON_CLASS}
            onClick={onClose}
            disabled={busyCode !== null}
          >
            {t('admin.collections.actions.close', 'Close')}
          </button>
        </footer>
      </div>
    </div>
  );
}
