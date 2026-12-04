import { useMemo, useState } from 'react';
import { CalendarClock, Globe2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  PLATFORM_BILLING_TIME_ZONE,
  defaultBillingPolicy,
  formatBillingAmount,
  resolveBillingWindow,
  type BillingPeakWindow,
  type BillingPolicy,
} from './billingPolicy';
import { isSupportedTimeZone, timeZoneOptions } from './timeZones';
import { inputClass } from './components';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/**
 * 分组峰谷时段、时区与倍率配置。
 *
 * 统一高峰：全天都使用高峰倍率，时段仅作记录；峰谷自由：命中高峰窗口用高峰倍率，
 * 其余时间与法定节假日用空闲倍率。
 *
 * 时区是**计费语义**的一部分，不是展示偏好：同一组 `09:00–12:00` 窗口在
 * `Asia/Shanghai` 与 `America/New_York` 命中不同的真实时刻。因此这里把时区做成
 * 显式选择器，并实时回显「按该时区当前是高峰还是空闲」，运营不需要自己换算。
 * 存储只保存 IANA 名称，界面上看到的偏移量随夏令时实时计算。
 */
export function BillingPolicyEditor({
  policy,
  onChange,
}: {
  policy: BillingPolicy;
  onChange: (policy: BillingPolicy) => void;
}) {
  const { t, i18n } = useTranslation();
  const [holidayDraft, setHolidayDraft] = useState(() => policy.holidayDates.join(', '));
  const update = (patch: Partial<BillingPolicy>) => onChange({ ...policy, ...patch });
  const uniform = policy.mode === 'uniform_peak';

  const options = useMemo(() => timeZoneOptions(), []);
  const knownZone = isSupportedTimeZone(policy.timeZone);

  // 渲染期直接解析当前时段：这是纯函数派生，不需要 effect。
  const now = useMemo(() => {
    try {
      return resolveBillingWindow(policy, new Date());
    } catch {
      return null;
    }
  }, [policy]);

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

  // 窗口起止时间跨零点时必须显式标记，否则后端会按「结束早于开始」拒绝。
  const setWindowTime = (index: number, key: 'startTime' | 'endTime', value: string) => {
    const window = policy.peakWindows[index];
    if (!window) return;
    const nextTime = `${value}:00`;
    const startTime = key === 'startTime' ? nextTime : window.startTime;
    const endTime = key === 'endTime' ? nextTime : window.endTime;
    updateWindow(index, {
      [key]: nextTime,
      // 只自动补跨日标记；运营显式选过跨日就不覆盖。
      endDayOffset: endTime <= startTime ? 1 : 0,
    } as Partial<BillingPeakWindow>);
  };

  const weekdayLabel = (day: number) => t(`admin.upstream.accountGroup.prices.policy.weekday.${day}`);
  const dayRangeLabel = (days: number[]) => {
    if (days.length === 0) return '';
    const sorted = [...days].sort((left, right) => left - right);
    const contiguous = sorted.every((day, index) => index === 0 || day === sorted[index - 1] + 1);
    if (contiguous && sorted.length > 2) {
      return `${weekdayLabel(sorted[0])}–${weekdayLabel(sorted[sorted.length - 1])}`;
    }
    return sorted.map(weekdayLabel).join(' ');
  };
  const formatLocalDate = (value: string) => {
    const [year, month, day] = value.split('-');
    if (!year || !month || !day) return value;
    return new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' })
      .format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))));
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

      {/* 时区：决定窗口命中哪个真实时刻，因此单独成行并带实时解释。 */}
      <div className="mt-3 grid gap-1.5">
        <label className="grid gap-1.5" htmlFor="account-group-billing-time-zone">
          <span className="flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            <Globe2 className="h-3 w-3 text-amber-500" />
            {t('admin.upstream.accountGroup.prices.policy.timeZoneLabel')}
          </span>
          <select
            id="account-group-billing-time-zone"
            className={`${inputClass} !h-8 !text-xs`}
            value={knownZone ? policy.timeZone : PLATFORM_BILLING_TIME_ZONE}
            onChange={(event) => update({ timeZone: event.currentTarget.value })}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.offset ? `${option.value} (${option.offset})` : option.value}
              </option>
            ))}
          </select>
        </label>
        <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400" aria-live="polite">
          {uniform
            ? t('admin.upstream.accountGroup.prices.policy.zoneUniformHint', { zone: policy.timeZone || PLATFORM_BILLING_TIME_ZONE })
            : now
              ? t('admin.upstream.accountGroup.prices.policy.zonePreview', {
                zone: policy.timeZone || PLATFORM_BILLING_TIME_ZONE,
                date: formatLocalDate(now.localDate),
                time: now.localTime.slice(0, 5),
                window: now.window === 'peak'
                  ? t('admin.upstream.accountGroup.prices.policy.window.peak')
                  : now.holiday
                    ? t('admin.upstream.accountGroup.prices.policy.window.holiday')
                    : t('admin.upstream.accountGroup.prices.policy.window.offPeak'),
                multiplier: formatBillingAmount(now.multiplier),
              })
              : t('admin.upstream.accountGroup.prices.policy.zoneInvalid')}
        </p>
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
        {policy.peakWindows.length > 0 ? (
          <ul className="grid gap-1" aria-label={t('admin.upstream.accountGroup.prices.policy.windows')}>
            {policy.peakWindows.map((window) => (
              <li key={window.windowCode} className="flex flex-wrap items-center gap-2 rounded-md bg-white/70 px-2 py-1 text-[10px] text-slate-600 dark:bg-black/20 dark:text-slate-300">
                <span className="font-semibold text-slate-800 dark:text-slate-100">{dayRangeLabel(window.daysOfWeek)}</span>
                <span className="tabular-nums">
                  {window.startTime.slice(0, 5)}–{window.endTime.slice(0, 5)}
                </span>
                {window.endDayOffset === 1 ? (
                  <span className="rounded bg-slate-100 px-1 text-[9px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    {t('admin.upstream.accountGroup.prices.policy.crossMidnight')}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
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
                    aria-label={weekdayLabel(day)}
                    disabled={uniform}
                    className={`h-6 min-w-7 rounded-md border px-1 text-[10px] font-medium transition ${active ? 'border-amber-500 bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200' : 'border-slate-200 text-slate-500 hover:border-amber-300 dark:border-white/10 dark:text-slate-400'}`}
                    onClick={() => toggleDay(index, day)}
                  >
                    {weekdayLabel(day)}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="time"
                step="60"
                aria-label={t('admin.upstream.accountGroup.prices.policy.start')}
                disabled={uniform}
                value={window.startTime.slice(0, 5)}
                className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] text-slate-900 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                onChange={(event) => setWindowTime(index, 'startTime', event.currentTarget.value)}
              />
              <span className="text-slate-400">-</span>
              <input
                type="time"
                step="60"
                aria-label={t('admin.upstream.accountGroup.prices.policy.end')}
                disabled={uniform}
                value={window.endTime.slice(0, 5)}
                className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] text-slate-900 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                onChange={(event) => setWindowTime(index, 'endTime', event.currentTarget.value)}
              />
              {window.endDayOffset === 1 ? (
                <label className="inline-flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked
                    disabled={uniform}
                    onChange={() => { /* 跨日由时间比较决定，勾选状态只读。 */ }}
                  />
                  {t('admin.upstream.accountGroup.prices.policy.crossMidnight')}
                </label>
              ) : null}
              <span className="text-[10px] text-slate-400">{policy.timeZone || PLATFORM_BILLING_TIME_ZONE}</span>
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
        <label className="grid gap-1.5" htmlFor="account-group-billing-holidays">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{t('admin.upstream.accountGroup.prices.policy.holidayDates')}</span>
        </label>
        <input
          id="account-group-billing-holidays"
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
