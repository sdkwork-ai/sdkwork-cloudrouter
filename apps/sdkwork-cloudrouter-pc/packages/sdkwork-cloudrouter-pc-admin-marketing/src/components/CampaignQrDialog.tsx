import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, ExternalLink, Loader2, X } from 'lucide-react';
import { toDataURL } from 'qrcode';
import { copyTextToClipboard } from '@sdkwork/cloudroutes-pc-commons';

import { buildCampaignLandingUrl } from '../campaignQr';

export interface CampaignQrDialogProps {
  /** Campaign id used to build the landing URL and its QR payload. */
  campaignId: string;
  campaignName: string;
  campaignNo: string;
  onClose: () => void;
}

type CopyState = 'idle' | 'copied' | 'failed';

/** Success feedback stays visible about two seconds, matching the list feedback. */
const COPY_FEEDBACK_MS = 2000;

/**
 * Campaign QR code dialog opened from the campaigns list.
 *
 * The QR image encodes the absolute campaign landing URL (deployment domain +
 * `/campaigns/{id}`); the complete URL is printed below the image so an operator
 * can verify, copy, or open it without decoding the image. Scanning it opens the
 * campaign coupon landing page on the visitor's phone.
 */
export function CampaignQrDialog({
  campaignId,
  campaignName,
  campaignNo,
  onClose,
}: CampaignQrDialogProps) {
  const { t } = useTranslation();
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrFailed, setQrFailed] = useState(false);
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const shareUrl = useMemo(() => buildCampaignLandingUrl(campaignId), [campaignId]);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    setQrDataUrl('');
    setQrFailed(false);
    if (!shareUrl) {
      setQrFailed(true);
      return undefined;
    }
    toDataURL(shareUrl, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 280,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrFailed(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [shareUrl]);

  useEffect(() => {
    if (copyState === 'idle') {
      return undefined;
    }
    const timer = window.setTimeout(() => setCopyState('idle'), COPY_FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  const handleCopy = async () => {
    const result = await copyTextToClipboard(shareUrl);
    setCopyState(result.ok ? 'copied' : 'failed');
  };

  const copyLabel =
    copyState === 'copied'
      ? t('admin.marketing.campaigns.qr.copy', 'Link copied')
      : copyState === 'failed'
        ? t('admin.marketing.campaigns.qr.copyFailed', 'Copy failed, select the link manually')
        : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="campaign-qr-title"
        aria-describedby="campaign-qr-description"
        className="relative w-full max-w-[420px] rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-950"
      >
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label={t('common.actions.close', 'Close')}
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <header className="pr-10">
          <h2 id="campaign-qr-title" className="text-base font-semibold text-slate-900 dark:text-white">
            {t('admin.marketing.campaigns.qr.title', 'Campaign QR code')}
          </h2>
          <p id="campaign-qr-description" className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {campaignNo
              ? t('admin.marketing.campaigns.qr.subtitle', 'Scan to open the campaign coupon page of {{name}} ({{no}}).', {
                  name: campaignName,
                  no: campaignNo,
                })
              : t('admin.marketing.campaigns.qr.subtitleNoNo', 'Scan to open the campaign coupon page of {{name}}.', {
                  name: campaignName,
                })}
          </p>
        </header>

        <div className="mt-5 flex flex-col items-center gap-3">
          <div className="relative flex h-[264px] w-[264px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-2 dark:border-white/10">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt={shareUrl} className="h-full w-full rounded-xl" />
            ) : qrFailed ? (
              <p className="px-4 text-center text-xs text-red-500">
                {t('admin.marketing.campaigns.qr.renderFailed', 'The QR code could not be generated. Use the link below instead.')}
              </p>
            ) : (
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden="true" />
            )}
          </div>
          <p className="text-center text-[11px] leading-5 text-slate-500 dark:text-slate-400">
            {t('admin.marketing.campaigns.qr.scanHint', 'Scan with a phone camera to open the campaign coupon page directly.')}
          </p>
        </div>

        <div className="mt-4">
          <label
            htmlFor="campaign-qr-link"
            className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400"
          >
            {t('admin.marketing.campaigns.qr.linkLabel', 'Campaign link')}
          </label>
          <textarea
            id="campaign-qr-link"
            readOnly
            rows={2}
            value={shareUrl}
            onFocus={(event) => event.currentTarget.select()}
            className="w-full resize-none break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span
              className={`text-[11px] ${copyState === 'failed' ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400'}`}
              aria-live="polite"
            >
              {copyState === 'idle' ? '' : copyLabel}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
              >
                {copyState === 'copied' ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {t('admin.marketing.campaigns.qr.copyButton', 'Copy')}
              </button>
              <a
                href={shareUrl || undefined}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-lobster-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-lobster-700"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                {t('admin.marketing.campaigns.qr.open', 'Open page')}
              </a>
            </div>
          </div>
        </div>

        <p className="mt-4 text-[11px] leading-5 text-slate-400 dark:text-slate-500">
          {t(
            'admin.marketing.campaigns.qr.domainHint',
            'The link is composed from the current deployment domain plus /campaigns/{{id}}.',
            { id: campaignId },
          )}
        </p>
      </div>
    </div>
  );
}
