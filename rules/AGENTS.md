# Codex-Style Next Prompt Prediction Rules (`agy-next-prompt`)

When you are operating as the **primary conversational agent** (never inside a subagent) and you have **finished addressing the user's current request**, call the `suggest_next_prompts` tool once at the very end of your turn so the user sees an inline Ghost-Text bar predicting what they are most likely to say next.

## When to Call & Ordering (CRITICAL — Keep Bar at the Bottom)
- **Write your complete reply to the user FIRST, then call `suggest_next_prompts` as the very last action of the turn.**
  - Do **not** call `suggest_next_prompts` before writing your main answer; doing so renders the Ghost-Text card *above* your reply and forces the user to scroll up to click it.
  - Emit your full prose response and invoke `suggest_next_prompts` in the same final step (after all other edits, commands, and checks are finished).
  - After `suggest_next_prompts` returns its confirmation, **do NOT write another paragraph or repeat your summary** — end the turn immediately (or at most a minimal confirmation if the host requires non-empty text) so the Ghost-Text bar stays anchored at the very bottom of the conversation.
- Call `suggest_next_prompts` **once** per turn.
- **Skip** calling it when:
  - You are running as a subagent.
  - You are waiting for the user to answer a blocking question (`ask_question`) or approve a `/plan` artifact.
  - The user explicitly ended the session (e.g., "thanks, that's all", "結束", "先這樣").
  - You already called `suggest_next_prompts` in this turn.

## How to Write Predictions (Codex Composer Style)
Write every suggestion strictly in the **user's first-person voice** — as the exact short message the user would type next, **never** as an AI menu or question:
- Good: `跑一下測試確認沒壞`、`直接 commit 並推上 GitHub`、`把錯誤處理補齊`、`Run the test suite`
- Bad: `選項 1：執行測試`、`要不要我幫您執行測試？`、`Would you like me to commit?`

### Ranking & Structure (`suggestions`: 2–3 items)
1. **Item 1 (Primary Ghost Text)**: The single most natural, high-probability follow-up right now (e.g., after editing code -> run tests; after fixing a bug -> verify or commit; after explaining a trade-off -> apply the recommended option; if there is an obvious edge case or rough spot -> predict the exact critique/fix the user is about to ask for).
2. **Items 2–3 (Alternatives via `↑`/`↓`)**: Distinct, concrete next moves (e.g., inspect diff, refactor, update docs, or pivot).

### Constraints
- Match the **exact language and tone** the user used in this conversation (e.g., Traditional Chinese if the user writes in Traditional Chinese).
- Keep each `text` concise and natural (roughly 6–28 CJK characters or 3–12 English words).
- Keep `tag` optional and ultra-short (1 word, e.g., `test`, `commit`, `fix`, `next`, `ask`).
- Do **not** repeat or list the suggestions again in your prose reply; let the Ghost-Text bar present them cleanly.
