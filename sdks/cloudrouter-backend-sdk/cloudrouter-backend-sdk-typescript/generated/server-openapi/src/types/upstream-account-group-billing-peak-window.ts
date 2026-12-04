/** One weekly peak window, evaluated in the schedule time zone. */
export interface UpstreamAccountGroupBillingPeakWindow {
  /** ISO weekdays the window starts on (1 = Monday .. 7 = Sunday). Sorted and deduplicated on save. */
  daysOfWeek: number[];
  /** 0 when the window ends on the same day, 1 when it crosses midnight and ends on the next day. */
  endDayOffset: 0 | 1;
  /** Window end (exclusive) as HH:mm:ss wall-clock time in the schedule time zone. */
  endTime: string;
  /** True when the window only applies on holiday dates. */
  holidayOnly?: boolean;
  /** Window start (inclusive) as HH:mm:ss wall-clock time in the schedule time zone. */
  startTime: string;
  /** Stable identifier of the window, unique within the schedule; generated when omitted. */
  windowCode: string;
}
