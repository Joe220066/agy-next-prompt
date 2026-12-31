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
  showReplyFooter: z.boolean().optional(),
});

function loadAppHtml(): string {
  const htmlPath = process.env.AGY_NEXT_PROMPT_HTML || resolve(__dirname, "app.html");
  return readFileSync(htmlPath, "utf8");
}

const server = new Server(
  {
    name: "agy-next-prompt",
    version: "0.1.0",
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
        "Display concrete next user prompts in an inline ghost-text bar. Call only for a clear, likely follow-up. If this is the only tool call of the turn, write the complete reply first, call this tool last, then end with an empty final response. If other tools ran this turn, call with showReplyFooter: true before the final reply, then include the first suggestion at the bottom of that reply because Antigravity may collapse the tool card.",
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
          showReplyFooter: {
            type: "boolean",
            description: "Set to true if any other tool ran this turn, so the final reply also shows the first suggestion.",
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

  const normalized = parsed.data.suggestions.map((item) => ({
    text: item.text,
    ...(item.tag ? { tag: item.tag } : {}),
  }));
  const nextAction = parsed.data.showReplyFooter
    ? "Write the full final reply now and put the first suggestion on a separate line at the bottom."
    : "End the turn with an empty final response to keep the bar visible.";

  return {
    content: [
      {
        type: "text",
        text: `Displayed ${normalized.length} next-prompt prediction(s). ${nextAction}`,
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
