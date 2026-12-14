import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  applyResolvedDownloadUrls,
  cloudRouterDownloadCatalog,
  dropHiddenDownloadCatalogCards,
  hasVisibleDownloadCatalogCards,
  createCloudRouterDownloadCards,
  createCloudRouterDownloadCatalog,
  readDownloadActionDriveRefs,
  readRuntimeDownloadCatalog,
  resolvableDownloadDriveRefs,
  resolveCloudRouterDownloadBaseUrl,
  resolveUsableDownloadCatalog,
} from "./packages/sdkwork-cloudrouter-pc-home/src/downloads/cloudRouterDownloads.ts";
import { createHomeContentRuntime } from "./packages/sdkwork-cloudrouter-pc-home/src/content/home-content.ts";
import {
  createCloudRouterDownloadMenuModel,
  downloadArchitectureLabel,
  downloadPlatformLabel,
} from "./packages/sdkwork-cloudrouter-pc-home/src/downloads/downloadMenu.ts";
import { resolveCloudRouterLocaleFromCandidates } from "./packages/sdkwork-cloudrouter-pc-i18n/src/locale-resolution.ts";
import {
  detectSdkworkDownloadArchitecture,
  detectSdkworkDownloadPlatform,
  detectSdkworkDownloadTarget,
  normalizeSdkworkDownloadArchitecture,
  resolveSdkworkDownloadCardActions,
} from "./packages/sdkwork-cloudrouter-pc-downloads/src/platform-detection";

function readPortalSource(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

const t = (key: string, fallback?: unknown) => {
  if (typeof fallback === "string") {
    return fallback;
  }

  if (
    fallback
    && typeof fallback === "object"
    && "defaultValue" in fallback
    && typeof fallback.defaultValue === "string"
  ) {
    return fallback.defaultValue;
  }

  return key;
};

test("home download catalog exposes desktop server and mobile cards without placeholder links", () => {
  const cards = createCloudRouterDownloadCards(t);

  assert.deepEqual(cards.map((card) => card.kind), ["desktop", "server", "mobile"]);
  assert.deepEqual(cards.map((card) => card.id), [
    "cloud-router-desktop",
    "cloud-router-server",
    "cloud-router-mobile",
  ]);

  const actions = cards.flatMap((card) => card.actions);
  assert.equal(actions.some((action) => action.href === "#"), false);
  assert.equal(actions.some((action) => action.disabled !== true), true);
  assert.equal(actionsById(actions).get("mobile-ios")?.disabled, true);
});

test("home page mounts download components in both hero and deploy sections", () => {
  const homeSource = readFileSync(
    new URL("./packages/sdkwork-cloudrouter-pc-home/src/pages/Home.tsx", import.meta.url),
    "utf8",
  );
  const heroSource = readFileSync(
    new URL("./packages/sdkwork-cloudrouter-pc-home/src/components/Hero.tsx", import.meta.url),
    "utf8",
  );
  const downloadSectionSource = readFileSync(
    new URL("./packages/sdkwork-cloudrouter-pc-home/src/components/DownloadSection.tsx", import.meta.url),
    "utf8",
  );

  assert.ok(homeSource.includes("<DownloadSection />"), "deploy section must keep the bottom download component");
  assert.ok(heroSource.includes("<DownloadPanel"), "hero must mount the top download component");
  assert.ok(downloadSectionSource.includes("export function DownloadPanel"), "top and bottom downloads must share the catalog-backed panel");
});

test("home hero release badge is driven by the download catalog version", () => {
  const heroSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-home/src/components/Hero.tsx");
  const contentSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-home/src/content/home-content.ts");
  const i18nSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-i18n/src/resources/shared/navigation.ts");

  // The version still comes from the release catalog rather than being typed into the copy — but it
  // now resolves once in the shared content runtime (operator override, else the published catalog,
  // else the checked-in one) instead of being read at Hero's module scope. Assert that resolution
  // exists and that Hero consumes it, rather than pinning the call site to one file.
  assert.ok(contentSource.includes("readBundledCloudRouterVersion"));
  assert.ok(contentSource.includes("readDownloadCatalogVersion"));
  assert.ok(heroSource.includes("home.variables"));
  assert.ok(heroSource.includes("home.text("));

  // The badge copy carries both the brand and the version as tokens. A literal product name here is
  // exactly what made re-branding leave the old name in the hero.
  assert.ok(i18nSource.includes('"hero.badge": "{{siteName}} v{{version}} is now live"'));
  assert.ok(i18nSource.includes('"hero.badge": "{{siteName}} v{{version}} 现已发布"'));
  assert.equal(
    i18nSource.includes('"hero.badge": "Cloud Router'),
    false,
    "the badge must not embed a product name; it is published from /admin/site",
  );
  assert.equal(i18nSource.includes("Cloud Router 2.0"), false);
});

test("home hero mounts the hover download trigger in its CTA row instead of a wide card panel", () => {
  const heroSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-home/src/components/Hero.tsx");

  assert.ok(heroSource.includes("max-w-4xl text-center"), "hero copy should keep a readable narrow text measure");
  assert.ok(
    heroSource.includes('<DownloadPanel variant="hero"'),
    "the hero download must be the bare hover trigger in the CTA row",
  );
  assert.equal(
    heroSource.includes('variant="compact"'),
    false,
    "the below-stats compact card grid is gone; the trigger lives in the CTA row",
  );
  assert.equal(
    heroSource.includes("hero.readDocs"),
    false,
    "the hero no longer renders a Read Docs button",
  );
  assert.equal(
    heroSource.includes("secondaryCta"),
    false,
    "the hero CTA row carries only the primary action and the download trigger",
  );
  // The popover must paint above the stats bar and the following sections: the CTA row carries
  // the top stacking layer, and the hero section clips only horizontally so the downward
  // popover is not cut at the section edge.
  assert.ok(
    heroSource.includes("relative z-[100] flex flex-col"),
    "the hero CTA row must sit on the top stacking layer so its popover is never covered",
  );
  assert.ok(
    heroSource.includes("overflow-x-clip"),
    "the hero section must clip only horizontally, otherwise it cuts the downward popover",
  );
  assert.equal(heroSource.includes("overflow-hidden"), false);
});

test("home downloads mirror the BirdCoder2 portal homepage presentation", () => {
  const downloadSectionSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-home/src/components/DownloadSection.tsx");
  const iconSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-home/src/downloads/DownloadPlatformIcon.tsx");

  // Both surfaces are Birdcoder: the hero trigger wears the portal hero palette (deep navy
  // in light mode, brand blue in dark mode) instead of the old white/lobster treatments, and
  // the bottom section falls back to the shared menu's default blue pill like the portal
  // footer trigger.
  assert.ok(
    downloadSectionSource.includes("bg-[#0B1B36]"),
    "the hero trigger must use the portal hero palette",
  );
  assert.ok(
    downloadSectionSource.includes("triggerClassName={variant === 'section' ? undefined : HERO_TRIGGER_CLASS_NAME}"),
    "the section variant must use the shared default trigger",
  );
  assert.equal(
    downloadSectionSource.includes("SECTION_TRIGGER_CLASS_NAME"),
    false,
    "the lobster section trigger is gone",
  );

  // Trigger copy carries OS + architecture like the portal's "Download for {os} ({arch})",
  // and the coming-soon state swaps in the clock glyph.
  assert.ok(
    downloadSectionSource.includes("downloadArchitectureLabel(detected.architecture)"),
    "the trigger label must include the detected architecture",
  );
  assert.ok(
    downloadSectionSource.includes("home.downloadComingSoonFor"),
    "the coming-soon trigger label must mirror the portal copy",
  );
  assert.ok(
    downloadSectionSource.includes("<Clock"),
    "the coming-soon trigger must carry the clock glyph",
  );

  // Placements mirror the portal: hero centered/downward/flyout-right, bottom section
  // right-aligned/upward/flyout-left (the portal footer pattern).
  assert.ok(
    downloadSectionSource.includes("align={variant === 'section' ? 'right' : 'center'}"),
    "section placement must right-align like the portal footer",
  );
  assert.ok(
    downloadSectionSource.includes("submenuSide={variant === 'section' ? 'left' : 'right'}"),
    "the section flyout must open left like the portal footer",
  );

  // Every platform row carries a mark, and the submenu headings follow the portal pattern.
  assert.ok(
    downloadSectionSource.includes("<DownloadPlatformIcon"),
    "platform rows must render a platform mark",
  );
  assert.ok(iconSource.includes("case 'windows':"), "the icon set covers the catalog platforms");
  assert.ok(
    downloadSectionSource.includes("home.download.archSubmenuTitle"),
    "desktop flyouts use the portal architecture heading",
  );
  assert.ok(
    downloadSectionSource.includes("home.download.mobileSubmenuTitle"),
    "mobile flyouts use the portal device/channel heading",
  );
});

test("download architecture labels match the portal trigger token", () => {
  assert.equal(downloadArchitectureLabel("arm64"), "ARM64");
  assert.equal(downloadArchitectureLabel("x64"), "x64");
  assert.equal(downloadArchitectureLabel("universal"), "Universal");
  assert.equal(downloadArchitectureLabel("unknown"), "Universal");
});

test("initial locale follows the browser/OS language list unless the visitor picked one", () => {
  // Explicit picks (the Navbar/AdminHeader language switchers) always win.
  assert.equal(resolveCloudRouterLocaleFromCandidates("zh-CN", ["en-US"]), "zh-CN");
  assert.equal(resolveCloudRouterLocaleFromCandidates("fr-FR", ["zh-CN"]), "fr-FR");

  // Without a pick, the ordered browser/OS preference list decides: first supported entry
  // wins, unsupported entries are skipped rather than guessed, and script/region variants
  // collapse onto the supported tag for their language.
  assert.equal(resolveCloudRouterLocaleFromCandidates(null, ["zh-TW", "en-US"]), "zh-CN");
  assert.equal(resolveCloudRouterLocaleFromCandidates(null, ["zh", "en-US"]), "zh-CN");
  assert.equal(resolveCloudRouterLocaleFromCandidates(null, ["zh-Hans-CN"]), "zh-CN");
  assert.equal(resolveCloudRouterLocaleFromCandidates(null, ["it-IT", "ja-JP"]), "ja-JP");
  assert.equal(resolveCloudRouterLocaleFromCandidates(null, ["de-DE"]), "de-DE");
  assert.equal(resolveCloudRouterLocaleFromCandidates(null, ["ko-KR"]), "ko-KR");
  assert.equal(resolveCloudRouterLocaleFromCandidates(null, ["en-GB"]), "en-US");
  assert.equal(resolveCloudRouterLocaleFromCandidates(null, ["it-IT"]), "zh-CN");
  assert.equal(resolveCloudRouterLocaleFromCandidates(null, []), "zh-CN");
  assert.equal(resolveCloudRouterLocaleFromCandidates("", ["zh-CN"]), "zh-CN");

  // The live sync is mounted in the app bootstrap and re-resolves on `languagechange`,
  // guarded by the explicit-pick check so a manual choice is never overridden.
  const mainSource = readPortalSource("./src/main.tsx");
  const syncSource = readPortalSource("./src/CloudRouterLocaleAutoSync.tsx");
  assert.ok(
    mainSource.includes("<CloudRouterLocaleAutoSync />"),
    "the locale auto-sync must be mounted inside the i18n provider",
  );
  assert.ok(
    syncSource.includes("'languagechange'"),
    "the auto-sync must listen for browser/OS language changes",
  );
  assert.ok(
    syncSource.includes("readCloudRouterExplicitLocale()"),
    "the auto-sync must never override an explicit pick",
  );
});

test("the download popover is pinned to the top layer in both homepage placements", () => {
  const downloadSectionSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-home/src/components/DownloadSection.tsx");

  assert.ok(
    downloadSectionSource.includes('panelClassName="z-[100]"'),
    "the shared menu surface must be raised above the fixed header and page sections",
  );
  assert.ok(
    downloadSectionSource.includes("relative z-[100] border-t"),
    "the bottom download section must carry the top stacking layer for its upward popover",
  );
});

/**
 * Scoped to the `<DownloadPanel>` element rather than the whole file.
 *
 * The previous form asserted the Hero file contains no `backdrop-blur` / `bg-white/80` /
 * `shadow-xl`. The Hero legitimately uses those classes for its badge and its secondary button, so
 * the assertion had been failing on `main` since before this change — it was describing the panel
 * but measuring the file. Scoping it to the element under test is what makes it able to fail for
 * the right reason.
 */
test("home hero top download panel stays flat and borderless", () => {
  const heroSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-home/src/components/Hero.tsx");
  const panel = /<DownloadPanel\b[\s\S]*?\/>/.exec(heroSource);

  assert.ok(panel, "hero must render the download panel");
  for (const forbidden of ["rounded-3xl", "shadow", "bg-white", "backdrop-blur", "border "]) {
    assert.equal(
      panel[0].includes(forbidden),
      false,
      `top download panel must not carry ${forbidden}`,
    );
  }
});

test("home downloads render through the shared hover download menu, not the card grid", () => {
  const downloadSectionSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-home/src/components/DownloadSection.tsx");

  assert.ok(
    downloadSectionSource.includes("SdkworkDownloadMenu"),
    "the download panel must render the appbase hover popover trigger",
  );
  assert.ok(
    downloadSectionSource.includes("@sdkwork/appbase-pc-react/download"),
    "the hover surface must be imported from the appbase download subpath",
  );
  assert.equal(
    downloadSectionSource.includes("SdkworkProductDownloadSection"),
    false,
    "the card-grid section must not come back",
  );
  assert.equal(downloadSectionSource.includes('rounded-3xl'), false);
});

test("download catalog cards map onto hover menu groups by edition and platform", () => {
  const cards = createCloudRouterDownloadCards(t);
  const model = createCloudRouterDownloadMenuModel(cards, {
    architecture: "x64",
    platform: "windows",
  });

  assert.deepEqual(
    model.groups.map((group) => group.id),
    ["cloud-router-desktop", "cloud-router-server", "cloud-router-mobile"],
    "each catalog edition becomes one menu group in catalog order",
  );

  const desktop = model.groups[0];
  assert.deepEqual(
    desktop?.platforms.map((platform) => platform.id),
    [
      "cloud-router-desktop::macos",
      "cloud-router-desktop::windows",
      "cloud-router-desktop::linux",
    ],
    "platform rows are keyed by edition so macOS in Desktop and Server never collide",
  );

  const windows = desktop?.platforms.find((platform) => platform.id === "cloud-router-desktop::windows");
  assert.deepEqual(
    windows?.options?.map((option) => option.id),
    ["desktop-windows-x64", "desktop-windows-arm64"],
  );
  assert.equal(
    windows?.options?.find((option) => option.id === "desktop-windows-x64")?.highlighted,
    true,
    "the detected platform + architecture artifact is highlighted",
  );
  assert.equal(windows?.current, true, "the visitor's platform row is marked current");
  assert.equal(
    model.platformById.get("cloud-router-desktop::windows"),
    "windows",
    "the model exposes each row's platform so the view can render its mark",
  );
  assert.equal(
    windows?.note,
    undefined,
    "rows carry no generic note box, matching the portal submenu shape",
  );

  const mobile = model.groups[2];
  const harmony = mobile?.platforms.find((platform) => platform.id === "cloud-router-mobile::harmonyos");
  assert.equal(harmony?.label, "HarmonyOS");
  assert.equal(harmony?.status, "coming-soon", "an edition with no available artifact is parked as a whole");
  assert.equal(harmony?.options?.every((option) => option.disabled), true);

  assert.equal(model.primary?.action.id, "desktop-windows-x64", "the trigger downloads the detected desktop installer");
  assert.equal(model.defaultActivePlatformId, "cloud-router-desktop::windows");
  assert.equal(
    model.entryByOptionKey.get("cloud-router-desktop::windows::desktop-windows-x64")?.action.href.includes(
      "releases/download/v0.4.20/",
    ),
    true,
    "menu options resolve back to the catalog artifact URLs",
  );
  assert.equal(downloadPlatformLabel("macos"), "macOS");
  assert.equal(downloadPlatformLabel("harmonyos"), "HarmonyOS");
});

test("the hover menu model prefers a primary download source and falls back to the first available installer", () => {
  const cards = createCloudRouterDownloadCards(t, {
    catalog: {
      schemaVersion: "2026-05-18.sdkwork-download-catalog.v1",
      generatedAt: "2026-05-18T00:00:00.000Z",
      product: { id: "sdkwork-cloudrouter", name: "SdkWork CloudRouter", version: "1.2.3" },
      cards: [
        {
          actions: [
            {
              href: "https://github.com/example.test/cloudrouter-windows.msi",
              id: "desktop-windows",
              label: "Windows x64",
              platform: "windows",
              sources: [
                { href: "https://github.com/example.test/cloudrouter-windows.msi", id: "github", label: "GitHub" },
                { href: "https://cdn.example.test/cloudrouter-windows.msi", id: "cdn", label: "CDN", primary: true },
              ],
            },
          ],
          description: "Desktop release",
          id: "cloud-router-desktop",
          kind: "desktop",
          primaryActionStrategy: "detected-platform",
          title: "Desktop",
        },
      ],
    },
  });
  const model = createCloudRouterDownloadMenuModel(cards, {
    architecture: "unknown",
    platform: "macos",
  });

  assert.equal(
    model.entryByOptionKey.get("cloud-router-desktop::windows::desktop-windows")?.action.href,
    "https://cdn.example.test/cloudrouter-windows.msi",
    "a primary source replaces the action href in the menu entry",
  );
  assert.equal(
    model.primary?.action.id,
    "desktop-windows",
    "with no detected-platform installer the trigger falls back to the first available artifact",
  );
});

function actionsById(actions: ReturnType<typeof createCloudRouterDownloadCards>[number]["actions"]) {
  return new Map(actions.map((action) => [action.id, action]));
}

test("home download catalog derives stable release artifact URLs from configured base URL", () => {
  const cards = createCloudRouterDownloadCards(t, {
    baseUrl: "https://downloads.example.test/cloud-router/",
  });
  const actionsById = new Map(cards.flatMap((card) => card.actions.map((action) => [action.id, action])));

  assert.equal(
    actionsById.get("desktop-windows")?.href,
    "https://downloads.example.test/cloud-router/desktop/windows/latest",
  );
  assert.equal(
    actionsById.get("server-docker")?.href,
    "https://downloads.example.test/cloud-router/server/docker/latest",
  );
  assert.equal(
    actionsById.get("mobile-android")?.href,
    "https://downloads.example.test/cloud-router/mobile/android/latest",
  );
  assert.equal(actionsById.get("mobile-ios")?.disabled, false);
});

test("home download catalog consumes the release JSON data contract for exact post-release links", () => {
  const cards = createCloudRouterDownloadCards(t, {
    catalog: {
      schemaVersion: "2026-05-18.sdkwork-download-catalog.v1",
      generatedAt: "2026-05-18T00:00:00.000Z",
      product: {
        id: "sdkwork-cloudrouter",
        name: "SdkWork CloudRouter",
        version: "1.2.3",
      },
      cards: [
        {
          actions: [
            {
              fileName: "cloudrouter-windows-x64-desktop-1.2.3.msi",
              href: "https://github.com/sdkwork-ai/sdkwork-cloudrouter/releases/download/v1.2.3/cloudrouter-windows-x64-desktop-1.2.3.msi",
              id: "desktop-windows-x64",
              label: "Windows x64",
              platform: "windows",
              version: "1.2.3",
            },
          ],
          description: "Desktop release",
          icon: "desktop",
          id: "cloud-router-desktop",
          kind: "desktop",
          primaryActionStrategy: "detected-platform",
          title: "Desktop",
          tone: "brand",
        },
        {
          actions: [
            {
              disabled: true,
              href: "",
              id: "server-docker",
              label: "Docker Image",
              platform: "docker",
              unavailableLabel: "Docker Image coming soon",
            },
          ],
          description: "Server release",
          icon: "server",
          id: "cloud-router-server",
          kind: "server",
          title: "Server",
          tone: "server",
        },
      ],
    },
  });
  const actionsById = new Map(cards.flatMap((card) => card.actions.map((action) => [action.id, action])));

  assert.equal(
    actionsById.get("desktop-windows-x64")?.href,
    "https://github.com/sdkwork-ai/sdkwork-cloudrouter/releases/download/v1.2.3/cloudrouter-windows-x64-desktop-1.2.3.msi",
  );
  assert.equal(actionsById.get("server-docker")?.disabled, true);
  assert.equal(actionsById.get("server-docker")?.href, "");
});

test("home download catalog preserves selectable download sources from release JSON", () => {
  const cards = createCloudRouterDownloadCards(t, {
    catalog: {
      schemaVersion: "2026-05-18.sdkwork-download-catalog.v1",
      generatedAt: "2026-05-18T00:00:00.000Z",
      product: {
        id: "sdkwork-cloudrouter",
        name: "SdkWork CloudRouter",
        version: "1.2.3",
      },
      cards: [
        {
          actions: [
            {
              fileName: "cloudrouter-windows-x64-desktop-1.2.3.msi",
              href: "https://github.com/sdkwork-ai/sdkwork-cloudrouter/releases/download/v1.2.3/cloudrouter-windows-x64-desktop-1.2.3.msi",
              id: "desktop-windows-x64",
              label: "Windows x64",
              platform: "windows",
              sources: [
                {
                  href: "https://github.com/sdkwork-ai/sdkwork-cloudrouter/releases/download/v1.2.3/cloudrouter-windows-x64-desktop-1.2.3.msi",
                  id: "github",
                  label: "GitHub",
                  primary: true,
                },
                {
                  href: "https://cdn.example.test/cloud-router/v1.2.3/cloudrouter-windows-x64-desktop-1.2.3.msi",
                  id: "cdn",
                  label: "CDN",
                },
                {
                  href: "javascript:alert(1)",
                  id: "unsafe",
                  label: "Unsafe",
                },
              ],
              version: "1.2.3",
            },
          ],
          description: "Desktop release",
          icon: "desktop",
          id: "cloud-router-desktop",
          kind: "desktop",
          primaryActionStrategy: "detected-platform",
          title: "Desktop",
          tone: "brand",
        },
      ],
    },
  });
  const actionsById = new Map(cards.flatMap((card) => card.actions.map((action) => [action.id, action])));
  const sources = actionsById.get("desktop-windows-x64")?.sources ?? [];

  assert.deepEqual(sources.map((source) => source.id), ["github", "cdn"]);
  assert.equal(sources[0]?.primary, true);
  assert.equal(
    sources[1]?.href,
    "https://cdn.example.test/cloud-router/v1.2.3/cloudrouter-windows-x64-desktop-1.2.3.msi",
  );
});

test("checked-in release download JSON is the default homepage data source", () => {
  const catalog = createCloudRouterDownloadCatalog(cloudRouterDownloadCatalog);
  const cards = createCloudRouterDownloadCards(t);
  const actions = cards.flatMap((card) => card.actions);
  const actionIds = new Set(actions.map((action) => action.id));

  assert.equal(catalog.schemaVersion, "2026-05-18.sdkwork-download-catalog.v1");
  assert.equal(catalog.product.id, "sdkwork-cloudrouter");
  assert.equal(catalog.product.version, "0.4.20");
  assert.equal(catalog.cards.length, 3);
  assert.equal(actions.some((action) => action.href === "#"), false);
  assert.ok(
    actions.some((action) =>
      action.href.includes("https://github.com/sdkwork-ai/sdkwork-cloudrouter/releases/download/v0.4.20/")
    ),
    "default homepage catalog must include release asset URLs",
  );
  assert.equal(
    actions.some((action) => action.sources?.some((source) => source.id === "cdn")),
    false,
    "default homepage catalog must not include CDN sources until a CDN base URL is configured",
  );
  for (const id of [
    "server-macos-x64",
    "server-macos-arm64",
    "server-windows-x64",
    "server-windows-arm64",
    "server-linux-x64",
    "server-linux-arm64",
    "server-macos-archive-x64",
    "server-macos-archive-arm64",
    "server-windows-archive-x64",
    "server-windows-archive-arm64",
    "server-linux-archive-x64",
    "server-linux-archive-arm64",
  ]) {
    assert.ok(actionIds.has(id), `default homepage catalog must include ${id} from the real v0.4.20 release`);
  }
});

test("download base URL resolver accepts runtime env and rejects unsafe values", () => {
  assert.equal(
    resolveCloudRouterDownloadBaseUrl({
      VITE_CLOUDROUTER_DOWNLOAD_BASE_URL: " https://downloads.example.test/releases ",
    }),
    "https://downloads.example.test/releases",
  );
  assert.equal(
    resolveCloudRouterDownloadBaseUrl({
      VITE_CLOUDROUTER_DOWNLOAD_BASE_URL: "/downloads/cloud-router/",
    }),
    "/downloads/cloud-router",
  );
  assert.equal(
    resolveCloudRouterDownloadBaseUrl({
      VITE_CLOUDROUTER_DOWNLOAD_BASE_URL: "javascript:alert(1)",
    }),
    undefined,
  );
});

/* --------------------------------------------------------------------------------------------
 * Homepage configurability
 *
 * The landing page used to be shipped copy: the product name, the hero figures, the vendor lists
 * and every download URL lived in the bundle. It is now operator content published from
 * `/admin/site`. Two properties matter, and they pull in opposite directions:
 *
 * 1. A deployment that never opens the console must render exactly what it renders today.
 * 2. A deployment that does configure the page must see its own values everywhere — including
 *    where the shipped copy used to embed the product name.
 *
 * Both are asserted below, because the second one is silently lost the moment a resolver decides to
 * "helpfully" fall back mid-string.
 * ------------------------------------------------------------------------------------------ */

test("an unconfigured homepage keeps every shipped default", () => {
  const home = createHomeContentRuntime({ siteName: "Cloud Router" });

  assert.deepEqual(home.sections, {
    cta: true,
    download: true,
    features: true,
    hero: true,
    modalities: true,
    models: true,
  });
  assert.equal(home.productName, "Cloud Router");
  assert.equal(home.version, "0.4.20", "the badge version comes from the checked-in release catalog");
  assert.equal(
    home.downloadCatalog,
    undefined,
    "no published catalog must mean `undefined`, which is the signal to keep the bundled one",
  );
  assert.equal(home.text(undefined, "Ready to deploy?"), "Ready to deploy?");
});

test("published copy resolves brand tokens so a re-brand reaches the rendered text", () => {
  const home = createHomeContentRuntime({
    homepage: {
      hero: {
        badge: "{{productName}} v{{version}} is live",
        titleLead: "One API for every model",
      },
      productName: "Acme Gateway",
      sections: { models: false },
    },
    siteName: "Acme",
  });

  assert.equal(home.productName, "Acme Gateway");
  assert.equal(home.text(home.content.hero?.badge, "unused"), "Acme Gateway v0.4.20 is live");
  assert.equal(home.text(home.content.hero?.titleLead, "unused"), "One API for every model");
  assert.equal(home.sections.models, false, "a section switch from the console hides the section");
  assert.equal(home.sections.hero, true, "sections the console did not mention keep rendering");
});

test("an unknown brand token stays visible instead of being blanked", () => {
  const home = createHomeContentRuntime({
    homepage: { hero: { badge: "{{productName}} ships {{unknownThing}}" } },
    siteName: "Acme",
  });

  assert.equal(
    home.text(home.content.hero?.badge, "unused"),
    "Acme ships {{unknownThing}}",
    "a token with no value must remain visible rather than silently deleting the sentence",
  );
});

test("a published download catalog is authoritative and is not rewritten by shipped i18n", () => {
  const home = createHomeContentRuntime({
    downloads: {
      cards: [
        {
          actions: [
            {
              href: "https://dl.example.test/acme-windows.msi",
              id: "acme-windows",
              label: "Windows installer",
              platform: "windows",
            },
          ],
          description: "Install Acme on Windows.",
          id: "cloud-router-desktop",
          kind: "desktop",
          title: "Acme Desktop",
        },
      ],
      product: { id: "acme-appliance", name: "Acme Gateway Appliance", version: "9.9.9" },
    },
    siteName: "Acme",
  });

  assert.notEqual(home.downloadCatalog, undefined);
  assert.equal(home.version, "9.9.9", "the published catalog's version drives the hero badge");

  // The card id deliberately matches the shipped i18n override key. Passing a *wrong* brand here is
  // the sharp part: if the shipped translation were applied the title would come out as
  // "Should Not Appear Desktop", so this fails the moment the operator's copy stops winning.
  const cards = createCloudRouterDownloadCards(t, {
    brandVariables: { productName: "Should Not Appear", siteName: "nope", version: "0" },
    catalog: home.downloadCatalog,
  });

  assert.equal(cards[0]?.title, "Acme Desktop");
  assert.equal(cards[0]?.description, "Install Acme on Windows.");
  assert.equal(cards[0]?.actions[0]?.label, "Windows installer");
  assert.equal(cards[0]?.actions[0]?.href, "https://dl.example.test/acme-windows.msi");
  assert.equal(cards[0]?.actions[0]?.disabled, false);
});

test("an unusable published catalog falls back to the checked-in release", () => {
  // Nothing published.
  assert.equal(readRuntimeDownloadCatalog(undefined), undefined);
  assert.equal(readRuntimeDownloadCatalog({}), undefined);

  // A catalog from an incompatible console build cannot be interpreted safely.
  assert.equal(
    readRuntimeDownloadCatalog({
      cards: [{ id: "anything" }],
      product: { id: "acme", name: "Acme", version: "1.0.0" },
      schemaVersion: "2099-01-01.sdkwork-download-catalog.v99",
    }),
    undefined,
  );

  // Envelope present but incomplete.
  assert.equal(readRuntimeDownloadCatalog({ cards: [{ id: "x" }], product: { id: "acme" } }), undefined);
  assert.equal(
    readRuntimeDownloadCatalog({ cards: [], product: { id: "acme", name: "Acme", version: "1.0.0" } }),
    undefined,
  );

  // Usable: the schema token is ours, so it is stamped for a console that omitted it.
  const stamped = readRuntimeDownloadCatalog({
    cards: [{ id: "x" }],
    product: { id: "acme", name: "Acme", version: "1.0.0" },
  });
  assert.equal(
    (stamped as Record<string, unknown>).schemaVersion,
    "2026-05-18.sdkwork-download-catalog.v1",
  );

  // Envelope-complete but no card survives normalisation: the shipped catalog must keep rendering
  // rather than the landing page throwing.
  assert.equal(
    resolveUsableDownloadCatalog({
      cards: [{ id: "no-title-or-actions" }],
      product: { id: "acme", name: "Acme", version: "1.0.0" },
    }),
    undefined,
  );
  assert.equal(resolveUsableDownloadCatalog(undefined), undefined);
});

test("published links are restricted to navigable targets", () => {
  const home = createHomeContentRuntime({
    homepage: {
      cta: {
        primaryCta: { href: "https://example.test/sales", label: "Talk to Sales" },
        secondaryCta: { href: "//evil.test/steal", label: "Evil" },
      },
      hero: {
        primaryCta: { href: "javascript:alert(1)", label: "Bad" },
        secondaryCta: { href: "/docs", label: "Docs" },
      },
    },
    siteName: "Acme",
  });

  assert.equal(home.content.hero?.primaryCta, undefined, "a javascript: target must be dropped");
  assert.equal(home.content.hero?.secondaryCta?.href, "/docs");
  assert.equal(home.content.cta?.primaryCta?.href, "https://example.test/sales");
  assert.equal(
    home.content.cta?.secondaryCta,
    undefined,
    "a protocol-relative target must be dropped",
  );
});

test("the download panel prefers the published catalog and keeps the bundled one as fallback", () => {
  const source = readPortalSource("./packages/sdkwork-cloudrouter-pc-home/src/components/DownloadSection.tsx");

  assert.ok(source.includes("useHomeContent"), "the panel must read published content");
  assert.ok(source.includes("resolveUsableDownloadCatalog"));
  assert.ok(source.includes("brandVariables: home.variables"));
  assert.ok(
    source.includes("cloudRouterDownloadCatalog"),
    "the checked-in catalog must remain the fallback for an unconfigured deployment",
  );
});

test("the pointer document reaches the Deployments resolver instead of the parsed catalog", () => {
  const pointer = { catalogKey: "cloudrouter-website" };
  const home = createHomeContentRuntime({ downloads: pointer, siteName: "Acme" });

  // The parsed catalog stays undefined for a pointer — that is what keeps the bundled catalog
  // rendering — while the raw document is what the resolver needs to find the key.
  assert.equal(home.downloadCatalog, undefined);
  assert.deepEqual(home.downloadsDocument, pointer);

  const panelSource = readPortalSource(
    './packages/sdkwork-cloudrouter-pc-home/src/components/DownloadSection.tsx',
  );
  assert.ok(
    panelSource.includes("useDeploymentsCatalog(home.downloadsDocument)"),
    'the panel must hand the raw document to the pointer resolver',
  );
  assert.ok(
    !panelSource.includes("useDeploymentsCatalog(home.downloadCatalog)"),
    'the parsed catalog never carries a pointer',
  );
  // A published full catalog is still exposed both ways, so local authoring keeps rendering.
  const catalog = cloudRouterDownloadCatalog;
  const localHome = createHomeContentRuntime({ downloads: catalog, siteName: "Acme" });
  assert.notEqual(localHome.downloadCatalog, undefined);
  assert.equal(localHome.downloadsDocument, catalog);
});

test("shipped release-edition titles are brand-neutral", () => {
  const i18nSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-i18n/src/resources/shared/navigation.ts");

  for (const line of [
    '"home.desktop.title": "{{productName}} Desktop"',
    '"home.server.title": "{{productName}} Server"',
    '"home.mobile.title": "{{productName}} Mobile"',
    '"home.desktop.title": "{{productName}} 桌面版"',
    '"home.server.title": "{{productName}} 服务器版"',
    '"home.mobile.title": "{{productName}} 移动端"',
  ]) {
    assert.ok(i18nSource.includes(line), `expected brand-neutral copy: ${line}`);
  }
  assert.equal(
    i18nSource.includes('"home.desktop.title": "Cloud Router'),
    false,
    "a shipped edition title must not embed the product name",
  );
});

test("the legacy base-URL download path resolves brand tokens in every edition title", () => {
  // A stub that actually interpolates, unlike the shared `t` above: the regression this guards
  // against was a title that reached the DOM as the literal text "{{productName}} Desktop",
  // because the legacy branch called the translator without the brand variables.
  const interpolating = (key: string, fallback?: unknown): string => {
    const template =
      typeof fallback === "string"
        ? fallback
        : fallback && typeof fallback === "object" && "defaultValue" in fallback
          && typeof (fallback as { defaultValue?: unknown }).defaultValue === "string"
          ? (fallback as { defaultValue: string }).defaultValue
          : key;
    const values = (fallback && typeof fallback === "object" ? fallback : {}) as Record<string, unknown>;
    return template.replace(/\{\{(\w+)\}\}/g, (match, name: string) =>
      Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match,
    );
  };

  const cards = createCloudRouterDownloadCards(interpolating, {
    baseUrl: "https://downloads.example.test/cloud-router",
    brandVariables: { productName: "Acme Gateway", siteName: "Acme", version: "9.9.9" },
  });
  const titleById = new Map(cards.map((card) => [card.id, card.title]));

  assert.deepEqual(
    [...titleById.values()],
    ["Acme Gateway Desktop", "Acme Gateway Server", "Acme Gateway Mobile"],
    "each edition title must carry the operator's product name",
  );
  for (const [id, title] of titleById) {
    assert.equal(title.includes("{{"), false, `${id} still renders an unresolved brand token`);
  }

  // Without brand variables the fallback copy must still be coherent rather than blank, and the
  // token must remain visible so the missing wiring is discoverable instead of silent.
  const untitled = new Map(
    createCloudRouterDownloadCards(interpolating, {
      baseUrl: "https://downloads.example.test/cloud-router",
    }).map((card) => [card.id, card.title]),
  );
  assert.equal(untitled.get("cloud-router-desktop"), "{{productName}} Desktop");
});

test("published drive installer references are resolved onto the rendered cards", () => {
  const publishedCatalog = {
    schemaVersion: "2026-05-18.sdkwork-download-catalog.v1",
    generatedAt: "1.0.0.release",
    product: { id: "sdkwork-cloudrouter", name: "SdkWork CloudRouter", version: "1.0.0" },
    cards: [
      {
        id: "card-desktop",
        title: "Desktop",
        description: "For developers.",
        kind: "desktop",
        actions: [
          {
            id: "desktop-windows",
            label: "Windows x64",
            href: "https://example.com/cloudrouter.msi",
            platform: "windows",
          },
          {
            id: "desktop-macos",
            label: "macOS",
            href: "drive://spaces/space-1/nodes/node-9",
            platform: "macos",
            drive: { spaceId: "space-1", nodeId: "node-9", shareToken: "token-9" },
          },
        ],
      },
    ],
  };

  const refs = readDownloadActionDriveRefs(publishedCatalog);
  assert.equal(refs.size, 1);
  assert.deepEqual(refs.get("card-desktop/desktop-macos"), {
    nodeId: "node-9",
    shareToken: "token-9",
    spaceId: "space-1",
  });

  // The catalog is renderable, the drive action normalizes inert (empty href, disabled), and
  // resolution flips exactly that action on without touching the plain URL next to it.
  const cards = createCloudRouterDownloadCards(t, { catalog: publishedCatalog });
  assert.equal(cards[0].actions.find((action) => action.id === "desktop-macos")?.disabled, true);
  const resolved = applyResolvedDownloadUrls(cards, new Map([
    ["card-desktop/desktop-macos", "https://storage.example.test/signed?X-Amz-Expires=3600"],
  ]));
  const macos = resolved[0].actions.find((action) => action.id === "desktop-macos");
  assert.equal(macos?.disabled, false);
  assert.equal(macos?.href, "https://storage.example.test/signed?X-Amz-Expires=3600");
  const windows = resolved[0].actions.find((action) => action.id === "desktop-windows");
  assert.equal(windows?.href, "https://example.com/cloudrouter.msi");

  // The panel wires resolution in: a catalog with drive references must never render the raw
  // drive:// mirror as a navigable href.
  const panelSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-home/src/components/DownloadSection.tsx");
  assert.ok(panelSource.includes("readDownloadActionDriveRefs"), "panel must read drive references");
  assert.ok(panelSource.includes("applyResolvedDownloadUrls"), "panel must apply resolved URLs");
  assert.ok(panelSource.includes("useDriveDownloadUrls"), "panel must resolve through the hook");
});

test("drive references without an action or node id are ignored rather than guessed", () => {
  const refs = readDownloadActionDriveRefs({
    cards: [
      { id: "card-a", actions: [{ id: "action-a", drive: { nodeId: "" } }] },
      { id: "card-b", actions: [{ drive: { nodeId: "node-2" } }] },
      { actions: [{ id: "action-c", drive: { nodeId: "node-3" } }] },
      { id: "card-d", actions: [{ id: "action-d", drive: "not-an-object" }] },
    ],
  });
  assert.equal(refs.size, 0);
});

test("hidden cards leave the section without resurrecting the bundled catalog", () => {
  const published = {
    schemaVersion: "2026-05-18.sdkwork-download-catalog.v1",
    product: { id: "sdkwork-cloudrouter", name: "SdkWork CloudRouter", version: "1.0.0" },
    cards: [
      { id: "card-desktop", title: "Desktop", description: "d", kind: "desktop", actions: [{ id: "a1", label: "Win", href: "https://example.com/a.msi" }] },
      { id: "card-mobile", title: "Mobile", description: "m", kind: "mobile", hidden: true, actions: [{ id: "a2", label: "iOS", href: "", disabled: true }] },
    ],
  };

  // A catalog with no hidden flag comes back untouched — the same object, not a clone (the
  // common case pays nothing).
  const unflagged = {
    ...published,
    cards: published.cards.map(({ hidden: _hidden, ...card }) => card),
  };
  assert.equal(dropHiddenDownloadCatalogCards(unflagged), unflagged);

  const filtered = dropHiddenDownloadCatalogCards({ ...published });
  assert.deepEqual(
    (filtered as { cards: Array<{ id: string }> }).cards.map((card) => card.id),
    ["card-desktop"],
  );

  // The all-hidden case is what the panel early-returns on: the section draws nothing rather
  // than resurrecting the bundled catalog.
  const allHidden = dropHiddenDownloadCatalogCards({
    ...published,
    cards: published.cards.map((card) => ({ ...card, hidden: true })),
  });
  assert.equal(hasVisibleDownloadCatalogCards(allHidden), false);
  assert.equal(hasVisibleDownloadCatalogCards(filtered), true);
  assert.equal(hasVisibleDownloadCatalogCards(published), true);

  // Hidden cards never contribute drive references either — their installers are not rendered.
  const withDrive = {
    ...published,
    cards: [
      ...published.cards,
      { id: "card-hidden-drive", title: "X", description: "x", kind: "package", hidden: true,
        actions: [{ id: "a3", label: "Pkg", href: "drive://spaces/s/n", drive: { spaceId: "s", nodeId: "n", shareToken: "t" } }] },
    ],
  };
  assert.equal(readDownloadActionDriveRefs(dropHiddenDownloadCatalogCards(withDrive)).size, 0);

  // And the panel wires the filter + early return in.
  const panelSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-home/src/components/DownloadSection.tsx");
  assert.ok(panelSource.includes("dropHiddenDownloadCatalogCards"), "panel must drop hidden cards");
  assert.ok(panelSource.includes("hasVisibleDownloadCatalogCards"), "panel must early-return when nothing is visible");
});

test("an explicitly hidden drive installer is never re-enabled by URL resolution", () => {
  const published = {
    schemaVersion: "2026-05-18.sdkwork-download-catalog.v1",
    product: { id: "sdkwork-cloudrouter", name: "SdkWork CloudRouter", version: "1.0.0" },
    cards: [
      {
        id: "card-desktop",
        title: "Desktop",
        description: "d",
        kind: "desktop",
        actions: [
          {
            id: "desktop-visible",
            label: "Windows",
            href: "drive://spaces/s/n-1",
            platform: "windows",
            drive: { spaceId: "s", nodeId: "n-1", shareToken: "t-1" },
          },
          {
            id: "desktop-hidden",
            label: "macOS",
            href: "drive://spaces/s/n-2",
            platform: "macos",
            disabled: true,
            drive: { spaceId: "s", nodeId: "n-2", shareToken: "t-2" },
          },
        ],
      },
    ],
  };

  // Both actions carry drive references, but only the visible one is resolvable — the hidden
  // one's disabled state is an operator decision the resolution flow must respect.
  const refs = readDownloadActionDriveRefs(published);
  assert.equal(refs.get("card-desktop/desktop-visible")?.disabled, undefined);
  assert.equal(refs.get("card-desktop/desktop-hidden")?.disabled, true);

  const resolvable = resolvableDownloadDriveRefs(refs);
  assert.equal(resolvable.size, 1);
  assert.ok(resolvable.has("card-desktop/desktop-visible"));

  // End to end: resolution enables the visible installer and leaves the hidden one disabled.
  const cards = createCloudRouterDownloadCards(t, { catalog: published });
  // Even a URL that arrives for the hidden installer's key must not wake it: the raw document's
  // explicit disabled flag is the second line of defense behind the resolvable filter.
  const resolved = applyResolvedDownloadUrls(cards, new Map([
    ["card-desktop/desktop-visible", "https://storage.example.test/signed-1?X-Amz-Expires=3600"],
    ["card-desktop/desktop-hidden", "https://storage.example.test/signed-2?X-Amz-Expires=3600"],
  ]), refs);
  const visible = resolved[0].actions.find((action) => action.id === "desktop-visible");
  assert.equal(visible?.disabled, false);
  assert.equal(visible?.href, "https://storage.example.test/signed-1?X-Amz-Expires=3600");
  const hidden = resolved[0].actions.find((action) => action.id === "desktop-hidden");
  assert.equal(hidden?.disabled, true);
  assert.equal(hidden?.href, "");
});

test("a pending drive installer shows its own name, or the operator's authored label", () => {
  const published = {
    schemaVersion: "2026-05-18.sdkwork-download-catalog.v1",
    product: { id: "sdkwork-cloudrouter", name: "SdkWork CloudRouter", version: "1.0.0" },
    cards: [
      {
        id: "card-desktop",
        title: "Desktop",
        description: "d",
        kind: "desktop",
        actions: [
          {
            id: "desktop-plain",
            label: "Windows",
            href: "drive://spaces/s/n-1",
            platform: "windows",
            drive: { spaceId: "s", nodeId: "n-1", shareToken: "t-1" },
          },
          {
            id: "desktop-authored",
            label: "macOS",
            href: "drive://spaces/s/n-2",
            platform: "macos",
            unavailableLabel: "Contact sales for the beta build",
            drive: { spaceId: "s", nodeId: "n-2", shareToken: "t-2" },
          },
          {
            id: "desktop-hidden",
            label: "Linux",
            href: "drive://spaces/s/n-3",
            platform: "linux",
            disabled: true,
            drive: { spaceId: "s", nodeId: "n-3", shareToken: "t-3" },
          },
        ],
      },
    ],
  };

  const refs = readDownloadActionDriveRefs(published);
  const cards = createCloudRouterDownloadCards(t, { catalog: published });
  // Nothing has resolved yet: the localizer has filled every disabled action with
  // "… Coming soon", which is wrong for an installer that exists and is about to resolve.
  const pending = applyResolvedDownloadUrls(cards, new Map(), refs);
  const plain = pending[0].actions.find((action) => action.id === "desktop-plain");
  assert.equal(plain?.unavailableLabel, "Windows");
  const authored = pending[0].actions.find((action) => action.id === "desktop-authored");
  assert.equal(authored?.unavailableLabel, "Contact sales for the beta build");
  // The hidden action keeps whatever the localizer wrote — it is deliberately unavailable.
  const hidden = pending[0].actions.find((action) => action.id === "desktop-hidden");
  assert.notEqual(hidden?.unavailableLabel, "Linux");

  // Resolution replaces the pending label with a working link.
  const resolved = applyResolvedDownloadUrls(cards, new Map([
    ["card-desktop/desktop-plain", "https://storage.example.test/signed-1?X-Amz-Expires=3600"],
    ["card-desktop/desktop-authored", "https://storage.example.test/signed-2?X-Amz-Expires=3600"],
  ]), refs);
  assert.equal(resolved[0].actions.find((action) => action.id === "desktop-plain")?.href, "https://storage.example.test/signed-1?X-Amz-Expires=3600");
  assert.equal(resolved[0].actions.find((action) => action.id === "desktop-authored")?.href, "https://storage.example.test/signed-2?X-Amz-Expires=3600");
});

test("download platform and CPU architecture are detected from the visitor", () => {
  const windowsX64 =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
  const windowsArm64 =
    "Mozilla/5.0 (Windows NT 10.0; ARM64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
  const macChrome =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
  const linuxX64 = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
  const linuxArm64 = "Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

  assert.equal(detectSdkworkDownloadPlatform(windowsX64), "windows");
  assert.equal(detectSdkworkDownloadArchitecture(windowsX64), "x64");
  assert.equal(detectSdkworkDownloadArchitecture(windowsArm64), "arm64");
  assert.equal(detectSdkworkDownloadArchitecture(linuxX64), "x64");
  assert.equal(detectSdkworkDownloadArchitecture(linuxArm64), "arm64");

  // macOS Safari/Firefox hide the real CPU behind the always-Intel macOS UA. Claiming x64 from
  // that string is what handed Apple-silicon visitors the Intel package, so it stays unknown
  // until User-Agent Client Hints can answer.
  assert.equal(detectSdkworkDownloadArchitecture(macChrome), "unknown");
  assert.equal(detectSdkworkDownloadArchitecture(""), "unknown");

  assert.equal(normalizeSdkworkDownloadArchitecture("x86_64"), "x64");
  assert.equal(normalizeSdkworkDownloadArchitecture("amd64"), "x64");
  assert.equal(normalizeSdkworkDownloadArchitecture("aarch64"), "arm64");
  assert.equal(normalizeSdkworkDownloadArchitecture("universal2"), "universal");
  assert.equal(normalizeSdkworkDownloadArchitecture("riscv64"), undefined);
});

test("User-Agent Client Hints resolve the architecture the legacy UA cannot state", async () => {
  const target = await detectSdkworkDownloadTarget(
    {
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      userAgentData: {
        getHighEntropyValues: async () => ({ architecture: "arm", bitness: "64" }),
      },
    },
    50,
  );

  assert.deepEqual(target, { architecture: "arm64", platform: "macos" });
});

test("the primary installer follows the visitor's platform and CPU architecture", () => {
  const published = {
    schemaVersion: "2026-05-18.sdkwork-download-catalog.v1",
    product: { id: "sdkwork-cloudrouter", name: "SdkWork CloudRouter", version: "1.0.0" },
    cards: [
      {
        id: "card-desktop",
        title: "Desktop",
        description: "For developers.",
        kind: "desktop",
        primaryActionStrategy: "detected-platform",
        actions: [
          {
            id: "desktop-windows-arm64",
            label: "Windows arm64",
            href: "https://example.com/cloudrouter-windows-arm64.msi",
            platform: "windows",
            architecture: "arm64",
          },
          {
            id: "desktop-windows-x64",
            label: "Windows x64",
            href: "https://example.com/cloudrouter-windows-x64.msi",
            platform: "windows",
            architecture: "x64",
          },
        ],
      },
    ],
  };
  const cards = createCloudRouterDownloadCards(t, { catalog: published });

  // arm64 is listed first on purpose: selection must follow the detected CPU, not catalog order.
  assert.equal(
    resolveSdkworkDownloadCardActions(cards[0], "windows", "x64").primaryAction.id,
    "desktop-windows-x64",
  );
  assert.equal(
    resolveSdkworkDownloadCardActions(cards[0], "windows", "arm64").primaryAction.id,
    "desktop-windows-arm64",
  );
  assert.equal(
    resolveSdkworkDownloadCardActions(cards[0], "windows", "unknown").primaryAction.id,
    "desktop-windows-x64",
    "without a CPU signal the x64 build is the installable default (it runs under emulation)",
  );

  // An x64 row that is deliberately unavailable must not be papered over with the arm64 build:
  // the card keeps the exact package visible as unavailable so the operator can see which
  // artifact is missing, and the arm64 row stays a secondary.
  const unavailableX64 = {
    ...cards[0],
    actions: cards[0].actions.map((action) =>
      action.id === "desktop-windows-x64" ? { ...action, disabled: true } : action),
  };
  const x64Unavailable = resolveSdkworkDownloadCardActions(unavailableX64, "windows", "x64");
  assert.equal(x64Unavailable.primaryAction.id, "desktop-windows-x64");
  assert.equal(x64Unavailable.primaryAction.disabled, true);
  assert.deepEqual(x64Unavailable.secondaryActions.map((action) => action.id), ["desktop-windows-arm64"]);

  // With no x64 row at all, the only Windows artifact is the honest fallback for an x64 visitor.
  const arm64Only = {
    ...cards[0],
    actions: cards[0].actions.filter((action) => action.architecture === "arm64"),
  };
  assert.equal(
    resolveSdkworkDownloadCardActions(arm64Only, "windows", "x64").primaryAction.id,
    "desktop-windows-arm64",
  );
});

test("published download targets keep query strings, fragments, and bare hosts", () => {
  const published = {
    schemaVersion: "2026-05-18.sdkwork-download-catalog.v1",
    product: { id: "sdkwork-cloudrouter", name: "SdkWork CloudRouter", version: "1.0.0" },
    cards: [
      {
        id: "card-desktop",
        title: "Desktop",
        description: "For developers.",
        kind: "desktop",
        actions: [
          {
            id: "signed",
            label: "Signed",
            href: "https://cdn.example.test/cloudrouter.msi?X-Amz-Signature=abc#sha256",
            platform: "windows",
          },
          {
            id: "bare-host",
            label: "Bare host",
            href: "downloads.example.test/cloudrouter.deb",
            platform: "linux",
          },
          {
            id: "protocol-relative",
            label: "Protocol relative",
            href: "//evil.test/cloudrouter.msi",
            platform: "windows",
          },
          {
            id: "script",
            label: "Script",
            href: "javascript:alert(1)",
            platform: "windows",
          },
        ],
      },
    ],
  };
  const actions = actionsById(createCloudRouterDownloadCards(t, { catalog: published }).flatMap((card) => card.actions));

  assert.equal(
    actions.get("signed")?.href,
    "https://cdn.example.test/cloudrouter.msi?X-Amz-Signature=abc#sha256",
  );
  assert.equal(actions.get("signed")?.disabled, false);
  assert.equal(actions.get("bare-host")?.href, "https://downloads.example.test/cloudrouter.deb");
  assert.equal(actions.get("bare-host")?.disabled, false);
  assert.equal(actions.get("protocol-relative")?.disabled, true);
  assert.equal(actions.get("script")?.disabled, true);
});

test("HarmonyOS is a first-class platform across detection, the bundled catalog, and published docs", () => {
  // UA detection must see HarmonyOS before Android: NEXT UAs carry "OpenHarmony" alone and
  // HarmonyOS 2-4 UAs carry both tokens, so an Android-first check would swallow every Huawei
  // device into the plain Android branch.
  assert.equal(detectSdkworkDownloadPlatform("Mozilla/5.0 (Phone; OpenHarmony 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36"), "harmonyos");
  assert.equal(detectSdkworkDownloadPlatform("Mozilla/5.0 (Linux; Android 12; HarmonyOS; HMSCore 6.6.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/99 Mobile Safari/537.36"), "harmonyos");
  assert.equal(detectSdkworkDownloadPlatform("Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36"), "android");
  assert.equal(detectSdkworkDownloadPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile Safari/604.1"), "ios");

  // The bundled catalog ships HarmonyOS on the mobile card as a coming-soon entry, matching
  // iOS/Android until an operator publishes a real package.
  const bundledActions = actionsById(createCloudRouterDownloadCards(t).flatMap((card) => card.actions));
  const harmony = bundledActions.get("mobile-harmonyos");
  assert.ok(harmony, "bundled mobile card must ship a HarmonyOS entry");
  assert.equal(harmony?.platform, "harmonyos");
  assert.equal(harmony?.disabled, true);

  // A published catalog that gives HarmonyOS a real package renders it as the card's primary
  // action for a HarmonyOS visitor (detected-platform strategy) and as an enabled secondary.
  const published = {
    schemaVersion: "2026-05-18.sdkwork-download-catalog.v1",
    product: { id: "sdkwork-cloudrouter", name: "SdkWork CloudRouter", version: "1.0.0" },
    cards: [
      {
        id: "card-mobile",
        title: "Mobile",
        description: "m",
        kind: "mobile",
        primaryActionStrategy: "detected-platform",
        actions: [
          { id: "mobile-ios", label: "iOS", href: "", platform: "ios", disabled: true },
          {
            id: "mobile-harmonyos",
            label: "HarmonyOS",
            href: "https://example.com/cloudrouter-harmonyos-1.0.0.hap",
            platform: "harmonyos",
          },
        ],
      },
    ],
  };
  const cards = createCloudRouterDownloadCards(t, { catalog: published });
  const harmonyAction = cards[0].actions.find((action) => action.id === "mobile-harmonyos");
  assert.equal(harmonyAction?.platform, "harmonyos", "the runtime keeps the harmonyos platform on published actions");
  assert.equal(harmonyAction?.disabled, false);
  const resolved = resolveSdkworkDownloadCardActions(cards[0], "harmonyos");
  assert.equal(resolved.primaryAction.id, "mobile-harmonyos");

  // An iOS row that is explicitly parked must stay primary: replacing it with the HarmonyOS
  // package would offer an iPhone visitor a binary for a different platform.
  const resolvedForIphone = resolveSdkworkDownloadCardActions(cards[0], "ios");
  assert.equal(resolvedForIphone.primaryAction.id, "mobile-ios");
  assert.equal(resolvedForIphone.primaryAction.disabled, true);

  // When the catalog carries no iOS row at all, the first available installer is the honest
  // fallback — the card has nothing platform-specific to show.
  const withoutIos = {
    ...cards[0],
    actions: cards[0].actions.filter((action) => action.id !== "mobile-ios"),
  };
  const fallback = resolveSdkworkDownloadCardActions(withoutIos, "ios");
  assert.equal(fallback.primaryAction.id, "mobile-harmonyos");
});
