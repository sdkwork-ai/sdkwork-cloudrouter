/**
 * Narrow commons surface used by the portal bootstrap and shell entry.
 *
 * Importing the package root from the entry graph used to pull every commons
 * component and helper into one shared chunk because the root barrel is also
 * consumed by lazy routes. The Vite resolver maps the root specifier for the
 * bootstrap entry files to this core-only surface instead.
 */
export { PortalQueryProvider } from './queryClient.tsx';
export { PortalErrorBoundary } from './PortalErrorBoundary.tsx';
export { cloudRouterDocumentsReferenceRuntime } from './documents-reference-runtime-adapter.ts';
export { createCloudRouterPublicDocumentsClient } from './public-documents-client.ts';
export { Navbar } from './components/Navbar.tsx';
export { Footer } from './components/Footer.tsx';
