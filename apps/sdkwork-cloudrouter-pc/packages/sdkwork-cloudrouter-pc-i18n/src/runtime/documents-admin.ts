import { documentsAdminMessages } from '@sdkwork/documents-pc-admin-documents';

/**
 * Document-center admin copy ships with the rich-text document workspace, so
 * this module is loaded only when an admin document route opens.
 */
export const documentsAdminI18nBundles = [documentsAdminMessages] as const;
