import { createHash, randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { contentType } from "./public-files.mjs";
import { verifySite } from "./verify-site.mjs";
import { cacheControl, readArtifactManifest } from "./artifact.mjs";

const production = {
  origin: "https://elliottbarnes.ca",
  redirects: ["http://elliottbarnes.ca/", "http://www.elliottbarnes.ca/", "https://www.elliottbarnes.ca/"],
};
const google = {
  origin: "https://elliottbarnes-portfolio.web.app",
  redirects: ["http://elliottbarnes-portfolio.web.app/"],
};
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const delay = (milliseconds) => new Promise((done) => setTimeout(done, milliseconds));

export async function verifyLive(directory, { firebase = false, fetchImpl = fetch, attempts = 3, delayMs = 1000 } = {}) {
  const { origin, redirects: starts } = firebase ? google : production;
  const allowedHosts = new Set(starts.map(url => new URL(url).hostname));
  const root = resolve(directory);
  await readArtifactManifest(root);
  const artifact = await verifySite(root);
  const published = Object.keys(artifact.sha256);
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 3) {
    throw new Error("Verification attempts must be between one and three.");
  }
  const request = (url) => fetchImpl(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
    headers: { "User-Agent": "Elliott-Portfolio-Deployment-Verification/1.0" },
  });
  async function retry(label, operation) {
    let last;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        last = error;
        if (attempt < attempts) await delay(delayMs * attempt);
      }
    }
    throw new Error(`${label}: ${last?.message ?? last}`);
  }
  async function verifyBytes(url, expectedStatus, expectedHash, expectedType, expectedCache) {
    const response = await request(url);
    if (response.status !== expectedStatus) {
      await response.body?.cancel();
      throw new Error(`Expected HTTP ${expectedStatus}, received ${response.status}`);
    }
    const actualType = (response.headers.get("content-type") ?? "").split(";")[0].trim();
    if (actualType !== expectedType.split(";")[0].trim()) {
      await response.body?.cancel();
      throw new Error(`Unexpected content type: ${actualType || "missing"}`);
    }
    if (expectedCache && response.headers.get("cache-control") !== expectedCache) {
      await response.body?.cancel();
      throw new Error(`Unexpected cache policy: ${response.headers.get("cache-control") || "missing"}`);
    }
    const actualHash = hash(Buffer.from(await response.arrayBuffer()));
    if (actualHash !== expectedHash) {
      throw new Error(`Byte hash differs: expected ${expectedHash}, received ${actualHash}`);
    }
    return actualHash;
  }

  const hashes = {};
  // Bounded parallel requests keep this check small and make failures attributable to exact keys.
  for (let offset = 0; offset < published.length; offset += 4) {
    const batch = published.slice(offset, offset + 4);
    await Promise.all(batch.map(async (key) => {
      hashes[key] = await retry(key, () => verifyBytes(
        `${origin}/${key}`, 200, artifact.sha256[key], contentType(key), cacheControl(key),
      ));
    }));
  }
  const versionedAssets = Object.fromEntries(published.filter(key => key.startsWith("assets/")).map(key => [`/${key}`, hashes[key]]));
  await retry("Homepage", () => verifyBytes(
    `${origin}/`, 200, artifact.sha256["index.html"], contentType("index.html"),
  ));

  const redirects = [];
  for (const start of starts) {
    const chain = await retry(start, async () => {
      let current = start;
      const hops = [];
      for (let hop = 0; hop < 4; hop++) {
        const response = await request(current);
        const location = response.headers.get("location");
        await response.body?.cancel();
        hops.push({ url: current, status: response.status, location });
        if (response.status === 200) {
          if (current !== `${origin}/` || hops.length < 2) {
            throw new Error("Request did not redirect to the expected HTTPS homepage.");
          }
          return hops;
        }
        if (![301, 302, 307, 308].includes(response.status) || !location) {
          throw new Error(`Expected redirect, received ${response.status}`);
        }
        const target = new URL(location, current);
        if (target.protocol !== "https:" || target.username || target.password || target.port
          || !allowedHosts.has(target.hostname)
          || target.pathname !== "/" || target.search || target.hash) {
          throw new Error(`Unexpected redirect destination: ${target.href}`);
        }
        current = target.href;
      }
      throw new Error("Too many redirects.");
    });
    redirects.push({ start, hops: chain });
  }

  const missingPath = `/__portfolio_missing_${randomUUID()}.html`;
  const missingHash = artifact.sha256["404.html"];
  await retry("Custom 404", () => verifyBytes(
    `${origin}${missingPath}`, 404, missingHash, contentType("404.html"),
  ));
  return {
    origin,
    files: published.length,
    sha256: hashes,
    versioned_assets: versionedAssets,
    redirects,
    not_found: { path: missingPath, status: 404, sha256: missingHash },
    checked_at: new Date().toISOString(),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const firebase = args.includes("--firebase");
  const paths = args.filter((arg) => arg !== "--json" && arg !== "--firebase");
  if (paths.length > 1 || paths.some((arg) => arg.startsWith("--"))) {
    console.error("Usage: node scripts/verify-live.mjs [dist-directory] [--firebase] [--json]");
    process.exitCode = 2;
  } else {
    try {
      const result = await verifyLive(paths[0] ?? "dist", { firebase });
      console.log(json ? JSON.stringify(result) :
        `Verified ${result.files} HTTPS file hashes, immutable assets, redirects and the custom 404 on ${result.origin}.`);
    } catch (error) {
      console.error(`Live verification failed: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
