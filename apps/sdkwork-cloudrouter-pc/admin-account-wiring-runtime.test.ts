import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";

import { bootstrapSdkworkAccountBackendService } from "@sdkwork/account-service";
import { createSdkworkAccountAdminService } from "@sdkwork/account-pc-admin-accounts";
import { ACCOUNTS_ADMIN_ROUTE_RECORDS } from "@sdkwork/account-pc-admin-accounts/contribution";

import { getCloudRouterAccountAdminClient } from "./src/admin/accountSdkHostWiring.ts";

/**
 * Wallet surfaces the account centre screens call.
 *
 * Every entry is a `wallet.<resource>.<verb>` path that
 * `createSdkworkAccountAdminService` reaches for while a screen loads or saves.
 * The backend facade only exposes what `BACKEND_ACCOUNT_METHOD_TREE` names, so a
 * surface missing from that template is `undefined` at call time and the screen
 * reports the raw `Cannot read properties of undefined (reading 'list')` crash
 * instead of an operator-actionable failure. `/admin/accounts/policy` shipped
 * exactly that: the template carried no `billingPolicies` node, so the policy
 * editor could not even list the revisions it exists to edit.
 *
 * Kept explicit rather than derived from the service: a derived list would keep
 * passing after a surface was deleted, which is the failure this guards.
 */
const REQUIRED_WALLET_SURFACES = [
  // Overview + directory (`walletAccounts` is the panel-facing alias of
  // `accounts`; both spellings must stay callable).
  "walletAccounts.list",
  "walletLedgerEntries.list",
  // Allowances.
  "pointsLots.list",
  "pointsLots.expire",
  // Reservations.
  "holds.list",
  "holds.settle",
  "holds.release",
  "holds.expire",
  // Adjustments.
  "adjustments.cash.create",
  "adjustments.points.create",
  // Billing policy editor and admission simulation.
  "billingPolicies.list",
  "billingPolicies.create",
  "billingPolicies.activate",
  "billingPolicies.deactivate",
  "billingPolicies.authorize",
  "billingPolicy.resolve",
  // Operations console.
  "health.retrieve",
  "outbox.dispatch",
] as const;

const REQUIRED_ADMIN_METHODS = [
  "loadOverview",
  "listAccounts",
  "listLedgerEntries",
  "listPointsLots",
  "expirePointsLots",
  "listHolds",
  "settleHold",
  "releaseHold",
  "expireHolds",
  "postAdjustment",
  "loadHealth",
  "dispatchOutbox",
  "simulateAdmission",
  "listPolicies",
  "resolvePolicy",
  "upsertPolicy",
  "activatePolicy",
  "deactivatePolicy",
] as const;

function readPath(root: unknown, path: string): unknown {
  let node: unknown = root;
  for (const segment of path.split(".")) {
    if (node === null || typeof node !== "object") {
      return undefined;
    }
    node = (node as Record<string, unknown>)[segment];
  }
  return node;
}

/**
 * Builds the host client the way `main.tsx` does, minus the token manager.
 *
 * No request is dispatched: the base URL is unroutable and every assertion below
 * inspects the facade's shape, so the test stays offline and order-independent.
 */
function buildHostClient() {
  bootstrapSdkworkAccountBackendService({
    baseUrl: "http://127.0.0.1:9/backend/v3/api",
    platform: "web-admin",
  });
  return getCloudRouterAccountAdminClient();
}

test("the host client exposes every wallet surface the account centre calls", () => {
  const client = buildHostClient();

  for (const path of REQUIRED_WALLET_SURFACES) {
    const value = readPath(client.wallet, path);
    assert.equal(
      typeof value,
      "function",
      `wallet.${path} is ${value === undefined ? "missing" : typeof value}. `
        + "Add the marker to BACKEND_ACCOUNT_METHOD_TREE in "
        + "apps/sdkwork-account-common/packages/sdkwork-account-sdk-ports/src/index.ts "
        + "(plus an ACCOUNT_METHOD_PATH_ALIASES entry when the generated client nests the resource).",
    );
  }
});

test("the admin service builds over the host client without a missing method", () => {
  const service = createSdkworkAccountAdminService(buildHostClient());

  for (const method of REQUIRED_ADMIN_METHODS) {
    assert.equal(typeof service[method], "function", `the admin service must expose ${method}`);
  }
});

test("every published account screen is mounted with a screen id the host renders", () => {
  const screenIds = new Set<string>(ACCOUNTS_ADMIN_ROUTE_RECORDS.map((record) => record.screen));

  assert.ok(screenIds.has("policy"), "the policy editor must stay a mounted screen");
  for (const record of ACCOUNTS_ADMIN_ROUTE_RECORDS) {
    assert.ok(record.path.startsWith("/admin/accounts/"), `${record.path} must live under the account centre`);
  }
});

test("the policy editor load path reaches the transport instead of crashing on a surface", async () => {
  const service = createSdkworkAccountAdminService(buildHostClient());

  // This is the call `/admin/accounts/policy` makes on mount. Without a session
  // token it must fail with the transport's credential error; a TypeError about a
  // property of `undefined` is the regression this test exists to catch.
  await assert.rejects(
    () => service.listPolicies({}, { pageSize: 50 }),
    (cause: unknown) => {
      const message = cause instanceof Error ? cause.message : String(cause);
      assert.doesNotMatch(message, /Cannot read properties of undefined/u, message);
      return true;
    },
  );
});

/**
 * Loads every account-centre screen performs on mount.
 *
 * A shape-only assertion cannot catch a surface whose method was detached from
 * the generated API object: the function exists, so the previous test passes,
 * but invoking it reads `this.client` from a plain object and throws before the
 * request is built. `/admin/accounts/overview` reported exactly that as
 * `Cannot read properties of undefined (reading 'list')`, so each entry below
 * must fail at the transport (no session, unroutable base URL) instead of on a
 * missing or unbound surface.
 */
test("every account screen load path reaches the transport instead of crashing on a surface", async () => {
  const service = createSdkworkAccountAdminService(buildHostClient());
  const screenLoads: ReadonlyArray<readonly [string, () => Promise<unknown>]> = [
    ["overview", () => service.loadOverview({})],
    ["directory", () => service.listAccounts({})],
    ["ledger", () => service.listLedgerEntries({})],
    ["allowances", () => service.listPointsLots({})],
    ["reservations", () => service.listHolds({})],
    ["policy resolver", () => service.resolvePolicy({})],
    ["operations", () => service.loadHealth()],
  ];

  for (const [screen, load] of screenLoads) {
    await assert.rejects(
      load,
      (cause: unknown) => {
        const message = cause instanceof Error ? cause.message : String(cause);
        assert.doesNotMatch(message, /Cannot read properties of undefined/u, `${screen}: ${message}`);
        assert.doesNotMatch(message, /Missing SDKWork account SDK resource/u, `${screen}: ${message}`);
        return true;
      },
    );
  }
});

/**
 * The overview reads the wallet accounts and the allowance lots in one mount.
 *
 * A fake account backend pins the whole path the crash broke: the resource each
 * generated method addresses, the dual credential the backend requires, and the
 * envelope the service unwraps. `wallet.walletAccounts` is a panel-facing alias
 * of `wallet.accounts`, so a regression that resolves the alias to a detached
 * `list` function fails here before any request reaches the server.
 */
test("the overview load path dispatches both reads to the account backend", async () => {
  const requests: Array<{ url: string; accessToken: boolean; authToken: boolean }> = [];
  const server = http.createServer((request, response) => {
    requests.push({
      url: request.url ?? "",
      accessToken: Boolean(request.headers["access-token"]),
      authToken: Boolean(request.headers["authorization"] ?? request.headers["auth-token"]),
    });
    response.setHeader("content-type", "application/json");
    if ((request.url ?? "").includes("/wallet/accounts")) {
      response.end(JSON.stringify({
        code: 0,
        data: {
          items: [{
            id: "1",
            ownerUserId: "9001",
            assetType: "token_bank",
            availableAmount: "120",
            frozenAmount: "30",
            pendingAmount: "0",
            status: "active",
          }],
        },
        traceId: "trace-accounts",
      }));
      return;
    }
    response.end(JSON.stringify({
      code: 0,
      data: {
        items: [],
        pageInfo: { mode: "offset", page: 1, pageSize: 200, totalItems: 0, hasMore: false },
      },
      traceId: "trace-lots",
    }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

  try {
    const { port } = server.address() as { port: number };
    bootstrapSdkworkAccountBackendService({
      baseUrl: `http://127.0.0.1:${port}/backend/v3/api`,
      platform: "web-admin",
      accessToken: "access-token",
      authToken: "auth-token",
    });
    const service = createSdkworkAccountAdminService(getCloudRouterAccountAdminClient());
    const overview = await service.loadOverview({});

    assert.equal(overview.availablePoints, "120");
    assert.equal(overview.frozenPoints, "30");
    assert.deepEqual(
      requests.map((entry) => entry.url.split("?")[0]).sort(),
      ["/backend/v3/api/wallet/accounts", "/backend/v3/api/wallet/points_lots"],
    );
    for (const entry of requests) {
      assert.equal(entry.accessToken, true, `${entry.url} must carry Access-Token`);
      assert.equal(entry.authToken, true, `${entry.url} must carry the platform AuthToken`);
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
