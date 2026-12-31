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

mkdirSync(targetDir, { recursive: true });

const itemsToCopy = [
  "plugin.json",
  "mcp_config.json",
  "package.json",
  "README.md",
  "assets",
  "rules",
  "dist",
];

for (const item of itemsToCopy) {
  const src = resolve(rootDir, item);
  const dest = resolve(targetDir, item);
  if (existsSync(src)) {
    cpSync(src, dest, { recursive: true, force: true });
  }
}

// Clean up legacy node_modules left over from older non-bundled installs
const legacyNodeModules = resolve(targetDir, "node_modules");
if (existsSync(legacyNodeModules)) {
  try {
    rmSync(legacyNodeModules, { recursive: true, force: true });
  } catch {
    console.warn("[install:local] Leftover node_modules is locked; you can remove it after restarting Antigravity.");
  }
}

console.log(`[install:local] Installed agy-next-prompt to:\n  ${targetDir}`);
console.log("[install:local] Enable it in Antigravity: Customizations -> Plugins -> agy-next-prompt");
