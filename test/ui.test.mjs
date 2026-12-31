import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { transform } from "esbuild";

const source = await readFile(new URL("../src/ui/app.ts", import.meta.url), "utf8");
const { code } = await transform(source, { loader: "ts", format: "cjs" });

class Element extends EventTarget {
  value = "";
  selectionStart = 0;
  selectionEnd = 0;
  dataset = {};
  classList = { add() {}, toggle() {} };
  children = [];

  set innerHTML(html) {
    assert.equal(html, "");
    this.children = [];
  }

  appendChild(child) {
    this.children.push(child);
  }

  setAttribute() {}
  focus() {}

  setSelectionRange(start, end) {
    this.selectionStart = start;
    this.selectionEnd = end;
  }
}

async function setup() {
  const elements = new Map();
  const sent = [];
  const host = {
    async connect() {},
    getHostContext() {},
    getHostCapabilities: () => ({ message: {} }),
    async sendMessage(message) {
      sent.push(message.content[0].text);
    },
  };
  const document = {
    getElementById(id) {
      const element = new Element();
      elements.set(id, element);
      return element;
    },
    createElement: () => new Element(),
  };
  runInNewContext(code, {
    document,
    require(id) {
      assert.equal(id, "@modelcontextprotocol/ext-apps");
      return { App: function () { return host; } };
    },
  });
  await Promise.resolve();

  const input = elements.get("promptInput");
  const send = elements.get("sendBtn");
  const key = (key, properties = {}) => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key, ...properties });
    input.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const type = (text) => {
    input.value = text;
    input.setSelectionRange(text.length, text.length);
    input.dispatchEvent(new Event("input"));
  };

  const payload = { suggestions: [{ text: "跑一下測試" }, { text: "檢查草稿" }] };
  host.ontoolinput({ arguments: payload });
  host.ontoolresult({ structuredContent: payload });

  return { elements, input, key, send, sent, type };
}

test("the send button and Enter require draft text", async () => {
  const { input, key, send, sent } = await setup();
  assert.equal(send.disabled, true);
  send.dispatchEvent(new Event("click"));
  key("Enter");
  assert.deepEqual(sent, []);

  assert.equal(key("Tab", { shiftKey: true }), false);
  assert.equal(key("Tab"), true);
  assert.equal(input.value, "跑一下測試");
  assert.equal(send.disabled, false);
  key("Enter");
  assert.deepEqual(sent, ["跑一下測試"]);
});

test("cycling and Escape preserve the draft, including an exact candidate match", async () => {
  const { elements, input, key, sent, type } = await setup();
  const ghost = elements.get("ghostSuffix");
  key("Tab");
  assert.equal(key("ArrowDown"), true);
  assert.equal(input.value, "跑一下測試");
  assert.equal(ghost.textContent, "");

  type("檢查");
  assert.equal(ghost.textContent, "草稿");
  key("ArrowUp");
  assert.equal(input.value, "檢查");
  assert.equal(ghost.textContent, "");
  key("ArrowDown");
  assert.equal(ghost.textContent, "草稿");
  key("Escape");
  assert.equal(input.value, "檢查");
  assert.equal(ghost.textContent, "");
  assert.equal(key("Tab"), false);
  key("Enter");
  assert.deepEqual(sent, ["檢查"]);
});

test("acceptance respects the caret and Enter respects IME composition", async () => {
  const { input, key, sent, type } = await setup();
  type("檢查");
  input.setSelectionRange(0, 1);
  assert.equal(key("ArrowRight"), false);
  assert.equal(key("Tab"), false);
  assert.equal(input.value, "檢查");
  input.setSelectionRange(2, 2);
  assert.equal(key("ArrowRight"), true);
  assert.equal(input.value, "檢查草稿");
  assert.equal(key("Enter", { isComposing: true }), false);
  assert.equal(key("Enter", { keyCode: 229 }), false);
  assert.deepEqual(sent, []);
  key("Enter");
  assert.deepEqual(sent, ["檢查草稿"]);
});
