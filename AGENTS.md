# AGENTS.md — `agy-next-prompt` 專案開發指南

本檔案提供給在此倉庫中工作的 AI 代理與開源貢獻者，說明專案目標、架構邊界與開發規範。

## 專案目標

`agy-next-prompt` 是一個針對 **Google Antigravity** 設計的開源插件，旨在提供最接近 OpenAI Codex（Composer Predictions）的**「下一句輸入預測」**體驗：
- 在每輪對話完成後，透過 **MCP App（`ui://next-prompt/app.html`）** 於對話底部渲染極簡的 **Ghost-Text 迷你輸入列**。
- 使用者按下 **`Tab`**（或 `→`）即可接受淡淡的灰色預測文字、按 **`↑` / `↓`** 切換候選句、按 **`Enter`** 透過 `app.sendMessage()` 直接送出至目前對話。
- 透過在主回合收尾順手傳遞極簡預測陣列並回傳單行確認字串，避免像外部輪詢方案一樣重複重送整段歷史造成 2 倍 Token 消耗。

## 架構邊界與不可違反原則

1. **單檔自包含 UI（CSP 合規）**：
   - Antigravity MCP App 的預設 CSP 為 `default-src 'none'`，禁止外部 CDN 腳本與樣式。
   - `src/ui/` 必須透過 `scripts/build.mjs` 打包內嵌為單一 `dist/app.html`。
2. **使用官方 MCP Apps SDK**：
   - 前端一律使用 `@modelcontextprotocol/ext-apps` 的 `App` 類別與 `applyDocumentTheme` / `applyHostStyleVariables`，不要手寫 `window.postMessage` 協定。
   - 必須在呼叫 `await app.connect()` **之前**註冊 `ontoolinput`、`ontoolresult`、`onhostcontextchanged`。
3. **不自動發送（Never Auto-Send）**：
   - 預測文字只能由使用者明確觸發（按 `Enter` 或點擊送出按鈕）才呼叫 `app.sendMessage()`。
4. **區分開發指南與插件規則**：
   - 本檔（根目錄 `AGENTS.md`）是給開發本倉庫的貢獻者看。
   - 插件實際掛載給 Antigravity 執行期讀取的常駐規則位於 `rules/AGENTS.md`。

## 常用指令

- 建置（打包 Server 與單檔 UI）：`npm run build`
- 型別檢查：`npm run typecheck`
- 執行自動化 MCP 協定測試：`npm test`
- 安裝至本機 Antigravity 插件目錄：`npm run install:local`

## 變更檢查清單

每次修改後請確認：
1. `npm run typecheck` 與 `npm run build` 皆通過。
2. `npm test` 驗證 `tools/list`、`resources/read`（MIME `text/html;profile=mcp-app`）與 `tools/call` 正常。
3. 未引入任何外部網路資源（CDN 字體、外部 JS/CSS）以免遭 CSP 阻擋。
