import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const serverEntry = resolve(__dirname, "..", "dist", "server.js");

async function runTests() {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverEntry],
  });

  const client = new Client(
    { name: "agy-next-prompt-test", version: "0.2.1" },
    { capabilities: {} }
  );

  await client.connect(transport);

  try {
    // 1. Verify tools/list
    const toolsResult = await client.listTools();
    const suggestTool = toolsResult.tools.find((t) => t.name === "suggest_next_prompts");
    assert.ok(suggestTool, "Expected suggest_next_prompts tool to be registered");
    assert.equal(
      suggestTool._meta?.ui?.resourceUri,
      "ui://next-prompt/app.html",
      "Expected tool _meta.ui.resourceUri to point to ui://next-prompt/app.html"
    );

    // 2. Verify resources/list
    const resourcesResult = await client.listResources();
    const appResource = resourcesResult.resources.find(
      (r) => r.uri === "ui://next-prompt/app.html"
    );
    assert.ok(appResource, "Expected ui://next-prompt/app.html resource to be listed");
    assert.equal(appResource.mimeType, "text/html;profile=mcp-app");

    // 3. Verify resources/read & CSP self-containment
    const readResult = await client.readResource({ uri: "ui://next-prompt/app.html" });
    assert.equal(readResult.contents.length, 1);
    const html = readResult.contents[0].text;
    assert.equal(typeof html, "string");
    assert.ok(html.length > 500, "Bundled HTML should be non-empty");
    assert.ok(html.includes('id="promptInput"'), "HTML should contain promptInput");
    assert.ok(html.includes('id="ghostSuffix"'), "HTML should contain ghostSuffix");
    assert.ok(
      !/<script[^>]+src=["']https?:\/\//i.test(html),
      "HTML must not load external scripts (CSP compliance)"
    );
    assert.ok(
      !/<link[^>]+href=["']https?:\/\//i.test(html),
      "HTML must not load external stylesheets (CSP compliance)"
    );

    // 4. Verify valid tools/call
    const callResult = await client.callTool({
      name: "suggest_next_prompts",
      arguments: {
        suggestions: [
          { text: "跑一下測試確認沒壞", tag: "test" },
          { text: "直接 commit 並推上 GitHub", tag: "commit" },
        ],
      },
    });
    assert.ok(!callResult.isError, "Valid call should not return isError");
    assert.equal(callResult.structuredContent?.suggestions?.length, 2);
    assert.equal(callResult.structuredContent?.suggestions?.[0]?.text, "跑一下測試確認沒壞");
    assert.match(callResult.content[0].text, /single space/);

    // 5. Verify custom placeholder & single-suggestion call also instructs single-space ending
    const singleResult = await client.callTool({
      name: "suggest_next_prompts",
      arguments: {
        suggestions: [{ text: "確認草稿快捷鍵" }],
        placeholder: "Custom placeholder...",
      },
    });
    assert.ok(!singleResult.isError);
    assert.equal(singleResult.structuredContent?.suggestions?.[0]?.text, "確認草稿快捷鍵");
    assert.equal(singleResult.structuredContent?.placeholder, "Custom placeholder...");
    assert.match(singleResult.content[0].text, /single space/);

    // 6. Verify deduplication (case-insensitive & whitespace-normalized)
    const dedupResult = await client.callTool({
      name: "suggest_next_prompts",
      arguments: {
        suggestions: [
          { text: "Run  tests now", tag: "test" },
          { text: "run tests now", tag: "dup" },
          { text: "Commit changes", tag: "commit" },
        ],
      },
    });
    assert.ok(!dedupResult.isError);
    assert.equal(dedupResult.structuredContent?.suggestions?.length, 2);
    assert.equal(dedupResult.structuredContent?.suggestions?.[0]?.text, "Run  tests now");
    assert.equal(dedupResult.structuredContent?.suggestions?.[1]?.text, "Commit changes");

    // 7. Verify cached resource read returns identical HTML
    const secondRead = await client.readResource({ uri: "ui://next-prompt/app.html" });
    assert.equal(secondRead.contents[0].text, html);

    // 8. Verify invalid tools/call handling
    const invalidResult = await client.callTool({
      name: "suggest_next_prompts",
      arguments: {
        suggestions: [],
      },
    });
    assert.equal(invalidResult.isError, true, "Empty suggestions array should return isError");

    console.log("[test] All 8 MCP protocol & CSP checks passed!");
  } finally {
    await client.close();
  }
}

runTests().catch((err) => {
  console.error("[test] FAILED:", err);
  process.exit(1);
});
