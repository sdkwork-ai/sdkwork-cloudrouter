import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, FileCheck2, RefreshCw, Trash2, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';

import { domainCenterService } from '../domainService';
import { translateDomainLabel, verificationFilePlatformLabel } from '../domainLabels';
import {
  DOMAIN_VERIFICATION_PLATFORMS,
  domainVerificationPlatform,
  readPickedVerificationFile,
  suggestVerificationFileName,
  validateVerificationFileContent,
  validateVerificationFileNameForPlatform,
  verificationFileServedAt,
} from '../domainVerificationPlatforms';
import {
  isZoneExactHostname,
  ownsVerificationChallenge,
  verificationOwner,
} from '../domainVerificationGuide';
import type {
  DomainHostname,
  DomainVerificationFilePlatform,
  DomainVerificationFile,
  DomainVerificationFileCheck,
  DomainZone,
} from '../domainTypes';
import {
  DomainField,
  DomainInlineNotice,
  DomainSelect,
  DomainStateRows,
  DomainStatusPill,
  DomainTableHead,
  DomainTextInput,
} from './domainUi';

/**
 * Uploading registers a file for the exact selected host. DNS control and
 * platform approval are separate; TXT does not replace the required file.
 */
export function DomainVerificationWorkspace({
  zone,
  initialHostname,
}: {
  zone: DomainZone;
  initialHostname?: string;
}) {
  const { t } = useTranslation();
  const [scope, setScope] = useState(verificationOwner(zone.apexHostname, initialHostname ?? '@'));
  const [platform, setPlatform] = useState('WECHAT_OFFICIAL_ACCOUNT');
  const [fileName, setFileName] = useState('');
  const [content, setContent] = useState('');
  const [files, setFiles] = useState<DomainVerificationFile[]>([]);
  const [hostnames, setHostnames] = useState<DomainHostname[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [checks, setChecks] = useState<Record<string, DomainVerificationFileCheck>>({});
  const [copied, setCopied] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const spec = domainVerificationPlatform(platform);
  const owner = verificationOwner(zone.apexHostname, scope);
  const apex = zone.apexHostname.trim().replace(/\.+$/u, '').toLowerCase();
  const exactOwner = isZoneExactHostname(zone.apexHostname, scope)
    || scope.trim().replace(/\.+$/u, '').toLowerCase() === apex;

  useEffect(() => {
    setScope(verificationOwner(zone.apexHostname, initialHostname ?? '@'));
    setInitializing(true);
  }, [zone.id, zone.apexHostname, initialHostname]);

  useEffect(() => {
    if (initializing && !loading) setInitializing(false);
  }, [initializing, loading]);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    const load = async () => {
      const loadedFiles = await domainCenterService.listVerificationFiles(zone.id);
      const loadedHostnames = await domainCenterService.listAllHostnames(zone.id);
      if (!current) return;
      setFiles(loadedFiles);
      setHostnames(loadedHostnames);
      setChecks({});
    };
    void load().catch(cause => {
      if (current) setError(resolveProblemMessage(cause, t, t('admin.domainCenter.verificationFiles.loadError', 'Verification files could not be loaded')));
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [zone.id, refreshKey, t]);

  const scopeFiles = useMemo(() => {
    if (!exactOwner) return [];
    if (owner === apex) return files.filter(file => (file.hostname ?? apex) === apex && !file.hostnameId);
    return files.filter(file => file.hostname === owner || (!file.hostname && file.hostnameId
      && hostnames.some(host => host.id === file.hostnameId && host.hostname === owner)));
  }, [files, hostnames, owner, exactOwner, apex]);

  const refresh = () => setRefreshKey(key => key + 1);
  const hostnameIdFor = (target: string) => hostnames.find(host => host.hostname === target)?.id;
  const register = async (filePlatform: DomainVerificationFilePlatform, name: string, writeContent: string, target: string) => {
    if (!exactOwner) throw new Error('admin.domainCenter.validation.verificationHostnameOutOfZone');
    const platformError = validateVerificationFileNameForPlatform(filePlatform, name);
    if (platformError) throw new Error(platformError);
    if (!writeContent) throw new Error('admin.domainCenter.validation.required');
    const contentError = validateVerificationFileContent(filePlatform, writeContent);
    if (contentError) throw new Error(contentError);
    const existing = hostnameIdFor(target);
    const created = await domainCenterService.createVerificationFile(zone.id, {
      platform: filePlatform,
      fileName: name,
      content: writeContent,
      ...(existing ? { hostnameId: existing } : {}),
      ...(target === apex ? {} : { hostname: target }),
    });
    setFiles(current => [created, ...current.filter(item => item.id !== created.id)]);
    return created;
  };

  const publishUpload = async () => {
    const nameError = validateVerificationFileNameForPlatform(platform, fileName);
    const contentError = validateVerificationFileContent(platform, content);
    if (!exactOwner) { setError(t('admin.domainCenter.validation.verificationHostnameOutOfZone')); return; }
    if (nameError) { setError(t(nameError, 'Verification file is invalid')); return; }
    if (contentError) { setError(t(contentError, 'Verification file is invalid')); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      if (!spec) { throw new Error('admin.domainCenter.validation.invalidVerificationPlatform'); }
      const created = await register(spec.platform, fileName, content, owner);
      setNotice(t('admin.domainCenter.verificationFiles.uploaded', 'Published {{fileName}} on {{hostname}}', { fileName: created.fileName, hostname: owner }));
      setFileName(''); setContent('');
      refresh();
    } catch (cause) {
      setError(resolveProblemMessage(cause, t, t('admin.domainCenter.verificationFiles.saveError', 'Verification file could not be uploaded')));
    } finally { setBusy(false); }
  };

  const check = async (file: DomainVerificationFile) => {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await domainCenterService.checkVerificationFile(zone.id, file.id);
      setChecks(current => ({ ...current, [file.id]: result }));
      if (result.reachable) refresh();
      setNotice(result.matched
          ? t('admin.domainCenter.verificationFiles.reachableHint', 'The file was returned. Confirm that DNS and all public gateways are available, then validate the domain in the platform console. Approval is separate.')
        : result.reachable
          ? t('admin.domainCenter.verificationFiles.reachableMismatch', 'Reachable, content mismatch')
          : t('admin.domainCenter.verificationFiles.unreachable', 'Not reachable'));
    } catch (cause) {
      setError(resolveProblemMessage(cause, t, t('admin.domainCenter.verificationFiles.saveError', 'Verification check failed')));
    } finally { setBusy(false); }
  };

  const copy = async (key: string, value: string) => {
    try { await navigator.clipboard.writeText(value); setCopied(key); } catch {
      setError(t('admin.domainCenter.verificationFiles.copyError', 'Copy failed. Select the value manually.'));
    }
  };

  return <div className="flex min-w-0 flex-col gap-3">
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-48 flex-1">
        <DomainField label={t('admin.domainCenter.verificationFiles.fields.hostname', 'Exact hostname')}
          hint={t('admin.domainCenter.verificationFiles.fields.hostnameHint', 'Enter a subdomain such as mp.example.com. No wildcard or protocol.')}
          error={exactOwner ? undefined : t('admin.domainCenter.validation.verificationHostnameOutOfZone')}>
          <DomainTextInput mono ariaLabel={t('admin.domainCenter.verificationFiles.fields.hostname', 'Exact hostname')}
            value={scope} onChange={setScope} placeholder={zone.apexHostname}/>
        </DomainField>
      </div>
      <DomainField label={t('admin.domainCenter.columns.platform', 'Platform')}>
        <DomainSelect ariaLabel={t('admin.domainCenter.columns.platform', 'Platform')} value={platform} onChange={setPlatform}
          options={DOMAIN_VERIFICATION_PLATFORMS.map(item => ({
            value: item.platform, label: translateDomainLabel(t, verificationFilePlatformLabel(item.platform)),
          }))}/>
      </DomainField>
      <button type="button" disabled={loading || busy} onClick={refresh}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs disabled:opacity-60 dark:border-white/10">
        <RefreshCw className="h-4 w-4" />{t('admin.domainCenter.actions.refresh', 'Refresh')}
      </button>
    </div>
    {spec ? <p className="text-xs text-slate-500">{t(spec.issuedByKey, spec.issuedByKey)}</p> : null}
    {error ? <DomainInlineNotice tone="danger" title={t(error, error)} /> : null}
    {notice ? <DomainInlineNotice tone="info" title={notice} /> : null}
    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-white/10">
      <table className="w-full min-w-[640px] text-left text-xs">
        <DomainTableHead columns={[
          t('admin.domainCenter.columns.platform', 'Platform'),
          t('admin.domainCenter.columns.fileName', 'File name'),
          t('admin.domainCenter.verificationFiles.checkResult', 'Last check'),
          t('admin.domainCenter.columns.actions', 'Actions'),
        ]}/>
        <tbody className="divide-y divide-slate-100 dark:divide-white/5">
          {loading ? <DomainStateRows colSpan={4} kind="loading" title={t('admin.domainCenter.verificationFiles.loading', 'Loading files...')}/> :
            !exactOwner ? <DomainStateRows colSpan={4} kind="empty" title={t('admin.domainCenter.verificationFiles.fields.hostnameHint', 'Enter an exact hostname')}/> :
            scopeFiles.length === 0 ? <DomainStateRows colSpan={4} kind="empty" title={t('admin.domainCenter.verificationFiles.empty', 'No verification file registered')}/> :
            scopeFiles.map(file => {
              const result = checks[file.id];
              const url = verificationFileServedAt(checks[file.id]?.hostname ?? owner, zone.apexHostname, file.fileName);
              return <tr key={file.id}>
                <td className="p-3">{translateDomainLabel(t, verificationFilePlatformLabel(file.platform))}</td>
                <td className="p-3 font-mono">
                  {file.fileName}
                  <div className="mt-1 flex max-w-xs items-center gap-1 text-[11px] text-slate-500">
                    <a className="truncate underline" target="_blank" rel="noreferrer" href={url}>{url}</a>
                    <button type="button" aria-label={t('admin.domainCenter.verificationFiles.copyUrl', 'Copy public URL')} onClick={() => void copy(file.id, url)}>
                      {copied === file.id ? <Check className="h-3 w-3"/> : <Copy className="h-3 w-3"/>}
                    </button>
                  </div>
                </td>
                <td className="p-3">{result ? <DomainStatusPill title={result.detail}
                  tone={result.matched ? 'success' : result.reachable ? 'warning' : 'danger'}
                  label={t(result.matched ? 'admin.domainCenter.verificationFiles.matched' : result.reachable
                    ? 'admin.domainCenter.verificationFiles.reachableMismatch' : 'admin.domainCenter.verificationFiles.unreachable',
                    result.matched ? 'Matched' : result.reachable ? 'Reachable, content mismatch' : 'Not reachable')}/> : '—'}
                  {result?.hostname ? <div className="mt-1 text-[11px] text-slate-500">{result.hostname}</div> : null}</td>
                <td className="p-3"><div className="flex items-center justify-end gap-1">
                  <button type="button" disabled={busy || !file.id} onClick={() => void check(file)}
                    className="rounded border border-slate-200 px-2 py-1 disabled:opacity-60 dark:border-white/10">
                    {t('admin.domainCenter.verificationFiles.check', 'Check')}
                  </button>
                  <button type="button" aria-label={t('common.actions.delete', 'Delete')} disabled={busy}
                    onClick={() => void domainCenterService.deleteVerificationFile(zone.id, file.id).then(refresh,
                      cause => setError(resolveProblemMessage(cause, t, t('admin.domainCenter.verificationFiles.saveError', 'Verification file could not be removed'))))}>
                    <Trash2 className="h-4 w-4"/>
                  </button>
                </div></td>
              </tr>;
            })}
        </tbody>
      </table>
    </div>
    <div className="rounded-lg border border-dashed border-slate-300 p-3 dark:border-white/15">
      <div className="mb-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
        {t('admin.domainCenter.verificationFiles.addTitle', 'Upload verification file')}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <DomainField label={t('admin.domainCenter.verificationFiles.fields.fileName', 'File name')} hint={spec?.fileNameHint}
          error={fileName && validateVerificationFileNameForPlatform(platform, fileName)
            ? t('admin.domainCenter.validation.invalidVerificationFileName') : undefined}>
          <DomainTextInput mono ariaLabel={t('admin.domainCenter.verificationFiles.fields.fileName', 'File name')} value={fileName}
            onChange={value => setFileName(value)} placeholder={'MP_verify_<token>.txt'}/>
        </DomainField>
        <DomainField label={t('admin.domainCenter.verificationFiles.fields.content', 'File content')}>
          <textarea aria-label={t('admin.domainCenter.verificationFiles.fields.content', 'File content')} value={content} rows={2}
            onChange={event => setContent(event.target.value)} placeholder="platform token" className="rounded-lg border border-slate-200 bg-white p-2 text-xs dark:border-white/10 dark:bg-[#121212]"/>
        </DomainField>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs dark:border-white/10">
          <Upload className="h-4 w-4" />
          {t('admin.domainCenter.verificationFiles.pickFile', 'Choose the issued file')}
          <input type="file" className="sr-only" accept=".txt,.html,.xml,text/plain,text/html,application/xml"
            onChange={event => {
              const picked = event.target.files?.[0];
              event.target.value = '';
              if (picked) void readPickedVerificationFile(picked, platform).then(result => {
                if ('error' in result) { setError(result.error); return; }
                setFileName(result.fileName); setContent(result.content); setError('');
              });
            }}/>
        </label>
        {ownsVerificationChallenge(platform as DomainVerificationFile['platform']) ? <button type="button" className="text-xs text-lobster-600"
          onClick={() => { const name = suggestVerificationFileName(platform, content) ?? suggestVerificationFileName(platform, fileName); if (name) setFileName(name); }}>
          {t('admin.domainCenter.verificationFiles.autoFillName', 'Derive file name')}
        </button> : null}
        <button type="button" disabled={loading || initializing || busy || !exactOwner} onClick={() => void publishUpload()}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-lobster-500 px-3 text-xs font-semibold text-white disabled:opacity-60">
          <FileCheck2 className="h-4 w-4" />
          {busy ? t('common.actions.saving', 'Saving...') : t('admin.domainCenter.verificationFiles.publish', 'Upload verification file')}
        </button>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">{t('admin.domainCenter.verificationFiles.requirements', 'Use the exact file issued by the platform. For WeChat, upload the file to the MP_verify_<token>.txt URL; TXT does not replace this file. Confirm the response is the exact token, without HTML wrapping. Publish DNS to your provider, verify the TXT, then verify the domain in WeChat.')}</p>
      {spec && ownsVerificationChallenge(platform as DomainVerificationFile['platform']) ? <p className="mt-2 text-[11px] text-slate-500">{t('admin.domainCenter.verificationFiles.providerFreeDns', 'If the subdomain is not registered, you can use Add record to save the proof and metadata first. You must publish DNS at your provider yourself.')}</p> : null}
    </div>
  </div>;
}
