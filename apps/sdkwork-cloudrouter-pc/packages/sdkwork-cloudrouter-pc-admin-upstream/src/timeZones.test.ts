import { describe, expect, it } from 'vitest';
import {
  isSupportedTimeZone,
  timeZoneOffsetLabel,
  timeZoneOptions,
  zonedHour,
} from './timeZones';

describe('timeZones', () => {
  it('accepts IANA zones the runtime can format and rejects unknown ones', () => {
    expect(isSupportedTimeZone('Asia/Shanghai')).toBe(true);
    expect(isSupportedTimeZone('America/Los_Angeles')).toBe(true);
    expect(isSupportedTimeZone('UTC')).toBe(true);
    expect(isSupportedTimeZone('Asia/Nowhere')).toBe(false);
    expect(isSupportedTimeZone('')).toBe(false);
  });

  it('reports the offset in effect at the given instant, not a fixed one', () => {
    const january = new Date('2026-01-15T00:00:00Z');
    const july = new Date('2026-07-15T00:00:00Z');
    // 洛杉矶在冬令时是 UTC-8，夏令时是 UTC-7：偏移量必须随季节变化，
    // 否则运营看到的“当前时区”在换季时是错的。
    expect(timeZoneOffsetLabel('America/Los_Angeles', january)).toBe('UTC-08:00');
    expect(timeZoneOffsetLabel('America/Los_Angeles', july)).toBe('UTC-07:00');
    expect(timeZoneOffsetLabel('Asia/Shanghai', january)).toBe('UTC+08:00');
    expect(timeZoneOffsetLabel('Asia/Nowhere', january)).toBe('');
  });

  it('offers the common presets first and every option is resolvable', () => {
    const options = timeZoneOptions();
    expect(options[0].value).toBe('UTC');
    expect(options.some((option) => option.value === 'Asia/Shanghai')).toBe(true);
    expect(options.some((option) => option.value === 'America/New_York')).toBe(true);
    for (const option of options) {
      expect(isSupportedTimeZone(option.value)).toBe(true);
    }
    // 同一时区不得重复出现，否则选择器会给出两个值相同的选项。
    expect(new Set(options.map((option) => option.value)).size).toBe(options.length);
  });

  it('computes the wall-clock hour in a zone rather than the local one', () => {
    const instant = new Date('2026-06-01T00:00:00Z');
    expect(zonedHour('UTC', instant)).toBe(0);
    expect(zonedHour('Asia/Shanghai', instant)).toBe(8);
    expect(zonedHour('America/New_York', instant)).toBe(20);
    expect(zonedHour('Asia/Nowhere', instant)).toBe(0);
  });
});
