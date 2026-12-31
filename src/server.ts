import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

const APP_URI = "ui://next-prompt/app.html";
const APP_MIME_TYPE = "text/html;profile=mcp-app";

const __dirname = dirname(fileURLToPath(import.meta.url));

const SuggestionItemSchema = z.object({
  text: z.string().trim().min(1).max(240),
  tag: z.string().trim().max(24).optional(),
});

const SuggestNextPromptsArgsSchema = z.object({
  suggestions: z.array(SuggestionItemSchema).min(1).max(5),
  placeholder: z.string().trim().max(120).optional(),
});

let cachedAppHtml: string | null = null;

function loadAppHtml(): string {
  if (cachedAppHtml !== null && !process.env.AGY_NEXT_PROMPT_HTML) {
    return cachedAppHtml;
  }
  const htmlPath = process.env.AGY_NEXT_PROMPT_HTML || resolve(__dirname, "app.html");
  const html = readFileSync(htmlPath, "utf8");
  if (!process.env.AGY_NEXT_PROMPT_HTML) {
    cachedAppHtml = html;
  }
  return html;
}

const server = new Server(
  {
    name: "agy-next-prompt",
    version: "0.2.0",
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  }
);

server.setRequestHandler(ListResourcesRequestSchema, async () => ({
  resources: [
    {
      uri: APP_URI,
      name: "Next Prompt Ghost-Text Bar",
      description:
        "Inline Codex-style ghost-text input bar with Tab autocomplete and ArrowUp/ArrowDown candidate switching.",
      mimeType: APP_MIME_TYPE,
      _meta: {
        ui: {
          prefersBorder: false,
        },
        "com.google.antigravity/ui": {
          scrollable: false,
        },
      },
    },
  ],
}));

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  if (request.params.uri !== APP_URI) {
    throw new Error(`Unknown resource URI: ${request.params.uri}`);
  }

  return {
    contents: [
      {
        uri: APP_URI,
        mimeType: APP_MIME_TYPE,
        text: loadAppHtml(),
        _meta: {
          ui: {
            prefersBorder: false,
          },
          "com.google.antigravity/ui": {
            scrollable: false,
          },
        },
      },
    ],
  };
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "suggest_next_prompts",
      title: "Suggest Next Prompts",
      description:
        "Display 1-3 concrete next user prompts in an inline ghost-text bar (use 2-3 when multiple distinct follow-up directions fit). Write your complete reply FIRST, call this tool last, then end with only a single space (\" \") so the bar stays expanded.",
      inputSchema: {
        type: "object",
        properties: {
          suggestions: {
            type: "array",
            minItems: 1,
            maxItems: 5,
            description:
              "Ordered list of predicted next user messages (first item is shown as the default ghost text).",
            items: {
              type: "object",
              properties: {
                text: {
                  type: "string",
                  description:
                    "Exact natural follow-up message written in the user's first-person voice.",
                },
                tag: {
                  type: "string",
                  description:
                    "Optional short category label (e.g. test, commit, fix, next).",
                },
              },
              required: ["text"],
            },
          },
          placeholder: {
            type: "string",
            description: "Optional fallback placeholder when ghost text is dismissed.",
          },
        },
        required: ["suggestions"],
      },
      _meta: {
        ui: {
          resourceUri: APP_URI,
        },
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name !== "suggest_next_prompts") {
    throw new Error(`Unknown tool: ${request.params.name}`);
  }

  const parsed = SuggestNextPromptsArgsSchema.safeParse(request.params.arguments);
  if (!parsed.success) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: `Invalid suggest_next_prompts arguments: ${parsed.error.message}`,
        },
      ],
    };
  }

  const seen = new Set<string>();
  const normalized = parsed.data.suggestions.reduce<Array<{ text: string; tag?: string }>>(
    (acc, item) => {
      const key = item.text.replace(/\s+/g, " ").toLowerCase();
      if (seen.has(key)) return acc;
      seen.add(key);
      acc.push({
        text: item.text,
        ...(item.tag ? { tag: item.tag } : {}),
      });
      return acc;
    },
    []
  );

  return {
    content: [
      {
        type: "text",
        text: `Displayed ${normalized.length} next-prompt prediction(s). End the turn with only a single space character (" ") and no visible text so the bar stays expanded at the bottom.`,
      },
    ],
    structuredContent: {
      suggestions: normalized,
      placeholder: parsed.data.placeholder ?? "Type your next prompt...",
      generatedAt: Date.now(),
    },
  };
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("[agy-next-prompt] Fatal server error:", error);
  process.exit(1);
});
