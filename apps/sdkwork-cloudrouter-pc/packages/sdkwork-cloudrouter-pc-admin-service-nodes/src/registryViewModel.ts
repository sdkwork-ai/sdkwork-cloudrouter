/**
 * Pure view-model mapping for the service-registry admin console.
 *
 * Kept free of SDK / React imports so the degraded / offline / live state rules
 * can be unit-tested directly.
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
  /** Relative traffic weight inside the same priority group. */
  weight: number;
  /** Lower values are preferred. */
  priority: number;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Maps one registry instance row to the console view.
 *
 * - `live` (lease not expired) drives enabled/disabled;
 * - `status: serving` + live → online;
 * - `status: degraded` → warning;
 * - `not_serving` or an expired lease → offline;
 * - anything else that is live but not serving → unknown (operator should look).
 */
export function mapRegistryInstance(item: Record<string, unknown>): ServiceNode {
  const status = text(item.status);
  const live = item.live === true;
  const health: ServiceNodeHealthStatus = !live
    ? 'offline'
    : status === 'serving'
      ? 'online'
      : status === 'degraded'
        ? 'warning'
        : status === 'not_serving'
          ? 'offline'
          : 'unknown';
  const region = text(item.region);
  const zone = text(item.zone);
  return {
    id: text(item.uuid) || text(item.instanceId),
    name: text(item.serviceName),
    deploymentProfile: 'cloud',
    baseUrl: text(item.endpoint),
    domains: [],
    domain: '',
    ip: [region, zone].filter(Boolean).join(' · '),
    remark: text(item.instanceId),
    status: live ? 'enabled' : 'disabled',
    healthStatus: health,
    updatedAt: text(item.updatedAt),
    weight: typeof item.weight === 'number' ? item.weight : 100,
    priority: typeof item.priority === 'number' ? item.priority : 100,
  };
}

export interface RegistryServiceSummary {
  service: string;
  total: number;
  enabled: number;
  online: number;
  degraded: number;
  offline: number;
}

/**
 * Aggregates instances into one health row per service for the monitoring view.
 *
 * Sorting is stable by service name so the console's service list does not jump
 * between refreshes.
 */
export function summarizeRegistryServices(nodes: readonly ServiceNode[]): RegistryServiceSummary[] {
  const byService = new Map<string, RegistryServiceSummary>();
  for (const node of nodes) {
    const service = node.name || node.id;
    const current = byService.get(service) ?? {
      service,
      total: 0,
      enabled: 0,
      online: 0,
      degraded: 0,
      offline: 0,
    };
    current.total += 1;
    if (node.status === 'enabled') current.enabled += 1;
    if (node.healthStatus === 'online') current.online += 1;
    else if (node.healthStatus === 'warning') current.degraded += 1;
    else if (node.healthStatus === 'offline') current.offline += 1;
    byService.set(service, current);
  }
  return [...byService.values()].sort((left, right) => left.service.localeCompare(right.service));
}