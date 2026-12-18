import {
  ensureSdkworkApiSuccess,
  isRecord,
  readString,
  type ApiRecord,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import { getCloudRouterBackendSdkClient } from '@sdkwork/cloudrouter-pc-admin-core/sdk';

/**
 * Service registry admin service.
 *
 * Reads and mutates the sdkwork-discovery HTTP service registry through the
 * generated backend SDK (`system.serviceRegistry.*`): the same
 * `discovery_service_instance` rows every consumer resolves. It maps the wire
 * DTOs onto the console's `ServiceNode` view so the admin page stays
 * presentation-only.
 */
export type ServiceNodeStatus = 'enabled' | 'disabled';
export type ServiceNodeHealthStatus = 'online' | 'warning' | 'offline' | 'unknown';
export type ServiceNodeDeploymentProfile = 'standalone' | 'cloud';

export interface ServiceNode {
  id: string;
  name: string;
  deploymentProfile: ServiceNodeDeploymentProfile;
  baseUrl: string;
  domains: string[];
  domain: string;
  ip: string;
  remark: string;
  status: ServiceNodeStatus;
  healthStatus: ServiceNodeHealthStatus;
  updatedAt: string;
}

export interface ServiceNodeInput {
  name?: string;
  deploymentProfile?: ServiceNodeDeploymentProfile;
  baseUrl?: string;
  domains?: string[];
  domain?: string;
  ip?: string;
  remark?: string;
  status?: ServiceNodeStatus;
}

export interface ServiceNodeListParams {
  search?: string;
  status?: ServiceNodeStatus | 'all';
}

function mapInstance(item: ApiRecord): ServiceNode {
  const status = readString(item, 'status') ?? '';
  const live = item.live === true;
  const health: ServiceNodeHealthStatus = status === 'serving'
    ? 'online'
    : status === 'degraded'
      ? 'warning'
      : live
        ? 'unknown'
        : 'offline';
  const region = readString(item, 'region') ?? '';
  const zone = readString(item, 'zone') ?? '';
  return {
    id: readString(item, 'uuid') ?? readString(item, 'instanceId') ?? '',
    name: readString(item, 'serviceName') ?? '',
    deploymentProfile: 'cloud',
    baseUrl: readString(item, 'endpoint') ?? '',
    domains: [],
    domain: '',
    ip: [region, zone].filter(Boolean).join(' · '),
    remark: readString(item, 'instanceId') ?? '',
    status: live ? 'enabled' : 'disabled',
    healthStatus: health,
    updatedAt: readString(item, 'updatedAt') ?? '',
  };
}

function readItems(result: unknown): ApiRecord[] {
  if (isRecord(result) && Array.isArray(result.items)) {
    return result.items.filter(isRecord) as ApiRecord[];
  }
  return [];
}

export class RegistryService {
  static async fetchNodes(params: ServiceNodeListParams = {}): Promise<ServiceNode[]> {
    const client = getCloudRouterBackendSdkClient();
    const result = await client.system.serviceRegistry.list({
      ...(params.search?.trim() ? { q: params.search.trim() } : {}),
      pageSize: 200,
    });
    const nodes = readItems(result).map(mapInstance);
    if (params.status === 'enabled' || params.status === 'disabled') {
      return nodes.filter((node) => node.status === params.status);
    }
    return nodes;
  }

  static async createNode(input: ServiceNodeInput): Promise<ServiceNode> {
    await getCloudRouterBackendSdkClient().system.serviceRegistry.instances.create({
      serviceName: input.name?.trim() ?? '',
      instanceId: input.baseUrl?.trim() ?? '',
      endpoint: input.baseUrl?.trim() ?? '',
      version: 'admin',
      region: input.ip?.trim() || undefined,
      zone: undefined,
      weight: 100,
      priority: 100,
      leaseTtlSeconds: 30,
    });
    const nodes = await RegistryService.fetchNodes({ search: input.name?.trim() });
    const created = nodes.find((node) => node.baseUrl === input.baseUrl?.trim());
    if (!created) {
      throw new Error('Registered instance was not found in the service registry');
    }
    return created;
  }

  static async updateNode(nodeId: string, input: ServiceNodeInput): Promise<ServiceNode> {
    const current = await RegistryService.findNode(nodeId);
    await getCloudRouterBackendSdkClient().system.serviceRegistry.instances.create({
      serviceName: input.name?.trim() || current.name,
      instanceId: current.remark || current.id,
      endpoint: input.baseUrl?.trim() || current.baseUrl,
      version: 'admin',
      weight: 100,
      priority: 100,
      leaseTtlSeconds: 30,
    });
    return RegistryService.findNode(nodeId);
  }

  static async updateNodeStatus(nodeId: string, status: ServiceNodeStatus): Promise<ServiceNode> {
    const current = await RegistryService.findNode(nodeId);
    const client = getCloudRouterBackendSdkClient();
    if (status === 'disabled') {
      await client.system.serviceRegistry.instances.delete(current.name, current.remark || current.id);
    } else {
      await client.system.serviceRegistry.instances.create({
        serviceName: current.name,
        instanceId: current.remark || current.id,
        endpoint: current.baseUrl,
        version: 'admin',
        weight: 100,
        priority: 100,
        leaseTtlSeconds: 30,
      });
    }
    return { ...current, status };
  }

  static async deleteNode(nodeId: string): Promise<void> {
    const current = await RegistryService.findNode(nodeId);
    await getCloudRouterBackendSdkClient().system.serviceRegistry.instances.delete(
      current.name,
      current.remark || current.id,
    );
  }

  private static async findNode(nodeId: string): Promise<ServiceNode> {
    const nodes = await RegistryService.fetchNodes();
    const found = nodes.find((node) => node.id === nodeId);
    if (!found) {
      throw new Error('Service registry instance was not found');
    }
    return found;
  }
}
