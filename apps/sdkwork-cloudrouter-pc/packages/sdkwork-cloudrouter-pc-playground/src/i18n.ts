type AgentsWorkbenchI18nCatalogs =
  typeof import('@sdkwork/agents-pc/workbench/i18n')['agentsWorkbenchI18nCatalogs'];

/**
 * Workbench copy is a feature catalog, not portal bootstrap copy. The array is
 * populated by `loadAgentsWorkbenchI18nCatalogs()` when the Playground route
 * opens; the live binding lets the portal root pick it up on the next render.
 */
export let agentsWorkbenchI18nCatalogs: AgentsWorkbenchI18nCatalogs = [];

let loaded = false;
let pending: Promise<void> | null = null;

export function loadAgentsWorkbenchI18nCatalogs(): Promise<void> {
  if (loaded) {
    return Promise.resolve();
  }
  pending ??= import('@sdkwork/agents-pc/workbench/i18n').then((module) => {
    agentsWorkbenchI18nCatalogs = module.agentsWorkbenchI18nCatalogs;
    loaded = true;
  }).finally(() => {
    pending = null;
  });
  return pending;
}
