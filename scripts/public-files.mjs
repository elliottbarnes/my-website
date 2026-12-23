import { lstat, readdir } from "node:fs/promises";
import { extname, join } from "node:path";

import { TOOL_FILES } from "./tool-files.mjs";

// This is the complete publication boundary. Source files outside this list
// remain local even when they are tracked in the repository.
export const PUBLIC_FILES = Object.freeze([
  ...TOOL_FILES,
  "assets/harbour.svg", "assets/first-look.js", "assets/day-vignette.js",
  "index.html", "studio.html", "404.html", "assets/portfolio-system.css", "assets/portfolio.css", "assets/pixel-cat.png", "assets/pixel-press.js", "styles.css", "script.js", "robots.txt",
  "sitemap.xml", "site.webmanifest", "assets/favicon.svg", "assets/social-card.svg", "assets/social-card.png",
  "assets/dragon-ball.png", "assets/dragon-ball-1.webp", "assets/dragon-ball-2.webp", "assets/dragon-ball-3.webp", "assets/dragon-ball-4.webp", "assets/dragon-ball-5.webp", "assets/dragon-ball-6.webp", "assets/dragon-ball-7.webp",
  "assets/themes.css", "assets/themes.js", "assets/workspace.js", "assets/arcade-lookout.webp", "assets/arcade-icons.svg",
  "assets/stamps/architecture-lab.png", "assets/stamps/automata-lab.png", "assets/stamps/batchline.png", "assets/stamps/ellmiott.png", "assets/stamps/evaldeck.png", "assets/stamps/glassbox.png", "assets/stamps/pixel-language.png",
  "assets/projects/glassbox.jpg", "assets/projects/pixel-language.jpg", "assets/projects/architecture-lab.jpg", "assets/projects/automata-lab.jpg", "assets/projects/ellmiott.jpg", "assets/projects/batchline.jpg", "assets/projects/evaldeck.jpg",
  "assets/optional-games.js", "assets/optional-effects.js", "assets/piccolo-lookout.js", "assets/piccolo.css", "assets/goku-platformer.js", "assets/goku-platformer.css", "assets/arcade.css",
  "assets/animation.js", "assets/entrance-effects.js", "assets/ecdsa-math.js", "assets/ecdsa-effect.js", "assets/source-signal-effects.js", "assets/source-structure-effects.js", "assets/hidden-games.js", "assets/goku-story.js", "assets/goku-terminal.js", "assets/goku-adventure.js", "assets/brick-breaker.js", "assets/training-chamber.js", "assets/training-arena.webp", "assets/memoji-saiyan.webp", "assets/shenron.webp", "assets/fonts/IBMPlexMono-Regular.woff2", "assets/fonts/OFL.txt",
]);

export const VERSIONED_FILES = Object.freeze(PUBLIC_FILES.filter((file) => /\.(?:css|js)$/.test(file)));

export const CONTENT_TYPES = Object.freeze({
  ".bin": "application/octet-stream",
  ".wasm": "application/wasm",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
});

export const contentType = (file) => CONTENT_TYPES[extname(file)] || "application/octet-stream";

export async function assertRegularPublicFile(root, file, files = PUBLIC_FILES) {
  if (!files.includes(file)) throw new Error(`Not a public file: ${file}`);
  const parts = file.split("/");
  const paths = [root, ...parts.map((_, index) => join(root, ...parts.slice(0, index + 1)))];
  for (const [index, path] of paths.entries()) {
    const info = await lstat(path);
    if (info.isSymbolicLink()) throw new Error(`Symlink is not permitted: ${path}`);
    const expected = index === paths.length - 1 ? info.isFile() : info.isDirectory();
    if (!expected) throw new Error(`Expected ${index === paths.length - 1 ? "file" : "directory"}: ${path}`);
  }
}

export async function inspectPublicTree(directory, { allowMissing = false, files = PUBLIC_FILES } = {}) {
  let root;
  try {
    root = await lstat(directory);
  } catch (error) {
    if (allowMissing && error.code === "ENOENT") return [];
    throw error;
  }
  if (root.isSymbolicLink() || !root.isDirectory()) {
    throw new Error(`Artifact root must be a real directory: ${directory}`);
  }
  const found = [];
  async function walk(path, prefix = "") {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const relative = prefix + entry.name;
      if (entry.isSymbolicLink()) throw new Error(`Symlink artifact is not permitted: ${relative}`);
      if (entry.isDirectory() && files.some((file) => file.startsWith(relative + "/"))) {
        await walk(join(path, entry.name), relative + "/");
      } else if (entry.isFile() && files.includes(relative)) {
        found.push(relative);
      } else {
        throw new Error(`Unexpected artifact: ${relative}`);
      }
    }
  }
  await walk(directory);
  if (!allowMissing) {
    const missing = files.filter((file) => !found.includes(file));
    if (missing.length) throw new Error(`Missing public artifacts: ${missing.join(", ")}`);
  }
  return found.sort();
}
