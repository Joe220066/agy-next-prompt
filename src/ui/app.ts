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
const ghostLayerEl = document.getElementById("ghostLayer") as HTMLDivElement;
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
let fallbackPlaceholder = "Press Tab to accept, or type your next prompt...";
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

function getEffectiveText(): string {
  const typed = promptInputEl.value.trim();
  if (typed.length > 0) return typed;
  if (ghostDismissed) return "";
  return getActiveSuggestionText().trim();
}

function syncGhostScroll(): void {
  const scrollLeft = promptInputEl.scrollLeft;
  ghostLayerEl.classList.toggle("scrolled", scrollLeft > 0);
  ghostLayerEl.scrollLeft = scrollLeft;
}

/**
 * Compute remaining ghost text suffix based on current input value.
 * - When input is empty: show full active suggestion (unless dismissed via Esc).
 * - When input is non-empty: if input matches the prefix of any suggestion
 *   (case-insensitive), switch to it and display the remaining suffix.
 */
function computeGhostSuffix(typed: string): { suffix: string; switched: boolean } {
  if (ghostDismissed || suggestions.length === 0) {
    return { suffix: "", switched: false };
  }

  if (typed.length === 0) {
    return { suffix: getActiveSuggestionText(), switched: false };
  }

  const lowerTyped = typed.toLowerCase();
  const activeText = getActiveSuggestionText();
  if (activeText.toLowerCase().startsWith(lowerTyped) && activeText.length > typed.length) {
    return { suffix: activeText.slice(typed.length), switched: false };
  }

  const matchIdx = suggestions.findIndex(
    (s) => s.text.toLowerCase().startsWith(lowerTyped) && s.text.length > typed.length
  );
  if (matchIdx !== -1) {
    const switched = activeIndex !== matchIdx;
    activeIndex = matchIdx;
    return { suffix: suggestions[matchIdx].text.slice(typed.length), switched };
  }

  return { suffix: "", switched: false };
}

function renderGhost(): void {
  const typed = promptInputEl.value;
  const { suffix, switched } = computeGhostSuffix(typed);

  if (switched) {
    renderChips();
  }

  ghostTypedEl.textContent = typed;
  ghostSuffixEl.textContent = suffix;

  const hasGhost = suffix.length > 0;
  tabPillEl.classList.toggle("hidden", !hasGhost);

  // Only show native placeholder when both input and ghost text are empty
  promptInputEl.placeholder = typed.length === 0 && !hasGhost ? fallbackPlaceholder : "";

  const effectiveText = getEffectiveText();
  sendBtnEl.disabled = isSending || isSent || !canSendMessage || effectiveText.length === 0;
  contextBtnEl.disabled = isSending || isSent || !canUpdateContext || effectiveText.length === 0;

  syncGhostScroll();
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

function acceptGhostText(): boolean {
  const typed = promptInputEl.value;
  const { suffix } = computeGhostSuffix(typed);
  if (!suffix) return false;

  hasUserInteracted = true;
  const nextValue = typed + suffix;
  promptInputEl.value = nextValue;
  renderChips();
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

  const textToSend = getEffectiveText();
  if (!textToSend) return;

  isSending = true;
  renderGhost();
  showStatus("Sending...", "info");

  try {
    await app.sendMessage({
      role: "user",
      content: [{ type: "text", text: textToSend }],
    });
    isSent = true;
    promptInputEl.value = textToSend;
    promptInputEl.readOnly = true;
    rootEl.dataset.state = "sent";
    composerShellEl.classList.add("sent");
    renderChips();
    showStatus("Sent to conversation", "success");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showStatus(`Failed to send: ${msg}`, "error");
  } finally {
    isSending = false;
    renderGhost();
  }
}

async function handleAttachContext(): Promise<void> {
  if (isSending || isSent || !canUpdateContext) return;
  const textToAttach = getEffectiveText();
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
    hasUserInteracted = true;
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
  hasUserInteracted = true;
  ghostDismissed = false;
  renderGhost();
  renderChips();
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
