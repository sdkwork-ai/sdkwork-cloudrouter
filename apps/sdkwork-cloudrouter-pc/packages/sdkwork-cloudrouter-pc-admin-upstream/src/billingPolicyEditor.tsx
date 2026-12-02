import { useState } from 'react';
import { CalendarClock, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  defaultBillingPolicy,
  formatBillingAmount,
  type BillingPeakWindow,
  type BillingPolicy,
} from './billingPolicy';
import { inputClass } from './components';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/**
 * 分组峰谷时段与倍率配置。
 *
 * 统一高峰：全天都使用高峰倍率，时段仅作记录；峰谷自由：命中高峰窗口用高峰倍率，
 * 其余时间与法定节假日用空闲倍率。配置随分组保存（metadata.billingPolicy）。
 */
export function BillingPolicyEditor({
  policy,
  onChange,
}: {
  policy: BillingPolicy;
  onChange: (policy: BillingPolicy) => void;
}) {
  const { t } = useTranslation();
  const [holidayDraft, setHolidayDraft] = useState(() => policy.holidayDates.join(', '));
  const update = (patch: Partial<BillingPolicy>) => onChange({ ...policy, ...patch });
  const uniform = policy.mode === 'uniform_peak';

  const updateWindow = (index: number, patch: Partial<BillingPeakWindow>) => {
    update({ peakWindows: policy.peakWindows.map((window, position) => position === index ? { ...window, ...patch } : window) });
  };

  const toggleDay = (index: number, day: number) => {
    const window = policy.peakWindows[index];
    if (!window) return;
    const next = window.daysOfWeek.includes(day)
      ? window.daysOfWeek.filter((value) => value !== day)
      : [...window.daysOfWeek, day].sort();
    // 至少保留一天：空窗口在后端会被拒绝，也不应静默变成“没有高峰”。
    if (next.length === 0) return;
    updateWindow(index, { daysOfWeek: next });
  };

  const addWindow = () => {
    if (policy.peakWindows.length >= 16) return;
    const next: BillingPeakWindow = {
      windowCode: `peak_custom_${policy.peakWindows.length + 1}_${Date.now().toString(36)}`,
      daysOfWeek: [1, 2, 3, 4, 5],
      startTime: '19:00:00',
      endTime: '22:00:00',
      endDayOffset: 0,
    };
    update({ peakWindows: [...policy.peakWindows, next] });
  };

  const commitHolidays = (text: string) => {
    const dates = [...new Set(text.split(/[,，\s]+/u).map((value) => value.trim()).filter(Boolean))]
      .filter((value) => /^\d{4}-\d{2}-\d{2}$/u.test(value));
    update({ holidayDates: dates });
  };

  return (
    <div className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-3 dark:border-amber-500/20 dark:bg-amber-500/[0.04]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
            <CalendarClock className="h-4 w-4 text-amber-500" />
            {t('admin.upstream.accountGroup.prices.policy.title')}
          </h4>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {t('admin.upstream.accountGroup.prices.policy.hint')}
          </p>
        </div>
        <button
          type="button"
          className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 transition hover:border-lobster-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
          onClick={() => {
            const next = defaultBillingPolicy();
            setHolidayDraft(next.holidayDates.join(', '));
            onChange(next);
          }}
        >
          <RotateCcw className="h-3 w-3" />
          {t('admin.upstream.accountGroup.prices.policy.reset')}
        </button>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid gap-1.5">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{t('admin.upstream.accountGroup.prices.policy.mode')}</span>
          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label={t('admin.upstream.accountGroup.prices.policy.mode')}>
            {(['uniform_peak', 'time_window'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={policy.mode === mode}
                className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold transition ${policy.mode === mode ? 'border-amber-500 bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200' : 'border-slate-200 bg-white text-slate-600 hover:border-amber-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'}`}
                onClick={() => update({ mode })}
              >
                {t(`admin.upstream.accountGroup.prices.policy.mode.${mode}`)}
              </button>
            ))}
          </div>
        </div>
        <label className="grid gap-1.5">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{t('admin.upstream.accountGroup.prices.policy.peakMultiplier')}</span>
          <input
            className={`${inputClass} !h-8 !text-xs`}
            value={policy.peakMultiplier}
            inputMode="decimal"
            onChange={(event) => update({ peakMultiplier: event.currentTarget.value })}
          />
        </label>
        <label className="grid gap-1.5">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{t('admin.upstream.accountGroup.prices.policy.offPeakMultiplier')}</span>
          <input
            className={`${inputClass} !h-8 !text-xs`}
            value={policy.offPeakMultiplier}
            inputMode="decimal"
            onChange={(event) => update({ offPeakMultiplier: event.currentTarget.value })}
          />
        </label>
      </div>

      <div className={`mt-3 grid gap-2 ${uniform ? 'opacity-55' : ''}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{t('admin.upstream.accountGroup.prices.policy.windows')}</span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400">
            {uniform
              ? t('admin.upstream.accountGroup.prices.policy.uniformIgnored')
              : t('admin.upstream.accountGroup.prices.policy.windowsHint', { peak: formatBillingAmount(policy.peakMultiplier), offPeak: formatBillingAmount(policy.offPeakMultiplier) })}
          </span>
        </div>
        {policy.peakWindows.map((window, index) => (
          <div key={window.windowCode} className="grid gap-2 rounded-md border border-white/70 bg-white/80 p-2 dark:border-white/10 dark:bg-black/20">
            <div className="flex flex-wrap items-center gap-1">
              {WEEKDAYS.map((day) => {
                const active = window.daysOfWeek.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={active}
                    disabled={uniform}
                    className={`h-6 min-w-7 rounded-md border px-1 text-[10px] font-medium transition ${active ? 'border-amber-500 bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200' : 'border-slate-200 text-slate-500 hover:border-amber-300 dark:border-white/10 dark:text-slate-400'}`}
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
                step="1"
                aria-label={t('admin.upstream.accountGroup.prices.policy.start')}
                disabled={uniform}
                value={window.startTime.slice(0, 5)}
                className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] text-slate-900 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                onChange={(event) => updateWindow(index, { startTime: `${event.currentTarget.value}:00` })}
              />
              <span className="text-slate-400">-</span>
              <input
                type="time"
                step="1"
                aria-label={t('admin.upstream.accountGroup.prices.policy.end')}
                disabled={uniform}
                value={window.endTime.slice(0, 5)}
                className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] text-slate-900 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                onChange={(event) => updateWindow(index, { endTime: `${event.currentTarget.value}:00` })}
              />
              <span className="text-[10px] text-slate-400">{t('admin.upstream.accountGroup.prices.policy.timeZone')}</span>
              <button
                type="button"
                disabled={uniform || policy.peakWindows.length <= 1}
                className="ml-auto inline-flex h-6 items-center gap-0.5 rounded px-1 text-[10px] text-rose-600 transition hover:bg-rose-50 disabled:opacity-40 dark:text-rose-300 dark:hover:bg-rose-500/10"
                onClick={() => update({ peakWindows: policy.peakWindows.filter((_, position) => position !== index) })}
              >
                <Trash2 className="h-3 w-3" />
                {t('admin.upstream.accountGroup.prices.policy.removeWindow')}
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          disabled={uniform || policy.peakWindows.length >= 16}
          className="inline-flex h-7 w-fit items-center gap-1 rounded-md border border-dashed border-slate-300 px-2 text-[11px] font-medium text-slate-600 transition hover:border-amber-400 hover:text-amber-700 disabled:opacity-40 dark:border-white/15 dark:text-slate-300"
          onClick={addWindow}
        >
          <Plus className="h-3 w-3" />
          {t('admin.upstream.accountGroup.prices.policy.addWindow')}
        </button>
      </div>

      <div className="mt-3 grid gap-1.5">
        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{t('admin.upstream.accountGroup.prices.policy.holidayDates')}</span>
        <input
          key={policy.holidayDates.join(',')}
          defaultValue={holidayDraft}
          placeholder="2026-10-01, 2026-10-02"
          className={`${inputClass} !h-8 !text-xs`}
          onChange={(event) => setHolidayDraft(event.currentTarget.value)}
          onBlur={(event) => commitHolidays(event.currentTarget.value)}
        />
        <span className="text-[10px] text-slate-400">{t('admin.upstream.accountGroup.prices.policy.holidayHint')}</span>
      </div>
    </div>
  );
}
