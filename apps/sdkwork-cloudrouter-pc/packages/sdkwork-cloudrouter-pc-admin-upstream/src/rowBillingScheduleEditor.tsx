import { useId, useMemo, useState } from 'react';
import { Globe2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatBillingAmount } from './billingPolicy';
import type {
  GroupPriceSchedule,
  GroupPriceScheduleWindow,
} from './groupPriceDraft';
import { isSupportedTimeZone, timeZoneOptions } from './timeZones';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** Default window an operator gets when they first enable an override. */
function defaultWindow(index: number): GroupPriceScheduleWindow {
  return {
    windowCode: `row_peak_${index + 1}_${Date.now().toString(36)}`,
    daysOfWeek: [1, 2, 3, 4, 5],
    startTime: '09:00:00',
    endTime: '12:00:00',
    endDayOffset: 0,
  };
}

/**
 * Per-price-row peak/off-peak override.
 *
 * The account group already owns a default schedule; this control exists for the
 * one case that default cannot express — a single resource billed in a different
 * region, whose vendor applies peak hours in its own time zone. Turning it on
 * seeds a schedule from the group default (so the operator edits a working
 * value instead of an empty form) and turning it off restores inheritance.
 *
 * Only the row's *own* zone and windows are stored; everything else keeps coming
 * from the group, which is why an empty override is not persisted at all.
 */
export function RowBillingScheduleEditor({
  schedule,
  groupSchedule,
  groupPeakMultiplier,
  groupOffPeakMultiplier,
  onChange,
}: {
  schedule: GroupPriceSchedule | undefined;
  /** The account group default, used to seed an override and to explain inheritance. */
  groupSchedule: GroupPriceSchedule;
  groupPeakMultiplier: string;
  groupOffPeakMultiplier: string;
  onChange: (schedule: GroupPriceSchedule | undefined) => void;
}) {
  const { t } = useTranslation();
  const fieldId = useId();
  const options = useMemo(() => timeZoneOptions(), []);
  const [open, setOpen] = useState(false);
  const inheriting = schedule === undefined;

  const enable = () => {
    onChange({
      timeZone: groupSchedule.timeZone,
      peakWindows: groupSchedule.peakWindows.length > 0
        ? groupSchedule.peakWindows.map((window) => ({ ...window, daysOfWeek: [...window.daysOfWeek] }))
        : [{ ...defaultWindow(0), windowCode: `row_peak_1_${Date.now().toString(36)}` }],
      holidayDates: [...groupSchedule.holidayDates],
    });
    setOpen(true);
  };

  const update = (patch: Partial<GroupPriceSchedule>) => {
    if (!schedule) return;
    onChange({ ...schedule, ...patch });
  };

  const updateWindow = (index: number, patch: Partial<GroupPriceScheduleWindow>) => {
    if (!schedule) return;
    update({
      peakWindows: schedule.peakWindows.map((window, position) =>
        position === index ? { ...window, ...patch } : window),
    });
  };

  const toggleDay = (index: number, day: number) => {
    const window = schedule?.peakWindows[index];
    if (!window) return;
    const next = window.daysOfWeek.includes(day)
      ? window.daysOfWeek.filter((value) => value !== day)
      : [...window.daysOfWeek, day].sort((left, right) => left - right);
    // 后端拒绝空星期集合；空窗口应删掉而不是保存成“永不命中”。
    if (next.length === 0) return;
    updateWindow(index, { daysOfWeek: next });
  };

  const setWindowTime = (index: number, key: 'startTime' | 'endTime', value: string) => {
    const window = schedule?.peakWindows[index];
    if (!window) return;
    const nextTime = `${value}:00`;
    const startTime = key === 'startTime' ? nextTime : window.startTime;
    const endTime = key === 'endTime' ? nextTime : window.endTime;
    updateWindow(index, { [key]: nextTime, endDayOffset: endTime <= startTime ? 1 : 0 } as Partial<GroupPriceScheduleWindow>);
  };

  const zoneLabel = schedule?.timeZone || groupSchedule.timeZone;
  const knownZone = !schedule || isSupportedTimeZone(schedule.timeZone);

  return (
    <div className="rounded-md border border-slate-200/80 bg-slate-50/60 p-2 dark:border-white/10 dark:bg-white/[0.02]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <Globe2 className="h-3 w-3 text-amber-500" />
            {t('admin.upstream.accountGroup.prices.rowSchedule.title')}
          </span>
          <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
            {inheriting
              ? t('admin.upstream.accountGroup.prices.rowSchedule.inherited', {
                zone: groupSchedule.timeZone || t('admin.upstream.accountGroup.prices.rowSchedule.noZone'),
              })
              : t('admin.upstream.accountGroup.prices.rowSchedule.overridden', {
                zone: zoneLabel,
                peak: formatBillingAmount(groupPeakMultiplier),
                offPeak: formatBillingAmount(groupOffPeakMultiplier),
              })}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {inheriting ? (
            <button
              type="button"
              className="inline-flex h-6 items-center gap-1 rounded-md border border-slate-300 px-2 text-[10px] font-medium text-slate-600 transition hover:border-amber-400 hover:text-amber-700 dark:border-white/15 dark:text-slate-300"
              onClick={enable}
            >
              <Plus className="h-3 w-3" />
              {t('admin.upstream.accountGroup.prices.rowSchedule.addOverride')}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="inline-flex h-6 items-center gap-1 rounded-md border border-slate-300 px-2 text-[10px] font-medium text-slate-600 transition hover:border-amber-400 dark:border-white/15 dark:text-slate-300"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
              >
                {open
                  ? t('admin.upstream.accountGroup.prices.rowSchedule.collapse')
                  : t('admin.upstream.accountGroup.prices.rowSchedule.expand')}
              </button>
              <button
                type="button"
                className="inline-flex h-6 items-center gap-1 rounded-md px-2 text-[10px] font-medium text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5"
                onClick={() => { onChange(undefined); setOpen(false); }}
              >
                <RotateCcw className="h-3 w-3" />
                {t('admin.upstream.accountGroup.prices.rowSchedule.inheritAgain')}
              </button>
            </>
          )}
        </div>
      </div>

      {!inheriting && open ? (
        <div className="mt-2 grid gap-2">
          <label className="grid gap-1 text-[11px]" htmlFor={`${fieldId}-zone`}>
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {t('admin.upstream.accountGroup.prices.policy.timeZoneLabel')}
            </span>
            <select
              id={`${fieldId}-zone`}
              className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] text-slate-900 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
              value={knownZone ? schedule.timeZone : (groupSchedule.timeZone || 'UTC')}
              onChange={(event) => update({ timeZone: event.currentTarget.value })}
            >
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.offset ? `${option.value} (${option.offset})` : option.value}
                </option>
              ))}
            </select>
          </label>

          {schedule.peakWindows.map((window, index) => (
            <div key={window.windowCode} className="grid gap-1.5 rounded-md border border-white/70 bg-white/80 p-1.5 dark:border-white/10 dark:bg-black/20">
              <div className="flex flex-wrap items-center gap-1">
                {WEEKDAYS.map((day) => {
                  const active = window.daysOfWeek.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={active}
                      aria-label={t(`admin.upstream.accountGroup.prices.policy.weekday.${day}`)}
                      className={`h-5 min-w-6 rounded border px-1 text-[10px] font-medium transition ${active ? 'border-amber-500 bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200' : 'border-slate-200 text-slate-500 hover:border-amber-300 dark:border-white/10 dark:text-slate-400'}`}
                      onClick={() => toggleDay(index, day)}
                    >
                      {t(`admin.upstream.accountGroup.prices.policy.weekday.${day}`)}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="time"
                  step="60"
                  aria-label={t('admin.upstream.accountGroup.prices.policy.start')}
                  value={window.startTime.slice(0, 5)}
                  className="h-6 rounded border border-slate-200 bg-white px-1 text-[11px] text-slate-900 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                  onChange={(event) => setWindowTime(index, 'startTime', event.currentTarget.value)}
                />
                <span className="text-slate-400">-</span>
                <input
                  type="time"
                  step="60"
                  aria-label={t('admin.upstream.accountGroup.prices.policy.end')}
                  value={window.endTime.slice(0, 5)}
                  className="h-6 rounded border border-slate-200 bg-white px-1 text-[11px] text-slate-900 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                  onChange={(event) => setWindowTime(index, 'endTime', event.currentTarget.value)}
                />
                {window.endDayOffset === 1 ? (
                  <span className="rounded bg-slate-100 px-1 text-[9px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    {t('admin.upstream.accountGroup.prices.policy.crossMidnight')}
                  </span>
                ) : null}
                <button
                  type="button"
                  disabled={schedule.peakWindows.length <= 1}
                  className="ml-auto inline-flex h-5 items-center gap-0.5 rounded px-1 text-[10px] text-rose-600 transition hover:bg-rose-50 disabled:opacity-40 dark:text-rose-300 dark:hover:bg-rose-500/10"
                  onClick={() => update({
                    peakWindows: schedule.peakWindows.filter((_, position) => position !== index),
                  })}
                >
                  <Trash2 className="h-3 w-3" />
                  {t('admin.upstream.accountGroup.prices.policy.removeWindow')}
                </button>
              </div>
            </div>
          ))}

          <button
            type="button"
            disabled={schedule.peakWindows.length >= 16}
            className="inline-flex h-6 w-fit items-center gap-1 rounded-md border border-dashed border-slate-300 px-2 text-[10px] font-medium text-slate-600 transition hover:border-amber-400 hover:text-amber-700 disabled:opacity-40 dark:border-white/15 dark:text-slate-300"
            onClick={() => update({
              peakWindows: [...schedule.peakWindows, defaultWindow(schedule.peakWindows.length)],
            })}
          >
            <Plus className="h-3 w-3" />
            {t('admin.upstream.accountGroup.prices.policy.addWindow')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
