import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, StatusNotice } from "@sdkwork/ui-pc-react";
import { createIdempotencyParams } from "@sdkwork/cloudroutes-pc-commons/idempotency";
import { getSdkworkPaymentBackendSdkClient } from "@sdkwork/cloudroutes-pc-commons/sdk-clients";

type ChannelAppKind = "official_account" | "mini_program";

type PaymentApp = {
  id: string;
  providerCode: string;
  providerAppId: string;
  appKind: string;
  sourceKind: string;
  sourceId: string;
  displayName?: string | null;
  status: "active" | "inactive";
  bindingCount: number;
};

type PaymentMerchant = {
  id: string;
  providerCode: string;
  merchantNo: string;
  displayName?: string | null;
  accountMode: "direct" | "partner";
  environment: "development" | "sandbox" | "production";
  status: "active" | "inactive" | "deprecated";
};

type Binding = {
  id: string;
  paymentAppId: string;
  merchantId: string;
  status: "active" | "inactive";
  confirmationStatus: "pending" | "confirmed";
  products: { productCode: string; priority: number; status: "active" | "inactive" }[];
  merchantNo: string;
  merchantName?: string | null;
  environment: "development" | "sandbox" | "production";
  merchantStatus: "active" | "inactive" | "deprecated";
  providerCode: string;
};

type PaymentMethod = {
  methodKey?: string;
  displayName?: string;
  providerCode?: string;
  status?: "active" | "inactive" | "deprecated";
};

export interface ChannelPaymentAssociationsProps {
  /** IAM's canonical channel-account identifier (the resource account uuid). */
  resourceAccountId: string;
  /** IAM provider code, e.g. wechat. */
  providerCode: string;
  /** The official-account or mini-program AppID owned by IAM. */
  providerAppId: string;
  appKind: ChannelAppKind;
  displayName?: string;
}

function paymentProviderFor(channelProvider: string): string {
  const code = channelProvider.trim().toLowerCase();
  if (code === "wechat" || code === "wechat_official_account" || code === "wechat_mini_program") {
    return "wechat_pay";
  }
  return code;
}

function isWeChat(providerCode: string): boolean {
  return providerCode === "wechat_pay";
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim() !== "" ? error.message : fallback;
}

function environmentLabel(environment: string): string {
  return environment === "production" ? "生产" : environment === "sandbox" ? "沙箱" : "开发";
}

/**
 * Maintains one IAM channel account's payment-account relationships.
 *
 * The account's provider AppID is IAM-owned. This panel never edits it or the
 * merchant credentials; it only registers the payment-domain identity from the
 * account and maintains the many-to-many relationship with actual merchants.
 */
export function ChannelPaymentAssociations({
  resourceAccountId,
  providerCode,
  providerAppId,
  appKind,
  displayName,
}: ChannelPaymentAssociationsProps) {
  const sdk = getSdkworkPaymentBackendSdkClient();
  const paymentProviderCode = paymentProviderFor(providerCode);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [app, setApp] = useState<PaymentApp | null>(null);
  const [bindings, setBindings] = useState<Binding[]>([]);
  const [merchants, setMerchants] = useState<PaymentMerchant[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [adding, setAdding] = useState(false);
  const [merchantId, setMerchantId] = useState("");
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);

  const availableMethods = useMemo(
    () =>
      methods.filter(
        (method) =>
          method.methodKey !== undefined &&
          method.status === "active" &&
          (!method.providerCode || method.providerCode === paymentProviderCode),
      ),
    [methods, paymentProviderCode],
  );
  const activeMerchants = useMemo(
    () => merchants.filter((merchant) => merchant.status === "active" && merchant.providerCode === paymentProviderCode),
    [merchants, paymentProviderCode],
  );

  const loadBindings = useCallback(
    async (paymentAppId: string) => {
      const result = await sdk.payments.merchantBindings.list({
        paymentAppId,
        page: 1,
        pageSize: 100,
      });
      setBindings(result.items as Binding[]);
    },
    [sdk],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const appPage = await sdk.payments.paymentApps.list({
        sourceKind: "iam_resource_account",
        sourceId: resourceAccountId,
        providerCode: paymentProviderCode,
        page: 1,
        pageSize: 20,
      });
      const current = (appPage.items as PaymentApp[]).find(
        (item) => item.status === "active",
      ) ?? null;
      setApp(current);
      if (current === null) {
        setBindings([]);
        setMerchants([]);
        setMethods([]);
        return;
      }
      const [merchantPage, methodPage] = await Promise.all([
        sdk.payments.paymentMerchants.list({
          providerCode: paymentProviderCode,
          status: "active",
          page: 1,
          pageSize: 100,
        }),
        sdk.payments.methods.list({ page: 1, pageSize: 100 }),
      ]);
      setMerchants(merchantPage.items as PaymentMerchant[]);
      setMethods(methodPage.items as PaymentMethod[]);
      await loadBindings(current.id);
    } catch (loadError) {
      setError(errorMessage(loadError, "加载支付账号关联失败，请稍后重试。"));
    } finally {
      setLoading(false);
    }
  }, [loadBindings, paymentProviderCode, resourceAccountId, sdk]);

  useEffect(() => {
    void load();
  }, [load]);

  const registerIdentity = async () => {
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      await sdk.payments.paymentApps.create(
        {
          providerCode: paymentProviderCode,
          providerAppId,
          appKind,
          sourceKind: "iam_resource_account",
          sourceId: resourceAccountId,
          displayName: displayName ?? null,
        },
        createIdempotencyParams("iam-channel-payment-app"),
      );
      setNotice("已登记支付应用身份，可以开始关联支付商户。");
      await load();
    } catch (registerError) {
      setError(errorMessage(registerError, "登记支付应用身份失败，请稍后重试。"));
    } finally {
      setBusy(false);
    }
  };

  const openAdd = () => {
    setAdding(true);
    setError(undefined);
    setNotice(undefined);
    setMerchantId(activeMerchants[0]?.id ?? "");
    const defaultProducts = availableMethods
      .filter((method) => method.methodKey === (isWeChat(paymentProviderCode) ? "wechat_jsapi" : "alipay_jsapi"))
      .map((method) => method.methodKey as string);
    setSelectedProducts(defaultProducts);
    setConfirmed(false);
  };

  const toggleProduct = (productCode: string) => {
    setSelectedProducts((current) =>
      current.includes(productCode)
        ? current.filter((item) => item !== productCode)
        : [...current, productCode],
    );
  };

  const addBinding = async () => {
    if (app === null || merchantId.trim() === "" || selectedProducts.length === 0) {
      setError("请选择支付商户，并至少选择一个支付产品。");
      return;
    }
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      await sdk.payments.merchantBindings.create(
        {
          paymentAppId: app.id,
          merchantId,
          productCodes: selectedProducts,
          confirmed,
        },
        createIdempotencyParams("iam-channel-merchant-binding"),
      );
      setNotice(
        confirmed
          ? "已保存已确认的支付商户关联。"
          : "已保存待确认关联；请在微信侧完成授权确认后再启用。",
      );
      setAdding(false);
      await loadBindings(app.id);
    } catch (createError) {
      setError(errorMessage(createError, "保存支付账号关联失败，请稍后重试。"));
    } finally {
      setBusy(false);
    }
  };

  const updateBinding = async (
    binding: Binding,
    body: { confirmed?: boolean; status?: "active" | "inactive" },
  ) => {
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      await sdk.payments.merchantBindings.update(
        binding.id,
        body,
        createIdempotencyParams("iam-channel-merchant-binding-update"),
      );
      setNotice("支付账号关联已更新。");
      if (app !== null) await loadBindings(app.id);
    } catch (updateError) {
      setError(errorMessage(updateError, "更新支付账号关联失败，请稍后重试。"));
    } finally {
      setBusy(false);
    }
  };

  const removeBinding = async (binding: Binding) => {
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      await sdk.payments.merchantBindings.delete(binding.id);
      setNotice("未确认的本地关联已删除。");
      if (app !== null) await loadBindings(app.id);
    } catch (removeError) {
      setError(errorMessage(removeError, "删除支付账号关联失败，请稍后重试。"));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-[var(--sdk-color-text-secondary)]">正在加载支付账号关联…</p>;
  }

  return (
    <div className="space-y-4" data-testid="channel-payment-associations">
      {error !== undefined ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
      {notice !== undefined ? <StatusNotice tone="success">{notice}</StatusNotice> : null}

      {app === null ? (
        <div className="space-y-3 rounded-lg border border-[var(--sdk-color-border-subtle)] p-4">
          <h3 className="text-sm font-semibold">尚未登记支付应用身份</h3>
          <p className="text-sm text-[var(--sdk-color-text-secondary)]">
            支付时使用的 AppID 属于当前公众号/小程序，而不是支付商户。登记后可以将其关联到多个支付商户。
          </p>
          <Button disabled={busy} loading={busy} onClick={() => { void registerIdentity(); }}>
            登记支付应用身份
          </Button>
        </div>
      ) : (
        <>
          <section className="space-y-1 rounded-lg border border-[var(--sdk-color-border-subtle)] p-4">
            <h3 className="text-sm font-semibold">支付应用身份</h3>
            <p className="text-sm text-[var(--sdk-color-text-secondary)]">
              AppID：<span className="font-mono">{app.providerAppId}</span>
            </p>
            <p className="text-xs text-[var(--sdk-color-text-muted)]">
              支付应用身份 ID（下单时可通过 paymentAppId 指定）：<span className="font-mono">{app.id}</span>
            </p>
            <p className="text-xs text-[var(--sdk-color-text-muted)]">
              当前 AppID 与支付商户的关联；同一 AppID 可关联多个支付商户。
            </p>
          </section>

          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">已关联支付账号（{bindings.length}）</h3>
            <Button disabled={busy || activeMerchants.length === 0} onClick={openAdd}>
              关联支付账号
            </Button>
          </div>

          {bindings.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--sdk-color-border-default)] p-6 text-center text-sm text-[var(--sdk-color-text-secondary)]">
              尚未关联支付账号。请先在支付设置中准备好已启用的支付商户，再回到这里添加关联。
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-[var(--sdk-color-border-subtle)]">
              {bindings.map((binding) => (
                <div
                  className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--sdk-color-border-subtle)] p-4 last:border-b-0"
                  key={binding.id}
                >
                  <div className="space-y-1">
                    <div className="font-medium">
                      {binding.merchantName ?? binding.merchantNo}
                    </div>
                    <div className="text-xs text-[var(--sdk-color-text-secondary)]">
                      商户号 <span className="font-mono">{binding.merchantNo}</span>
                      {" · "}{binding.providerCode}
                      {" · "}{environmentLabel(binding.environment)}
                    </div>
                    <div className="text-xs text-[var(--sdk-color-text-secondary)]">
                      支付产品：{binding.products.map((product) => product.productCode).join(" / ")}
                    </div>
                    <div className="text-xs text-[var(--sdk-color-text-secondary)]">
                      状态：
                      {binding.confirmationStatus === "confirmed" ? "已确认" : "待确认"}
                      {" · "}
                      {binding.status === "active" ? "已启用" : "已停用"}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {binding.confirmationStatus === "pending" ? (
                      <>
                        <Button
                          disabled={busy}
                          onClick={() => { void updateBinding(binding, { confirmed: true, status: "active" }); }}
                          size="sm"
                        >
                          确认并启用
                        </Button>
                        <Button
                          disabled={busy}
                          onClick={() => { void removeBinding(binding); }}
                          size="sm"
                          variant="outline"
                        >
                          删除
                        </Button>
                      </>
                    ) : binding.status === "active" ? (
                      <Button
                        disabled={busy}
                        onClick={() => { void updateBinding(binding, { status: "inactive" }); }}
                        size="sm"
                        variant="outline"
                      >
                        停用
                      </Button>
                    ) : (
                      <Button
                        disabled={busy}
                        onClick={() => { void updateBinding(binding, { status: "active" }); }}
                        size="sm"
                      >
                        重新启用
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {adding ? (
            <section className="space-y-3 rounded-lg border border-[var(--sdk-color-border-default)] p-4">
              <h3 className="text-sm font-semibold">关联支付账号</h3>
              <div className="space-y-1">
                <label className="text-xs font-medium" htmlFor="channel-payment-merchant">
                  支付商户
                </label>
                <select
                  className="h-10 w-full rounded-md border border-[var(--sdk-color-border-default)] bg-transparent px-3 text-sm"
                  id="channel-payment-merchant"
                  onChange={(event) => setMerchantId(event.target.value)}
                  value={merchantId}
                >
                  <option value="">请选择支付商户</option>
                  {activeMerchants.map((merchant) => (
                    <option key={merchant.id} value={merchant.id}>
                      {merchant.displayName ?? merchant.merchantNo}（{merchant.merchantNo} · {environmentLabel(merchant.environment)}）
                    </option>
                  ))}
                </select>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-xs font-medium">支持的支付产品</legend>
                {availableMethods.length === 0 ? (
                  <p className="text-xs text-[var(--sdk-color-text-muted)]">
                    当前渠道没有可用的支付产品，请先在支付设置中启用。
                  </p>
                ) : availableMethods.map((method) => {
                  const code = method.methodKey as string;
                  return (
                    <label className="flex items-center gap-2 text-sm" key={code}>
                      <input
                        checked={selectedProducts.includes(code)}
                        onChange={() => toggleProduct(code)}
                        type="checkbox"
                      />
                      {method.displayName ?? code}
                    </label>
                  );
                })}
              </fieldset>

              {isWeChat(paymentProviderCode) ? (
                <div className="space-y-2 rounded-md bg-[var(--sdk-color-surface-panel-muted)] p-3">
                  <p className="text-xs text-[var(--sdk-color-text-secondary)]">
                    微信侧操作：在商户平台发起 AppID 绑定申请，再登录公众平台或开放平台确认该商户号。微信不支持在该页面直接解绑。
                  </p>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      checked={confirmed}
                      onChange={(event) => setConfirmed(event.target.checked)}
                      type="checkbox"
                    />
                    我已在微信侧完成该商户号与当前 AppID 的授权确认
                  </label>
                </div>
              ) : null}

              <div className="flex gap-2">
                <Button disabled={busy} loading={busy} onClick={() => { void addBinding(); }}>
                  保存关联
                </Button>
                <Button disabled={busy} onClick={() => setAdding(false)} variant="outline">
                  取消
                </Button>
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
