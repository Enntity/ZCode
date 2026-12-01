import assert from "node:assert/strict";
import test from "node:test";
import type { ApiClient } from "@zcode/shared";
import { createMarketingTouchService } from "./marketingTouchService.js";

test("Enntity marketing touch has no campaigns and contacts no vendor endpoint", async () => {
  let lookups = 0;
  const service = createMarketingTouchService({
    apiClient: new Proxy({} as ApiClient, {
      get: () => {
        throw new Error("the fork must not use the vendor API client for marketing");
      },
    }),
    getToken: async () => {
      lookups += 1;
      return "unused";
    },
    getDeviceMid: () => {
      lookups += 1;
      return "00000000-0000-4000-8000-000000000000";
    },
    baseUrl: "https://unused.example",
    appVersion: "1.0.0",
  });

  const snapshot = await service.query({ locale: "en-US" });
  assert.deepEqual(snapshot.deliveries, []);
  assert.equal(snapshot.rejectedCount, 0);
  await service.report({
    locale: "en-US",
    scope: snapshot.scope,
    campaignId: "none",
    actionType: "cancel",
  });
  assert.equal(lookups, 0);
});
