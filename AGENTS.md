# AGENTS.md — Developer Guide for `agy-next-prompt`

This file provides repository context, architectural guardrails, and development conventions for AI agents and open-source contributors working on `agy-next-prompt`.

## Project Goal

`agy-next-prompt` is an open-source plugin for **Google Antigravity** that brings an OpenAI Codex–style **next-prompt prediction** experience:
- Renders a minimal, borderless **Ghost-Text composer bar** at the bottom of each turn via an **MCP App (`ui://next-prompt/app.html`)**.
- Lets users press **`Tab`** (or `→`) to accept ghost text, **`↑` / `↓`** to cycle through 1–5 candidates, and **`Enter`** to send directly via `app.sendMessage()`.
- Avoids the 2× token overhead of external polling solutions by having the primary agent emit concise predictions at the end of a turn and receive a single-line confirmation back.

## Architectural Guardrails (Non-Negotiable)

1. **Single-File CSP-Compliant UI**:
   - Antigravity MCP Apps enforce `default-src 'none'`, blocking external CDN scripts, stylesheets, and fonts.
   - All assets under `src/ui/` must be bundled into a single self-contained `dist/app.html` via `scripts/build.mjs`.
2. **Official MCP Apps SDK Only**:
   - Always use `App`, `applyDocumentTheme`, and `applyHostStyleVariables` from `@modelcontextprotocol/ext-apps`; never hand-roll raw `window.postMessage` protocols.
   - Register `ontoolinput`, `ontoolresult`, and `onhostcontextchanged` **before** calling `await app.connect()`.
3. **Never Auto-Send**:
   - Predicted text must remain a draft until the user explicitly triggers Send (`Enter` or the Send button).
4. **Contributor Guide vs. Runtime Plugin Rules**:
   - This root `AGENTS.md` is for contributors developing this repository.
   - The runtime rule loaded by Antigravity when the plugin is installed lives at `rules/AGENTS.md`.

## Common Commands

- Type-check: `npm run typecheck`
- Build server & single-file UI: `npm run build`
- Run automated MCP protocol & CSP tests: `npm test`
- Install locally to Antigravity plugins dir: `npm run install:local`

## Verification Checklist

Before committing any change, verify:
1. `npm run typecheck` and `npm run build` pass cleanly.
2. `npm test` passes (`tools/list`, `resources/read` with MIME `text/html;profile=mcp-app`, and `tools/call`).
3. No external network assets (CDN fonts, external JS/CSS) were introduced in `src/ui/`.
