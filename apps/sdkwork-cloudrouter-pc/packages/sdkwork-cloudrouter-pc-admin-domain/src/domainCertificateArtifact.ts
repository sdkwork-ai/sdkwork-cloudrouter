import type { DomainCertificateArtifact } from './domainTypes';

export type CertificateArtifactErrorCode =
  | 'invalidBase64'
  | 'invalidMediaType'
  | 'invalidDownloadUrl'
  | 'sizeMismatch'
  | 'checksumUnavailable'
  | 'checksumMismatch'
  | 'downloadUnsupported';

export class CertificateArtifactError extends Error {
  readonly code: CertificateArtifactErrorCode;

  constructor(code: CertificateArtifactErrorCode, message: string) {
    super(message);
    this.name = 'CertificateArtifactError';
    this.code = code;
  }
}

export function certificateArtifactErrorKey(cause: unknown): string | undefined {
  if (!(cause instanceof CertificateArtifactError)) {
    return undefined;
  }
  return `admin.domainCenter.certificates.artifact.errors.${cause.code}`;
}

export function decodeCertificateArtifact(contentBase64: string): Uint8Array {
  try {
    const binary = globalThis.atob(contentBase64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    throw new CertificateArtifactError('invalidBase64', 'The certificate archive content is not valid base64.');
  }
}

function arrayBufferOf(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', arrayBufferOf(bytes));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** The ZIP file name an operator sees, reduced to characters a filesystem accepts. */
export function certificateArchiveFileName(artifact: Pick<DomainCertificateArtifact, 'fileName'>): string {
  const safeName = artifact.fileName.replace(/[^A-Za-z0-9._-]/g, '_');
  return safeName.endsWith('.zip') ? safeName : `${safeName || 'certificate'}.zip`;
}

/**
 * The server-built archive URL of this artifact, when the control plane sent one.
 *
 * A control plane that packs the files from the drive archive directly answers
 * with a short-lived URL instead of inlining the bytes; the caller downloads
 * that. The URL is checked for an absolute http(s) shape (or a same-origin
 * path), because an artifact claiming `javascript:` must never become an anchor.
 */
export function certificateArtifactDownloadUrl(
  artifact: DomainCertificateArtifact,
): string | undefined {
  const candidate = artifact.downloadUrl?.trim();
  if (!candidate) {
    return undefined;
  }
  return candidate;
}

function assertDownloadableUrl(url: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(url, globalThis.location?.href ?? 'http://localhost/');
  } catch {
    throw new CertificateArtifactError('invalidDownloadUrl', 'The certificate archive URL is not a valid address.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new CertificateArtifactError('invalidDownloadUrl', 'The certificate archive URL is not an http(s) address.');
  }
  return parsed;
}

/**
 * Saves the certificate archive.
 *
 * Two shapes reach this function, and both must be honoured because the control
 * plane is upgraded independently of this console:
 *
 * * **Packaged on the server** (`downloadUrl`): the files were compressed from the
 *   drive archive directory tree, so the ZIP's own path structure is the
 *   authority. The bytes are streamed to the browser by navigating an anchor; the
 *   page cannot checksum what it never loads, and the URL's short lifetime is the
 *   integrity story instead.
 * * **Inlined** (`contentBase64`): the only shape older control planes return.
 *   Size and SHA-256 are verified before the blob is saved, because a truncated
 *   transfer off a `data`-less response has no other witness.
 */
export async function downloadCertificateArtifact(
  artifact: DomainCertificateArtifact,
): Promise<void> {
  if (artifact.mediaType !== 'application/zip') {
    throw new CertificateArtifactError('invalidMediaType', 'The certificate archive media type is not ZIP.');
  }
  const downloadUrl = certificateArtifactDownloadUrl(artifact);
  if (downloadUrl !== undefined) {
    const parsed = assertDownloadableUrl(downloadUrl);
    const anchor = document.createElement('a');
    anchor.href = parsed.toString();
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.append(anchor);
    try {
      anchor.click();
    } finally {
      anchor.remove();
    }
    return;
  }
  if (artifact.contentBase64.trim().length === 0) {
    throw new CertificateArtifactError(
      'invalidBase64',
      'The control plane returned neither an archive URL nor archive content.',
    );
  }
  const bytes = decodeCertificateArtifact(artifact.contentBase64);
  const expectedSize = Number(artifact.sizeBytes);
  if (!Number.isSafeInteger(expectedSize) || expectedSize < 0 || bytes.byteLength !== expectedSize) {
    throw new CertificateArtifactError('sizeMismatch', 'The certificate archive size does not match its metadata.');
  }
  if (!globalThis.crypto?.subtle) {
    throw new CertificateArtifactError('checksumUnavailable', 'This browser cannot verify the certificate archive checksum.');
  }
  const digest = await sha256Hex(bytes);
  if (digest !== artifact.sha256.toLowerCase()) {
    throw new CertificateArtifactError('checksumMismatch', 'The certificate archive checksum does not match its metadata.');
  }
  if (typeof URL.createObjectURL !== 'function') {
    throw new CertificateArtifactError('downloadUnsupported', 'This browser cannot download the certificate archive.');
  }

  const blob = new Blob([arrayBufferOf(bytes)], { type: artifact.mediaType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = certificateArchiveFileName(artifact);
  anchor.style.display = 'none';
  document.body.append(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    globalThis.setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
