import assert from "node:assert/strict";
import test from "node:test";
import type { OnBeforeRequestListenerDetails } from "electron";
import { subscribeBeforeRequest } from "./observeBeforeRequest.js";
import { installVendorRequestBlock } from "./vendorRequestBlock.js";

type Listener = (
  details: OnBeforeRequestListenerDetails,
  callback: (response: { cancel?: boolean }) => void,
) => void;

function createSession() {
  let listener: Listener | null = null;
  const source = {
    onBeforeRequest: (...args: unknown[]) => {
      listener = (args.length === 2 ? args[1] : args[0]) as Listener | null;
    },
  } as unknown as Parameters<typeof installVendorRequestBlock>[0];
  const request = (url: string) => {
    assert.ok(listener, "the session must always keep a request listener");
    let response: { cancel?: boolean } | undefined;
    listener({ url } as OnBeforeRequestListenerDetails, (value) => (response = value));
    return response?.cancel === true ? "blocked" : "allowed";
  };
  return { source, request };
}

test("an observer shares the session listener with the vendor block instead of replacing it", () => {
  const { source, request } = createSession();
  installVendorRequestBlock(source);
  assert.equal(request("https://open.bigmodel.cn/api"), "blocked");

  const seen: string[] = [];
  const unsubscribe = subscribeBeforeRequest(source, ["https://*/*"], (details) =>
    seen.push(details.url),
  );
  assert.equal(request("https://cdn-zcode.z.ai/x"), "blocked");
  assert.equal(request("https://example.com/a"), "allowed");
  assert.equal(request("http://example.com/unobserved"), "allowed");
  assert.deepEqual(seen, ["https://example.com/a"]);

  unsubscribe();
  assert.equal(request("wss://chat.z.ai/socket"), "blocked");
  assert.equal(request("https://example.com/b"), "allowed");
  assert.deepEqual(seen, ["https://example.com/a"]);
});
