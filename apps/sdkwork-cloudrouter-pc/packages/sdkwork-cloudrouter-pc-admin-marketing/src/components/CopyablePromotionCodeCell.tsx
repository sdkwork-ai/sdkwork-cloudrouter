import { Loader2, Copy } from 'lucide-react';
import { MARKETING_EMPTY_VALUE } from '../marketingService';

/**
 * 列表券码单元格：界面只渲染脱敏值，点击单元格 = 一次受审计揭示 + 写入剪贴板。
 *
 * 这是营销中心「点击复制明文券码」的唯一实现（券码查询、批次券码、领取记录共用），
 * 契约与 `CodesPage` 现有行为完全一致：
 * - 完整券码不进入列表 DOM，也不落到页面状态，只作为本地变量交给剪贴板；
 * - 缺少行 id 时按钮禁用并给出解释，而不是发一个空 id 请求；
 * - 有请求在途时单元格 `aria-busy`，展示转圈图标。
 *
 * 揭示/失败反馈、剪贴板不可用时的退化路径由调用方通过 `onCopy` 负责，组件只负责
 * 展示与“点击”这一交互层。
 */
export interface CopyablePromotionCodeCellProps {
  /** 后端脱敏值（如 `3C76****4E21`）；空值渲染 `—` 且不可点击。 */
  masked: string;
  /** 脱敏值上的悬停提示（通常是后四位或说明文案）。 */
  maskedTitle?: string;
  /** 复制按钮的可访问名称与悬停提示，必须带行上下文。 */
  copyAria: string;
  /** 复制不可用时的悬停提示（例如缺少行 id）。 */
  disabledTitle?: string;
  /** 本次点击是否正在处理（揭示 + 复制在途）。 */
  busy?: boolean;
  /** 其它行有请求在途时禁用整列，避免并列揭示。 */
  disabled?: boolean;
  onClick: () => void;
}

export function CopyablePromotionCodeCell({
  masked,
  maskedTitle,
  copyAria,
  disabledTitle,
  busy = false,
  disabled = false,
  onClick,
}: CopyablePromotionCodeCellProps) {
  const value = String(masked ?? '').trim();
  if (!value) {
    return <>{MARKETING_EMPTY_VALUE}</>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      aria-label={copyAria}
      title={disabled ? (disabledTitle ?? copyAria) : copyAria}
      className="group inline-flex max-w-full items-center gap-1 rounded-sm text-left tabular-nums text-slate-700 hover:text-lobster-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lobster-500 disabled:cursor-not-allowed disabled:opacity-60 dark:text-slate-200 dark:hover:text-lobster-400"
    >
      <span className="font-mono text-xs" title={maskedTitle || undefined}>
        {value}
      </span>
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        <Copy className="h-3 w-3 shrink-0 opacity-50 group-hover:opacity-100" aria-hidden="true" />
      )}
    </button>
  );
}
