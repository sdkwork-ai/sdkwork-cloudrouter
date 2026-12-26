import { useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BriefcaseBusiness, Crown, Layers3, Sparkles, UserRound, type LucideIcon,
} from 'lucide-react';
import type { MembershipsAdminAudienceFilter } from '../planTaxonomy';

interface MembershipAudienceTabOption {
  value: MembershipsAdminAudienceFilter;
  icon: LucideIcon;
  labelKey: string;
  fallback: string;
}

const AUDIENCE_TABS: readonly MembershipAudienceTabOption[] = [
  {
    value: 'all',
    icon: Layers3,
    labelKey: 'admin.commerce.memberships.audience.all',
    fallback: 'All audiences',
  },
  {
    value: 'personal',
    icon: UserRound,
    labelKey: 'admin.commerce.memberships.audience.personal',
    fallback: 'Personal',
  },
  {
    value: 'team',
    icon: BriefcaseBusiness,
    labelKey: 'admin.commerce.memberships.audience.team',
    fallback: 'Enterprise',
  },
  {
    value: 'angel',
    icon: Sparkles,
    labelKey: 'admin.commerce.memberships.audience.angel',
    fallback: 'Angel',
  },
  {
    value: 'board',
    icon: Crown,
    labelKey: 'admin.commerce.memberships.audience.board',
    fallback: 'Private board membership',
  },
];

interface MembershipAudienceTabsProps {
  value: MembershipsAdminAudienceFilter;
  counts: Partial<Record<MembershipsAdminAudienceFilter, number>>;
  onChange: (value: MembershipsAdminAudienceFilter) => void;
}

/**
 * Audience switcher for the membership plan catalog.
 *
 * Rendered as an ARIA tablist so each membership type (personal, enterprise,
 * angel, private board) opens its own slice of the catalog. The leading tab
 * keeps the full-catalog overview reachable.
 */
export function MembershipAudienceTabs({ value, counts, onChange }: MembershipAudienceTabsProps) {
  const { t } = useTranslation();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectTab = (index: number) => {
    const next = AUDIENCE_TABS[index];
    if (!next) return;
    onChange(next.value);
    tabRefs.current[index]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectTab((index + 1) % AUDIENCE_TABS.length);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectTab((index - 1 + AUDIENCE_TABS.length) % AUDIENCE_TABS.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectTab(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectTab(AUDIENCE_TABS.length - 1);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={t('admin.commerce.memberships.audience.filterLabel', 'Audience filter')}
      className="mp-tablist"
    >
      {AUDIENCE_TABS.map((tab, index) => {
        const Icon = tab.icon;
        const selected = value === tab.value;
        const count = counts[tab.value];
        return (
          <button
            key={tab.value}
            ref={(element) => { tabRefs.current[index] = element; }}
            type="button"
            role="tab"
            id={`membership-audience-tab-${tab.value}`}
            aria-selected={selected}
            aria-controls="membership-plans-panel"
            tabIndex={selected ? 0 : -1}
            data-audience-tab={tab.value}
            onClick={() => onChange(tab.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`mp-tab${selected ? ' mp-tab-selected' : ''}`}
          >
            <Icon className="mp-tab-icon" aria-hidden="true" />
            <span>{t(tab.labelKey, tab.fallback)}</span>
            {count === undefined ? null : (
              <span className="mp-tab-count" aria-hidden="true" data-audience-count={tab.value}>
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
