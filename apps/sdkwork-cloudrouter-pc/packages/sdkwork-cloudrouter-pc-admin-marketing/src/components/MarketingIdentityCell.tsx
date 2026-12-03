import { MARKETING_EMPTY_VALUE } from '../marketingService';

/**
 * 列表里的「名称 + 编号」两行单元格：第一行是可读名称，第二行是机器编号。
 *
 * 名称解析不到时只渲染编号本身（弱化、等宽），不会把同一个编号显示两遍；
 * 编号本身为空时统一显示占位符 `—`。
 */
export function MarketingIdentityCell({
  primary,
  secondary,
}: {
  primary?: string | null;
  secondary: string;
}) {
  const identifier = String(secondary ?? '').trim();
  const name = String(primary ?? '').trim();
  if (!identifier) {
    return <>{MARKETING_EMPTY_VALUE}</>;
  }
  if (!name) {
    return (
      <span
        className="block max-w-[24rem] truncate font-mono text-xs text-slate-400 dark:text-slate-500"
        title={identifier}
      >
        {identifier}
      </span>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="block max-w-[20rem] truncate text-slate-800 dark:text-slate-100" title={name}>
        {name}
      </span>
      <span
        className="block max-w-[24rem] truncate font-mono text-xs text-slate-400 dark:text-slate-500"
        title={identifier}
      >
        {identifier}
      </span>
    </div>
  );
}
