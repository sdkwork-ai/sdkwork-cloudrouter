import {
  publicApiReferenceMessages,
  publicDocsMessages,
  publicLegalMessages,
  publicSdkReferenceMessages,
} from '@sdkwork/documents-pc-i18n';
import { hardwareMarketMessages } from '@sdkwork/cloudrouter-pc-hardware-market/i18n';
import { partnerJoinMessages } from '@sdkwork/partner-pc-join/i18n';
import { pricingMessages } from '@sdkwork/cloudrouter-pc-pricing/i18n';
import { publicModelsMessages } from '../resources/public/models.ts';
import { publicRankingsMessages } from '../resources/public/rankings.ts';

/** Public catalog, pricing, legal and marketing copy loaded on those routes. */
export const publicI18nBundles = [
  publicModelsMessages,
  publicRankingsMessages,
  pricingMessages,
  hardwareMarketMessages,
  partnerJoinMessages,
  publicDocsMessages,
  publicApiReferenceMessages,
  publicSdkReferenceMessages,
  publicLegalMessages,
] as const;
