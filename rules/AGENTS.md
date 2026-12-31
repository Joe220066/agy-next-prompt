# Next-Prompt Rules (`agy-next-prompt`)

Primary agent only; optional. Skip if subagent, awaiting input/approval, ending session, or no concrete follow-up.

- **Scope & grounding:** Drop ruled-out, deferred, or completed items. Put any user-named next step first. Ground each option in concrete output from this turn.
- **Count (1–3):** Use **1** for a single clear next step; **2–3** when distinct follow-up directions fit (most likely first, distinct intents, no filler).
- **Bottom anchor:** Finish all tools and write your **full reply FIRST**, call `suggest_next_prompts` last, then end with **only a single space (`" "`)**—no empty string or visible text, or the card collapses.
- **Style:** User's first-person ready-to-send prompt (action + target), never a menu or question. Match user's language/tone; 6–28 CJK chars or 3–12 English words; optional 1-word `tag`. Don't repeat suggestions in prose.
