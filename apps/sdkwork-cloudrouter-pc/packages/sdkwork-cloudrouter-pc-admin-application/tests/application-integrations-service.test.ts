import { describe, expect, it } from "vitest";

import { createApplicationIntegrationService } from "../src/services/application-integrations";

describe("application integration service", () => {
  it("does not expose the retired Deploy payment-account catalog", () => {
    const service = createApplicationIntegrationService();
    expect(service).not.toHaveProperty("loadPaymentAccounts");
    expect(service).not.toHaveProperty("loadPaymentAccountPage");
  });
});
