import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { transform } from "esbuild";

const source = await readFile(new URL("../src/ui/app.ts", import.meta.url), "utf8");
const { code } = await transform(source, { loader: "ts", format: "cjs" });

class Element extends EventTarget {
  value = "";
  textContent = "";
  title = "";
  className = "";
  disabled = false;
  readOnly = false;
  selectionStart = 0;
  selectionEnd = 0;
  scrollTop = 0;
  scrollLeft = 0;
  scrollHeight = 26;
  focusCount = 0;
  style = {};
  dataset = {};
  children = [];
  #classes = new Set();

  classList = {
    add: (...names) => names.forEach((n) => this.#classes.add(n)),
    remove: (...names) => names.forEach((n) => this.#classes.delete(n)),
    contains: (name) => this.#classes.has(name),
    toggle: (name, force) => {
      if (force === undefined) {
        if (this.#classes.has(name)) {
          this.#classes.delete(name);
          return false;
        }
        this.#classes.add(name);
        return true;
      }
      if (force) this.#classes.add(name);
      else this.#classes.delete(name);
      return Boolean(force);
    },
  };

  set innerHTML(html) {
    assert.equal(html, "");
    this.children = [];
  }

  appendChild(child) {
    this.children.push(child);
  }

  setAttribute() {}

  focus() {
    this.focusCount += 1;
  }

  setSelectionRange(start, end) {
    this.selectionStart = start;
    this.selectionEnd = end;
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function setup(options = {}) {
  const {
    payload = { suggestions: [{ text: "跑一下測試" }, { text: "檢查草稿" }] },
    capabilities = { message: {} },
    sendImpl,
  } = options;

  const elements = new Map();
  const sent = [];
  const attachedContexts = [];
  const host = {
    async connect() {},
    getHostContext() {},
    getHostCapabilities: () => capabilities,
    async sendMessage(message) {
      if (sendImpl) {
        await sendImpl(message);
      }
      sent.push(message.content[0].text);
    },
    async updateModelContext(ctx) {
      attachedContexts.push(ctx.content[0].text);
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
  await flush();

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

  if (payload) {
    host.ontoolinput({ arguments: payload });
    host.ontoolresult({ structuredContent: payload });
  }

  return { elements, input, key, send, sent, attachedContexts, type };
}

test("the send button and Enter require draft text and collapse to sent bar", async () => {
  const { elements, input, key, send, sent } = await setup();
  assert.equal(send.disabled, true);
  send.dispatchEvent(new Event("click"));
  key("Enter");
  assert.deepEqual(sent, []);

  assert.equal(key("Tab", { shiftKey: true }), false);
  assert.equal(key("Tab"), true);
  assert.equal(input.value, "跑一下測試");
  assert.equal(send.disabled, false);
  key("Enter");
  await flush();
  assert.deepEqual(sent, ["跑一下測試"]);
  assert.equal(elements.get("root").dataset.state, "sent");
  assert.equal(elements.get("sentText").textContent, "跑一下測試");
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
  await flush();
  assert.deepEqual(sent, ["檢查"]);
});

test("acceptance respects the caret and IME composition for both Tab and Enter", async () => {
  const { input, key, sent, type } = await setup();
  type("檢查");
  input.setSelectionRange(0, 1);
  assert.equal(key("ArrowRight"), false);
  assert.equal(key("Tab"), false);
  assert.equal(input.value, "檢查");

  input.setSelectionRange(2, 2);
  assert.equal(key("Tab", { isComposing: true }), false);
  assert.equal(key("Tab", { keyCode: 229 }), false);
  assert.equal(input.value, "檢查");

  assert.equal(key("ArrowRight"), true);
  assert.equal(input.value, "檢查草稿");
  assert.equal(key("Enter", { isComposing: true }), false);
  assert.equal(key("Enter", { keyCode: 229 }), false);
  assert.deepEqual(sent, []);
  key("Enter");
  await flush();
  assert.deepEqual(sent, ["檢查草稿"]);
});

test("single suggestion hides redundant chip until ghost text is dismissed", async () => {
  const { elements, input, key } = await setup({
    payload: { suggestions: [{ text: "單一建議" }] },
  });
  const chipsRow = elements.get("chipsRow");
  assert.equal(chipsRow.classList.contains("hidden"), true);
  assert.equal(chipsRow.children.length, 0);

  // Dismiss ghost with Escape -> chip appears so user can still restore via click
  assert.equal(key("Escape"), true);
  assert.equal(chipsRow.classList.contains("hidden"), false);
  assert.equal(chipsRow.children.length, 1);

  chipsRow.children[0].dispatchEvent(new Event("click"));
  assert.equal(input.value, "單一建議");
  assert.equal(chipsRow.classList.contains("hidden"), true);
});

test("clicking tabPill accepts ghost text and clicking composerShell focuses input", async () => {
  const { elements, input } = await setup();
  const tabPill = elements.get("tabPill");
  const composerShell = elements.get("composerShell");

  // Even if caret is at 0, clicking tabPill forces acceptance and focuses input
  input.setSelectionRange(0, 0);
  tabPill.dispatchEvent(new Event("click"));
  assert.equal(input.value, "跑一下測試");
  assert.equal(input.focusCount, 1);

  composerShell.dispatchEvent(new Event("click"));
  assert.equal(input.focusCount, 2);
});

test("Shift+Enter does not send and multiline input preserves ArrowUp/ArrowDown navigation", async () => {
  const { input, key, sent, type } = await setup();
  type("第一行\n第二行");
  assert.equal(key("Enter", { shiftKey: true }), false);
  assert.equal(key("ArrowUp"), false);
  assert.equal(key("ArrowDown"), false);
  assert.deepEqual(sent, []);

  assert.equal(key("Enter"), true);
  await flush();
  assert.deepEqual(sent, ["第一行\n第二行"]);
});

test("sendMessage failure recovers input state and allows retry", async () => {
  let shouldFail = true;
  const { elements, input, key, send, sent } = await setup({
    sendImpl: async () => {
      if (shouldFail) throw new Error("network down");
    },
  });

  key("Tab");
  key("Enter");
  await new Promise((r) => setTimeout(r, 0));

  assert.deepEqual(sent, []);
  assert.equal(input.readOnly, false);
  assert.equal(send.disabled, false);
  assert.equal(elements.get("root").dataset.state, "ready");
  assert.match(elements.get("statusToast").textContent, /Failed to send:.*network down/);

  shouldFail = false;
  key("Enter");
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(sent, ["跑一下測試"]);
  assert.equal(elements.get("root").dataset.state, "sent");
});

test("updateModelContext attaches active suggestion or draft as Context Pill", async () => {
  const { elements, attachedContexts, type } = await setup({
    capabilities: { message: {}, updateModelContext: {} },
  });
  const contextBtn = elements.get("contextBtn");
  assert.equal(contextBtn.classList.contains("hidden"), false);
  assert.equal(contextBtn.disabled, false);

  contextBtn.dispatchEvent(new Event("click"));
  await flush();
  assert.deepEqual(attachedContexts, ["跑一下測試"]);

  type("自訂上下文");
  contextBtn.dispatchEvent(new Event("click"));
  await flush();
  assert.deepEqual(attachedContexts, ["跑一下測試", "自訂上下文"]);
});
