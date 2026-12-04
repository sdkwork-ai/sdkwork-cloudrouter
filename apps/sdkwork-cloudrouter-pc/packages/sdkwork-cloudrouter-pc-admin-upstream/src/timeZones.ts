/**
 * IANA time-zone options for the peak/off-peak schedule picker.
 *
 * The picker must offer zones the backend validates against the IANA database,
 * so every option is checked with `Intl.DateTimeFormat` before it is shown: a
 * zone the browser cannot format is a zone the runtime cannot resolve either.
 *
 * Two guarantees keep this list useful in an international deployment:
 *
 * 1. It is not a short hard-coded list of Chinese zones. The common zones plus
 *    every zone the runtime reports support its actual tenant base, which is
 *    what makes "the peak hours are read in the vendor's zone" workable for a
 *    vendor billed in `America/Los_Angeles`.
 * 2. Nothing user-visible is stored: the option label is a time-zone name (a
 *    proper noun, never translated) plus the *current* UTC offset, so the label
 *    follows daylight saving instead of freezing a translation.
 */

/** Zones offered first — the region presets every operator recognises. */
const COMMON_ZONES: readonly string[] = [
  'UTC',
  'Asia/Shanghai',
  'Asia/Hong_Kong',
  'Asia/Taipei',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Asia/Singapore',
  'Asia/Bangkok',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Moscow',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Australia/Sydney',
  'Pacific/Auckland',
];

/** True when the runtime can format a date in `timeZone`. */
export function isSupportedTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

/**
 * Current UTC offset of `timeZone` as a compact `UTC+08:00` string.
 *
 * Uses the zone rules for `at`, so a zone observes summer time correctly instead
 * of showing a fixed offset.
 */
export function timeZoneOffsetLabel(timeZone: string, at: Date = new Date()): string {
  if (!isSupportedTimeZone(timeZone)) return '';
  try {
    const name = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'longOffset',
    })
      .formatToParts(at)
      .find((part) => part.type === 'timeZoneName')?.value;
    // `longOffset` yields "GMT+08:00" (and plain "GMT" for UTC).
    if (!name) return '';
    if (name === 'GMT' || name === 'UTC') return 'UTC+00:00';
    return name.replace(/^GMT/u, 'UTC');
  } catch {
    return '';
  }
}

/** Zone options for the picker: common presets first, then every resolved zone. */
export function timeZoneOptions(at: Date = new Date()): Array<{ value: string; offset: string }> {
  const resolved = typeof Intl.supportedValuesOf === 'function'
    ? Intl.supportedValuesOf('timeZone')
    : [];
  const values = [...new Set([...COMMON_ZONES, ...resolved])]
    .filter(isSupportedTimeZone);
  return values.map((value) => ({ value, offset: timeZoneOffsetLabel(value, at) }));
}

/**
 * Wall-clock hour in `timeZone` for an instant, as a 0–23 integer.
 *
 * The schedule preview uses it to state which of the configured windows is
 * active *right now*, which is the question an operator actually asks when they
 * look at "peak hours 09:00–12:00" in a zone that is not their own.
 */
export function zonedHour(timeZone: string, at: Date = new Date()): number {
  if (!isSupportedTimeZone(timeZone)) return 0;
  const hour = Number(new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(at));
  return Number.isFinite(hour) ? hour % 24 : 0;
}
