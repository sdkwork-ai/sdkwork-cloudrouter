import { communityUiMessages } from '@sdkwork/cloudrouter-pc-community/i18n';
import { backendErrorMessages } from '../resources/errors.ts';
import { sharedAccountMessages } from '../resources/shared/account.ts';
import { sharedCommonMessages } from '../resources/shared/common.ts';
import { sharedNavigationMessages } from '../resources/shared/navigation.ts';

/**
 * Core copy every page needs before its route-specific feature catalog loads.
 *
 * This is the shell, home, footer, account menu and API error surface plus the
 * small community workspace labels that are mounted through the shell route
 * contribution. Public catalog/legal copy, admin, console, playground and
 * document-editor catalogs are intentionally absent so the first paint of the
 * portal never downloads them.
 */
export const coreI18nBundles = [
  sharedCommonMessages,
  sharedNavigationMessages,
  sharedAccountMessages,
  backendErrorMessages,
  communityUiMessages,
] as const;
