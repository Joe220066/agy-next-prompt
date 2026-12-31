<div align="center">
  <img src="assets/logo.svg" alt="agy-next-prompt logo" width="72" height="72" />
  <h1>agy-next-prompt</h1>
  <p><strong>Codex-style Ghost Text + <code>Tab</code> autocomplete next-prompt predictor for Google Antigravity.</strong></p>
  <p>
    Suggests a follow-up message when there is a clear next step. Press <code>Tab</code> to accept, <code>↑</code>/<code>↓</code> to cycle, and <code>Enter</code> to send your draft.
  </p>

  <p>
    <a href="https://github.com/Joe220066/agy-next-prompt/actions/workflows/ci.yml"><img src="https://github.com/Joe220066/agy-next-prompt/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white" alt="Node.js >= 20" />
    <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/MCP%20Apps-SEP--1865-6366F1" alt="MCP Apps SEP-1865" />
    <a href="https://github.com/Joe220066/agy-next-prompt/pulls"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs Welcome" /></a>
  </p>
</div>

---

## Preview

<div align="center">
  <img src="assets/demo.gif" alt="agy-next-prompt Ghost-Text autocomplete demo" width="840" />
</div>

> **Tip:** The ghost-text bar renders directly at the bottom of the latest response, automatically adapts to Antigravity's light/dark theme, and collapses cleanly once sent.

---

## Why `agy-next-prompt`?

Most prompt-suggestion tools either require a separate API key or re-send your entire conversation history to a second model—doubling token usage and latency.

`agy-next-prompt` takes a lightweight, native approach:

- **Zero Extra API Keys & Minimal Token Overhead**: The primary Antigravity agent uses the conversation context to suggest a concrete follow-up in a single tool call. It skips the call when there is no clear next step.
- **Native Codex-Style Ergonomics**: Built on the official **MCP Apps (`@modelcontextprotocol/ext-apps`)** standard with borderless inline rendering, prefix-aware ghost completion, and keyboard-first controls.
- **Never Auto-Sends**: Predictions are strictly drafts. Nothing is ever sent until you explicitly press `Enter` or click Send.
- **100% CSP Compliant**: Bundled with `esbuild` into a single self-contained `dist/app.html` with zero external CDN requests or runtime network calls.

---

## Keyboard Shortcuts & Interactions

| Input | Action |
| --- | --- |
| `Tab` or `→` (at end) | Add the current ghost-text suffix to the draft |
| `↑` / `↓` | Cycle through candidates while preserving the draft |
| `Enter` or **Send** | Send the text in the input field |
| `Esc` | Dismiss ghost text and keep the draft |
| **Click a chip** | Fill the input with that suggestion and focus the caret at the end |
| **Attach (`📎`)** | Attach the prediction as a Context Pill via `app.updateModelContext()` |

---

## Quick Start

### Prerequisites

- **Google Antigravity** (with Plugin & MCP Apps support)
- **Node.js >= 20**

### Installation

```bash
git clone https://github.com/Joe220066/agy-next-prompt.git
cd agy-next-prompt
npm install
npm run build
npm run install:local
```

### Enable in Antigravity

1. Open **Google Antigravity**.
2. Go to **Customizations → Plugins**.
3. Enable **`agy-next-prompt`** (restart Antigravity if it does not appear immediately on first install).
4. Start a conversation. The Ghost-Text bar appears below the reply when the assistant identifies a clear follow-up.

---

## How It Works

Google Antigravity currently does not expose a public hook to inject into the main chat composer DOM or intercept global `Tab` keystrokes. `agy-next-prompt` achieves the closest native experience by combining an **inline MCP App (`ui://next-prompt/app.html`)** with a lightweight **plugin rule (`rules/AGENTS.md`)**:

When the suggestion tool is the only tool used, the agent writes its full reply before calling it, then ends the turn with an empty final response to keep the bar visible. When other tools also ran, Antigravity can group the interactive bar into its execution summary. In that case the agent displays the first suggestion on the last line of the final reply, and the interactive bar is available by expanding the summary.

```mermaid
sequenceDiagram
    participant U as User
    participant A as Antigravity Agent
    participant M as Local MCP Server (next-prompt)
    participant UI as MCP App Ghost-Text Bar

    U->>A: Send coding or research prompt
    A->>A: Complete task
    opt A clear follow-up is likely
    A->>A: Write reply first if no other tools ran
    A->>M: suggest_next_prompts({ suggestions: [...] })
    M-->>A: Return 1-line confirmation (minimal context)
    A->>U: Reply with a suggestion footer if other tools ran
    M-->>UI: Serve self-contained ui://next-prompt/app.html
    UI->>U: Render inline ghost text at the bottom
    U->>UI: Press Tab to accept & Enter to send
    UI->>A: app.sendMessage() starts the next turn
    end
```

---

## Development & Testing

```bash
# Type-check server and UI
npm run typecheck

# Bundle dist/server.js and single-file dist/app.html
npm run build

# Run automated MCP stdio protocol & CSP compliance tests
npm test

# Sync local build to ~/.gemini/config/plugins/agy-next-prompt
npm run install:local
```

> **Hot UI Iteration:** Set the `AGY_NEXT_PROMPT_HTML` environment variable to point to a custom HTML file path if you want to iterate on the UI without restarting the MCP server.

### Project Structure

```text
agy-next-prompt/
├── plugin.json               # Antigravity plugin manifest
├── mcp_config.json           # Local stdio MCP server config
├── rules/AGENTS.md           # Runtime agent rules (first-person style & bottom anchoring)
├── src/
│   ├── server.ts             # MCP server (suggest_next_prompts tool & ui:// resource)
│   └── ui/
│       ├── index.html        # Inline ghost-text bar markup
│       ├── styles.css        # Theme-aware styles & dark-mode fallbacks
│       └── app.ts            # @modelcontextprotocol/ext-apps client & keyboard engine
├── scripts/
│   ├── build.mjs             # esbuild bundler (inlines JS/CSS into dist/app.html)
│   └── install-local.mjs     # One-command local installer
├── test/
│   └── server.test.mjs       # End-to-end MCP protocol & CSP test suite
└── AGENTS.md                 # Contributor & AI-agent development guide
```

---

## Contributing

Contributions, bug reports, and feature ideas are welcome!

1. Fork the repository and create a feature branch (`git checkout -b feat/my-improvement`).
2. Run `npm run typecheck && npm run build && npm test` to verify all checks pass.
3. Ensure no external network assets (CDNs, remote fonts, scripts) are introduced in `src/ui/`.
4. Open a Pull Request describing the motivation and behavior change.

---

## License

MIT © [Joe220066](https://github.com/Joe220066)
