import assert from "node:assert/strict";
import test from "node:test";
import type { ApiClient } from "@zcode/shared";
import { createClientConfigService } from "./clientConfigService.js";

test("Enntity client config is a local empty snapshot and resolves no vendor endpoint", async () => {
  let lookups = 0;
  const service = createClientConfigService({
    apiClient: new Proxy({} as ApiClient, {
      get: () => {
        throw new Error("the fork must not use the vendor API client for client config");
      },
    }),
    resolveRequestContext: () => {
      lookups += 1;
      return { endpointOrigin: "https://unused.example", appVersion: "1.0.0", platform: "test" };
    },
    resolveZcodeJwtToken: async () => {
      lookups += 1;
      return null;
    },
  });

  const expected = {
    pluginStoreOrder: null,
    zsrcUrl: null,
    uiPluginRecommendations: [],
    draftModelMigration: null,
  };
  assert.deepEqual(await service.getSnapshot(), expected);
  assert.deepEqual(await service.getSnapshot({ forceRefresh: true }), expected);
  assert.equal(lookups, 0);
});
