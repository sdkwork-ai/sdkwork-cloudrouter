/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppStoreCategoryPanel } from "../src/components/AppStoreCategoryPanel";
import { zh } from "../src/i18n/zh-CN/iam/application/catalog";
import type { AppStoreCategory, AppStoreCategoryService } from "../src/types/appstore-categories";

/**
 * Per-column cursor paging without the page shell.
 *
 * The page-level suite also covers this through `ApplicationManagementPage`;
 * this focused seam proves the cascade contract (root scope / parent scope /
 * independent cursors) even while unrelated page modules are being edited.
 */

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function category(
  id: string,
  code: string,
  displayName: string,
  sortOrder: number,
  parentId?: string,
): AppStoreCategory {
  return {
    id,
    code,
    ...(parentId ? { parentId } : {}),
    level: parentId ? 2 : 1,
    sortOrder,
    status: "active",
    localizations: [{ locale: "zh-CN", displayName }],
  };
}

const root = category("cat-root", "root", "根分类", 10);
const secondRoot = category("cat-second", "second", "第二根", 20);
const firstChild = category("cat-child-1", "child-1", "子分类一", 10, "cat-root");
const secondChild = category("cat-child-2", "child-2", "子分类二", 20, "cat-root");

function serviceWith(list: AppStoreCategoryService["list"]): AppStoreCategoryService {
  return {
    list,
    create: vi.fn(),
    update: vi.fn(),
  } as unknown as AppStoreCategoryService;
}

function renderPanel(service: AppStoreCategoryService, initialPath?: string): void {
  render(
    <SdkworkI18nProvider locale="zh-CN">
      <MemoryRouter initialEntries={initialPath ? [initialPath] : undefined}>
        <AppStoreCategoryPanel messages={zh} service={service} />
      </MemoryRouter>
    </SdkworkI18nProvider>,
  );
}

describe("app store category panel per-level paging", () => {
  it("loads the next root page when the first column reaches the bottom", async () => {
    const list = vi.fn().mockImplementation(async (params?: { cursor?: string; parentId?: string }) => {
      if (params?.parentId) {
        return { items: [], hasMore: false };
      }
      if (params?.cursor === "roots-next") {
        return { items: [secondRoot], hasMore: false };
      }
      return { items: [root], hasMore: true, nextCursor: "roots-next" };
    });

    renderPanel(serviceWith(list));
    expect(await screen.findByText("根分类")).toBeTruthy();

    fireEvent.scroll(screen.getAllByRole("listbox")[0] as HTMLElement);

    expect(await screen.findByText("第二根")).toBeTruthy();
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ pageSize: 200, rootOnly: true }));
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ cursor: "roots-next" }));
  });

  it("keeps an independent cursor for the selected parent", async () => {
    const list = vi.fn().mockImplementation(async (params?: { cursor?: string; parentId?: string }) => {
      if (params?.parentId === "cat-root") {
        if (params.cursor === "children-next") {
          return { items: [secondChild], hasMore: false };
        }
        return { items: [firstChild], hasMore: true, nextCursor: "children-next" };
      }
      return { items: [root], hasMore: false };
    });

    renderPanel(serviceWith(list));
    expect(await screen.findByText("根分类")).toBeTruthy();
    fireEvent.click(screen.getByText("根分类"));
    expect(await screen.findByText("子分类一")).toBeTruthy();

    fireEvent.scroll(screen.getAllByRole("listbox")[1] as HTMLElement);

    expect(await screen.findByText("子分类二")).toBeTruthy();
    expect(list).toHaveBeenCalledWith(expect.objectContaining({
      parentId: "cat-root",
      cursor: "children-next",
    }));
  });

  it("patches a status change in place without reloading the page", async () => {
    const list = vi.fn().mockResolvedValue({ items: [root], hasMore: false });
    const update = vi.fn().mockResolvedValue({ ...root, status: "inactive" });
    const service = { list, create: vi.fn(), update } as unknown as AppStoreCategoryService;

    renderPanel(service);
    expect(await screen.findByText("根分类")).toBeTruthy();
    fireEvent.pointerDown(
      screen.getByRole("button", { name: /更多操作 根分类/u }),
      { button: 0, ctrlKey: false, pointerType: "mouse" },
    );
    fireEvent.click(screen.getByRole("button", { name: /更多操作 根分类/u }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "停用" }));

    expect(await screen.findByText(/已停用/u)).toBeTruthy();
    expect(update).toHaveBeenCalledWith("cat-root", { status: "inactive" });
    expect(list).toHaveBeenCalledTimes(1);
  });

  it("removes a soft-deleted row locally so the other pages stay put", async () => {
    const list = vi.fn().mockImplementation(async (params?: { parentId?: string }) => {
      if (params?.parentId) {
        return { items: [], hasMore: false };
      }
      return { items: [root, secondRoot], hasMore: false };
    });
    const update = vi.fn().mockResolvedValue(undefined);
    const service = { list, create: vi.fn(), update } as unknown as AppStoreCategoryService;

    renderPanel(service);
    expect(await screen.findByText("根分类")).toBeTruthy();
    fireEvent.pointerDown(
      screen.getByRole("button", { name: /更多操作 根分类/u }),
      { button: 0, ctrlKey: false, pointerType: "mouse" },
    );
    fireEvent.click(screen.getByRole("button", { name: /更多操作 根分类/u }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "删除" }));
    fireEvent.click(await screen.findByRole("button", { name: /确认删除/u }));

    await waitFor(() => expect(screen.queryByText("根分类")).toBeNull());
    expect(screen.getByText("第二根")).toBeTruthy();
    expect(update).toHaveBeenCalledWith("cat-root", { status: "deleted" });
  });

  it("swaps sibling order in place and keeps the loaded page", async () => {
    const list = vi.fn().mockResolvedValue({ items: [root, secondRoot], hasMore: false });
    const update = vi.fn().mockResolvedValue(undefined);
    const service = { list, create: vi.fn(), update } as unknown as AppStoreCategoryService;

    renderPanel(service);
    expect(await screen.findByText("根分类")).toBeTruthy();
    fireEvent.pointerDown(
      screen.getByRole("button", { name: /更多操作 根分类/u }),
      { button: 0, ctrlKey: false, pointerType: "mouse" },
    );
    fireEvent.click(screen.getByRole("button", { name: /更多操作 根分类/u }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "下移" }));

    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    expect(update).toHaveBeenNthCalledWith(1, "cat-root", { sortOrder: 20 });
    expect(update).toHaveBeenNthCalledWith(2, "cat-second", { sortOrder: 10 });
    expect(list).toHaveBeenCalledTimes(1);
    const options = screen.getAllByRole("option");
    expect(options[0]?.textContent).toContain("第二根");
  });

  it("appends a created root row without refetching page 1", async () => {
    const created = category("cat-new", "new", "新分类", 20);
    const list = vi.fn().mockResolvedValue({ items: [root], hasMore: false });
    const create = vi.fn().mockResolvedValue(created);
    const service = { list, create, update: vi.fn() } as unknown as AppStoreCategoryService;

    renderPanel(service);
    expect(await screen.findByText("根分类")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /新建一级分类/u }));
    fireEvent.change((await screen.findAllByPlaceholderText("例如 AI 助手与对话"))[0] as HTMLElement, {
      target: { value: "新分类" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("新分类")).toBeTruthy();
    expect(create).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("edits a row in place without resetting the column", async () => {
    const list = vi.fn().mockResolvedValue({ items: [root], hasMore: false });
    const update = vi.fn().mockResolvedValue({
      ...root,
      localizations: [{ locale: "zh-CN", displayName: "改名分类" }],
    });
    const service = { list, create: vi.fn(), update } as unknown as AppStoreCategoryService;

    renderPanel(service);
    expect(await screen.findByText("根分类")).toBeTruthy();
    fireEvent.pointerDown(
      screen.getByRole("button", { name: /更多操作 根分类/u }),
      { button: 0, ctrlKey: false, pointerType: "mouse" },
    );
    fireEvent.click(screen.getByRole("button", { name: /更多操作 根分类/u }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "编辑" }));
    fireEvent.change((await screen.findAllByPlaceholderText("例如 AI 助手与对话"))[0] as HTMLElement, {
      target: { value: "改名分类" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("改名分类")).toBeTruthy();
    expect(update).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledTimes(2);
  });
});
