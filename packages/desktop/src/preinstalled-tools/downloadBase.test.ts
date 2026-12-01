import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { isBlockedVendorUrl } from "@zcode/shared";
import { resolvePreinstalledToolsCatalog } from "@zcode/shared/preinstalled-tools";
import {
  PREINSTALLED_TOOLS_CDN_BASE_URL_ENV,
  resolvePreinstalledToolsDownloadBaseUrls,
} from "./downloadBase.js";

test("Enntity has no default preinstalled-tools download base", () => {
  assert.deepEqual(resolvePreinstalledToolsDownloadBaseUrls({}, "enntity"), []);
  assert.deepEqual(
    resolvePreinstalledToolsDownloadBaseUrls({ [PREINSTALLED_TOOLS_CDN_BASE_URL_ENV]: " , " }),
    [],
  );
});

test("an operator mirror is used in the order written", () => {
  assert.deepEqual(
    resolvePreinstalledToolsDownloadBaseUrls(
      { [PREINSTALLED_TOOLS_CDN_BASE_URL_ENV]: "https://a.example/t, https://b.example/t" },
      "enntity",
    ),
    ["https://a.example/t", "https://b.example/t"],
  );
});

test("the upstream default is the vendor CDN, which the fork policy blocks", () => {
  const [upstreamDefault] = resolvePreinstalledToolsDownloadBaseUrls({}, "production");
  assert.ok(upstreamDefault);
  assert.equal(isBlockedVendorUrl(upstreamDefault), true);
});

test("without a download base every catalog tool is listed with no target", async () => {
  const catalog: unknown = JSON.parse(
    await readFile(new URL("./catalog.json", import.meta.url), "utf8"),
  );
  const offline = resolvePreinstalledToolsCatalog(catalog, "darwin", "arm64", []).tools;
  assert.ok(offline.length > 0);
  assert.ok(offline.every((tool) => tool.manifest === null));
  const mirrored = resolvePreinstalledToolsCatalog(catalog, "darwin", "arm64", [
    "https://mirror.example/tools",
  ]).tools;
  assert.ok(mirrored.some((tool) => tool.manifest?.downloadUrls[0]?.startsWith("https://mirror.")));
});
