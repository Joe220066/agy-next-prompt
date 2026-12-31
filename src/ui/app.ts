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

const MAX_INPUT_HEIGHT = 120;
const MIN_INPUT_HEIGHT = 26;

const app = new App({ name: "agy-next-prompt", version: "0.2.0" }, {});

const rootEl = document.getElementById("root") as HTMLDivElement;
const composerShellEl = document.getElementById("composerShell") as HTMLDivElement;
const promptInputEl = document.getElementById("promptInput") as HTMLTextAreaElement;
const ghostLayerEl = document.getElementById("ghostLayer") as HTMLDivElement;
const ghostTypedEl = document.getElementById("ghostTyped") as HTMLSpanElement;
const ghostSuffixEl = document.getElementById("ghostSuffix") as HTMLSpanElement;
const tabPillEl = document.getElementById("tabPill") as HTMLButtonElement;
const chipsRowEl = document.getElementById("chipsRow") as HTMLDivElement;
const cycleHintEl = document.getElementById("cycleHint") as HTMLSpanElement;
const sendBtnEl = document.getElementById("sendBtn") as HTMLButtonElement;
const contextBtnEl = document.getElementById("contextBtn") as HTMLButtonElement;
const sentTextEl = document.getElementById("sentText") as HTMLSpanElement;
const statusToastEl = document.getElementById("statusToast") as HTMLDivElement;

let suggestions: SuggestionItem[] = [];
let activeIndex = 0;
let ghostDismissed = false;
let fallbackPlaceholder = "Type your next prompt...";
let isSending = false;
let isSent = false;
let hasUserInteracted = false;
let lastPayloadSignature = "";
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

function getContextText(): string {
  return promptInputEl.value.trim() || (ghostDismissed ? "" : getActiveSuggestionText());
}

function syncGhostScroll(): void {
  ghostLayerEl.scrollTop = promptInputEl.scrollTop;
  ghostLayerEl.scrollLeft = promptInputEl.scrollLeft;
}

function autoResizeInput(): void {
  if (!promptInputEl.style || !ghostLayerEl.style) return;
  promptInputEl.style.height = "auto";
  const contentHeight = Math.max(
    promptInputEl.scrollHeight || MIN_INPUT_HEIGHT,
    ghostLayerEl.scrollHeight || MIN_INPUT_HEIGHT,
    MIN_INPUT_HEIGHT
  );
  const nextHeight = Math.min(contentHeight, MAX_INPUT_HEIGHT);
  promptInputEl.style.height = `${nextHeight}px`;
  ghostLayerEl.style.height = `${nextHeight}px`;
  promptInputEl.style.overflowY = contentHeight > MAX_INPUT_HEIGHT ? "auto" : "hidden";
}

function getGhostSuffix(typed: string): string {
  if (ghostDismissed || isSending || isSent) return "";
  const activeText = getActiveSuggestionText();
  return activeText.toLowerCase().startsWith(typed.toLowerCase())
    ? activeText.slice(typed.length)
    : "";
}

function renderGhost(): void {
  const typed = promptInputEl.value;
  const suffix = getGhostSuffix(typed);

  ghostTypedEl.textContent = typed;
  ghostSuffixEl.textContent = suffix;

  const hasGhost = suffix.length > 0;
  tabPillEl.classList.toggle("hidden", !hasGhost);

  // Only show native placeholder when both input and ghost text are empty
  promptInputEl.placeholder = typed.length === 0 && !hasGhost ? fallbackPlaceholder : "";

  sendBtnEl.disabled = isSending || isSent || !canSendMessage || typed.trim().length === 0;
  contextBtnEl.disabled = isSending || isSent || !canUpdateContext || getContextText().length === 0;

  autoResizeInput();
  syncGhostScroll();
}

function renderChips(): void {
  chipsRowEl.innerHTML = "";
  cycleHintEl.classList.toggle("hidden", suggestions.length <= 1);

  // Hide the redundant single chip while its ghost text is already visible in the input.
  // Re-show it if the user dismissed ghost text (Esc) so they can still restore it with a click.
  const shouldShowChips = suggestions.length > 1 || (suggestions.length === 1 && ghostDismissed);
  chipsRowEl.classList.toggle("hidden", !shouldShowChips);
  if (!shouldShowChips) {
    return;
  }

  suggestions.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chip${idx === activeIndex ? " active" : ""}`;
    btn.setAttribute("role", "option");
    btn.setAttribute("aria-selected", String(idx === activeIndex));
    btn.title = `${item.text} (click to fill, press Enter to send)`;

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
      hasUserInteracted = true;
      activeIndex = idx;
      ghostDismissed = false;
      promptInputEl.value = item.text;
      renderChips();
      renderGhost();
      promptInputEl.focus();
      promptInputEl.setSelectionRange(item.text.length, item.text.length);
    });

    btn.disabled = isSent;
    chipsRowEl.appendChild(btn);
  });
}

function applyPayload(payload: StructuredPayload | undefined): void {
  if (isSent || !payload || !Array.isArray(payload.suggestions) || payload.suggestions.length === 0) {
    return;
  }

  const normalized = payload.suggestions
    .filter((item): item is SuggestionItem => Boolean(item && typeof item.text === "string" && item.text.trim()))
    .map((item) => ({
      text: item.text.trim(),
      ...(item.tag ? { tag: String(item.tag).trim() } : {}),
    }));

  if (normalized.length === 0) {
    return;
  }

  const nextSignature = JSON.stringify({
    suggestions: normalized,
    placeholder: payload.placeholder ?? "",
  });

  if (nextSignature === lastPayloadSignature) {
    return;
  }

  const preserveUserState = hasUserInteracted && suggestions.length > 0;
  lastPayloadSignature = nextSignature;
  suggestions = normalized;

  if (payload.placeholder) {
    fallbackPlaceholder = payload.placeholder;
  }

  if (preserveUserState) {
    activeIndex = Math.min(activeIndex, suggestions.length - 1);
  } else {
    activeIndex = 0;
    ghostDismissed = false;
  }

  rootEl.dataset.state = "ready";
  renderChips();
  renderGhost();
}

function acceptGhostText(force = false): boolean {
  const typed = promptInputEl.value;
  if (
    !force &&
    (promptInputEl.selectionStart !== typed.length || promptInputEl.selectionEnd !== typed.length)
  ) {
    return false;
  }
  const suffix = getGhostSuffix(typed);
  if (!suffix) return false;

  hasUserInteracted = true;
  const nextValue = typed + suffix;
  promptInputEl.value = nextValue;
  renderGhost();
  promptInputEl.setSelectionRange(nextValue.length, nextValue.length);
  syncGhostScroll();
  return true;
}

function cycleSuggestion(delta: number): void {
  if (suggestions.length <= 1) return;
  hasUserInteracted = true;
  activeIndex = (activeIndex + delta + suggestions.length) % suggestions.length;
  ghostDismissed = false;
  renderChips();
  renderGhost();
}

async function handleSend(): Promise<void> {
  if (isSending || isSent || !canSendMessage) return;

  const textToSend = promptInputEl.value.trim();
  if (!textToSend) return;

  isSending = true;
  promptInputEl.readOnly = true;
  renderGhost();
  showStatus("Sending...", "info");

  try {
    await app.sendMessage({
      role: "user",
      content: [{ type: "text", text: textToSend }],
    });
    isSent = true;
    promptInputEl.value = textToSend;
    sentTextEl.textContent = textToSend.replace(/\s+/g, " ");
    sentTextEl.title = textToSend;
    rootEl.dataset.state = "sent";
    composerShellEl.classList.add("sent");
    renderChips();
    showStatus("", "info");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showStatus(`Failed to send: ${msg}`, "error");
  } finally {
    isSending = false;
    promptInputEl.readOnly = isSent;
    renderGhost();
  }
}

async function handleAttachContext(): Promise<void> {
  if (isSending || isSent || !canUpdateContext) return;
  const textToAttach = getContextText();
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
    showStatus("Attached as Context Pill", "success");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showStatus(`Failed to attach: ${msg}`, "error");
  }
}

// Keyboard ergonomics (Codex Ghost Text style)
promptInputEl.addEventListener("keydown", (e: KeyboardEvent) => {
  // Some IMEs report key code 229 on the key that ends composition.
  if (e.isComposing || e.keyCode === 229 || isSending || isSent) return;
  if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;

  if (e.key === "Tab" || e.key === "ArrowRight") {
    if (acceptGhostText()) e.preventDefault();
    return;
  }

  const isMultiline = promptInputEl.value.includes("\n");
  if (e.key === "ArrowDown" && !isMultiline) {
    if (suggestions.length > 1) {
      e.preventDefault();
      cycleSuggestion(1);
    }
    return;
  }

  if (e.key === "ArrowUp" && !isMultiline) {
    if (suggestions.length > 1) {
      e.preventDefault();
      cycleSuggestion(-1);
    }
    return;
  }

  if (e.key === "Escape" && !ghostDismissed && suggestions.length > 0) {
    e.preventDefault();
    hasUserInteracted = true;
    ghostDismissed = true;
    renderChips();
    renderGhost();
    return;
  }

  if (e.key === "Enter") {
    e.preventDefault();
    if (!e.repeat) void handleSend();
  }
});

promptInputEl.addEventListener("input", () => {
  hasUserInteracted = true;
  const typed = promptInputEl.value.toLowerCase();
  if (!ghostDismissed && !getActiveSuggestionText().toLowerCase().startsWith(typed)) {
    const matchIndex = suggestions.findIndex((item) => item.text.toLowerCase().startsWith(typed));
    if (matchIndex !== -1) {
      activeIndex = matchIndex;
      renderChips();
    }
  }
  renderGhost();
});

promptInputEl.addEventListener("scroll", () => {
  syncGhostScroll();
});

promptInputEl.addEventListener("keyup", () => {
  syncGhostScroll();
});

promptInputEl.addEventListener("click", () => {
  syncGhostScroll();
});

composerShellEl.addEventListener("click", (e: MouseEvent) => {
  if (isSent || isSending) return;
  const target = e.target as { closest?: (selector: string) => unknown } | null;
  if (target?.closest?.("button")) return;
  promptInputEl.focus();
});

tabPillEl.addEventListener("click", () => {
  if (isSent || isSending) return;
  if (acceptGhostText(true)) {
    promptInputEl.focus();
  }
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
    showStatus(`Unable to connect to host: ${msg}`, "error");
  }
}

void init();
