import { useEffect, useMemo, useState } from 'react';
import { SdkworkDownloadMenu } from '@sdkwork/appbase-pc-react/download';
import {
  detectSdkworkDownloadTarget,
  type SdkworkDetectedDownloadTarget,
  type SdkworkDownloadAction,
  type SdkworkDownloadCard,
} from '@sdkwork/cloudrouter-pc-downloads';
import { useTranslation } from 'react-i18next';
import {
  applyResolvedDownloadUrls,
  cloudRouterDownloadCatalog,
  createCloudRouterDownloadCards,
  createCloudRouterDownloadCatalog,
  dropHiddenDownloadCatalogCards,
  hasVisibleDownloadCatalogCards,
  readDownloadActionDriveRefs,
  resolvableDownloadDriveRefs,
  resolveUsableDownloadCatalog,
  type SdkworkDownloadDriveRef,
} from '../downloads/cloudRouterDownloads';
import {
  createCloudRouterDownloadMenuModel,
  downloadPlatformLabel,
  isCloudRouterDownloadActionAvailable,
  type CloudRouterDownloadMenuEntry,
} from '../downloads/downloadMenu';
import { useDriveDownloadUrls } from '../downloads/useDriveDownloadUrls';
import { useHomeContent } from '../content/useHomeContent';
import { useDeploymentsCatalog } from '../downloads/useDeploymentsCatalog.ts';

interface DownloadPanelProps {
  className?: string;
  /** Pre-detected visitor target; hosts and tests inject it to skip UA Client Hints. */
  detectedTarget?: SdkworkDetectedDownloadTarget;
  onDownloadSelect?: (action: SdkworkDownloadAction, card: SdkworkDownloadCard) => void;
  subtitle?: string;
  title?: string;
  variant?: 'compact' | 'hero' | 'section';
}

const HERO_TRIGGER_CLASS_NAME =
  'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-slate-200 bg-white/80 px-8 py-4 font-semibold text-slate-900 backdrop-blur-sm transition-all hover:bg-white hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lobster-500 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/20';

const SECTION_TRIGGER_CLASS_NAME =
  'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full bg-lobster-500 px-8 py-4 font-semibold text-white shadow-lg shadow-lobster-500/25 transition-all hover:bg-lobster-600 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lobster-500';

/**
 * The homepage download affordance: one hover-revealed popover instead of a card grid.
 *
 * Catalog resolution (published catalog, hidden cards, Drive installer URLs) is unchanged from
 * the card-based section; only the presentation moved to the shared `SdkworkDownloadMenu` from
 * `@sdkwork/appbase-pc-react/download`, which owns hover timing, placement, and accessibility.
 * The `hero` variant is a bare trigger for the hero CTA row; the `section` variant keeps the
 * operator-titled download section at the foot of the page with the same trigger, opening
 * upward so the popover never spills past the page end.
 */
export function DownloadPanel({
  className,
  detectedTarget,
  onDownloadSelect,
  subtitle,
  title,
  variant = 'section',
}: DownloadPanelProps) {
  const { t } = useTranslation();
  const home = useHomeContent();
  // A pointer document names a catalog Deployments owns; fetching it here keeps
  // the bundled catalog as the fallback for deployments that never migrated. The
  // raw document is what carries the pointer — `home.downloadCatalog` is only
  // ever a catalog, so passing it here skipped the request on every migrated site.
  const deploymentsCatalog = useDeploymentsCatalog(home.downloadsDocument);
  const translateDownloadText = (
    key: string,
    fallback: string | {
      defaultValue?: string;
      [key: string]: unknown;
    },
  ): string => {
    // The two branches exist because i18next overloads `t` on the fallback's shape; collapsing
    // them into one call makes the compiler unable to pick an overload.
    if (typeof fallback === 'string') {
      return t(key, fallback);
    }

    return t(key, fallback);
  };

  // `undefined` means the console published nothing usable, which is the signal to keep rendering
  // the catalog checked into the repository — the same no-op guarantee the footer switches have.
  const publishedCatalog = resolveUsableDownloadCatalog(deploymentsCatalog ?? home.downloadCatalog);

  // Cards an operator hid on `/admin/site` leave the section entirely. When everything they
  // published is hidden, the section draws nothing at all — resurrecting the bundled catalog
  // would override a deliberate operator decision.
  const visibleCatalog = publishedCatalog === undefined
    ? undefined
    : dropHiddenDownloadCatalogCards(publishedCatalog);
  const sectionVisible = visibleCatalog === undefined
    || hasVisibleDownloadCatalogCards(visibleCatalog);

  // Installers an operator uploaded land on their actions as Drive references; resolve each to a
  // fresh presigned URL before rendering so the buttons link somewhere a visitor can actually
  // follow. Installers the operator explicitly hid are excluded — their disabled state is a
  // decision, not the "href not navigable yet" state resolution exists to fix — and actions
  // whose resolution has not landed yet stay disabled rather than rendering a link that cannot
  // be followed.
  const driveRefs = useMemo(
    () => (visibleCatalog === undefined || !sectionVisible
      ? new Map<string, SdkworkDownloadDriveRef>()
      : readDownloadActionDriveRefs(visibleCatalog)),
    [visibleCatalog, sectionVisible],
  );
  const driveUrls = useDriveDownloadUrls(
    useMemo(() => resolvableDownloadDriveRefs(driveRefs), [driveRefs]),
  );

  const catalog = createCloudRouterDownloadCatalog(
    publishedCatalog ?? cloudRouterDownloadCatalog,
  );
  const cards = applyResolvedDownloadUrls(
    createCloudRouterDownloadCards(translateDownloadText, {
      brandVariables: home.variables,
      ...(visibleCatalog !== undefined ? { catalog: visibleCatalog } : {}),
    }),
    driveUrls,
    driveRefs,
  );

  // The detected platform/architecture drive the trigger copy, the "this device" marks, and the
  // one-click primary download. An injected `detectedTarget` (tests, host shells) skips the
  // User-Agent Client Hints round-trip entirely.
  const [detected, setDetected] = useState<SdkworkDetectedDownloadTarget>(
    detectedTarget ?? { architecture: 'unknown', platform: 'generic' },
  );
  useEffect(() => {
    if (detectedTarget) {
      setDetected(detectedTarget);
      return;
    }
    let active = true;
    void detectSdkworkDownloadTarget().then((target) => {
      if (active) {
        setDetected(target);
      }
    });
    return () => {
      active = false;
    };
  }, [detectedTarget]);

  const model = useMemo(
    () => createCloudRouterDownloadMenuModel(cards, detected),
    [cards, detected],
  );
  const [activePlatformId, setActivePlatformId] = useState<string | undefined>(undefined);

  // The early return sits below every hook, so flipping between "some card visible" and "all
  // hidden" across renders never changes the hook order.
  if (!sectionVisible || model.groups.length === 0) {
    return null;
  }

  const runDownload = (entry: CloudRouterDownloadMenuEntry) => {
    onDownloadSelect?.(entry.action, entry.card);
    if (!isCloudRouterDownloadActionAvailable(entry.action) || typeof document === 'undefined') {
      return;
    }
    const link = document.createElement('a');
    link.href = entry.action.href;
    if (entry.action.external) {
      link.rel = 'noreferrer';
      link.target = '_blank';
    }
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const triggerLabel = detected.platform !== 'generic'
    ? translateDownloadText('home.downloadFor', {
      defaultValue: 'Download for {{os}}',
      os: downloadPlatformLabel(detected.platform),
    })
    : translateDownloadText('home.download.cta', 'Download');

  const menu = (
    <SdkworkDownloadMenu
      activePlatformId={activePlatformId ?? model.defaultActivePlatformId}
      align="center"
      groups={model.groups}
      labels={{
        allOptions: translateDownloadText('home.download.allOptions', 'View all download options'),
        comingSoon: translateDownloadText('home.download.unavailable', 'coming soon'),
        currentDevice: translateDownloadText('home.download.currentDevice', 'This device'),
        menu: translateDownloadText('home.download.menu', 'Download options'),
      }}
      onActivePlatformChange={setActivePlatformId}
      onSelectOption={(platformId, optionId) => {
        const entry = model.entryByOptionKey.get(`${platformId}::${optionId}`);
        if (entry) {
          runDownload(entry);
        }
      }}
      onSelectPlatform={(platformId) => {
        setActivePlatformId(platformId);
        // A row with exactly one available artifact downloads straight from the click; rows
        // with several artifacts only raise their submenu (hover/focus already activated it,
        // and this keeps touch taps on the same path instead of guessing an architecture).
        const available = (model.entriesByPlatformId.get(platformId) ?? []).filter((entry) =>
          isCloudRouterDownloadActionAvailable(entry.action)
        );
        if (available.length === 1) {
          runDownload(available[0]);
        }
      }}
      onTriggerPrimary={() => {
        if (model.primary) {
          runDownload(model.primary);
        }
      }}
      placement={variant === 'section' ? 'top' : 'bottom'}
      testIds={{
        trigger: 'home-download-trigger',
        menu: 'home-download-menu',
        platformRow: (platformId) => `home-download-platform-${platformId}`,
        option: (platformId, optionId) => `home-download-option-${platformId}-${optionId}`,
      }}
      triggerAriaLabel={triggerLabel}
      triggerClassName={variant === 'section' ? SECTION_TRIGGER_CLASS_NAME : HERO_TRIGGER_CLASS_NAME}
      triggerLabel={triggerLabel}
      wrapperClassName={variant === 'section' ? undefined : `relative inline-flex${className ? ` ${className}` : ''}`}
    />
  );

  if (variant !== 'section') {
    return menu;
  }

  return (
    <section
      className={`border-t border-slate-200 bg-slate-50 py-24 dark:border-white/5 dark:bg-[#050505]${className ? ` ${className}` : ''}`}
      id="download"
    >
      <div className="mx-auto w-full max-w-7xl px-6 md:px-8 lg:px-12">
        {title || subtitle ? (
          <div className="mx-auto mb-10 max-w-3xl text-center">
            {title ? (
              <h2 className="mb-6 text-3xl font-bold tracking-tight text-slate-900 dark:text-white md:text-5xl">
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="text-lg text-slate-600 dark:text-slate-400">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="flex justify-center">
          {menu}
        </div>
      </div>
    </section>
  );
}

export function DownloadSection() {
  const { t } = useTranslation();
  const home = useHomeContent();

  return (
    <DownloadPanel
      subtitle={home.text(
        home.content.download?.subtitle,
        t(
          'home.deploy.subtitle',
          'Choose the edition that fits your workflow. From local development to massive enterprise clusters.',
        ),
      )}
      title={home.text(
        home.content.download?.title,
        t('home.deploy.title', 'Ready to deploy?'),
      )}
      variant="section"
    />
  );
}
