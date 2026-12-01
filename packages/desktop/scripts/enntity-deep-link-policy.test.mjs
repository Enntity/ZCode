import assert from "node:assert/strict";
import test from "node:test";
import {
  DEEP_LINK_SCHEME,
  extractDeepLinkUrlFromArgs,
  extractLocalSessionTarget,
  isWorkspaceOpenUrl,
} from "../src/main/desktopDeepLinkUrl.ts";

test("Enntity deep links use an isolated scheme for callbacks and workspace opens", () => {
  assert.equal(DEEP_LINK_SCHEME, "enntity-zcode");
  assert.equal(isWorkspaceOpenUrl(new URL("enntity-zcode://workspace/open?path=%2Ftmp")), true);
  assert.equal(isWorkspaceOpenUrl(new URL("zcode://workspace/open?path=%2Ftmp")), false);
});

test("Enntity session links carry the exact local task and workspace", () => {
  const url =
    "enntity-zcode://session/open?task=sess_example-123&workspace=%2FUsers%2Fexample%2FMy%20Projects%2FA%2BB";
  assert.equal(extractDeepLinkUrlFromArgs(["--", url]), url);
  assert.deepEqual(extractLocalSessionTarget(new URL(url)), {
    taskId: "sess_example-123",
    workspacePath: "/Users/example/My Projects/A+B",
  });
  for (const candidate of [
    url.replace("enntity-zcode:", "zcode:"),
    url.replace("session/open", "workspace/open"),
    url.replace("session/open", "user@session/open"),
    url.replace("sess_example-123", "sess_%2Fexample"),
    url.replace("%2FUsers", "Users"),
    url.replace("%2FUsers", "%2F%2Fnetwork"),
    url.replace("%2FUsers", "%2FUsers%00"),
    url + "&workspace=%2Ftmp",
    url + "&workspaceIdentity=remote",
    "enntity-zcode://session/open?task=sess_example-123",
  ]) {
    assert.equal(extractLocalSessionTarget(new URL(candidate)), null, candidate);
  }
});
