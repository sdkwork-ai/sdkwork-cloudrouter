import { isRecord, type ApiRecord } from '@sdkwork/cloudroutes-pc-commons/runtime';
import { getCloudRouterBackendSdkClient } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import {
  mapRegistryInstance,
  type ServiceNode,
  type ServiceNodeDeploymentProfile,
  type ServiceNodeHealthStatus,
  type ServiceNodeStatus,
} from './registryViewModel';
export type {
  ServiceNode,
  ServiceNodeDeploymentProfile,
  ServiceNodeHealthStatus,
  ServiceNodeStatus,
};

/**
 * Service registry admin service.
 *
 * Reads and mutates the sdkwork-discovery HTTP service registry through the
 * generated backend SDK (`system.serviceRegistry.*`): the same
 * `discovery_service_instance` rows every consumer resolves. It maps the wire
 * DTOs onto the console's `ServiceNode` view so the admin page stays
 * presentation-only.
 */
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
  service?: string;
}

/** One live dispatch target returned by the discovery preview. */
export interface DiscoveryTarget {
  instanceId: string;
  endpoint: string;
  priority: number;
  weight: number;
  status: string;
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
      ...(params.service?.trim() ? { service: params.service.trim() } : {}),
      pageSize: 200,
    });
    const nodes = readItems(result).map((item) => mapRegistryInstance(item as Record<string, unknown>));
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
      weight: current.weight,
      priority: current.priority,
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
        weight: current.weight,
        priority: current.priority,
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

  /** Service names that currently have at least one live HTTP instance. */
  static async fetchServices(): Promise<string[]> {
    const result = await getCloudRouterBackendSdkClient().system.serviceRegistry.services.retrieve();
    return Array.isArray(result.services) ? result.services.filter((name) => typeof name === 'string') : [];
  }

  /**
   * Real discovery preview: the targets dispatch would pick right now
   * (live, serving/degraded, ordered by priority then weight).
   */
  static async previewDiscovery(serviceName: string): Promise<DiscoveryTarget[]> {
    const result = await getCloudRouterBackendSdkClient().system.serviceRegistry.discover.retrieve(
      serviceName,
    );
    const targets = Array.isArray(result.targets) ? result.targets : [];
    return targets
      .filter((target) => target && typeof target.endpoint === 'string')
      .map((target) => ({
        instanceId: target.instanceId ?? '',
        endpoint: target.endpoint,
        priority: target.priority ?? 0,
        weight: target.weight ?? 0,
        status: target.status ?? '',
      }))
      .sort((left, right) => left.priority - right.priority || right.weight - left.weight);
  }

  /** Renews an instance lease from the admin console (same as a producer heartbeat). */
  static async renewNode(nodeId: string, leaseTtlSeconds = 30): Promise<void> {
    const current = await RegistryService.findNode(nodeId);
    await getCloudRouterBackendSdkClient().system.serviceRegistry.instances.renew.update(
      current.name,
      current.remark || current.id,
      { leaseTtlSeconds },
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
