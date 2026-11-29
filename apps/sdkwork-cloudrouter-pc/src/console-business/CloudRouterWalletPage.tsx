import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Gift, QrCode, Sparkles, Ticket, Wallet } from 'lucide-react';
import { Button, Input, StatusNotice } from '@sdkwork/ui-pc-react';
import {
  useSdkworkWalletController,
  useSdkworkWalletControllerState,
  useSdkworkWalletIntl,
  type SdkworkWalletTransaction,
} from '@sdkwork/account-pc-wallet';
import {
  useSdkworkMembershipController,
} from '@sdkwork/membership-pc-membership';
import {
  SdkworkCouponRedemptionInline,
  SdkworkPointsRechargeInline,
} from '@sdkwork/order-pc-recharge';
import {
  getCloudRouterCouponRechargeService,
  getCloudRouterPointsRechargeService,
  getCloudRouterTokenBankRechargeService,
} from '@sdkwork/cloudroutes-pc-commons/domain-service-providers';
import { formatMoney } from '@sdkwork/cloudroutes-pc-commons/sdkwork-utils';

import { usePortalIamSession } from '../auth/usePortalIamSession.ts';
import { CloudRouterTokenBankBalancePanel } from './CloudRouterTokenBankBalancePanel.tsx';
import { CloudRouterTokenBankIntlProvider } from './CloudRouterTokenBankIntlProvider.tsx';
import {
  matchesTokenBankRecordCategory,
  resolveTokenBankBusinessTypeName,
  resolveTokenBankTransactionTitle,
} from './CloudRouterTokenBankTransactionList.tsx';
import { CloudRouterWithdrawDialog } from './CloudRouterWithdrawDialog.tsx';
import { resolveConsoleWalletLocale } from './consoleCommerceLocale.ts';

/**
 * Wallet surfaces.
 *
 * `tokenBank` is the default top-up destination: the page heading, balance
 * panel, and activity list are all the Token Bank (Compute Credits) account, so
 * the recharge destination behind "Buy Compute Credits" must sell that same
 * asset. `points` stays available for the membership-points purchase.
 */
type WalletTab = 'points' | 'redeem' | 'tokenBank';

export function CloudRouterWalletPage() {
  const { i18n } = useTranslation();
  const walletLocale = resolveConsoleWalletLocale(i18n.resolvedLanguage ?? i18n.language);

  return (
    <CloudRouterTokenBankIntlProvider locale={walletLocale}>
      <CloudRouterWalletPageContent />
    </CloudRouterTokenBankIntlProvider>
  );
}

function CloudRouterWalletPageContent() {
  const { t } = useTranslation();
  const controller = useSdkworkWalletController();
  const membershipController = useSdkworkMembershipController();
  const state = useSdkworkWalletControllerState(controller);
  const { copy } = useSdkworkWalletIntl();

  const [activeTab, setActiveTab] = useState<WalletTab>('redeem');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const isAuthenticated = usePortalIamSession();
  const couponRedemptionService = useMemo(() => getCloudRouterCouponRechargeService(), []);
  const pointsRechargeService = useMemo(() => getCloudRouterPointsRechargeService(), []);
  const tokenBankRechargeService = useMemo(() => getCloudRouterTokenBankRechargeService(), []);

  useEffect(() => {
    if (!state.isBootstrapped && !state.isLoading && !state.lastError) {
      void controller.bootstrap().catch(() => undefined);
    }
  }, [controller, state.isBootstrapped, state.isLoading, state.lastError]);

  function handleCopy(field: string, value: string) {
    if (!value) {
      return;
    }
    void navigator.clipboard?.writeText(value).then(() => {
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 2000);
    });
  }

  const unavailableLabel = t('console.billing.billingview.text.1om3err');

  return (
    <div className="h-full overflow-y-auto">
      <div className="w-full max-w-none">
        <div className="w-full max-w-none space-y-3">
          <CloudRouterTokenBankBalancePanel
            onOpenRecharge={() => setActiveTab('tokenBank')}
            onOpenWithdraw={() => controller.openWithdraw()}
            overview={{ ...state.overview, isAuthenticated }}
          />

          {state.lastError ? (
            <StatusNotice tone="danger" title={t('console.recharge.records.loadFailed')}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm">{state.lastError}</span>
                <Button
                  disabled={state.isLoading}
                  loading={state.isLoading}
                  onClick={() => void controller.bootstrap().catch(() => undefined)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {t('console.recharge.records.refresh')}
                </Button>
              </div>
            </StatusNotice>
          ) : null}

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-3">
              <section className="overflow-hidden rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-subtle)] bg-[var(--sdk-color-surface-panel)]">
                <div
                  aria-label={t('console.recharge.tabs.label', 'Recharge options')}
                  className="flex gap-1 border-b border-[var(--sdk-color-border-subtle)] p-1.5"
                  role="tablist"
                >
                  <TabButton
                    active={activeTab === 'redeem'}
                    icon="ticket"
                    label={t('console.recharge.tabs.redeem')}
                    onClick={() => setActiveTab('redeem')}
                  />
                  <TabButton
                    active={activeTab === 'tokenBank'}
                    icon="wallet"
                    label={t('console.recharge.tabs.tokenBank')}
                    onClick={() => setActiveTab('tokenBank')}
                  />
                  <TabButton
                    active={activeTab === 'points'}
                    icon="sparkles"
                    label={t('console.recharge.tabs.points')}
                    onClick={() => setActiveTab('points')}
                  />
                </div>

                <div className="space-y-3 p-4 sm:p-4">
                  {state.isLoading && !state.isBootstrapped ? (
                    <div className="space-y-3">
                      <div className="h-4 w-1/3 animate-pulse rounded bg-[var(--sdk-color-surface-panel-muted)]" />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div className="h-24 animate-pulse rounded-[var(--sdk-radius-field)] bg-[var(--sdk-color-surface-panel-muted)]" />
                        <div className="h-24 animate-pulse rounded-[var(--sdk-radius-field)] bg-[var(--sdk-color-surface-panel-muted)]" />
                      </div>
                      <div className="h-10 animate-pulse rounded bg-[var(--sdk-color-surface-panel-muted)]" />
                      <div className="h-16 animate-pulse rounded-[var(--sdk-radius-field)] bg-[var(--sdk-color-surface-panel-muted)]" />
                    </div>
                  ) : !isAuthenticated ? (
                    <StatusNotice
                      title={copy.rechargeDialog.signInRequiredTitle}
                      tone="warning"
                    >
                      {copy.rechargeDialog.signInRequiredDescription}
                    </StatusNotice>
                  ) : activeTab === 'redeem' ? (
                    <SdkworkCouponRedemptionInline
                      copy={{
                        cashCredited: t('coupon_recharge.cash_credited', '现金余额已到账'),
                        close: t('close', '关闭'),
                        codeLabel: t('console.billing.billingview.text.17khw81'),
                        codePlaceholder: t('console.billing.billingview.text.zreqwb'),
                        dailyQuota: t('coupon_recharge.daily_quota', '每日额度'),
                        description: t(
                          'coupon_recharge.description',
                          '输入优惠券兑换码，为 Token Bank 充值算力额度、发放会员积分/现金或激活限额订阅。',
                        ),
                        expiresAt: t('coupon_recharge.expires_at', '有效期至'),
                        invalidCode: t('coupon_recharge.code_required', '请输入兑换码。'),
                        pointsCredited: t('coupon_recharge.points_credited', '会员积分已发放'),
                        redeem: t('console.billing.billingview.text.cl1a9g'),
                        redeeming: t('coupon_recharge.redeeming', '正在兑换…'),
                        subscriptionActivated: t('coupon_recharge.subscription_activated', '订阅已激活'),
                        title: t('console.recharge.tabs.redeem'),
                        tokenBankCredited: t(
                          'coupon_recharge.token_bank_credited',
                          '算力额度已存入 Token Bank',
                        ),
                        totalQuota: t('coupon_recharge.total_quota', '总额度'),
                      }}
                      onCompleted={async (result) => {
                        if (result.benefitKind === 'subscription') {
                          await membershipController.refresh();
                          return;
                        }
                        await controller.refresh();
                      }}
                      service={couponRedemptionService}
                    />
                  ) : activeTab === 'tokenBank' ? (
                    // Buying Compute Credits must credit the Token Bank asset
                    // this page reports. Sending the points subject here
                    // credited the membership-points account instead, so a paid
                    // top-up left the Compute Credits balance unchanged.
                    <SdkworkPointsRechargeInline
                      copy={{
                        account: t('token_bank_recharge.account', 'Cloud Router'),
                        agreement: t(
                          'token_bank_recharge.agreement',
                          '支付前请阅读并同意《Token Bank 充值服务协议》',
                        ),
                        agreementAccepted: t(
                          'token_bank_recharge.agreement_accepted',
                          '您已同意《Token Bank 充值服务协议》',
                        ),
                        agreementRequired: t(
                          'token_bank_recharge.agreement_required',
                          '请先同意 Token Bank 充值服务协议',
                        ),
                        close: t('close', '关闭'),
                        completed: t(
                          'token_bank_recharge.completed',
                          '支付完成，Token Bank 额度已到账',
                        ),
                        confirmPayment: t('token_bank_recharge.confirm_payment', '同意并支付'),
                        creatingPayment: t(
                          'token_bank_recharge.creating_payment',
                          '正在生成支付二维码...',
                        ),
                        emptyPackages: t(
                          'token_bank_recharge.empty_packages',
                          '暂无可用充值套餐',
                        ),
                        expired: t('token_bank_recharge.expired', '订单已过期'),
                        expiredDescription: t(
                          'token_bank_recharge.expired_description',
                          '当前充值订单已过期，请重新创建订单后继续支付。',
                        ),
                        expiresIn: t('token_bank_recharge.expires_in', '订单剩余支付时间'),
                        loadFailed: t('token_bank_recharge.load_failed', '充值套餐加载失败'),
                        loadingPackages: t(
                          'token_bank_recharge.loading_packages',
                          '正在加载充值套餐...',
                        ),
                        myPoints: t('token_bank_recharge.my_points', '我的 Token Bank 额度'),
                        notice: t(
                          'token_bank_recharge.notice',
                          '温馨提示：Token Bank 额度不可提现；充值与使用规则以平台规则为准。',
                        ),
                        paymentUnavailable: t(
                          'token_bank_recharge.payment_unavailable',
                          '支付暂不可用',
                        ),
                        paymentUnavailableDescription: t(
                          'token_bank_recharge.payment_unavailable_description',
                          '暂时无法生成支付二维码，请稍后重试。',
                        ),
                        pointsUnit: t('token_bank_recharge.points_unit', 'Token Bank 额度'),
                        retry: t('token_bank_recharge.retry', '重新加载'),
                        retryPayment: t('token_bank_recharge.retry_payment', '重新支付'),
                        scanPrompt: t(
                          'token_bank_recharge.scan_prompt',
                          '请扫码完成支付',
                        ),
                        title: t('token_bank_recharge.title', '购买 Token Bank 额度'),
                      }}
                      currentPoints={state.overview.account.tokenBankAvailable}
                      onCompleted={async () => {
                        // The paid grant lands in Token Bank; re-read the
                        // wallet so the balance and activity reflect it.
                        await controller.refresh();
                      }}
                      service={tokenBankRechargeService}
                    />
                  ) : (
                    <SdkworkPointsRechargeInline
                      copy={{
                        account: t('points_recharge.account', 'Cloud Router'),
                        agreement: t('points_recharge.agreement', '支付前请阅读并同意《会员积分充值服务协议》。'),
                        agreementAccepted: t('points_recharge.agreement_accepted', '您已同意《会员积分充值服务协议》。'),
                        agreementRequired: t('points_recharge.agreement_required', '请先同意会员积分充值服务协议'),
                        close: t('close', '关闭'),
                        completed: t('points_recharge.completed', '支付完成，会员积分已到账'),
                        confirmPayment: t('points_recharge.confirm_payment', '同意并支付'),
                        creatingPayment: t('points_recharge.creating_payment', '正在生成支付二维码...'),
                        emptyPackages: t('points_recharge.empty_packages', '暂无可用充值套餐'),
                        expired: t('points_recharge.expired', '订单已过期'),
                        expiredDescription: t(
                          'points_recharge.expired_description',
                          '当前充值订单已过期，请重新创建订单后继续支付。',
                        ),
                        expiresIn: t('points_recharge.expires_in', '订单剩余支付时间'),
                        loadFailed: t('points_recharge.load_failed', '充值套餐加载失败'),
                        loadingPackages: t('points_recharge.loading_packages', '正在加载充值套餐...'),
                        myPoints: t('points_recharge.my_points', '我的会员积分'),
                        notice: t('points_recharge.notice', '温馨提示：会员积分不可转赠，也不可提现；充值后有效期以平台规则为准。'),
                        paymentUnavailable: t('points_recharge.payment_unavailable', '支付暂不可用'),
                        paymentUnavailableDescription: t('points_recharge.payment_unavailable_description', '暂时无法生成支付二维码，请稍后重试。'),
                        pointsUnit: t('points_recharge.points_unit', '会员积分'),
                        retry: t('points_recharge.retry', '重新加载'),
                        retryPayment: t('points_recharge.retry_payment', '重新支付'),
                        scanPrompt: t('points_recharge.scan_prompt', '请扫码完成支付'),
                        title: t('points_recharge.title', '会员积分购买'),
                      }}
                      currentPoints={state.overview.account.availablePoints}
                      onCompleted={async () => {
                        await controller.refresh();
                      }}
                      service={pointsRechargeService}
                    />
                  )}
                </div>
              </section>

              <RecentRecords transactions={state.overview.transactions} />
            </div>

            <aside className="space-y-3">
              <ShareMarketingPanel
                copiedField={copiedField}
                unavailableLabel={unavailableLabel}
                onCopy={handleCopy}
              />
            </aside>
          </div>
        </div>
      </div>

      <CloudRouterWithdrawDialog
        controller={controller}
        onOpenChange={(open) => {
          if (!open) {
            controller.closeWithdraw();
          }
        }}
        open={state.isWithdrawOpen}
      />
    </div>
  );
}

interface TabButtonProps {
  active: boolean;
  icon: 'sparkles' | 'ticket' | 'wallet';
  label: string;
  onClick: () => void;
}

function TabButton({ active, icon, label, onClick }: TabButtonProps) {
  const Icon = icon === 'ticket' ? Ticket : icon === 'sparkles' ? Sparkles : Wallet;
  return (
    <button
      aria-selected={active}
      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-[var(--sdk-radius-pill)] px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sdk-color-border-focus)] ${
        active
          ? 'bg-[var(--sdk-color-brand-primary-soft)] text-[var(--sdk-color-brand-primary)]'
          : 'text-[var(--sdk-color-text-secondary)] hover:bg-[var(--sdk-color-surface-panel-muted)]'
      }`}
      onClick={onClick}
      role="tab"
      type="button"
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {label}
    </button>
  );
}

const RECENT_RECORD_LIMIT = 8;
type RecordsTab = 'all' | 'redeem' | 'recharge' | 'usage';

interface RecentRecordsProps {
  transactions: SdkworkWalletTransaction[];
}

function RecentRecords({ transactions }: RecentRecordsProps) {
  const { t, i18n } = useTranslation();
  const displayLocale = i18n.resolvedLanguage ?? i18n.language ?? 'en-US';
  const { formatTokenBankDelta, formatTransactionTimestamp } = useSdkworkWalletIntl();
  const [recordsTab, setRecordsTab] = useState<RecordsTab>('all');

  const filtered = useMemo(() => {
    return transactions
      .filter((tx) => tx.tokenBankDelta !== 0)
      .filter((tx) => matchesTokenBankRecordCategory(tx, recordsTab))
      .slice(0, RECENT_RECORD_LIMIT);
  }, [transactions, recordsTab]);

  const tabs: { key: RecordsTab; label: string }[] = [
    { key: 'all', label: t('console.recharge.records.tabs.all') },
    { key: 'redeem', label: t('console.recharge.records.tabs.redeem') },
    { key: 'recharge', label: t('console.recharge.records.tabs.recharge') },
    { key: 'usage', label: t('console.recharge.records.tabs.usage') },
  ];

  return (
    <section className="rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-subtle)] bg-[var(--sdk-color-surface-panel)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--sdk-color-border-subtle)] px-4 py-3 sm:px-5">
        <h2 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">
          {t('console.wallet.recent.title')}
        </h2>
        <div className="flex gap-1">
          {tabs.map((tab) => (
            <button
              className={`rounded-[var(--sdk-radius-pill)] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sdk-color-border-focus)] ${
                recordsTab === tab.key
                  ? 'bg-[var(--sdk-color-brand-primary-soft)] text-[var(--sdk-color-brand-primary)]'
                  : 'text-[var(--sdk-color-text-muted)] hover:bg-[var(--sdk-color-surface-panel-muted)]'
              }`}
              key={tab.key}
              onClick={() => setRecordsTab(tab.key)}
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="px-4 py-6 text-center text-sm text-[var(--sdk-color-text-muted)] sm:px-5">
          {t('console.recharge.records.emptyHint')}
        </div>
      ) : (
        <ul className="divide-y divide-[var(--sdk-color-border-subtle)]">
          {filtered.map((tx) => {
            const isPositive = tx.tokenBankDelta > 0;

            return (
              <li className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--sdk-color-surface-panel-muted)] sm:px-5" key={tx.id}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-[var(--sdk-color-text-primary)]">
                      {resolveTokenBankTransactionTitle(tx, t)}
                    </span>
                    {resolveTokenBankBusinessTypeName(tx, t) ? (
                      <span className="shrink-0 rounded-full bg-[var(--sdk-color-surface-panel-muted)] px-1.5 py-0.5 text-[0.65rem] font-medium text-[var(--sdk-color-text-muted)]">
                        {resolveTokenBankBusinessTypeName(tx, t)}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--sdk-color-text-muted)]">
                    {formatTransactionTimestamp(tx.createdAt)}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={`text-sm font-semibold tabular-nums ${isPositive ? 'text-[var(--sdk-color-state-success)]' : 'text-[var(--sdk-color-text-primary)]'}`}>
                    {formatTokenBankDelta(tx.tokenBankDelta)}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--sdk-color-text-muted)]">
                    {formatMoney(tx.cashAmountCny, { currency: 'CNY', locale: displayLocale, mode: 'symbol' }) ?? '--'}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

interface ShareMarketingPanelProps {
  copiedField: string | null;
  unavailableLabel: string;
  onCopy: (field: string, value: string) => void;
}

function ShareMarketingPanel({
  copiedField,
  unavailableLabel,
  onCopy,
}: ShareMarketingPanelProps) {
  const { t } = useTranslation();

  return (
    <section className="overflow-hidden rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-subtle)] bg-[var(--sdk-color-surface-panel)]">
      <div className="bg-[var(--sdk-color-brand-primary-soft)] px-4 py-4 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--sdk-color-brand-primary)] text-[var(--sdk-color-text-inverse)]">
            <Gift className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">
              {t('console.billing.billingview.text.1qywqye')}
            </h2>
            <p className="mt-0.5 text-[0.7rem] text-[var(--sdk-color-text-secondary)]">
              {t('console.billing.billingview.text.ulf9ee')}
              {t('console.billing.billingview.text.6eqybf')}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--sdk-color-text-muted)]">
            {t('console.billing.billingview.text.1qp7wtk')}
          </label>
          <div className="flex gap-2">
            <Input
              className="h-9 flex-1 text-xs"
              readOnly
              value={unavailableLabel}
            />
            <Button
              className="h-9 shrink-0 text-xs"
              disabled
              onClick={() => onCopy('link', unavailableLabel)}
              type="button"
              variant="ghost"
            >
              {copiedField === 'link' ? t('console.wallet.share.copied') : t('console.wallet.share.copy')}
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--sdk-color-text-muted)]">
            {t('console.wallet.share.qrcode')}
          </label>
          <div className="flex aspect-square w-full items-center justify-center rounded-[var(--sdk-radius-field)] border border-dashed border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel-muted)]">
            <div className="flex flex-col items-center gap-1.5 text-[var(--sdk-color-text-muted)]">
              <QrCode className="h-8 w-8" aria-hidden="true" />
              <span className="text-[0.7rem]">{t('console.billing.billingview.text.1ch47qi')}</span>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-1.5 border-t border-[var(--sdk-color-border-subtle)] pt-3">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sdk-color-brand-primary)]" aria-hidden="true" />
          <p className="text-[0.7rem] leading-relaxed text-[var(--sdk-color-text-muted)]">
            {t('console.billing.billingview.text.1om3err')}
          </p>
        </div>
      </div>
    </section>
  );
}
