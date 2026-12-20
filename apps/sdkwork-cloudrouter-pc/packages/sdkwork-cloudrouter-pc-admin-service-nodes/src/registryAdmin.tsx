import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Globe, Network, Plus, Power, RefreshCw, Search, Server, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';
import { summarizeRegistryServices } from './registryViewModel';
import {
  RegistryService,
  type DiscoveryTarget,
  type ServiceNode,
  type ServiceNodeDeploymentProfile,
  type ServiceNodeInput,
  type ServiceNodeStatus,
} from './registryService';

/**
 * Service Registry admin (服务注册中心).
 *
 * A dedicated registry console built on the CloudRouter service-node
 * registry — the same instance store that sdkwork-discovery's client resolves
 * against (`sdkwork-discovery-client` reads the registered HTTP targets). It
 * gives operators:
 *
 *   - registered services grouped from their instances, with health/state;
 *   - instance registration, edit (endpoint / profile / domain / remark),
 *     enable / disable and de-registration;
 *   - a discovery preview: which instances of a service are currently
 *     eligible for dispatch (enabled + online), so an operator can verify a
 *     multi-instance deployment before traffic lands on it.
 */
type StatusFilter = ServiceNodeStatus | 'all';

interface RegisterForm {
  name: string;
  baseUrl: string;
  deploymentProfile: ServiceNodeDeploymentProfile;
  ip: string;
  domainsText: string;
  remark: string;
  status: ServiceNodeStatus;
}

const EMPTY_FORM: RegisterForm = {
  name: '',
  baseUrl: 'http://127.0.0.1:8080',
  deploymentProfile: 'cloud',
  ip: '127.0.0.1',
  domainsText: '',
  remark: '',
  status: 'enabled',
};

const STATUS_BADGE: Record<ServiceNodeStatus, string> = {
  enabled: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  disabled: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
};

const HEALTH_BADGE: Record<ServiceNode['healthStatus'], string> = {
  online: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  offline: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300',
  unknown: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
};

function toForm(node: ServiceNode): RegisterForm {
  return {
    name: node.name,
    baseUrl: node.baseUrl,
    deploymentProfile: node.deploymentProfile,
    ip: node.ip,
    domainsText: node.domains.join('\n'),
    remark: node.remark,
    status: node.status,
  };
}

function toInput(form: RegisterForm): ServiceNodeInput {
  return {
    name: form.name.trim(),
    baseUrl: form.baseUrl.trim(),
    deploymentProfile: form.deploymentProfile,
    ip: form.ip.trim(),
    domains: form.domainsText
      .split(/[\n,]/u)
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0),
    remark: form.remark.trim(),
    status: form.status,
  };
}

export function RegistryAdmin() {
  const { t, i18n } = useTranslation();
  const [nodes, setNodes] = useState<ServiceNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<RegisterForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [discoveryService, setDiscoveryService] = useState<string>('');
  const [previewTargets, setPreviewTargets] = useState<DiscoveryTarget[]>([]);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const load = useCallback(async (nextSearch = search, nextStatus = statusFilter) => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await RegistryService.fetchNodes({ search: nextSearch, status: nextStatus });
      setNodes(data);
      setDiscoveryService((current) => current || data[0]?.name || '');
    } catch (error) {
      setLoadError(resolveProblemMessage(
        error,
        t,
        t('admin.serviceRegistry.errors.load', 'Failed to load the service registry'),
      ));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, t]);

  useEffect(() => {
    void load('', 'all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const enabled = nodes.filter((node) => node.status === 'enabled').length;
    const online = nodes.filter((node) => node.healthStatus === 'online').length;
    const degraded = nodes.filter((node) => node.healthStatus === 'warning').length;
    const services = new Set(nodes.map((node) => node.name || node.id)).size;
    return { total: nodes.length, powered: enabled, online, degraded, services };
  }, [nodes]);

  const serviceNames = useMemo(() => {
    const names = new Set<string>();
    for (const node of nodes) {
      names.add(node.name || node.id);
    }
    return [...names].sort();
  }, [nodes]);

  useEffect(() => {
    if (!discoveryService) {
      setPreviewTargets([]);
      setPreviewError(null);
      return;
    }
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(null);
    RegistryService.previewDiscovery(discoveryService)
      .then((targets) => {
        if (!cancelled) setPreviewTargets(targets);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setPreviewTargets([]);
          setPreviewError(resolveProblemMessage(
            error,
            t,
            t('admin.serviceRegistry.errors.discover', 'Failed to preview service discovery'),
          ));
        }
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [discoveryService, nodes, t]);

  const serviceSummaries = useMemo(() => summarizeRegistryServices(nodes), [nodes]);

  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (node: ServiceNode) => {
    setEditId(node.id);
    setForm(toForm(node));
    setFormError(null);
    setFormOpen(true);
  };

  const submitForm = async () => {
    setSaving(true);
    setFormError(null);
    try {
      if (editId) {
        await RegistryService.updateNode(editId, toInput(form));
      } else {
        await RegistryService.createNode(toInput(form));
      }
      setFormOpen(false);
      await load();
    } catch (error) {
      setFormError(resolveProblemMessage(
        error,
        t,
        t('admin.serviceRegistry.errors.save', 'Failed to save the registry instance'),
      ));
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (node: ServiceNode) => {
    setBusyId(node.id);
    setLoadError(null);
    try {
      await RegistryService.updateNodeStatus(node.id, node.status === 'enabled' ? 'disabled' : 'enabled');
      await load();
    } catch (error) {
      setLoadError(resolveProblemMessage(
        error,
        t,
        t('admin.serviceRegistry.errors.status', 'Failed to update the instance status'),
      ));
    } finally {
      setBusyId(null);
    }
  };

  const removeNode = async (node: ServiceNode) => {
    if (!window.confirm(t('admin.serviceRegistry.confirmDeregister', 'De-register this instance?'))) {
      return;
    }
    setBusyId(node.id);
    setLoadError(null);
    try {
      await RegistryService.deleteNode(node.id);
      await load();
    } catch (error) {
      setLoadError(resolveProblemMessage(
        error,
        t,
        t('admin.serviceRegistry.errors.delete', 'Failed to de-register the instance'),
      ));
    } finally {
      setBusyId(null);
    }
  };

  const renewNode = async (node: ServiceNode) => {
    setBusyId(node.id);
    setLoadError(null);
    try {
      await RegistryService.renewNode(node.id);
      await load();
    } catch (error) {
      setLoadError(resolveProblemMessage(
        error,
        t,
        t('admin.serviceRegistry.errors.renew', 'Failed to renew the instance lease'),
      ));
    } finally {
      setBusyId(null);
    }
  };

  const statCard = (label: string, value: number, tone: string) => (
    <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="text-xs text-zinc-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${tone}`}>{value}</div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            <Network size={20} />
            {t('admin.header.serviceRegistry', 'Service Registry')}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {t('admin.serviceRegistry.subtitle', 'Register service instances, watch their health, and verify service discovery before traffic lands on them.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            <RefreshCw size={14} /> {t('admin.serviceRegistry.refresh', 'Refresh')}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-sm text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
          >
            <Plus size={14} /> {t('admin.serviceRegistry.register', 'Register instance')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {statCard(t('admin.serviceRegistry.stats.services', 'Services'), stats.services, 'text-zinc-900 dark:text-white')}
        {statCard(t('admin.serviceRegistry.stats.instances', 'Instances'), stats.total, 'text-zinc-900 dark:text-white')}
        {statCard(t('admin.serviceRegistry.stats.enabled', 'Enabled'), stats.powered, 'text-emerald-600')}
        {statCard(t('admin.serviceRegistry.stats.online', 'Online'), stats.online, 'text-sky-600')}
        {statCard(t('admin.serviceRegistry.stats.degraded', 'Degraded'), stats.degraded, 'text-amber-600')}
      </div>

      {loadError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {loadError}
        </div>
      ) : null}

      {formOpen ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 text-sm font-medium">
            {editId ? t('admin.serviceRegistry.editInstance', 'Edit instance') : t('admin.serviceRegistry.registerInstance', 'Register instance')}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs text-zinc-500">
              {t('admin.serviceRegistry.field.service', 'Service name')}
              <input
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder={t('admin.serviceRegistry.field.servicePlaceholder', 'cloudrouter / generations / agents')}
                className="rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-zinc-500">
              {t('admin.serviceRegistry.field.baseUrl', 'Base URL')}
              <input
                value={form.baseUrl}
                onChange={(event) => setForm({ ...form, baseUrl: event.target.value })}
                placeholder={t('admin.serviceRegistry.field.baseUrlPlaceholder', 'https://api.example.com')}
                className="rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-zinc-500">
              {t('admin.serviceRegistry.field.profile', 'Deployment profile')}
              <select
                value={form.deploymentProfile}
                onChange={(event) => setForm({ ...form, deploymentProfile: event.target.value as ServiceNodeDeploymentProfile })}
                className="rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
              >
                <option value="cloud">{t('admin.serviceRegistry.profile.cloud', 'Cloud gateway')}</option>
                <option value="standalone">{t('admin.serviceRegistry.profile.standalone', 'Standalone')}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-zinc-500">
              {t('admin.serviceRegistry.field.ip', 'IP')}
              <input
                value={form.ip}
                onChange={(event) => setForm({ ...form, ip: event.target.value })}
                className="rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-zinc-500 md:col-span-2">
              {t('admin.serviceRegistry.field.domains', 'Domains (one per line)')}
              <textarea
                value={form.domainsText}
                onChange={(event) => setForm({ ...form, domainsText: event.target.value })}
                rows={2}
                className="rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-zinc-500 md:col-span-2">
              {t('admin.serviceRegistry.field.remark', 'Remark')}
              <input
                value={form.remark}
                onChange={(event) => setForm({ ...form, remark: event.target.value })}
                className="rounded-lg border border-zinc-200 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
              />
            </label>
          </div>
          {formError ? <div className="mt-2 text-sm text-red-600">{formError}</div> : null}
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              disabled={saving || !form.name.trim() || !form.baseUrl.trim()}
              onClick={() => void submitForm()}
              className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900"
            >
              {saving ? t('admin.serviceRegistry.saving', 'Saving…') : t('admin.serviceRegistry.save', 'Save')}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm dark:border-zinc-700"
            >
              {t('admin.serviceRegistry.cancel', 'Cancel')}
            </button>
          </div>
        </div>
      ) : null}

      <div className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 p-3 dark:border-zinc-800">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  void load(search, statusFilter);
                }
              }}
              aria-label={t('admin.serviceRegistry.searchPlaceholder', 'Search service, endpoint or IP')}
              placeholder={t('admin.serviceRegistry.searchPlaceholder', 'Search service, endpoint or IP')}
              className="w-full rounded-lg border border-zinc-200 bg-transparent py-1.5 pl-8 pr-2 text-sm dark:border-zinc-700"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) => {
              const next = event.target.value as StatusFilter;
              setStatusFilter(next);
              void load(search, next);
            }}
            aria-label={t('admin.serviceRegistry.columns.state', 'State')}
            className="rounded-lg border border-zinc-200 bg-transparent px-2 py-1.5 text-sm dark:border-zinc-700"
          >
            <option value="all">{t('admin.serviceRegistry.filter.all', 'All states')}</option>
            <option value="enabled">{t('admin.serviceRegistry.filter.enabled', 'Enabled')}</option>
            <option value="disabled">{t('admin.serviceRegistry.filter.disabled', 'Disabled')}</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 text-left text-xs text-zinc-500 dark:border-zinc-800">
                <th className="px-3 py-2 font-medium">{t('admin.serviceRegistry.columns.service', 'Service / Instance')}</th>
                <th className="px-3 py-2 font-medium">{t('admin.serviceRegistry.columns.endpoint', 'Endpoint')}</th>
                <th className="px-3 py-2 font-medium">{t('admin.serviceRegistry.columns.state', 'State')}</th>
                <th className="px-3 py-2 font-medium">{t('admin.serviceRegistry.columns.health', 'Health')}</th>
                <th className="px-3 py-2 font-medium">{t('admin.serviceRegistry.columns.profile', 'Profile')}</th>
                <th className="px-3 py-2 font-medium">{t('admin.serviceRegistry.columns.updated', 'Updated')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('admin.serviceRegistry.columns.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="px-3 py-8 text-center text-zinc-500">{t('admin.serviceRegistry.loading', 'Loading…')}</td></tr>
              ) : nodes.length === 0 ? (
                <tr><td colSpan={7} className="px-3 py-8 text-center text-zinc-500">{t('admin.serviceRegistry.empty', 'No services registered yet.')}</td></tr>
              ) : nodes.map((node) => (
                <tr key={node.id} className="border-b border-zinc-50 last:border-0 dark:border-zinc-800/70">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2 font-medium">
                      <Server size={14} className="text-zinc-400" />
                      {node.name || node.id}
                    </div>
                    <div className="text-xs text-zinc-500">{node.ip}{node.domains.length ? ` · ${node.domains.join(', ')}` : ''}</div>
                  </td>
                  <td className="px-3 py-2">
                    <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-800">{node.baseUrl}</code>
                  </td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_BADGE[node.status]}`}>
                      {t(`admin.serviceRegistry.status.${node.status}`, node.status)}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${HEALTH_BADGE[node.healthStatus]}`}>
                      <Activity size={11} /> {t(`admin.serviceRegistry.health.${node.healthStatus}`, node.healthStatus)}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs text-zinc-500">
                    {t(`admin.serviceRegistry.profile.${node.deploymentProfile}`, node.deploymentProfile)}
                  </td>
                  <td className="px-3 py-2 text-xs text-zinc-500">{formatUpdatedAt(node.updatedAt, i18n.language)}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        title={t('admin.serviceRegistry.action.renew', 'Renew lease')}
                        aria-label={t('admin.serviceRegistry.action.renew', 'Renew lease')}
                        disabled={busyId === node.id}
                        onClick={() => void renewNode(node)}
                        className="rounded-md border border-zinc-200 p-1.5 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      >
                        <RefreshCw size={13} />
                      </button>
                      <button
                        type="button"
                        title={node.status === 'enabled'
                          ? t('admin.serviceRegistry.action.disable', 'Disable')
                          : t('admin.serviceRegistry.action.enable', 'Enable')}
                        aria-label={node.status === 'enabled'
                          ? t('admin.serviceRegistry.action.disable', 'Disable')
                          : t('admin.serviceRegistry.action.enable', 'Enable')}
                        disabled={busyId === node.id}
                        onClick={() => void toggleStatus(node)}
                        className="rounded-md border border-zinc-200 p-1.5 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      >
                        <Power size={13} />
                      </button>
                      <button
                        type="button"
                        title={t('admin.serviceRegistry.action.edit', 'Edit')}
                        aria-label={t('admin.serviceRegistry.action.edit', 'Edit')}
                        onClick={() => openEdit(node)}
                        className="rounded-md border border-zinc-200 p-1.5 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      >
                        <Globe size={13} />
                      </button>
                      <button
                        type="button"
                        title={t('admin.serviceRegistry.action.deregister', 'De-register')}
                        aria-label={t('admin.serviceRegistry.action.deregister', 'De-register')}
                        disabled={busyId === node.id}
                        onClick={() => void removeNode(node)}
                        className="rounded-md border border-zinc-200 p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-red-950/30"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-2 text-sm font-medium">{t('admin.serviceRegistry.monitor.title', 'Service health')}</div>
        <p className="mb-3 text-xs text-zinc-500">
          {t('admin.serviceRegistry.monitor.hint', 'Per-service instance health: online, degraded and offline counts.')}
        </p>
        {serviceSummaries.length === 0 ? (
          <div className="text-xs text-zinc-500">{t('admin.serviceRegistry.monitor.none', 'No registered instances.')}</div>
        ) : (
          <ul className="flex flex-col gap-1.5 text-xs">
            {serviceSummaries.map((summary) => (
              <li key={summary.service} className="flex flex-wrap items-center gap-2">
                <code className="rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800">{summary.service}</code>
                <span className="text-emerald-600">{t('admin.serviceRegistry.monitor.online', 'Online')} {summary.online}/{summary.total}</span>
                {summary.degraded > 0 ? <span className="text-amber-600">{t('admin.serviceRegistry.monitor.degraded', 'Degraded')} {summary.degraded}</span> : null}
                {summary.offline > 0 ? <span className="text-red-600">{t('admin.serviceRegistry.monitor.offline', 'Offline')} {summary.offline}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-2 text-sm font-medium">{t('admin.serviceRegistry.discovery.title', 'Discovery preview')}</div>
        <p className="mb-3 text-xs text-zinc-500">
          {t('admin.serviceRegistry.discovery.hint', 'Instances eligible for dispatch: enabled and currently online.')}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={discoveryService}
            onChange={(event) => setDiscoveryService(event.target.value)}
            className="rounded-lg border border-zinc-200 bg-transparent px-2 py-1.5 text-sm dark:border-zinc-700"
          >
            {serviceNames.length === 0 ? <option value="">—</option> : null}
            {serviceNames.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          <span className="text-xs text-zinc-500">
            {t('admin.serviceRegistry.discovery.count', '{{count}} eligible instance(s)', { count: previewTargets.length })}
          </span>
        </div>
        {previewError ? (
          <div className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {previewError}
          </div>
        ) : null}
        <ul className="mt-3 flex flex-col gap-1 text-xs">
          {previewLoading ? (
            <li className="text-zinc-500">{t('admin.serviceRegistry.discovery.loading', 'Discovering…')}</li>
          ) : previewTargets.length === 0 ? (
            <li className="text-zinc-500">{t('admin.serviceRegistry.discovery.none', 'No eligible instance — this service would fall back to the authored topology URL.')}</li>
          ) : previewTargets.map((target) => (
            <li key={target.instanceId} className="flex flex-wrap items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <code className="rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800">{target.endpoint}</code>
              <span className="text-zinc-500">{target.instanceId}</span>
              <span className="text-zinc-500">
                {t(
                  'admin.serviceRegistry.discovery.priorityWeight',
                  'priority {{priority}} · weight {{weight}}',
                  { priority: target.priority, weight: target.weight },
                )}
              </span>
              <span className="text-zinc-500">
                {t(`admin.serviceRegistry.discovery.status.${target.status}`, target.status)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function formatUpdatedAt(value: string, locale: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    return value;
  }
  return date.toLocaleString(locale);
}
