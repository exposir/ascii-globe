#!/usr/bin/env node
// Build demo.html: the single-file playground page.
//
// The page runs the CLI's own renderer, so terminal/stage.mjs and the nine pieces in
// terminal/pieces/ are inlined into scripts/demo/template.html. Edit those files (or the
// template), then run `npm run demo` (or `node scripts/build-demo.mjs`).
//
// No dependencies; Node 18+.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

// ── stage.mjs: drop the export keyword, keep everything else ─────────────────
const stage = read("terminal/stage.mjs");
if (/^\s*import\s/m.test(stage)) throw new Error("terminal/stage.mjs: the demo inliner does not handle imports");
const stageCode = stage.replace(/^export\s+/gm, "");

// ── pieces: the order comes from terminal/pieces/index.mjs ───────────────────
const index = read("terminal/pieces/index.mjs");
const files = [...index.matchAll(/from\s+"\.\/([\w.-]+\.mjs)"/g)].map((m) => m[1]);
if (files.length === 0) throw new Error("terminal/pieces/index.mjs: no piece imports found");

const blocks = files.map((file) => {
  const src = read(join("terminal/pieces", file));
  if (/^\s*import\s/m.test(src)) throw new Error(`terminal/pieces/${file}: the demo inliner does not handle imports`);
  let body = src.replace(/^export\s+default\s+/m, "const __piece__ = ");
  if (!body.includes("const __piece__ =")) throw new Error(`terminal/pieces/${file}: no default export`);
  body = body.replace(/^export\s+/gm, "");
  if (/^\s*export\s/m.test(body)) throw new Error(`terminal/pieces/${file}: export left behind`);
  return `// ── terminal/pieces/${file} ${"─".repeat(Math.max(4, 58 - file.length))}\n{\n${body.trim()}\nPIECES.push(__piece__);\n}`;
});

// ── diagrams: the character canvas + one block per terminal/diagrams/*.mjs ───
const canvasSrc = read("terminal/diagrams/canvas.mjs");
if (/^\s*import\s/m.test(canvasSrc)) throw new Error("terminal/diagrams/canvas.mjs: the demo inliner does not handle imports");
const canvasCode = canvasSrc.replace(/^export\s+/gm, "");

const diagIndex = read("terminal/diagrams/index.mjs");
const diagFiles = [...diagIndex.matchAll(/from\s+"\.\/([\w.-]+\.mjs)"/g)].map((m) => m[1]);
if (diagFiles.length === 0) throw new Error("terminal/diagrams/index.mjs: no diagram imports found");

const diagBlocks = diagFiles.map((file) => {
  const src = read(join("terminal/diagrams", file));
  if (/^\s*import\s/m.test(src)) throw new Error(`terminal/diagrams/${file}: the demo inliner does not handle imports`);
  let body = src.replace(/^export\s+default\s+/m, "const __diagram__ = ");
  if (!body.includes("const __diagram__ =")) throw new Error(`terminal/diagrams/${file}: no default export`);
  body = body.replace(/^export\s+/gm, "");
  if (/^\s*export\s/m.test(body)) throw new Error(`terminal/diagrams/${file}: export left behind`);
  return `// ── terminal/diagrams/${file} ${"─".repeat(Math.max(4, 55 - file.length))}\n{\n${body.trim()}\nDIAGRAMS.push(__diagram__);\n}`;
});

const engine = [
  "// Inlined at build time by scripts/build-demo.mjs from terminal/stage.mjs + terminal/pieces/*.mjs",
  "// and terminal/diagrams/*.mjs. Edit those files, not this copy, then run: npm run demo",
  stageCode.trim(),
  "const PIECES = [];",
  ...blocks,
  "const PIECE_MAP = Object.fromEntries(PIECES.map((p) => [p.slug, p]));",
  canvasCode.trim(),
  "const DIAGRAMS = [];",
  ...diagBlocks,
  "const DIAGRAM_MAP = Object.fromEntries(DIAGRAMS.map((d) => [d.slug, d]));",
].join("\n\n");

// ── template ─────────────────────────────────────────────────────────────────
const template = read("scripts/demo/template.html");
if (!template.includes("/*__ENGINE__*/")) throw new Error("scripts/demo/template.html: /*__ENGINE__*/ marker missing");

let html = template.replace("/*__ENGINE__*/", () => engine);

// ── screenshots: inline docs/* as data URIs so the page stays one file ───────
// A relative src="docs/…" only works where the repo's docs/ folder sits beside the page
// (GitHub Pages, a local checkout). Inlining makes demo.html render the same wherever
// the single file is dropped — a static host root, a sub-path, a chat attachment.
const mime = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", svg: "image/svg+xml" };
let inlined = 0;
html = html.replace(/(<img\b[^>]*?\bsrc=")docs\/([\w.-]+)(")/g, (m, pre, file, post) => {
  const ext = file.split(".").pop().toLowerCase();
  if (!mime[ext]) throw new Error(`scripts/demo/template.html: cannot inline docs/${file}`);
  inlined++;
  return `${pre}data:${mime[ext]};base64,${readFileSync(join(root, "docs", file)).toString("base64")}${post}`;
});
const leftover = html.match(/\bsrc="docs\/[^"]*"/);
if (leftover) throw new Error(`scripts/demo/template.html: image not inlined: ${leftover[0]}`);

// ── check the composed script parses before writing ──────────────────────────
const script = html.match(/<script type="module">([\s\S]*?)<\/script>/);
if (!script) throw new Error("built page has no module script");
const tmp = mkdtempSync(join(tmpdir(), "ascii-globe-demo-"));
try {
  const file = join(tmp, "check.mjs");
  writeFileSync(file, script[1]);
  execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

writeFileSync(join(root, "demo.html"), html);
console.log(`demo.html ← stage.mjs + ${files.length} pieces + ${diagFiles.length} diagrams + ${inlined} inlined screenshots (${(Buffer.byteLength(html) / 1024).toFixed(1)} kB)`);