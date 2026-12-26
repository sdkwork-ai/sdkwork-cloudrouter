/**
 * Deferred domain-service provider wiring.
 *
 * The provider module statically imports every owner app SDK (account, order,
 * membership, payment, promotion). Wiring it during module evaluation used to
 * place all of those generated clients in the initial portal chunk even though
 * the home page never calls them. `configureCloudRouterDomainServiceProviders`
 * remains the bootstrap entrypoint; the actual import runs on demand through
 * `ensureCloudRouterDomainServiceProviders()` from the routes/widgets that use
 * these services.
 */
let configured = false;
let pending: Promise<void> | null = null;

export function configureCloudRouterDomainServiceProviders(): void {
  // Intentionally deferred: `ensureCloudRouterDomainServiceProviders` performs
  // the dynamic import lazily when a commerce surface needs the services.
}

export function ensureCloudRouterDomainServiceProviders(): Promise<void> {
  if (configured) {
    return Promise.resolve();
  }
  pending ??= import('@sdkwork/cloudroutes-pc-commons/domain-service-providers').then((module) => {
    if (!configured) {
      module.configureCloudRouterDomainServiceProviders();
      configured = true;
    }
  }).finally(() => {
    pending = null;
  });
  return pending;
}
