/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApplicationScaffoldCategoryPanel, ApplicationScaffoldPanel } from "../src";
import { useApplicationCatalogMessages } from "../src/i18n";
import { ApplicationScaffoldAdminServiceError } from "../src/services/application-scaffold-admin";
import type {
  ApplicationScaffoldService,
  ApplicationScaffoldAdminService,
} from "../src";
import type { ApplicationScaffold } from "../src/types/application-scaffolds";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const scaffold: ApplicationScaffold = {
  id: "tpl-1",
  scaffoldKey: "acme-notes",
  displayName: "Acme Notes",
  summary: "Notes scaffold",
  description: "A notes app scaffold",
  appUuid: "app-1",
  scaffoldType: "APP",
  categoryUuid: "cat-1",
  authorUserId: "author-1",
  visibility: "PUBLIC",
  pricingModel: "FREE",
  priceMinor: "0",
  currency: "CNY",
  status: "PENDING_REVIEW",
  isFeatured: true,
  installCount: "0",
  viewCount: "0",
  version: "1",
  screenshots: [],
  createdAt: "2026-11-01T00:00:00Z",
  updatedAt: "2026-11-02T00:00:00Z",
};

function createScaffoldService(): ApplicationScaffoldService {
  return {
    list: vi.fn().mockResolvedValue({ items: [scaffold], page: 1, pageSize: 20, total: 1, hasMore: false }),
    listApps: vi.fn().mockResolvedValue([]),
    listCategories: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    submit: vi.fn(),
    listVersions: vi.fn().mockResolvedValue({ items: [], hasMore: false }),
    createVersion: vi.fn(),
  } as unknown as ApplicationScaffoldService;
}

function createAdminService(categories: readonly {
  id: string;
  categoryKey: string;
  displayName: string;
  sortOrder: number;
  status: "ACTIVE" | "DISABLED";
  parentId?: string;
  description?: string;
}[] = []): ApplicationScaffoldAdminService {
  return {
    updateScaffold: vi.fn().mockResolvedValue(undefined),
    listCategories: vi.fn().mockResolvedValue(categories),
    createCategory: vi.fn().mockResolvedValue(undefined),
    updateCategory: vi.fn().mockResolvedValue(undefined),
    deleteCategory: vi.fn().mockResolvedValue(undefined),
  };
}

function ScaffoldHarness({ adminService, service }: { adminService: ApplicationScaffoldAdminService; service: ApplicationScaffoldService }) {
  const messages = useApplicationCatalogMessages();
  return (
    <ApplicationScaffoldPanel
      adminService={adminService}
      canReview
      description={messages.scaffolds.reviewQueue.description}
      initialStatus="PENDING_REVIEW"
      messages={messages}
      service={service}
      title={messages.scaffolds.reviewQueue.title}
    />
  );
}

function CategoryHarness({ fallbackService, initialEntries, service }: {
  service: ApplicationScaffoldAdminService;
  fallbackService?: { listCategories(): Promise<readonly { id: string; categoryKey: string; displayName: string; sortOrder?: number; status?: string }[]> };
  initialEntries?: string[];
}) {
  const messages = useApplicationCatalogMessages();
  return (
    <MemoryRouter {...(initialEntries ? { initialEntries } : {})}>
      <ApplicationScaffoldCategoryPanel
        canWrite
        {...(fallbackService ? { fallbackService: fallbackService as never } : {})}
        messages={messages}
        service={service}
      />
    </MemoryRouter>
  );
}

describe("App Center scaffold review and taxonomy", () => {
  it("opens the review drawer and submits a backend-admin decision", async () => {
    const service = createScaffoldService();
    const adminService = createAdminService();
    render(
      <SdkworkI18nProvider locale="zh-CN">
        <ScaffoldHarness adminService={adminService} service={service} />
      </SdkworkI18nProvider>,
    );

    expect(await screen.findByText("脚手架审核队列")).toBeTruthy();
    expect(await screen.findByText("Acme Notes")).toBeTruthy();
    expect(service.list).toHaveBeenCalledWith(expect.objectContaining({ status: "PENDING_REVIEW" }));

    fireEvent.click(screen.getByRole("button", { name: "审核" }));
    expect(await screen.findByText("脚手架审核")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("审核说明"), {
      target: { value: "请补充截图" },
    });
    fireEvent.click(screen.getByRole("button", { name: "提交审核" }));

    await waitFor(() => expect(adminService.updateScaffold).toHaveBeenCalledTimes(1));
    expect(adminService.updateScaffold).toHaveBeenCalledWith("tpl-1", {
      status: "PENDING_REVIEW",
      reviewNote: "请补充截图",
      isFeatured: true,
    });
  });

  it("creates a scaffold category through the backend-admin service", async () => {
    const adminService = createAdminService();
    render(
      <SdkworkI18nProvider locale="zh-CN">
        <CategoryHarness service={adminService} />
      </SdkworkI18nProvider>,
    );

    expect(await screen.findByText("暂无分类，先新建一级分类。")).toBeTruthy();
    const panel = document.querySelector('[data-app-center-panel="scaffold-categories"]');
    expect(panel?.className).toContain("flex-1");
    expect(panel?.className).toContain("min-h-0");
    fireEvent.click(screen.getByRole("button", { name: "新建一级分类" }));
    // Required fields carry the visual `*`, so the label text is matched loosely.
    fireEvent.change(screen.getByLabelText("分类标识", { exact: false }), {
      target: { value: "productivity" },
    });
    fireEvent.change(screen.getByLabelText("显示名称", { exact: false }), {
      target: { value: "效率工具" },
    });
    // Create mode matches the application-category form: status is applied as
    // ACTIVE implicitly and only editable once the category exists.
    expect(screen.queryByLabelText("状态", { exact: false })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "保存分类" }));

    await waitFor(() => expect(adminService.createCategory).toHaveBeenCalledTimes(1));
    expect(adminService.createCategory).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryKey: "productivity",
        displayName: "效率工具",
      }),
    );
  });

  it("blocks deleting a category that still has children", async () => {
    const adminService = createAdminService([
      { id: "root", categoryKey: "root", displayName: "根分类", sortOrder: 10, status: "ACTIVE" },
      { id: "child", categoryKey: "child", displayName: "子分类", parentId: "root", sortOrder: 10, status: "ACTIVE" },
    ]);
    render(
      <SdkworkI18nProvider locale="zh-CN">
        <CategoryHarness service={adminService} />
      </SdkworkI18nProvider>,
    );

    expect(await screen.findByText("根分类")).toBeTruthy();
    fireEvent.click(screen.getByText("根分类"));
    expect(await screen.findByText("子分类")).toBeTruthy();
    fireEvent.pointerDown(screen.getByRole("button", { name: /更多操作 根分类/u }), { button: 0 });
    fireEvent.click(screen.getByRole("button", { name: /更多操作 根分类/u }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "删除" }));

    expect(await screen.findByText("该分类包含子分类或仍被脚手架使用，无法删除。")).toBeTruthy();
    expect(adminService.deleteCategory).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "删除" })).toBeNull();
  });

  it("deep-links a category by its stable key", async () => {
    const adminService = createAdminService([
      { id: "cat-productivity", categoryKey: "productivity", displayName: "效率工具", sortOrder: 10, status: "ACTIVE" },
      { id: "cat-productivity-child", categoryKey: "productivity-tools", displayName: "效率子类", parentId: "cat-productivity", sortOrder: 10, status: "ACTIVE" },
    ]);
    render(
      <SdkworkI18nProvider locale="zh-CN">
        <CategoryHarness
          initialEntries={["/admin/applications/scaffold-categories?category=productivity"]}
          service={adminService}
        />
      </SdkworkI18nProvider>,
    );

    expect((await screen.findAllByText("效率工具")).length).toBeGreaterThan(0);
    expect(await screen.findByText("效率子类")).toBeTruthy();
  });

  it("removes a leaf category locally without reloading the tree", async () => {
    const adminService = createAdminService([
      { id: "root", categoryKey: "root", displayName: "根分类", sortOrder: 10, status: "ACTIVE" },
      { id: "child", categoryKey: "child", displayName: "子分类", parentId: "root", sortOrder: 10, status: "ACTIVE" },
    ]);
    render(
      <SdkworkI18nProvider locale="zh-CN">
        <CategoryHarness service={adminService} />
      </SdkworkI18nProvider>,
    );

    expect(await screen.findByText("根分类")).toBeTruthy();
    fireEvent.click(screen.getByText("根分类"));
    expect(await screen.findByText("子分类")).toBeTruthy();
    fireEvent.pointerDown(screen.getByRole("button", { name: /更多操作 子分类/u }), { button: 0 });
    fireEvent.click(screen.getByRole("button", { name: /更多操作 子分类/u }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "删除" }));
    fireEvent.click(await screen.findByRole("button", { name: "删除" }));

    await waitFor(() => expect(screen.queryByText("子分类")).toBeNull());
    expect(screen.getAllByText("根分类").length).toBeGreaterThan(0);
    expect(adminService.deleteCategory).toHaveBeenCalledWith("child");
    expect(adminService.listCategories).toHaveBeenCalledTimes(1);
  });

  it("falls back to the read-only app catalog when the backend is unavailable", async () => {
    const adminService = createAdminService();
    adminService.listCategories = vi.fn().mockRejectedValue(
      new ApplicationScaffoldAdminServiceError("unavailable", "deploy backend unavailable"),
    );
    const fallbackService = {
      listCategories: vi.fn().mockResolvedValue([
        { id: "cat-1", categoryKey: "productivity", displayName: "效率工具", sortOrder: 1, status: "ACTIVE" },
      ]),
    };

    render(
      <SdkworkI18nProvider locale="zh-CN">
        <CategoryHarness fallbackService={fallbackService} service={adminService} />
      </SdkworkI18nProvider>,
    );

    expect(await screen.findByText("效率工具")).toBeTruthy();
    expect(fallbackService.listCategories).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "新建一级分类" })).toBeNull();
    expect(screen.getByText(/当前后台不可用/)).toBeTruthy();
  });
});
