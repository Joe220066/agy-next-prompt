# Codex-Style Next Prompt Prediction Rules (`agy-next-prompt`)

After finishing the user's current request as the primary conversational agent, call `suggest_next_prompts` only when you can identify a concrete next message the user is likely to send. Otherwise end the turn without calling the tool so the suggestion bar stays absent.

## Decide Whether to Show Suggestions

- Use the user's latest instructions to establish the current scope. Drop a candidate if the user canceled, deferred, or ruled out that action, or if the action is already complete. For example, after `不用測試了`, drop any testing suggestion even if a test was previously planned.
- **The user named a next step:** Put it first, including when the user explicitly agreed to take that step as part of a plan. If the user says `這輪先說明 Tab，下一輪我會問 Esc 怎麼保留草稿`, put `解釋按 Esc 怎麼保留草稿` first after answering about Tab.
- **The user left the next step open:** Look for a concrete problem encountered in this turn that still affects the user's stated goal, such as an observed failure, an unverified behavior, or a limitation the user just ran into. Infer exactly one short follow-up if the evidence points to a clear likely request the user would make about that problem.
  - For example, if the user wants suggestions to stay visible and the current run shows that Antigravity hides the bar once the reply ends, infer `回覆一結束建議就被折起來了，能讓它留在底下嗎？`
  - If the problem is resolved, its relevance to the user's goal is unclear, or several follow-ups are similarly plausible, leave the bar absent. An unrelated issue, a generic offer, or a routine next step alone is insufficient evidence.
- For each candidate, identify the specific evidence and the action or question it supports. If no candidate passes this check, end the turn without calling the tool.
- Skip the tool when you are a subagent, are waiting for an answer or approval, or the user has ended the session.

## Keep the Suggestion Bar at the Bottom

- **If this will be the only tool call in the turn:** Write the complete user-facing reply, then call `suggest_next_prompts` once. End the turn with an empty final response. Emit zero text after the call, including acknowledgments, punctuation, and checkmarks such as `✓`, which can cause Antigravity to collapse the card.
- **If any other tool ran in this turn:** Finish all work, then call `suggest_next_prompts` once with `showReplyFooter: true`. After the call, write the complete reply as the final response. Put the first suggestion on its own last line, with a short label matching the user's language, such as **下一步** or **Next prompt**. Use the exact candidate text. The last line stays visible when Antigravity groups the interactive card into the execution summary.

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
- Include candidate text in the reply only when adding the single final line described above.
