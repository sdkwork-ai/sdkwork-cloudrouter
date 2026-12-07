/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApplicationManagementPage } from "../src";
import type { AppStoreCategory, AppStoreCategoryService } from "../src";
import type { ApplicationCatalogContext, ApplicationCatalogView, ApplicationGroupId, ApplicationRecord } from "../src";

/**
 * App Center category management regression.
 *
 * The App Store category group is exercised through the same page an operator
 * uses: browse, create with localized names, toggle the storefront status, and
 * delete. The service seam keeps the generated transport out of the test while
 * still asserting the exact request shape the backend receives.
 */

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const category: AppStoreCategory = {
  id: "cat-ai",
  code: "ai-assistants",
  level: 1,
  localizations: [
    { locale: "zh-CN", displayName: "AI 助手", description: "AI 助手与对话" },
    { locale: "en-US", displayName: "AI assistants" },
  ],
  sortOrder: 100,
  status: "active",
  updatedAt: "2026-01-02T00:00:00Z",
};

const childCategory: AppStoreCategory = {
  ...category,
  id: "cat-child",
  code: "ai-coding",
  level: 2,
  parentId: "cat-ai",
  localizations: [{ locale: "zh-CN", displayName: "AI 编程" }],
  sortOrder: 110,
};

function createCategoryService(overrides: Partial<AppStoreCategoryService> = {}): AppStoreCategoryService {
  return {
    // The cascade pages one level at a time: a parent probe has no children by
    // default, while the root scope returns the fixture category.
    list: vi.fn().mockImplementation(async (params?: { parentId?: string }) => ({
      items: params?.parentId ? [] : [category],
      hasMore: false,
    })),
    create: vi.fn().mockImplementation(async (input: {
      code?: string;
      parentId?: string;
      localizations: readonly { locale: string; displayName: string; description?: string }[];
    }) => ({
      ...category,
      id: `created-${input.code ?? "auto"}`,
      code: input.code ?? "auto-generated",
      ...(input.parentId ? { parentId: input.parentId, level: 2 } : {}),
      localizations: input.localizations,
    })),
    update: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  } as AppStoreCategoryService;
}

function createLoaders() {
  const empty = vi.fn().mockResolvedValue([] as readonly ApplicationRecord[]);
  return {
    "app-store": empty,
    deploy: empty,
    iam: empty,
  } satisfies Partial<Record<ApplicationGroupId, () => Promise<readonly ApplicationRecord[]>>>;
}

function renderPage(
  service: AppStoreCategoryService,
  options: { activeView?: ApplicationCatalogView; showViewNav?: boolean; initialPath?: string } = {},
) {
  const resolveContext = vi.fn<() => Promise<ApplicationCatalogContext>>()
    .mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
  render(
    <SdkworkI18nProvider locale="zh-CN">
      <MemoryRouter initialEntries={options.initialPath ? [options.initialPath] : undefined}>
        <ApplicationManagementPage
          activeView={options.activeView}
          backTo="/admin/dashboard"
          categoryService={service}
          loaders={createLoaders()}
          resolveContext={resolveContext}
          showViewNav={options.showViewNav}
          tenantId="tenant-1"
        />
      </MemoryRouter>
    </SdkworkI18nProvider>,
  );
}

async function openCategories(): Promise<void> {
  fireEvent.click(await screen.findByRole("button", { name: /分类管理/ }));
}

async function findCategoryName(name: string): Promise<HTMLElement[]> {
  return screen.findAllByText(name);
}

function rowFor(text: string): HTMLElement {
  const cell = screen.getAllByText(text)[0];
  const row = cell?.closest("tr");
  if (!row) {
    throw new Error(`row not found for ${text}`);
  }
  return row as HTMLElement;
}

async function chooseCategoryAction(name: string, action: string): Promise<void> {
  const trigger = await screen.findByRole("button", { name: `更多操作 ${name}` });
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: "mouse" });
  fireEvent.click(trigger);
  fireEvent.click(await screen.findByRole("menuitem", { name: action }));
}

describe("app center category management", () => {
  it("browses categories, resolves localized names, and shows parent/status", async () => {
    const service = createCategoryService({
      list: vi.fn().mockResolvedValue({ items: [category, childCategory], hasMore: false }),
    });
    renderPage(service);

    await openCategories();
    expect((await findCategoryName("AI 助手")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByText("AI 助手")[0] as HTMLElement);
    expect(await findCategoryName("AI 编程")).toBeTruthy();
    expect(screen.getByText(/ai-assistants/)).toBeTruthy();
    expect(screen.getByText("一级分类")).toBeTruthy();
    // Root column plus the children page requested when the root is selected.
    expect(service.list).toHaveBeenCalledTimes(2);
  });

  it("creates a category with the simplified-Chinese localization", async () => {
    const service = createCategoryService();
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    fireEvent.click(screen.getByRole("button", { name: /新建一级分类/ }));

    const nameInputs = await screen.findAllByPlaceholderText("例如 AI 助手与对话");
    fireEvent.change(nameInputs[0] as HTMLElement, { target: { value: "游戏" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(service.create).toHaveBeenCalledTimes(1));
    expect(vi.mocked(service.create).mock.calls[0]?.[0]).toMatchObject({
      level: 1,
      sortOrder: 110,
      localizations: [{ locale: "zh-CN", displayName: "游戏" }],
    });
    expect(vi.mocked(service.create).mock.calls[0]?.[0]).not.toHaveProperty("code");
    // Root load + the full scan required by the parent picker. The created row
    // is patched into the open column, so saving does not refetch page 1.
    await waitFor(() => expect(service.list).toHaveBeenCalledTimes(2));
  });

  it("creates a child category from the cascade with the parent preselected", async () => {
    const service = createCategoryService();
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    fireEvent.click(screen.getAllByText("AI 助手")[0] as HTMLElement);
    await chooseCategoryAction("AI 助手", "新建下级分类");

    const nameInputs = await screen.findAllByPlaceholderText("例如 AI 助手与对话");
    fireEvent.change(nameInputs[0] as HTMLElement, { target: { value: "子分类" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(service.create).toHaveBeenCalledTimes(1));
    expect(vi.mocked(service.create).mock.calls[0]?.[0]).toMatchObject({
      parentId: "cat-ai",
      level: 2,
    });
    expect(vi.mocked(service.create).mock.calls[0]?.[0]).not.toHaveProperty("code");
  });

  it("shows a newly created child in the next cascade column", async () => {
    const createdChild: AppStoreCategory = {
      ...category,
      id: "cat-child-new",
      code: "ai-child",
      level: 2,
      parentId: "cat-ai",
      localizations: [{ locale: "zh-CN", displayName: "新增子分类" }],
      sortOrder: 120,
    };
    const service = createCategoryService({
      list: vi.fn().mockImplementation(async (params?: { parentId?: string }) => (
        params?.parentId === "cat-ai"
          ? { items: [createdChild], hasMore: false }
          : { items: [category], hasMore: false }
      )),
    });
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    fireEvent.click(screen.getAllByText("AI 助手")[0] as HTMLElement);
    await chooseCategoryAction("AI 助手", "新建下级分类");

    const nameInputs = await screen.findAllByPlaceholderText("例如 AI 助手与对话");
    fireEvent.change(nameInputs[0] as HTMLElement, { target: { value: "新增子分类" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("新增子分类")).toBeTruthy();
  });

  it("blocks a save when the primary name is missing", async () => {
    const service = createCategoryService();
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    fireEvent.click(screen.getByRole("button", { name: /新建一级分类/ }));
    fireEvent.click(await screen.findByRole("button", { name: "保存" }));

    await screen.findByText("请填写简体中文（zh-CN）名称。");
    // The code is generated by the backend, so an empty code is valid.
    expect(screen.queryByText("请填写分类编码。")).toBeNull();
    expect(service.create).not.toHaveBeenCalled();
  });

  it("toggles a category between active and inactive through the update operation", async () => {
    const service = createCategoryService({
      update: vi.fn().mockResolvedValue({ ...category, status: "inactive" }),
    });
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    await chooseCategoryAction("AI 助手", "停用");

    await waitFor(() => expect(service.update).toHaveBeenCalledWith("cat-ai", { status: "inactive" }));
  });

  it("refuses to delete a category that still has children", async () => {
    const service = createCategoryService({
      list: vi.fn().mockResolvedValue({ items: [category, childCategory], hasMore: false }),
    });
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    await chooseCategoryAction("AI 助手", "删除");

    await screen.findByText("该分类下还有子分类，请先停用或移除子分类。");
    expect(screen.queryByRole("button", { name: /确认删除/ })).toBeNull();
    expect(service.update).not.toHaveBeenCalled();
    expect(screen.getAllByText("AI 助手").length).toBeGreaterThan(0);
  });

  it("soft-deletes a leaf category and removes the row", async () => {
    const service = createCategoryService();
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    await chooseCategoryAction("AI 助手", "删除");
    fireEvent.click(await screen.findByRole("button", { name: /确认删除/ }));

    await waitFor(() => expect(service.update).toHaveBeenCalledWith("cat-ai", { status: "deleted" }));
  });

  it("reports a delete conflict with the delete copy instead of a load failure", async () => {
    const service = createCategoryService({
      update: vi.fn().mockRejectedValue(
        Object.assign(new Error("Category still has children"), { status: 409 }),
      ),
    });
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    await chooseCategoryAction("AI 助手", "删除");
    fireEvent.click(await screen.findByRole("button", { name: /确认删除/ }));

    expect(await screen.findByText(/仍被引用/)).toBeTruthy();
    expect(screen.queryByText("分类加载失败，请重试。")).toBeNull();
  });

  it("renders the forbidden state when the operator lacks the catalog scope", async () => {
    const service = createCategoryService({
      list: vi.fn().mockRejectedValue(Object.assign(new Error("Forbidden"), { status: 403 })),
    });
    renderPage(service);

    await openCategories();
    await screen.findByText(/当前账号没有应用商店分类管理权限/);
    expect(screen.getByRole("button", { name: /重试/ })).toBeTruthy();
  });

  it("renders a route-owned view without a second sidebar in the App Center", async () => {
    const service = createCategoryService();
    renderPage(service, { activeView: "categories", showViewNav: false });

    expect((await screen.findAllByText("AI 助手")).length).toBeGreaterThan(0);
    expect(screen.getByText("应用分类管理")).toBeTruthy();
    expect(document.querySelector("[data-application-group]")).toBeNull();
  });

  it("restores the selected category from the URL", async () => {
    const service = createCategoryService({
      list: vi.fn().mockResolvedValue({ items: [category, childCategory], hasMore: false }),
    });
    renderPage(service, { initialPath: "/?category=cat-child" });

    await openCategories();
    expect(await screen.findByText("AI 编程")).toBeTruthy();
  });

  it("drains every page and resolves a deep link that uses the category code", async () => {
    const list = vi.fn().mockImplementation(async (params?: { cursor?: string }) => (
      params?.cursor === "cursor-1"
        ? { items: [childCategory], hasMore: false }
        : { items: [category], hasMore: true, nextCursor: "cursor-1" }
    ));
    const service = createCategoryService({ list });
    renderPage(service, { initialPath: "/?category=ai-coding" });

    await openCategories();

    // The child lives on the second page; the cascade can only restore the
    // deep link because the panel drains the cursor before rendering the tree.
    expect(await screen.findByText("AI 编程")).toBeTruthy();
    await waitFor(() => expect(list.mock.calls.length).toBeGreaterThanOrEqual(3));
    expect(vi.mocked(list).mock.calls.some((call) => call[0]?.cursor === "cursor-1")).toBe(true);
  });

  it("loads the next root page when the root column reaches the bottom", async () => {
    const secondRoot: AppStoreCategory = {
      ...category,
      id: "cat-second",
      code: "second",
      sortOrder: 120,
      localizations: [{ locale: "zh-CN", displayName: "第二分类" }],
    };
    const list = vi.fn().mockImplementation(async (params?: { cursor?: string; parentId?: string }) => {
      if (params?.parentId) {
        return { items: [], hasMore: false };
      }
      if (params?.cursor === "roots-2") {
        return { items: [secondRoot], hasMore: false };
      }
      return { items: [category], hasMore: true, nextCursor: "roots-2" };
    });
    const service = createCategoryService({ list });
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    fireEvent.scroll(screen.getAllByRole("listbox")[0] as HTMLElement);

    expect(await screen.findByText("第二分类")).toBeTruthy();
    await waitFor(() => expect(vi.mocked(list).mock.calls.some(
      (call) => call[0]?.cursor === "roots-2",
    )).toBe(true));
    expect(vi.mocked(list).mock.calls.some((call) => call[0]?.rootOnly === true)).toBe(true);
  });

  it("keeps an independent cursor for every child column", async () => {
    const firstChild: AppStoreCategory = {
      ...childCategory,
      id: "child-1",
      code: "child-1",
      localizations: [{ locale: "zh-CN", displayName: "子分类一" }],
      sortOrder: 10,
    };
    const secondChild: AppStoreCategory = {
      ...childCategory,
      id: "child-2",
      code: "child-2",
      localizations: [{ locale: "zh-CN", displayName: "子分类二" }],
      sortOrder: 20,
    };
    const list = vi.fn().mockImplementation(async (params?: { cursor?: string; parentId?: string }) => {
      if (params?.parentId === "cat-ai") {
        if (params.cursor === "children-2") {
          return { items: [secondChild], hasMore: false };
        }
        return { items: [firstChild], hasMore: true, nextCursor: "children-2" };
      }
      return { items: [category], hasMore: false };
    });
    const service = createCategoryService({ list });
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    fireEvent.click(screen.getAllByText("AI 助手")[0] as HTMLElement);
    expect(await screen.findByText("子分类一")).toBeTruthy();

    // Column 2 is the children scope; scrolling it advances only that cursor.
    fireEvent.scroll(screen.getAllByRole("listbox")[1] as HTMLElement);

    expect(await screen.findByText("子分类二")).toBeTruthy();
    expect(vi.mocked(list).mock.calls.some((call) => call[0]?.cursor === "children-2")).toBe(true);
    expect(vi.mocked(list).mock.calls.some((call) => call[0]?.parentId === "cat-ai")).toBe(true);
  });

  it("locates a nested category by name", async () => {
    const service = createCategoryService({
      list: vi.fn().mockResolvedValue({ items: [category, childCategory], hasMore: false }),
    });
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    fireEvent.change(screen.getByPlaceholderText("按名称或编码定位分类"), {
      target: { value: "AI 编程" },
    });
    fireEvent.click(screen.getByRole("button", { name: "定位" }));

    expect(await screen.findByText("AI 编程")).toBeTruthy();
  });

  it("reorders sibling categories by swapping sortOrder", async () => {
    const second: AppStoreCategory = {
      ...category,
      id: "cat-second",
      code: "second",
      sortOrder: 110,
      localizations: [{ locale: "zh-CN", displayName: "第二分类" }],
    };
    const service = createCategoryService({
      list: vi.fn().mockResolvedValue({ items: [category, second], hasMore: false }),
    });
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    await chooseCategoryAction("AI 助手", "下移");

    await waitFor(() => expect(service.update).toHaveBeenCalledTimes(2));
    expect(service.update).toHaveBeenNthCalledWith(1, "cat-ai", { sortOrder: 110 });
    expect(service.update).toHaveBeenNthCalledWith(2, "cat-second", { sortOrder: 100 });
  });

  it("keeps every category row action on one line", async () => {
    const service = createCategoryService();
    renderPage(service);

    await openCategories();
    await findCategoryName("AI 助手");
    const actions = document.querySelector("[data-application-row-actions]");
    expect(actions).not.toBeNull();
    expect(within(actions as HTMLElement).getAllByRole("button")).toHaveLength(1);
  });
});
