# Contributing to `agy-next-prompt`

Thank you for considering contributing to `agy-next-prompt`!

## Development Setup

Requirements: **Node.js >= 20**

```bash
git clone https://github.com/Joe220066/agy-next-prompt.git
cd agy-next-prompt
npm install
npm run build
npm test
```

To test your changes locally in Google Antigravity:

```bash
npm run install:local
```

## Architecture Guardrails

Please keep these principles in mind when submitting changes:

1. **Single-file CSP-compliant UI**: Antigravity MCP Apps enforce `default-src 'none'`. All UI assets in `src/ui/` must be bundled into `dist/app.html` via `scripts/build.mjs` with zero external CDN scripts, stylesheets, or fonts.
2. **Official MCP Apps SDK**: Always use `@modelcontextprotocol/ext-apps` (`App`, `applyDocumentTheme`, `applyHostStyleVariables`) and register handlers (`ontoolinput`, `ontoolresult`, `onhostcontextchanged`) before calling `await app.connect()`.
3. **Never Auto-Send**: Predictions must remain drafts until the user explicitly triggers Send (`Enter` or Send button).
4. **Keep the Bar at the Bottom**: Runtime rules in `rules/AGENTS.md` instruct the agent to output its full reply before calling `suggest_next_prompts`.

## Pull Request Process

1. Create a feature branch (`git checkout -b feat/your-feature` or `fix/your-fix`).
2. Make your changes and verify all checks pass:
   ```bash
   npm run typecheck && npm run build && npm test
   ```
3. Use clear commit messages (Conventional Commits style preferred, e.g., `feat(ui): ...`, `fix(server): ...`).
4. Open a Pull Request describing the motivation and testing steps.
