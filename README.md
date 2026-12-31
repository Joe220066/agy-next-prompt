# agy-next-prompt

> **Codex-style Ghost Text + `Tab` autocomplete next-prompt predictor for Google Antigravity.**  
> 讓 Google Antigravity 擁有媲美 OpenAI Codex 的「下一句輸入預測」體驗：對話收尾即顯示淡淡的灰色幽靈字（Ghost Text），按 `Tab` 補全、按 `↑`/`↓` 切換候選、按 `Enter` 直接送出。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## ✨ 核心特色

- **Codex 風格 Ghost Text 迷你輸入列**：基於官方 **MCP Apps（SEP-1865 / `@modelcontextprotocol/ext-apps`）**，在每輪對話下方渲染無邊框、深度整合 Antigravity 亮/暗主題的專屬輸入列。
- **極致鍵盤手感**：
  - `Tab` / `→`：一鍵接受灰色預測文字（支援前綴即時比對，打幾個字仍保留剩餘幽靈字）。
  - `↑` / `↓`：在 1–3 條預測候選句間快速切換。
  - `Enter`：透過 `app.sendMessage()` 直接送出至目前對話。
  - `Esc`：隱藏幽靈字或清空草稿。
  - 📎 **附掛按鈕**：透過 `app.updateModelContext()` 將預測句附掛為下一則訊息的 Context Pill。
- **零額外 API Key、避免 2 倍 Token 浪費**：
  - 不需外部輪詢重送整段歷史，由主 Agent 在回合收尾利用既有對話上下文順手產出第一人稱口語預測，並僅回傳單行確認字串，將額外 Token 開銷壓到最低。
- **永不自動發送（Never Auto-Send）**：所有預測僅為草稿，完全由使用者決定接受、微調或忽略。
- **100% CSP 合規**：前端透過 `esbuild` 打包為單一自包含 `dist/app.html`，零外部 CDN 請求。

---

## 🧠 設計原理與平台邊界

目前 Google Antigravity 尚未對外開放修改主聊天輸入框 DOM 或攔截系統輸入框 `Tab` 鍵的掛鉤。本專案採用官方最原生的 **MCP App Inline UI + 常駐規則（`rules/AGENTS.md`）** 架構來達成最接近 Codex 的體驗：

```mermaid
sequenceDiagram
    participant U as 使用者
    participant A as Antigravity 主 Agent
    participant M as 本地 MCP Server (next-prompt)
    participant UI as MCP App Ghost-Text Bar

    U->>A: 發送開發任務
    A->>A: 完成主要任務並回覆
    A->>M: suggest_next_prompts({ suggestions: [...] })
    M-->>A: 回傳極簡 1 行確認（節省 Context）
    M-->>UI: 載入單檔 ui://next-prompt/app.html
    UI->>U: 顯示灰色幽靈字（Tab 補全 / ↑↓ 切換 / Enter 送出）
    U->>UI: 按 Tab 補全並按 Enter
    UI->>A: app.sendMessage() 直接發起下一輪對話
```

---

## 🚀 快速安裝（本機）

需求：**Node.js >= 20**

```bash
git clone https://github.com/Joe220066/agy-next-prompt.git
cd agy-next-prompt
npm install
npm run build
npm run install:local
```

安裝完成後，打開 Google Antigravity：
1. 前往 **Customizations → Plugins**
2. 找到並啟用 **`agy-next-prompt`**（如首次安裝未顯示，重啟 Antigravity 即可）
3. 開啟任意新對話，完成任務後即可在回覆下方看到 Ghost-Text 預測輸入列！

---

## 🛠️ 開發與測試

```bash
# 型別檢查
npm run typecheck

# 打包 dist/server.js 與單檔 dist/app.html
npm run build

# 執行自動化 MCP stdio 協定與 CSP 測試
npm test
```

快速調整 UI 時，可透過環境變數 `AGY_NEXT_PROMPT_HTML` 指定開發中的 HTML 路徑，無須重啟伺服器即可重新載入畫面。

---

## 📁 專案結構

```text
agy-next-prompt/
├── plugin.json               # Antigravity 插件清單
├── mcp_config.json           # MCP Server 啟動設定
├── rules/AGENTS.md           # 插件常駐規則（Codex 第一人稱預測風格與防打擾條款）
├── src/
│   ├── server.ts             # stdio MCP Server（提供 suggest_next_prompts 與 ui:// 資源）
│   └── ui/
│       ├── index.html        # Ghost-Text 輸入列結構
│       ├── styles.css        # Antigravity 主題變數整合樣式
│       └── app.ts            # @modelcontextprotocol/ext-apps 互動與鍵盤引擎
├── scripts/
│   ├── build.mjs             # esbuild 打包腳本
│   └── install-local.mjs     # 本機一鍵安裝至 ~/.gemini/config/plugins/
├── test/
│   └── server.test.mjs       # MCP 協定與 CSP 自動化測試
└── AGENTS.md                 # 專案貢獻者與 AI 代理開發指南
```

---

## 📄 License

[MIT](LICENSE)
