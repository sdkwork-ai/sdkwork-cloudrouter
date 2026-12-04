import { useEffect } from 'react';
import { Coins } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  normalizeSdkworkWalletLocale,
  useSdkworkWalletController,
  useSdkworkWalletControllerState,
  useSdkworkWalletIntl,
} from '@sdkwork/account-pc-wallet';

import { CloudRouterTokenBankIntlProvider } from './CloudRouterTokenBankIntlProvider.tsx';
import type { CloudRouterConsoleBusinessHostConfig } from './consoleBusinessConfig.ts';
import { useConsoleBusinessNavigation } from './consoleBusinessNavigation.ts';

export interface CloudRouterNavbarWalletEntryProps extends CloudRouterConsoleBusinessHostConfig {
  isDark: boolean;
}

function CloudRouterNavbarWalletEntryContent({ onOpenWallet }: { onOpenWallet: () => void }) {
  const controller = useSdkworkWalletController();
  const state = useSdkworkWalletControllerState(controller);
  const { copy, formatTokenBank } = useSdkworkWalletIntl();

  useEffect(() => {
    if (!state.isBootstrapped && !state.isLoading && !state.lastError) {
      void controller.bootstrap().catch(() => undefined);
    }
  }, [controller, state.isBootstrapped, state.isLoading, state.lastError]);

  return (
    <button
      aria-label={copy.headerEntry.balanceAriaLabel}
      className="mt-2 flex w-full items-center justify-between gap-2 rounded-md bg-slate-50 px-2 py-1.5 text-left transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lobster-500 dark:bg-white/5 dark:hover:bg-white/10"
      onClick={onOpenWallet}
      type="button"
    >
      <span className="flex min-w-0 items-center gap-2">
        <Coins aria-hidden="true" className="h-4 w-4 shrink-0 text-lobster-500" />
        <span className="truncate text-xs text-slate-500 dark:text-slate-400">
          {copy.headerEntry.pointsSuffix}
        </span>
      </span>
      <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
        {formatTokenBank(state.overview.account.tokenBankAvailable)}
      </span>
    </button>
  );
}

/**
 * Token Bank credit balance for the navbar account dropdown.
 *
 * The balance used to be a standalone navbar chip, which competed with the
 * notification bell, language switcher, and account chip for header width.
 * It now renders inside the account dropdown (`PortalAccountMenu`
 * `menuHeaderSlot`), so the header keeps only icons while the balance stays
 * one hover away. Selecting the row opens the wallet page where the balance
 * can be recharged or exchanged.
 */
export function CloudRouterNavbarWalletEntry({
  routePrefix,
}: CloudRouterNavbarWalletEntryProps) {
  const { i18n } = useTranslation();
  const { onNavigate, walletPath } = useConsoleBusinessNavigation({ routePrefix });
  const walletLocale = normalizeSdkworkWalletLocale(i18n.resolvedLanguage ?? i18n.language);

  return (
    <CloudRouterTokenBankIntlProvider locale={walletLocale}>
      <CloudRouterNavbarWalletEntryContent
        onOpenWallet={() => onNavigate(walletPath)}
      />
    </CloudRouterTokenBankIntlProvider>
  );
}
