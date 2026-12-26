/**
 * Stand-in for Vite's build-time `\0vite/preload-helper.js` virtual module.
 *
 * Vite injects this helper into every chunk that has dynamic imports. Rolldown
 * otherwise folds the virtual helper into a manual vendor chunk (`vendor-pdf`),
 * which makes the entry import and download jsPDF. Resolving the virtual id to
 * this real source module keeps the helper in its own tiny chunk while keeping
 * the standard modulepreload behavior for route chunks.
 */
const scriptRel = 'modulepreload';

function assetsURL(dep: string): string {
  return `/${dep.replace(/^\/+/u, '')}`;
}

const seen: Record<string, boolean | undefined> = {};

function handlePreloadError(err: unknown): never {
  const event = new Event('vite:preloadError', { cancelable: true });
  (event as Event & { payload?: unknown }).payload = err;
  window.dispatchEvent(event);
  if (!event.defaultPrevented) {
    throw err;
  }
  throw err;
}

export async function __vitePreload<T>(
  baseModule: () => Promise<T>,
  deps?: readonly string[],
  _importerUrl?: string,
): Promise<T> {
  if (deps && deps.length > 0) {
    const links = document.getElementsByTagName('link');
    const cspNonceMeta = document.querySelector('meta[property=csp-nonce]') as HTMLElement | null;
    const cspNonce = cspNonceMeta?.nonce || cspNonceMeta?.getAttribute('nonce');
    const resolver = (import.meta as ImportMeta & { resolve?: (s: string) => string }).resolve;
    const importMetaResolve = (specifier: string): string => {
      if (resolver) {
        return resolver(specifier);
      }
      return new URL(specifier, import.meta.url).href;
    };
    const tasks: Promise<void>[] = [];
    for (const dep of deps) {
      const resolved = importMetaResolve(assetsURL(dep));
      if (resolved in seen) {
        continue;
      }
      seen[resolved] = true;
      const isCss = resolved.endsWith('.css');
      let alreadyPresent = false;
      for (let i = links.length - 1; i >= 0; i -= 1) {
        const link = links[i];
        if (link && link.href === resolved && (!isCss || link.rel === 'stylesheet')) {
          alreadyPresent = true;
          break;
        }
      }
      if (alreadyPresent) {
        continue;
      }
      const link = document.createElement('link');
      link.rel = isCss ? 'stylesheet' : scriptRel;
      if (!isCss) {
        link.as = 'script';
      }
      link.crossOrigin = '';
      link.href = resolved;
      if (cspNonce) {
        link.setAttribute('nonce', cspNonce);
      }
      document.head.appendChild(link);
      if (isCss) {
        tasks.push(new Promise<void>((resolvePromise, rejectPromise) => {
          link.addEventListener('load', () => resolvePromise());
          link.addEventListener('error', () => rejectPromise(new Error(`Unable to preload CSS for ${resolved}`)));
        }));
      }
    }
    const results = await Promise.allSettled(tasks);
    for (const result of results) {
      if (result.status === 'rejected') {
        handlePreloadError(result.reason);
      }
    }
  }

  try {
    return await baseModule();
  } catch (error) {
    handlePreloadError(error);
  }
}
