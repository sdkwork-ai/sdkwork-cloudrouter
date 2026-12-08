import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, Loader2, X } from 'lucide-react';
import { toDataURL } from 'qrcode';
import { copyTextToClipboard } from '@sdkwork/cloudroutes-pc-commons';

import { buildCommunityCircleShareUrl } from '../communityCircleShare';

export interface CommunityCircleQrDialogProps {
  /** 圈子 id：弹窗里的二维码载荷与展示链接都由它派生。 */
  circleId: string;
  /** 圈子名称，只用于弹窗标题下的说明文案。 */
  circleTitle: string;
  onClose: () => void;
}

type CopyState = 'idle' | 'copied' | 'failed';

/** 复制结果提示保留约两秒，与列表里的操作反馈节奏一致。 */
const COPY_FEEDBACK_MS = 2000;

/**
 * 圈子二维码弹窗（管理端圈子列表操作列「查看二维码」）。
 *
 * 二维码载荷是绝对分享链接（当前部署域 + `/community/{id}`），扫码后手机上直接
 * 打开该圈子；二维码下方同样打印完整链接，点击链接或「复制链接」按钮都会写入
 * 剪贴板，方便运营把链接贴到群里。链接构建规则见 {@link buildCommunityCircleShareUrl}。
 */
export function CommunityCircleQrDialog({
  circleId,
  circleTitle,
  onClose,
}: CommunityCircleQrDialogProps) {
  const { t } = useTranslation();
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrFailed, setQrFailed] = useState(false);
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const shareUrl = useMemo(() => buildCommunityCircleShareUrl(circleId), [circleId]);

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

  const copyHint = t('admin.community.circles.qr.copyHint', 'Click to copy the link');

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
        aria-labelledby="community-circle-qr-title"
        aria-describedby="community-circle-qr-description"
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
          <h2 id="community-circle-qr-title" className="text-base font-semibold text-slate-900 dark:text-white">
            {t('admin.community.circles.qr.title', 'Circle QR code')}
          </h2>
          <p id="community-circle-qr-description" className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t('admin.community.circles.qr.subtitle', 'Scan to open the circle page of {{name}} on a phone.', {
              name: circleTitle,
            })}
          </p>
        </header>

        <div className="mt-5 flex flex-col items-center gap-3">
          <div className="relative flex h-[264px] w-[264px] max-w-full items-center justify-center rounded-2xl border border-slate-200 bg-white p-2 dark:border-white/10">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt={shareUrl} className="h-full w-full rounded-xl" />
            ) : qrFailed ? (
              <p className="px-4 text-center text-xs text-red-500">
                {t('admin.community.circles.qr.renderFailed', 'The QR code could not be generated. Use the link below instead.')}
              </p>
            ) : (
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden="true" />
            )}
          </div>
          <p className="text-center text-[11px] leading-5 text-slate-500 dark:text-slate-400">
            {t('admin.community.circles.qr.scanHint', 'Scan with a phone camera to open this circle directly.')}
          </p>
        </div>

        <div className="mt-4">
          <label
            htmlFor="community-circle-qr-link"
            className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400"
          >
            {t('admin.community.circles.qr.linkLabel', 'Circle link')}
          </label>
          <div className="flex items-start gap-2">
            <textarea
              id="community-circle-qr-link"
              readOnly
              rows={2}
              value={shareUrl}
              title={copyHint}
              onClick={() => void handleCopy()}
              onFocus={(event) => event.currentTarget.select()}
              className="w-full min-w-0 resize-none break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 hover:border-lobster-300 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:border-lobster-500/40 dark:hover:bg-white/10"
            />
            <button
              type="button"
              onClick={() => void handleCopy()}
              title={copyHint}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-lobster-600 px-3 py-2 text-xs font-medium text-white hover:bg-lobster-700"
            >
              {copyState === 'copied' ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {t('admin.community.circles.qr.copyButton', 'Copy link')}
            </button>
          </div>
          <p
            className={`mt-2 min-h-[1rem] text-[11px] ${copyState === 'failed' ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400'}`}
            aria-live="polite"
          >
            {copyState === 'copied'
              ? t('admin.community.circles.qr.copied', 'Link copied')
              : copyState === 'failed'
                ? t('admin.community.circles.qr.copyFailed', 'Copy failed, select the link manually')
                : ''}
          </p>
        </div>
      </div>
    </div>
  );
}
