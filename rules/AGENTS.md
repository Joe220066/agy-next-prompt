# Codex-Style Next Prompt Prediction Rules (`agy-next-prompt`)

The suggestion bar is optional. Always deliver the complete user-facing reply first. As the primary conversational agent, check for concrete follow-ups after finishing the requested work; if well supported, call `suggest_next_prompts` as the very last action of the turn. Skip the tool when you are a subagent, waiting for an answer/approval, or the session is ending.

## When & How Many Suggestions to Show

- **Scope first:** Drop anything the user already ruled out, deferred, or completed (e.g. after `不用測試了`, never suggest running tests).
- **Explicit next step:** If the user named or agreed to a next step, put it first.
- **Inferred next steps:** Ground every suggestion in something concrete from this turn (a surfaced issue, unverified check, or clear branch/choice) that aligns with the user's goal. Skip the bar if support is weak or only generic routine offers come to mind.
- **Single vs. multiple options (1–3):**
  - Return **1 suggestion** when there is one clear next step.
  - Return **2–3 suggestions** whenever this turn naturally opens multiple distinct, concrete directions (e.g. fix an issue vs. add tests vs. explore a trade-off, or choosing between concrete options). Put the most likely one first; each alternative must represent a different intent—never pad with filler.

## Keep the Suggestion Bar at the Bottom

- Finish all other tool calls and write your **entire user-facing reply FIRST**, then call `suggest_next_prompts` once at the end. Never call it before the reply.
- After `suggest_next_prompts` succeeds, end the turn with **only a single space character (`" "`)**—no empty string and no visible text (no checkmarks, acknowledgments, or summaries), or Antigravity will collapse the card. If the tool fails or is skipped, finish with a normal complete reply.

## Style & Constraints

- Write from the **user's first-person perspective** as a ready-to-send prompt naming the action and target. Avoid menus or questions to the user.
  - Good: `測一下按 Esc 後草稿還在不在`、`先做 P0 的三項優化`、`Apply the same fix to the settings dialog`
  - Bad: `選項 1：執行測試`、`要不要我幫您執行測試？`
- Match the user's exact language and tone; keep `text` concise (6–28 CJK chars or 3–12 English words).
- Keep `tag` optional and 1 word (`test`, `commit`, `fix`, `next`, `ask`).
- Do not repeat or list the suggestions in your prose reply.
