import assert from "node:assert/strict";
import test from "node:test";

import { CLOUDROUTER_ADMIN_ROUTE_CONTRIBUTIONS } from "./src/admin/cloudRouterAdminHostMount";
import {
  getActiveModuleFromPath,
  getActiveSidebarItemPaths,
  getAdminModuleMenu,
} from "@sdkwork/cloudrouter-pc-admin-shell";

/**
 * Update & download management is a first-class App Center view.
 *
 * The catalog list and the per-catalog editor are two routes over one page, so
 * both must land before the App Center wildcard, both stay inside the App Center
 * module, and the sidebar highlights the catalog list entry for a deep link.
 */
test("the download management routes are registered before the App Center wildcard", () => {
  const routes = new Map(
    CLOUDROUTER_ADMIN_ROUTE_CONTRIBUTIONS.map((contribution) => [
      contribution.path,
      contribution,
    ]),
  );
  const list = routes.get("applications/downloads");
  const detail = routes.get("applications/downloads/:catalogKey");
  assert.ok(list, "applications/downloads must be a registered admin route");
  assert.ok(detail, "applications/downloads/:catalogKey must be a registered admin route");
  assert.equal(list.owner, "sdkwork-cloudrouter");
  assert.equal(detail.owner, "sdkwork-cloudrouter");

  const wildcardIndex = CLOUDROUTER_ADMIN_ROUTE_CONTRIBUTIONS
    .findIndex((contribution) => contribution.path === "applications/*");
  assert.ok(wildcardIndex >= 0, "the App Center wildcard route must exist");
  for (const path of ["applications/downloads", "applications/downloads/:catalogKey"]) {
    const index = CLOUDROUTER_ADMIN_ROUTE_CONTRIBUTIONS
      .findIndex((contribution) => contribution.path === path);
    assert.ok(index >= 0 && index < wildcardIndex, `${path} must precede the wildcard`);
  }
});

test("the download management path stays inside the App Center navigation", () => {
  for (const path of [
    "/admin/applications/downloads",
    "/admin/applications/downloads/birdcoder-desktop",
  ]) {
    assert.equal(getActiveModuleFromPath(path), "appCenter");
    assert.deepEqual(
      getActiveSidebarItemPaths(path, getAdminModuleMenu("appCenter")),
      ["/admin/applications/downloads"],
    );
  }
});

test("the App Center menu exposes the download management group", () => {
  const menu = getAdminModuleMenu("appCenter");
  const group = menu.groups.find(
    (candidate) => candidate.groupKey === "admin.menu.appCenter.downloadsGroup",
  );
  assert.ok(group, "the update & downloads group must exist");
  assert.deepEqual(
    group.items.map((item) => item.path),
    ["/admin/applications/download-grants", "/admin/applications/downloads"],
  );
  assert.equal(group.items[1]?.labelKey, "admin.menu.appCenter.downloads");
});
