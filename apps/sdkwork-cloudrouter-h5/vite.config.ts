import { resolveViteEnvironment, resolveLucideReactEntry } from '../../../sdkwork-specs/tools/vite-runtime-profile.mjs';
import { createBrowserRuntimeEnvVitePlugin } from '../../../sdkwork-specs/tools/browser-runtime-env-vite.mjs';
import { buildBrowserDevRuntimeEnvDocument, resolveCredentialEntryLifecycleFromMode } from '../../scripts/lib/cloud-router-browser-env-contract.mjs';
import { WORKSPACE_SOURCE_RESOLVE_EXTENSIONS } from '../../scripts/lib/workspace-source-resolution.mjs';
import { createOemBrandAssetPlugin, resolveOemBrandingKey } from '../../scripts/lib/oem-brand-assets.mjs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createSdkworkCredentialEntryBootstrapVitePlugin, createSdkworkPublicApplicationAccessTokenVitePlugin } from '../../../sdkwork-iam/apps/sdkwork-iam-common/packages/sdkwork-iam-credential-entry/src/vite.ts';
import { loadEnvFile } from '../../scripts/lib/merge-env-file.mjs';
import { readOemDevSurfaceEnv, resolveOemDevBrowserApiOrigin } from '../../scripts/lib/oem-dev-surface-env.mjs';
import { resolveCloudRouterBrowserDeployApplicationId } from '../../scripts/dev/cloud-router-application-env.mjs';
import { PORTAL_DEV_WATCH_IGNORED } from '../../scripts/lib/portal-dev-watch-ignored.mjs';
import {
  PORTAL_DEV_NO_STORE_HEADERS,
  createPortalDevNoStorePlugin,
} from '../../scripts/lib/portal-dev-no-store.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { resolveBrowserDistOutDir } from '../../../sdkwork-specs/tools/browser-dist-layout.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Adaptive Web renderer cache label (APP_RUNTIME_TOPOLOGY_SPEC.md §8.2).
 *
 * The framework-owned adaptive ingress attributes every `/node_modules/.vite/`
 * dependency URL to a renderer by the cache label segment, which MUST equal the
 * renderer application-root basename (`sdkwork-cloudrouter-h5`). An unlabeled
 * cache (Vite's default `node_modules/.vite`) is rejected with 410 "cache URL is
 * stale" before it reaches this server, which leaves the H5 page blank behind
 * `pnpm dev` / `pnpm dev:cloud`.
 */
const ADAPTIVE_RENDERER_CACHE_LABEL = path.basename(__dirname);

const RUNTIME_ENV_DOCUMENT_PATH = '/runtime-env.json';
const H5_SURFACE_ID = 'sdkwork-cloudrouter-h5';

/**
 * Serve-only runtime document (ENVIRONMENT_SPEC.md §5.1.0.1, shared contract in
 * `scripts/lib/cloud-router-browser-env-contract.mjs`).
 *
 * `public/runtime-env.json` is the deploy-time document materialized by the
 * canonical browser build runner immediately before `vite build`; a leftover
 * of a previous cloud-profile build would otherwise be served verbatim by the
 * dev server and point the browser at the deploy-time cloud edge
 * (`https://api-<suffix>.<base-domain>`), breaking the same-origin dev
 * contract. In dev the page origin IS the adaptive web ingress, so the
 * canonical API paths are always same-origin relative paths and the ingress
 * fans them out server-side — identically for the standalone and cloud
 * profiles.
 *
 * The middleware wiring is the shared Vite integration factory
 * (APP_RUNTIME_ENV_SPEC.md §6, sdkwork-specs/tools/browser-runtime-env-vite.mjs);
 * this app only authors its document VALUES.
 */
function cloudrouterRuntimeEnvDocumentPlugin(mode: string, oemDevEnv: NodeJS.ProcessEnv = {}): Plugin {
  return createBrowserRuntimeEnvVitePlugin({
    name: 'cloudrouter-runtime-env-document',
    path: RUNTIME_ENV_DOCUMENT_PATH,
    resolveServeDocument: () => {
      const browserApiOrigin = resolveOemDevBrowserApiOrigin();
      if (browserApiOrigin) {
        // Explicit OEM cross-origin online-dev mode: H5 calls the selected OEM
        // edge directly, so the document publishes the same cross-origin shape
        // the deployed cloud client uses.
        return JSON.stringify({
          environment: 'production',
          deploymentProfile: 'cloud',
          profileId: 'cloud.production',
          browserOriginMode: 'cross-origin',
          appApiBaseUrl: browserApiOrigin,
          backendApiBaseUrl: browserApiOrigin,
          openApiBaseUrl: browserApiOrigin,
        });
      }
      return JSON.stringify(buildBrowserDevRuntimeEnvDocument({ profileId: mode }));
    },
  });
}

/**
 * Read the committed public application access token of one Vite mode profile.
 *
 * The per-scope `.env.<profile-id>` file is the authority
 * (`APP_ACCESS_TOKEN_SPEC.md` section 2) and packaging must bake that exact
 * value (`IAM_APPLICATION_BOOTSTRAP_SPEC.md` section 5.4.5); reading it directly
 * keeps a private operator credential in `process.env` from winning.
 */
function readProfilePublicApplicationAccessToken(
  appDir: string,
  mode: string,
  env: NodeJS.ProcessEnv = process.env,
  oemDevEnv: NodeJS.ProcessEnv = {},
): string | undefined {
  // `pnpm prod -- --oem-domain <domain>` injects the verified OEM surface env
  // overlay; its H5 public application token must win over the committed
  // default-brand profile token.
  const oemDevToken = oemDevEnv.SDKWORK_ACCESS_TOKEN?.trim();
  if (oemDevToken) {
    return oemDevToken;
  }
  const profileToken = loadEnvFile(path.join(appDir, `.env.${mode}`)).SDKWORK_ACCESS_TOKEN?.trim();
  if (profileToken) {
    return profileToken;
  }
  const processToken = env.SDKWORK_ACCESS_TOKEN?.trim();
  return processToken || undefined;
}

/**
 * Credential-entry handoff for one Vite mode.
 *
 * The dev server keeps the private bootstrap handoff for `development`; every
 * other combination (including builds and `pnpm prod`) gets the committed public
 * application token as a same-origin external script, which
 * `IAM_CREDENTIAL_ENTRY_SPEC.md` section 4 requires and the production CSP
 * (`script-src 'self'`) allows. The canonical plugin fails closed when the token
 * is missing or not public, instead of surfacing
 * `access-token-only request requires Access-Token before request dispatch`.
 */
/**
 * Resolve the H5 surface deploy application anchor for one Vite mode.
 *
 * The public application token's `app_id`/`aud` must name this surface's own
 * deploy application (`sdkwork-cloudrouter-h5`), not the PC/Flutter anchor or a
 * sibling OEM's anchor. Passing it to the credential-entry plugin makes a
 * foreign token fail the build instead of shipping a renderer whose every
 * pre-login request is rejected with `40103 invalid or expired IAM access token`.
 */
function resolveH5DeployApplicationId(mode: string, environment: string): string | undefined {
  const deploymentProfile = mode.startsWith('cloud.') ? 'cloud' : 'standalone';
  const anchor = resolveCloudRouterBrowserDeployApplicationId({
    deploymentProfile,
    environment,
    surfaceId: H5_SURFACE_ID,
  });
  return anchor || undefined;
}

function createCredentialEntryPlugins(
  appDir: string,
  mode: string,
  environment: string,
  command: 'build' | 'serve',
  oemDevEnv: NodeJS.ProcessEnv = {},
): Plugin[] {
  const lifecycle = resolveCredentialEntryLifecycleFromMode(mode, environment);
  if (command === 'serve' && lifecycle === 'development') {
    const developmentPlugin = createSdkworkCredentialEntryBootstrapVitePlugin({
      accessToken: process.env.SDKWORK_ACCESS_TOKEN,
      environment: lifecycle,
    });
    return developmentPlugin ? [developmentPlugin] : [];
  }
  return [
    createSdkworkPublicApplicationAccessTokenVitePlugin({
      accessToken: readProfilePublicApplicationAccessToken(appDir, mode, process.env, oemDevEnv),
      applicationId: resolveH5DeployApplicationId(mode, environment),
      environment: lifecycle,
      profileId: mode,
    }),
  ];
}

/**
 * Performance-only HTML shaping for the H5 surface.
 *
 * - Adds `defer` to the credential-entry token scripts so they stop blocking
 *   HTML parsing and subresource discovery (they still execute before module
 *   scripts and remain same-origin / CSP-safe).
 * - Preloads `/runtime-env.json` in parallel with the entry JS so bootstrap
 *   does not wait for an extra serialized round trip.
 * - Requests high fetch priority for the entry module script.
 * - Serves the dedicated cashier shell for `/cashier/{token}` in dev so the
 *   local renderer exercises the same entry as production.
 */
function cloudrouterH5PerformanceHtmlPlugin(): Plugin {
  return {
    name: 'cloudrouter-h5-performance-html',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        let output = html.replace(
          /<script\s+src="(\/credential-entry-bootstrap-[^"]+\.js)"><\/script>/gu,
          '<script defer src="$1"></script>',
        );
        output = output.replace(
          /<script\s+type="module"\s+crossorigin\s+src="([^"]+)"><\/script>/gu,
          '<script type="module" crossorigin fetchpriority="high" src="$1"></script>',
        );
        if (!/rel="preload"[^>]+runtime-env\.json/u.test(output)) {
          output = output.replace(
            '</head>',
            '    <link rel="preload" as="fetch" href="/runtime-env.json" crossorigin="use-credentials" />\n  </head>',
          );
        }
        return output;
      },
    },
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        const url = request.url ?? '';
        const pathname = url.split('?')[0];
        if (
          (request.method === 'GET' || request.method === 'HEAD')
          && /^\/cashier\/[^/]+\/?$/u.test(pathname)
        ) {
          const query = url.includes('?') ? url.slice(url.indexOf('?')) : '';
          request.url = `/cashier.html${query}`;
        }
        next();
      });
    },
  };
}

/**
 * Writes `.gz` and `.br` sidecars for emitted JS/CSS/HTML payloads so the edge
 * can serve precompressed immutable assets (`gzip_static`) instead of
 * compressing every request on the CPU.
 */
function cloudrouterH5PrecompressPlugin(): Plugin {
  return {
    name: 'cloudrouter-h5-precompress',
    apply: 'build',
    writeBundle(options, bundle) {
      const outDir = options.dir ? path.resolve(options.dir) : '';
      if (!outDir) {
        return;
      }
      for (const [fileName, output] of Object.entries(bundle)) {
        if (!/\.(?:js|mjs|css|html|json|svg)$/u.test(fileName)) {
          continue;
        }
        if (output.type !== 'chunk' && output.type !== 'asset') {
          continue;
        }
        const filePath = path.join(outDir, fileName);
        const bytes = readFileSync(filePath);
        if (bytes.length < 1024) {
          continue;
        }
        writeFileSync(`${filePath}.gz`, gzipSync(bytes, { level: 9 }));
        writeFileSync(`${filePath}.br`, brotliCompressSync(bytes));
      }
    },
  };
}

// Canonical Adaptive Web H5 production layout:
//   dist/<deploymentProfile>/<envAlias> — e.g. dist/cloud/dev, dist/cloud/prod
// (browser-dist-layout.mjs is the authority; FRONTEND_CODE_SPEC.md §7.)
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, __dirname, '');
  const oemDevEnv = command === 'serve' ? readOemDevSurfaceEnv({ configDir: __dirname }) : {};
  const effectiveEnv = { ...env, ...oemDevEnv };
  return {
  // Renderer-owned, label-carrying dependency cache (see
  // ADAPTIVE_RENDERER_CACHE_LABEL): the adaptive ingress routes
  // `/node_modules/.vite/<label>/...` back to this renderer.
  cacheDir: path.resolve(__dirname, 'node_modules/.vite', ADAPTIVE_RENDERER_CACHE_LABEL),
  // Authored TypeScript must win over gitignored `tsc` siblings inside the
  // source-linked workspace packages (see workspace-source-resolution.mjs):
  // a stale `.js` shadowing a fresh `.ts` produced the runtime
  // "Cannot read properties of undefined (reading 'demandClaims')" crash.
  resolve: {
    extensions: [...WORKSPACE_SOURCE_RESOLVE_EXTENSIONS],
    // Sibling workspace packages (order mobile UI, shared mobile primitives)
    // carry their own pnpm store links to React and the router. Resolve every
    // copy of the runtime dependencies from this app so the cashier shares one
    // React/React Router/i18next instance with the console shell.
    dedupe: [
      'react',
      'react-dom',
      'react-router',
      'react-router-dom',
      'react-i18next',
      'i18next',
      'lucide-react',
      'motion',
      // Without dedupe the optimizer scan resolves '@sdkwork/sdk-common'
      // from whichever importer it crawls first — a generated SDK tree
      // carrying a nested, older 1.0.9 copy whose dist lacks
      // `resolveBaseUrlWithAlignProtocol` — and every importer then gets
      // that stale bundle ("does not provide an export named ...").
      // Deduping pins resolution to this app's workspace-linked 1.0.10.
      '@sdkwork/sdk-common',
    ],
  },
  optimizeDeps: {
    // '@sdkwork/utils' is a workspace source-entry package (its exports map
    // to src/*.ts). Left to the optimizer crawl, the first importer it scans
    // wins for every importer: a generated SDK tree carrying a nested,
    // older published copy (0.11.0 dist without `TOKEN_POINTS_SCALE`) got
    // bundled for all importers, including sdkwork-account-service which
    // links the current workspace source. Excluding it serves the linked
    // source per importer, like the PC renderer's PORTAL_SOURCE_OPTIMIZE_EXCLUDE.
    exclude: ['@sdkwork/utils'],
  },
  server: {
    headers: PORTAL_DEV_NO_STORE_HEADERS,
    watch: {
      // Screenshot/trace output is local test artifact, not app source.
      // Watching it can throw EBUSY on Windows and kill the H5 renderer.
      ignored: [...PORTAL_DEV_WATCH_IGNORED],
    },
  },
  plugins: [
    createPortalDevNoStorePlugin(),
    // The OAuth surface consumes IAM SDK routes, so the credential-entry
    // token must reach the module graph through the canonical credential-entry
    // plugins (IAM_CREDENTIAL_ENTRY_SPEC.md sections 4 and 6) — never through a
    // public VITE_* key or a Vite define. Development uses the private bootstrap
    // token; every other lifecycle carries the committed public application
    // token so a built/deployed renderer can start a login.
    ...createCredentialEntryPlugins(__dirname, mode, resolveViteEnvironment(mode, process.env), command, oemDevEnv),
    react(),
    tailwindcss(),
    cloudrouterRuntimeEnvDocumentPlugin(mode, oemDevEnv),
    cloudrouterH5PerformanceHtmlPlugin(),
    cloudrouterH5PrecompressPlugin(),
    createOemBrandAssetPlugin({
      rootDir: path.resolve(__dirname, '../..'),
      oemKey: resolveOemBrandingKey({ ...effectiveEnv, ...process.env }),
    }),
  ],
  build: {
    outDir: resolveBrowserDistOutDir(resolveViteEnvironment(mode), process.env.SDKWORK_DEPLOYMENT_PROFILE),
    emptyOutDir: true,
    target: 'esnext',
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        cashier: path.resolve(__dirname, 'cashier.html'),
      },
    },
  },
  };
});
