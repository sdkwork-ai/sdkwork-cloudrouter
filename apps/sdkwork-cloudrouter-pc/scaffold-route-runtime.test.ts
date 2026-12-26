import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { CLOUDROUTER_ADMIN_ROUTE_CONTRIBUTIONS } from "./src/admin/cloudRouterAdminHostMount";

const APP_ROOT = fileURLToPath(new URL(".", import.meta.url));

test("application center serves only the scaffold vocabulary routes", () => {
  const routes = new Map(
    CLOUDROUTER_ADMIN_ROUTE_CONTRIBUTIONS.map((contribution) => [contribution.path, contribution]),
  );

  for (const path of [
    "applications/scaffolds",
    "applications/scaffold-reviews",
    "applications/scaffold-categories",
  ]) {
    const route = routes.get(path);
    assert.ok(route, `canonical scaffold route ${path} must be registered`);
    assert.notEqual((route.element.type as { name?: string }).name, "Navigate");
  }

  for (const retiredPath of [
    "applications/templates",
    "applications/template-reviews",
    "applications/template-categories",
  ]) {
    assert.equal(
      routes.has(retiredPath),
      false,
      `retired template route ${retiredPath} must not be registered`,
    );
  }
});

test("application center source and menu never point at retired template routes", () => {
  const retiredUrls = [
    "/admin/applications/templates",
    "/admin/applications/template-reviews",
    "/admin/applications/template-categories",
  ];
  const roots = [
    "src/admin/cloudRouterAdminHostMount.tsx",
    "packages/sdkwork-cloudrouter-pc-admin-shell/src",
    "packages/sdkwork-cloudrouter-pc-admin-application/src",
  ];

  const files: string[] = [];
  const collect = (relativePath: string): void => {
    const absolutePath = join(APP_ROOT, relativePath);
    if (statSync(absolutePath).isDirectory()) {
      for (const entry of readdirSync(absolutePath)) {
        collect(join(relativePath, entry));
      }
      return;
    }
    files.push(absolutePath);
  };
  for (const root of roots) {
    collect(root);
  }

  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const retiredUrl of retiredUrls) {
      assert.equal(
        source.includes(retiredUrl),
        false,
        `${file} must not reference retired route ${retiredUrl}`,
      );
    }
  }
});
