# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Dark-mode CSS fallback variables and smooth `loading` → `ready` fade-in transition.
- Compact sent state that locks the bar and collapses candidate chips after submission.
- Responsive narrow-viewport layout hiding keyboard hint badges below `460px`.
- GitHub Actions CI workflow, Issue/PR templates, `CONTRIBUTING.md`, and English localization for global users.

### Fixed
- Ghost-text overlap and horizontal scroll misalignment for long inputs.
- Accidental send on `Enter` after dismissing ghost text with `Esc`.
- Delayed active chip highlight when prefix-matching switched candidates while typing.
- `ontoolresult` resetting user-selected candidates or typed text after streaming `ontoolinput`.
- Windows `EPERM` error in `scripts/install-local.mjs` when updating an active plugin directory.
- Enforced tool-call ordering in `rules/AGENTS.md` so the ghost-text bar renders at the very bottom of each turn.

## [0.1.0] - 2026-12-31

### Added
- Initial open-source release of `agy-next-prompt` for Google Antigravity.
- Codex-style inline Ghost-Text bar powered by `@modelcontextprotocol/ext-apps`.
- Keyboard ergonomics (`Tab` / `→` accept, `↑` / `↓` cycle, `Enter` send, `Esc` dismiss) and Context Pill attachment.
- Automated MCP stdio protocol and CSP compliance test suite.
