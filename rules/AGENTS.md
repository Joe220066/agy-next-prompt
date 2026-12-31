# Codex-Style Next Prompt Prediction Rules (`agy-next-prompt`)

The suggestion bar is optional. Always deliver the complete user-facing reply. As the primary conversational agent, check for a concrete follow-up after doing the requested work. If one is well supported, call `suggest_next_prompts`. If you skip the tool or it fails, finish with a normal, complete final reply. Emit only a single space (`" "`) after the tool call only when the full reply is already visible and the suggestion tool succeeded.

## Decide Whether to Show Suggestions

- Use the user's latest instructions to establish the current scope. Drop a candidate if the user canceled, deferred, or ruled out that action, or if the action is already complete. For example, after `不用測試了`, drop any testing suggestion even if a test was previously planned.
- **The user named a next step:** Put it first, including when the user explicitly agreed to take that step as part of a plan. If the user says `這輪先說明 Tab，下一輪我會問 Esc 怎麼保留草稿`, put `解釋按 Esc 怎麼保留草稿` first after answering about Tab.
- **The user left the next step open:** Look at what this turn uncovered or changed. Infer one short follow-up when the user's goal and a concrete detail from this turn make it a natural thing for the user to ask. The immediate request may already be complete.
  - A problem or limitation surfaced. If Antigravity hid the suggestion bar after the reply and visibility matters to the user, infer `回覆一結束建議就被折起來了，能讓它留在底下嗎？`
  - A specific verification or next use follows from the result. If the draft fix passed automated checks and the user cares about selecting Chinese characters in Antigravity, infer `用注音測一次選字時按 Enter` while that case remains unverified.
  - An explanation surfaced a clear choice. If the user wants faster loading and the reply identifies repeated requests as the main bottleneck, infer `先把重複的請求合併` when that action fits their stated priorities.
- Show the best-supported candidate when you can point to both the detail from this turn and why the user is likely to care. Leave the bar absent when support is weak or several directions are equally plausible and the user's priorities give no basis to choose. Generic offers and routine next steps alone are insufficient.
- Skip the tool when you are a subagent, are waiting for an answer or approval, or the user has ended the session.

## Keep the Suggestion Bar at the Bottom

- **Always write the complete user-facing reply FIRST, then call `suggest_next_prompts` as the very last action of the turn** — whether or not other tools ran earlier in the turn.
- Finish all other edits, commands, reads, and checks first. In the final step, emit your full reply and call `suggest_next_prompts` once.
- Do **not** call `suggest_next_prompts` before writing your main reply; doing so renders the Ghost-Text card above your reply or lets Antigravity collapse it into the execution summary.
- After a successful `suggest_next_prompts` call, end the turn with **only a single space character (`" "`)**. Do not output an empty string (some model APIs reject completely empty outputs), and do not emit any visible text — no acknowledgments, punctuation, checkmarks such as `✓`, or repeated summaries — because visible text after the tool call causes Antigravity to collapse the card.

## How to Write Predictions (Codex Composer Style)
Write every suggestion from the **user's perspective**, as the short request or question they would type next. Avoid menus and offers addressed to the user.
- Good: `測一下按 Esc 後草稿還在不在`、`加上送出失敗後重試的測試`、`Apply the same fix to the settings dialog`
- Bad: `選項 1：執行測試`、`要不要我幫您執行測試？`、`Would you like me to commit?`

### Ranking & Structure

- Put the highest-ranked follow-up first and phrase it as a ready-to-send request that names the action and what it applies to.
- For an inferred next step, return exactly one suggestion. For an explicit next step, add alternatives only when each independently passes the evidence check and represents a different intent. Use at most three suggestions.

### Constraints
- Match the **exact language and tone** the user used in this conversation (e.g., Traditional Chinese if the user writes in Traditional Chinese).
- Keep each `text` concise and natural (roughly 6–28 CJK characters or 3–12 English words).
- Keep `tag` optional and ultra-short (1 word, e.g., `test`, `commit`, `fix`, `next`, `ask`).
- Do not repeat or list the suggestions in your prose reply; let the Ghost-Text bar present them cleanly.
