import { getSdkworkKnowledgebaseBackendSdkClient } from '@sdkwork/cloudroutes-pc-commons/sdk-clients';
import { ProviderAdminService } from 'sdkwork-knowledgebase-pc-admin-provider-ui';

let service: ProviderAdminService | null = null;

/**
 * Inject the generated Knowledgebase backend transport into the
 * Knowledgebase-owned Provider administration workspace.
 *
 * The generated client is bound to the CloudRouter session auth boundary by
 * the commons SDK helper. This module owns no raw HTTP, token, or tenant
 * header logic.
 */
export function getKnowledgebaseProviderAdminService(): ProviderAdminService {
  if (!service) {
    service = new ProviderAdminService(() => getSdkworkKnowledgebaseBackendSdkClient());
  }
  return service;
}
