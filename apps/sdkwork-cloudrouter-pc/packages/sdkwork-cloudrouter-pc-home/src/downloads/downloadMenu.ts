import {
  resolveSdkworkDownloadCardActions,
} from '@sdkwork/cloudrouter-pc-downloads';
import type {
  SdkworkDetectedDownloadTarget,
  SdkworkDownloadAction,
  SdkworkDownloadCard,
  SdkworkDownloadPlatform,
} from '@sdkwork/cloudrouter-pc-downloads';
import type {
  SdkworkDownloadMenuGroup,
  SdkworkDownloadMenuOption,
  SdkworkDownloadMenuPlatform,
} from '@sdkwork/appbase-pc-react/download';

/**
 * Adapts the operator-published download catalog (`SdkworkDownloadCard[]`) onto the shared
 * hover-revealed download menu from `@sdkwork/appbase-pc-react/download`.
 *
 * The catalog stays the single data authority — editions (desktop/server/mobile) become menu
 * groups, each edition's platforms become rows, and every artifact (architecture, tarball vs
 * service, download source) becomes a submenu option. The menu owns hover timing, placement,
 * and accessibility; this module only projects data, so no platform or copy knowledge leaks
 * into the shared component.
 */

export interface CloudRouterDownloadMenuEntry {
  action: SdkworkDownloadAction;
  card: SdkworkDownloadCard;
}

export interface CloudRouterDownloadMenuModel {
  /** Hover-menu groups, one per catalog card, in catalog order. */
  groups: readonly SdkworkDownloadMenuGroup[];
  /** The installer's `cardId::platform` menu id for every option lookup. */
  entriesByPlatformId: ReadonlyMap<string, readonly CloudRouterDownloadMenuEntry[]>;
  /** Menu id -> catalog platform, so the view can render the per-platform row mark. */
  platformById: ReadonlyMap<string, SdkworkDownloadPlatform>;
  /** `${platformId}::${optionId}` -> the downloadable entry behind that menu option. */
  entryByOptionKey: ReadonlyMap<string, CloudRouterDownloadMenuEntry>;
  /** Row the menu should open on — the visitor's platform in the desktop edition when present. */
  defaultActivePlatformId?: string;
  /** The one-click download for the trigger button, when any artifact is available. */
  primary?: CloudRouterDownloadMenuEntry;
}

const PLATFORM_LABELS: Readonly<Record<SdkworkDownloadPlatform, string>> = {
  android: 'Android',
  docker: 'Docker',
  generic: 'Download',
  harmonyos: 'HarmonyOS',
  helm: 'Helm',
  ios: 'iOS',
  linux: 'Linux',
  macos: 'macOS',
  windows: 'Windows',
};

export function downloadPlatformLabel(platform: SdkworkDownloadPlatform): string {
  return PLATFORM_LABELS[platform];
}

/**
 * Short architecture token for the trigger label, matching the BirdCoder2 portal's
 * `Download for {os} ({arch})` copy: ARM64 is shouted, x64 stays lowercase, and anything
 * unproven (universal or unknown) collapses to Universal rather than guessing a CPU.
 */
export function downloadArchitectureLabel(
  architecture: SdkworkDetectedDownloadTarget['architecture'],
): string {
  if (architecture === 'arm64') {
    return 'ARM64';
  }
  if (architecture === 'x64') {
    return 'x64';
  }
  return 'Universal';
}

export function isCloudRouterDownloadActionAvailable(action: SdkworkDownloadAction): boolean {
  return !action.disabled && action.href.trim().length > 0 && action.href.trim() !== '#';
}

/**
 * The navigable form of an action: a primary download source (GitHub/CDN mirror) wins over the
 * action's own href, so a multi-source artifact downloads from its preferred mirror without the
 * menu needing a source concept of its own.
 */
function effectiveAction(action: SdkworkDownloadAction): SdkworkDownloadAction {
  const sources = (action.sources ?? []).filter(
    (source) => !source.disabled && source.href.trim().length > 0 && source.href.trim() !== '#',
  );
  const source = sources.find((candidate) => candidate.primary) ?? sources[0];
  if (!source) {
    return action;
  }
  return {
    ...action,
    external: source.external ?? action.external,
    href: source.href,
  };
}

function toMenuOption(
  entry: CloudRouterDownloadMenuEntry,
  highlighted: boolean,
): SdkworkDownloadMenuOption {
  const { action } = entry;
  const available = isCloudRouterDownloadActionAvailable(action);
  const architectureMentioned = /x64|arm64|aarch64|x86_64|universal/iu.test(action.label);
  return {
    id: action.id,
    label: action.label,
    ...(action.fileName
      ? { description: action.fileName }
      : action.version
        ? { description: `v${action.version}` }
        : {}),
    ...(action.architecture && !architectureMentioned ? { badge: action.architecture } : {}),
    status: available ? undefined : 'coming-soon',
    highlighted: available && highlighted,
    disabled: !available,
  };
}

export function createCloudRouterDownloadMenuModel(
  cards: readonly SdkworkDownloadCard[],
  detected: SdkworkDetectedDownloadTarget,
): CloudRouterDownloadMenuModel {
  const groups: SdkworkDownloadMenuGroup[] = [];
  const entriesByPlatformId = new Map<string, CloudRouterDownloadMenuEntry[]>();
  const entryByOptionKey = new Map<string, CloudRouterDownloadMenuEntry>();
  const platformById = new Map<string, SdkworkDownloadPlatform>();

  for (const card of cards) {
    // A card without actions cannot be projected; the catalog normalizer already drops those,
    // so this only guards hand-built cards in tests and future callers.
    if (card.actions.length === 0) {
      continue;
    }
    const { primaryAction } = resolveSdkworkDownloadCardActions(
      card,
      detected.platform,
      detected.architecture,
    );

    const platformsInOrder: SdkworkDownloadPlatform[] = [];
    const entriesByPlatform = new Map<SdkworkDownloadPlatform, CloudRouterDownloadMenuEntry[]>();
    for (const rawAction of card.actions) {
      const action = effectiveAction(rawAction);
      const platform = action.platform ?? 'generic';
      const entry: CloudRouterDownloadMenuEntry = { action, card };
      const entries = entriesByPlatform.get(platform) ?? [];
      entries.push(entry);
      entriesByPlatform.set(platform, entries);
      if (!platformsInOrder.includes(platform)) {
        platformsInOrder.push(platform);
      }
    }

    const platforms: SdkworkDownloadMenuPlatform[] = platformsInOrder.map((platform) => {
      const entries = entriesByPlatform.get(platform) ?? [];
      const platformId = `${card.id}::${platform}`;
      entriesByPlatformId.set(platformId, entries);
      platformById.set(platformId, platform);
      for (const entry of entries) {
        entryByOptionKey.set(`${platformId}::${entry.action.id}`, entry);
      }
      const label = downloadPlatformLabel(platform);
      const versionTag = entries[0]?.action.releaseTag
        ?? (entries[0]?.action.version ? `v${entries[0].action.version}` : undefined);
      return {
        id: platformId,
        label,
        status: entries.every((entry) => !isCloudRouterDownloadActionAvailable(entry.action))
          ? 'coming-soon'
          : undefined,
        current: detected.platform === platform,
        submenuTitle: `${card.title} · ${label}`,
        ...(versionTag ? { submenuHint: versionTag } : {}),
        options: entries.map((entry) => toMenuOption(entry, entry.action.id === primaryAction.id)),
      };
    });

    groups.push({ heading: card.title, id: card.id, platforms });
  }

  const desktopCard = cards.find((card) => card.kind === 'desktop') ?? cards[0];
  const desktopPrimaryId = desktopCard
    ? `${desktopCard.id}::${detected.platform}`
    : undefined;
  const defaultActivePlatformId =
    (desktopPrimaryId && entriesByPlatformId.has(desktopPrimaryId) ? desktopPrimaryId : undefined)
    ?? groups.find((group) => group.platforms.length > 0)?.platforms[0]?.id;

  let primary: CloudRouterDownloadMenuEntry | undefined;
  if (desktopCard && desktopCard.actions.length > 0) {
    const { primaryAction } = resolveSdkworkDownloadCardActions(
      desktopCard,
      detected.platform,
      detected.architecture,
    );
    const effectivePrimary = effectiveAction(primaryAction);
    if (isCloudRouterDownloadActionAvailable(effectivePrimary)) {
      primary = { action: effectivePrimary, card: desktopCard };
    }
  }
  if (!primary) {
    for (const card of cards) {
      const candidate = card.actions
        .map((action) => ({ action: effectiveAction(action), card }))
        .find((entry) => isCloudRouterDownloadActionAvailable(entry.action));
      if (candidate) {
        primary = candidate;
        break;
      }
    }
  }

  return {
    groups,
    entriesByPlatformId,
    entryByOptionKey,
    platformById,
    defaultActivePlatformId,
    primary,
  };
}
