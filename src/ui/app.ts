import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

interface SuggestionItem {
  text: string;
  tag?: string;
}

interface StructuredPayload {
  suggestions?: SuggestionItem[];
  placeholder?: string;
}

const app = new App({ name: "agy-next-prompt", version: "0.1.0" }, {});

const rootEl = document.getElementById("root") as HTMLDivElement;
const composerShellEl = document.getElementById("composerShell") as HTMLDivElement;
const promptInputEl = document.getElementById("promptInput") as HTMLInputElement;
const ghostTypedEl = document.getElementById("ghostTyped") as HTMLSpanElement;
const ghostSuffixEl = document.getElementById("ghostSuffix") as HTMLSpanElement;
const tabPillEl = document.getElementById("tabPill") as HTMLSpanElement;
const chipsRowEl = document.getElementById("chipsRow") as HTMLDivElement;
const cycleHintEl = document.getElementById("cycleHint") as HTMLSpanElement;
const sendBtnEl = document.getElementById("sendBtn") as HTMLButtonElement;
const contextBtnEl = document.getElementById("contextBtn") as HTMLButtonElement;
const statusToastEl = document.getElementById("statusToast") as HTMLDivElement;

let suggestions: SuggestionItem[] = [];
let activeIndex = 0;
let ghostDismissed = false;
let fallbackPlaceholder = "按 Tab 補全預測，或直接輸入下一句...";
let isSending = false;
let isSent = false;
let canSendMessage = true;
let canUpdateContext = false;

function showStatus(message: string, kind: "info" | "success" | "error" = "info"): void {
  if (!message) {
    statusToastEl.textContent = "";
    statusToastEl.className = "status-toast";
    return;
  }
  statusToastEl.textContent = message;
  statusToastEl.className = `status-toast visible ${kind}`;
}

function getActiveSuggestionText(): string {
  if (suggestions.length === 0) return "";
  return suggestions[activeIndex]?.text ?? "";
}

/**
 * Compute remaining ghost text suffix based on current input value.
 * - When input is empty: show full active suggestion (unless dismissed via Esc).
 * - When input is non-empty: if input matches the prefix of any suggestion
 *   (case-insensitive), switch to it and display the remaining suffix.
 */
function computeGhostSuffix(typed: string): string {
  if (ghostDismissed || suggestions.length === 0) {
    return "";
  }

  if (typed.length === 0) {
    return getActiveSuggestionText();
  }

  const lowerTyped = typed.toLowerCase();
  const activeText = getActiveSuggestionText();
  if (activeText.toLowerCase().startsWith(lowerTyped) && activeText.length > typed.length) {
    return activeText.slice(typed.length);
  }

  const matchIdx = suggestions.findIndex(
    (s) => s.text.toLowerCase().startsWith(lowerTyped) && s.text.length > typed.length
  );
  if (matchIdx !== -1) {
    activeIndex = matchIdx;
    return suggestions[matchIdx].text.slice(typed.length);
  }

  return "";
}

function renderGhost(): void {
  const typed = promptInputEl.value;
  const suffix = computeGhostSuffix(typed);

  ghostTypedEl.textContent = typed;
  ghostSuffixEl.textContent = suffix;

  const hasGhost = suffix.length > 0;
  tabPillEl.classList.toggle("hidden", !hasGhost);

  // Only show native placeholder when both input and ghost text are empty
  promptInputEl.placeholder = typed.length === 0 && !hasGhost ? fallbackPlaceholder : "";

  const effectiveText = typed.trim() || getActiveSuggestionText().trim();
  sendBtnEl.disabled = isSending || isSent || !canSendMessage || effectiveText.length === 0;
  contextBtnEl.disabled = isSending || isSent || !canUpdateContext || effectiveText.length === 0;
}

function renderChips(): void {
  chipsRowEl.innerHTML = "";
  cycleHintEl.classList.toggle("hidden", suggestions.length <= 1);

  suggestions.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chip${idx === activeIndex ? " active" : ""}`;
    btn.setAttribute("role", "option");
    btn.setAttribute("aria-selected", String(idx === activeIndex));
    btn.title = `${item.text}（點擊填入並聚焦，按 Enter 送出）`;

    if (item.tag) {
      const tagSpan = document.createElement("span");
      tagSpan.className = "chip-tag";
      tagSpan.textContent = item.tag;
      btn.appendChild(tagSpan);
    }

    const textSpan = document.createElement("span");
    textSpan.className = "chip-text";
    textSpan.textContent = item.text;
    btn.appendChild(textSpan);

    btn.addEventListener("click", () => {
      if (isSent || isSending) return;
      activeIndex = idx;
      ghostDismissed = false;
      promptInputEl.value = item.text;
      renderChips();
      renderGhost();
      promptInputEl.focus();
      promptInputEl.setSelectionRange(item.text.length, item.text.length);
    });

    chipsRowEl.appendChild(btn);
  });
}

function applyPayload(payload: StructuredPayload | undefined): void {
  if (!payload || !Array.isArray(payload.suggestions) || payload.suggestions.length === 0) {
    return;
  }

  suggestions = payload.suggestions
    .filter((item): item is SuggestionItem => Boolean(item && typeof item.text === "string" && item.text.trim()))
    .map((item) => ({
      text: item.text.trim(),
      ...(item.tag ? { tag: String(item.tag).trim() } : {}),
    }));

  if (payload.placeholder) {
    fallbackPlaceholder = payload.placeholder;
  }

  activeIndex = 0;
  ghostDismissed = false;
  rootEl.dataset.state = "ready";
  renderChips();
  renderGhost();
}

function acceptGhostText(): boolean {
  const typed = promptInputEl.value;
  const suffix = computeGhostSuffix(typed);
  if (!suffix) return false;

  const nextValue = typed + suffix;
  promptInputEl.value = nextValue;
  renderChips();
  renderGhost();
  promptInputEl.setSelectionRange(nextValue.length, nextValue.length);
  return true;
}

function cycleSuggestion(delta: number): void {
  if (suggestions.length <= 1) return;
  activeIndex = (activeIndex + delta + suggestions.length) % suggestions.length;
  ghostDismissed = false;
  // Clear typed text only if it previously matched another suggestion verbatim
  const currentTyped = promptInputEl.value;
  if (suggestions.some((s) => s.text === currentTyped)) {
    promptInputEl.value = "";
  }
  renderChips();
  renderGhost();
}

async function handleSend(): Promise<void> {
  if (isSending || isSent || !canSendMessage) return;

  const textToSend = (promptInputEl.value.trim() || getActiveSuggestionText().trim());
  if (!textToSend) return;

  isSending = true;
  renderGhost();
  showStatus("正在送出...", "info");

  try {
    await app.sendMessage({
      role: "user",
      content: [{ type: "text", text: textToSend }],
    });
    isSent = true;
    promptInputEl.value = textToSend;
    composerShellEl.classList.add("sent");
    showStatus("已送出至對話", "success");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showStatus(`送出失敗：${msg}`, "error");
  } finally {
    isSending = false;
    renderGhost();
  }
}

async function handleAttachContext(): Promise<void> {
  if (isSending || isSent || !canUpdateContext) return;
  const textToAttach = (promptInputEl.value.trim() || getActiveSuggestionText().trim());
  if (!textToAttach) return;

  try {
    await app.updateModelContext({
      content: [
        {
          type: "text",
          text: textToAttach,
          _meta: {
            "com.google.antigravity/ui": {
              label: "Next Prompt",
              description: textToAttach,
            },
          },
        } as unknown as { type: "text"; text: string },
      ],
    });
    showStatus("已附掛為下一則訊息的 Context Pill", "success");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showStatus(`附掛失敗：${msg}`, "error");
  }
}

// Keyboard ergonomics (Codex Ghost Text style)
promptInputEl.addEventListener("keydown", (e: KeyboardEvent) => {
  if (e.isComposing) return;

  if (e.key === "Tab") {
    const accepted = acceptGhostText();
    if (accepted) {
      e.preventDefault();
    }
    return;
  }

  if (e.key === "ArrowRight") {
    const atEnd =
      promptInputEl.selectionStart === promptInputEl.value.length &&
      promptInputEl.selectionEnd === promptInputEl.value.length;
    if (atEnd && acceptGhostText()) {
      e.preventDefault();
    }
    return;
  }

  if (e.key === "ArrowDown") {
    if (suggestions.length > 1) {
      e.preventDefault();
      cycleSuggestion(1);
    }
    return;
  }

  if (e.key === "ArrowUp") {
    if (suggestions.length > 1) {
      e.preventDefault();
      cycleSuggestion(-1);
    }
    return;
  }

  if (e.key === "Escape") {
    if (promptInputEl.value.length > 0) {
      promptInputEl.value = "";
      ghostDismissed = false;
    } else {
      ghostDismissed = true;
    }
    renderGhost();
    return;
  }

  if (e.key === "Enter") {
    e.preventDefault();
    void handleSend();
  }
});

promptInputEl.addEventListener("input", () => {
  ghostDismissed = false;
  renderChips();
  renderGhost();
});

sendBtnEl.addEventListener("click", () => {
  void handleSend();
});

contextBtnEl.addEventListener("click", () => {
  void handleAttachContext();
});

// Register MCP App handlers BEFORE connect()
app.ontoolinput = ({ arguments: args }) => {
  applyPayload(args as StructuredPayload | undefined);
};

app.ontoolresult = (result) => {
  applyPayload(result.structuredContent as StructuredPayload | undefined);
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function init(): Promise<void> {
  try {
    await app.connect();

    const ctx = app.getHostContext();
    if (ctx?.theme) applyDocumentTheme(ctx.theme);
    if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);

    const caps = app.getHostCapabilities() as Record<string, unknown> | undefined;
    canSendMessage = Boolean(caps?.message ?? true);
    canUpdateContext = Boolean(caps?.updateModelContext);
    contextBtnEl.classList.toggle("hidden", !canUpdateContext);

    renderGhost();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showStatus(`無法連接宿主介面：${msg}`, "error");
  }
}

void init();
