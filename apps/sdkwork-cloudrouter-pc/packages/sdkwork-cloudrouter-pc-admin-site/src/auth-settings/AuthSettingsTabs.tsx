import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link2, QrCode, Settings2, ShieldCheck, Ticket, Users } from 'lucide-react';
import type { AuthSettingsTabId } from './authSettingsModel';

type AuthSettingsTabEntry = {
  id: AuthSettingsTabId;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
};

/** Top-level configuration areas, in operator task order. */
export const AUTH_SETTINGS_TABS: readonly AuthSettingsTabEntry[] = [
  { id: 'login', labelKey: 'admin.authSettings.tabs.login', icon: Settings2 },
  { id: 'accountTypes', labelKey: 'admin.authSettings.tabs.accountTypes', icon: Users },
  { id: 'qrLogin', labelKey: 'admin.authSettings.tabs.qrLogin', icon: QrCode },
  { id: 'oauthLogin', labelKey: 'admin.authSettings.tabs.oauthLogin', icon: Link2 },
  { id: 'invite', labelKey: 'admin.authSettings.tabs.invite', icon: Ticket },
  { id: 'accountBinding', labelKey: 'admin.authSettings.tabs.accountBinding', icon: ShieldCheck },
];

export function authSettingsTabId(tab: AuthSettingsTabId): string {
  return `auth-settings-tab-${tab}`;
}

export function authSettingsPanelId(tab: AuthSettingsTabId): string {
  return `auth-settings-panel-${tab}`;
}

/**
 * Top tab strip with roving focus and per-tab dirty markers.
 *
 * Arrow keys, Home, and End move selection and focus together (the automatic
 * activation pattern), so the strip is usable without a mouse.
 */
export function AuthSettingsTabStrip({
  activeTab,
  dirtyTabs,
  onSelect,
}: {
  activeTab: AuthSettingsTabId;
  dirtyTabs: readonly AuthSettingsTabId[];
  onSelect: (tab: AuthSettingsTabId) => void;
}) {
  const { t } = useTranslation();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dirty = new Set(dirtyTabs);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = AUTH_SETTINGS_TABS.length - 1;
    let next: number | null = null;
    if (event.key === 'ArrowRight') {
      next = index === last ? 0 : index + 1;
    } else if (event.key === 'ArrowLeft') {
      next = index === 0 ? last : index - 1;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = last;
    }
    if (next === null) {
      return;
    }
    event.preventDefault();
    const tab = AUTH_SETTINGS_TABS[next];
    onSelect(tab.id);
    tabRefs.current[next]?.focus();
  };

  return (
    <div
      aria-label={t('admin.authSettings.tabs.ariaLabel')}
      className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 dark:border-white/10"
      data-admin-auth-settings-tabs
      role="tablist"
    >
      {AUTH_SETTINGS_TABS.map((tab, index) => {
        const active = tab.id === activeTab;
        const isDirty = dirty.has(tab.id);
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            ref={(node) => {
              tabRefs.current[index] = node;
            }}
            aria-controls={authSettingsPanelId(tab.id)}
            aria-selected={active}
            className={`-mb-px inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lobster-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1a1a1a] ${
              active
                ? 'border-lobster-500 text-lobster-600 dark:text-lobster-300'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
            data-admin-auth-settings-tab={tab.id}
            id={authSettingsTabId(tab.id)}
            onClick={() => onSelect(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            role="tab"
            tabIndex={active ? 0 : -1}
            type="button"
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{t(tab.labelKey)}</span>
            {isDirty ? (
              <>
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                <span className="sr-only">{t('admin.authSettings.tabs.unsaved')}</span>
              </>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
