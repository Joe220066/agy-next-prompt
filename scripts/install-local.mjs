import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const targetDir = resolve(homedir(), ".gemini", "config", "plugins", "agy-next-prompt");

const distServer = resolve(rootDir, "dist", "server.js");
const distHtml = resolve(rootDir, "dist", "app.html");
if (!existsSync(distServer) || !existsSync(distHtml)) {
  console.error("[install:local] Missing dist/ artifacts. Run `npm run build` first.");
  process.exit(1);
}

rmSync(targetDir, { recursive: true, force: true });
mkdirSync(targetDir, { recursive: true });

const itemsToCopy = [
  "plugin.json",
  "mcp_config.json",
  "package.json",
  "README.md",
  "assets",
  "rules",
  "dist",
  "node_modules",
];

for (const item of itemsToCopy) {
  const src = resolve(rootDir, item);
  if (existsSync(src)) {
    cpSync(src, resolve(targetDir, item), { recursive: true });
  }
}

console.log(`[install:local] Installed agy-next-prompt to:\n  ${targetDir}`);
console.log("[install:local] Enable it in Antigravity: Customizations -> Plugins -> agy-next-prompt");
