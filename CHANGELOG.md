# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.1] - 2026-12-31

### Changed
- **Token usage optimization**:
  - Condensed always-on runtime rules in `rules/AGENTS.md` from ~620 to ~227 estimated tokens (-63.4%) while preserving multi-option (1–3), first-person voice, scope filtering, and bottom-anchored single-space behavior.
  - Trimmed `suggest_next_prompts` tool description and `inputSchema` field descriptions (~231 → ~177 estimated tokens, -23.4%).
  - Shortened `CallTool` confirmation text returned into conversation history (~38 → ~12 estimated tokens, -68.4%).

## [0.2.0] - 2026-12-31

### Added
- **Auto-resizing multiline composer**: Switched input to a `<textarea>` supporting `Shift+Enter` newlines while preserving `↑`/`↓` cursor navigation on multiline drafts.
- **Clickable `Tab` pill & full-shell focus**: Clicking the `Tab` badge directly accepts ghost text and focuses the input; clicking anywhere inside the composer shell focuses the input.
- **Compact `✓ Sent` pill**: Collapses the composer into a single-line status pill after sending to keep chat history clean.
- **Minimal single-suggestion mode**: Hides the redundant chip when only 1 suggestion is shown as ghost text, and reveals it again if dismissed with `Esc`.
- **Single-file standalone server bundle**: `scripts/build.mjs` now bundles runtime dependencies into `dist/server.js`, removing `node_modules` from local plugin installs and cleaning up legacy `node_modules`.
- **Server-side caching & deduplication**: Caches `app.html` on first read (while honoring `AGY_NEXT_PROMPT_HTML`) and deduplicates case/whitespace-equivalent suggestions.
- **Expanded UI & protocol tests**: Added tests for single-suggestion chip visibility, clickable `Tab` pill, multiline `Shift+Enter`, `sendMessage` failure recovery/retry, `updateModelContext`, IME composition on `Tab`, deduplication, and resource caching.

### Changed
- **Balanced multi-option suggestions**: Updated `rules/AGENTS.md` and tool descriptions to encourage 2–3 distinct follow-up options whenever multiple concrete directions fit, while reducing always-on prompt token overhead.
- **Bottom-anchored expansion**: Keep the suggestion bar expanded at the bottom via single-space ending after tool completion.

### Fixed
- Ghost-text overlap and scroll misalignment for long inputs.
- Accidental send on `Enter` after dismissing ghost text with `Esc` or during IME composition.
- Delayed active chip highlight when prefix-matching switched candidates while typing.
- `ontoolresult` resetting user-selected candidates or typed text after streaming `ontoolinput`.
- Windows `EPERM` lock issues when updating an active plugin directory.

## [0.1.0] - 2026-12-31

### Added
- Initial open-source release of `agy-next-prompt` for Google Antigravity.
- Codex-style inline Ghost-Text bar powered by `@modelcontextprotocol/ext-apps`.
- Keyboard ergonomics (`Tab` / `→` accept, `↑` / `↓` cycle, `Enter` send, `Esc` dismiss) and Context Pill attachment.
- Automated MCP stdio protocol and CSP compliance test suite.
