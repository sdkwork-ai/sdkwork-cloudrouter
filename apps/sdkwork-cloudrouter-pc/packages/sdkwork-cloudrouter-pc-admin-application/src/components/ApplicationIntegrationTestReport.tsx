import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { StatusNotice } from "@sdkwork/ui-pc-react";

import type { ApplicationCatalogMessages } from "../i18n";
import type {
  ApplicationIntegrationTestReport,
  ApplicationIntegrationTestStepKey,
} from "../types/application-integrations";

const FALLBACK_TEST_COPY = {
  action: "一键测试",
  running: "正在一键测试应用集成…",
  passed: "应用集成一键测试通过。",
  failed: "应用集成一键测试未通过。",
  error: "应用集成测试失败，请稍后重试。",
  forbidden: "当前账号没有执行应用集成测试的权限。",
  tokenIssued: "已为应用签发访问令牌（{scope}）。",
  tokenMissing: "未能签发应用访问令牌。",
  stepLabels: {
    "access-token": "应用访问令牌",
    validation: "绑定配置校验",
    "official-account": "公众号检测",
    "mini-program": "小程序登录检测",
    payment: "支付绑定检测",
  },
  statuses: {
    passed: "通过",
    failed: "未通过",
    skipped: "未配置",
  },
} satisfies ApplicationCatalogMessages["integrations"]["test"];

/** Renders the per-step outcome of one application integration test. */
export function ApplicationIntegrationTestReportNotice({
  copy,
  report,
}: {
  copy?: ApplicationCatalogMessages["integrations"]["test"];
  report: ApplicationIntegrationTestReport;
}) {
  const labels = copy ?? FALLBACK_TEST_COPY;
  const passed = report.status === "passed";
  const tokenScope = report.token?.ownershipScope
    ?? report.token?.appId
    ?? report.token?.installationId;
  return (
    <StatusNotice
      data-application-integration-test-report={report.status}
      role="status"
      tone={passed ? "success" : "danger"}
    >
      <div className="space-y-2" data-testid="application-integration-test-report">
        <p className="flex items-center gap-2 text-sm font-medium">
          {passed ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          {passed ? labels.passed : labels.failed}
        </p>
        {tokenScope ? (
          <p className="text-xs leading-5 text-[var(--sdk-color-text-muted)]">
            {labels.tokenIssued.replace("{scope}", tokenScope)}
          </p>
        ) : null}
        <ul className="space-y-1.5">
          {report.steps.map((step) => {
            const statusLabel = labels.statuses[step.status];
            const Icon = step.status === "passed"
              ? CheckCircle2
              : step.status === "failed"
                ? XCircle
                : AlertTriangle;
            return (
              <li
                className="flex items-start gap-2 text-xs leading-5"
                data-test-step={step.key}
                data-test-step-status={step.status}
                key={step.key}
              >
                <Icon aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <div className="min-w-0 space-y-0.5">
                  <p>
                    <span className="font-medium">
                      {labels.stepLabels[step.key as ApplicationIntegrationTestStepKey]}
                    </span>
                    {" · "}
                    <span>{statusLabel}</span>
                  </p>
                  {step.summary ? <p>{step.summary}</p> : null}
                  {step.details && step.details.length > 0 ? (
                    <ul className="list-disc space-y-0.5 pl-4 opacity-90">
                      {step.details.map((detail) => (
                        <li key={detail}>{detail}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </StatusNotice>
  );
}

export { FALLBACK_TEST_COPY as APPLICATION_INTEGRATION_TEST_FALLBACK_COPY };
