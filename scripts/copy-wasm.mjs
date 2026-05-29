// Copies the sql.js WASM binary into public/ so it is served at the site root
// (/sql-wasm.wasm). sql.js loads this at runtime via `locateFile`; pointing at a
// root-absolute public path is the only reliable way to resolve it under Next.js
// bundling, including from inside a Web Worker. Runs on postinstall.
import { copyFile, mkdir, access } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const src = join(root, "node_modules", "sql.js", "dist", "sql-wasm.wasm");
const destDir = join(root, "public");
const dest = join(destDir, "sql-wasm.wasm");

try {
  await access(src);
} catch {
  console.warn("[copy-wasm] sql.js not installed yet; skipping wasm copy.");
  process.exit(0);
}

await mkdir(destDir, { recursive: true });
await copyFile(src, dest);
console.log("[copy-wasm] copied sql-wasm.wasm -> public/sql-wasm.wasm");
