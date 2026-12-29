import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart2,
  Boxes,
  CircleAlert,
  Coins,
  Database,
  ExternalLink,
  Fingerprint,
  Image,
  Key,
  MessageSquare,
  ReceiptText,
  RefreshCw,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTranslation } from 'react-i18next';
import { formatTokenBankPoints } from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  formatLocalizedDecimalAmount,
  formatLocalizedInteger,
  resolveProblemMessage,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  AdminDashboardService,
  buildModalityShareItems,
  formatChargeAmount,
  formatCompactAxisValue,
  type DashboardSummaryCard,
  type ModalityShareItem,
  type PieChartData,
  type RecentUsageTrace,
  type TrafficData,
} from './dashboardService';

type ChartPayloadEntry = {
  color?: string;
  name?: string | number;
  value?: string | number;
  payload?: {
    name?: string | number;
    value?: string | number;
    chartValue?: string | number;
    tokens?: string | number;
    requests?: string | number;
    points?: string | number;
    chartTokens?: string | number;
    chartRequests?: string | number;
    chartPoints?: string | number;
    sharePercent?: number;
  };
};

type CustomTooltipProps = {
  active?: boolean;
  payload?: ChartPayloadEntry[];
  label?: string | number;
};

type CustomPieLegendProps = {
  payload?: ChartPayloadEntry[];
};

type TooltipContentProps = Omit<CustomTooltipProps, 'payload'> & {
  payload?: readonly unknown[];
};

type PieLegendProps = {
  payload?: readonly unknown[];
};

type DashboardTrendMetric = 'tokens' | 'points' | 'requests';

const TREND_CHART_DATA_KEYS = {
  tokens: 'chartTokens',
  points: 'chartPoints',
  requests: 'chartRequests',
} as const;

const SUMMARY_CARD_ICONS = [
  Users,
  Boxes,
  BarChart2,
  Database,
  Image,
  CircleAlert,
  Coins,
  ReceiptText,
] as const;
const SUMMARY_CARD_COLORS = [
  'text-lobster-600 dark:text-lobster-400 bg-lobster-50 dark:bg-lobster-500/10',
  'text-lobster-600 dark:text-lobster-400 bg-lobster-50 dark:bg-lobster-500/10',
  'text-lobster-600 dark:text-lobster-400 bg-lobster-50 dark:bg-lobster-500/10',
  'text-lobster-600 dark:text-lobster-400 bg-lobster-50 dark:bg-lobster-500/10',
  'text-lobster-600 dark:text-lobster-400 bg-lobster-50 dark:bg-lobster-500/10',
  'text-lobster-600 dark:text-lobster-400 bg-lobster-50 dark:bg-lobster-500/10',
  'text-lobster-600 dark:text-lobster-400 bg-lobster-50 dark:bg-lobster-500/10',
  'text-lobster-600 dark:text-lobster-400 bg-lobster-50 dark:bg-lobster-500/10',
] as const;

type DashboardChartTab = 'modelDistribution' | 'userConsumption';

const MODEL_AXIS_FONT_SIZE = 12;
const MODEL_AXIS_MIN_WIDTH = 72;
const MODEL_AXIS_MAX_WIDTH = 240;
const MODEL_AXIS_LABEL_PADDING = 20;

function estimateAxisCharWidth(char: string): number {
  const codePoint = char.codePointAt(0) ?? 0;
  // CJK and other wide glyphs take roughly a full em; Latin glyphs a little over half.
  return codePoint > 0x2e7f ? MODEL_AXIS_FONT_SIZE : MODEL_AXIS_FONT_SIZE * 0.6;
}

function estimateAxisLabelWidth(label: string): number {
  let width = 0;
  for (const char of Array.from(label)) {
    width += estimateAxisCharWidth(char);
  }
  return width;
}

/**
 * Truncates a category label with a middle ellipsis so the head (provider) and
 * the tail (model variant) that distinguish similar model names stay readable.
 */
function truncateAxisLabel(label: string, maxWidth: number): string {
  if (estimateAxisLabelWidth(label) <= maxWidth) {
    return label;
  }
  const ellipsis = '…';
  const budget = maxWidth - estimateAxisCharWidth(ellipsis);
  if (budget <= 0) {
    return ellipsis;
  }
  const chars = Array.from(label);
  const headBudget = budget * 0.55;
  const tailBudget = budget - headBudget;
  let headEnd = 0;
  let headWidth = 0;
  while (headEnd < chars.length) {
    const nextWidth = headWidth + estimateAxisCharWidth(chars[headEnd]);
    if (nextWidth > headBudget) {
      break;
    }
    headWidth = nextWidth;
    headEnd += 1;
  }
  let tailStart = chars.length;
  let tailWidth = 0;
  while (tailStart > headEnd) {
    const nextWidth = tailWidth + estimateAxisCharWidth(chars[tailStart - 1]);
    if (nextWidth > tailBudget) {
      break;
    }
    tailWidth = nextWidth;
    tailStart -= 1;
  }
  if (headEnd === 0 && tailStart === chars.length) {
    return ellipsis;
  }
  return `${chars.slice(0, headEnd).join('')}${ellipsis}${chars.slice(tailStart).join('')}`;
}

type ModelAxisTickProps = {
  x?: number;
  y?: number;
  payload?: { value?: string | number };
  axisWidth?: number;
};

function ModelAxisTick({ x = 0, y = 0, payload, axisWidth = MODEL_AXIS_MAX_WIDTH }: ModelAxisTickProps) {
  const fullLabel = payload?.value === undefined ? '' : String(payload.value);
  const maxLabelWidth = Math.max(MODEL_AXIS_MIN_WIDTH - MODEL_AXIS_LABEL_PADDING, axisWidth - MODEL_AXIS_LABEL_PADDING);
  const displayLabel = truncateAxisLabel(fullLabel, maxLabelWidth);
  return (
    <g transform={`translate(${x},${y})`}>
      <text
        dominantBaseline="middle"
        fill="#888"
        fontSize={MODEL_AXIS_FONT_SIZE}
        textAnchor="end"
        x={0}
        y={0}
      >
        {displayLabel}
        <title>{fullLabel}</title>
      </text>
    </g>
  );
}

const MODALITY_LABEL_FALLBACKS: Record<string, string> = {
  text: 'Text',
  image: 'Image',
  video: 'Video',
  audio: 'Audio',
  music: 'Music',
  embedding: 'Embedding',
  rerank: 'Rerank',
  unknown: 'Unknown',
};

function translateModalityLabel(
  value: string,
  t: ReturnType<typeof useTranslation>['t'],
): string {
  const normalized = value.trim().toLowerCase();
  const fallback = MODALITY_LABEL_FALLBACKS[normalized];
  if (!fallback) {
    return value;
  }
  return t(`admin.dashboard.modality.${normalized}`, fallback);
}

function formatSharePercent(sharePercent: number, locale: string): string {
  const safeShare = Number.isFinite(sharePercent) ? Math.min(Math.max(sharePercent, 0), 100) : 0;
  return `${formatLocalizedDecimalAmount(safeShare, locale, 1, 0)}%`;
}

function readTrendMetricLabel(
  t: ReturnType<typeof useTranslation>['t'],
  name: string | number | undefined,
): string | undefined {
  if (name === 'tokens' || name === 'chartTokens') {
    return t("admin.dashboard.index.text.1rty913", "Token 消耗");
  }
  if (name === 'points' || name === 'chartPoints') {
    return t('admin.dashboard.trend.points', 'Compute Credits consumed');
  }
  if (name === 'requests' || name === 'chartRequests') {
    return t("admin.dashboard.index.text.1j8nxcs", "API 请求");
  }
  return undefined;
}

function readTooltipValue(entry: ChartPayloadEntry): string | number {
  if (entry.name === 'chartTokens') {
    return entry.payload?.tokens ?? 0;
  }
  if (entry.name === 'chartRequests') {
    return entry.payload?.requests ?? 0;
  }
  if (entry.name === 'chartPoints') {
    return entry.payload?.points ?? 0;
  }
  if (entry.name === 'chartValue') {
    return entry.payload?.value ?? 0;
  }
  return entry.value ?? 0;
}

const PIE_TOOLTIP_CONTENT_STYLE = {
  backgroundColor: '#1a1a1a',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: '8px',
  boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)',
};
const PIE_TOOLTIP_ITEM_STYLE = { fontSize: '13px', color: '#fff', fontWeight: 500 };
const TREND_TOOLTIP_CURSOR_AREA = { stroke: 'rgba(150,150,150,0.2)', strokeWidth: 1 };
const TREND_TOOLTIP_CURSOR_BAR = { fill: 'rgba(150,150,150,0.1)' };
const MODEL_TOOLTIP_CURSOR = { fill: 'rgba(150,150,150,0.05)' };
const toChargeTooltip = (_value: unknown, _name: unknown, item?: { payload?: { value?: string | number } }) =>
  `$${Number(item?.payload?.value ?? 0)}`;

export function DashboardAdmin() {
  const { t, i18n } = useTranslation();
  const displayLocale = i18n.resolvedLanguage ?? i18n.language ?? 'en-US';
  const [chartTab, setChartTab] = useState<DashboardChartTab>('modelDistribution');
  const [trendMetric, setTrendMetric] = useState<DashboardTrendMetric>('tokens');
  const [chartType, setChartType] = useState<'area' | 'bar'>('area');

  const [loading, setLoading] = useState(true);
  const [refreshRequest, setRefreshRequest] = useState(0);
  const forceRefreshRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [summaryCards, setSummaryCards] = useState<DashboardSummaryCard[]>([]);
  const [userConsumptionData, setUserConsumptionData] = useState<PieChartData[]>([]);
  const [multimodalData, setMultimodalData] = useState<PieChartData[]>([]);
  const [trafficData, setTrafficData] = useState<TrafficData[]>([]);
  const [modelDistribution, setModelDistribution] = useState<PieChartData[]>([]);
  const [recentUsage, setRecentUsage] = useState<RecentUsageTrace[]>([]);
  const [modelChartWidth, setModelChartWidth] = useState(0);
  const modelChartContainerRef = useRef<HTMLDivElement | null>(null);
  const trendChartDataKey = TREND_CHART_DATA_KEYS[trendMetric];

  useEffect(() => {
    const node = modelChartContainerRef.current;
    if (!node) {
      return;
    }
    const updateWidth = () => {
      const nextWidth = node.getBoundingClientRect().width;
      setModelChartWidth(previous => (Math.abs(previous - nextWidth) < 1 ? previous : nextWidth));
    };
    updateWidth();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }
    const observer = new ResizeObserver(updateWidth);
    observer.observe(node);
    return () => observer.disconnect();
  }, [errorMessage, loading]);

  const modelAxisWidth = useMemo(() => {
    const longestLabelWidth = modelDistribution.reduce(
      (longest, item) => Math.max(longest, estimateAxisLabelWidth(item.name)),
      0,
    );
    const preferredWidth = Math.ceil(longestLabelWidth) + MODEL_AXIS_LABEL_PADDING;
    // Keep the label column bounded on narrow viewports so the bars stay readable.
    const containerLimit = modelChartWidth > 0
      ? Math.max(MODEL_AXIS_MIN_WIDTH, Math.floor(modelChartWidth * 0.42))
      : MODEL_AXIS_MAX_WIDTH;
    return Math.max(
      MODEL_AXIS_MIN_WIDTH,
      Math.min(preferredWidth, MODEL_AXIS_MAX_WIDTH, containerLimit),
    );
  }, [modelChartWidth, modelDistribution]);
  const multimodalChartData = useMemo<ModalityShareItem[]>(
    () => buildModalityShareItems(multimodalData).map((item) => ({
      ...item,
      name: translateModalityLabel(item.name, t),
    })),
    [multimodalData, t],
  );
  const multimodalTotalCalls = useMemo(
    () => multimodalData.reduce((sum, item) => sum + (Number.isFinite(item.value) ? Math.max(item.value, 0) : 0), 0),
    [multimodalData],
  );
  const requestRefresh = useCallback(() => {
    // A manual refresh must bypass the client snapshot instead of replaying it.
    forceRefreshRef.current = true;
    setRefreshRequest((request) => request + 1);
  }, []);
  useEffect(() => {
    let disposed = false;
    const forceRefresh = forceRefreshRef.current;
    forceRefreshRef.current = false;
    setLoading(true);
    setErrorMessage('');
    AdminDashboardService.fetchDashboardData(t, { forceRefresh })
      .then(data => {
        if (disposed) {
          return;
        }
        setSummaryCards(data.summaryCards);
        setUserConsumptionData(data.userConsumption);
        setMultimodalData(data.multimodal);
        setTrafficData(data.traffic);
        setModelDistribution(data.modelDistribution);
        setRecentUsage(data.recentUsage);
      })
      .catch(error => {
        if (disposed) {
          return;
        }
        setErrorMessage(resolveProblemMessage(error, t, t("admin.dashboard.index.text.1s2i7d1", "加载大盘数据失败")));
      })
      .finally(() => {
        if (!disposed) {
          setLoading(false);
        }
      });
    return () => {
      disposed = true;
    };
  }, [refreshRequest, t]);

  // The tooltip and legend elements are handed to Recharts as `content`
  // elements. Defining them inside the component created brand-new element
  // types on every render, so React threw the subtree away and re-mounted all
  // tooltip/legend children each time the page re-rendered. They are memoised
  // on their real inputs instead.
  const renderTooltip = useCallback(({ active, payload = [], label }: CustomTooltipProps) => {
    if (active && payload.length) {
      return (
        <div className="bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 p-3 rounded-lg shadow-xl outline-none">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">{label}</p>
          <div className="flex flex-col gap-1.5">
            {payload.map((entry, index) => (
              <div key={index} className="flex items-center gap-2 text-xs">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color ?? '#64748b' }} />
                <span className="text-slate-600 dark:text-slate-400">
                  {readTrendMetricLabel(t, entry.name) ?? String(entry.name === 'chartValue' ? label ?? entry.payload?.name ?? '' : entry.name ?? '')}
                </span>
                <span className="font-semibold text-slate-900 dark:text-white ml-auto pl-4">
                  {entry.name === 'chartPoints'
                    ? formatTokenBankPoints(String(readTooltipValue(entry)), displayLocale)
                    : formatLocalizedDecimalAmount(readTooltipValue(entry), displayLocale, 12, 0)}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }
    return null;
  }, [displayLocale, t]);

  const renderPieLegend = useCallback(({ payload = [] }: CustomPieLegendProps) => {
    return (
      <ul className="flex flex-col gap-3">
        {payload.map((entry, index) => (
          <li key={`item-${index}`} className="flex items-center justify-between text-xs w-full">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color ?? '#64748b' }} />
              <span className="text-slate-600 dark:text-slate-400 font-medium">{entry.value}</span>
            </div>
            <span className="ml-4 font-bold tabular-nums text-slate-900 dark:text-white">
              {`$${entry.payload?.value ?? 0}`}
            </span>
          </li>
        ))}
      </ul>
    );
  }, []);

  const renderModalityLegend = useCallback(({ payload = [] }: CustomPieLegendProps) => {
    return (
      <ul className="flex w-full min-w-0 flex-col gap-3">
        {payload.map((entry, index) => {
          const name = String(entry.value ?? entry.payload?.name ?? '');
          const matched = multimodalChartData.find((item) => item.name === name);
          const calls = formatLocalizedInteger(entry.payload?.value ?? matched?.value ?? 0, displayLocale);
          const sharePercent = entry.payload?.sharePercent ?? matched?.sharePercent ?? 0;
          return (
            <li
              className="flex w-full min-w-0 items-center justify-between gap-2 text-xs"
              key={`modality-${index}`}
              title={t('admin.dashboard.modality.legendItemTitle', '{{name}}: {{calls}} calls', { name, calls })}
            >
              <div className="flex min-w-0 items-center gap-2">
                <div className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: entry.color ?? '#64748b' }} />
                <span className="truncate font-medium text-slate-600 dark:text-slate-400">{name}</span>
              </div>
              <span className="shrink-0 font-bold tabular-nums text-slate-900 dark:text-white">
                {formatSharePercent(sharePercent, displayLocale)}
              </span>
            </li>
          );
        })}
      </ul>
    );
  }, [displayLocale, multimodalChartData, t]);

  const renderModalityTooltip = useCallback(({ active, payload = [] }: CustomTooltipProps) => {
    if (!active || !payload.length) {
      return null;
    }
    return (
      <div className="bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 p-3 rounded-lg shadow-xl outline-none">
        <div className="flex flex-col gap-1.5">
          {payload.map((entry, index) => {
            const item = entry.payload as ModalityShareItem | undefined;
            const name = item?.name ?? String(entry.name ?? '');
            const matched = multimodalChartData.find((candidate) => candidate.name === name);
            const calls = formatLocalizedInteger(item?.value ?? matched?.value ?? entry.value ?? 0, displayLocale);
            const share = formatSharePercent(item?.sharePercent ?? matched?.sharePercent ?? 0, displayLocale);
            return (
              <div key={index} className="flex items-center gap-2 text-xs">
                <div className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color ?? item?.color ?? matched?.color ?? '#64748b' }} />
                <span className="font-semibold text-slate-700 dark:text-slate-300">{name}</span>
                <span className="ml-auto pl-4 font-semibold tabular-nums text-slate-900 dark:text-white">
                  {t('admin.dashboard.modality.tooltipValue', '{{calls}} calls · {{share}} share', { calls, share })}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }, [displayLocale, multimodalChartData, t]);

  const tooltipContent = useMemo(
    () => ({ active, payload, label }: TooltipContentProps) =>
      renderTooltip({ active, payload: payload as ChartPayloadEntry[] | undefined, label }),
    [renderTooltip],
  );
  const pieLegendContent = useMemo(
    () => ({ payload }: PieLegendProps) => renderPieLegend({ payload: payload as ChartPayloadEntry[] | undefined }),
    [renderPieLegend],
  );
  const modalityLegendContent = useMemo(
    () => ({ payload }: PieLegendProps) => renderModalityLegend({ payload: payload as ChartPayloadEntry[] | undefined }),
    [renderModalityLegend],
  );
  const modalityTooltipContent = useMemo(
    () => ({ active, payload }: TooltipContentProps) =>
      renderModalityTooltip({ active, payload: payload as ChartPayloadEntry[] | undefined }),
    [renderModalityTooltip],
  );

  const hasSnapshot = summaryCards.length > 0;
  if (loading && !hasSnapshot) {
    return <DashboardLoadingSkeleton label={t("admin.dashboard.index.text.1chgta4", "加载大盘数据中...")} />;
  }

  if (errorMessage && !hasSnapshot) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center space-y-3 px-6 text-center">
        <Activity className="w-8 h-8 text-red-500" />
        <span className="text-sm font-medium text-slate-900 dark:text-white">{t("admin.dashboard.index.text.1colgfp", "大盘数据加载失败")}</span>
        <span className="max-w-xl text-xs text-slate-500 dark:text-slate-400">{errorMessage}</span>
        <button
          className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lobster-500 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
          onClick={requestRefresh}
          type="button"
        >
          <RefreshCw className="h-4 w-4" />
          {t('admin.dashboard.retry', '重试')}
        </button>
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-0 overflow-y-auto custom-scrollbar">
      <div className="flex min-h-full w-full flex-col space-y-4 pb-8">

      {errorMessage ? (
        <div className="mx-4 flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300" role="alert">
          <span className="min-w-0 truncate">{errorMessage}</span>
          <button
            className="shrink-0 font-medium underline underline-offset-2"
            onClick={requestRefresh}
            type="button"
          >
            {t('admin.dashboard.retry', '重试')}
          </button>
        </div>
      ) : null}

      {/* Top Value Cards (Grid of 8) */}
      <div className="grid grid-cols-1 gap-3 px-4 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-4" data-admin-dashboard-summary-grid>
        {summaryCards.map((card, index) => {
          const Icon = SUMMARY_CARD_ICONS[index] ?? Activity;
          const color = SUMMARY_CARD_COLORS[index] ?? 'text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-white/10';
          return (
            <div
              key={card.label}
              className="flex min-w-0 items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 shadow-sm transition-colors hover:border-slate-300 sm:gap-3 sm:p-4 dark:border-white/10 dark:bg-[#1a1a1a] dark:hover:border-white/20"
              data-admin-dashboard-summary-card
            >
              <div className={`mt-0.5 shrink-0 rounded-md p-2 sm:p-2.5 ${color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 w-full">
                <p className="line-clamp-2 min-h-10 text-sm font-medium text-slate-500 sm:line-clamp-1 sm:min-h-0 dark:text-slate-400">{card.label}</p>
                <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{card.value}</h3>
                <p className="mt-1 line-clamp-2 min-h-8 text-xs text-slate-500 dark:text-slate-400">{card.detail}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Full-Width Chart Card with Integrated Filters */}
      <div
        className="mx-4 flex min-h-[450px] shrink-0 flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]"
        data-admin-dashboard-trend-card
      >
        <div className="mb-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div className="flex items-center gap-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white whitespace-nowrap">{t("admin.dashboard.index.text.yomhnm", "聚合指标大盘")}</h3>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              aria-label={t('admin.dashboard.refresh', '刷新大盘数据')}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
              data-admin-dashboard-refresh
              disabled={loading}
              onClick={requestRefresh}
              type="button"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {t('admin.dashboard.refreshAction', '刷新')}
            </button>

            <div className="hidden h-6 w-px bg-slate-200 dark:bg-white/10 sm:block"></div>

            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('admin.dashboard.timeRange.dailySnapshot', '日维度')}
            </span>

            <div className="hidden h-6 w-px bg-slate-200 dark:bg-white/10 sm:block"></div>

            {/* Chart Type Toggle */}
            <div aria-label={t('admin.dashboard.chartType', '图表类型')} className="flex rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-white/5 dark:bg-[#121212]" role="group">
              <button
                aria-pressed={chartType === 'area'}
                onClick={() => setChartType('area')}
                className={`px-2 py-1 rounded text-xs font-medium transition-colors ${chartType === 'area' ? 'bg-white dark:bg-[#222] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                {t("admin.dashboard.index.text.12bof9e", "折线图")}</button>
              <button
                aria-pressed={chartType === 'bar'}
                onClick={() => setChartType('bar')}
                className={`px-2 py-1 rounded text-xs font-medium transition-colors ${chartType === 'bar' ? 'bg-white dark:bg-[#222] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                {t("admin.dashboard.index.text.mnf7mo", "柱状图")}</button>
            </div>

            <div className="h-6 w-px bg-slate-200 dark:bg-white/10 hidden sm:block"></div>

            {/* Metric Toggle */}
            <div aria-label={t('admin.dashboard.metric', '趋势指标')} className="flex rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-white/5 dark:bg-[#121212]" role="group">
              <button
                aria-pressed={trendMetric === 'tokens'}
                onClick={() => setTrendMetric('tokens')}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${trendMetric === 'tokens' ? 'bg-white dark:bg-[#222] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                {t("admin.dashboard.index.text.1rty913", "Token 消耗")}</button>
              <button
                aria-pressed={trendMetric === 'points'}
                onClick={() => setTrendMetric('points')}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${trendMetric === 'points' ? 'bg-white dark:bg-[#222] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                {t('admin.dashboard.trend.points', 'Compute Credits consumed')}</button>
              <button
                aria-pressed={trendMetric === 'requests'}
                onClick={() => setTrendMetric('requests')}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${trendMetric === 'requests' ? 'bg-white dark:bg-[#222] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                {t("admin.dashboard.index.text.1j8nxcs", "API 请求")}</button>
            </div>
          </div>
        </div>

        <div className="relative mt-2 h-80 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'area' ? (
              <AreaChart data={trafficData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorMetric" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={trendMetric === 'points' ? '#f59e0b' : trendMetric === 'requests' ? '#10b981' : '#3b82f6'} stopOpacity={0.3}/>
                    <stop offset="95%" stopColor={trendMetric === 'points' ? '#f59e0b' : trendMetric === 'requests' ? '#10b981' : '#3b82f6'} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#888" strokeOpacity={0.15} />
                <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#888' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#888' }} tickFormatter={formatCompactAxisValue} />
                <Tooltip content={tooltipContent} cursor={TREND_TOOLTIP_CURSOR_AREA} />
                <Area
                  type="monotone"
                  dataKey={trendChartDataKey}
                  isAnimationActive={false}
                  stroke={trendMetric === 'points' ? '#f59e0b' : trendMetric === 'requests' ? '#10b981' : '#3b82f6'}
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorMetric)"
                />
              </AreaChart>
            ) : (
              <BarChart data={trafficData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#888" strokeOpacity={0.15} />
                <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#888' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#888' }} tickFormatter={formatCompactAxisValue} />
                <Tooltip content={tooltipContent} cursor={TREND_TOOLTIP_CURSOR_BAR} />
                <Bar
                  dataKey={trendChartDataKey}
                  fill={trendMetric === 'points' ? '#f59e0b' : trendMetric === 'requests' ? '#10b981' : '#3b82f6'}
                  isAnimationActive={false}
                  radius={[4, 4, 0, 0]}
                  barSize={24}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Sub Charts (Model & Multimodal) */}
      <div className="mx-4 grid min-h-[360px] shrink-0 grid-cols-1 gap-4 lg:grid-cols-2">

        {/* Left Chart Card: Model Distribution */}
        <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {chartTab === 'modelDistribution'
                ? t("admin.dashboard.index.text.zct0j2", "模型分布")
                : t("admin.dashboard.index.text.f8emjh", "用户消费榜")}
            </h3>
            <div className="flex bg-slate-100 dark:bg-[#121212] rounded-lg p-1 border border-slate-200 dark:border-white/5">
              <button
                onClick={() => setChartTab('modelDistribution')}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${chartTab === 'modelDistribution' ? 'bg-white dark:bg-[#222] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                {t("admin.dashboard.index.text.zct0j2", "模型分布")}</button>
              <button
                onClick={() => setChartTab('userConsumption')}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${chartTab === 'userConsumption' ? 'bg-white dark:bg-[#222] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                {t("admin.dashboard.index.text.f8emjh", "用户消费榜")}</button>
            </div>
          </div>
          <div className="relative h-72 shrink-0" ref={modelChartContainerRef}>
            {chartTab === 'modelDistribution' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modelDistribution} layout="vertical" margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                  <XAxis type="number" hide />
                  <YAxis
                    axisLine={false}
                    dataKey="name"
                    tick={<ModelAxisTick axisWidth={modelAxisWidth} />}
                    tickLine={false}
                    type="category"
                    width={modelAxisWidth}
                  />
                  <Tooltip cursor={MODEL_TOOLTIP_CURSOR} content={tooltipContent} />
                  <Bar dataKey="chartValue" radius={[0, 4, 4, 0]} barSize={14}>
                    {modelDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={userConsumptionData}
                    cx="40%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={3}
                    dataKey="chartValue"
                    stroke="none"
                    cornerRadius={4}
                  >
                    {userConsumptionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={PIE_TOOLTIP_CONTENT_STYLE}
                    itemStyle={PIE_TOOLTIP_ITEM_STYLE}
                    formatter={toChargeTooltip}
                  />
                  <Legend
                    layout="vertical"
                    verticalAlign="middle"
                    align="right"
                    content={pieLegendContent}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Right Chart Card: Multimodal Capabilities */}
        <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
          <div className="mb-6 flex justify-between items-center gap-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{t("admin.dashboard.index.text.d43g8g", "多模态能力调用占比")}</h3>
            <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {t('admin.dashboard.modality.totalCalls', '{{calls}} calls', {
                calls: formatLocalizedInteger(multimodalTotalCalls, displayLocale),
              })}
            </span>
          </div>
          <div className="relative flex h-72 shrink-0 items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={multimodalChartData}
                  cx="40%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={95}
                  paddingAngle={3}
                  dataKey="chartValue"
                  stroke="none"
                  cornerRadius={4}
                >
                  {multimodalChartData.map((entry, index) => (
                    <Cell key={`modality-cell-${entry.name}-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={modalityTooltipContent} />
                <Legend
                  layout="vertical"
                  verticalAlign="middle"
                  align="right"
                  content={modalityLegendContent}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Bottom Table */}
      <div className="mx-4 mt-2 flex min-h-[320px] flex-1 shrink-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{t("admin.dashboard.index.text.13upnw7", "平台实时调用流水 (Live Traces)")}</h3>
          <Link to="/admin/record" className="text-xs text-lobster-500 hover:text-lobster-600 font-medium flex items-center px-2 py-1 rounded hover:bg-lobster-50 dark:hover:bg-lobster-500/10 transition-colors gap-1">
            {t("admin.dashboard.index.text.19174dl", "查看完整日志")}<ExternalLink className="w-3 h-3" />
          </Link>
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full text-left text-sm text-slate-600 dark:text-slate-400 whitespace-nowrap">
            <thead className="bg-slate-50 dark:bg-white/[0.02] border-y border-slate-200 dark:border-white/5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">{t("admin.dashboard.index.text.1i45bsn", "调用方 (用户/令牌)")}</th>
                <th className="px-4 py-3">{t("admin.dashboard.index.text.1uqn9fe", "请求目标 (模型)")}</th>
                <th className="px-4 py-3">{t("admin.dashboard.index.text.pptmtb", "计费模式")}</th>
                <th className="px-4 py-3">{t("admin.dashboard.index.text.1i0melp", "消耗计费量 (In / Out | Count)")}</th>
                <th className="px-4 py-3">{t("admin.dashboard.index.text.un4skd", "计算成本")}</th>
                <th className="px-4 py-3">{t("admin.dashboard.index.text.hin7vi", "请求时间")}</th>
                <th className="px-4 py-3">{t("admin.dashboard.index.text.11bow1c", "路由状态")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/5">
              {recentUsage.length === 0 ? (
                <tr>
                  <td className="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400" colSpan={7}>
                    {t('admin.dashboard.recentUsage.empty', '暂无调用记录')}
                  </td>
                </tr>
              ) : null}
              {recentUsage.map((item) => {
                const isSuccess = item.status.trim().toLowerCase() === 'success';
                const statusKey = item.status.trim().toLowerCase() || 'unknown';
                const statusLabel = t(`admin.dashboard.status.${statusKey}`, statusKey);
                return (
                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                       {item.isApiUser ? <Key className="w-3.5 h-3.5 text-lobster-500" /> : <Fingerprint className="w-3.5 h-3.5 text-slate-400" />}
                       <span className="font-medium text-slate-900 dark:text-slate-300">{item.user}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex px-2 py-1 rounded-md bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono font-medium items-center gap-1.5 shadow-sm">
                       {item.type === 'image' ? <Image className="w-3 h-3 text-lobster-500" /> : <MessageSquare className="w-3 h-3 text-lobster-500" />} {item.model}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {item.billingMode === 'token' ? (
                      <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-medium bg-lobster-50 text-lobster-600 dark:bg-lobster-500/10 dark:text-lobster-400 border border-lobster-200 dark:border-lobster-500/20 tracking-wide">
                        {t("admin.dashboard.index.text.11f9jft", "按 Token")}</span>
                    ) : (
                      <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-medium bg-lobster-50 text-lobster-600 dark:bg-lobster-500/10 dark:text-lobster-400 border border-lobster-200 dark:border-lobster-500/20 tracking-wide">
                        {t("admin.dashboard.index.text.158oqsl", "按 次数")}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {item.billingMode === 'token' ? (
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400" title={t('admin.dashboard.recentUsage.inputTokens', 'Input Tokens')}>
                          <span className="flex items-center justify-center w-4 h-4 rounded-full bg-lobster-50 dark:bg-lobster-500/10">
                            <ArrowDownRight className="w-3 h-3 text-lobster-500" />
                          </span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">{item.usageIn?.toLocaleString()}</span>
                        </span>
                        <div className="w-px h-3 bg-slate-200 dark:bg-white/10"></div>
                        <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400" title={t('admin.dashboard.recentUsage.outputTokens', 'Output Tokens')}>
                          <span className="flex items-center justify-center w-4 h-4 rounded-full bg-lobster-50 dark:bg-lobster-500/10">
                            <ArrowUpRight className="w-3 h-3 text-lobster-500" />
                          </span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">{item.usageOut?.toLocaleString()}</span>
                        </span>
                      </div>
                    ) : (
                       <span className="text-slate-700 dark:text-slate-300 font-medium bg-slate-100 dark:bg-white/5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-white/10 flex items-center w-fit gap-1.5 shadow-sm">
                         <Activity className="w-3 h-3 text-lobster-500" /> {item.usageCount} <span className="opacity-60 text-[10px]">{t('admin.dashboard.recentUsage.requestsUnit', 'REQS')}</span>
                       </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-lobster-600 dark:text-lobster-400">
                    {formatChargeAmount(item.cost)}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{item.time}</td>
                  <td className="px-4 py-3">
                    <span className={`flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded w-fit border ${isSuccess ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20' : 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border-red-100 dark:border-red-500/20'}`}>
                       <div className={`w-1.5 h-1.5 rounded-full ${isSuccess ? 'bg-emerald-500' : 'bg-red-500'}`} /> {statusLabel}
                    </span>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      </div>
    </div>
  );
}

function DashboardLoadingSkeleton({ label }: { label: string }) {
  return (
    <div
      aria-busy="true"
      aria-label={label}
      className="w-full h-full min-h-0 overflow-y-auto custom-scrollbar"
      role="status"
    >
      <div className="flex min-h-full w-full flex-col space-y-4 pb-8">
        <div className="grid grid-cols-1 gap-3 px-4 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div
              key={index}
              className="flex min-w-0 items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:gap-3 sm:p-4 dark:border-white/10 dark:bg-[#1a1a1a]"
            >
              <div className="mt-0.5 h-9 w-9 shrink-0 animate-pulse rounded-md bg-slate-100 dark:bg-white/10" />
              <div className="min-w-0 w-full space-y-2">
                <div className="h-3 w-20 animate-pulse rounded bg-slate-100 dark:bg-white/10" />
                <div className="h-6 w-16 animate-pulse rounded bg-slate-100 dark:bg-white/10" />
                <div className="h-3 w-28 animate-pulse rounded bg-slate-100 dark:bg-white/10" />
              </div>
            </div>
          ))}
        </div>
        <div className="mx-4 flex min-h-[450px] shrink-0 flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
          <div className="mb-6 h-4 w-40 animate-pulse rounded bg-slate-100 dark:bg-white/10" />
          <div className="h-80 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-white/10" />
        </div>
        <div className="mx-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5" />
          <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5" />
        </div>
        <div className="mx-4 h-80 animate-pulse rounded-lg border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5" />
      </div>
    </div>
  );
}
