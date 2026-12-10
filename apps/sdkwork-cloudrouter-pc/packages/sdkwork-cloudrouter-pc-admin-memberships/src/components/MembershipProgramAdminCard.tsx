import { Award, UsersRound } from 'lucide-react';
import { MembershipFormError } from './MembershipFormControls';
import type {
  MembershipsAdminProgram,
  MembershipsAdminProgramContact,
} from '../membershipsService';

export interface MembershipProgramAdminCardLabels {
  enabled: string;
  joined: string;
  maxMembers: string;
  capHint: string;
  save: string;
  saving: string;
  contactTitle: string;
  contactQr: string;
  contactWecomId: string;
  contactNote: string;
  contactHint: string;
  loading: string;
}

export interface MembershipProgramAdminCardProps {
  audience: 'angel' | 'board';
  title: string;
  description: string;
  program: MembershipsAdminProgram | null;
  enabled: boolean;
  caps: Record<string, string>;
  contact: Required<MembershipsAdminProgramContact>;
  error: string | null;
  saving: boolean;
  labels: MembershipProgramAdminCardLabels;
  onEnabledChange: (enabled: boolean) => void;
  onCapChange: (planId: string, value: string) => void;
  onContactChange: (field: keyof Required<MembershipsAdminProgramContact>, value: string) => void;
  onSave: () => void;
}

/**
 * Admin card for one qualification program (angel or private board).
 *
 * Each program has one switch and per-tier caps; the enterprise WeChat contact
 * is configured here so the purchase surface can show a direct contact channel
 * for that audience.
 */
export function MembershipProgramAdminCard({
  audience,
  title,
  description,
  program,
  enabled,
  caps,
  contact,
  error,
  saving,
  labels,
  onEnabledChange,
  onCapChange,
  onContactChange,
  onSave,
}: MembershipProgramAdminCardProps) {
  const Icon = audience === 'board' ? UsersRound : Award;
  return (
    <div
      className={`flex shrink-0 flex-col gap-3 rounded-xl border px-4 py-3 ${
        audience === 'board'
          ? 'border-indigo-200 bg-indigo-50/70 dark:border-indigo-500/20 dark:bg-indigo-500/5'
          : 'border-amber-200 bg-amber-50/70 dark:border-amber-500/20 dark:bg-amber-500/5'
      }`}
      data-admin-membership-program={audience}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-lg ${
              audience === 'board'
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
            }`}
          >
            <Icon aria-hidden="true" className="h-4 w-4" />
          </span>
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">{title}</div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{description}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              checked={enabled}
              className="h-4 w-4 rounded border-slate-300 text-lobster-600 focus:ring-lobster-500"
              data-admin-membership-program-enabled={audience}
              onChange={(event) => onEnabledChange(event.target.checked)}
              type="checkbox"
            />
            {labels.enabled}
          </label>
          <button
            className="inline-flex items-center gap-1 rounded-md bg-lobster-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-lobster-700 disabled:cursor-not-allowed disabled:opacity-60"
            data-admin-membership-program-save={audience}
            disabled={saving}
            onClick={onSave}
            type="button"
          >
            {saving ? labels.saving : labels.save}
          </button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {program?.tiers.map((tier) => (
          <label
            className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-white/80 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
            data-admin-membership-program-tier={`${audience}:${tier.planId}`}
            key={tier.planId}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {tier.name || tier.planCode}
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                {labels.joined} {tier.memberCount}
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="whitespace-nowrap">{labels.maxMembers}</span>
              <input
                className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-lobster-500 focus:outline-none focus:ring-1 focus:ring-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                data-admin-membership-program-cap={`${audience}:${tier.planId}`}
                min={0}
                onChange={(event) => onCapChange(tier.planId, event.target.value)}
                step={1}
                type="number"
                value={caps[tier.planId] ?? ''}
              />
              <span className="whitespace-nowrap text-[11px] text-slate-400 dark:text-slate-500">{labels.capHint}</span>
            </span>
          </label>
        ))}
        {program === null ? (
            <span className="text-xs text-slate-500 dark:text-slate-400 md:col-span-3">
            {labels.loading}
          </span>
        ) : null}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white/70 p-3 dark:border-white/10 dark:bg-white/5">
        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {labels.contactTitle}
        </div>
        <div className="mt-2 grid gap-2 md:grid-cols-3">
          <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
            {labels.contactQr}
            <input
              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
              data-admin-membership-program-contact={`${audience}:wecomQrUrl`}
              onChange={(event) => onContactChange('wecomQrUrl', event.target.value)}
              placeholder="https://..."
              type="url"
              value={contact.wecomQrUrl}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
            {labels.contactWecomId}
            <input
              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
              data-admin-membership-program-contact={`${audience}:wecomId`}
              onChange={(event) => onContactChange('wecomId', event.target.value)}
              type="text"
              value={contact.wecomId}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-slate-600 dark:text-slate-300">
            {labels.contactNote}
            <input
              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
              data-admin-membership-program-contact={`${audience}:note`}
              onChange={(event) => onContactChange('note', event.target.value)}
              type="text"
              value={contact.note}
            />
          </label>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">{labels.contactHint}</p>
      </div>

      {error ? <MembershipFormError message={error} /> : null}
    </div>
  );
}
