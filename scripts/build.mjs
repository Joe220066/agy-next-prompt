import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const distDir = resolve(rootDir, "dist");

mkdirSync(distDir, { recursive: true });

// 1. Bundle MCP server into a single self-contained Node ESM file (zero runtime node_modules needed)
await esbuild.build({
  entryPoints: [resolve(rootDir, "src/server.ts")],
  outfile: resolve(distDir, "server.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  minify: true,
  sourcemap: true,
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
});

// 2. Bundle MCP App UI script into memory and inline into single self-contained HTML
const uiBuild = await esbuild.build({
  entryPoints: [resolve(rootDir, "src/ui/app.ts")],
  bundle: true,
  platform: "browser",
  format: "esm",
  target: "es2022",
  minify: true,
  write: false,
});

const jsCode = uiBuild.outputFiles[0].text;
const cssCode = readFileSync(resolve(rootDir, "src/ui/styles.css"), "utf8");
const htmlTemplate = readFileSync(resolve(rootDir, "src/ui/index.html"), "utf8");

const finalHtml = htmlTemplate
  .replace("/* __INLINE_CSS__ */", () => cssCode)
  .replace("/* __INLINE_JS__ */", () => jsCode);

writeFileSync(resolve(distDir, "app.html"), finalHtml, "utf8");

console.log(
  `[build] dist/server.js & dist/app.html (${(Buffer.byteLength(finalHtml, "utf8") / 1024).toFixed(1)} KB) built successfully.`
);
