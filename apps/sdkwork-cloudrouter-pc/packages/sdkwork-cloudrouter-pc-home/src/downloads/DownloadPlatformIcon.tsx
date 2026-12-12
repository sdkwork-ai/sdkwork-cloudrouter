import { Container, Package, Ship } from 'lucide-react';
import type { SdkworkDownloadPlatform } from '@sdkwork/cloudrouter-pc-downloads';

/**
 * Platform marks for the download menu rows.
 *
 * Platform identity is product copy, so the glyphs live here in the home package while the
 * shared `SdkworkDownloadMenu` from `@sdkwork/appbase-pc-react` owns the row layout around
 * them — the same split the BirdCoder2 portal uses for its OS marks. Docker and Helm have no
 * portal counterpart; they reuse the lucide container/ship glyphs at the same 16px size so
 * every row carries a mark of the same weight.
 */
export function DownloadPlatformIcon({ platform }: { platform: SdkworkDownloadPlatform }) {
  switch (platform) {
    case 'macos':
    case 'ios':
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="w-4 h-4 shrink-0">
          <path d="M13.6 10.4c0-2 1.65-2.96 1.72-3-.94-1.37-2.4-1.56-2.91-1.58-1.22-.13-2.41.73-3.03.73-.63 0-1.58-.71-2.6-.69-1.32.02-2.55.77-3.23 1.96-1.39 2.4-.36 5.95.98 7.9.66.95 1.44 2.02 2.47 1.98 1-.04 1.38-.64 2.58-.64 1.2 0 1.54.64 2.59.62 1.07-.02 1.74-.96 2.39-1.92.76-1.1 1.07-2.18 1.09-2.24-.02-.01-2.05-.79-2.05-3.12ZM11.62 4.52c.54-.66.91-1.58.81-2.5-.78.03-1.74.52-2.3 1.18-.5.58-.94 1.52-.82 2.42.87.07 1.77-.44 2.31-1.1Z" />
        </svg>
      );
    case 'windows':
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="w-4 h-4 shrink-0">
          <path d="M2.5 3.6 9.3 2.6v6.8H2.5V3.6Zm7.7-1.1 7.3-1.1v8H10.2V2.5ZM2.5 10.3h6.8v6.9l-6.8-1V10.3Zm7.7 0h7.3v8.1l-7.3-1.1v-7Z" />
        </svg>
      );
    case 'harmonyos':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="w-4 h-4 shrink-0">
          <circle cx="10" cy="10" r="6.75" />
          <path d="M6.4 10.6c1-2.2 2.3-3.4 3.6-3.4s2.6 1.2 3.6 3.4" strokeLinecap="round" />
          <path d="M5.4 12.8c1.5.9 3 .9 4.6.9s3.1 0 4.6-.9" strokeLinecap="round" />
        </svg>
      );
    case 'linux':
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="w-4 h-4 shrink-0">
          <path d="M10 2.2c-2.05 0-3.2 1.55-3.2 3.85 0 .92.22 1.78.08 2.46-.22 1.06-1.66 2.55-1.66 4.42 0 1.48.72 2.57 1.65 3.12-.28.35-.74.66-.74 1.13 0 .54.68.82 1.66.82.78 0 1.35-.24 1.67-.58h1.08c.32.34.89.58 1.67.58.98 0 1.66-.28 1.66-.82 0-.47-.46-.78-.74-1.13.93-.55 1.65-1.64 1.65-3.12 0-1.87-1.44-3.36-1.66-4.42-.14-.68.08-1.54.08-2.46 0-2.3-1.15-3.85-3.2-3.85Zm-1.1 3.7a.55.55 0 1 1 0 1.1.55.55 0 0 1 0-1.1Zm2.2 0a.55.55 0 1 1 0 1.1.55.55 0 0 1 0-1.1ZM10 7.75c.68 0 1.22.35 1.22.72 0 .37-.54.78-1.22.78s-1.22-.41-1.22-.78c0-.37.54-.72 1.22-.72Z" />
        </svg>
      );
    case 'android':
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="w-4 h-4 shrink-0">
          <path d="M6.2 4.1 5.1 2.4a.45.45 0 0 1 .76-.48l1.15 1.8a5.8 5.8 0 0 1 5.98 0l1.15-1.8a.45.45 0 1 1 .76.48L13.8 4.1A5.2 5.2 0 0 1 15.6 8H4.4a5.2 5.2 0 0 1 1.8-3.9Zm1.7 2.1a.6.6 0 1 0 0-1.2.6.6 0 0 0 0 1.2Zm4.2 0a.6.6 0 1 0 0-1.2.6.6 0 0 0 0 1.2ZM4.4 9h11.2v5.4c0 .77-.63 1.4-1.4 1.4h-.8v2.1a.9.9 0 1 1-1.8 0v-2.1H8.4v2.1a.9.9 0 1 1-1.8 0v-2.1h-.8c-.77 0-1.4-.63-1.4-1.4V9Zm-2 .5a.9.9 0 0 1 .9.9v3.2a.9.9 0 0 1 .9-.9Zm15.2 0a.9.9 0 0 1 .9.9v3.2a.9.9 0 0 1 .9-.9Z" />
        </svg>
      );
    case 'docker':
      return <Container className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'helm':
      return <Ship className="w-4 h-4 shrink-0" aria-hidden="true" />;
    case 'generic':
      return <Package className="w-4 h-4 shrink-0" aria-hidden="true" />;
  }
}
