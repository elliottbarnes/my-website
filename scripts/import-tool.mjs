// Copy a reviewed build without running anything from the upstream checkout.
import { readFile, mkdir, writeFile, lstat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { TOOL_FILES } from "./tool-files.mjs";
import { assertRegularPublicFile, inspectPublicTree } from "./public-files.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const [id, input] = process.argv.slice(2);
const sources = TOOL_FILES.filter(p => p.split("/")[0] === id).map(p => p.slice(id.length+1));
if (!sources.length || !input) throw new Error("Usage: node scripts/import-tool.mjs <app-id> <reviewed-public-build>");
const from = resolve(input);
const to = join(root, id);
if (from === to) throw new Error("Choose a separate build directory");
await inspectPublicTree(from, { files:sources });
await inspectPublicTree(to, { files:sources, allowMissing:true });
const bundle = new Map();
for (const path of sources) {
  await assertRegularPublicFile(from, path, sources);
  const data = await readFile(join(from, path));
  if (!data.length || data.length > 700000) throw new Error("Unexpected size for " + path);
  bundle.set(path, data);
}
for (const [path, data] of bundle) {
  const out = join(to, path);
  await mkdir(dirname(out), { recursive:true });
  const existing = await lstat(out).catch(error => {
    if (error.code !== "ENOENT") throw error;
  });
  if (existing && (!existing.isFile() || existing.nlink !== 1)) throw new Error("Unsafe destination");
  await writeFile(out, data);
}
console.log("Imported", sources.length, "files for", id);
