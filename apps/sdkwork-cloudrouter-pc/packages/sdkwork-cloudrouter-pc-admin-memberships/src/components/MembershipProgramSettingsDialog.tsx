import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { MembershipDialog } from './MembershipDialog';
import { MembershipProgramAdminCard } from './MembershipProgramAdminCard';
import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';
import {
  fetchMembershipAdminProgram,
  updateMembershipAdminProgram,
  type MembershipsAdminProgram,
  type MembershipsAdminProgramAudience,
  type MembershipsAdminProgramContact,
} from '../membershipsService';

const PROGRAM_AUDIENCES: MembershipsAdminProgramAudience[] = ['angel', 'board'];

type ProgramContactForm = Required<MembershipsAdminProgramContact>;

const EMPTY_CONTACT: ProgramContactForm = { wecomQrUrl: '', wecomId: '', note: '' };

export interface MembershipProgramSettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Modal for the qualification program switches.
 *
 * Angel and private-board settings used to sit inline at the top of the
 * packages page, which pushed the catalog below the fold. Keeping one button in
 * the page header and loading both programs inside a dialog preserves the
 * visual hierarchy of Plans & pricing while still exposing the switch, per-tier
 * caps, and enterprise WeChat contact for each audience.
 */
export function MembershipProgramSettingsDialog({
  isOpen,
  onClose,
}: MembershipProgramSettingsDialogProps) {
  const { t } = useTranslation();
  const [activeAudience, setActiveAudience] =
    useState<MembershipsAdminProgramAudience>('angel');
  const [programs, setPrograms] = useState<Record<
    MembershipsAdminProgramAudience,
    MembershipsAdminProgram | null
  >>({ angel: null, board: null });
  const [enabled, setEnabled] = useState<Record<MembershipsAdminProgramAudience, boolean>>({
    angel: true,
    board: true,
  });
  const [caps, setCaps] = useState<Record<
    MembershipsAdminProgramAudience,
    Record<string, string>
  >>({ angel: {}, board: {} });
  const [contacts, setContacts] = useState<Record<MembershipsAdminProgramAudience, ProgramContactForm>>({
    angel: { ...EMPTY_CONTACT },
    board: { ...EMPTY_CONTACT },
  });
  const [errors, setErrors] = useState<Record<MembershipsAdminProgramAudience, string | null>>({
    angel: null,
    board: null,
  });
  const [saving, setSaving] = useState<Record<MembershipsAdminProgramAudience, boolean>>({
    angel: false,
    board: false,
  });

  const loadProgram = useCallback(async (audience: MembershipsAdminProgramAudience) => {
    try {
      const program = await fetchMembershipAdminProgram(audience);
      setPrograms((current) => ({ ...current, [audience]: program }));
      setEnabled((current) => ({ ...current, [audience]: program.enabled }));
      setCaps((current) => ({
        ...current,
        [audience]: Object.fromEntries(
          program.tiers.map((tier) => [tier.planId, String(tier.maxMembers)]),
        ),
      }));
      setContacts((current) => ({
        ...current,
        [audience]: {
          wecomQrUrl: program.contact.wecomQrUrl ?? '',
          wecomId: program.contact.wecomId ?? '',
          note: program.contact.note ?? '',
        },
      }));
      setErrors((current) => ({ ...current, [audience]: null }));
    } catch (loadError) {
      setErrors((current) => ({
        ...current,
        [audience]: resolveProblemMessage(
          loadError,
          t,
          t(
            `admin.commerce.memberships.${audience}.error`,
            'Membership program settings could not be loaded',
          ),
        ),
      }));
    }
  }, [t]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    void Promise.all(PROGRAM_AUDIENCES.map((audience) => loadProgram(audience)));
  }, [isOpen, loadProgram]);

  const handleSave = async (audience: MembershipsAdminProgramAudience) => {
    setErrors((current) => ({ ...current, [audience]: null }));
    const program = programs[audience];
    const audienceCaps = caps[audience];
    const tiers: Array<{ planId: string; maxMembers: number }> = [];
    for (const tier of program?.tiers ?? []) {
      const maxMembers = Number.parseInt((audienceCaps[tier.planId] ?? '').trim(), 10);
      if (!Number.isInteger(maxMembers) || maxMembers < 0) {
        setErrors((current) => ({
          ...current,
          [audience]: t(
            'admin.commerce.memberships.program.invalidCapNamed',
            '{{name}} member cap must be a non-negative integer; 0 means unlimited.',
            { name: tier.name },
          ),
        }));
        return;
      }
      tiers.push({ planId: tier.planId, maxMembers });
    }
    setSaving((current) => ({ ...current, [audience]: true }));
    try {
      const saved = await updateMembershipAdminProgram(audience, {
        enabled: enabled[audience],
        tiers,
        contact: contacts[audience],
      });
      setPrograms((current) => ({ ...current, [audience]: saved }));
      setEnabled((current) => ({ ...current, [audience]: saved.enabled }));
      setCaps((current) => ({
        ...current,
        [audience]: Object.fromEntries(
          saved.tiers.map((tier) => [tier.planId, String(tier.maxMembers)]),
        ),
      }));
      setContacts((current) => ({
        ...current,
        [audience]: {
          wecomQrUrl: saved.contact.wecomQrUrl ?? '',
          wecomId: saved.contact.wecomId ?? '',
          note: saved.contact.note ?? '',
        },
      }));
    } catch (saveError) {
      setErrors((current) => ({
        ...current,
        [audience]: resolveProblemMessage(
          saveError,
          t,
          t(
            `admin.commerce.memberships.${audience}.saveError`,
            'Membership program settings could not be saved',
          ),
        ),
      }));
    } finally {
      setSaving((current) => ({ ...current, [audience]: false }));
    }
  };

  const labels = {
    enabled: t('admin.commerce.memberships.program.enabled', 'Enable'),
    joined: t('admin.commerce.memberships.program.joined', 'Joined'),
    maxMembers: t('admin.commerce.memberships.program.maxMembers', 'Member cap'),
    capHint: t('admin.commerce.memberships.program.capHint', '0 = unlimited'),
    save: t('admin.commerce.memberships.program.save', 'Save'),
    saving: t('admin.commerce.memberships.program.saving', 'Saving…'),
    contactTitle: t('admin.commerce.memberships.program.contactTitle', 'Enterprise WeChat contact'),
    contactQr: t('admin.commerce.memberships.program.contactQr', 'WeCom QR code URL'),
    contactWecomId: t('admin.commerce.memberships.program.contactWecomId', 'WeCom ID'),
    contactNote: t('admin.commerce.memberships.program.contactNote', 'Contact note'),
    contactHint: t(
      'admin.commerce.memberships.program.contactHint',
      'Shown on the purchase page so buyers can add the advisor directly.',
    ),
    loading: t('admin.commerce.memberships.program.loading', 'Loading…'),
  };

  return (
    <MembershipDialog
      description={t(
        'admin.commerce.memberships.programs.dialogDesc',
        'Control whether angel and private board memberships can be purchased, cap each tier, and configure the enterprise WeChat contact.',
      )}
      isOpen={isOpen}
      onClose={onClose}
      title={t('admin.commerce.memberships.programs.dialogTitle', 'Membership program settings')}
      widthClassName="max-w-3xl"
    >
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {PROGRAM_AUDIENCES.map((audience) => {
          const selected = audience === activeAudience;
          return (
            <button
              aria-selected={selected}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                selected
                  ? 'bg-lobster-600 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200'
              }`}
              data-admin-membership-program-tab={audience}
              key={audience}
              onClick={() => setActiveAudience(audience)}
              role="tab"
              type="button"
            >
              {t(
                `admin.commerce.memberships.${audience}.title`,
                audience === 'board' ? 'Private board membership' : 'Angel membership',
              )}
            </button>
          );
        })}
      </div>
      <MembershipProgramAdminCard
        audience={activeAudience}
        caps={caps[activeAudience]}
        contact={contacts[activeAudience]}
        description={t(
          `admin.commerce.memberships.${activeAudience}.desc`,
          activeAudience === 'board'
            ? 'Controls whether private board membership can be purchased and caps how many members may join.'
            : 'Controls whether angel packages can be purchased and caps how many members may join each tier.',
        )}
        enabled={enabled[activeAudience]}
        error={errors[activeAudience]}
        labels={labels}
        onCapChange={(planId, value) => {
          setCaps((current) => ({
            ...current,
            [activeAudience]: { ...current[activeAudience], [planId]: value },
          }));
        }}
        onContactChange={(field, value) => {
          setContacts((current) => ({
            ...current,
            [activeAudience]: { ...current[activeAudience], [field]: value },
          }));
        }}
        onEnabledChange={(nextEnabled) => {
          setEnabled((current) => ({ ...current, [activeAudience]: nextEnabled }));
        }}
        onSave={() => void handleSave(activeAudience)}
        program={programs[activeAudience]}
        saving={saving[activeAudience]}
        title={t(
          `admin.commerce.memberships.${activeAudience}.title`,
          activeAudience === 'board' ? 'Private board membership' : 'Angel membership',
        )}
      />
    </MembershipDialog>
  );
}
