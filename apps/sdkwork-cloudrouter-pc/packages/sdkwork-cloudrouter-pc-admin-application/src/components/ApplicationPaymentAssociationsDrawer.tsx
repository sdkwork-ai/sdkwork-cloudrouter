import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Drawer, DrawerBody, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle, StatusNotice } from "@sdkwork/ui-pc-react";
import { createIdempotencyParams } from "@sdkwork/cloudroutes-pc-commons/idempotency";
import { getSdkworkPaymentBackendSdkClient } from "@sdkwork/cloudroutes-pc-commons/sdk-clients";

import type { ApplicationCatalogMessages } from "../i18n";
import { runApplicationPaymentIntegrationTest } from "../services/application-integration-test";
import type { ApplicationRecord } from "../types/application-catalog";
import type {
  ApplicationIntegrationService,
  ApplicationIntegrationTestReport,
} from "../types/application-integrations";
import { ApplicationIntegrationTestReportNotice } from "./ApplicationIntegrationTestReport";

type PaymentApp = {
  id: string;
  providerCode: string;
  providerAppId: string;
  appKind: "official_account" | "mini_program" | "mobile_app" | "desktop_app" | "web_app";
  status: "active" | "inactive";
};

type PaymentMerchant = {
  id: string;
  providerCode: string;
  merchantNo: string;
  displayName?: string | null;
  environment: "development" | "sandbox" | "production";
  status: "active" | "inactive" | "deprecated";
};

type PaymentMethod = {
  methodKey?: string;
  displayName?: string;
  providerCode?: string;
  status?: "active" | "inactive" | "deprecated";
};

type Binding = {
  id: string;
  merchantId: string;
  status: "active" | "inactive";
  confirmationStatus: "pending" | "confirmed";
  products: { productCode: string }[];
  merchantName?: string | null;
  merchantNo: string;
  environment: "development" | "sandbox" | "production";
};

function payKindForApp(appKind: string): PaymentApp["appKind"] {
  const kind = appKind.toLowerCase();
  if (kind.includes("ios") || kind.includes("android") || kind.includes("harmony") || kind.includes("flutter") || kind.includes("mobile")) return "mobile_app";
  if (kind.includes("pc") || kind.includes("desktop")) return "desktop_app";
  return "web_app";
}

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim() !== "" ? error.message : fallback;
}

function envLabel(environment: string): string {
  return environment === "production" ? "生产" : environment === "sandbox" ? "沙箱" : "开发";
}

/**
 * Native/desktop app payment configuration. A deployed application owns its
 * own payment application identity; that identity can use several verified
 * merchant accounts. Official-account and mini-program identities are managed
 * on their IAM channel account instead.
 */
export function ApplicationPaymentAssociationsDrawer({
  applicationName,
  appKind,
  deployApp,
  deployApplicationId,
  environment,
  messages,
  onClose,
  testService,
}: {
  applicationName: string;
  appKind: string;
  deployApp?: ApplicationRecord;
  deployApplicationId: string;
  environment?: string;
  messages?: ApplicationCatalogMessages;
  onClose: () => void;
  testService?: ApplicationIntegrationService;
}) {
  const sdk = getSdkworkPaymentBackendSdkClient();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [apps, setApps] = useState<PaymentApp[]>([]);
  const [activeProvider, setActiveProvider] = useState("wechat_pay");
  const [providerAppId, setProviderAppId] = useState("");
  const [bindings, setBindings] = useState<Binding[]>([]);
  const [merchants, setMerchants] = useState<PaymentMerchant[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [adding, setAdding] = useState(false);
  const [merchantId, setMerchantId] = useState("");
  const [products, setProducts] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [testState, setTestState] = useState<
    | { status: "idle" }
    | { status: "running" }
    | { status: "ready"; report: ApplicationIntegrationTestReport }
    | { status: "error"; reason: "forbidden" | "failed" }
  >({ status: "idle" });

  const runPaymentIntegrationTest = async () => {
    setTestState({ status: "running" });
    try {
      const input = {
        deployAppId: deployApp?.id ?? deployApplicationId,
        deployApplicationId,
        ...(deployApp ? { application: deployApp } : {}),
        ...(environment?.trim() ? { environment: environment.trim() } : {}),
      };
      const report = testService?.testPaymentIntegration
        ? await testService.testPaymentIntegration(input)
        : await runApplicationPaymentIntegrationTest(input);
      setTestState({ status: "ready", report });
    } catch (error: unknown) {
      const status = Number((error as { status?: unknown; statusCode?: unknown } | null)?.status
        ?? (error as { statusCode?: unknown } | null)?.statusCode);
      setTestState({
        status: "error",
        reason: status === 403 ? "forbidden" : "failed",
      });
    }
  };

  const current = useMemo(
    () => apps.find((app) => app.providerCode === activeProvider && app.status === "active") ?? null,
    [activeProvider, apps],
  );
  const availableMethods = useMemo(
    () => methods.filter((method) => method.methodKey && method.status === "active" && method.providerCode === activeProvider),
    [activeProvider, methods],
  );
  const availableMerchants = useMemo(
    () => merchants.filter((merchant) => merchant.providerCode === activeProvider && merchant.status === "active"),
    [activeProvider, merchants],
  );

  const loadBindings = useCallback(async (paymentAppId: string) => {
    const page = await sdk.payments.merchantBindings.list({ paymentAppId, page: 1, pageSize: 100 });
    setBindings(page.items as Binding[]);
  }, [sdk]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const appPage = await sdk.payments.paymentApps.list({
        sourceKind: "deploy_application",
        sourceId: deployApplicationId,
        page: 1,
        pageSize: 50,
      });
      const next = appPage.items as PaymentApp[];
      setApps(next);
      const selected = next.find((app) => app.status === "active") ?? next[0];
      if (!selected) {
        setBindings([]);
        setMerchants([]);
        setMethods([]);
        return;
      }
      setActiveProvider(selected.providerCode);
      const [merchantPage, methodPage] = await Promise.all([
        sdk.payments.paymentMerchants.list({ providerCode: selected.providerCode, page: 1, pageSize: 100 }),
        sdk.payments.methods.list({ page: 1, pageSize: 100 }),
      ]);
      setMerchants(merchantPage.items as PaymentMerchant[]);
      setMethods(methodPage.items as PaymentMethod[]);
      await loadBindings(selected.id);
    } catch (loadError) {
      setError(errorText(loadError, "加载支付设置失败，请稍后重试。"));
    } finally {
      setLoading(false);
    }
  }, [deployApplicationId, loadBindings, sdk]);

  useEffect(() => { void load(); }, [load]);

  const createIdentity = async () => {
    if (providerAppId.trim() === "") {
      setError("请填写支付应用 AppID。");
      return;
    }
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      await sdk.payments.paymentApps.create(
        {
          providerCode: activeProvider,
          providerAppId: providerAppId.trim(),
          appKind: payKindForApp(appKind),
          sourceKind: "deploy_application",
          sourceId: deployApplicationId,
          displayName: applicationName,
        },
        createIdempotencyParams("deploy-app-payment-identity"),
      );
      setProviderAppId("");
      setNotice("已登记应用的支付身份，可以继续关联支付商户。");
      await load();
    } catch (createError) {
      setError(errorText(createError, "登记支付身份失败，请稍后重试。"));
    } finally {
      setBusy(false);
    }
  };

  const selectProvider = async (provider: string) => {
    setActiveProvider(provider);
    setAdding(false);
    setError(undefined);
    const selected = apps.find((app) => app.providerCode === provider && app.status === "active");
    try {
      const [merchantPage, methodPage] = await Promise.all([
        sdk.payments.paymentMerchants.list({ providerCode: provider, page: 1, pageSize: 100 }),
        sdk.payments.methods.list({ page: 1, pageSize: 100 }),
      ]);
      setMerchants(merchantPage.items as PaymentMerchant[]);
      setMethods(methodPage.items as PaymentMethod[]);
      if (selected) await loadBindings(selected.id);
      else setBindings([]);
    } catch (providerError) {
      setError(errorText(providerError, "加载支付渠道配置失败。"));
    }
  };

  const openAdd = () => {
    setAdding(true);
    setError(undefined);
    setNotice(undefined);
    setMerchantId(availableMerchants[0]?.id ?? "");
    setProducts(availableMethods.slice(0, 1).map((method) => method.methodKey as string));
    setConfirmed(false);
  };

  const addBinding = async () => {
    if (current === null || merchantId === "" || products.length === 0) {
      setError("请选择支付商户并至少选择一个支付产品。");
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await sdk.payments.merchantBindings.create(
        {
          paymentAppId: current.id,
          merchantId,
          productCodes: products,
          confirmed,
        },
        createIdempotencyParams("deploy-app-merchant-binding"),
      );
      setNotice(confirmed ? "支付商户关联已保存并启用。" : "已保存待确认关联，请在支付渠道侧确认后再启用。");
      setAdding(false);
      await loadBindings(current.id);
    } catch (createError) {
      setError(errorText(createError, "保存支付商户关联失败，请稍后重试。"));
    } finally {
      setBusy(false);
    }
  };

  const updateBinding = async (binding: Binding, body: { confirmed?: boolean; status?: "active" | "inactive" }) => {
    setBusy(true);
    setError(undefined);
    try {
      await sdk.payments.merchantBindings.update(binding.id, body, createIdempotencyParams("deploy-app-merchant-binding-update"));
      if (current !== null) await loadBindings(current.id);
    } catch (updateError) {
      setError(errorText(updateError, "更新支付商户关联失败，请稍后重试。"));
    } finally {
      setBusy(false);
    }
  };

  const removeBinding = async (binding: Binding) => {
    setBusy(true);
    setError(undefined);
    try {
      await sdk.payments.merchantBindings.delete(binding.id);
      if (current !== null) await loadBindings(current.id);
    } catch (removeError) {
      setError(errorText(removeError, "删除支付商户关联失败，请稍后重试。"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DrawerContent className="w-[min(92vw,52rem)]" side="right" size="xl">
        <DrawerHeader>
          <DrawerTitle>支付设置</DrawerTitle>
          <DrawerDescription>
            {applicationName} · 应用直连支付商户。公众号和小程序的支付关联请在各自账号的“关联支付账号”中维护。
          </DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="space-y-4">
          {error !== undefined ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
          {notice !== undefined ? <StatusNotice tone="success">{notice}</StatusNotice> : null}
          <section
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--sdk-color-border-subtle)] p-3"
            data-payment-integration-test-panel
          >
            <p className="text-xs leading-5 text-[var(--sdk-color-text-secondary)]">
              先为应用签发访问令牌，再以应用双令牌校验支付应用身份、商户关联与机构账户连通性。
            </p>
            <Button
              data-payment-integration-test
              disabled={loading || busy || testState.status === "running"}
              onClick={() => { void runPaymentIntegrationTest(); }}
              size="sm"
              variant="outline"
            >
              {testState.status === "running" ? "正在测试支付绑定…" : "一键测试支付"}
            </Button>
          </section>
          {testState.status === "ready" ? (
            <ApplicationIntegrationTestReportNotice
              {...(messages?.integrations.test ? { copy: messages.integrations.test } : {})}
              report={testState.report}
            />
          ) : null}
          {testState.status === "error" ? (
            <StatusNotice tone="danger">
              {testState.reason === "forbidden"
                ? "当前账号没有执行支付绑定测试的权限。"
                : "支付绑定测试失败，请稍后重试。"}
            </StatusNotice>
          ) : null}
          {loading ? <p className="text-sm text-[var(--sdk-color-text-secondary)]">正在加载支付设置…</p> : (
            <>
              <div className="space-y-1">
                <label className="text-xs font-medium" htmlFor="deploy-app-payment-provider">支付渠道</label>
                <select
                  className="h-10 w-full rounded-md border border-[var(--sdk-color-border-default)] bg-transparent px-3 text-sm"
                  id="deploy-app-payment-provider"
                  onChange={(event) => { void selectProvider(event.target.value); }}
                  value={activeProvider}
                >
                  <option value="wechat_pay">微信支付</option>
                  <option value="alipay">支付宝</option>
                </select>
              </div>

              {current === null ? (
                <section className="space-y-3 rounded-lg border border-[var(--sdk-color-border-subtle)] p-4">
                  <h3 className="text-sm font-semibold">登记应用的支付身份</h3>
                  <p className="text-sm text-[var(--sdk-color-text-secondary)]">
                    应用发起支付时使用自己的应用身份，不再把 AppID 写在支付商户配置中。填写开放平台或支付平台为该应用分配的应用标识。
                  </p>
                  <input
                    aria-label="支付应用 AppID"
                    className="h-10 w-full rounded-md border border-[var(--sdk-color-border-default)] bg-transparent px-3 text-sm"
                    onChange={(event) => setProviderAppId(event.target.value)}
                    placeholder={activeProvider === "alipay" ? "支付宝开放平台 App ID" : "微信开放平台移动应用/网站应用 AppID"}
                    value={providerAppId}
                  />
                  <Button disabled={busy} loading={busy} onClick={() => { void createIdentity(); }}>
                    登记支付身份
                  </Button>
                </section>
              ) : (
                <>
                  <section className="rounded-lg border border-[var(--sdk-color-border-subtle)] p-4">
                    <h3 className="text-sm font-semibold">支付应用身份</h3>
                    <p className="text-sm text-[var(--sdk-color-text-secondary)]">
                      AppID：<span className="font-mono">{current.providerAppId}</span>
                    </p>
                    <p className="text-xs text-[var(--sdk-color-text-muted)]">
                      支付应用身份 ID（下单时可通过 paymentAppId 指定）：<span className="font-mono">{current.id}</span>
                    </p>
                  </section>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">已关联支付账号（{bindings.length}）</h3>
                    <Button disabled={busy || availableMerchants.length === 0} onClick={openAdd}>关联支付账号</Button>
                  </div>
                  {bindings.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-[var(--sdk-color-border-default)] p-6 text-center text-sm text-[var(--sdk-color-text-secondary)]">
                      尚未关联支付账号。请先在支付设置中配置已启用的支付商户。
                    </p>
                  ) : bindings.map((binding) => (
                    <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-[var(--sdk-color-border-subtle)] p-4" key={binding.id}>
                      <div className="space-y-1">
                        <div className="font-medium">{binding.merchantName ?? binding.merchantNo}</div>
                        <div className="text-xs text-[var(--sdk-color-text-secondary)]">
                          商户号 <span className="font-mono">{binding.merchantNo}</span> · {envLabel(binding.environment)}
                        </div>
                        <div className="text-xs text-[var(--sdk-color-text-secondary)]">
                          产品：{binding.products.map((product) => product.productCode).join(" / ")}
                        </div>
                        <div className="text-xs text-[var(--sdk-color-text-secondary)]">
                          {binding.confirmationStatus === "confirmed" ? "已确认" : "待确认"} · {binding.status === "active" ? "已启用" : "已停用"}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {binding.confirmationStatus === "pending" ? (
                          <>
                            <Button disabled={busy} onClick={() => { void updateBinding(binding, { confirmed: true, status: "active" }); }} size="sm">确认并启用</Button>
                            <Button disabled={busy} onClick={() => { void removeBinding(binding); }} size="sm" variant="outline">删除</Button>
                          </>
                        ) : binding.status === "active" ? (
                          <Button disabled={busy} onClick={() => { void updateBinding(binding, { status: "inactive" }); }} size="sm" variant="outline">停用</Button>
                        ) : (
                          <Button disabled={busy} onClick={() => { void updateBinding(binding, { status: "active" }); }} size="sm">重新启用</Button>
                        )}
                      </div>
                    </div>
                  ))}
                  {adding ? (
                    <section className="space-y-3 rounded-lg border border-[var(--sdk-color-border-default)] p-4">
                      <h3 className="text-sm font-semibold">关联支付账号</h3>
                      <select
                        aria-label="支付商户"
                        className="h-10 w-full rounded-md border border-[var(--sdk-color-border-default)] bg-transparent px-3 text-sm"
                        onChange={(event) => setMerchantId(event.target.value)}
                        value={merchantId}
                      >
                        <option value="">请选择支付商户</option>
                        {availableMerchants.map((merchant) => (
                          <option key={merchant.id} value={merchant.id}>
                            {merchant.displayName ?? merchant.merchantNo}（{merchant.merchantNo} · {envLabel(merchant.environment)}）
                          </option>
                        ))}
                      </select>
                      <fieldset className="space-y-1">
                        <legend className="text-xs font-medium">支持的支付产品</legend>
                        {availableMethods.map((method) => {
                          const code = method.methodKey as string;
                          return (
                            <label className="flex items-center gap-2 text-sm" key={code}>
                              <input
                                checked={products.includes(code)}
                                onChange={() => setProducts((list) => list.includes(code) ? list.filter((item) => item !== code) : [...list, code])}
                                type="checkbox"
                              />
                              {method.displayName ?? code}
                            </label>
                          );
                        })}
                      </fieldset>
                      <label className="flex items-start gap-2 text-sm">
                        <input checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} type="checkbox" />
                        我已在支付渠道侧完成该商户号与当前应用的授权确认
                      </label>
                      <div className="flex gap-2">
                        <Button disabled={busy} loading={busy} onClick={() => { void addBinding(); }}>保存关联</Button>
                        <Button disabled={busy} onClick={() => setAdding(false)} variant="outline">取消</Button>
                      </div>
                    </section>
                  ) : null}
                </>
              )}
            </>
          )}
        </DrawerBody>
        <DrawerFooter>
          <Button onClick={onClose} variant="outline">关闭</Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
