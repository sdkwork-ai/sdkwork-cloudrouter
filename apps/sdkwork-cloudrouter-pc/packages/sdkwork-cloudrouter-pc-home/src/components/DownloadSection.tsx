import { useEffect, useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import { SdkworkDownloadMenu } from '@sdkwork/appbase-pc-react/download';
import {
  detectSdkworkDownloadTarget,
  resolveSdkworkDownloadCardActions,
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
  downloadArchitectureLabel,
  downloadPlatformLabel,
  isCloudRouterDownloadActionAvailable,
  type CloudRouterDownloadMenuEntry,
} from '../downloads/downloadMenu';
import { DownloadPlatformIcon } from '../downloads/DownloadPlatformIcon';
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

// Both products are Birdcoder, so the trigger wears the portal homepage's hero treatment:
// deep-navy pill in light mode, brand blue in dark mode. Only the padding/type scale stays
// local — the hero CTA row pairs this trigger with the larger lobster primary action, and
// the bottom section variant below drops the custom class entirely for the shared menu's
// default blue pill, exactly like the portal footer trigger.
const HERO_TRIGGER_CLASS_NAME =
  'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#0B1B36] px-8 py-4 font-semibold text-white transition-all hover:bg-[#162C54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1B36] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_12px_30px_-10px_rgba(37,99,235,0.55)] dark:focus-visible:ring-[#38BDF8]';

/**
 * The homepage download affordance: one hover-revealed popover instead of a card grid.
 *
 * Catalog resolution (published catalog, hidden cards, Drive installer URLs) is unchanged from
 * the card-based section; only the presentation moved to the shared `SdkworkDownloadMenu` from
 * `@sdkwork/appbase-pc-react/download`, which owns hover timing, placement, and accessibility.
 * The `hero` variant is a bare trigger for the hero CTA row; the `section` variant keeps the
 * operator-titled download section at the foot of the page with the same trigger, opening
 * upward so the popover never spills past the page end.
 *
 * Placement, trigger treatment, row marks, and submenu copy mirror the BirdCoder2 portal
 * homepage's download affordances (hero: centered, downward, flyout right; footer: right
 * aligned, upward, flyout left) so the two Birdcoder surfaces present downloads identically.
 * Portal-only catalog features with no counterpart here (mini-program QR, device-form
 * filters) are not synthesized — they appear only when the catalog carries the data.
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

  // Trigger copy mirrors the BirdCoder2 portal homepage: the detected OS and architecture in
  // the label, or the coming-soon form (with a clock glyph) when the visitor's own platform
  // has no available artifact yet.
  const desktopCardId = cards.find((card) => card.kind === 'desktop')?.id ?? cards[0]?.id;
  const detectedEntries = desktopCardId && detected.platform !== 'generic'
    ? model.entriesByPlatformId.get(`${desktopCardId}::${detected.platform}`)
    : undefined;
  const isDetectedComingSoon = detectedEntries !== undefined
    && detectedEntries.length > 0
    && detectedEntries.every((entry) => !isCloudRouterDownloadActionAvailable(entry.action));

  const triggerLabel = detected.platform !== 'generic'
    ? isDetectedComingSoon
      ? translateDownloadText('home.downloadComingSoonFor', {
        defaultValue: '{{os}} · Coming Soon',
        os: downloadPlatformLabel(detected.platform),
      })
      : translateDownloadText('home.downloadFor', {
        defaultValue: 'Download for {{os}} ({{arch}})',
        os: downloadPlatformLabel(detected.platform),
        arch: downloadArchitectureLabel(detected.architecture),
      })
    : translateDownloadText('home.download.cta', 'Download');

  // Row marks and submenu titles follow the portal homepage's download menu: a platform glyph
  // on every row, and "{Platform} · Select CPU architecture" (or the device/channel variant
  // for the mobile edition) as the flyout heading, with the release tag kept ahead of the
  // selection hint so the published version stays visible.
  const cardKindById = new Map(cards.map((card) => [card.id, card.kind]));
  const menuGroups = model.groups.map((group) => ({
    ...group,
    platforms: group.platforms.map((platform) => {
      const platformKind = model.platformById.get(platform.id);
      const entries = model.entriesByPlatformId.get(platform.id) ?? [];
      const comingSoon = platform.status === 'coming-soon';
      const isMobile = cardKindById.get(group.id) === 'mobile';
      const versionTag = entries[0]?.action.releaseTag
        ?? (entries[0]?.action.version ? `v${entries[0].action.version}` : undefined);
      const hintCore = comingSoon
        ? entries[0]?.action.unavailableLabel
        : translateDownloadText(
          isMobile ? 'home.download.mobileSubmenuHint' : 'home.download.selectArchHint',
          isMobile ? 'Phone, Tablet HD & app stores' : 'Default matches your browser',
        );
      return {
        ...platform,
        icon: platformKind ? <DownloadPlatformIcon platform={platformKind} /> : platform.icon,
        submenuTitle: comingSoon
          ? `${platform.label} · ${translateDownloadText('home.download.unavailable', 'coming soon')}`
          : `${platform.label} · ${translateDownloadText(
            isMobile ? 'home.download.mobileSubmenuTitle' : 'home.download.archSubmenuTitle',
            isMobile ? 'Device & install channel' : 'Select CPU architecture',
          )}`,
        ...(hintCore
          ? {
            submenuHint: versionTag && !comingSoon ? `${versionTag} · ${hintCore}` : hintCore,
          }
          : {}),
      };
    }),
  }));

  const menu = (
    <SdkworkDownloadMenu
      activePlatformId={activePlatformId ?? model.defaultActivePlatformId}
      align={variant === 'section' ? 'right' : 'center'}
      groups={menuGroups}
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
        const isAlreadyActive = (activePlatformId ?? model.defaultActivePlatformId) === platformId;
        setActivePlatformId(platformId);
        // Portal parity: small screens expand the row accordion on the first tap, and every
        // other row tap downloads that platform's primary artifact resolved for the visitor's
        // CPU — the catalog's own resolver picks the architecture, so the click never guesses.
        if (typeof window !== 'undefined' && window.innerWidth < 768 && !isAlreadyActive) {
          return;
        }
        const entries = model.entriesByPlatformId.get(platformId) ?? [];
        const firstEntry = entries[0];
        if (!firstEntry) {
          return;
        }
        const { primaryAction } = resolveSdkworkDownloadCardActions(
          firstEntry.card,
          model.platformById.get(platformId) ?? 'generic',
          detected.architecture,
        );
        const primaryEntry = entries.find((entry) => entry.action.id === primaryAction.id);
        if (primaryEntry && isCloudRouterDownloadActionAvailable(primaryEntry.action)) {
          runDownload(primaryEntry);
        }
      }}
      onTriggerPrimary={() => {
        if (!isDetectedComingSoon && model.primary) {
          runDownload(model.primary);
        }
      }}
      panelClassName="z-[100]"
      placement={variant === 'section' ? 'top' : 'bottom'}
      submenuSide={variant === 'section' ? 'left' : 'right'}
      testIds={{
        trigger: 'home-download-trigger',
        menu: 'home-download-menu',
        platformRow: (platformId) => `home-download-platform-${platformId}`,
        option: (platformId, optionId) => `home-download-option-${platformId}-${optionId}`,
      }}
      triggerAriaLabel={triggerLabel}
      triggerClassName={variant === 'section' ? undefined : HERO_TRIGGER_CLASS_NAME}
      triggerIcon={isDetectedComingSoon ? <Clock className="w-4 h-4 shrink-0" /> : undefined}
      triggerLabel={triggerLabel}
      wrapperClassName={variant === 'section' ? undefined : `relative inline-flex${className ? ` ${className}` : ''}`}
    />
  );

  if (variant !== 'section') {
    return menu;
  }

  return (
    <section
      className={`relative z-[100] border-t border-slate-200 bg-slate-50 py-24 dark:border-white/5 dark:bg-[#050505]${className ? ` ${className}` : ''}`}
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
