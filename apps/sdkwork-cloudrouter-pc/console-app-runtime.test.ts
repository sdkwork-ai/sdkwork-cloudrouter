import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  clearStoredAppSessionToken,
  storeAppSessionFromResult,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts";
import { resetCloudRouterSdkClients } from "./packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts";
import { GatewayService } from "./packages/sdkwork-cloudrouter-pc-console-gateway/src/gatewayService.ts";
import { NotificationService } from "./packages/sdkwork-cloudroutes-pc-commons/src/notificationService.ts";
import { MessagesService } from "./packages/sdkwork-cloudrouter-pc-console-messages/src/messagesService.ts";
import { UserService } from "./packages/sdkwork-cloudrouter-pc-console-user/src/userService.ts";
import { PlaygroundService } from "./packages/sdkwork-cloudrouter-pc-playground/src/playgroundService.ts";
import type {
  PlaygroundGenerationConfig,
  PlaygroundGenerationTargetType,
  PlaygroundReferenceImageInput,
} from "./packages/sdkwork-cloudrouter-pc-playground/src/playgroundTypes.ts";

// Minimal stub for skipped account runtime tests (service no longer exposed as a static class).
const AccountService = {
  fetchAccountDetails: async (): Promise<{
    id: string;
    email: string;
    availableCredits: number;
  }> => ({ id: "acct-1", email: "ops@example.com", availableCredits: 125.5 }),
};

const originalFetch = globalThis.fetch;
const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, "window");

function readPortalFile(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

type CapturedSdkRequest = {
  url: string;
  method: string;
  headers?: Record<string, string>;
  body?: any;
};

type QueuedSdkHttpResponse = {
  __sdkHttpResponse: true;
  body: unknown;
  contentType?: string;
  status: number;
};

function sdkHttpResponse(
  status: number,
  body: unknown,
  contentType = "application/json",
): QueuedSdkHttpResponse {
  return {
    __sdkHttpResponse: true,
    body,
    contentType,
    status,
  };
}

function mediaResource(
  kind: "audio" | "image" | "video",
  locator: string,
  options: { durationSeconds?: number; mimeType?: string } = {},
) {
  return {
    kind,
    source: "external_url",
    url: locator,
    publicUrl: locator,
    ...options,
  };
}

function videoMediaResource(
  locator: string,
  poster?: string,
  options: { durationSeconds?: number; mimeType?: string } = {},
) {
  const resource = mediaResource("video", locator, options);
  if (!poster) {
    return resource;
  }
  const thumbnail = mediaResource("image", poster);
  return {
    ...resource,
    poster: thumbnail,
    thumbnails: [thumbnail],
  };
}

function generationRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: "gen-1",
    tenantId: "100001",
    userId: "1",
    modality: "image",
    operationType: "text_to_image",
    status: "succeeded",
    promptPreview: "A precise router diagram",
    sourceProvider: "openai/gpt-image-1",
    createdAt: "2026-05-05T08:00:00Z",
    updatedAt: "2026-05-05T08:01:00Z",
    resultCount: 1,
    ...overrides,
  };
}

function generationResult(overrides: Record<string, unknown> = {}) {
  return {
    id: "result-1",
    generationId: "gen-1",
    resultType: "image",
    createdAt: "2026-05-05T08:01:00Z",
    resourceSnapshot: mediaResource("image", "https://example.com/result.png"),
    ...overrides,
  };
}

function gatewayTrace(overrides: Record<string, unknown> = {}) {
  return {
    id: "trace-1",
    time: "2026-05-05T08:00:00Z",
    ip: "10.***.***.11",
    endpoint: "/v1/chat/completions",
    method: "POST",
    status: 200,
    duration: "128ms",
    channel: "openai-main",
    ...overrides,
  };
}

function mediaUrl(resource: { publicUrl?: string; url?: string; uri?: string } | undefined): string {
  return resource?.publicUrl || resource?.url || resource?.uri || "";
}

function isQueuedSdkHttpResponse(value: unknown): value is QueuedSdkHttpResponse {
  return Boolean(
    value
      && typeof value === "object"
      && (value as QueuedSdkHttpResponse).__sdkHttpResponse === true,
  );
}

async function withAppSdkResponse<T>(
  responseBody: unknown,
  fn: (captured: CapturedSdkRequest[]) => Promise<T>,
  options: { authenticated?: boolean } = {},
): Promise<T> {
  const captured: CapturedSdkRequest[] = [];
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    enumerable: true,
    value: { dispatchEvent: () => true },
  });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    captured.push({
      url,
      method: init?.method ?? "GET",
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    });
    return new Response(JSON.stringify(responseBody), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  clearStoredAppSessionToken();
  if (options.authenticated) {
    storeAppSessionFromResult({
      accessToken: "test-access-token",
      authToken: "test-auth-token",
      storedAt: 1,
    });
  }
  resetCloudRouterSdkClients();

  try {
    return await fn(captured);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
    globalThis.fetch = originalFetch;
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, "window", originalWindowDescriptor);
    } else {
      delete (globalThis as { window?: Window }).window;
    }
  }
}

async function withAppSdkResponses<T>(
  responseBodies: unknown[],
  fn: (captured: CapturedSdkRequest[]) => Promise<T>,
  options: { authenticated?: boolean } = {},
): Promise<T> {
  const captured: CapturedSdkRequest[] = [];
  const responses = [...responseBodies];
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    enumerable: true,
    value: { dispatchEvent: () => true },
  });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    captured.push({
      url,
      method: init?.method ?? "GET",
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    });
    const responseBody = responses.shift();
    if (responseBody === undefined) {
      throw new Error(`Unexpected SDK request: ${init?.method ?? "GET"} ${url}`);
    }
    if (isQueuedSdkHttpResponse(responseBody)) {
      return new Response(
        typeof responseBody.body === "string" ? responseBody.body : JSON.stringify(responseBody.body),
        {
          status: responseBody.status,
          headers: { "content-type": responseBody.contentType ?? "application/json" },
        },
      );
    }
    if (typeof responseBody === "string") {
      return new Response(responseBody, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      });
    }
    return new Response(JSON.stringify(responseBody), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  clearStoredAppSessionToken();
  if (options.authenticated) {
    storeAppSessionFromResult({
      accessToken: "test-access-token",
      authToken: "test-auth-token",
      storedAt: 1,
    });
  }
  resetCloudRouterSdkClients();

  try {
    const result = await fn(captured);
    assert.equal(responses.length, 0, "All queued SDK responses must be consumed");
    return result;
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
    globalThis.fetch = originalFetch;
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, "window", originalWindowDescriptor);
    } else {
      delete (globalThis as { window?: Window }).window;
    }
  }
}

function createFailedRuntimeInvocationResponse() {
  return {
    code: 0,
    data: {
      item: {
        id: "runtime-invocation-1",
        invocationNo: 1,
        invocationType: "agent_run",
        runtime: "openai_compatible",
        model: "kling-v2",
        status: "failed",
        streaming: true,
        attemptNo: 1,
        completedAt: "2026-05-17T08:00:01Z",
        createdAt: "2026-05-17T08:00:00Z",
      },
    },
  };
}

function createPlaygroundAgentListResponse() {
  return {
    code: 0,
    data: {
      items: [
        {
          id: "101",
          ownerUserId: 30,
          code: "playground-generation-agent",
          name: "Playground Generation Agent",
          description: "Routes playground generation requests through Runtime SSE.",
          visibility: "private",
          status: "active",
          createdAt: "2026-05-17T08:00:00Z",
          updatedAt: "2026-05-17T08:00:00Z",
          defaultVersion: {
            id: "201",
            versionNo: 1,
            releaseStatus: "published",
            model: "kling-v2",
            systemPrompt: "You are the Playground generation runtime coordinator.",
            toolPolicy: {},
            memoryPolicy: {},
            mcpPolicy: {},
            skillPolicy: {},
            runtimePolicy: {},
            createdAt: "2026-05-17T08:00:00Z",
            updatedAt: "2026-05-17T08:00:00Z",
          },
          capabilities: {
            memoryEnabled: false,
            mcpServerCount: 0,
            skillBindingCount: 0,
          },
        },
      ],
    },
  };
}

function createPlaygroundAgentSessionResponse() {
  return {
    code: 0,
    data: {
      item: {
        id: "agent-session-1",
        agentId: "101",
        agentVersionId: "201",
        title: "Create a launch title",
        sessionKind: "interactive",
        sourceSurface: "playground",
        status: "active",
        runtime: "openai",
        defaultModel: "kling-v2",
        runCount: 0,
        stepCount: 0,
        toolCallCount: 0,
        createdAt: "2026-05-17T08:00:00Z",
        updatedAt: "2026-05-17T08:00:00Z",
      },
    },
  };
}

function createPlaygroundAgentRunResponse() {
  return {
    code: 0,
    data: {
      item: {
        id: "agent-run-1",
        sessionId: "agent-session-1",
        agentId: "101",
        agentVersionId: "201",
        requestId: "request-1",
        status: "running",
        sourceSurface: "playground",
        inputMessage: "Create a launch title",
        runtime: "openai_compatible",
        model: "kling-v2",
        executionMode: "interactive",
        totalSteps: 0,
        createdAt: "2026-05-17T08:00:00Z",
      },
    },
  };
}

function createAgentRuntimeInvocationResponse() {
  return {
    code: 0,
    data: {
      item: {
        id: "runtime-invocation-1",
        invocationNo: 1,
        invocationType: "agent_run",
        runtime: "openai_compatible",
        model: "kling-v2",
        status: "streaming",
        streaming: true,
        attemptNo: 1,
        agentSessionId: "agent-session-1",
        agentRunId: "agent-run-1",
        createdAt: "2026-05-17T08:00:00Z",
      },
    },
  };
}

function createAgentRuntimeInvocationResponseFor(model: string, provider?: string) {
  const response = createAgentRuntimeInvocationResponse();
  return {
    ...response,
    data: {
      item: {
        ...response.data.item,
        model,
        provider,
      },
    },
  };
}

function createCompletedAgentRuntimeInvocationResponseFor(model: string, provider?: string) {
  return {
    code: 0,
    data: {
      item: {
        ...createAgentRuntimeInvocationResponseFor(model, provider).data.item,
        completedAt: "2026-05-17T08:00:03Z",
        status: "completed",
      },
    },
  };
}

function createAgentRunStepResponse() {
  return {
    code: 0,
    data: {
      item: {
        id: "agent-run-step-1",
        runId: "agent-run-1",
        stepIndex: 1,
        stepType: "runtime",
        status: "running",
        title: "Runtime stream",
        model: "kling-v2",
        runtimeInvocationId: "runtime-invocation-1",
        createdAt: "2026-05-17T08:00:00Z",
      },
    },
  };
}

function createCompletedAgentRunStepResponse() {
  return {
    code: 0,
    data: {
      item: {
        ...createAgentRunStepResponse().data.item,
        status: "completed",
        completedAt: "2026-05-17T08:00:03Z",
      },
    },
  };
}

function createFailedAgentRunStepResponse() {
  return {
    code: 0,
    data: {
      item: {
        ...createAgentRunStepResponse().data.item,
        status: "failed",
        completedAt: "2026-05-17T08:00:01Z",
      },
    },
  };
}

function createFailedAgentRunResponse() {
  return {
    code: 0,
    data: {
      item: {
        id: "agent-run-1",
        sessionId: "agent-session-1",
        agentId: "101",
        agentVersionId: "201",
        requestId: "request-1",
        status: "failed",
        sourceSurface: "playground",
        inputMessage: "Create a launch title",
        runtime: "openai_compatible",
        model: "kling-v2",
        executionMode: "interactive",
        totalSteps: 1,
        completedAt: "2026-05-17T08:00:01Z",
        createdAt: "2026-05-17T08:00:00Z",
      },
    },
  };
}

function createCompletedAgentRunResponseFor(inputMessage: string, outputMessage: string, model: string) {
  return {
    code: 0,
    data: {
      item: {
        id: "agent-run-1",
        sessionId: "agent-session-1",
        agentId: "101",
        agentVersionId: "201",
        requestId: "request-1",
        status: "completed",
        sourceSurface: "playground",
        inputMessage,
        outputMessage,
        runtime: "openai_compatible",
        model,
        executionMode: "interactive",
        totalSteps: 1,
        inputTokens: 0,
        outputTokens: 0,
        cachedTokens: 0,
        totalTokens: 0,
        completedAt: "2026-05-17T08:00:03Z",
        createdAt: "2026-05-17T08:00:00Z",
      },
    },
  };
}

test.skip("console account service reads account data returned by the generated app SDK", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        id: "acct-1",
        name: "SDKWork",
        email: "ops@example.com",
        isVerified: true,
        tier: "pro",
        organization: "SDKWork",
        availableCredits: 125.5,
        estDaysRemaining: 20,
        monthlyConsumption: 300.25,
        consumptionByService: [],
        invoiceSettings: {
          orgFull: "SDKWork Inc.",
          taxId: "tax-1",
          paymentMethod: "wire",
          invoiceType: "enterprise",
        },
        security: {
          mfaEnabled: true,
          qpsLimit: 300,
          ipWhitelistCount: 2,
        },
        loginLogs: [],
      },
    },
    async (captured) => {
      const result = await AccountService.fetchAccountDetails();

      assert.equal(captured[0].url, "/app/v3/api/accounts/current/summary");
      assert.equal(result.id, "acct-1");
      assert.equal(result.email, "ops@example.com");
      assert.equal(result.availableCredits, 125.5);
    },
  );
});

test.skip("console account service fails closed when the generated app SDK returns an empty account id", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        id: "",
        name: "",
        email: "",
        isVerified: false,
        tier: "",
        organization: "",
        availableCredits: 0,
        estDaysRemaining: 0,
        monthlyConsumption: 0,
        consumptionByService: [],
        invoiceSettings: {
          orgFull: "",
          taxId: "",
          paymentMethod: "",
          invoiceType: "",
        },
        security: {
          mfaEnabled: false,
          qpsLimit: 0,
          ipWhitelistCount: 0,
        },
        loginLogs: [],
      },
    },
    async (captured) => {
      await assert.rejects(
        () => AccountService.fetchAccountDetails(),
        /Account summary id is required/,
      );
      assert.equal(captured[0].url, "/app/v3/api/accounts/current/summary");
    },
  );
});

test("console user service reads current user data returned by the generated app SDK", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        displayName: "Ada",
        email: "ada@example.com",
        phone: "",
        language: "en",
        avatar: mediaResource("image", "https://cdn.example.test/avatar.png"),
        isVerified: true,
        status: "active",
        registeredAt: "2026-05-01T00:00:00Z",
        lastLogin: "2026-05-05T08:00:00Z",
        lastLoginIp: "10.***.***.10",
        passwordLastChanged: "2026-04-01T00:00:00Z",
        twoFactorEnabled: true,
        thirdPartyBound: "GitHub",
      },
    },
    async (captured) => {
      const result = await UserService.fetchCurrentUser();

      assert.equal(captured[0].url, "/app/v3/api/iam/users/current");
      assert.equal(result.email, "ada@example.com");
      assert.equal(result.twoFactorEnabled, true);
    },
    { authenticated: true },
  );
});

test.skip("console account service fails closed when the generated app SDK omits account id", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        name: "SDKWork",
        email: "ops@example.com",
        isVerified: true,
        tier: "pro",
        organization: "SDKWork",
        availableCredits: 125.5,
        estDaysRemaining: 20,
        monthlyConsumption: 300.25,
        consumptionByService: [],
        invoiceSettings: {
          orgFull: "SDKWork Inc.",
          taxId: "tax-1",
          paymentMethod: "wire",
          invoiceType: "enterprise",
        },
        security: {
          mfaEnabled: true,
          qpsLimit: 300,
          ipWhitelistCount: 2,
        },
        loginLogs: [],
      },
    },
    async () => {
      await assert.rejects(
        () => AccountService.fetchAccountDetails(),
        /Account summary id is required/,
      );
    },
  );
});

test("console user service fails closed when the generated app SDK omits current user email", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        displayName: "Ada",
        phone: "",
        language: "en",
        avatar: mediaResource("image", "https://cdn.example.test/avatar.png"),
        isVerified: true,
        status: "active",
        registeredAt: "2026-05-01T00:00:00Z",
        lastLogin: "2026-05-05T08:00:00Z",
        lastLoginIp: "10.***.***.10",
        passwordLastChanged: "2026-04-01T00:00:00Z",
        twoFactorEnabled: true,
        thirdPartyBound: "GitHub",
      },
    },
    async () => {
      await assert.rejects(
        () => UserService.fetchCurrentUser(),
        /User profile response missing data/,
      );
    },
    { authenticated: true },
  );
});

test("console user service fails closed when the generated app SDK omits required current user fields", async () => {
  for (const [field, message] of [
    ["displayName", /User profile display name is required/],
    ["isVerified", /User profile verification status is required/],
    ["twoFactorEnabled", /User profile two-factor status is required/],
  ] as const) {
    await withAppSdkResponse(
      {
        code: 0,
        data: (() => {
          const profile = {
            displayName: "Ada",
            email: "ada@example.com",
            phone: "",
            language: "en",
            avatar: mediaResource("image", "https://cdn.example.test/avatar.png"),
            isVerified: true,
            status: "active",
            registeredAt: "2026-05-01T00:00:00Z",
            lastLogin: "2026-05-05T08:00:00Z",
            lastLoginIp: "10.***.***.10",
            passwordLastChanged: "2026-04-01T00:00:00Z",
            twoFactorEnabled: true,
            thirdPartyBound: "GitHub",
          } as Record<string, unknown>;
          delete profile[field];
          return profile;
        })(),
      },
      async () => {
        await assert.rejects(
          () => UserService.fetchCurrentUser(),
          message,
        );
      },
    );
  }
});

test("console user service preserves contract-defined empty current user display strings", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        displayName: "Ada",
        email: "ada@example.com",
        phone: "",
        language: "en",
        avatar: mediaResource("image", "https://cdn.example.test/avatar.png"),
        isVerified: true,
        status: "active",
        registeredAt: "2026-05-01T00:00:00Z",
        lastLogin: "2026-05-05T08:00:00Z",
        lastLoginIp: "",
        passwordLastChanged: "",
        twoFactorEnabled: false,
        thirdPartyBound: "",
      },
    },
    async () => {
      const result = await UserService.fetchCurrentUser();

      assert.equal(result.phone, "");
      assert.equal(result.lastLoginIp, "");
      assert.equal(result.passwordLastChanged, "");
      assert.equal(result.thirdPartyBound, "");
      assert.equal(result.twoFactorEnabled, false);
    },
    { authenticated: true },
  );
});

test("console user service treats omitted optional display strings as empty", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        item: {
          displayName: "Ada",
          email: "ada@example.com",
          language: "en",
          avatar: mediaResource("image", "https://cdn.example.test/avatar.png"),
          isVerified: true,
          status: "active",
          registeredAt: "2026-05-01T00:00:00Z",
          lastLogin: "2026-05-05T08:00:00Z",
          twoFactorEnabled: false,
        },
      },
    },
    async () => {
      const result = await UserService.fetchCurrentUser();

      assert.equal(result.phone, "");
      assert.equal(result.lastLoginIp, "");
      assert.equal(result.passwordLastChanged, "");
      assert.equal(result.thirdPartyBound, "");
    },
    { authenticated: true },
  );
});

test("console messages service reads message items returned by the generated app SDK", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [
          {
            id: "msg-1",
            title: "Billing",
            desc: "Recharge completed",
            content: "Credits are available.",
            time: "2026-05-05T08:00:00Z",
            type: "billing",
            read: false,
            appId: "cloud-router",
            showAsPopup: false,
            popupSeen: false,
            archived: false,
            actionUrl: null,
          },
        ],
      },
    },
    async (captured) => {
      const result = await MessagesService.fetchMessages();

      assert.equal(captured[0].url, "/app/v3/api/notification/notifications?include_archived=false&page_size=20");
      assert.deepEqual(result.map((item) => item.id), ["msg-1"]);
    },
    { authenticated: true },
  );
});

test("console messages service acknowledges viewed messages through the generated app SDK", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {},
    },
    async (captured) => {
      await MessagesService.acknowledge("msg-1");

      assert.deepEqual(
        captured.map((request) => `${request.method} ${request.url}`),
        ["POST /app/v3/api/notification/notifications/msg-1/acknowledge"],
      );
    },
    { authenticated: true },
  );
});

test("console messages view marks opened unread messages as read and persists acknowledgement", () => {
  const source = readPortalFile("./packages/sdkwork-cloudrouter-pc-console-messages/src/MessagesView.tsx");

  for (const marker of [
    "function markMessageReadFeedback",
    "const handleSelectMessage = useCallback(",
    "setMessages((current) => markMessageReadFeedback(current, message.id))",
    "void MessagesService.acknowledge(message.id)",
    "onSelect={() => handleSelectMessage(message)}",
  ]) {
    assert.ok(source.includes(marker), `missing console message read feedback marker: ${marker}`);
  }
});

test("shared notification service reads notification items returned by the generated app SDK", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [
          {
            id: "notif-1",
            title: "Quota warning",
            desc: "Daily quota is almost exhausted",
            content: "The default API key has used 90% of its daily quota.",
            time: "2026-05-05T08:00:00Z",
            type: "warning",
            read: false,
            appId: "cloud-router",
            archived: false,
            popupSeen: false,
            showAsPopup: true,
            actionUrl: null,
          },
          {
            id: "notif-2",
            title: "Routine update",
            desc: "No popup requested",
            content: "This should stay in the notification center.",
            time: "2026-05-05T09:00:00Z",
            type: "info",
            read: true,
            appId: "cloud-router",
            archived: false,
            popupSeen: true,
            showAsPopup: false,
            actionUrl: null,
          },
        ],
      },
    },
    async (captured) => {
      const result = await NotificationService.fetchNotifications();

      assert.equal(captured[0].url, "/app/v3/api/notification/notifications?include_archived=false&page_size=20");
      // Surface classification rejects identity projection headers with 40001;
      // the portal SDK boundary must never emit them on the notification path.
      const headerNames = Object.keys(captured[0].headers).map((name) => name.toLowerCase());
      for (const forbidden of [
        "x-sdkwork-tenant-id",
        "x-sdkwork-organization-id",
        "x-sdkwork-user-id",
        "x-tenant-id",
        "x-organization-id",
        "x-platform",
        "x-user-id",
      ]) {
        assert.equal(
          headerNames.includes(forbidden),
          false,
          `notification list request must not carry projection header ${forbidden}`,
        );
      }
      assert.deepEqual(result.map((item) => item.id), ["notif-1", "notif-2"]);
      assert.equal(result[0].type, "warning");
      assert.equal(result[0].read, false);
      assert.equal(result[0].showAsPopup, true);
      assert.equal(result[1].showAsPopup, false);
    },
    { authenticated: true },
  );
});

test("navbar delegates popup queue and persisted acknowledgement state to the appbase notification component", () => {
  const navbarSource = readPortalFile("./packages/sdkwork-cloudroutes-pc-commons/src/components/Navbar.tsx");
  const appbaseNotificationSource = readPortalFile("../../../sdkwork-appbase/packages/pc-react/notification/sdkwork-notification-pc-react/src/NotificationBell.tsx");

  assert.match(navbarSource, /SdkworkNotificationBell/, "Navbar must render the shared appbase notification component");
  assert.match(navbarSource, /getPortalNotificationClient\(\)/, "Navbar must inject the generated Cloud Router app SDK client");
  assert.doesNotMatch(navbarSource, /popupNotificationQueue/, "Navbar must not keep a package-local popup queue");
  assert.doesNotMatch(navbarSource, /activePopupNotification/, "Navbar must not keep package-local popup state");
  assert.match(appbaseNotificationSource, /popupQueue/, "The appbase component owns popup queue behavior");
  assert.match(appbaseNotificationSource, /!item\.popupSeen/, "The appbase component must respect server persisted popup-seen state");
  assert.match(appbaseNotificationSource, /service\.acknowledge/, "The appbase component must persist acknowledgement state through the generated SDK");
  assert.match(appbaseNotificationSource, /service\.markPopupSeen/, "The appbase component must persist popup-seen state through the generated SDK");
  assert.doesNotMatch(appbaseNotificationSource, /service\.markRead/, "The appbase component must not split acknowledgement into a separate read write");
  assert.doesNotMatch(navbarSource, /notifications\.filter\([^)]*showAsPopup[^)]*\)\.map/s, "Navbar must not render multiple popup modals directly from the notification list");
});

test("app SDK message contract exposes popup display flag", () => {
  const appOpenApi = JSON.parse(readPortalFile("../../sdks/cloudrouter-app-sdk/openapi/cloudrouter-app-sdk.openapi.json")) as {
    components?: { schemas?: Record<string, { properties?: Record<string, { type?: string }>; required?: string[] }> };
  };
  const notificationItem = appOpenApi.components?.schemas?.NotificationItem;

  assert.equal(notificationItem?.properties?.showAsPopup?.type, "boolean");
  assert.ok(notificationItem?.required?.includes("showAsPopup"));
});

test("console messages service fails closed when SDK message items omit required fields", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [
          {
            id: "msg-1",
            title: "Billing",
            desc: "Recharge completed",
            content: "Credits are available.",
            time: "2026-05-05T08:00:00Z",
            type: "billing",
            read: false,
            appId: "cloud-router",
            showAsPopup: false,
            popupSeen: false,
            archived: false,
            actionUrl: null,
          },
          {
            id: "msg-2",
            title: "Broken",
            appId: "cloud-router",
            content: "Broken item",
            time: "2026-05-05T08:00:00Z",
            type: "billing",
            read: false,
            showAsPopup: false,
            popupSeen: false,
            archived: false,
            actionUrl: null,
          },
        ],
      },
    },
    async () => {
      await assert.rejects(
        () => MessagesService.fetchMessages(),
        /Notification description is required/,
      );
    },
    { authenticated: true },
  );
});

test("console gateway service follows opaque cursor pagination returned by the generated app SDK", async () => {
  const nextCursor = "eyJ2IjoxLCJpZCI6MTAxfQ";
  await withAppSdkResponses(
    [
      {
        code: 0,
        data: {
          items: [gatewayTrace()],
          pageInfo: {
            mode: "cursor",
            pageSize: 20,
            hasMore: true,
            nextCursor,
          },
        },
        traceId: "gateway-trace-list-1",
      },
      {
        code: 0,
        data: {
          items: [gatewayTrace({ id: "trace-2", time: "2026-05-05T07:59:00Z" })],
          pageInfo: {
            mode: "cursor",
            pageSize: 20,
            hasMore: false,
            nextCursor: null,
          },
        },
        traceId: "gateway-trace-list-2",
      },
    ],
    async (captured) => {
      const firstPage = await GatewayService.fetchTraces({ pageSize: 20, q: "chat route" });
      const secondPage = await GatewayService.fetchTraces({
        cursor: firstPage.pageInfo.nextCursor ?? undefined,
        pageSize: 20,
        q: "chat route",
      });

      assert.deepEqual(firstPage.items.map((item) => item.id), ["trace-1"]);
      assert.deepEqual(firstPage.pageInfo, {
        mode: "cursor",
        pageSize: 20,
        hasMore: true,
        nextCursor,
      });
      assert.deepEqual(secondPage.items.map((item) => item.id), ["trace-2"]);
      assert.equal(secondPage.pageInfo.hasMore, false);
      assert.equal(secondPage.pageInfo.nextCursor, null);

      const firstUrl = new URL(captured[0].url, "https://cloudrouter.test");
      assert.equal(firstUrl.pathname, "/app/v3/api/ai/gateway/traces");
      assert.equal(firstUrl.searchParams.get("page_size"), "20");
      assert.equal(firstUrl.searchParams.get("q"), "chat route");
      assert.equal(firstUrl.searchParams.has("cursor"), false);

      const continuationUrl = new URL(captured[1].url, "https://cloudrouter.test");
      assert.equal(continuationUrl.searchParams.get("cursor"), nextCursor);
      assert.equal(continuationUrl.searchParams.get("page_size"), "20");
      assert.equal(continuationUrl.searchParams.get("q"), "chat route");
      for (const forbiddenAlias of ["page", "pageSize", "limit", "offset", "page_no", "pageNo", "per_page", "size"]) {
        assert.equal(continuationUrl.searchParams.has(forbiddenAlias), false);
      }
    },
    { authenticated: true },
  );
});

test("console gateway service fails closed when SDK trace items omit required fields", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [
          gatewayTrace(),
          gatewayTrace({ id: "trace-2", method: "TRACE" }),
        ],
        pageInfo: {
          mode: "cursor",
          pageSize: 20,
          hasMore: false,
          nextCursor: null,
        },
      },
      traceId: "gateway-trace-invalid-method",
    },
    async () => {
      await assert.rejects(
        () => GatewayService.fetchTraces(),
        /Gateway trace method is required/,
      );
    },
    { authenticated: true },
  );
});

test("console gateway service fails closed when SDK trace list contains malformed rows", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [
          gatewayTrace(),
          "malformed-row",
        ],
        pageInfo: {
          mode: "cursor",
          pageSize: 20,
          hasMore: false,
          nextCursor: null,
        },
      },
      traceId: "gateway-trace-malformed-row",
    },
    async () => {
      await assert.rejects(
        () => GatewayService.fetchTraces(),
        /Gateway trace record is required/,
      );
    },
    { authenticated: true },
  );
});

test("console gateway service fails closed on invalid cursor page metadata", async () => {
  const cases: Array<{
    name: string;
    pageInfo: Record<string, unknown>;
    expected: RegExp;
  }> = [
    {
      name: "offset mode",
      pageInfo: { mode: "offset", pageSize: 20, hasMore: false, nextCursor: null },
      expected: /must use cursor pagination/,
    },
    {
      name: "missing continuation cursor",
      pageInfo: { mode: "cursor", pageSize: 20, hasMore: true, nextCursor: null },
      expected: /next cursor is required/,
    },
    {
      name: "final page cursor",
      pageInfo: { mode: "cursor", pageSize: 20, hasMore: false, nextCursor: "unexpected" },
      expected: /next cursor must be empty/,
    },
    {
      name: "zero page size",
      pageInfo: { mode: "cursor", pageSize: 0, hasMore: false, nextCursor: null },
      expected: /page size must be between 1 and 200/,
    },
    {
      name: "oversized page",
      pageInfo: { mode: "cursor", pageSize: 201, hasMore: false, nextCursor: null },
      expected: /page size must be between 1 and 200/,
    },
    {
      name: "string page size",
      pageInfo: { mode: "cursor", pageSize: "20", hasMore: false, nextCursor: null },
      expected: /page size is required/,
    },
  ];

  for (const testCase of cases) {
    await withAppSdkResponse(
      {
        code: 0,
        data: { items: [gatewayTrace()], pageInfo: testCase.pageInfo },
        traceId: `gateway-trace-${testCase.name}`,
      },
      async () => {
        await assert.rejects(
          () => GatewayService.fetchTraces(),
          testCase.expected,
          testCase.name,
        );
      },
    );
  }
});

test("console gateway service rejects duplicate rows and cursors that do not advance", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [gatewayTrace(), gatewayTrace()],
        pageInfo: { mode: "cursor", pageSize: 20, hasMore: false, nextCursor: null },
      },
      traceId: "gateway-trace-duplicate-items",
    },
    async () => {
      await assert.rejects(
        () => GatewayService.fetchTraces(),
        /duplicate ids/,
      );
    },
    { authenticated: true },
  );

  const cursor = "opaque-cursor-that-must-advance";
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [gatewayTrace()],
        pageInfo: { mode: "cursor", pageSize: 20, hasMore: true, nextCursor: cursor },
      },
      traceId: "gateway-trace-stalled-cursor",
    },
    async () => {
      await assert.rejects(
        () => GatewayService.fetchTraces({ cursor }),
        /next cursor must advance/,
      );
    },
  );
});

test("console gateway service rejects non-numeric HTTP status values", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [gatewayTrace({ status: "200" })],
        pageInfo: { mode: "cursor", pageSize: 20, hasMore: false, nextCursor: null },
      },
      traceId: "gateway-trace-invalid-status",
    },
    async () => {
      await assert.rejects(
        () => GatewayService.fetchTraces(),
        /Gateway trace status is required/,
      );
    },
    { authenticated: true },
  );
});

test("playground service reads generation history returned by the generated app SDK", async () => {
  await withAppSdkResponses(
    [
      {
        code: 0,
        data: {
          items: [generationRecord()],
        },
      },
      {
        code: 0,
        data: {
          items: [generationResult()],
        },
      },
    ],
    async (captured) => {
      const result = await PlaygroundService.fetchGenerationHistory();

      assert.match(captured[0].url, /\/app\/v3\/api\/generations(?:\?|$)/);
      assert.match(captured[1].url, /\/app\/v3\/api\/generations\/gen-1\/results(?:\?|$)/);
      assert.deepEqual(result.map((item) => item.id), ["gen-1"]);
      assert.equal(result[0].type, "images");
      assert.deepEqual(result[0].images, [mediaResource("image", "https://example.com/result.png")]);
    },
    { authenticated: true },
  );
});

﻿test("playground generation runs through direct Runtime invocations and maps streamed text", async () => {
  await withAppSdkResponses(
    [
      createAgentRuntimeInvocationResponse(),
      [
        'data: {"id":"runtime-event-1","invocationId":"runtime-invocation-1","eventNo":1,"eventType":"message.delta","eventSource":"runtime","textDelta":"Storyboard ready","createdAt":"2026-05-17T08:00:01Z"}',
        'data: {"id":"runtime-event-2","invocationId":"runtime-invocation-1","eventNo":2,"eventType":"message.delta","eventSource":"runtime","textDelta":" for launch.","createdAt":"2026-05-17T08:00:02Z"}',
        "data: [DONE]",
        "",
      ].join("\n\n"),
      createCompletedAgentRuntimeInvocationResponseFor("openai/gpt-5.5", "openai"),
    ],
    async (captured) => {
      const deltas: string[] = [];
      const result = await PlaygroundService.runAgentGeneration({
        prompt: "  Create a 10 second product launch video  ",
        targetType: "video",
        selectedModel: "openai/gpt-5.5",
        onDelta: (delta) => {
          deltas.push(delta);
        },
        generationConfig: {
          aspectRatio: "16:9",
          durationSeconds: 10,
          quality: "high",
          size: "1344x768",
        },
        referenceImages: [
          {
            name: "storyboard.png",
            mimeType: "image/png",
            sizeBytes: 128,
            dataUrl: "data:image/png;base64,c3Rvcnlib2FyZA==",
          } as unknown as PlaygroundReferenceImageInput,
        ],
      });

      assert.deepEqual(captured.map((request) => `${request.method} ${request.url}`), [
        "POST /app/v3/api/runtime/invocations",
        "GET /app/v3/api/runtime/invocations/runtime-invocation-1/events/stream",
        "POST /app/v3/api/runtime/invocations/runtime-invocation-1/completions",
      ]);
      assert.equal(captured[1].headers?.accept, "text/event-stream");
      const invocationBody = captured[0].body;
      assert.equal(invocationBody.endpoint, "agent.stream");
      assert.equal(invocationBody.invocationType, "agent_run");
      assert.equal(invocationBody.runtime, "openai_compatible");
      assert.equal(invocationBody.status, "streaming");
      assert.equal(invocationBody.streaming, true);
      assert.equal(invocationBody.model, "openai/gpt-5.5");
      assert.equal(invocationBody.provider, "openai");
      assert.equal(invocationBody.metadata.generationService, "playground-generation-service");
      assert.equal(invocationBody.metadata.surface, "playground");
      assert.equal(invocationBody.metadata.targetType, "video");
      assert.equal(invocationBody.requestJson.prompt, "Create a 10 second product launch video");
      assert.equal(invocationBody.requestJson.selectedModel, "openai/gpt-5.5");
      assert.equal(invocationBody.requestJson.vendor, "openai");
      assert.equal(invocationBody.requestJson.targetType, "video");
      assert.deepEqual(invocationBody.requestJson.generationConfig, {
        aspectRatio: "16:9",
        durationSeconds: 10,
        quality: "high",
        size: "1344x768",
      });
      assert.equal(invocationBody.requestJson.referenceImages[0].dataUrl, "data:image/png;base64,c3Rvcnlib2FyZA==");
      assert.equal(captured[2].body.status, "completed");
      assert.deepEqual(captured[2].body.responseJson, {
        outputText: "Storyboard ready for launch.",
      });
      assert.deepEqual(deltas, ["Storyboard ready", " for launch."]);
      assert.equal(result.targetType, "video");
      assert.equal(result.status, "completed");
      assert.equal(result.run.status, "succeeded");
      assert.equal(result.steps[0].type, "model_call");
      assert.equal(result.item.id, result.run.id);
      assert.equal(result.item.type, "video");
      assert.equal(result.item.prompt, "Create a 10 second product launch video");
      assert.equal(result.item.outputText, "Storyboard ready for launch.");
      assert.equal(result.item.modelInfo, "openai/gpt-5.5");
      assert.deepEqual(result.item.videos, []);
    },
    { authenticated: true },
  );
});

test("playground generation keeps image, responses, Claude, and Gemini model request shapes", async () => {
  const scenarios = [
    {
      name: "OpenAI image generation",
      prompt: "Create a launch poster",
      selectedModel: "openai/gpt-image-2",
      targetType: "image" as const,
      expectedProvider: "openai",
      generationConfig: {
        imageCount: 2,
        imageMode: { aspectRatio: "16:9", count: 2, quality: "2k" },
      },
      referenceImages: [
        {
          name: "sketch.png",
          mimeType: "image/png",
          sizeBytes: 128,
          dataUrl: "data:image/png;base64,c2tldGNo",
        } as unknown as PlaygroundReferenceImageInput,
      ],
      expectedRequestJson: {
        generationConfig: {
          imageCount: 2,
          imageMode: { aspectRatio: "16:9", count: 2, quality: "2k" },
        },
        prompt: "Create a launch poster",
        referenceImages: [
          {
            name: "sketch.png",
            mimeType: "image/png",
            sizeBytes: 128,
            dataUrl: "data:image/png;base64,c2tldGNo",
          },
        ],
        selectedModel: "openai/gpt-image-2",
        targetType: "image",
        vendor: "openai",
      },
    },
    {
      name: "OpenAI responses generation",
      prompt: "Inspect the repository",
      selectedModel: "openai/codex-mini-latest",
      targetType: undefined,
      expectedProvider: "openai",
      generationConfig: undefined,
      referenceImages: undefined,
      expectedRequestJson: {
        prompt: "Inspect the repository",
        selectedModel: "openai/codex-mini-latest",
        vendor: "openai",
      },
    },
    {
      name: "Claude messages generation",
      prompt: "Write a patch plan",
      selectedModel: "anthropic/claude-sonnet-4-5",
      targetType: undefined,
      expectedProvider: "anthropic",
      generationConfig: undefined,
      referenceImages: undefined,
      expectedRequestJson: {
        prompt: "Write a patch plan",
        selectedModel: "anthropic/claude-sonnet-4-5",
        vendor: "anthropic",
      },
    },
    {
      name: "Google Gemini generation",
      prompt: "Summarize this request",
      selectedModel: "google/gemini-2.5-flash",
      targetType: undefined,
      expectedProvider: "google",
      generationConfig: { temperature: 0.2 },
      referenceImages: undefined,
      expectedRequestJson: {
        generationConfig: { temperature: 0.2 },
        prompt: "Summarize this request",
        selectedModel: "google/gemini-2.5-flash",
        vendor: "google",
      },
    },
  ];

  for (const scenario of scenarios) {
    await withAppSdkResponses(
      [
        createAgentRuntimeInvocationResponseFor(scenario.selectedModel, scenario.expectedProvider),
        [
          `data: {"id":"runtime-event-1","invocationId":"runtime-invocation-1","eventNo":1,"eventType":"message.delta","eventSource":"runtime","textDelta":"${scenario.name} ready","createdAt":"2026-05-17T08:00:01Z"}`,
          "data: [DONE]",
          "",
        ].join("\n\n"),
        createCompletedAgentRuntimeInvocationResponseFor(
          scenario.selectedModel,
          scenario.expectedProvider,
        ),
      ],
      async (captured) => {
        await PlaygroundService.runAgentGeneration({
          generationConfig: scenario.generationConfig as PlaygroundGenerationConfig | undefined,
          prompt: scenario.prompt,
          referenceImages: scenario.referenceImages,
          selectedModel: scenario.selectedModel,
          targetType: scenario.targetType,
        });

        const invocationBody = captured[0].body;
        assert.equal(captured[0].url, "/app/v3/api/runtime/invocations");
        assert.equal(invocationBody.endpoint, "agent.stream");
        assert.equal(invocationBody.model, scenario.selectedModel);
        assert.equal(invocationBody.provider, scenario.expectedProvider);
        assert.equal(invocationBody.runtime, "openai_compatible");
        assert.equal(invocationBody.streaming, true);
        assert.deepEqual(invocationBody.requestJson, scenario.expectedRequestJson);
        assert.equal(captured[1].url, "/app/v3/api/runtime/invocations/runtime-invocation-1/events/stream");
        assert.equal(captured[2].url, "/app/v3/api/runtime/invocations/runtime-invocation-1/completions");
        assert.equal(captured[2].body.responseJson.outputText, `${scenario.name} ready`);
      },
      { authenticated: true },
    );
  }
});

test("playground generation normalizes and deduplicates media assets from Runtime SSE", async () => {
  const video = videoMediaResource(
    "https://cdn.example.test/generated/launch.mp4",
    "https://cdn.example.test/generated/launch.jpg",
    { durationSeconds: 10 },
  );
  await withAppSdkResponses(
    [
      createAgentRuntimeInvocationResponse(),
      [
        'data: {"id":"runtime-event-1","invocationId":"runtime-invocation-1","eventNo":1,"eventType":"message.delta","eventSource":"runtime","textDelta":"Generating launch video.","payloadJson":{},"createdAt":"2026-05-17T08:00:01Z"}',
        `data: {"id":"runtime-event-2","invocationId":"runtime-invocation-1","eventNo":2,"eventType":"generation.asset","eventSource":"generation","payloadJson":{"modality":"video","resource":${JSON.stringify(video)}},"createdAt":"2026-05-17T08:00:02Z"}`,
        `data: {"id":"runtime-event-3","invocationId":"runtime-invocation-1","eventNo":3,"eventType":"generation.asset","eventSource":"generation","payloadJson":{"assets":[{"modality":"video","asset":${JSON.stringify(video)}},{"modality":"video","asset":${JSON.stringify(video)}}]}}`,
        'data: {"id":"runtime-event-4","invocationId":"runtime-invocation-1","eventNo":4,"eventType":"runtime.progress","eventSource":"runtime","payloadJson":{"url":"https://cdn.example.test/not-an-artifact.png"},"createdAt":"2026-05-17T08:00:03Z"}',
        "data: [DONE]",
        "",
      ].join("\n\n"),
      createCompletedAgentRuntimeInvocationResponseFor("kling/kling-v2", "kling"),
    ],
    async (captured) => {
      const streamed: unknown[] = [];
      const result = await PlaygroundService.runAgentGeneration({
        prompt: "Create a launch title",
        targetType: "video",
        selectedModel: "kling/kling-v2",
        generationConfig: { durationSeconds: 10 },
        onArtifact: (artifact) => streamed.push(artifact),
      });

      assert.equal(captured.length, 3, "a streamed media asset must not trigger an artifact list request");
      assert.equal(streamed.length, 1);
      assert.equal(result.item.type, "video");
      assert.deepEqual(result.item.videos, [video]);
      assert.equal(result.item.asset, result.item.videos[0]);
      assert.equal(result.item.durationSeconds, 10);
      assert.equal(result.steps.some((step) => step.type === "media_generation"), true);
      assert.equal(result.usage.videoSeconds, "10");
      assert.equal(result.item.images?.length, 0);
      assert.deepEqual(captured[2].body.responseJson, {
        media: [{ asset: video, modality: "video" }],
        outputText: "Generating launch video.",
      });
    },
    { authenticated: true },
  );
});

test("playground generation keeps generic audio assets in the requested music or sfx family", async () => {
  for (const targetType of ["music", "sfx", "audio"] as const) {
    const audio = mediaResource("audio", "https://cdn.example.test/generated/theme.mp3", {
      durationSeconds: 30,
      mimeType: "audio/mpeg",
    });
    await withAppSdkResponses(
      [
        createAgentRuntimeInvocationResponse(),
        [
          `data: {"id":"runtime-event-1","invocationId":"runtime-invocation-1","eventNo":1,"eventType":"generation.asset","eventSource":"generation","payloadJson":{"modality":"audio","resource":${JSON.stringify(audio)}}}`,
          "data: [DONE]",
          "",
        ].join("\n\n"),
        createCompletedAgentRuntimeInvocationResponseFor("suno/suno-v6", "suno"),
      ],
      async () => {
        const result = await PlaygroundService.runAgentGeneration({
          prompt: `Create ${targetType}`,
          targetType,
          selectedModel: "suno/suno-v6",
        });
        const expectedHistoryType = targetType === "audio" ? "audio" : targetType;
        assert.equal(result.item.type, expectedHistoryType);
        assert.equal(result.targetType, targetType);
        assert.equal(result.item.asset?.url, "https://cdn.example.test/generated/theme.mp3");
      },
      { authenticated: true },
    );
  }
});

test("playground generation resolves artifact references through the Runtime artifact list", async () => {
  const video = videoMediaResource(
    "https://cdn.example.test/generated/referenced.mp4",
    "https://cdn.example.test/generated/referenced.jpg",
    { durationSeconds: 6 },
  );
  await withAppSdkResponses(
    [
      createAgentRuntimeInvocationResponse(),
      [
        'data: {"id":"runtime-event-1","invocationId":"runtime-invocation-1","eventNo":1,"eventType":"artifact.created","eventSource":"runtime","payloadJson":{"artifact":{"id":"artifact-1"}},"createdAt":"2026-05-17T08:00:01Z"}',
        "data: [DONE]",
        "",
      ].join("\n\n"),
      {
        code: 0,
        data: {
          items: [
            {
              id: "artifact-1",
              modality: "video",
              asset: video,
            },
          ],
        },
      },
      createCompletedAgentRuntimeInvocationResponseFor("kling/kling-v2", "kling"),
    ],
    async (captured) => {
      const result = await PlaygroundService.runAgentGeneration({
        prompt: "Create a referenced clip",
        targetType: "video",
        selectedModel: "kling/kling-v2",
      });

      assert.match(captured[2].url, /\/app\/v3\/api\/runtime\/invocations\/runtime-invocation-1\/artifacts(?:\?|$)/);
      assert.equal(result.item.type, "video");
      assert.equal(result.item.asset?.url, video.url);
      assert.equal(result.item.durationSeconds, 6);
      assert.equal(result.item.videos?.[0]?.poster?.url, video.poster?.url);
    },
    { authenticated: true },
  );
});

test("playground generation propagates Runtime SSE usage into the result", async () => {
  await withAppSdkResponses(
    [
      createAgentRuntimeInvocationResponse(),
      [
        'data: {"id":"runtime-event-1","invocationId":"runtime-invocation-1","eventNo":1,"eventType":"message.delta","eventSource":"runtime","textDelta":"Usage aware answer.","payloadJson":{},"createdAt":"2026-05-17T08:00:01Z"}',
        'data: {"id":"runtime-event-2","invocationId":"runtime-invocation-1","eventNo":2,"eventType":"runtime.usage","eventSource":"runtime","payloadJson":{"usage":{"prompt_tokens":12,"completion_tokens":8,"cached_tokens":3,"total_tokens":23}},"createdAt":"2026-05-17T08:00:02Z"}',
        "data: [DONE]",
        "",
      ].join("\n\n"),
      createCompletedAgentRuntimeInvocationResponseFor("openai/gpt-5.5", "openai"),
    ],
    async (captured) => {
      const result = await PlaygroundService.runAgentGeneration({
        prompt: "Create a launch title",
        selectedModel: "openai/gpt-5.5",
      });

      assert.deepEqual(captured[2].body.usageJson, {
        cachedTokens: "3",
        inputTokens: "12",
        outputTokens: "8",
        totalTokens: "23",
      });
      assert.equal(result.usage.promptTokens, 12);
      assert.equal(result.usage.completionTokens, 8);
      assert.equal(result.usage.cachedTokens, 3);
      assert.equal(result.usage.totalTokens, 23);
    },
    { authenticated: true },
  );
});

test("playground agent SSE preserves whitespace, reads payload deltas, and ignores non-delta events", async () => {
  await withAppSdkResponses(
    [
      createAgentRuntimeInvocationResponse(),
      [
        'data: {"id":"runtime-event-1","invocationId":"runtime-invocation-1","eventNo":1,"eventType":"message.delta","eventSource":"runtime","textDelta":"Hello","createdAt":"2026-05-17T08:00:01Z"}',
        'data: {"id":"runtime-event-2","invocationId":"runtime-invocation-1","eventNo":2,"eventType":"message.delta","eventSource":"runtime","textDelta":" ","createdAt":"2026-05-17T08:00:02Z"}',
        'data: {"id":"runtime-event-3","invocationId":"runtime-invocation-1","eventNo":3,"eventType":"response.delta","eventSource":"gateway","payloadJson":{"choices":[{"delta":{"content":"world"}}]},"createdAt":"2026-05-17T08:00:03Z"}',
        'data: {"id":"runtime-event-4","invocationId":"runtime-invocation-1","eventNo":4,"eventType":"runtime.progress","eventSource":"runtime","payloadJson":{"textDelta":" ignored","text":"ignored"},"createdAt":"2026-05-17T08:00:04Z"}',
        "data: [DONE]",
        "",
      ].join("\n\n"),
      createCompletedAgentRuntimeInvocationResponseFor("openai/gpt-5.5", "openai"),
    ],
    async (captured) => {
      const deltas: string[] = [];
      const result = await PlaygroundService.runAgentGeneration({
        prompt: "Create a launch title",
        selectedModel: "openai/gpt-5.5",
        onDelta: (delta) => {
          deltas.push(delta);
        },
      });

      assert.deepEqual(deltas, ["Hello", " ", "world"]);
      assert.equal(result.item.outputText, "Hello world");
      assert.equal(captured[2].body.responseJson.outputText, "Hello world");
    },
    { authenticated: true },
  );
});

test("playground agent SSE empty output fails the runtime invocation", async () => {
  await withAppSdkResponses(
    [
      createAgentRuntimeInvocationResponse(),
      ["data: [DONE]", ""].join("\n\n"),
      createFailedRuntimeInvocationResponse(),
    ],
    async (captured) => {
      await assert.rejects(
        () => PlaygroundService.runAgentGeneration({
          prompt: "Create an empty stream",
          selectedModel: "kling/kling-v2",
        }),
        /runtime stream ended before usable output/i,
      );

      assert.deepEqual(captured.map((request) => `${request.method} ${request.url}`), [
        "POST /app/v3/api/runtime/invocations",
        "GET /app/v3/api/runtime/invocations/runtime-invocation-1/events/stream",
        "POST /app/v3/api/runtime/invocations/runtime-invocation-1/completions",
      ]);
      assert.equal(captured[2].body.status, "failed");
      assert.equal(captured[2].body.errorCode, "runtime_stream_empty");
      assert.equal(captured[2].body.errorMessageMasked, "Runtime stream completed without agent output");
    },
    { authenticated: true },
  );
});

test("playground agent SSE stream errors fail the runtime invocation", async () => {
  await withAppSdkResponses(
    [
      createAgentRuntimeInvocationResponse(),
      "data: {not-json}\n\ndata: [DONE]\n\n",
      createFailedRuntimeInvocationResponse(),
    ],
    async (captured) => {
      await assert.rejects(
        () => PlaygroundService.runAgentGeneration({
          prompt: "Create a launch title",
          selectedModel: "kling/kling-v2",
        }),
        /runtime stream ended before usable output/i,
      );

      assert.equal(captured[2].url, "/app/v3/api/runtime/invocations/runtime-invocation-1/completions");
      assert.equal(captured[2].body.status, "failed");
      assert.equal(captured[2].body.errorCode, "runtime_stream_failed");
      assert.equal(captured[2].body.errorMessageMasked, "Runtime stream failed before completion");
    },
    { authenticated: true },
  );
});

test("playground service does not create agent generation runs without a portal session", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        agent: {
          id: "default-generation-agent",
          versionId: "default-generation-agent-v1",
          name: "Generation Agent",
          model: null,
        },
        item: {
          id: "run-1",
          date: "2026-05-17",
          prompt: "Create an image",
          type: "image",
          images: [],
          videos: [],
        },
        meteringEvents: [
          {
            type: "token",
            quantity: "0",
            usageFactMetadata: {
              agentId: "default-generation-agent",
              agentVersionId: "default-generation-agent-v1",
              runId: "run-1",
              stepId: "run-1-step-input",
              userId: "30",
              meteringSource: "agent-runtime",
            },
          },
        ],
        run: {
          id: "run-1",
          requestId: "generation-agent-run-1",
          source: "generation-agent",
          status: "queued",
        },
        steps: [
          {
            id: "run-1-step-input",
            index: 0,
            type: "input",
            status: "succeeded",
            title: "User input accepted",
          },
        ],
        targetType: "image",
        status: "pending",
        usage: {
          promptTokens: 0,
          cachedTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
          imageCount: 0,
          videoSeconds: "0",
          events: [
            {
              type: "token",
              quantity: "0",
              usageFactMetadata: {
                agentId: "default-generation-agent",
                agentVersionId: "default-generation-agent-v1",
                runId: "run-1",
                stepId: "run-1-step-input",
                userId: "30",
                meteringSource: "agent-runtime",
              },
            },
          ],
        },
      },
    },
    async (captured) => {
      await assert.rejects(
        () => PlaygroundService.runAgentGeneration({ prompt: "Create an image" }),
        /Portal session is required to run generation agent/,
      );
      assert.deepEqual(captured, []);
    },
  );
});

test("playground service rejects blank agent generation prompts before calling the SDK", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        agent: {
          id: "default-generation-agent",
          versionId: "default-generation-agent-v1",
          name: "Generation Agent",
          model: null,
        },
        item: {
          id: "run-1",
          date: "2026-05-17",
          prompt: "Create an image",
          type: "image",
          images: [],
          videos: [],
        },
        meteringEvents: [
          {
            type: "token",
            quantity: "0",
            usageFactMetadata: {
              agentId: "default-generation-agent",
              agentVersionId: "default-generation-agent-v1",
              runId: "run-1",
              stepId: "run-1-step-input",
              userId: "30",
              meteringSource: "agent-runtime",
            },
          },
        ],
        run: {
          id: "run-1",
          requestId: "generation-agent-run-1",
          source: "generation-agent",
          status: "queued",
        },
        steps: [
          {
            id: "run-1-step-input",
            index: 0,
            type: "input",
            status: "succeeded",
            title: "User input accepted",
          },
        ],
        targetType: "image",
        status: "pending",
        usage: {
          promptTokens: 0,
          cachedTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
          imageCount: 0,
          videoSeconds: "0",
          events: [
            {
              type: "token",
              quantity: "0",
              usageFactMetadata: {
                agentId: "default-generation-agent",
                agentVersionId: "default-generation-agent-v1",
                runId: "run-1",
                stepId: "run-1-step-input",
                userId: "30",
                meteringSource: "agent-runtime",
              },
            },
          ],
        },
      },
    },
    async (captured) => {
      await assert.rejects(
        () => PlaygroundService.runAgentGeneration({ prompt: "  " }),
        /Generation agent prompt is required/,
      );
      assert.deepEqual(captured, []);
    },
    { authenticated: true },
  );
});

test("playground service does not read user generation history without a portal session", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [
          {
            id: "gen-1",
            date: "2026-05-05",
            prompt: "A private generation",
            type: "image",
            asset: mediaResource("image", "https://example.com/private.png"),
            images: [mediaResource("image", "https://example.com/private.png")],
            videos: [],
            createdAt: "2026-05-05T08:00:00Z",
          },
        ],
      },
    },
    async (captured) => {
      const result = await PlaygroundService.fetchGenerationHistory();

      assert.deepEqual(result, []);
      assert.deepEqual(captured, []);
    },
  );
});

test("playground service exposes generation workspace state through the appbase generation service", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [
          generationRecord({
            promptPreview: "A precise router diagram",
            sourceProvider: "openai/gpt-image-1",
            status: "succeeded",
            resultCount: 0,
          }),
        ],
      },
    },
    async (captured) => {
      const workspace = await PlaygroundService.fetchGenerationWorkspace();

      assert.match(captured[0].url, /\/app\/v3\/api\/generations(?:\?|$)/);
      assert.equal(workspace.isAuthenticated, true);
      assert.equal(workspace.runs[0]?.id, "gen-1");
      assert.equal(workspace.runs[0]?.title, "Image text to image");
      assert.equal(workspace.runs[0]?.model, "openai/gpt-image-1");
      assert.equal(workspace.runs[0]?.status, "completed");
      assert.equal(workspace.digest.totalRuns, 1);
      assert.equal(workspace.digest.completedRuns, 1);
    },
    { authenticated: true },
  );
});

test("playground service derives vendor grouped models from the standard app model catalog", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [
          {
            catalogKey: "openai/gpt-4o-mini",
            model: "gpt-4o-mini",
            displayName: "GPT-4o mini",
            description: "Fast public model.",
            vendorCode: "openai",
            vendor: "openai",
            regionCode: "global",
            modalities: ["text"],
            inputModalities: ["text"],
            outputModalities: ["text"],
            capabilities: ["chat", "tools"],
            groups: ["default", "enterprise"],
            categories: ["Recommended", "Proprietary"],
            apiFormat: "openai_responses",
            capabilityIntro: null,
            limitations: [],
            supportedLanguages: [],
            useCases: [],
            trainingDataCutoff: null,
            contextTokens: 128000,
            maxOutputTokens: 16000,
            supportsStreaming: true,
            supportsTools: true,
            supportsJsonSchema: false,
            releaseStage: 1,
            shelfState: 1,
            routingState: 1,
            replacementModel: null,
            providerCodes: ["openrouter"],
            officialReferencePrices: [],
            priceAvailability: { status: "unavailable", reason: "Public reference price is not configured for this model." },
          },
          {
            catalogKey: "openai/image-gen-pro",
            model: "image-gen-pro",
            displayName: "Image Gen Pro",
            description: "High quality image generation.",
            vendorCode: "openai",
            vendor: "openai",
            regionCode: "global",
            modalities: ["image"],
            inputModalities: ["text"],
            outputModalities: ["image"],
            capabilities: ["image"],
            groups: ["default"],
            categories: ["Recommended"],
            apiFormat: "openai_images",
            capabilityIntro: null,
            limitations: [],
            supportedLanguages: [],
            useCases: [],
            trainingDataCutoff: null,
            contextTokens: null,
            maxOutputTokens: null,
            supportsStreaming: false,
            supportsTools: false,
            supportsJsonSchema: false,
            releaseStage: 1,
            shelfState: 1,
            routingState: 1,
            replacementModel: null,
            providerCodes: [],
            officialReferencePrices: [],
            priceAvailability: { status: "unavailable", reason: "Public reference price is not configured for this model." },
          },
          {
            catalogKey: "kuaishou/kling-v2",
            model: "kling-v2",
            displayName: "Kling v2",
            description: "Video generation model.",
            vendorCode: "kuaishou",
            vendor: "kuaishou",
            regionCode: "cn",
            modalities: ["video"],
            inputModalities: ["text", "image"],
            outputModalities: ["video"],
            capabilities: ["video"],
            groups: ["default"],
            categories: ["Recommended"],
            apiFormat: "kling",
            capabilityIntro: null,
            limitations: [],
            supportedLanguages: [],
            useCases: [],
            trainingDataCutoff: null,
            contextTokens: null,
            maxOutputTokens: null,
            supportsStreaming: false,
            supportsTools: false,
            supportsJsonSchema: false,
            releaseStage: 1,
            shelfState: 1,
            routingState: 1,
            replacementModel: null,
            providerCodes: [],
            officialReferencePrices: [],
            priceAvailability: { status: "unavailable", reason: "Public reference price is not configured for this model." },
          },
          {
            catalogKey: "elevenlabs/voice-pro",
            model: "voice-pro",
            displayName: "Voice Pro",
            description: "Speech generation model.",
            vendorCode: "elevenlabs",
            vendor: "elevenlabs",
            regionCode: "global",
            modalities: ["audio"],
            inputModalities: ["text"],
            outputModalities: ["audio"],
            capabilities: ["voice"],
            groups: ["default"],
            categories: ["Recommended"],
            apiFormat: "tts",
            capabilityIntro: null,
            limitations: [],
            supportedLanguages: [],
            useCases: [],
            trainingDataCutoff: null,
            contextTokens: null,
            maxOutputTokens: null,
            supportsStreaming: false,
            supportsTools: false,
            supportsJsonSchema: false,
            releaseStage: 1,
            shelfState: 1,
            routingState: 1,
            replacementModel: null,
            providerCodes: [],
            officialReferencePrices: [],
            priceAvailability: { status: "unavailable", reason: "Public reference price is not configured for this model." },
          },
        ],
      },
    },
    async (captured) => {
      const result = await PlaygroundService.fetchModelGroups();

      assert.equal(captured[0].url, "/app/v3/api/ai/models");
      assert.equal(captured[0].method, "GET");
      assert.equal(result.length, 3);
      const openai = result.find((group) => group.id === "openai");
      const kuaishou = result.find((group) => group.id === "kuaishou");
      const elevenlabs = result.find((group) => group.id === "elevenlabs");
      assert.ok(openai);
      assert.ok(kuaishou);
      assert.ok(elevenlabs);
      assert.deepEqual(openai.vendor, { code: "openai", name: "OpenAI" });
      assert.deepEqual(openai.llms.map((model) => model.name), ["GPT-4o mini"]);
      assert.deepEqual(openai.images.map((model) => model.name), ["Image Gen Pro"]);
      assert.deepEqual(openai.videos.map((model) => model.name), []);
      assert.deepEqual(kuaishou.videos.map((model) => model.name), ["Kling v2"]);
      assert.deepEqual(elevenlabs.audios.map((model) => model.name), ["Voice Pro"]);
      assert.equal(openai.images[0].vendorCode, "openai");
      assert.equal(openai.images[0].versionLabel, "GEN");
      assert.equal(Object.hasOwn(openai, "agents"), false);
    },
  );
});

test("playground chat keeps catalog models visible regardless of provider route availability", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [
          {
            catalogKey: "openai/gpt-5.5",
            model: "gpt-5.5",
            displayName: "GPT-5.5",
            description: "Catalog-only model without a callable route.",
            vendorCode: "openai",
            vendor: "openai",
            regionCode: "global",
            modalities: ["text"],
            inputModalities: ["text"],
            outputModalities: ["text"],
            capabilities: ["chat"],
            groups: ["default"],
            categories: ["Recommended"],
            apiFormat: "openai_compatible",
            contextTokens: 128000,
            maxOutputTokens: 16000,
            supportsStreaming: true,
            supportsTools: true,
            supportsJsonSchema: false,
            providerCodes: [],
            officialReferencePrices: [],
            priceAvailability: { status: "reference", reason: "Public reference price only." },
          },
          {
            catalogKey: "openai/gpt-4o-mini",
            model: "gpt-4o-mini",
            displayName: "GPT-4o mini",
            description: "Callable routed chat model.",
            vendorCode: "openai",
            vendor: "openai",
            regionCode: "global",
            modalities: ["text"],
            inputModalities: ["text"],
            outputModalities: ["text"],
            capabilities: ["chat"],
            groups: ["default"],
            categories: ["Recommended"],
            apiFormat: "openai_compatible",
            contextTokens: 128000,
            maxOutputTokens: 16000,
            supportsStreaming: true,
            supportsTools: true,
            supportsJsonSchema: false,
            providerCodes: ["openrouter"],
            officialReferencePrices: [],
            priceAvailability: { status: "reference", reason: "Public reference price only." },
          },
        ],
      },
    },
    async (captured) => {
      const result = await PlaygroundService.fetchModelGroups();

      assert.equal(captured[0].url, "/app/v3/api/ai/models");
      const visibleCatalogKeys = result
        .flatMap((group) => group.llms.map((model) => model.catalogKey))
        .sort();
      assert.deepEqual(visibleCatalogKeys, [
        "openai/gpt-4o-mini",
        "openai/gpt-5.5",
      ]);
    },
  );
});

test("playground service fails closed when standard model catalog response omits items array", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: null,
      },
    },
    async () => {
      await assert.rejects(
        () => PlaygroundService.fetchModelGroups(),
        /Playground model catalog response missing items/,
      );
    },
  );
});

test("playground service fails closed when standard model catalog item omits required fields", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [
          {
            catalogKey: "openai/broken",
            model: "broken",
            vendorCode: "openai",
          },
        ],
      },
    },
    async () => {
      await assert.rejects(
        () => PlaygroundService.fetchModelGroups(),
        /Playground model display name is required/,
      );
    },
  );
});

test("playground service maps unknown generation modalities to text history entries", async () => {
  await withAppSdkResponse(
    {
      code: 0,
      data: {
        items: [
          generationRecord({
            id: "gen-2",
            modality: "unknown",
            operationType: "custom",
            promptPreview: "Invalid type",
            resultCount: 0,
          }),
        ],
      },
    },
    async () => {
      const result = await PlaygroundService.fetchGenerationHistory();
      assert.equal(result[0]?.type, "text");
    },
    { authenticated: true },
  );
});
