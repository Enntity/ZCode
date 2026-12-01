import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate as settle } from "node:timers/promises";
import {
  createDesktopSessionLinkRouter,
  registerAppControlNavigationIpc,
} from "../src/app-control-navigation/electronBridge.ts";

const target = { taskId: "sess_example-123", workspacePath: "/Users/example/project" };

/** Fake windows speak the renderer side of the navigation channel. */
function createHarness() {
  let fromRenderer;
  const windows = [];
  const focused = [];
  const router = createDesktopSessionLinkRouter({
    windows: () => [...windows],
    focus: (win) => focused.push(win),
  });
  registerAppControlNavigationIpc(
    { on: (_channel, listener) => (fromRenderer = listener) },
    (contents) => contents.owner,
    router.rendererReady,
  );
  function addWindow() {
    const sent = [];
    const mainFrame = {};
    const webContents = {
      mainFrame,
      isDestroyed: () => false,
      on() {},
      send: (_channel, message) => sent.push(message),
    };
    const win = { id: windows.length + 1, webContents, isDestroyed: () => false, once() {} };
    webContents.owner = win;
    windows.push(win);
    const send = (payload) =>
      fromRenderer({ sender: webContents, senderFrame: mainFrame }, payload);
    return {
      win,
      sent,
      register: (generation) => send({ type: "register", generation }),
      answer: ({ requestId, generation }, status) =>
        send({ type: "result", requestId, generation, result: { status } }),
    };
  }
  return { router, focused, addWindow };
}

test("a link that arrives before any window is ready waits for the renderer", async () => {
  const { router, focused, addWindow } = createHarness();
  router.open(target);
  const first = addWindow();
  assert.deepEqual(first.sent, []);

  first.register("g1");
  assert.equal(first.sent.length, 1);
  assert.equal(first.sent[0].type, "open");
  assert.deepEqual(first.sent[0].target, target);
  assert.deepEqual(focused, []);

  first.answer(first.sent[0], "opened");
  await settle();
  assert.deepEqual(focused, [first.win]);

  first.register("g2");
  assert.equal(first.sent.length, 1, "a delivered link is not replayed");
});

test("an unknown conversation is offered once to each ready window and never focused", async () => {
  const { router, focused, addWindow } = createHarness();
  const first = addWindow();
  const second = addWindow();
  first.register("g1");
  second.register("g1");

  router.open(target);
  assert.equal(first.sent.length, 1);
  assert.equal(second.sent.length, 0);
  first.answer(first.sent[0], "unavailable");
  await settle();
  assert.equal(second.sent.length, 1);
  second.answer(second.sent[0], "unavailable");
  await settle();

  first.register("g2");
  second.register("g2");
  assert.equal(first.sent.length, 1);
  assert.equal(second.sent.length, 1);
  assert.deepEqual(focused, []);
});

test("a newer link cancels the one before it", async () => {
  const { router, focused, addWindow } = createHarness();
  const first = addWindow();
  first.register("g1");

  router.open(target);
  const later = { ...target, taskId: "sess_later" };
  router.open(later);
  const [stale, cancel, current] = first.sent;
  assert.deepEqual(cancel, { type: "cancel", requestId: stale.requestId, generation: "g1" });
  assert.deepEqual(current.target, later);

  first.answer(stale, "opened");
  await settle();
  assert.deepEqual(focused, []);
  first.answer(current, "opened");
  await settle();
  assert.deepEqual(focused, [first.win]);
});
