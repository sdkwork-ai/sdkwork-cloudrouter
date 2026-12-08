/**
 * Pure textarea <-> allowlist helpers for the CORS settings panel.
 *
 * Kept separate from the network service so the normalization rules are unit
 * testable without the SDK runtime.
 */

/** Splits the editor textarea into trimmed, non-empty, de-duplicated origins. */
export function parseOriginLines(text: string): string[] {
  const seen = new Set<string>();
  const origins: string[] = [];
  for (const raw of text.split(/\r?\n/u)) {
    const origin = raw.trim();
    if (!origin || seen.has(origin)) {
      continue;
    }
    seen.add(origin);
    origins.push(origin);
  }
  return origins;
}

/** Renders the allowlist back into one-origin-per-line editor text. */
export function formatOriginLines(origins: readonly string[]): string {
  return origins.join('\n');
}

/**
 * Splits a method/header editor value into trimmed, de-duplicated entries.
 *
 * Commas and newlines are both accepted because operators paste either form;
 * header names are compared case-insensitively, which is how the server stores
 * them.
 */
export function parseEntryList(text: string): string[] {
  const seen = new Set<string>();
  const values: string[] = [];
  for (const raw of text.split(/[\r\n,]+/u)) {
    const value = raw.trim();
    if (!value) {
      continue;
    }
    const key = value.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    values.push(value);
  }
  return values;
}
